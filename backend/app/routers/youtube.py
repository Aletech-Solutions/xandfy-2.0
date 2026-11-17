import logging
from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session
import json
import asyncio
from ..database import get_db
from ..models import User
from ..schemas import YouTubeImportRequest
from ..auth import get_current_user, get_current_user_token
from ..jobs.job_manager import job_manager

logger = logging.getLogger("xandfy.youtube")
router = APIRouter(prefix="/youtube", tags=["youtube"])


@router.post("/import")
async def import_youtube_playlist(
    import_request: YouTubeImportRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Create a new download job from YouTube/YouTube Music"""
    logger.info(f"📥 Import request from user {current_user.username}")
    logger.info(f"   URL: {import_request.playlist_url}")
    logger.info(f"   Media Type: {import_request.media_type}")
    logger.info(f"   Create playlist: {import_request.create_playlist}")
    if import_request.playlist_name:
        logger.info(f"   Playlist name: {import_request.playlist_name}")
    if import_request.media_type == "video":
        logger.info(f"   Video Quality: {import_request.video_quality}")
    
    # Validate URL - Accept YouTube and YouTube Music URLs
    url = import_request.playlist_url.lower()
    valid_youtube = ("youtube.com/playlist" in url or 
                    "youtube.com/watch" in url or
                    "youtu.be/" in url or
                    "music.youtube.com" in url)
    
    if not valid_youtube:
        logger.warning(f"⚠️  Invalid YouTube URL: {import_request.playlist_url}")
        raise HTTPException(status_code=400, detail="Invalid YouTube/YouTube Music URL")
    
    # Create new job with media_type and video_quality
    job_id = job_manager.create_job(
        import_request.playlist_url,
        current_user.id,
        import_request.create_playlist,
        import_request.playlist_name,
        db,
        media_type=import_request.media_type,
        video_quality=import_request.video_quality
    )
    
    logger.info(f"✓ Job created with ID: {job_id}")
    
    # Start job in background
    asyncio.create_task(job_manager.start_job(job_id))
    logger.info(f"🚀 Job {job_id} started in background")
    
    return {
        "message": "Download job created",
        "job_id": job_id,
        "status": "starting",
        "media_type": import_request.media_type
    }


@router.get("/jobs/{job_id}")
async def get_job_status(
    job_id: str,
    current_user: User = Depends(get_current_user)
):
    """Get job status"""
    logger.debug(f"Job status requested for: {job_id}")
    status = job_manager.get_job_status(job_id)
    if "error" in status:
        logger.warning(f"Job not found: {job_id}")
        raise HTTPException(status_code=404, detail="Job not found")
    return status


@router.get("/jobs/{job_id}/stream")
async def stream_job_progress(
    job_id: str,
    current_user: User = Depends(get_current_user_token)
):
    """Stream job progress using Server-Sent Events"""
    logger.info(f"📡 SSE stream started for job: {job_id} by user {current_user.username}")
    
    async def event_generator():
        try:
            async for progress in job_manager.get_progress_updates(job_id):
                # Log progress updates
                if progress.get("track_name"):
                    logger.debug(f"   [{job_id}] {progress.get('message', 'Progress update')}")
                
                # Format as Server-Sent Event
                yield f"data: {json.dumps(progress)}\n\n"
                
                # Stop streaming if job is done
                if progress.get("status") in ["completed", "failed"]:
                    if progress.get("status") == "completed":
                        logger.info(f"✓ Job {job_id} completed successfully - {progress.get('downloaded_count', 0)} tracks")
                    else:
                        logger.error(f"✗ Job {job_id} failed: {progress.get('message', 'Unknown error')}")
                    break
        except Exception as e:
            logger.error(f"✗ SSE stream error for job {job_id}: {str(e)}")
            yield f"data: {json.dumps({'error': str(e)})}\n\n"
        finally:
            # Cleanup after stream ends
            logger.info(f"🔌 SSE stream closed for job: {job_id}")
            job_manager.cleanup_job(job_id)
    
    return StreamingResponse(
        event_generator(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "Connection": "keep-alive",
            "X-Accel-Buffering": "no"
        }
    )
