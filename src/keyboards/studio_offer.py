"""The "edit in Studio" buttons under a freshly added sticker or a finished pack"""

import logging
from urllib.parse import parse_qsl, urlencode, urlsplit, urlunsplit

from aiogram import Bot, types
from aiogram.types import InlineKeyboardButton, InlineKeyboardMarkup, WebAppInfo

from core.config import config
from keyboards.inline import get_open_pack_keyboard
from keyboards.long_video import LongVideo, SpeedOffer, remember_offer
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


def status_rows(locale: str, pack_name: str) -> list[list[InlineKeyboardButton]]:
    """Rotating the pack in the status: for emoji packs of Premium users,
    nobody else can put an emoji in the status"""
    if not config.status_bot:
        return []
    return [[InlineKeyboardButton(
        text=l10n.get_text(locale, "btn-rotate-status"),
        url=f"https://t.me/{config.status_bot}?startapp={pack_name}",
    )]]


def finished_pack_keyboard(
    locale: str,
    pack_name: str,
    message: types.Message | None = None,
    for_status: bool = False,
) -> InlineKeyboardMarkup:
    """Open the pack, rotate it in the status, or edit it in the Studio.

    Without a message it goes to the user's own chat. for_status: see status_rows.
    """
    rows = [*get_open_pack_keyboard(locale, pack_name).inline_keyboard]
    if for_status:
        rows += status_rows(locale, pack_name)
    if not (_can_open_studio(message) if message else config.webapp_url):
        return InlineKeyboardMarkup(inline_keyboard=rows)
    edit = InlineKeyboardButton(
        text=l10n.get_text(locale, "btn-edit-pack"),
        web_app=WebAppInfo(url=_editor_url({"pack": pack_name})),
    )
    return InlineKeyboardMarkup(inline_keyboard=[*rows, [edit]])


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
    long: LongVideo | None = None,
    user_id: int | None = None,
) -> tuple[str, InlineKeyboardMarkup]:
    """The success message and its buttons, with the Studio offer where possible"""
    markup = get_open_pack_keyboard(locale, pack_name)
    studio = _can_open_studio(message)
    if not studio and not long:
        return text, markup

    # A video note is edited from the original, which still has the whole picture
    params = {"note": note_file_id} if note_file_id else {}
    after = await sticker_ids(bot, pack_name) if before is not None else None
    added = (after or set()) - (before or set())
    # The editor replaces this sticker, so only when there is no doubt which it is;
    # otherwise it just offers to add the edited one
    uid = added.pop() if len(added) == 1 else None
    if uid:
        params.update(
            pack=pack_name,
            uid=uid,
            type="custom_emoji" if pack_type == "custom_emoji" else "regular",
        )

    rows = []
    notes = []
    if long:
        notes.append(l10n.get_text(locale, "msg-trimmed", seconds=long.seconds))
        # the editor picks the piece from the original video
        params.pop("note", None)
        params.update(clip=long.file_id, seconds=long.seconds, round=int(long.is_round))
        if uid and user_id and long.can_speed_up:
            token = remember_offer(SpeedOffer(user_id, pack_name, uid, long))
            rows.append([InlineKeyboardButton(
                text=l10n.get_text(locale, "btn-speed-up"),
                callback_data=f"speed_up:{token}",
            )])
    if studio and params:
        rows.insert(0, [InlineKeyboardButton(
            text=l10n.get_text(locale, "btn-pick-clip" if long else "btn-edit-note"),
            web_app=WebAppInfo(url=_editor_url(params)),
        )])
        if long:
            notes.append(l10n.get_text(locale, "msg-pick-clip"))
        elif note_file_id:  # not obvious that a video note can be edited, so say it
            notes.append(l10n.get_text(locale, "msg-edit-note"))

    if notes:
        text = text + "\n\n" + " ".join(notes)
    return text, InlineKeyboardMarkup(inline_keyboard=[*rows, *markup.inline_keyboard])
