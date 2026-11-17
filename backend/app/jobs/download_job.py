import os
import subprocess
import json
import asyncio
import logging
from typing import Optional, Dict, List
from datetime import datetime
from pathlib import Path
from sqlalchemy.orm import Session
from mutagen.mp3 import MP3
from mutagen.easyid3 import EasyID3
from ..models import Artist, Album, Track, Playlist, PlaylistTrack, Channel
from ..config import get_settings

try:
    import psutil
except ImportError:  # pragma: no cover - psutil is a hard dependency in requirements.txt
    psutil = None

settings = get_settings()
logger = logging.getLogger("xandfy.download")


class DownloadJob:
    def __init__(self, job_id: str, playlist_url: str, user_id: int, create_playlist: bool, playlist_name: Optional[str], db: Session, media_type: str = "audio", video_quality: str = "1080p"):
        self.job_id = job_id
        self.playlist_url = playlist_url
        self.user_id = user_id
        self.create_playlist = create_playlist
        self.playlist_name = playlist_name
        self.db = db
        self.media_type = media_type  # 'audio' or 'video'
        self.video_quality = video_quality  # '1080p', '720p', '480p', etc.
        self.status = "starting"
        self.progress = 0
        self.total_tracks = 0
        self.current_track = None
        self.downloaded_tracks = []
        self.errors = []
        self.created_at = datetime.utcnow()
        self.channel_name = None  # YouTube channel name
        self.channel_id_db = None  # Database channel ID
        
    async def run(self, progress_callback):
        """Run the download job with progress updates"""
        try:
            logger.info(f"=" * 60)
            logger.info(f"🎵 Starting download job: {self.job_id}")
            logger.info(f"   URL: {self.playlist_url}")
            logger.info(f"   User ID: {self.user_id}")
            logger.info(f"=" * 60)
            
            await progress_callback({
                "status": "starting",
                "message": "Iniciando download...",
                "progress": 0
            })
            
            # Ensure music storage directory exists
            os.makedirs(settings.MUSIC_STORAGE_PATH, exist_ok=True)
            logger.info(f"✓ Music storage directory: {settings.MUSIC_STORAGE_PATH}")
            
            # Get playlist metadata first
            logger.info("📋 Fetching playlist metadata...")
            await progress_callback({
                "status": "fetching_metadata",
                "message": "Buscando informações da playlist...",
                "progress": 5
            })
            
            metadata = await self._get_playlist_metadata()
            
            if not metadata:
                self.status = "failed"
                error_msg = "Não foi possível obter metadados da playlist"
                self.errors.append(error_msg)
                logger.error(f"✗ {error_msg}")
                await progress_callback({
                    "status": "failed",
                    "message": "Erro ao buscar metadados",
                    "progress": 0
                })
                return
            
            tracks = metadata.get("songs", [])
            self.total_tracks = len(tracks)
            
            logger.info(f"✓ Metadata fetched successfully")
            logger.info(f"   Total tracks: {self.total_tracks}")
            
            # Channel will be determined per track based on artist
            # No longer creating a single channel for the whole playlist
            logger.info(f"📺 Channels will be assigned per artist")
            
            await progress_callback({
                "status": "downloading",
                "message": f"Encontradas {self.total_tracks} músicas. Iniciando download...",
                "progress": 10,
                "total_tracks": self.total_tracks
            })
            
            # Create playlist if requested
            db_playlist = None
            if self.create_playlist:
                name = self.playlist_name or metadata.get("name", "Imported Playlist")
                logger.info(f"📝 Creating playlist: {name}")
                db_playlist = Playlist(
                    name=name,
                    owner_id=self.user_id,
                    is_personal=True
                )
                self.db.add(db_playlist)
                self.db.commit()
                self.db.refresh(db_playlist)
                logger.info(f"✓ Playlist created with ID: {db_playlist.id}")
            
            # Download tracks one by one
            logger.info(f"🎶 Starting track downloads...")
            order_index = 0
            for idx, track_info in enumerate(tracks):
                track_name = f"{track_info.get('artist', 'Unknown')} - {track_info.get('name', 'Unknown')}"
                self.current_track = track_name
                
                progress_percent = 10 + int((idx / self.total_tracks) * 85)
                
                logger.info(f"   [{idx + 1}/{self.total_tracks}] Downloading: {track_name}")
                
                await progress_callback({
                    "status": "downloading",
                    "message": f"Baixando: {track_name}",
                    "progress": progress_percent,
                    "current": idx + 1,
                    "total": self.total_tracks,
                    "track_name": track_name
                })
                
                try:
                    # Download single track (returns the exact final file path, or None on failure)
                    downloaded_file_path = await self._download_track(track_info)
                    
                    if downloaded_file_path:
                        logger.info(f"      ✓ Downloaded successfully")
                        # Create database entry (channel assigned based on artist)
                        db_track = await self._create_track_entry(track_info, downloaded_file_path)
                        if db_track:
                            self.downloaded_tracks.append(db_track.id)
                            logger.info(f"      ✓ Database entry created (ID: {db_track.id})")
                            
                            # Add to playlist
                            if db_playlist:
                                playlist_track = PlaylistTrack(
                                    playlist_id=db_playlist.id,
                                    track_id=db_track.id,
                                    order_index=order_index
                                )
                                self.db.add(playlist_track)
                                order_index += 1
                            
                            await progress_callback({
                                "status": "downloading",
                                "message": f"✓ {track_name}",
                                "progress": progress_percent,
                                "current": idx + 1,
                                "total": self.total_tracks,
                                "track_name": track_name,
                                "downloaded": True
                            })
                        else:
                            error_msg = f"Falha ao salvar {track_name} no banco de dados"
                            self.errors.append(error_msg)
                            logger.warning(f"      ⚠️  Downloaded but failed to create DB entry")
                            await progress_callback({
                                "status": "downloading",
                                "message": f"✗ {track_name} - Erro ao salvar",
                                "progress": progress_percent,
                                "current": idx + 1,
                                "total": self.total_tracks,
                                "track_name": track_name,
                                "error": error_msg
                            })
                    else:
                        error_msg = f"Falha ao baixar {track_name}"
                        self.errors.append(error_msg)
                        logger.error(f"      ✗ Download failed")
                        await progress_callback({
                            "status": "downloading",
                            "message": f"✗ {track_name} - Erro no download",
                            "progress": progress_percent,
                            "current": idx + 1,
                            "total": self.total_tracks,
                            "track_name": track_name,
                            "error": error_msg
                        })
                except Exception as e:
                    error_msg = f"Erro ao baixar {track_name}: {str(e)}"
                    self.errors.append(error_msg)
                    logger.error(f"      ✗ Error: {str(e)}")
                    await progress_callback({
                        "status": "downloading",
                        "message": f"✗ {track_name} - Erro",
                        "progress": progress_percent,
                        "current": idx + 1,
                        "total": self.total_tracks,
                        "track_name": track_name,
                        "error": str(e)
                    })
                
                # Small delay to avoid rate limiting
                await asyncio.sleep(0.5)
            
            if db_playlist:
                self.db.commit()
            
            self.status = "completed"
            logger.info(f"=" * 60)
            logger.info(f"✅ Download job completed: {self.job_id}")
            logger.info(f"   Total tracks: {self.total_tracks}")
            logger.info(f"   Downloaded: {len(self.downloaded_tracks)}")
            logger.info(f"   Errors: {len(self.errors)}")
            if db_playlist:
                logger.info(f"   Playlist ID: {db_playlist.id}")
            logger.info(f"=" * 60)
            
            await progress_callback({
                "status": "completed",
                "message": f"Download completo! {len(self.downloaded_tracks)} músicas baixadas.",
                "progress": 100,
                "downloaded_count": len(self.downloaded_tracks),
                "total_tracks": self.total_tracks,
                "playlist_id": db_playlist.id if db_playlist else None
            })
            
        except Exception as e:
            self.status = "failed"
            self.errors.append(str(e))
            logger.error(f"=" * 60)
            logger.error(f"❌ Download job failed: {self.job_id}")
            logger.error(f"   Error: {str(e)}")
            logger.error(f"=" * 60)
            await progress_callback({
                "status": "failed",
                "message": f"Erro: {str(e)}",
                "progress": 0
            })
    
    async def _get_playlist_metadata(self):
        """Get playlist metadata using yt-dlp"""
        try:
            logger.debug(f"   Fetching metadata from YouTube...")
            
            # Use yt-dlp to extract playlist/video info with all metadata
            result = subprocess.run(
                [
                    "yt-dlp",
                    "--flat-playlist",  # Don't download, just get info
                    "--dump-json",  # Output as JSON
                    "--no-warnings",  # Suppress warnings
                    "--skip-download",  # Don't download videos
                    self.playlist_url
                ],
                capture_output=True,
                text=True,
                timeout=60
            )
            
            if result.returncode != 0:
                logger.error(f"   yt-dlp metadata extraction failed:")
                logger.error(f"   stderr: {result.stderr}")
                return None
            
            # Parse JSON output
            tracks = []
            playlist_name = "Imported Playlist"
            lines = result.stdout.strip().split('\n')
            
            for line in lines:
                if not line.strip():
                    continue
                    
                try:
                    video_info = json.loads(line)
                    
                    # Get playlist title from first entry
                    if 'playlist_title' in video_info and video_info['playlist_title']:
                        playlist_name = video_info['playlist_title']
                    elif 'playlist' in video_info and video_info['playlist']:
                        playlist_name = video_info['playlist']
                    
                    # Get channel name from first entry
                    if not self.channel_name:
                        self.channel_name = (
                            video_info.get('channel') or 
                            video_info.get('uploader') or 
                            'Unknown Channel'
                        )
                        logger.info(f"   📺 Channel: {self.channel_name}")
                    
                    # Extract track info
                    title = video_info.get('title', 'Unknown')
                    artist = video_info.get('artist') or video_info.get('uploader', 'Unknown')
                    album = video_info.get('album', None)
                    duration = video_info.get('duration', 0)
                    
                    tracks.append({
                        'name': title,
                        'artist': artist,
                        'album_name': album,
                        'duration': duration
                    })
                    
                except json.JSONDecodeError as e:
                    logger.warning(f"   Failed to parse JSON line: {e}")
                    continue
            
            if not tracks:
                logger.warning(f"   No tracks found in playlist")
                return None
            
            return {
                'name': playlist_name,
                'songs': tracks
            }
            
        except Exception as e:
            logger.error(f"   Error getting metadata: {e}")
            return None
    
    def _get_or_create_channel(self):
        """Get or create channel in database"""
        try:
            if not self.channel_name:
                return None
            
            # Check if channel exists
            channel = self.db.query(Channel).filter(
                Channel.name == self.channel_name
            ).first()
            
            if channel:
                logger.debug(f"   ✓ Using existing channel: {self.channel_name}")
                self.channel_id_db = channel.id
                return channel.id
            
            # Create new channel
            channel_type = "video" if self.media_type == "video" else "music"
            channel = Channel(
                name=self.channel_name,
                description=f"Auto-imported from YouTube",
                channel_type=channel_type,
                owner_id=self.user_id
            )
            self.db.add(channel)
            self.db.flush()
            logger.info(f"   ➕ Created new {channel_type} channel: {self.channel_name}")
            self.channel_id_db = channel.id
            return channel.id
            
        except Exception as e:
            logger.error(f"   Error creating/getting channel: {e}")
            return None
    
    async def _download_track(self, track_info: dict, video_url: str = None) -> Optional[str]:
        """Download a single track/video using yt-dlp with metadata and thumbnail.

        Returns the exact final file path on success (as reported by yt-dlp
        itself, after merging/postprocessing), or None on failure. We never
        guess the resulting filename from directory listings - that approach
        is racy and can misattribute a stale/partial file left behind by a
        different (failed or timed-out) download to the wrong track.
        """
        try:
            artist = track_info.get('artist', 'Unknown')
            title = track_info.get('name', 'Unknown')
            
            # If we have the video URL directly, use it, otherwise search
            if video_url:
                download_target = video_url
                logger.debug(f"      Downloading from URL: {video_url}")
            else:
                search_query = f"ytsearch1:{artist} - {title}"
                download_target = search_query
                logger.debug(f"      Searching YouTube: {artist} - {title}")

            # Print the exact final output path (after merge/postprocessing) on
            # its own stdout line, so we can read back precisely which file was
            # produced instead of guessing from directory contents.
            print_final_path = ["--print", "after_move:filepath"]

            # Build yt-dlp command based on media type
            if self.media_type == "video":
                # Video download with quality selection
                quality_map = {
                    "2160p": "bestvideo[height<=2160]+bestaudio/best",
                    "1080p": "bestvideo[height<=1080]+bestaudio/best",
                    "720p": "bestvideo[height<=720]+bestaudio/best",
                    "480p": "bestvideo[height<=480]+bestaudio/best"
                }
                format_spec = quality_map.get(self.video_quality, "bestvideo+bestaudio/best")
                
                cmd = [
                    "yt-dlp",
                    "--format", format_spec,
                    "--merge-output-format", "mp4",  # Merge to MP4
                    "--write-thumbnail",  # Save thumbnail separately
                    "--convert-thumbnails", "jpg",  # Convert to JPG
                    "--add-metadata",
                    "--parse-metadata", "title:%(title)s",
                    "--parse-metadata", "uploader:%(artist)s",
                    "--output", os.path.join(settings.MUSIC_STORAGE_PATH, "%(artist,uploader)s - %(title)s.%(ext)s"),
                    "--no-playlist",
                    "--no-warnings",
                    "--no-check-certificate",
                    "--no-overwrites",
                    "--restrict-filenames",
                    "--retries", "5",
                    "--fragment-retries", "5",
                    *print_final_path,
                    download_target
                ]
                # Merging bestvideo+bestaudio for higher resolutions can take a
                # while (download + ffmpeg mux); give video imports more room.
                timeout_secs = 900
            else:
                # Audio-only download WITH separate thumbnail for UI
                cmd = [
                    "yt-dlp",
                    "-x",  # Extract audio only
                    "--audio-format", "mp3",  # Force MP3 format
                    "--audio-quality", "0",  # Best quality (0-9, 0 = best)
                    "--write-thumbnail",  # SAVE thumbnail separately for UI
                    "--convert-thumbnails", "jpg",  # Convert to JPG
                    "--embed-thumbnail",  # Also embed in audio file
                    "--add-metadata",  # Add metadata to file
                    "--embed-metadata",  # Embed metadata in file
                    "--parse-metadata", "title:%(title)s",  # Parse title metadata
                    "--parse-metadata", "uploader:%(artist)s",  # Parse artist from uploader
                    "--output", os.path.join(settings.MUSIC_STORAGE_PATH, "%(artist,uploader)s - %(title)s.%(ext)s"),
                    "--no-playlist",  # Don't download playlists
                    "--format", "bestaudio/best",  # Best audio quality available
                    "--no-warnings",  # Suppress warnings
                    "--no-check-certificate",  # Don't check SSL certificates
                    "--no-overwrites",  # Don't overwrite existing files
                    "--restrict-filenames",  # Restrict filenames to ASCII characters
                    "--retries", "5",
                    "--fragment-retries", "5",
                    *print_final_path,
                    download_target
                ]
                timeout_secs = 300

            returncode, stdout, stderr, final_path = await self._run_yt_dlp(cmd, timeout_secs)

            if returncode != 0 or not final_path:
                logger.error(f"      yt-dlp download failed (code {returncode})")
                if stderr:
                    logger.error(f"      stderr: {stderr[:200]}")
                if stdout:
                    logger.error(f"      stdout: {stdout[:200]}")
                return None

            if not os.path.isabs(final_path):
                final_path = os.path.join(settings.MUSIC_STORAGE_PATH, final_path)

            if not os.path.exists(final_path):
                logger.error(f"      yt-dlp reported a filepath that doesn't exist on disk: {final_path}")
                return None

            if not self._validate_media_file(final_path):
                logger.error(f"      Downloaded file failed media validation, discarding: {final_path}")
                try:
                    os.remove(final_path)
                except OSError:
                    pass
                return None

            logger.debug(f"      yt-dlp output: {stdout[-200:] if stdout else ''}")
            return final_path

        except Exception as e:
            logger.error(f"      Error downloading track: {e}")
            return None

    async def _run_yt_dlp(self, cmd: List[str], timeout_secs: int):
        """Run a yt-dlp command asynchronously.

        If the command exceeds `timeout_secs`, the entire process tree
        (including any ffmpeg child yt-dlp spawned for merging) is killed so
        it can't keep writing to disk in the background after we've given up
        on it - a leftover/partial file like that could otherwise be picked
        up and misattributed to a later track.

        Returns (returncode, stdout, stderr, final_path) where final_path is
        the last non-empty stdout line (the value printed via
        `--print after_move:filepath`), or None if it couldn't be determined.
        """
        process = await asyncio.create_subprocess_exec(
            *cmd,
            stdout=asyncio.subprocess.PIPE,
            stderr=asyncio.subprocess.PIPE,
            cwd=settings.MUSIC_STORAGE_PATH,
        )

        try:
            stdout_bytes, stderr_bytes = await asyncio.wait_for(
                process.communicate(), timeout=timeout_secs
            )
        except asyncio.TimeoutError:
            logger.error(
                f"      Download timed out after {timeout_secs}s, killing process tree (pid={process.pid})"
            )
            self._kill_process_tree(process.pid)
            try:
                await asyncio.wait_for(process.wait(), timeout=10)
            except asyncio.TimeoutError:
                pass
            return -1, "", "timeout", None

        stdout = stdout_bytes.decode("utf-8", errors="ignore")
        stderr = stderr_bytes.decode("utf-8", errors="ignore")

        final_path = None
        for line in reversed(stdout.strip().splitlines()):
            line = line.strip()
            if line:
                final_path = line
                break

        return process.returncode, stdout, stderr, final_path

    @staticmethod
    def _kill_process_tree(pid: int):
        """Kill a process and all of its descendants (e.g. an ffmpeg merge
        child spawned by yt-dlp), so a timed-out download can't keep writing
        to disk in the background."""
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
                logger.warning(f"      Failed to kill process tree via psutil: {e}")

        # Fallback if psutil isn't available: at least kill the direct child.
        try:
            os.kill(pid, 9)
        except (ProcessLookupError, OSError):
            pass

    def _validate_media_file(self, file_path: str) -> bool:
        """Verify the downloaded file actually contains the expected stream(s).

        A common failure mode is a video-only or audio-only file when
        yt-dlp's video+audio merge step is interrupted (e.g. by a timeout) or
        when the requested format combo doesn't merge cleanly. Video imports
        must have both an audio and a video stream; audio imports must have
        at least an audio stream.
        """
        try:
            result = subprocess.run(
                [
                    "ffprobe", "-v", "error",
                    "-show_entries", "stream=codec_type",
                    "-of", "csv=p=0",
                    file_path,
                ],
                capture_output=True,
                text=True,
                timeout=30,
            )
            if result.returncode != 0:
                logger.warning(f"      ffprobe failed on {file_path}: {result.stderr[:200]}")
                return False

            stream_types = {line.strip() for line in result.stdout.splitlines() if line.strip()}
            has_audio = "audio" in stream_types
            has_video = "video" in stream_types

            if self.media_type == "video":
                if not (has_audio and has_video):
                    logger.warning(
                        f"      Incomplete video file (has_audio={has_audio}, has_video={has_video}): {file_path}"
                    )
                    return False
            else:
                if not has_audio:
                    logger.warning(f"      Audio file has no audio stream: {file_path}")
                    return False

            return True
        except FileNotFoundError:
            # ffprobe isn't installed - skip validation rather than blocking all downloads
            logger.warning("      ffprobe not found, skipping media validation")
            return True
        except Exception as e:
            logger.warning(f"      Error validating media file {file_path}: {e}")
            return True
    
    async def _create_track_entry(self, track_info: dict, file_path: str):
        """Create database entry for a track.

        `file_path` is the exact final path reported by yt-dlp itself
        (captured in `_download_track` via `--print after_move:filepath`) -
        we no longer guess which file on disk belongs to this track by
        scanning for recently modified files, since that approach could
        misattribute a stale/partial file from a different download.
        """
        try:
            artist_name = track_info.get("artist", "Unknown Artist")
            title = track_info.get("name", "Unknown")
            album_name = track_info.get("album_name")
            
            # Check if track already exists in DB (avoid duplicates)
            existing_track = self.db.query(Track).filter(
                Track.title == title,
                Track.artist.has(name=artist_name)
            ).first()
            
            if existing_track:
                logger.debug(f"      Track already exists in DB: {title}")
                return existing_track
            
            thumbnail_path = None
            resolution = None
            music_dir = Path(settings.MUSIC_STORAGE_PATH)
            
            if not file_path or not os.path.exists(file_path):
                print(f"File not found for track: {artist_name} - {title}")
                return None
            
            # Look for thumbnail file (for both audio and video)
            file_base = Path(file_path).stem
            for thumb_ext in [".jpg", ".png", ".webp"]:
                thumb_file = music_dir / f"{file_base}{thumb_ext}"
                if thumb_file.exists():
                    thumbnail_path = str(thumb_file)
                    logger.debug(f"      Found thumbnail: {thumb_file.name}")
                    break
            
            # For videos, set resolution
            if self.media_type == "video":
                resolution = self.video_quality
            
            # Read metadata from the downloaded file
            try:
                if self.media_type == "video":
                    # For videos, use basic duration extraction
                    from mutagen import File
                    video = File(file_path)
                    duration = int(video.info.length) if video and hasattr(video, 'info') else track_info.get("duration", 0)
                else:
                    # For audio, use mutagen
                    file_ext = Path(file_path).suffix.lower()
                    if file_ext == '.mp3':
                        audio = MP3(file_path, ID3=EasyID3)
                    else:
                        # For .opus and other formats
                        from mutagen import File
                        audio = File(file_path, easy=True)
                    
                    duration = int(audio.info.length) if hasattr(audio, 'info') else track_info.get("duration", 0)
                    
                    # Override with file metadata if available (audio only)
                    if audio and 'artist' in audio:
                        new_artist = audio['artist'][0] if isinstance(audio['artist'], list) else audio['artist']
                        if new_artist and str(new_artist).strip():
                            artist_name = str(new_artist)
                    if audio and 'title' in audio:
                        new_title = audio['title'][0] if isinstance(audio['title'], list) else audio['title']
                        if new_title and str(new_title).strip():
                            title = str(new_title)
                    if audio and 'album' in audio and not album_name:
                        new_album = audio['album'][0] if isinstance(audio['album'], list) else audio['album']
                        if new_album and str(new_album).strip():
                            album_name = str(new_album)
            except Exception as e:
                print(f"Error reading metadata from file: {e}")
                duration = track_info.get("duration", 0)
            
            # Ensure artist_name and title are never None or empty
            if not artist_name or not str(artist_name).strip():
                artist_name = "Unknown Artist"
            if not title or not str(title).strip():
                title = "Unknown"
            
            # Get or create artist
            artist = self.db.query(Artist).filter(Artist.name == artist_name).first()
            if not artist:
                artist = Artist(name=artist_name)
                self.db.add(artist)
                self.db.commit()
                self.db.refresh(artist)
            
            # Get or create channel for this artist (Artist = Channel)
            channel = self.db.query(Channel).filter(Channel.name == artist_name).first()
            if not channel:
                # Set channel_type based on media_type: video downloads create video channels
                channel_type = "video" if self.media_type == "video" else "music"
                channel = Channel(
                    name=artist_name,
                    description=f"Channel for {artist_name}",
                    channel_type=channel_type,
                    owner_id=self.user_id
                )
                self.db.add(channel)
                self.db.commit()
                self.db.refresh(channel)
                logger.info(f"      ➕ Created {channel_type} channel for artist: {artist_name}")
            
            channel_id_for_track = channel.id
            
            # Get or create album if provided
            album = None
            if album_name and str(album_name).strip():
                album = self.db.query(Album).filter(
                    Album.title == album_name,
                    Album.artist_id == artist.id
                ).first()
                if not album:
                    album = Album(
                        title=album_name,
                        artist_id=artist.id
                    )
                    self.db.add(album)
                    self.db.commit()
                    self.db.refresh(album)
            
            # Check if track already exists
            track = self.db.query(Track).filter(
                Track.title == title,
                Track.artist_id == artist.id,
                Track.media_type == self.media_type
            ).first()
            
            if not track:
                track = Track(
                    title=title,
                    artist_id=artist.id,
                    album_id=album.id if album else None,
                    channel_id=channel_id_for_track,  # Channel based on artist, not uploader
                    duration=duration,
                    file_path=file_path,
                    media_type=self.media_type,
                    thumbnail_path=thumbnail_path,
                    resolution=resolution
                )
                self.db.add(track)
                self.db.commit()
                self.db.refresh(track)
            
            return track
            
        except Exception as e:
            print(f"Error creating track entry: {e}")
            return None
