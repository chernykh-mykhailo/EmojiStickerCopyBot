"""Work that goes on after the response, so the user can close the app"""

import asyncio
import logging
from collections import Counter, defaultdict
from collections.abc import Coroutine

from web.errors import ApiError

logger = logging.getLogger(__name__)

MAX_PENDING_PER_USER = 3


class BackgroundJobs:
    """Jobs of one user run one at a time, so they never edit a pack together"""

    def __init__(self):
        self._locks: defaultdict[int, asyncio.Lock] = defaultdict(asyncio.Lock)
        self._pending: Counter[int] = Counter()
        self._tasks: set[asyncio.Task] = set()  # keeps tasks from being collected

    def ensure_room(self, user_id: int):
        if self._pending[user_id] >= MAX_PENDING_PER_USER:
            raise ApiError("Wait until the previous tasks are finished", 429)

    def start(self, user_id: int, job: Coroutine):
        self._pending[user_id] += 1
        task = asyncio.create_task(self._run(user_id, job))
        self._tasks.add(task)
        task.add_done_callback(self._tasks.discard)

    async def _run(self, user_id: int, job: Coroutine):
        try:
            async with self._locks[user_id]:
                await job
        except Exception:
            logger.exception(f"Background job of user {user_id} failed")
        finally:
            self._pending[user_id] -= 1
