"""Creating a pack, or adding to one, from already uploaded stickers"""

import asyncio
import logging
import time
from dataclasses import dataclass, field

from aiogram import Bot

from keyboards.studio_offer import finished_pack_keyboard
from services.pack_service import PackService
from services.stats_service import StatsService
from web.background.track import remember_sticker, sticker_uids
from web.assets import Asset
from web.background.notify import failure_reason, notify
from web.lookup import input_sticker

logger = logging.getLogger(__name__)

NEW_SET_SETTLE = 2  # Telegram needs a moment before a new set accepts more
PAUSE_BETWEEN_ADDS = 0.4  # the same pace as pack copying in the chat


@dataclass(frozen=True)
class PackJob:
    user_id: int
    language: str
    name: str
    title: str
    sticker_type: str
    is_new: bool
    items: list[tuple[Asset, list[str]]]
    track: str | None = None  # asset id to remember the resulting sticker under
    needs_repainting: bool = False
    is_premium: bool = False
    accepted: float = field(default_factory=time.monotonic)


async def publish_pack(
    bot: Bot, packs: PackService, stats: StatsService, job: PackJob
):
    added = 0
    reason = None
    target = job.name
    continued = []  # parts the pack overflowed into, in order
    before = set()
    if job.track and not job.is_new:
        before = await sticker_uids(bot, job.name)
    try:
        # Like pack copying in the chat: create with one sticker, then add the
        # rest. A huge first request could time out and leave an unknown pack.
        if job.is_new:
            first = await input_sticker(*job.items[0])
            await packs.create_new_set(
                job.user_id, job.name, job.title, [first], job.sticker_type,
                needs_repainting=job.needs_repainting,
            )
            added = 1
            await asyncio.sleep(NEW_SET_SETTLE)
        for item in job.items[added:]:
            sticker = await input_sticker(*item)
            landed = await packs.add_sticker(job.user_id, target, sticker)
            if landed != target:
                target = landed
                continued.append(landed)
            added += 1
            await asyncio.sleep(PAUSE_BETWEEN_ADDS)
    except Exception as e:
        logger.exception(f"Publishing {job.name} stopped after {added} stickers")
        reason = failure_reason(e)
    if job.track and added and before is not None:
        await remember_sticker(bot, packs.sticker_repo, job, target, before)
    # work_seconds is how long the user waited for the whole pack
    await stats.record(
        "pack",
        job.user_id,
        items=added,
        work_seconds=time.monotonic() - job.accepted,
        ok=reason is None,
    )
    await _report(bot, job, added, reason)
    for name in continued:
        part = await packs.sticker_repo.get_by_name(name)
        await notify(
            bot,
            job.user_id,
            job.language,
            "msg-pack-continued",
            title=part.title if part else job.title,
            link=f"https://t.me/addstickers/{name}",
        )


async def _report(bot: Bot, job: PackJob, added: int, reason: str | None = None):
    if reason is None:
        key = "msg-web-pack-ready"
    else:
        key = "msg-web-pack-partial" if added else "msg-web-pack-failed"
    await notify(
        bot,
        job.user_id,
        job.language,
        key,
        reply_markup=finished_pack_keyboard(
            job.language,
            job.name,
            # only for a new pack: not again with every emoji added later
            for_status=job.is_new and job.is_premium and job.sticker_type == "custom_emoji",
        ) if added else None,
        title=job.title,
        link=f"https://t.me/addstickers/{job.name}",
        added=added,
        total=len(job.items),
        reason=reason or "",
    )
