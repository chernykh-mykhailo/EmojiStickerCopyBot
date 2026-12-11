"""Chat messages about finished background jobs"""

from html import escape

from aiogram import Bot
from aiogram.exceptions import TelegramAPIError

from utils.l10n import l10n
from web.media import MediaError


def failure_reason(error: Exception) -> str:
    if isinstance(error, TelegramAPIError):
        return error.message
    if isinstance(error, MediaError):
        return str(error)
    return "Internal error"


async def notify(
    bot: Bot, user_id: int, language: str, key: str, reply_markup=None, **values
):
    safe = {
        name: escape(value) if isinstance(value, str) else value
        for name, value in values.items()
    }
    await bot.send_message(
        user_id, l10n.get_text(language, key, **safe), reply_markup=reply_markup
    )
