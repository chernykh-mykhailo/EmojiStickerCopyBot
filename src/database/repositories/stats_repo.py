from dataclasses import dataclass
from datetime import datetime

from sqlalchemy import Integer, cast, func, select

from database.connection import DatabaseHelper
from database.models import StickerSet, TaskStat, User


@dataclass(frozen=True)
class KindSummary:
    kind: str
    count: int
    failed: int
    items: int
    avg_queue_ms: float
    max_queue_ms: int
    work_ms: int


class StatsRepository:
    def __init__(self, db_helper: DatabaseHelper):
        self.db_helper = db_helper

    async def add(self, **fields):
        async with self.db_helper.session() as session:
            session.add(TaskStat(**fields))

    async def summary(self, since: datetime) -> list[KindSummary]:
        stmt = (
            select(
                TaskStat.kind,
                func.count(),
                func.sum(cast(~TaskStat.ok, Integer)),
                func.sum(TaskStat.items),
                func.avg(TaskStat.queue_ms),
                func.max(TaskStat.queue_ms),
                func.sum(TaskStat.work_ms),
            )
            .where(TaskStat.created_at >= since)
            .group_by(TaskStat.kind)
            .order_by(TaskStat.kind)
        )
        async with self.db_helper.session() as session:
            rows = (await session.execute(stmt)).all()
        return [KindSummary(*row) for row in rows]

    async def totals(self, since: datetime) -> dict[str, int]:
        """Users and packs: all of them and the new ones; active Mini App users"""
        queries = {
            "users": select(func.count()).select_from(User),
            "new_users": select(func.count()).where(User.created_at >= since),
            "packs": select(func.count()).select_from(StickerSet),
            "new_packs": select(func.count()).where(StickerSet.created_at >= since),
            "studio_users": select(func.count(TaskStat.user_id.distinct())).where(
                TaskStat.created_at >= since, TaskStat.kind.not_like("chat:%")
            ),
        }
        async with self.db_helper.session() as session:
            return {name: await session.scalar(q) for name, q in queries.items()}
