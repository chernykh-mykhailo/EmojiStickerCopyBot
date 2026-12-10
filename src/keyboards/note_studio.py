"""The "edit in Studio" button under a sticker made from a video note"""

import logging
from urllib.parse import parse_qsl, urlencode, urlsplit, urlunsplit

from aiogram import Bot, types
from aiogram.types import InlineKeyboardButton, InlineKeyboardMarkup, WebAppInfo

from core.config import config
from keyboards.inline import get_open_pack_keyboard
from utils.l10n import l10n

logger = logging.getLogger(__name__)


def _editor_url(params: dict) -> str:
    parts = urlsplit(config.webapp_url)
    query = urlencode(parse_qsl(parts.query) + list(params.items()))
    return urlunsplit(parts._replace(path=parts.path or "/", query=query))


def _can_open_studio(message: types.Message | None) -> bool:
    # Telegram accepts web_app buttons in private chats only
    return bool(
        config.webapp_url
        and message
        and message.chat.type == "private"
        and not getattr(message, "guest_query_id", None)
    )


async def note_done(
    bot: Bot,
    message: types.Message | None,
    locale: str,
    text: str,
    pack_name: str,
    pack_type: str,
    file_id: str,
) -> tuple[str, InlineKeyboardMarkup]:
    """The success message and its buttons, with the Studio offer where possible"""
    markup = get_open_pack_keyboard(locale, pack_name)
    if not _can_open_studio(message):
        return text, markup

    params = {"note": file_id}
    try:
        # The sticker just added is the last one: the editor can then replace it
        added = (await bot.get_sticker_set(pack_name)).stickers[-1]
        params.update(
            pack=pack_name,
            uid=added.file_unique_id,
            type="custom_emoji" if pack_type == "custom_emoji" else "regular",
        )
    except Exception as e:
        logger.warning(f"Cannot find the new sticker in {pack_name}: {e}")

    button = InlineKeyboardButton(
        text=l10n.get_text(locale, "btn-edit-note"),
        web_app=WebAppInfo(url=_editor_url(params)),
    )
    return (
        f"{text}\n\n{l10n.get_text(locale, 'msg-edit-note')}",
        InlineKeyboardMarkup(inline_keyboard=[[button], *markup.inline_keyboard]),
    )
