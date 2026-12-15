"""Moving stickers between two already-created Telegram packs."""

import asyncio
import logging

from aiogram import Bot
from aiogram.types import InputSticker, Sticker

from database.repositories.sticker_repo import StickerRepository
from database.models import StickerSet
from services.pack_service import PackService
from web.background.notify import failure_reason, notify

logger = logging.getLogger(__name__)


async def merge_packs(
    bot: Bot,
    packs: PackService,
    repo: StickerRepository,
    user_id: int,
    language: str,
    source: StickerSet,
    target: StickerSet,
    stickers: list[Sticker],
    forget_source: bool = False,
):
    moved = 0
    current = target.name
    continued: list[str] = []
    try:
        for sticker in stickers:
            fmt = "video" if sticker.is_video else "animated" if sticker.is_animated else "static"
            input_sticker = InputSticker(
                sticker=sticker.file_id,
                emoji_list=[sticker.emoji or "⭐"],
                format=fmt,
            )
            landed = await packs.add_sticker(user_id, current, input_sticker)
            if landed != current:
                current = landed
                continued.append(landed)
            moved += 1
            await asyncio.sleep(0.4)

        if forget_source:
            for sticker in stickers:
                await bot.delete_sticker_from_set(sticker=sticker.file_id)
            await repo.delete(source.name)

        await notify(
            bot,
            user_id,
            language,
            "msg-web-merge-ready",
            title=target.title,
            link=f"https://t.me/addstickers/{target.name}",
            moved=moved,
            source=source.title,
        )
        for name in continued:
            part = await repo.get_by_name(name)
            await notify(
                bot,
                user_id,
                language,
                "msg-pack-continued",
                title=part.title if part else target.title,
                link=f"https://t.me/addstickers/{name}",
            )
    except Exception as error:
        logger.exception("Merge of %s into %s stopped after %s stickers", source.name, target.name, moved)
        await notify(
            bot,
            user_id,
            language,
            "msg-web-merge-partial" if moved else "msg-web-merge-failed",
            title=target.title,
            moved=moved,
            total=len(stickers),
            link=f"https://t.me/addstickers/{target.name}",
            reason=failure_reason(error),
        )
