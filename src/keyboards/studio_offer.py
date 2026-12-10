"""The "edit in Studio" button under a freshly added sticker"""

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


async def sticker_ids(bot: Bot, pack_name: str) -> set[str] | None:
    """Ask before adding a sticker, so added_message can tell which one is new"""
    try:
        stickers = (await bot.get_sticker_set(pack_name)).stickers
    except Exception as e:
        logger.warning(f"Cannot list {pack_name}: {e}")
        return None
    return {sticker.file_unique_id for sticker in stickers}


async def added_message(
    bot: Bot,
    message: types.Message | None,
    locale: str,
    text: str,
    pack_name: str,
    pack_type: str,
    before: set[str] | None,
    note_file_id: str | None = None,
) -> tuple[str, InlineKeyboardMarkup]:
    """The success message and its buttons, with the Studio offer where possible"""
    markup = get_open_pack_keyboard(locale, pack_name)
    if not _can_open_studio(message):
        return text, markup

    # A video note is edited from the original, which still has the whole picture
    params = {"note": note_file_id} if note_file_id else {}
    after = await sticker_ids(bot, pack_name) if before is not None else None
    added = (after or set()) - (before or set())
    # The editor replaces this sticker, so only when there is no doubt which it is;
    # otherwise it just offers to add the edited one
    if len(added) == 1:
        params.update(
            pack=pack_name,
            uid=added.pop(),
            type="custom_emoji" if pack_type == "custom_emoji" else "regular",
        )
    if not params:
        return text, markup

    button = InlineKeyboardButton(
        text=l10n.get_text(locale, "btn-edit-note"),
        web_app=WebAppInfo(url=_editor_url(params)),
    )
    if note_file_id:  # not obvious that a video note can be edited, so say it
        text = f"{text}\n\n{l10n.get_text(locale, 'msg-edit-note')}"
    return text, InlineKeyboardMarkup(inline_keyboard=[[button], *markup.inline_keyboard])
