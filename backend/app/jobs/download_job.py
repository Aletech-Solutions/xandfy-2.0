"""YouTube / YouTube Music download job.

How a job runs:
1. One `yt-dlp -J --flat-playlist` call lists every entry with its real video
   id, so each track is downloaded from its own URL (never re-searched by
   title, which used to grab the wrong video).
2. Entries already in the library (same title + artist + media type) are
   skipped and only linked to the new playlist.
3. Up to N downloads run at the same time (a semaphore shared by all jobs, see
   job_manager). Each yt-dlp works in a local temp dir and only the finished
   file is moved onto the (slow, NTFS/USB) library disk, so the scanner never
   sees half-written files.
4. Per-track state (queued/downloading/done/skipped/error + percent) lives on
   the job and is published as a full snapshot, so the progress page can
   reconnect at any time and still show everything.
"""
import os
import re
import json
import tempfile
import urllib.request
import shutil
import asyncio
import logging
from typing import Optional, Dict, List, Callable, Awaitable
from datetime import datetime
from pathlib import Path

from ..database import SessionLocal
from ..models import Artist, Album, Track, Playlist, PlaylistTrack, Channel
from ..config import get_settings

try:
    import psutil
except ImportError:  # pragma: no cover
    psutil = None

settings = get_settings()
logger = logging.getLogger("xandfy.download")

TEMP_DIR = os.environ.get("XANDFY_DOWNLOAD_TMP", "/tmp/xandfy-dl")
PROGRESS_RE = re.compile(r"XPROG\s+(\d+)\s+(\d+(?:\.\d+)?)")
PATH_PREFIX = "XPATH "

VIDEO_FORMATS = {
    # Prefer H.264 + AAC (plays everywhere: browsers, TVs, phones), then fall
    # back to whatever is best at that height.
    "2160p": "bv*[height<=2160]+ba/b[height<=2160]/b",
    "1440p": "bv*[height<=1440][vcodec^=avc1]+ba[ext=m4a]/bv*[height<=1440]+ba/b[height<=1440]/b",
    "1080p": "bv*[height<=1080][vcodec^=avc1]+ba[ext=m4a]/bv*[height<=1080]+ba/b[height<=1080]/b",
    "720p": "bv*[height<=720][vcodec^=avc1]+ba[ext=m4a]/bv*[height<=720]+ba/b[height<=720]/b",
    "480p": "bv*[height<=480][vcodec^=avc1]+ba[ext=m4a]/bv*[height<=480]+ba/b[height<=480]/b",
    "360p": "bv*[height<=360][vcodec^=avc1]+ba[ext=m4a]/bv*[height<=360]+ba/b[height<=360]/b",
}


SPOTIFY_RE = re.compile(r"(open\.spotify\.com/|^spotify:)", re.I)
# spotDL runs in its own venv; spotdl_helper.py uses its library directly
# (see that file for why the `spotdl save/url` CLI is not used).
SPOTDL_PY = os.environ.get("XANDFY_SPOTDL_PY", "/opt/spotdl/bin/python")
SPOTDL_HELPER = os.environ.get(
    "XANDFY_SPOTDL_HELPER", str(Path(__file__).resolve().parents[2] / "spotdl_helper.py"))


def is_spotify_url(url: str) -> bool:
    return bool(SPOTIFY_RE.search((url or "").strip()))


def spotify_url_problem(url: str) -> Optional[str]:
    """Spotify links the API can't read, rejected before starting a job."""
    u = (url or "").strip()
    if not is_spotify_url(u):
        return None
    if not re.search(r"(track|album|playlist|artist)[/:]", u, re.I):
        return "Link do Spotify não suportado: use uma música, álbum, playlist ou artista"
    # Spotify-made playlists (editorial / Daily Mix / Discover Weekly) are
    # blocked for third-party apps since Nov 2024; spotdl just hangs on them.
    if re.search(r"playlist[/:]37i9", u, re.I):
        return ("Playlists criadas pelo próprio Spotify (Top Hits, Daily Mix, Descobertas da Semana...) "
                "não podem ser lidas por apps de terceiros. Copie as músicas para uma playlist sua "
                "(pública) e importe essa.")
    return None


def _spotdl_auth_args() -> List[str]:
    cid, secret = os.environ.get("SPOTIFY_CLIENT_ID"), os.environ.get("SPOTIFY_CLIENT_SECRET")
    return ["--client-id", cid, "--client-secret", secret] if cid and secret else []


