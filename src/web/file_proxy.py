"""Telegram files for the browser, fetched at most once and with few calls at a time.

A pack with 50 stickers makes the page ask for 50 thumbnails at once; every one is a
getFile call plus a download. The bot must not burn its Telegram rate limit on that.
"""

import asyncio
from collections import OrderedDict

from aiogram import Bot

MAX_CACHE_BYTES = 96 * 1024 * 1024
MAX_PARALLEL = 4


class FileProxy:
    def __init__(self, bot: Bot):
        self._bot = bot
        self._cache: OrderedDict[str, bytes] = OrderedDict()
        self._size = 0
        self._busy: dict[str, asyncio.Future] = {}  # the same file asked for twice at once
        self._slots = asyncio.Semaphore(MAX_PARALLEL)

    async def get(self, file_id: str) -> bytes:
        if file_id in self._cache:
            self._cache.move_to_end(file_id)
            return self._cache[file_id]
        if file_id in self._busy:
            return await asyncio.shield(self._busy[file_id])

        pending = asyncio.ensure_future(self._download(file_id))
        self._busy[file_id] = pending
        try:
            return await asyncio.shield(pending)
        finally:
            if pending.done():
                self._busy.pop(file_id, None)

    async def _download(self, file_id: str) -> bytes:
        try:
            async with self._slots:
                file = await self._bot.get_file(file_id)
                data = (await self._bot.download_file(file.file_path)).read()
            self._remember(file_id, data)
            return data
        finally:
            self._busy.pop(file_id, None)

    def _remember(self, file_id: str, data: bytes):
        self._cache[file_id] = data
        self._size += len(data)
        while self._size > MAX_CACHE_BYTES and self._cache:
            _, old = self._cache.popitem(last=False)
            self._size -= len(old)
