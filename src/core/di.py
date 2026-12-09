import punq
from aiogram import Bot
from database.connection import DatabaseHelper
from database.repositories.user_repo import UserRepository
from database.repositories.sticker_repo import StickerRepository
from database.repositories.stats_repo import StatsRepository
from services.stats_service import StatsService
from services.user_service import UserService
from services.sticker_service import StickerService
from services.pack_service import PackService
from core.config import config
from core.bot_instance import bot


def setup_di() -> punq.Container:
    container = punq.Container()

    # Infrastructure
    container.register(DatabaseHelper, instance=DatabaseHelper(config.database_url))

    # Repositories
    container.register(UserRepository)
    container.register(StickerRepository)
    container.register(StatsRepository)

    # Bot
    container.register(Bot, instance=bot)

    # Services
    container.register(UserService)
    container.register(StickerService)
    container.register(PackService)
    container.register(StatsService)

    return container


container = setup_di()
