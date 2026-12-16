import logging
import asyncio
from collections.abc import Awaitable, Callable
from aiogram import Bot
from aiogram.exceptions import TelegramBadRequest, TelegramRetryAfter
from aiogram.types import InputSticker
from database.repositories.sticker_repo import StickerRepository
from utils.pack_parts import part_name, part_number, part_title
from utils.titles import build_pack_title

logger = logging.getLogger(__name__)

MAX_FLOOD_WAITS = 3
MAX_FLOOD_SECONDS = 600  # longer than this is not worth keeping the user waiting
FULL_SET = "STICKERS_TOO_MUCH"
MAX_PARTS_AHEAD = 20


class PackService:
    # Shared by all instances: one at a time, or two stickers arriving together
    # would start two parts
    _parts_lock = asyncio.Lock()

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
        needs_repainting: bool = False,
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
                needs_repainting=needs_repainting if sticker_type == "custom_emoji" else None,
            )
        )
        await self.sticker_repo.create(
            name=name,
            title=title,
            creator_id=user_id,
            set_type=sticker_type,
            sticker_count=len(stickers),
        )

    async def add_sticker(self, user_id: int, name: str, sticker: InputSticker) -> str:
        """Adds the sticker, moving on to the next part when the pack is full.

        Returns the name of the pack the sticker ended up in.
        """
        try:
            await self._add_to(user_id, name, sticker)
            return name
        except Exception as e:
            pack = await self.sticker_repo.get_by_name(name)
            if FULL_SET not in str(e) or not pack:
                raise
        async with self._parts_lock:
            return await self._add_to_next_part(user_id, pack, sticker)

    async def _add_to_next_part(self, user_id: int, full, sticker: InputSticker) -> str:
        first = part_number(full.name) + 1
        for number in range(first, first + MAX_PARTS_AHEAD):
            name = part_name(full.name, number)
            existing = await self.sticker_repo.get_by_name(name)
            try:
                if not existing:
                    title = part_title(full.title, full.name, number)
                    await self.create_new_set(user_id, name, title, [sticker], full.set_type)
                    return name
                if existing.creator_id == user_id:
                    await self._add_to(user_id, name, sticker)
                    return name
            except TelegramBadRequest as e:
                # full as well, or the name is taken by a pack removed from our list
                if FULL_SET not in str(e) and "occupied" not in str(e).lower():
                    raise
        raise RuntimeError(f"No room left after {full.name}")

    async def _add_to(self, user_id: int, name: str, sticker: InputSticker):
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
