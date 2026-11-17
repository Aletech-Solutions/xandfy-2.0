import asyncio
import uuid
from typing import Dict, Optional
from datetime import datetime
from .download_job import DownloadJob

class JobManager:
    def __init__(self):
        self.jobs: Dict[str, DownloadJob] = {}
        self.active_jobs: Dict[str, asyncio.Task] = {}
        self.progress_queues: Dict[str, asyncio.Queue] = {}
    
    def create_job(self, playlist_url: str, user_id: int, create_playlist: bool, playlist_name: Optional[str], db, media_type: str = "audio", video_quality: str = "1080p") -> str:
        """Create a new download job"""
        job_id = str(uuid.uuid4())
        job = DownloadJob(job_id, playlist_url, user_id, create_playlist, playlist_name, db, media_type, video_quality)
        self.jobs[job_id] = job
        self.progress_queues[job_id] = asyncio.Queue()
        return job_id
    
    async def start_job(self, job_id: str):
        """Start executing a job"""
        if job_id not in self.jobs:
            raise ValueError("Job not found")
        
        job = self.jobs[job_id]
        
        async def progress_callback(data):
            """Callback to send progress updates"""
            if job_id in self.progress_queues:
                await self.progress_queues[job_id].put(data)
        
        # Start the job in background
        task = asyncio.create_task(job.run(progress_callback))
        self.active_jobs[job_id] = task
        
        return task
    
    def get_job(self, job_id: str) -> Optional[DownloadJob]:
        """Get job by ID"""
        return self.jobs.get(job_id)
    
    def get_job_status(self, job_id: str) -> dict:
        """Get job status"""
        job = self.jobs.get(job_id)
        if not job:
            return {"error": "Job not found"}
        
        return {
            "job_id": job_id,
            "status": job.status,
            "progress": job.progress,
            "total_tracks": job.total_tracks,
            "current_track": job.current_track,
            "downloaded_tracks": len(job.downloaded_tracks),
            "errors": job.errors,
            "created_at": job.created_at.isoformat()
        }
    
    async def get_progress_updates(self, job_id: str):
        """Get progress updates for a job (async generator)"""
        if job_id not in self.progress_queues:
            yield {"error": "Job not found"}
            return
        
        queue = self.progress_queues[job_id]
        
        while True:
            try:
                # Wait for new progress update
                data = await asyncio.wait_for(queue.get(), timeout=1.0)
                yield data
                
                # Stop if job is completed or failed
                if data.get("status") in ["completed", "failed"]:
                    break
            except asyncio.TimeoutError:
                # Send keepalive
                yield {"keepalive": True}
            except Exception as e:
                yield {"error": str(e)}
                break
    
    def cleanup_job(self, job_id: str):
        """Cleanup job resources"""
        if job_id in self.progress_queues:
            del self.progress_queues[job_id]
        if job_id in self.active_jobs:
            del self.active_jobs[job_id]

# Global job manager instance
job_manager = JobManager()
