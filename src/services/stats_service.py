"""Collecting how heavy the work is and how long it waits"""

import logging
import time
from contextlib import asynccontextmanager
from datetime import datetime, timedelta, timezone

from database.repositories.stats_repo import StatsRepository

logger = logging.getLogger(__name__)


class StatsService:
    def __init__(self, stats_repo: StatsRepository):
        self.stats_repo = stats_repo

    async def record(
        self,
        kind: str,
        user_id: int,
        *,
        items: int = 1,
        queue_seconds: float = 0,
        work_seconds: float = 0,
        ok: bool = True,
    ):
        logger.info(
            f"task={kind} user={user_id} items={items} ok={ok} "
            f"queue={queue_seconds:.2f}s work={work_seconds:.2f}s"
        )
        try:
            await self.stats_repo.add(
                kind=kind,
                user_id=user_id,
                items=items,
                queue_ms=round(queue_seconds * 1000),
                work_ms=round(work_seconds * 1000),
                ok=ok,
            )
        except Exception:
            # Statistics must never break the work they describe
            logger.exception("Could not save statistics")

    @asynccontextmanager
    async def timed(self, kind: str, user_id: int, items: int = 1):
        """Records how long the block took and whether it raised"""
        started = time.monotonic()
        ok = False
        try:
            yield
            ok = True
        finally:
            await self.record(
                kind,
                user_id,
                items=items,
                work_seconds=time.monotonic() - started,
                ok=ok,
            )

    async def report(self, days: int):
        # SQLite stores server timestamps as naive UTC
        now = datetime.now(timezone.utc).replace(tzinfo=None)
        since = now - timedelta(days=days)
        return await self.stats_repo.totals(since), await self.stats_repo.summary(since)
