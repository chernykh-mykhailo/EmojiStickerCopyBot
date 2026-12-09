"""Background cut-out jobs: the picture is cut frame by frame, the browser polls for progress"""

import asyncio
import secrets
import time
from dataclasses import dataclass, field

from services.stats_service import StatsService
from web import media
from web.timing import timed_slot

TTL_SECONDS = 1800
MAX_PER_USER = 6


@dataclass
class CutoutJob:
    user_id: int
    total: int
    task: asyncio.Task | None = None  # resolves into the PNG bytes
    done: int = 0
    created: float = field(default_factory=time.time)


class CutoutStore:
    def __init__(self, limit: asyncio.Semaphore, stats: StatsService):
        self._limit = limit
        self._stats = stats
        self._jobs: dict[str, CutoutJob] = {}
        self._queues: dict[int, asyncio.Lock] = {}

    def start(self, user_id: int, data: bytes, frames: int, model: str) -> str:
        self._evict(user_id)
        job = CutoutJob(user_id, frames)
        job.task = asyncio.create_task(self._run(job, data, model))
        # A user may walk away: don't let asyncio report the error as lost
        job.task.add_done_callback(lambda done: done.cancelled() or done.exception())
        job_id = secrets.token_urlsafe(12)
        self._jobs[job_id] = job
        return job_id

    def get(self, user_id: int, job_id: str) -> CutoutJob | None:
        job = self._jobs.get(job_id)
        return job if job and job.user_id == user_id else None

    async def _run(self, job: CutoutJob, data: bytes, model: str) -> bytes:
        def on_frame(done: int):
            job.done = done

        # one cut-out per user at a time, like encodings
        async with self._queues.setdefault(job.user_id, asyncio.Lock()):
            async with timed_slot(self._limit, self._stats, "cutout", job.user_id):
                return await asyncio.to_thread(
                    media.cutout_sheet, data, job.total, model, on_frame
                )

    def _evict(self, user_id: int):
        now = time.time()
        for key in [k for k, j in self._jobs.items() if now - j.created > TTL_SECONDS]:
            del self._jobs[key]
        mine = [k for k, j in self._jobs.items() if j.user_id == user_id]
        for key in mine[: max(0, len(mine) - MAX_PER_USER + 1)]:
            del self._jobs[key]