def _clean_artist(name: Optional[str]) -> Optional[str]:
    """YouTube Music auto-channels are called 'Artist - Topic'."""
    if not name:
        return name
    name = str(name).strip()
    if name.endswith(" - Topic"):
        name = name[: -len(" - Topic")].strip()
    return name or None


class DownloadJob:
    def __init__(self, job_id: str, playlist_url: str, user_id: int, create_playlist: bool,
                 playlist_name: Optional[str], db=None, media_type: str = "audio",
                 video_quality: str = "1080p"):
        # `db` is accepted for backward compatibility but ignored: the request
        # session is closed as soon as the HTTP request ends, so the job opens
        # its own session in run().
        self.job_id = job_id
        self.playlist_url = playlist_url
        self.user_id = user_id
        self.create_playlist = create_playlist
        self.playlist_name = playlist_name
        self.media_type = media_type if media_type in ("audio", "video") else "audio"
        self.video_quality = video_quality or "1080p"
        self.source = "spotify" if is_spotify_url(playlist_url) else "youtube"
        if self.source == "spotify":
            self.media_type = "audio"  # Spotify is music only

        self.status = "starting"          # starting|fetching_metadata|downloading|completed|failed|cancelled
        self.message = "Iniciando..."
        self.source_title: Optional[str] = None
        self.items: List[Dict] = []       # per-track state
        self.errors: List[str] = []
        self.playlist_id: Optional[int] = None
        self.created_at = datetime.utcnow()
        self.finished_at: Optional[datetime] = None

        self._cancelled = False
        self._procs: Dict[int, asyncio.subprocess.Process] = {}
        self._notify: Optional[Callable[[], None]] = None
        self.db = None

    # ------------------------------------------------------------------ state
    @property
    def total_tracks(self) -> int:
        return len(self.items)

    @property
    def downloaded_tracks(self) -> List[int]:
        return [i["track_id"] for i in self.items if i["status"] in ("done", "skipped") and i.get("track_id")]

    @property
    def progress(self) -> int:
        if self.status == "completed":
            return 100
        if not self.items:
            return 2 if self.status == "fetching_metadata" else 0
        total = 0.0
        for i in self.items:
            if i["status"] in ("done", "skipped", "error", "cancelled"):
                total += 100
            elif i["status"] == "downloading":
                total += i.get("percent", 0) * 0.95
        return int(5 + 0.95 * total / len(self.items))

    @property
    def current_track(self) -> Optional[str]:
        for i in self.items:
            if i["status"] == "downloading":
                return i["name"]
        return None

    def counts(self) -> Dict[str, int]:
        c = {"queued": 0, "downloading": 0, "done": 0, "skipped": 0, "error": 0, "cancelled": 0}
        for i in self.items:
            c[i["status"]] = c.get(i["status"], 0) + 1
        return c

    def snapshot(self) -> dict:
        c = self.counts()
        return {
            "job_id": self.job_id,
            "status": self.status,
            "message": self.message,
            "progress": self.progress,
            "media_type": self.media_type,
            "source": self.source,
            "video_quality": self.video_quality if self.media_type == "video" else None,
            "source_url": self.playlist_url,
            "source_title": self.source_title,
            "total_tracks": self.total_tracks,
            "counts": c,
            # legacy fields
            "current": c["done"] + c["skipped"] + c["error"],
            "total": self.total_tracks,
            "downloaded_count": c["done"] + c["skipped"],
            "current_track": self.current_track,
            "playlist_id": self.playlist_id,
            "errors": self.errors[-50:],
            "items": [
                {k: i.get(k) for k in ("index", "name", "artist", "status", "percent", "error", "track_id")}
                for i in self.items
            ],
            "created_at": self.created_at.isoformat() + "Z",
            "finished_at": self.finished_at.isoformat() + "Z" if self.finished_at else None,
        }

    def _changed(self):
        if self._notify:
            self._notify()

    def cancel(self):
        if self.status in ("completed", "failed", "cancelled"):
            return
        self._cancelled = True
        self.message = "Cancelando..."
        for proc in list(self._procs.values()):
            self._kill_process_tree(proc.pid)
        self._changed()

    # -------------------------------------------------------------------- run
    async def run(self, semaphore: asyncio.Semaphore, notify: Callable[[], None]):
        self._notify = notify
        self.db = SessionLocal()
        try:
            os.makedirs(settings.MUSIC_STORAGE_PATH, exist_ok=True)
            os.makedirs(TEMP_DIR, exist_ok=True)
            logger.info(f"🎵 Job {self.job_id}: {self.playlist_url} ({self.media_type})")

            self.status = "fetching_metadata"
            self.message = "Buscando informações..."
            self._changed()

            entries = await self._get_entries()
            if self._cancelled:
                return self._finish_cancelled()
            if not entries:
                self.status = "failed"
                if not self.errors:
                    self.errors.append("Não foi possível obter a lista de vídeos")
                self.message = self.errors[-1]
                return

            self.items = [
                {"index": n, "name": e["title"], "artist": e["artist"], "url": e["url"],
                 "duration": e.get("duration"), "album": e.get("album"), "spotify": e.get("spotify"),
                 "status": "queued", "percent": 0, "error": None, "track_id": None}
                for n, e in enumerate(entries)
            ]
            self.status = "downloading"
            self.message = f"{len(self.items)} itens encontrados"
            self._changed()

            db_playlist = None
            if self.create_playlist:
                name = self.playlist_name or self.source_title or "Imported Playlist"
                db_playlist = Playlist(name=name, owner_id=self.user_id, is_personal=True)
                self.db.add(db_playlist)
                self.db.commit()
                self.db.refresh(db_playlist)
                self.playlist_id = db_playlist.id

            async def worker(item):
                async with semaphore:
                    if self._cancelled:
                        item["status"] = "cancelled"
                        return
                    await self._process_item(item)
                    self._changed()

            await asyncio.gather(*(worker(i) for i in self.items))

            if db_playlist:
                order = 0
                for i in self.items:
                    if i.get("track_id"):
                        self.db.add(PlaylistTrack(playlist_id=db_playlist.id, track_id=i["track_id"], order_index=order))
                        order += 1
                self.db.commit()

            if self._cancelled:
                return self._finish_cancelled()

            c = self.counts()
            self.status = "completed"
            self.message = (f"Concluído: {c['done']} baixados, {c['skipped']} já estavam na biblioteca"
                            + (f", {c['error']} com erro" if c["error"] else ""))
            logger.info(f"✅ Job {self.job_id}: {self.message}")
        except Exception as e:
            logger.exception(f"❌ Job {self.job_id} failed")
            self.status = "failed"
            self.errors.append(str(e))
            self.message = f"Erro: {e}"
        finally:
            self.finished_at = datetime.utcnow()
            try:
                self.db.close()
            except Exception:
                pass
            self._changed()

    def _finish_cancelled(self):
        self.status = "cancelled"
        for i in self.items:
            if i["status"] in ("queued", "downloading"):
                i["status"] = "cancelled"
        c = self.counts()
        self.message = f"Cancelado ({c['done']} baixados antes de cancelar)"

    # --------------------------------------------------------------- metadata
    async def _run_tool(self, cmd: List[str], timeout: int, key: int, stdin: Optional[bytes] = None):
        """Run a helper command; returns (returncode, stdout, stderr) or None on timeout/cancel."""
        proc = await asyncio.create_subprocess_exec(
            *cmd, stdout=asyncio.subprocess.PIPE, stderr=asyncio.subprocess.PIPE,
            stdin=asyncio.subprocess.PIPE if stdin is not None else None)
        self._procs[key] = proc
        try:
            out, err = await asyncio.wait_for(proc.communicate(stdin), timeout=timeout)
        except asyncio.TimeoutError:
            self._kill_process_tree(proc.pid)
            try:  # reap it, or it stays as a zombie
                await asyncio.wait_for(proc.wait(), timeout=10)
            except Exception:
                pass
            return None
        finally:
            self._procs.pop(key, None)
        return proc.returncode, out.decode("utf-8", "ignore"), err.decode("utf-8", "ignore")

    @staticmethod
    def _tool_error(text: str, fallback: str) -> str:
        lines = [l.strip() for l in text.splitlines() if l.strip()]
        errs = [l for l in lines if re.search(r"error|exception|not found|forbidden|429|404", l, re.I)]
        pick = (errs or lines or [fallback])[-1]
        return pick[:300]

    async def _get_spotify_entries(self) -> List[Dict]:
        """List the songs of a Spotify track/album/playlist/artist (one listing
        request; per-song details and the YouTube match come later, per song)."""
        cmd = [SPOTDL_PY, SPOTDL_HELPER, "list", self.playlist_url.strip(), *_spotdl_auth_args()]
        res = await self._run_tool(cmd, timeout=300, key=-1)
        if res is None:
            if not self._cancelled:
                self.errors.append("O Spotify não respondeu a tempo. Tente de novo em alguns minutos.")
            return []
        code, out, err = res
        try:
            songs = json.loads(out) if out.strip() else None
        except json.JSONDecodeError:
            songs = None
        if not songs:
            self.errors.append(self._tool_error(err, "spotDL não conseguiu ler esse link")
                               if code != 0 else "Nenhuma música encontrada nesse link do Spotify")
            logger.error(f"   spotify list failed: {self.errors[-1]} | {err[-500:]}")
            return []

        first = songs[0]
        if "/track/" in self.playlist_url or ":track:" in self.playlist_url:
            self.source_title = f"{first.get('artist')} - {first.get('name')}"
        else:
            self.source_title = first.get("list_name") or first.get("album_name")
        entries, seen = [], set()
        for s in songs:
            sid = s.get("song_id") or s.get("url")
            if not sid or sid in seen:
                continue
            seen.add(sid)
            entries.append({
                "title": s.get("name") or "Unknown",
                "artist": s.get("artist") or (s.get("artists") or ["Unknown Artist"])[0],
                "url": None,  # YouTube match resolved per song
                "duration": s.get("duration"),
                "album": s.get("album_name"),
                "spotify": s,
            })
        return entries

    async def _resolve_spotify(self, item: Dict) -> Optional[str]:
        """Fill in the song's Spotify details and find its YouTube (Music) match."""
        cmd = [SPOTDL_PY, SPOTDL_HELPER, "match", *_spotdl_auth_args()]
        payload = json.dumps(item.get("spotify") or {}, ensure_ascii=False).encode("utf-8")
        res = await self._run_tool(cmd, timeout=240, key=item["index"], stdin=payload)
        if res is None:
            return None
        code, out, err = res
        lines = [l for l in out.splitlines() if l.strip().startswith("{")]
        if code != 0 or not lines:
            logger.warning(f"   match failed for {item['name']}: {err[-300:]}")
            return None
        try:
            data = json.loads(lines[-1])
        except json.JSONDecodeError:
            return None
        song = data.get("song") or {}
        if song:
            item["spotify"] = song
            item["album"] = item.get("album") or song.get("album_name")
            item["duration"] = item.get("duration") or song.get("duration")
        return data.get("url")

    async def _get_entries(self) -> List[Dict]:
        if self.source == "spotify":
            return await self._get_spotify_entries()
        cmd = ["yt-dlp", "-J", "--flat-playlist", "--no-warnings", "--extractor-retries", "3", self.playlist_url]
        try:
            proc = await asyncio.create_subprocess_exec(
                *cmd, stdout=asyncio.subprocess.PIPE, stderr=asyncio.subprocess.PIPE)
            self._procs[-1] = proc
            try:
                out, err = await asyncio.wait_for(proc.communicate(), timeout=600)
            finally:
                self._procs.pop(-1, None)
        except asyncio.TimeoutError:
            self._kill_process_tree(proc.pid)
            self.errors.append("Tempo esgotado ao listar a playlist")
            return []
        if proc.returncode != 0:
            msg = err.decode("utf-8", "ignore").strip().splitlines()
            self.errors.append(msg[-1][:300] if msg else "yt-dlp falhou ao ler a URL")
            logger.error(f"   metadata failed: {self.errors[-1]}")
            return []
        try:
            info = json.loads(out.decode("utf-8", "ignore"))
        except json.JSONDecodeError:
            self.errors.append("Resposta inválida do yt-dlp")
            return []

        self.source_title = info.get("title")
        raw = info.get("entries")
        if raw is None:  # single video
            raw = [info]
        entries = []
        seen = set()
        for e in raw:
            if not e:
                continue
            vid = e.get("id")
            url = e.get("webpage_url") or e.get("url")
            if vid and (not url or not str(url).startswith("http")):
                url = f"https://www.youtube.com/watch?v={vid}"
            if not url or url in seen:
                continue
            title = e.get("title") or ""
            if title in ("[Private video]", "[Deleted video]"):
                continue
            seen.add(url)
            artist = (_clean_artist(e.get("artist") or e.get("creator"))
                      or _clean_artist(e.get("channel") or e.get("uploader"))
                      or _clean_artist(info.get("channel") or info.get("uploader"))
                      or "Unknown Artist")
            entries.append({"title": title or vid or "Unknown", "artist": artist, "url": url,
                            "duration": e.get("duration"), "album": e.get("album")})
        return entries

    # --------------------------------------------------------------- per item
    async def _process_item(self, item: Dict):
        name = f"{item['artist']} - {item['name']}"
        existing = self._find_existing(item["name"], item["artist"])
        if existing:
            item.update(status="skipped", percent=100, track_id=existing.id)
            logger.info(f"   ⏭  already in library: {name}")
            return

        item["status"] = "downloading"
        item["percent"] = 0
        self._changed()

        if not item.get("url") and item.get("spotify"):
            item["url"] = await self._resolve_spotify(item)
            if self._cancelled:
                item["status"] = "cancelled"
                return
            if not item["url"]:
                item.update(status="error", error="Não encontrei essa música no YouTube Music")
                self.errors.append(f"{name}: {item['error']}")
                logger.error(f"   ✗ {name}: no YouTube match")
                return

        last_err = None
        for attempt in (1, 2):
            if self._cancelled:
                item["status"] = "cancelled"
                return
            path, last_err = await self._download(item)
            if path:
                if item.get("spotify"):
                    await asyncio.to_thread(self._apply_spotify_tags, item, path)
                track = self._create_track_entry(item, path)
                if track:
                    item.update(status="done", percent=100, track_id=track.id)
                    logger.info(f"   ✓ {name}")
                    return
                last_err = "Baixado, mas falhou ao salvar no banco"
                break
            if self._cancelled:
                item["status"] = "cancelled"
                return
            logger.warning(f"   attempt {attempt} failed for {name}: {last_err}")
            await asyncio.sleep(2)

        item.update(status="error", error=last_err or "Falha no download")
        self.errors.append(f"{name}: {item['error']}")
        logger.error(f"   ✗ {name}: {item['error']}")

    def _find_existing(self, title: str, artist: str) -> Optional[Track]:
        return (self.db.query(Track).join(Artist, Track.artist_id == Artist.id)
                .filter(Track.title == title, Artist.name == artist, Track.media_type == self.media_type)
                .first())

    def _build_cmd(self, item: Dict) -> List[str]:
        common = [
            "yt-dlp",
            "-P", f"home:{settings.MUSIC_STORAGE_PATH}",
            "-P", f"temp:{TEMP_DIR}",
            # The video id makes every name unique: --restrict-filenames
            # strips non-ASCII, so e.g. all Japanese titles of one artist
            # used to collapse into "Artist - Artist.mp4" and only the first
            # song was ever saved (the rest pointed at that file).
            "-o", "%(artist,uploader)s - %(title)s [%(id)s].%(ext)s",
            "--restrict-filenames",
            "--no-playlist",
            "--no-overwrites",
            "--no-warnings",
            "--write-thumbnail", "--convert-thumbnails", "jpg",
            "--add-metadata",
            "--parse-metadata", "title:%(title)s",
            "--parse-metadata", "uploader:%(artist)s",
            "--retries", "10", "--fragment-retries", "10", "--extractor-retries", "3",
            "--concurrent-fragments", "4",
            "--newline", "--progress",
            "--progress-template",
            "download:XPROG %(progress.downloaded_bytes)s %(progress.total_bytes,progress.total_bytes_estimate)s",
            "--print", f"after_move:{PATH_PREFIX}%(filepath)s",
        ]
        if self.media_type == "video":
            fmt = VIDEO_FORMATS.get(self.video_quality, VIDEO_FORMATS["1080p"])
            media = ["-f", fmt, "--merge-output-format", "mp4"]
        else:
            media = ["-f", "bestaudio/best", "-x", "--audio-format", "mp3", "--audio-quality", "0",
                     "--embed-thumbnail", "--embed-metadata"]
        return common + media + [item["url"]]

    async def _download(self, item: Dict):
        """Run yt-dlp for one item. Returns (final_path, error_message)."""
        cmd = self._build_cmd(item)
        timeout = 1800 if self.media_type == "video" else 600
        proc = await asyncio.create_subprocess_exec(
            *cmd, stdout=asyncio.subprocess.PIPE, stderr=asyncio.subprocess.PIPE)
        self._procs[item["index"]] = proc
        final_path = None
        err_lines: List[str] = []
        phase = [0]  # video = 2 streams downloaded one after another

        async def read(stream, is_err):
            nonlocal final_path
            async for raw in stream:
                line = raw.decode("utf-8", "ignore").strip()
                if not line:
                    continue
                m = PROGRESS_RE.search(line)
                if m:
                    done_b, total_b = float(m.group(1)), float(m.group(2))
                    if total_b <= 0:
                        continue
                    pct = min(100.0, 100.0 * done_b / total_b)
                    if self.media_type == "video":
                        # first stream (video) 0-80%, second (audio) 80-98%
                        if pct < item.get("_last", 0) - 50:
                            phase[0] += 1
                        item["_last"] = pct
                        pct = pct * 0.8 if phase[0] == 0 else 80 + pct * 0.18
                    else:
                        pct = pct * 0.95
                    pct = int(min(pct, 99))
                    if pct != item.get("percent"):
                        item["percent"] = pct
                        self._changed()
                    continue
                if line.startswith(PATH_PREFIX):
                    final_path = line[len(PATH_PREFIX):].strip()
                    continue
                if is_err or line.startswith("ERROR"):
                    err_lines.append(line)

        try:
            await asyncio.wait_for(
                asyncio.gather(read(proc.stdout, False), read(proc.stderr, True), proc.wait()),
                timeout=timeout)
        except asyncio.TimeoutError:
            self._kill_process_tree(proc.pid)
            return None, f"Tempo esgotado ({timeout // 60} min)"
        finally:
            self._procs.pop(item["index"], None)
            item.pop("_last", None)

        if proc.returncode != 0 or not final_path:
            errs = [l for l in err_lines if "ERROR" in l] or err_lines
            msg = errs[-1] if errs else f"yt-dlp saiu com código {proc.returncode}"
            return None, msg.replace("ERROR: ", "")[:300]

        if not os.path.isabs(final_path):
            final_path = os.path.join(settings.MUSIC_STORAGE_PATH, final_path)
        if not os.path.exists(final_path):
            return None, "Arquivo final não encontrado"
        ok = await asyncio.to_thread(self._validate_media_file, final_path)
        if not ok:
            try:
                os.remove(final_path)
            except OSError:
                pass
            return None, "Arquivo incompleto (sem áudio ou vídeo)"
        return final_path, None

    def _apply_spotify_tags(self, item: Dict, file_path: str):
        """Write Spotify's title/artist/album/cover into the MP3 and use the
        album cover as the library thumbnail (instead of the YouTube frame)."""
        sp = item.get("spotify") or {}
        cover = None
        if sp.get("cover_url"):
            try:
                with urllib.request.urlopen(sp["cover_url"], timeout=20) as r:
                    cover = r.read()
                if cover:
                    with open(str(Path(file_path).with_suffix("")) + ".jpg", "wb") as f:
                        f.write(cover)
            except Exception as e:
                logger.warning(f"   cover download failed: {e}")
                cover = None
        try:
            from mutagen.id3 import ID3, ID3NoHeaderError, TIT2, TPE1, TPE2, TALB, TDRC, TRCK, TPOS, TSRC, APIC, WXXX
            try:
                tags = ID3(file_path)
            except ID3NoHeaderError:
                tags = ID3()
            artists = sp.get("artists") or [item.get("artist")]
            tags.setall("TIT2", [TIT2(encoding=3, text=item.get("name") or "")])
            # Main artist first so the library groups songs under one artist
            tags.setall("TPE1", [TPE1(encoding=3, text=[item.get("artist")] + [a for a in artists if a != item.get("artist")])])
            if sp.get("album_artist"):
                tags.setall("TPE2", [TPE2(encoding=3, text=sp["album_artist"])])
            if sp.get("album_name"):
                tags.setall("TALB", [TALB(encoding=3, text=sp["album_name"])])
            if sp.get("date") or sp.get("year"):
                tags.setall("TDRC", [TDRC(encoding=3, text=str(sp.get("date") or sp.get("year")))])
            if sp.get("track_number"):
                tn = f"{sp['track_number']}/{sp['tracks_count']}" if sp.get("tracks_count") else str(sp["track_number"])
                tags.setall("TRCK", [TRCK(encoding=3, text=tn)])
            if sp.get("disc_number"):
                tags.setall("TPOS", [TPOS(encoding=3, text=str(sp["disc_number"]))])
            if sp.get("isrc"):
                tags.setall("TSRC", [TSRC(encoding=3, text=sp["isrc"])])
            if sp.get("url"):
                tags.setall("WXXX", [WXXX(encoding=3, desc="spotify", url=sp["url"])])
            if cover:
                tags.setall("APIC", [APIC(encoding=3, mime="image/jpeg", type=3, desc="Cover", data=cover)])
            tags.save(file_path, v2_version=3)
        except Exception as e:
            logger.warning(f"   tagging failed for {file_path}: {e}")

    @staticmethod
    def _kill_process_tree(pid: int):
        if psutil is not None:
            try:
                parent = psutil.Process(pid)
                for child in parent.children(recursive=True):
                    try:
                        child.kill()
                    except psutil.NoSuchProcess:
                        pass
                parent.kill()
                return
            except psutil.NoSuchProcess:
                return
            except Exception as e:
                logger.warning(f"   failed to kill process tree: {e}")
        try:
            os.kill(pid, 9)
        except (ProcessLookupError, OSError):
            pass

    def _validate_media_file(self, file_path: str) -> bool:
        import subprocess
        try:
            r = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "stream=codec_type",
                                "-of", "csv=p=0", file_path], capture_output=True, text=True, timeout=60)
            if r.returncode != 0:
                return False
            kinds = {l.strip() for l in r.stdout.splitlines() if l.strip()}
            if self.media_type == "video":
                return "audio" in kinds and "video" in kinds
            return "audio" in kinds
        except FileNotFoundError:
            return True
        except Exception as e:
            logger.warning(f"   ffprobe error on {file_path}: {e}")
            return True

    # -------------------------------------------------------------- database
    def _create_track_entry(self, item: Dict, file_path: str) -> Optional[Track]:
        db = self.db
        try:
            # The file may already be indexed (by path) by the scanner or an
            # earlier import.
            by_path = db.query(Track).filter(Track.file_path == file_path).first()
            if by_path:
                # Same file already indexed. Only accept it if it really is
                # this item; otherwise the name collided with another video.
                if by_path.title == (item.get("name") or by_path.title):
                    return by_path
                logger.error(f"   file {file_path} already belongs to track {by_path.id} ({by_path.title})")
                return None

            artist_name = item.get("artist") or "Unknown Artist"
            title = item.get("name") or "Unknown"
            album_name = item.get("album")
            duration = item.get("duration") or 0

            try:
                from mutagen import File as MFile
                m = MFile(file_path)
                if m is not None and getattr(m, "info", None) is not None:
                    duration = int(m.info.length) or duration
            except Exception:
                pass

            thumbnail_path = None
            base = Path(file_path).with_suffix("")
            for ext in (".jpg", ".png", ".webp"):
                cand = Path(str(base) + ext)
                if cand.exists():
                    thumbnail_path = str(cand)
                    break

            artist = db.query(Artist).filter(Artist.name == artist_name).first()
            if not artist:
                artist = Artist(name=artist_name)
                db.add(artist)
                db.flush()

            channel = db.query(Channel).filter(Channel.name == artist_name).first()
            if not channel:
                channel = Channel(name=artist_name, description=f"Channel for {artist_name}",
                                  channel_type="video" if self.media_type == "video" else "music",
                                  owner_id=self.user_id)
                db.add(channel)
                db.flush()

            album = None
            if album_name and str(album_name).strip():
                album = db.query(Album).filter(Album.title == album_name, Album.artist_id == artist.id).first()
                if not album:
                    album = Album(title=album_name, artist_id=artist.id)
                    db.add(album)
                    db.flush()

            track = (db.query(Track).filter(Track.title == title, Track.artist_id == artist.id,
                                            Track.media_type == self.media_type).first())
            if not track:
                track = Track(title=title, artist_id=artist.id, album_id=album.id if album else None,
                              channel_id=channel.id, duration=duration, file_path=file_path,
                              media_type=self.media_type, thumbnail_path=thumbnail_path,
                              resolution=self.video_quality if self.media_type == "video" else None)
                db.add(track)
            db.commit()
            db.refresh(track)
            return track
        except Exception as e:
            logger.error(f"   DB error for {file_path}: {e}")
            db.rollback()
            return None
