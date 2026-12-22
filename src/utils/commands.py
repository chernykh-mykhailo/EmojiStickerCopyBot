from aiogram import Bot
from aiogram.types import BotCommand

from core.config import config


async def set_commands(bot: Bot):
    studio = bool(config.webapp_url)  # the command exists only with the Mini App
    # Default (English)
    commands_en = [
        BotCommand(command="start", description="Main menu / Welcome"),
        BotCommand(command="packs", description="Manage sticker packs"),
        BotCommand(command="support", description="Support development"),
        BotCommand(command="supporttop", description="Support leaderboard"),
        BotCommand(command="cancel", description="Cancel current action / Reset"),
    ]
    if studio:
        commands_en.insert(2, BotCommand(command="studio", description="Open the studio"))

    # Ukrainian
    commands_uk = [
        BotCommand(command="start", description="Головне меню"),
        BotCommand(command="packs", description="Керування паками"),
        BotCommand(command="support", description="Підтримати розробку"),
        BotCommand(command="supporttop", description="Топ підтримки"),
        BotCommand(command="cancel", description="Скасувати поточну дію / Скинути"),
    ]
    if studio:
        commands_uk.insert(2, BotCommand(command="studio", description="Відкрити студію"))

    # Set default commands
    await bot.set_my_commands(commands_en)

    # Set localized commands
    await bot.set_my_commands(commands_en, language_code="en")
    await bot.set_my_commands(commands_uk, language_code="uk")
