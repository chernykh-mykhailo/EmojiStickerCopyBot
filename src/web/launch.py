"""Starting the Mini App next to the bot"""

from aiogram import Bot
from aiogram.types import MenuButtonWebApp, WebAppInfo
from aiohttp import web

from core.config import config
from core.di import container
from database.repositories.sticker_repo import StickerRepository
from services.pack_service import PackService
from services.stats_service import StatsService
from web.server import create_app, start_web_app

MENU_BUTTON_TEXT = "Студія"


async def launch_web_app(bot: Bot) -> web.AppRunner | None:
    """Does nothing until WEBAPP_URL is configured"""
    if not config.webapp_url:
        return None

    app = create_app(
        bot,
        config.bot_token,
        container.resolve(PackService),
        container.resolve(StickerRepository),
        container.resolve(StatsService),
    )
    runner = await start_web_app(app, config.webapp_port)
    await bot.set_chat_menu_button(
        menu_button=MenuButtonWebApp(
            text=MENU_BUTTON_TEXT, web_app=WebAppInfo(url=config.webapp_url)
        )
    )
    return runner
