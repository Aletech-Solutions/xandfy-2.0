from fastapi import APIRouter, Depends, HTTPException, Query, UploadFile, File, Form
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session, joinedload
from sqlalchemy import or_, func
from typing import List, Optional
from datetime import datetime
from ..database import get_db
from ..models import Track, Artist, Album, User, UserActivity, PlaylistTrack
from ..models import TRACK_VISIBLE
from ..schemas import TrackResponse, PaginatedResponse
from ..auth import get_current_user, get_current_user_token
from ..config import get_settings
import os
import shutil
import subprocess
import json
import uuid

router = APIRouter(prefix="/tracks", tags=["tracks"])


@router.get("/search", response_model=PaginatedResponse[TrackResponse])
def search_tracks(
    q: str = Query("", min_length=0),
    media_type: str = Query(None, regex="^(audio|video)$"),
    sort_by: str = Query("recent", regex="^(recent|title|artist)$"),
    skip: int = Query(0, ge=0),
    limit: int = Query(50, ge=1, le=500),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    base_query = db.query(Track).options(
        joinedload(Track.artist),
        joinedload(Track.album)
    ).filter(TRACK_VISIBLE)

    if media_type:
        base_query = base_query.filter(Track.media_type == media_type)

    artist_joined = False
    album_joined = False

    if q:
        base_query = base_query.join(Artist, isouter=True).join(Album, isouter=True).filter(
            or_(
                Track.title.ilike(f"%{q}%"),
                Artist.name.ilike(f"%{q}%"),
                Album.title.ilike(f"%{q}%")
            )
        )
        artist_joined = True
        album_joined = True

    if sort_by == "title":
        base_query = base_query.order_by(Track.title.asc())
    elif sort_by == "artist":
        if not artist_joined:
            base_query = base_query.join(Artist, isouter=True)
        base_query = base_query.order_by(Artist.name.asc())
    else:
        base_query = base_query.order_by(Track.created_at.desc())

    total = base_query.count()
    tracks = base_query.offset(skip).limit(limit).all()

    return {
        "items": tracks,
        "total": total,
        "skip": skip,
        "limit": limit,
        "has_more": skip + len(tracks) < total
    }


@router.get("/stats/overview", response_model=dict)
def get_tracks_stats(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Get overall tracks statistics (audio and video)"""
    audio_count = db.query(Track).filter(Track.media_type == "audio").count()
    audio_duration = db.query(func.sum(Track.duration)).filter(
        Track.media_type == "audio",
        Track.duration.isnot(None)
    ).scalar() or 0
    audio_hours = round(audio_duration / 3600, 1)

    video_count = db.query(Track).filter(Track.media_type == "video", TRACK_VISIBLE).count()
    video_duration = db.query(func.sum(Track.duration)).filter(
        Track.media_type == "video", TRACK_VISIBLE,
        Track.duration.isnot(None)
    ).scalar() or 0
    video_hours = round(video_duration / 3600, 1)

    return {
        "audio": {
            "count": audio_count,
            "total_seconds": audio_duration,
            "total_hours": audio_hours
        },
        "video": {
            "count": video_count,
            "total_seconds": video_duration,
            "total_hours": video_hours
        }
    }


@router.get("/stats/videos", response_model=dict)
def get_video_stats(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Get video-specific statistics"""
    video_count = db.query(Track).filter(Track.media_type == "video", TRACK_VISIBLE).count()
    total_duration = db.query(func.sum(Track.duration)).filter(
        Track.media_type == "video", TRACK_VISIBLE,
        Track.duration.isnot(None)
    ).scalar() or 0

    total_hours = round(total_duration / 3600, 1)
    total_minutes = int(total_duration / 60)

    return {
        "count": video_count,
        "total_seconds": total_duration,
        "total_hours": total_hours,
        "total_minutes": total_minutes
    }


@router.get("/stats/audio", response_model=dict)
def get_audio_stats(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Get audio-specific statistics"""
    audio_count = db.query(Track).filter(Track.media_type == "audio").count()
    total_duration = db.query(func.sum(Track.duration)).filter(
        Track.media_type == "audio",
        Track.duration.isnot(None)
    ).scalar() or 0

    total_hours = round(total_duration / 3600, 1)
    total_minutes = int(total_duration / 60)

    return {
        "count": audio_count,
        "total_seconds": total_duration,
        "total_hours": total_hours,
        "total_minutes": total_minutes
    }


@router.delete("/{track_id}", response_model=dict)
def delete_track(
    track_id: int,
    delete_file: bool = True,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """
    Delete a track from the database and (optionally) from disk.
    Also removes associated playlist entries and play-history records.
    """
    track = db.query(Track).filter(Track.id == track_id).first()
    if not track:
        raise HTTPException(status_code=404, detail="Track not found")

    file_path = track.file_path
    thumbnail_path = track.thumbnail_path

    # Remove FK-dependent rows first
    db.query(PlaylistTrack).filter(PlaylistTrack.track_id == track_id).delete()
    db.query(UserActivity).filter(UserActivity.track_id == track_id).delete()

    db.delete(track)
    db.commit()

    # Delete physical files after the transaction succeeds
    if delete_file and file_path and os.path.exists(file_path):
        try:
            os.remove(file_path)
        except OSError:
            pass

    if thumbnail_path and os.path.exists(thumbnail_path):
        try:
            os.remove(thumbnail_path)
        except OSError:
            pass

    return {"message": "Track deleted successfully", "id": track_id}


@router.get("/{track_id}", response_model=TrackResponse)
def get_track(
    track_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    track = db.query(Track).options(
        joinedload(Track.artist),
        joinedload(Track.album)
    ).filter(Track.id == track_id).first()
    if not track:
        raise HTTPException(status_code=404, detail="Track not found")
    return track


@router.post("/{track_id}/play", response_model=dict)
def record_play(
    track_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Record that the current user played a track (upsert play count)."""
    track = db.query(Track).filter(Track.id == track_id).first()
    if not track:
        raise HTTPException(status_code=404, detail="Track not found")

    activity = db.query(UserActivity).filter(
        UserActivity.user_id == current_user.id,
        UserActivity.track_id == track_id
    ).first()

    if activity:
        activity.play_count += 1
        activity.last_played_at = datetime.utcnow()
    else:
        activity = UserActivity(
            user_id=current_user.id,
            track_id=track_id,
            play_count=1,
            last_played_at=datetime.utcnow()
        )
        db.add(activity)

    db.commit()
    return {"play_count": activity.play_count}


@router.get("/{track_id}/stream")
def stream_track(
    track_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user_token)
):
    track = db.query(Track).filter(Track.id == track_id).first()
    if not track:
        raise HTTPException(status_code=404, detail="Track not found")
    
    if not os.path.exists(track.file_path):
        raise HTTPException(status_code=404, detail="Track file not found")
    
    # Detect media type based on file extension
    file_ext = os.path.splitext(track.file_path)[1].lower()
    media_type_map = {
        # Audio formats
        '.mp3': 'audio/mpeg',
        '.opus': 'audio/opus',
        '.m4a': 'audio/mp4',
        '.flac': 'audio/flac',
        '.wav': 'audio/wav',
        '.ogg': 'audio/ogg',
        # Video formats
        '.mp4': 'video/mp4',
        '.mkv': 'video/x-matroska',
        '.webm': 'video/webm',
        '.avi': 'video/x-msvideo',
        '.mov': 'video/quicktime'
    }
    media_type = media_type_map.get(file_ext, 'application/octet-stream')
    
    return FileResponse(
        path=track.file_path,
        media_type=media_type,
        filename=os.path.basename(track.file_path)
    )


THUMB_CACHE_DIR = os.environ.get("XANDFY_THUMB_CACHE", "/app/data/thumbcache")
THUMB_WIDTHS = (160, 320, 480, 640)
THUMB_HEADERS = {"Cache-Control": "private, max-age=604800"}


def _resized_thumbnail(src: str, track_id: int, width: int) -> Optional[str]:
    """Return a cached JPEG of `src` scaled to `width` px (created on first
    request). The cache key includes the source mtime, so a replaced
    thumbnail produces a new file."""
    try:
        from PIL import Image
    except ImportError:
        return None
    try:
        mtime = int(os.path.getmtime(src))
        os.makedirs(THUMB_CACHE_DIR, exist_ok=True)
        out = os.path.join(THUMB_CACHE_DIR, f"{track_id}_{width}_{mtime}.jpg")
        if os.path.exists(out):
            return out
        with Image.open(src) as im:
            im = im.convert("RGB")
            if im.width > width:
                im = im.resize((width, max(1, round(im.height * width / im.width))), Image.LANCZOS)
            tmp = out + ".tmp"
            im.save(tmp, "JPEG", quality=82, optimize=True, progressive=True)
            os.replace(tmp, out)
        return out
    except Exception:
        return None


_IMAGE_MAGIC = (b"\xff\xd8\xff", b"\x89PNG", b"RIFF", b"GIF8")


def _is_image(path: str) -> bool:
    try:
        with open(path, "rb") as f:
            return f.read(8).startswith(_IMAGE_MAGIC)
    except OSError:
        return False


@router.get("/{track_id}/thumbnail")
def get_track_thumbnail(
    track_id: int,
    w: Optional[int] = Query(None, description="Width in px (160/320/480/640); omit for the original"),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user_token)
):
    """Get track thumbnail image (optionally a small cached copy)."""
    row = db.query(Track.thumbnail_path).filter(Track.id == track_id).first()
    if not row:
        raise HTTPException(status_code=404, detail="Track not found")
    thumb = row[0]
    if not thumb or not os.path.exists(thumb) or not _is_image(thumb):
        if thumb:
            # Missing or corrupt file: forget it, so the track is treated as
            # having no thumbnail (videos without one are hidden from lists).
            db.query(Track).filter(Track.id == track_id).update({Track.thumbnail_path: None})
            db.commit()
        raise HTTPException(status_code=404, detail="Thumbnail not found")

    if w:
        width = min(THUMB_WIDTHS, key=lambda x: abs(x - w))
        small = _resized_thumbnail(thumb, track_id, width)
        if small:
            return FileResponse(path=small, media_type="image/jpeg", headers=THUMB_HEADERS)

    return FileResponse(path=thumb, media_type="image/jpeg", headers=THUMB_HEADERS)


@router.post("/upload", response_model=TrackResponse)
async def upload_track(
    file: UploadFile = File(...),
    title: Optional[str] = Form(None),
    artist_name: Optional[str] = Form(None),
    album_name: Optional[str] = Form(None),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Upload a video or audio file"""
    settings = get_settings()

    # Check file size (2GB limit)
    max_size = 2 * 1024 * 1024 * 1024  # 2GB
    file.file.seek(0, 2)  # Seek to end
    file_size = file.file.tell()
    file.file.seek(0)  # Reset to beginning

    if file_size > max_size:
        raise HTTPException(
            status_code=400,
            detail=f"File size ({file_size / (1024*1024):.1f}MB) exceeds maximum allowed size (2GB)"
        )

    # Validate file type
    allowed_extensions = {'.mp4', '.mkv', '.webm', '.avi', '.mov', '.mp3', '.opus', '.m4a', '.flac', '.wav', '.ogg'}
    file_ext = os.path.splitext(file.filename)[1].lower()

    if file_ext not in allowed_extensions:
        raise HTTPException(
            status_code=400,
            detail=f"File type {file_ext} not supported. Allowed types: {', '.join(allowed_extensions)}"
        )

    # Determine media type
    video_extensions = {'.mp4', '.mkv', '.webm', '.avi', '.mov'}
    media_type = 'video' if file_ext in video_extensions else 'audio'

    # Generate unique filename and sanitize
    unique_id = str(uuid.uuid4())[:8]
    # Remove path separators and null bytes for security
    sanitized_filename = file.filename.replace('\\', '_').replace('/', '_').replace('\0', '_')
    safe_filename = f"{unique_id}_{sanitized_filename}"
    file_path = os.path.join(settings.MUSIC_STORAGE_PATH, safe_filename)

    # Ensure storage directory exists
    os.makedirs(settings.MUSIC_STORAGE_PATH, exist_ok=True)

    # Save uploaded file
    try:
        with open(file_path, "wb") as buffer:
            shutil.copyfileobj(file.file, buffer)
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to save file: {str(e)}")

    # Track created files for cleanup on error
    created_files = [file_path]

    # Extract metadata using ffprobe
    try:
        result = subprocess.run(
            [
                'ffprobe',
                '-v', 'quiet',
                '-print_format', 'json',
                '-show_format',
                '-show_streams',
                file_path
            ],
            capture_output=True,
            text=True,
            timeout=30
        )

        if result.returncode == 0:
            metadata = json.loads(result.stdout)
            format_info = metadata.get('format', {})
            streams = metadata.get('streams', [])

            # Get duration
            duration = float(format_info.get('duration', 0))

            # Get resolution for video
            resolution = None
            if media_type == 'video':
                for stream in streams:
                    if stream.get('codec_type') == 'video':
                        width = stream.get('width')
                        height = stream.get('height')
                        if width and height:
                            if height >= 2160:
                                resolution = '4K'
                            elif height >= 1080:
                                resolution = '1080p'
                            elif height >= 720:
                                resolution = '720p'
                            else:
                                resolution = f'{height}p'
                        break

            # Get metadata tags
            tags = format_info.get('tags', {})
            extracted_title = tags.get('title', tags.get('TITLE', ''))
            extracted_artist = tags.get('artist', tags.get('ARTIST', tags.get('album_artist', tags.get('ALBUM_ARTIST', ''))))
            extracted_album = tags.get('album', tags.get('ALBUM', ''))
        else:
            duration = 0
            resolution = None
            extracted_title = ''
            extracted_artist = ''
            extracted_album = ''
    except Exception as e:
        print(f"Error extracting metadata: {e}")
        duration = 0
        resolution = None
        extracted_title = ''
        extracted_artist = ''
        extracted_album = ''

    # Use provided values or fall back to extracted metadata
    final_title = title or extracted_title or os.path.splitext(file.filename)[0]
    final_artist_name = artist_name or extracted_artist or 'Unknown Artist'
    final_album_name = album_name or extracted_album

    # Get or create artist
    artist = db.query(Artist).filter(Artist.name == final_artist_name).first()
    if not artist:
        artist = Artist(name=final_artist_name)
        db.add(artist)
        db.flush()

    # Get or create album if provided
    album = None
    if final_album_name:
        album = db.query(Album).filter(
            Album.title == final_album_name,
            Album.artist_id == artist.id
        ).first()
        if not album:
            album = Album(title=final_album_name, artist_id=artist.id)
            db.add(album)
            db.flush()

    # Generate thumbnail for video
    thumbnail_path = None
    if media_type == 'video':
        thumbnail_filename = f"{unique_id}_thumb.jpg"
        thumbnail_path = os.path.join(settings.MUSIC_STORAGE_PATH, thumbnail_filename)
        try:
            subprocess.run(
                [
                    'ffmpeg',
                    '-i', file_path,
                    '-ss', '00:00:01',
                    '-vframes', '1',
                    '-vf', 'scale=640:360',
                    thumbnail_path
                ],
                capture_output=True,
                timeout=30,
                check=True
            )
            created_files.append(thumbnail_path)
        except Exception as e:
            print(f"Error generating thumbnail: {e}")
            thumbnail_path = None

    # Create track record with error handling
    try:
        track = Track(
            title=final_title,
            artist_id=artist.id,
            album_id=album.id if album else None,
            file_path=file_path,
            duration=int(duration) if duration else None,
            media_type=media_type,
            resolution=resolution,
            thumbnail_path=thumbnail_path,
            created_at=datetime.utcnow()
        )

        db.add(track)
        db.commit()
        db.refresh(track)

        return track
    except Exception as e:
        # Clean up uploaded files on database error
        db.rollback()
        for file_to_remove in created_files:
            if os.path.exists(file_to_remove):
                try:
                    os.remove(file_to_remove)
                except OSError:
                    pass
        raise HTTPException(status_code=500, detail=f"Failed to create track record: {str(e)}")


