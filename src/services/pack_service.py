import logging
import asyncio
from collections.abc import Awaitable, Callable
from aiogram import Bot
from aiogram.exceptions import TelegramRetryAfter
from aiogram.types import InputSticker
from database.repositories.sticker_repo import StickerRepository
from utils.titles import build_pack_title

logger = logging.getLogger(__name__)

MAX_FLOOD_WAITS = 3
MAX_FLOOD_SECONDS = 600  # longer than this is not worth keeping the user waiting


class PackService:
    def __init__(self, bot: Bot, sticker_repo: StickerRepository):
        self.bot = bot
        self.sticker_repo = sticker_repo

    async def create_new_set(
        self,
        user_id: int,
        name: str,
        title: str,
        stickers: list[InputSticker],
        sticker_type: str,
    ):
        """Wrapper for bot.create_new_sticker_set and DB registration"""
        title = build_pack_title(title)
        await self._flood_safe(
            lambda: self.bot.create_new_sticker_set(
                user_id=user_id,
                name=name,
                title=title,
                stickers=stickers,
                sticker_type="regular"
                if sticker_type != "custom_emoji"
                else "custom_emoji",
            )
        )
        await self.sticker_repo.create(
            name=name,
            title=title,
            creator_id=user_id,
            set_type=sticker_type,
            sticker_count=len(stickers),
        )

    async def add_sticker(self, user_id: int, name: str, sticker: InputSticker):
        """Wrapper for bot.add_sticker_to_set with retry logic and DB update"""
        max_retries = 5
        for attempt in range(max_retries):
            try:
                await self._flood_safe(
                    lambda: self.bot.add_sticker_to_set(
                        user_id=user_id, name=name, sticker=sticker
                    )
                )
                await self.sticker_repo.increment_count(name)
                return
            except Exception as e:
                if "STICKERSET_INVALID" in str(e) and attempt < max_retries - 1:
                    wait_time = (attempt + 1) * 2
                    logger.warning(
                        f"Attempt {attempt + 1}: STICKERSET_INVALID for {name}. Retrying in {wait_time}s..."
                    )
                    await asyncio.sleep(wait_time)
                    continue

                logger.error(
                    f"Failed to add sticker to {name} after {attempt + 1} attempts: {e}"
                )
                raise

    @staticmethod
    async def _flood_safe(call: Callable[[], Awaitable]):
        """Waits out Telegram's flood limit instead of dropping the whole pack"""
        waits = 0
        while True:
            try:
                return await call()
            except TelegramRetryAfter as e:
                waits += 1
                if waits > MAX_FLOOD_WAITS or e.retry_after > MAX_FLOOD_SECONDS:
                    raise
                logger.warning(f"Flood limit, waiting {e.retry_after}s")
                await asyncio.sleep(e.retry_after + 1)

    async def get_sticker_set(self, name: str):
        return await self.bot.get_sticker_set(name)

    async def rename_pack(self, name: str, title: str) -> str:
        """Renames the set in Telegram and in DB, returns the final title"""
        title = build_pack_title(title)
        await self.bot.set_sticker_set_title(name=name, title=title)
        await self.sticker_repo.update_title(name, title)
        return title

    async def delete_pack(self, name: str):
        await self.sticker_repo.delete(name)
