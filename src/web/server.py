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
    """Opening the app loads ~50 scripts, a pack adds dozens of thumbnails and a cut-out is polled every second: log only the rest"""

    # path -> the statuses that are only noise (202: a cut-out still working)
    NOISY = {"GET /static/": (" 200 ", " 304 "), "GET /api/file/": (" 200 ",), "GET /api/cutout/": (" 202 ",)}

    def filter(self, record: logging.LogRecord) -> bool:
        message = record.getMessage()
        for path, statuses in self.NOISY.items():
            if path in message and any(status in message for status in statuses):
                return False
        return True


async def start_web_app(app: web.Application, port: int) -> web.AppRunner:
    logging.getLogger("aiohttp.access").addFilter(_QuietFiles())
    runner = web.AppRunner(app)
    await runner.setup()
    await web.TCPSite(runner, "0.0.0.0", port).start()
    logger.info(f"Web app listening on port {port}")
    return runner
