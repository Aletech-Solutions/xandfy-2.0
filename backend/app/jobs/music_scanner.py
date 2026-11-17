import os
import time
import logging
from pathlib import Path
from typing import List, Set
from datetime import datetime
from sqlalchemy.orm import Session
from mutagen.mp3 import MP3
from mutagen.easyid3 import EasyID3
from mutagen import MutagenError
from ..models import Artist, Album, Track, Channel
from ..config import get_settings
from ..database import SessionLocal

settings = get_settings()
logger = logging.getLogger("xandfy.scanner")


# Files found to be extra copies of an already indexed track; skipped on
# later scans so their metadata isn't re-read every 5 minutes.
_KNOWN_DUPLICATES: Set[str] = set()


class MusicScanner:
    """Scanner que procura por novos arquivos de música/vídeo e atualiza o banco de dados"""
    
    def __init__(self):
        self.music_path = Path(settings.MUSIC_STORAGE_PATH)
        self.audio_formats = {'.mp3', '.opus', '.m4a', '.flac', '.wav', '.ogg'}
        self.video_formats = {'.mp4', '.mkv', '.webm', '.avi', '.mov'}
        self.supported_formats = self.audio_formats | self.video_formats
        self.scanned_files: Set[str] = set()
        self.total_files_in_db = 0
        
    def scan_and_update(self) -> dict:
        """
        Escaneia o diretório de música e atualiza o banco de dados.
        Retorna estatísticas da operação.
        """
        logger.info("=" * 80)
        logger.info("🔍 MEDIA SCANNER - Starting scan (Audio & Video)")
        logger.info(f"   Directory: {self.music_path}")
        logger.info(f"   Time: {datetime.now().strftime('%Y-%m-%d %H:%M:%S')}")
        logger.info("=" * 80)
        
        if not self.music_path.exists():
            logger.warning(f"⚠️  Music directory does not exist: {self.music_path}")
            os.makedirs(self.music_path, exist_ok=True)
            logger.info(f"✓ Created music directory")
            return {
                "status": "directory_created",
                "new_files": 0,
                "updated_files": 0,
                "errors": 0
            }
        
        db = SessionLocal()
        stats = {
            "new_files": 0,
            "updated_files": 0,
            "skipped_files": 0,
            "errors": 0,
            "total_files_found": 0,
            "total_in_db": 0
        }
        
        try:
            # Get all existing tracks from database
            # Only the paths are needed - loading 10k+ full ORM rows every
            # 5 minutes was wasted work.
            existing_file_paths = {row[0] for row in db.query(Track.file_path).all() if row[0]}
            stats["total_in_db"] = len(existing_file_paths)
            
            logger.info(f"📊 Files currently in database: {stats['total_in_db']}")
            
            # Find all music files
            music_files = self._find_music_files()
            stats["total_files_found"] = len(music_files)
            
            logger.info(f"📁 Music files found in directory: {stats['total_files_found']}")
            
            if not music_files:
                logger.info("ℹ️  No music files found")
                return stats
            
            # Process each file
            for file_path in music_files:
                file_path_str = str(file_path)
                
                # Skip if already in database (or a known duplicate copy)
                if file_path_str in existing_file_paths or file_path_str in _KNOWN_DUPLICATES:
                    stats["skipped_files"] += 1
                    continue

                # Leave files still being written/moved for the next scan
                try:
                    if os.path.getmtime(file_path_str) > time.time() - 120:
                        continue
                except OSError:
                    continue
                
                # Process each file in its own nested transaction (savepoint)
                try:
                    logger.info(f"   📝 Processing: {file_path.name}")
                    track = self._process_music_file(file_path, db)
                    
                    if track and file_path_str in _KNOWN_DUPLICATES:
                        db.rollback()
                        stats["skipped_files"] += 1
                        logger.info(f"      ⏭  Duplicate copy of track {track.id}, ignored")
                    elif track:
                        db.commit()
                        stats["new_files"] += 1
                        logger.info(f"      ✓ Added to DB (ID: {track.id})")
                        # Update set so duplicates in this scan are detected
                        existing_file_paths.add(file_path_str)
                    else:
                        db.rollback()
                        stats["errors"] += 1
                        logger.warning(f"      ✗ Failed to process: {file_path.name}")
                        
                except Exception as e:
                    stats["errors"] += 1
                    logger.error(f"      ✗ Error processing {file_path.name}: {e}")
                    try:
                        db.rollback()
                    except Exception:
                        pass
            
            # Log summary
            logger.info("=" * 80)
            logger.info("✅ MEDIA SCANNER - Scan completed")
            logger.info(f"   Total files found: {stats['total_files_found']}")
            logger.info(f"   New files added: {stats['new_files']}")
            logger.info(f"   Files skipped: {stats['skipped_files']}")
            logger.info(f"   Errors: {stats['errors']}")
            logger.info(f"   Total in DB now: {stats['total_in_db'] + stats['new_files']}")
            logger.info("=" * 80)
            
        except Exception as e:
            logger.error(f"❌ Scanner error: {e}", exc_info=True)
            db.rollback()
            stats["errors"] += 1
        finally:
            db.close()
        
        return stats
    
    def _find_music_files(self) -> List[Path]:
        """Encontra todos os arquivos de áudio/vídeo no diretório"""
        media_files = []
        files_by_format = {}
        
        logger.info(f"   Scanning directory: {self.music_path}")
        logger.info(f"   Audio formats: {self.audio_formats}")
        logger.info(f"   Video formats: {self.video_formats}")
        
        # os.scandir reuses the directory entry type, so (unlike rglob +
        # is_file) it doesn't stat every one of the ~21k files on the NTFS/USB
        # disk. Files changed in the last 2 minutes are left for the next scan
        # so an import that is still finishing isn't indexed twice (checked
        # in scan_and_update, only for files not already in the database).
        stack = [str(self.music_path)]
        while stack:
            current = stack.pop()
            try:
                with os.scandir(current) as it:
                    for entry in it:
                        try:
                            if entry.is_dir(follow_symlinks=False):
                                stack.append(entry.path)
                                continue
                            suffix = os.path.splitext(entry.name)[1].lower()
                            if suffix not in self.supported_formats or ".part" in entry.name or ".temp." in entry.name:
                                continue
                        except OSError:
                            continue
                        media_files.append(Path(entry.path))
                        files_by_format[suffix] = files_by_format.get(suffix, 0) + 1
            except OSError as e:
                logger.warning(f"   Cannot read {current}: {e}")
        
        logger.info(f"📁 Found {len(media_files)} media files total")
        for fmt, count in sorted(files_by_format.items()):
            media_type_label = "video" if fmt in self.video_formats else "audio"
            logger.info(f"   {fmt} ({media_type_label}): {count} files")
        
        return sorted(media_files)
    
    def _process_music_file(self, file_path: Path, db: Session) -> Track:
        """
        Processa um arquivo de música/vídeo, extrai metadados e adiciona ao banco de dados.
        """
        try:
            # Detect media type
            file_ext = file_path.suffix.lower()
            media_type = 'video' if file_ext in self.video_formats else 'audio'
            
            # Look for thumbnail
            thumbnail_path = self._find_thumbnail(file_path)
            
            # Detect resolution for videos
            resolution = None
            if media_type == 'video':
                resolution = self._detect_video_resolution(file_path)
            
            # Extract metadata using mutagen
            metadata = self._extract_metadata(file_path)
            
            if not metadata:
                logger.warning(f"      No metadata found for: {file_path.name}")
                # Use filename as fallback
                metadata = self._metadata_from_filename(file_path)
            
            # Get or create artist
            artist_name = metadata.get("artist") or "Unknown Artist"
            # Ensure artist_name is never None or empty
            if not artist_name or not artist_name.strip():
                artist_name = "Unknown Artist"
            
            artist = db.query(Artist).filter(Artist.name == artist_name).first()
            
            if not artist:
                artist = Artist(name=artist_name)
                db.add(artist)
                db.flush()
                logger.debug(f"      ➕ Created artist: {artist_name}")
            
            # Get or create channel for this artist (Artist = Channel)
            channel = db.query(Channel).filter(Channel.name == artist_name).first()
            if not channel:
                channel = Channel(
                    name=artist_name,
                    description=f"Channel for {artist_name}",
                    owner_id=None,
                    channel_type='video' if media_type == 'video' else 'music',
                )
                db.add(channel)
                db.flush()
                logger.debug(f"      ➕ Created channel for artist: {artist_name} ({channel.channel_type})")
            
            # Get or create album if available
            album = None
            album_name = metadata.get("album")
            
            # Only create album if we have a valid name
            if album_name and album_name.strip():
                album = db.query(Album).filter(
                    Album.title == album_name,
                    Album.artist_id == artist.id
                ).first()
                
                if not album:
                    album = Album(
                        title=album_name,
                        artist_id=artist.id,
                    )
                    db.add(album)
                    db.flush()
                    logger.debug(f"      ➕ Created album: {album_name}")
            
            # Create track
            title = metadata.get("title") or file_path.stem
            # Ensure title is never None or empty
            if not title or not title.strip():
                title = file_path.stem
            
            # Check if track already exists (same title, artist AND media
            # type - an MP3 and an MP4 of the same song are two tracks).
            existing_track = db.query(Track).filter(
                Track.title == title,
                Track.artist_id == artist.id,
                Track.media_type == media_type,
            ).first()
            
            if existing_track:
                # A second copy of a file that is already indexed: ignore it.
                # (Re-pointing the row here made rows flip between the two
                # files - and between audio and video - on every scan.)
                if existing_track.file_path != str(file_path) and existing_track.file_path \
                        and os.path.exists(existing_track.file_path):
                    _KNOWN_DUPLICATES.add(str(file_path))
                    return existing_track
                # Otherwise the old file is gone (renamed/moved): re-point.
                updated = False
                if existing_track.file_path != str(file_path):
                    existing_track.file_path = str(file_path)
                    existing_track.duration = metadata.get("duration", 0)
                    existing_track.media_type = media_type
                    existing_track.thumbnail_path = thumbnail_path
                    existing_track.resolution = resolution
                    updated = True
                    logger.debug(f"      🔄 Updated track: {title}")
                # Update thumbnail if wasn't set before
                if not existing_track.thumbnail_path and thumbnail_path:
                    existing_track.thumbnail_path = thumbnail_path
                    updated = True
                    logger.debug(f"      🖼️  Added thumbnail: {title}")
                # Ensure channel is set based on artist
                if not existing_track.channel_id:
                    existing_track.channel_id = channel.id
                    updated = True
                    logger.debug(f"      📺 Assigned channel: {artist_name}")
                return existing_track
            
            # Create new track (with channel based on artist)
            track = Track(
                title=title,
                artist_id=artist.id,
                album_id=album.id if album else None,
                channel_id=channel.id,  # Channel based on artist
                duration=metadata.get("duration", 0),
                file_path=str(file_path),
                media_type=media_type,
                thumbnail_path=thumbnail_path,
                resolution=resolution,
            )
            
            db.add(track)
            db.flush()
            
            return track
            
        except Exception as e:
            logger.error(f"Error processing file {file_path.name}: {e}")
            return None
    
    def _extract_metadata(self, file_path: Path) -> dict:
        """Extrai metadados de um arquivo de música usando mutagen"""
        try:
            if file_path.suffix.lower() == '.mp3':
                audio = MP3(file_path, ID3=EasyID3)
            else:
                # For other formats, use generic mutagen
                from mutagen import File
                audio = File(file_path, easy=True)
            
            if not audio:
                return {}
            
            metadata = {
                "title": self._get_tag(audio, "title"),
                "artist": self._get_tag(audio, "artist"),
                "album": self._get_tag(audio, "album"),
                "genre": self._get_tag(audio, "genre"),
                "date": self._get_tag(audio, "date"),
                "duration": int(audio.info.length) if hasattr(audio, 'info') and hasattr(audio.info, 'length') else 0
            }
            
            return metadata
            
        except MutagenError as e:
            logger.debug(f"Mutagen error for {file_path.name}: {e}")
            return {}
        except Exception as e:
            logger.debug(f"Error extracting metadata from {file_path.name}: {e}")
            return {}
    
    def _get_tag(self, audio, tag_name: str) -> str:
        """Obtém uma tag do arquivo de áudio de forma segura"""
        try:
            if tag_name in audio:
                value = audio[tag_name]
                if isinstance(value, list) and len(value) > 0:
                    return str(value[0])
                return str(value)
        except:
            pass
        return None
    
    def _metadata_from_filename(self, file_path: Path) -> dict:
        """
        Tenta extrair metadados do nome do arquivo.
        Formato esperado: "Artist - Title.mp3" ou "Artist - Title.opus"
        """
        filename = file_path.stem
        
        # Try to split by " - "
        if " - " in filename:
            parts = filename.split(" - ", 1)
            return {
                "artist": parts[0].strip(),
                "title": parts[1].strip(),
                "duration": 0
            }
        
        # Fallback: use filename as title
        return {
            "artist": "Unknown Artist",
            "title": filename,
            "duration": 0
        }
    
    def _find_thumbnail(self, file_path: Path) -> str:
        """
        Procura por thumbnail associada ao arquivo.
        Procura por: filename.jpg, filename.png, filename.webp
        """
        base_name = file_path.stem
        parent_dir = file_path.parent
        
        for thumb_ext in ['.jpg', '.jpeg', '.png', '.webp']:
            thumb_path = parent_dir / f"{base_name}{thumb_ext}"
            if thumb_path.exists():
                logger.debug(f"      🖼️  Found thumbnail: {thumb_path.name}")
                return str(thumb_path)
        
        return None
    
    def _detect_video_resolution(self, file_path: Path) -> str:
        """
        Tenta detectar a resolução do vídeo.
        Procura por padrões no nome do arquivo: 1080p, 720p, 4K, etc.
        """
        filename_lower = file_path.stem.lower()
        
        # Check for resolution patterns in filename
        resolution_patterns = {
            '2160p': '2160p',
            '4k': '2160p',
            '1080p': '1080p',
            'fhd': '1080p',
            '720p': '720p',
            'hd': '720p',
            '480p': '480p',
            'sd': '480p'
        }
        
        for pattern, resolution in resolution_patterns.items():
            if pattern in filename_lower:
                logger.debug(f"      📐 Detected resolution: {resolution}")
                return resolution
        
        # Default to HD if not specified
        return '720p'


# Global scanner instance
music_scanner = MusicScanner()


def run_scan():
    """Função para ser chamada pelo scheduler"""
    return music_scanner.scan_and_update()
