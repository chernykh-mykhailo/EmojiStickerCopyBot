"""Finding out which sticker Telegram made: it does not say when one is added"""

import logging

from aiogram import Bot

logger = logging.getLogger(__name__)


async def sticker_uids(bot: Bot, pack_name: str) -> set[str] | None:
    try:
        stickers = (await bot.get_sticker_set(pack_name)).stickers
    except Exception as e:
        logger.warning(f"Cannot list {pack_name}: {e}")
        return None
    return {sticker.file_unique_id for sticker in stickers}


async def new_sticker_uid(bot: Bot, pack_name: str, before: set[str] | None) -> str | None:
    """The one sticker that was not there before, or None when in doubt"""
    after = await sticker_uids(bot, pack_name) if before is not None else None
    added = (after or set()) - (before or set())
    return added.pop() if len(added) == 1 else None


async def remember_sticker(bot: Bot, repo, job, pack_name: str, before: set[str]):
    """Never fails the publishing: this only helps to edit the sticker later"""
    try:
        uid = await new_sticker_uid(bot, pack_name, before)
        if uid:
            await repo.remember_published(job.track, job.user_id, pack_name, uid)
    except Exception:
        logger.exception(f"Cannot remember the sticker added to {pack_name}")
