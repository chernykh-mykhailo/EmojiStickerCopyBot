"""/studio: opens the Mini App from a button in the chat"""

from aiogram import Router, types
from aiogram.filters import Command
from aiogram.types import InlineKeyboardButton, InlineKeyboardMarkup, WebAppInfo

from core.config import config
from utils.l10n import l10n

router = Router()


@router.message(Command("studio"))
async def cmd_studio(message: types.Message):
    locale = message.from_user.language_code or "uk"
    if not config.webapp_url:
        await message.answer(l10n.get_text(locale, "msg-studio-off"))
        return
    button = InlineKeyboardButton(
        text=l10n.get_text(locale, "btn-studio"),
        web_app=WebAppInfo(url=config.webapp_url),
    )
    await message.answer(
        l10n.get_text(locale, "msg-studio"),
        reply_markup=InlineKeyboardMarkup(inline_keyboard=[[button]]),
    )
