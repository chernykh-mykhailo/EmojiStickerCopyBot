import asyncio
import logging

from aiogram import Bot
from aiohttp import web

from database.repositories.sticker_repo import StickerRepository
from services.pack_service import PackService
from services.stats_service import StatsService
from utils.heavy import slots
from web.assets import AssetStore
from web.background.runner import BackgroundJobs
from web.context import ASSETS, BOT, CUTOUTS, ENCODER, FILES, HEAVY, JOBS, PACKS, REPO, STATS, TOKEN
from web.cutouts import CutoutStore
from web.encoding import StickerEncoder
from web.file_proxy import FileProxy
from web.middleware import api_middleware
from web.routes import setup_routes

logger = logging.getLogger(__name__)

MAX_UPLOAD_BYTES = 80 * 1024 * 1024


def create_app(
    bot: Bot,
    token: str,
    pack_service: PackService,
    sticker_repo: StickerRepository,
    stats: StatsService,
) -> web.Application:
    app = web.Application(
        middlewares=[api_middleware], client_max_size=MAX_UPLOAD_BYTES
    )
    app[BOT] = bot
    app[TOKEN] = token
    app[PACKS] = pack_service
    app[REPO] = sticker_repo
    app[ASSETS] = AssetStore()
    app[JOBS] = BackgroundJobs()
    app[HEAVY] = slots
    app[STATS] = stats
    app[ENCODER] = StickerEncoder(app[HEAVY], stats)
    app[CUTOUTS] = CutoutStore(app[HEAVY], stats)
    app[FILES] = FileProxy(bot)
    setup_routes(app)
    return app


class _QuietFiles(logging.Filter):
    """Opening the app loads ~50 scripts and a pack adds dozens of thumbnails: log only failures"""

    NOISY = ("GET /static/", "GET /api/file/")

    def filter(self, record: logging.LogRecord) -> bool:
        message = record.getMessage()
        if not any(path in message for path in self.NOISY):
            return True
        return not (" 200 " in message or " 304 " in message)


async def start_web_app(app: web.Application, port: int) -> web.AppRunner:
    logging.getLogger("aiohttp.access").addFilter(_QuietFiles())
    runner = web.AppRunner(app)
    await runner.setup()
    await web.TCPSite(runner, "0.0.0.0", port).start()
    logger.info(f"Web app listening on port {port}")
    return runner
