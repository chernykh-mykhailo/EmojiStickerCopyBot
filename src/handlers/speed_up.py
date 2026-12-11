"""The "speed up so everything fits" button under a sticker cut from a long video"""

import html
import logging

from aiogram import Bot, F, Router, types

from core.di import container
from database.repositories.sticker_repo import StickerRepository
from keyboards.inline import get_open_pack_keyboard
from keyboards.long_video import restore_offer, take_offer
from services.sticker_service import StickerService
from services.stats_service import StatsService
from utils.l10n import l10n
from web.background.track import new_sticker_uid

logger = logging.getLogger(__name__)
router = Router()


async def _update_buttons(callback: types.CallbackQuery, old_uid: str, new_uid: str | None):
    """Drops the used button and points the Studio one at the replacement sticker"""
    markup = getattr(callback.message, "reply_markup", None)
    if not markup:
        return
    rows = []
    for row in markup.inline_keyboard:
        buttons = []
        for button in row:
            if button.callback_data == callback.data:
                continue
            if new_uid and button.web_app:
                url = button.web_app.url.replace(f"uid={old_uid}", f"uid={new_uid}")
                button = button.model_copy(update={"web_app": types.WebAppInfo(url=url)})
            buttons.append(button)
        if buttons:
            rows.append(buttons)
    try:
        await callback.message.edit_reply_markup(
            reply_markup=types.InlineKeyboardMarkup(inline_keyboard=rows)
        )
    except Exception as e:
        logger.warning(f"Cannot update the buttons: {e}")


@router.callback_query(F.data.startswith("speed_up:"))
async def speed_up(callback: types.CallbackQuery, bot: Bot):
    locale = callback.from_user.language_code or "uk"
    token = callback.data.split(":", 1)[1]
    offer = take_offer(token, callback.from_user.id)
    if not offer:
        await callback.answer(l10n.get_text(locale, "msg-speed-expired"), show_alert=True)
        return
    await callback.answer(l10n.get_text(locale, "msg-speeding-up"))

    stickers = container.resolve(StickerService)
    video = offer.video
    try:
        pack = await container.resolve(StickerRepository).get_by_name(offer.pack_name)
        current = (await bot.get_sticker_set(offer.pack_name)).stickers
        old = next((s for s in current if s.file_unique_id == offer.sticker_uid), None)
        if not pack or not old:
            await callback.message.answer(l10n.get_text(locale, "msg-speed-gone"))
            return
        async with container.resolve(StatsService).timed("chat:speed", callback.from_user.id):
            data, sticker_format = await stickers.download_and_process(
                bot,
                video.file_id,
                video.target_format,
                bg_model=video.bg_model,
                round_video=video.is_round,
                squeeze_seconds=video.seconds,
            )
            before = {s.file_unique_id for s in current}
            await bot.replace_sticker_in_set(
                user_id=pack.creator_id,
                name=pack.name,
                old_sticker=old.file_id,
                sticker=stickers.create_input_sticker(data, old.emoji or "🎥", sticker_format),
            )
    except Exception as e:
        logger.exception(f"Error speeding up a sticker in {offer.pack_name}: {e}")
        restore_offer(token, offer)  # so the button can be tried again
        await callback.message.answer(
            l10n.get_text(locale, "err-generic", error=html.escape(str(e)))
        )
        return

    new_uid = await new_sticker_uid(bot, offer.pack_name, before)
    await _update_buttons(callback, offer.sticker_uid, new_uid)
    await callback.message.answer(
        l10n.get_text(locale, "msg-sped-up"),
        reply_markup=get_open_pack_keyboard(locale, offer.pack_name),
    )
