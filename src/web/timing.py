"""Taking a shared encoding slot and noting how long it took"""

import asyncio
import time
from contextlib import asynccontextmanager

from services.stats_service import StatsService


@asynccontextmanager
async def timed_slot(
    limit: asyncio.Semaphore, stats: StatsService, kind: str, user_id: int
):
    queued = started = time.monotonic()
    ok = False
    try:
        async with limit:
            started = time.monotonic()
            yield
        ok = True
    finally:
        await stats.record(
            kind,
            user_id,
            queue_seconds=started - queued,
            work_seconds=time.monotonic() - started,
            ok=ok,
        )
