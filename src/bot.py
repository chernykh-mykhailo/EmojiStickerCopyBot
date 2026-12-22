import asyncio
import logging
import os
import sys

# Add current directory to path so imports work from src
sys.path.insert(0, os.path.dirname(__file__))
from core.bot_instance import bot, dp
from core.logger import setup_logger
from core.di import container
from database.connection import DatabaseHelper
from database.models import Base
from handlers import common, packs, letter_generator, stats, studio, speed_up, support
from utils.commands import set_commands
from web.launch import launch_web_app


async def main():
    setup_logger()
    logger = logging.getLogger(__name__)

    # Set commands
    await set_commands(bot)

    # Initialize database
    db_helper = container.resolve(DatabaseHelper)
    async with db_helper.engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)

    from middlewares.guest import GuestMessageStripMiddleware
    dp.message.outer_middleware(GuestMessageStripMiddleware())
    dp.guest_message.outer_middleware(GuestMessageStripMiddleware())

    # Register routers
    dp.include_router(support.build_router())
    dp.include_router(common.router)
    dp.include_router(stats.router)
    dp.include_router(studio.router)
    dp.include_router(speed_up.router)
    dp.include_router(packs.router)
    dp.include_router(letter_generator.router)

    web_runner = await launch_web_app(bot)

    logger.info("Bot started!")
    try:
        await dp.start_polling(bot)
    finally:
        if web_runner:
            await web_runner.cleanup()
        await bot.session.close()


if __name__ == "__main__":
    asyncio.run(main())
