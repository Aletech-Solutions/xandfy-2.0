import logging
from fastapi import APIRouter, Depends
from ..auth import get_current_user
from ..models import User
from ..jobs.music_scanner import run_scan

logger = logging.getLogger("xandfy.scanner_api")
router = APIRouter(prefix="/scanner", tags=["scanner"])


@router.post("/scan")
def trigger_manual_scan(current_user: User = Depends(get_current_user)):
    """
    Trigger a manual scan of the music directory.
    This will scan immediately instead of waiting for the scheduled scan.
    """
    logger.info(f"📡 Manual scan triggered by user: {current_user.username}")
    
    try:
        stats = run_scan()
        logger.info(f"✓ Manual scan completed: {stats}")
        
        return {
            "message": "Scan completed successfully",
            "stats": stats
        }
    except Exception as e:
        logger.error(f"✗ Manual scan failed: {e}")
        return {
            "message": "Scan failed",
            "error": str(e)
        }


@router.get("/status")
def get_scanner_status(current_user: User = Depends(get_current_user)):
    """Get the status of the music scanner"""
    from ..jobs.music_scanner import music_scanner
    from pathlib import Path
    import os
    
    music_path = Path(music_scanner.music_path)
    
    # Count files in directory by format
    file_count = 0
    files_by_format = {}
    
    if music_path.exists():
        for fmt in music_scanner.supported_formats:
            pattern = f"*{fmt}"
            files = list(music_path.rglob(pattern))
            count = len(files)
            if count > 0:
                files_by_format[fmt] = count
                file_count += count
    
    return {
        "music_directory": str(music_scanner.music_path),
        "directory_exists": music_path.exists(),
        "total_files": file_count,
        "files_by_format": files_by_format,
        "supported_formats": list(music_scanner.supported_formats),
        "scan_interval": "5 minutes"
    }


@router.get("/files")
def list_music_files(current_user: User = Depends(get_current_user)):
    """List all music files found in the directory"""
    from ..jobs.music_scanner import music_scanner
    from pathlib import Path
    
    music_path = Path(music_scanner.music_path)
    
    files_list = []
    
    if music_path.exists():
        # Use the same logic as the scanner
        for file_path in music_path.rglob("*"):
            if file_path.is_file() and file_path.suffix.lower() in music_scanner.supported_formats:
                files_list.append({
                    "name": file_path.name,
                    "format": file_path.suffix.lower(),
                    "size": file_path.stat().st_size,
                    "path": str(file_path.relative_to(music_path))
                })
    
    return {
        "music_directory": str(music_path),
        "total_files": len(files_list),
        "files": files_list[:50]  # Limit to first 50 for performance
    }


@router.post("/cleanup-duplicates")
def cleanup_duplicates(current_user: User = Depends(get_current_user)):
    """Remove duplicate tracks from database"""
    from sqlalchemy.orm import Session
    from ..database import get_db
    from ..models import Track
    from collections import defaultdict
    
    db = next(get_db())
    
    try:
        # Find duplicates
        all_tracks = db.query(Track).all()
        tracks_by_key = defaultdict(list)
        
        for track in all_tracks:
            key = (track.title.lower().strip(), track.artist_id)
            tracks_by_key[key].append(track)
        
        duplicates_removed = 0
        for key, tracks in tracks_by_key.items():
            if len(tracks) > 1:
                # Keep the first one, remove others
                for track in tracks[1:]:
                    db.delete(track)
                    duplicates_removed += 1
        
        db.commit()
        
        return {
            "message": "Duplicates removed successfully",
            "removed": duplicates_removed
        }
    except Exception as e:
        db.rollback()
        return {
            "message": "Error removing duplicates",
            "error": str(e)
        }
    finally:
        db.close()
