"""/stats: numbers for the bot's owner"""

from aiogram import F, Router, types
from aiogram.filters import Command

from core.config import config
from core.di import container
from database.repositories.stats_repo import KindSummary
from services.stats_service import StatsService

router = Router()
# Without ADMIN_ID nobody matches, so the command stays invisible
router.message.filter(F.from_user.id == config.admin_id)

PERIODS = ((1, "За добу"), (7, "За тиждень"))
KIND_NAMES = {
    "custom_emoji:static": "емодзі статичні",
    "custom_emoji:video": "емодзі анімовані",
    "regular:static": "стікери статичні",
    "regular:video": "стікери анімовані",
    "decode": "розбір GIF/відео",
    "cutout": "вирізання фону (ШІ)",
}
# Work that includes talking to Telegram, so only its whole duration is known
WHOLE_JOBS = {
    "pack": "студія, паки",
    "chat:copy": "чат, копіювання паків",
    "chat:create": "чат, новий пак зі стікера",
    "chat:add": "чат, додавання стікера",
    "chat:letters": "чат, паки літер",
}


def _kind_line(row: KindSummary) -> str:
    failed = f", помилок {row.failed}" if row.failed else ""
    if row.kind in WHOLE_JOBS:
        return (
            f"• {WHOLE_JOBS[row.kind]}: {row.count} (стікерів {row.items}{failed}), "
            f"в середньому {row.work_ms / row.count / 1000:.1f} с"
        )
    name = KIND_NAMES.get(row.kind) or row.kind.replace("banner:", "банер ")
    return (
        f"• {name}: {row.count}{failed}; черга {row.avg_queue_ms / 1000:.1f} с "
        f"(макс {row.max_queue_ms / 1000:.1f}), "
        f"кодування всього {row.work_ms / 1000:.0f} с"
    )


@router.message(Command("stats"))
async def cmd_stats(message: types.Message):
    service = container.resolve(StatsService)
    blocks = []
    for days, label in PERIODS:
        totals, rows = await service.report(days)
        if not blocks:
            blocks.append(
                f"📊 <b>Статистика</b>\nКористувачів: {totals['users']}, "
                f"паків: {totals['packs']}"
            )
        lines = [
            f"<b>{label}</b>",
            f"Нових користувачів: {totals['new_users']}, "
            f"нових паків: {totals['new_packs']}",
            f"Користувачів студії: {totals['studio_users']}",
            *map(_kind_line, rows),
        ]
        blocks.append("\n".join(lines))
    await message.answer("\n\n".join(blocks))
