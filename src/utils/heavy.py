"""CPU-heavy conversions: off the event loop, and only a few at a time"""

import asyncio

# The chat and the Mini App share these slots; the server has 4 cores
PARALLEL_CONVERSIONS = 2
slots = asyncio.Semaphore(PARALLEL_CONVERSIONS)


async def run_heavy(func, *args, **kwargs):
    async with slots:
        return await asyncio.to_thread(func, *args, **kwargs)
