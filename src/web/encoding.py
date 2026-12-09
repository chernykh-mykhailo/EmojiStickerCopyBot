"""Turning uploaded frames into sticker files without holding the request"""

import asyncio
from collections import defaultdict

from services.stats_service import StatsService
from web import media
from web.timing import timed_slot


def _encode(frames: list[bytes], fps: int, sticker_type: str) -> bytes:
    """A single frame makes a static sticker, several make a video one"""
    if len(frames) > 1:
        return media.encode_video_sticker(frames, fps, sticker_type)
    return media.encode_static_sticker(frames[0], sticker_type)


class StickerEncoder:
    """One sticker per user at a time, so a big batch can't take every slot"""

    def __init__(self, limit: asyncio.Semaphore, stats: StatsService):
        self._limit = limit
        self._stats = stats
        self._queues: defaultdict[int, asyncio.Lock] = defaultdict(asyncio.Lock)

    def start(
        self, user_id: int, frames: list[bytes], fps: int, sticker_type: str
    ) -> asyncio.Task:
        task = asyncio.create_task(self._run(user_id, frames, fps, sticker_type))
        # An upload may be abandoned: don't let asyncio report its error as lost
        task.add_done_callback(lambda done: done.cancelled() or done.exception())
        return task

    async def _run(
        self, user_id: int, frames: list[bytes], fps: int, sticker_type: str
    ) -> bytes:
        kind = f"{sticker_type}:{'video' if len(frames) > 1 else 'static'}"
        async with self._queues[user_id]:
            # Only the wait for a shared slot counts: it shows the server's load
            async with timed_slot(self._limit, self._stats, kind, user_id):
                return await asyncio.to_thread(_encode, frames, fps, sticker_type)
