import asyncio
import os
import uuid
from datetime import datetime, timedelta
from typing import Dict, Optional, List, Set
from .download_job import DownloadJob

# How many yt-dlp downloads run at the same time, across ALL jobs.
MAX_PARALLEL = int(os.environ.get("XANDFY_PARALLEL_DOWNLOADS", "3"))
KEEP_FINISHED = timedelta(hours=48)


class JobManager:
    """Keeps jobs in memory (not deleted when the progress page disconnects)
    and broadcasts state snapshots to any number of listeners."""

    def __init__(self):
        self.jobs: Dict[str, DownloadJob] = {}
        self.tasks: Dict[str, asyncio.Task] = {}
        self.listeners: Dict[str, Set[asyncio.Event]] = {}
        self._semaphore: Optional[asyncio.Semaphore] = None

    @property
    def semaphore(self) -> asyncio.Semaphore:
        if self._semaphore is None:
            self._semaphore = asyncio.Semaphore(MAX_PARALLEL)
        return self._semaphore

    def create_job(self, playlist_url: str, user_id: int, create_playlist: bool,
                   playlist_name: Optional[str], db=None, media_type: str = "audio",
                   video_quality: str = "1080p") -> str:
        self._prune()
        job_id = str(uuid.uuid4())
        self.jobs[job_id] = DownloadJob(job_id, playlist_url, user_id, create_playlist,
                                        playlist_name, None, media_type, video_quality)
        self.listeners[job_id] = set()
        return job_id

    async def start_job(self, job_id: str):
        job = self.jobs.get(job_id)
        if not job:
            raise ValueError("Job not found")
        task = asyncio.create_task(job.run(self.semaphore, lambda: self._notify(job_id)))
        self.tasks[job_id] = task
        task.add_done_callback(lambda _t: self.tasks.pop(job_id, None))
        return task

    def _notify(self, job_id: str):
        for ev in self.listeners.get(job_id, ()):
            ev.set()

    def get_job(self, job_id: str) -> Optional[DownloadJob]:
        return self.jobs.get(job_id)

    def get_job_status(self, job_id: str) -> dict:
        job = self.jobs.get(job_id)
        if not job:
            return {"error": "Job not found"}
        return job.snapshot()

    def list_jobs(self, user_id: Optional[int] = None) -> List[dict]:
        jobs = [j for j in self.jobs.values() if user_id is None or j.user_id == user_id]
        jobs.sort(key=lambda j: j.created_at, reverse=True)
        out = []
        for j in jobs:
            s = j.snapshot()
            s.pop("items", None)
            out.append(s)
        return out

    def cancel_job(self, job_id: str) -> bool:
        job = self.jobs.get(job_id)
        if not job:
            return False
        job.cancel()
        return True

    async def get_progress_updates(self, job_id: str):
        """Yield a full snapshot now, then on every change (at most ~4/s),
        with a keepalive every 15 s. Ends after the job finishes."""
        job = self.jobs.get(job_id)
        if not job:
            yield {"error": "Job not found"}
            return
        ev = asyncio.Event()
        self.listeners.setdefault(job_id, set()).add(ev)
        try:
            yield job.snapshot()
            while job.status not in ("completed", "failed", "cancelled"):
                try:
                    await asyncio.wait_for(ev.wait(), timeout=15)
                except asyncio.TimeoutError:
                    yield {"keepalive": True}
                    continue
                ev.clear()
                await asyncio.sleep(0.25)
                yield job.snapshot()
            yield job.snapshot()
        finally:
            self.listeners.get(job_id, set()).discard(ev)

    def cleanup_job(self, job_id: str):
        # Kept for API compatibility: jobs are no longer dropped when a
        # progress stream closes (that broke reconnecting). Old finished jobs
        # are pruned in _prune().
        pass

    def _prune(self):
        now = datetime.utcnow()
        for jid, job in list(self.jobs.items()):
            if job.finished_at and now - job.finished_at > KEEP_FINISHED:
                self.jobs.pop(jid, None)
                self.listeners.pop(jid, None)


job_manager = JobManager()
