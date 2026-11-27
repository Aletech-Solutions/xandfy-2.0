import json
import logging
from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import StreamingResponse
from ..models import User
from ..schemas import YouTubeImportRequest
from ..auth import get_current_user, get_current_user_token
from ..jobs.job_manager import job_manager
from ..jobs.download_job import is_spotify_url, spotify_url_problem

logger = logging.getLogger("xandfy.youtube")
router = APIRouter(prefix="/youtube", tags=["youtube"])


def _owned_job(job_id: str, user: User):
    job = job_manager.get_job(job_id)
    if not job or job.user_id != user.id:
        raise HTTPException(status_code=404, detail="Job not found")
    return job


@router.post("/import")
async def import_youtube_playlist(
    import_request: YouTubeImportRequest,
    current_user: User = Depends(get_current_user),
):
    """Create a download job for a YouTube / YouTube Music video or playlist, or a
    public Spotify track/album/playlist/artist (via spotDL, audio only)."""
    url = import_request.playlist_url.strip()
    low = url.lower()
    spotify = is_spotify_url(url)
    if spotify:
        problem = spotify_url_problem(url)
        if problem:
            raise HTTPException(status_code=400, detail=problem)
    elif not any(s in low for s in ("youtube.com/", "youtu.be/", "music.youtube.com")):
        raise HTTPException(status_code=400, detail="Invalid URL: use a YouTube, YouTube Music or Spotify link")

    job_id = job_manager.create_job(
        url, current_user.id, import_request.create_playlist, import_request.playlist_name,
        media_type="audio" if spotify else import_request.media_type, video_quality=import_request.video_quality,
    )
    await job_manager.start_job(job_id)
    media_type = "audio" if spotify else import_request.media_type
    logger.info(f"📥 Job {job_id} by {current_user.username}: {url} ({media_type}{', spotify' if spotify else ''})")
    return {"message": "Download job created", "job_id": job_id, "status": "starting",
            "media_type": media_type, "source": "spotify" if spotify else "youtube"}


@router.get("/jobs")
async def list_jobs(current_user: User = Depends(get_current_user)):
    """Recent and running import jobs of the current user (newest first)."""
    return job_manager.list_jobs(current_user.id)


@router.get("/jobs/{job_id}")
async def get_job_status(job_id: str, current_user: User = Depends(get_current_user)):
    return _owned_job(job_id, current_user).snapshot()


@router.post("/jobs/{job_id}/cancel")
async def cancel_job(job_id: str, current_user: User = Depends(get_current_user)):
    _owned_job(job_id, current_user)
    job_manager.cancel_job(job_id)
    return {"status": "cancelling"}


@router.get("/jobs/{job_id}/stream")
async def stream_job_progress(job_id: str, current_user: User = Depends(get_current_user_token)):
    """Server-Sent Events: a full job snapshot on connect and on every change.
    Safe to reconnect at any time."""
    _owned_job(job_id, current_user)

    async def events():
        try:
            async for snap in job_manager.get_progress_updates(job_id):
                if snap.get("keepalive"):
                    yield ": keepalive\n\n"
                else:
                    yield f"data: {json.dumps(snap)}\n\n"
        except Exception as e:  # pragma: no cover
            logger.error(f"SSE error for job {job_id}: {e}")

    return StreamingResponse(events(), media_type="text/event-stream",
                             headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"})
