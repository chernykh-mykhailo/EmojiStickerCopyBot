"""Encoding a banner and sending it to the user's chat"""

import asyncio
import logging
from dataclasses import dataclass

from aiogram import Bot
from aiogram.types import BufferedInputFile

from services.stats_service import StatsService
from web import media
from web.background.notify import failure_reason, notify
from web.timing import timed_slot

logger = logging.getLogger(__name__)


@dataclass(frozen=True)
class BannerJob:
    user_id: int
    language: str
    frames: list[bytes]
    fps: int
    size: tuple[int, int]
    fmt: str
    quality: str


async def send_banner(
    bot: Bot, limit: asyncio.Semaphore, stats: StatsService, job: BannerJob
):
    try:
        async with timed_slot(limit, stats, f"banner:{job.fmt}", job.user_id):
            data = await asyncio.to_thread(
                media.encode_banner, job.frames, job.fps, job.size, job.fmt, job.quality
            )
        if job.fmt == "gif" and len(data) > 50 * 1024 * 1024:
            raise ValueError("GIF is over Telegram's 50 MB limit; choose compressed quality")
        banner_file = BufferedInputFile(data, filename=f"banner.{job.fmt}")
        if job.fmt == "gif":
            # Telegram treats GIFs uploaded as documents as generic files. Send
            # them as animations so users can repost them without downloading
            # and uploading the file again.
            await bot.send_animation(job.user_id, banner_file)
        else:
            await bot.send_document(
                job.user_id,
                banner_file,
                disable_content_type_detection=True,  # keep the file as is
            )
    except Exception as e:
        logger.exception(f"Banner for user {job.user_id} failed")
        await notify(
            bot,
            job.user_id,
            job.language,
            "msg-web-banner-failed",
            reason=failure_reason(e),
        )
