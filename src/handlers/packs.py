import re
import asyncio
import time
import logging
from aiogram import Router, F, Bot, types, html
from aiogram.exceptions import TelegramBadRequest
from aiogram.filters import Command, StateFilter
from aiogram.fsm.context import FSMContext
from aiogram.fsm.state import State, StatesGroup
from handlers.letter_generator import LetterGeneratorState
from core.di import container
from services.pack_service import PackService
from services.stats_service import StatsService
from services.sticker_service import StickerService
from services.user_service import UserService
from database.repositories.sticker_repo import StickerRepository
from utils.l10n import l10n
from utils.guest import guest_safe_reply, guest_safe_edit_text, guest_safe_answer
from utils.image import ImageProcessor
from keyboards.media_kind import format_prompt_key, media_kind, prompt_key
from keyboards.studio_offer import (
    added_message,
    finished_pack_keyboard,
    status_rows,
    sticker_ids,
)
from utils.pack_link import pack_name_from
from utils.caption_emoji import caption_emoji
from keyboards.long_video import long_video, media_seconds
from keyboards.inline import (
    get_bg_engine_keyboard,
    get_packs_keyboard,
    get_cancel_keyboard,
    get_done_keyboard,
    get_copy_menu,
    get_pack_categories_keyboard,
    get_user_packs_keyboard,
    get_disable_keyboard,
    get_format_selection,
    get_clone_format_selection,
    get_first_pack_keyboard,
    get_open_pack_keyboard,
    get_pack_manage_keyboard,
    get_title_suggestions_keyboard,
    get_create_keyboard,
)
from utils.name_generator import NameGenerator
from utils.titles import strip_pack_tag

router = Router()
logger = logging.getLogger(__name__)


async def get_unique_suggestions(count: int = 4) -> list[str]:
    sticker_repo = container.resolve(StickerRepository)
    # Get last 100 pack titles to avoid them in suggestions
    # This covers most recent creations across all users
    recent_packs = await sticker_repo.get_recent_packs(limit=100)
    exclude_titles = [strip_pack_tag(p.title).split(" by @")[0] for p in recent_packs]
    return NameGenerator.get_random_suggestions(count, exclude_titles=exclude_titles)


class PackCreation(StatesGroup):
    waiting_type = State()
    waiting_name = State()
    waiting_title = State()
    creating = State()
    adding_items = State()
    cloning_source = State()
    cloning_title = State()
    cloning_name = State()
    renaming = State()


class CopyMode(StatesGroup):
    selecting_target = State()
    active = State()


@router.message(Command("packs"))
@router.guest_message(Command("packs"))
async def cmd_packs(message: types.Message, state: FSMContext):
    try:
        await state.clear()
        user_service = container.resolve(UserService)
        user = await user_service.get_or_create_user(
            message.from_user.id,
            message.from_user.username,
            message.from_user.full_name,
            message.from_user.language_code or "uk",
        )
        await guest_safe_answer(message, 
            l10n.get_text(user.language_code, "msg-my-packs"),
            reply_markup=get_packs_keyboard(user.language_code),
        )
    except Exception as e:
        logger.exception(f"Error in /packs command: {e}")
        await guest_safe_answer(message, f"❌ Помилка: {e}")


@router.callback_query(F.data.startswith("sticker_type:"))
async def select_type(callback: types.CallbackQuery, state: FSMContext):
    sticker_type = callback.data.split(":")[1]
    await state.update_data(sticker_type=sticker_type)

    user_service = container.resolve(UserService)
    user = await user_service.get_or_create_user(
        callback.from_user.id,
        callback.from_user.username,
        callback.from_user.full_name,
        callback.from_user.language_code or "uk",
    )

    if sticker_type == "clone":
        await state.set_state(PackCreation.cloning_source)
        await guest_safe_edit_text(callback, 
            l10n.get_text(user.language_code, "prompt-copy"),
            reply_markup=get_cancel_keyboard(user.language_code),
        )
    else:
        await state.set_state(PackCreation.waiting_title)
        suggestions = await get_unique_suggestions()
        await guest_safe_edit_text(callback, 
            l10n.get_text(user.language_code, "prompt-title"),
            reply_markup=get_title_suggestions_keyboard(
                user.language_code, suggestions
            ),
        )
    await callback.answer()


@router.callback_query(F.data.startswith("suggested_title:"))
async def process_suggested_title(
    callback: types.CallbackQuery, state: FSMContext, bot: Bot
):
    title = callback.data.split(":")[1]
    current_state = await state.get_state()

    if current_state == PackCreation.waiting_title:
        await state.update_data(pack_title=title)
        slug = title.replace(" ", "")
        if re.match(r"^[a-zA-Z][a-zA-Z0-9_]*$", slug):
            await finalize_pack_setup(callback, state, bot, slug, title)
        else:
            await state.set_state(PackCreation.waiting_name)
            await guest_safe_edit_text(callback, 
                l10n.get_text(callback.from_user.language_code, "prompt-name")
            )
    elif current_state == PackCreation.cloning_title:
        await state.update_data(cloning_title=title)
        slug = title.replace(" ", "")
        if re.match(r"^[a-zA-Z][a-zA-Z0-9_]*$", slug):
            await finalize_cloning_setup(callback, state, bot, slug, title)
        else:
            await state.set_state(PackCreation.cloning_name)
            await guest_safe_edit_text(callback, 
                l10n.get_text(callback.from_user.language_code, "prompt-name")
            )
    await callback.answer()


@router.message(PackCreation.waiting_title, F.text)
@router.guest_message(PackCreation.waiting_title, F.text)
async def process_title(message: types.Message, state: FSMContext, bot: Bot):
    if not message.text:
        return
    title = message.text.strip()
    await state.update_data(pack_title=title)

    # Check if title can be used as short name (latin + digits)
    # Remove spaces and check if the result is valid
    slug = title.replace(" ", "")
    if re.match(r"^[a-zA-Z][a-zA-Z0-9_]*$", slug):
        # Title is good for link!
        await finalize_pack_setup(message, state, bot, slug, title)
    else:
        # Title is not good for link, ask for one
        await state.set_state(PackCreation.waiting_name)
        await guest_safe_reply(message, 
            l10n.get_text(message.from_user.language_code, "prompt-name")
        )


@router.message(PackCreation.waiting_name, F.text)
@router.guest_message(PackCreation.waiting_name, F.text)
async def process_name(message: types.Message, state: FSMContext, bot: Bot):
    if not message.text:
        return
    name = message.text.strip()
    data = await state.get_data()
    error_count = data.get("name_error_count", 0)

    if not re.match(r"^[a-zA-Z][a-zA-Z0-9_]*$", name):
        error_count += 1
        await state.update_data(name_error_count=error_count)
        msg_text = l10n.get_text(message.from_user.language_code, "err-invalid-name")
        if error_count >= 2:
            msg_text += "\n\n" + l10n.get_text(message.from_user.language_code, "hint-cancel")
        await guest_safe_reply(
            message,
            msg_text,
            reply_markup=get_cancel_keyboard(message.from_user.language_code),
        )
        return

    target_format = data.get("target_format")
    await finalize_pack_setup(message, state, bot, name, data.get("pack_title"), target_format)


@router.message(
    PackCreation.creating,
    F.chat.type == "private",
    F.text,
    ~F.text.startswith("/"),
)
async def still_creating(message: types.Message):
    await message.reply(
        l10n.get_text(message.from_user.language_code, "msg-still-creating")
    )


async def finalize_pack_setup(
    event: types.Message | types.CallbackQuery,
    state: FSMContext,
    bot: Bot,
    name_short: str,
    title: str,
    target_format: str = None,
):
    user = event.from_user
    came_from = await state.get_state()
    if came_from == PackCreation.creating.state:
        if isinstance(event, types.CallbackQuery):
            await event.answer(l10n.get_text(user.language_code, "msg-still-creating"))
        return
    data = await state.get_data()
    # The work takes a while: the next message must not start a second pack
    await state.set_state(PackCreation.creating)
    await state.set_data({})

    sticker_type = data.get("sticker_type") or data.get("pack_type") or "regular"

    if not target_format:
        target_format = data.get("target_format")

    if not target_format:
        if sticker_type == "custom_emoji" or data.get("pending_is_emoji"):
            pending_type = data.get("pending_sticker_type", "static")
            if pending_type == "animated":
                target_format = "custom_emoji_anim"
            elif pending_type == "video":
                target_format = "custom_emoji_video"
            else:
                target_format = "custom_emoji"
        elif sticker_type == "animated":
            target_format = "animated"
        elif sticker_type == "video":
            target_format = "video"
        else:
            target_format = "regular"

    if "emoji" in target_format or sticker_type == "custom_emoji" or data.get("pending_is_emoji"):
        sticker_type = "custom_emoji"
        if "emoji" not in target_format:
            pending_type = data.get("pending_sticker_type", "static")
            if pending_type == "animated" or target_format == "animated":
                target_format = "custom_emoji_anim"
            elif pending_type == "video" or target_format == "video":
                target_format = "custom_emoji_video"
            else:
                target_format = "custom_emoji"
    elif target_format == "animated" or sticker_type == "animated":
        sticker_type = "animated"
    elif target_format == "video" or sticker_type == "video":
        sticker_type = "video"
    else:
        sticker_type = "regular"

    if not title:
        title = data.get("pack_title") or name_short

    data.update(
        pack_name_short=name_short,
        pack_title=title,
        pack_type=sticker_type,
        target_format=target_format,
    )
    progress = None

    async def show(text: str, markup=None):
        """Turns the "making the pack" message into the result"""
        if isinstance(event, types.CallbackQuery):
            await guest_safe_edit_text(
                event, text, reply_markup=markup, parse_mode="HTML"
            )
            return
        if progress:
            try:
                await progress.edit_text(text, reply_markup=markup, parse_mode="HTML")
                return
            except TelegramBadRequest as e:  # deleted by the user
                logger.warning(f"Cannot edit the progress message: {e}")
        await guest_safe_reply(event, text, reply_markup=markup, parse_mode="HTML")

    reply_to = event.message if isinstance(event, types.CallbackQuery) else event

    pack_service = container.resolve(PackService)
    sticker_service = container.resolve(StickerService)

    try:
        me = await bot.get_me()
        full_name = f"{name_short}_by_{me.username}"

        wait_text = l10n.get_text(
            user.language_code, "msg-creating-pack", title=html.quote(title)
        )
        if isinstance(event, types.CallbackQuery):
            await show(wait_text)
        elif not getattr(event, "guest_query_id", None):  # answered only once
            progress = await event.reply(wait_text, parse_mode="HTML")

        # Check if we have a pending sticker for quick create
        file_id = data.get("pending_file_id")
        emoji = data.get("pending_emoji", "😀")

        if file_id:
            # Quick Create flow: create with actual sticker
            async with container.resolve(StatsService).timed("chat:create", user.id):
                bg_model = data.get("bg_model", "isnet-general-use")
                file_data, sticker_format = await sticker_service.download_and_process(
                    bot,
                    file_id,
                    target_format,
                    bg_model=bg_model,
                    round_video=data.get("pending_round", False),
                )
                input_sticker = sticker_service.create_input_sticker(
                    file_data, emoji, sticker_format
                )

                await pack_service.create_new_set(
                    user_id=user.id,
                    name=full_name,
                    title=title,
                    stickers=[input_sticker],
                    sticker_type=sticker_type,
                )

            done_text = l10n.get_text(
                user.language_code,
                "create-success",
                title=html.quote(title),
                name=full_name,
            )
            done_text, done_markup = await added_message(
                bot,
                reply_to,
                user.language_code,
                done_text,
                full_name,
                sticker_type,
                before=set(),
                note_file_id=file_id if data.get("pending_round") else None,
                long=long_video(
                    data.get("pending_duration", 0),
                    file_id,
                    data.get("pending_round", False),
                    target_format,
                    bg_model,
                ),
                user_id=user.id,
            )

            if user.is_premium and sticker_type == "custom_emoji":
                done_markup.inline_keyboard.extend(
                    status_rows(user.language_code, full_name)
                )
            # A picture sent meanwhile has its own data by now: leave that alone
            if await state.get_state() == PackCreation.creating.state:
                await state.set_state(None)
            await show(done_text, done_markup)
        else:
            # Manual flow: use placeholder
            size = 100 if sticker_type == "custom_emoji" else 512
            placeholder_data = ImageProcessor.get_placeholder(size)
            input_sticker = sticker_service.create_input_sticker(
                placeholder_data, "⏳", "static"
            )

            await pack_service.create_new_set(
                user_id=user.id,
                name=full_name,
                title=title,
                stickers=[input_sticker],
                sticker_type=sticker_type,
            )

            data.update(pack_created=True, placeholder_active=True, full_name=full_name)
            await state.set_data(data)
            await state.set_state(PackCreation.adding_items)

            await show(
                l10n.get_text(
                    user.language_code, "prompt-media", title=html.quote(title)
                ),
                get_done_keyboard(user.language_code),
            )
    except Exception as e:
        logger.exception(f"Error in finalize_pack_setup: {e}")
        fail_count = data.get("name_error_count", 0) + 1
        # Back to the question, so another name can be sent; unless the user moved on
        if await state.get_state() == PackCreation.creating.state:
            if await state.get_data():
                await state.set_state(None)
            else:
                await state.set_state(came_from)
                await state.set_data({**data, "name_error_count": fail_count})
        err_msg = l10n.get_text(user.language_code, "err-generic", error=html.quote(str(e)))
        if fail_count >= 2:
            err_msg += "\n\n" + l10n.get_text(user.language_code, "hint-cancel")
        await show(err_msg, get_cancel_keyboard(user.language_code))


@router.message(
    PackCreation.adding_items, F.sticker | F.photo | F.video | F.video_note | F.animation | F.document
)
async def process_item(message: types.Message, state: FSMContext, bot: Bot):
    sticker_service = container.resolve(StickerService)
    pack_service = container.resolve(PackService)
    data = await state.get_data()

    sticker_type = data.get("sticker_type")
    pack_name_short = data.get("pack_name_short")

    me = await bot.get_me()
    full_name = data.get("full_name")
    if not full_name:
        full_name = f"{pack_name_short}_by_{me.username}"

    # Extract file_id from any supported media
    if message.sticker:
        file_id = message.sticker.file_id
        emoji = message.sticker.emoji or "😀"
    elif message.photo:
        file_id = message.photo[-1].file_id
        emoji = "🖼"
    elif message.video:
        file_id = message.video.file_id
        emoji = "🎥"
    elif message.video_note:
        file_id = message.video_note.file_id
        emoji = "🎥"
    elif message.animation:
        file_id = message.animation.file_id
        emoji = "✨"
    elif message.document:
        # Check if it's an image or video file
        mime = message.document.mime_type or ""
        if not (mime.startswith("image/") or mime.startswith("video/")):
            await guest_safe_reply(message, 
                "❌ This file type is not supported. Please send an image or video."
            )
            return
        file_id = message.document.file_id
        emoji = "📄"
    else:
        return

    emoji = caption_emoji(message.caption) or emoji

    proc_msg = await guest_safe_answer(message, 
        l10n.get_text(message.from_user.language_code, "processing-item")
    )

    try:
        # target_format should match pack type
        target_format = "regular"
        if sticker_type == "custom_emoji":
            target_format = "custom_emoji"
        elif sticker_type == "animated":
            target_format = "animated"
        elif sticker_type == "video":
            target_format = "video"

        async with container.resolve(StatsService).timed("chat:add", message.from_user.id):
            file_data, sticker_format = await sticker_service.download_and_process(
                bot,
                file_id,
                target_format,
                source_sticker=message.sticker,
                round_video=bool(message.video_note),
            )

            input_sticker = sticker_service.create_input_sticker(
                file_data, emoji, sticker_format
            )

            before = await sticker_ids(bot, full_name)
            landed = await pack_service.add_sticker(
                message.from_user.id, full_name, input_sticker
            )

        # If placeholder is active, delete it
        if data.get("placeholder_active"):
            try:
                # We need to get the set to find the placeholder (first sticker)
                sticker_set = await bot.get_sticker_set(full_name)
                if sticker_set.stickers:
                    await bot.delete_sticker_from_set(sticker_set.stickers[0].file_id)
                await state.update_data(placeholder_active=False)
            except Exception as e:
                logger.warning(f"Failed to delete placeholder: {e}")

        await proc_msg.delete()
        done_text = l10n.get_text(
            message.from_user.language_code,
            "item-added",
            title=data.get("pack_title", full_name),
            name=full_name,
            count="?",
        )
        if landed != full_name:
            await state.update_data(full_name=landed)
            done_text = await next_part_text(
                message.from_user.language_code, data.get("pack_title", full_name), landed
            )
        done_text, done_markup = await added_message(
            bot,
            message,
            message.from_user.language_code,
            done_text,
            landed,
            sticker_type,
            before,
            note_file_id=file_id if message.video_note else None,
            long=long_video(
                media_seconds(message), file_id, bool(message.video_note), target_format
            ),
            user_id=message.from_user.id,
        )
        await guest_safe_answer(
            message, done_text, reply_markup=done_markup, parse_mode="HTML"
        )
    except Exception as e:
        logger.exception(f"Error processing item: {e}")
        await proc_msg.edit_text(
            l10n.get_text(
                message.from_user.language_code, "err-generic", error=html.quote(str(e))
            )
        )


@router.message(PackCreation.cloning_source, F.sticker | F.text)
@router.guest_message(PackCreation.cloning_source, F.sticker | F.text)
async def process_cloning_source(message: types.Message, state: FSMContext, bot: Bot):
    sticker_set_name = None
    custom_emoji_ids = []
    if message.entities:
        for entity in message.entities:
            if entity.type == "custom_emoji":
                custom_emoji_ids.append(entity.custom_emoji_id)
    if message.caption_entities:
        for entity in message.caption_entities:
            if entity.type == "custom_emoji":
                custom_emoji_ids.append(entity.custom_emoji_id)
    if message.sticker and message.sticker.custom_emoji_id:
        custom_emoji_ids.append(message.sticker.custom_emoji_id)

    if message.sticker:
        sticker_set_name = message.sticker.set_name
    elif message.reply_to_message and message.reply_to_message.sticker:
        sticker_set_name = message.reply_to_message.sticker.set_name
        if message.reply_to_message.sticker.custom_emoji_id:
            custom_emoji_ids.append(message.reply_to_message.sticker.custom_emoji_id)
    elif message.text:
        text = message.text.strip()
        if "addstickers/" in text:
            sticker_set_name = text.split("addstickers/")[1].split()[0]
        elif "/" not in text:
            if not custom_emoji_ids:
                sticker_set_name = text

    if not sticker_set_name and custom_emoji_ids:
        try:
            stickers = await bot.get_custom_emoji_stickers([custom_emoji_ids[0]])
            if stickers:
                sticker_set_name = stickers[0].set_name
        except Exception as e:
            logger.error(f"Error fetching custom emoji stickers: {e}")

    if not sticker_set_name:
        await guest_safe_reply(message, 
            "❌ Please send a sticker or a valid pack name.", parse_mode="HTML"
        )
        return

    try:
        source_set = await bot.get_sticker_set(sticker_set_name)
        await state.update_data(
            source_set_name=sticker_set_name, source_title=source_set.title
        )
        await state.set_state(PackCreation.cloning_title)

        suggestions = await get_unique_suggestions()
        # Prepend source title as suggestion
        if source_set.title not in suggestions:
            suggestions.insert(0, source_set.title)

        await guest_safe_reply(message, 
            l10n.get_text(message.from_user.language_code, "prompt-title"),
            reply_markup=get_title_suggestions_keyboard(
                message.from_user.language_code, suggestions[:4]
            ),
            parse_mode="HTML",
        )
    except Exception as e:
        await guest_safe_reply(message, 
            l10n.get_text(message.from_user.language_code, "err-generic", error=str(e)),
            parse_mode="HTML",
        )


@router.message(PackCreation.cloning_title, F.text)
@router.guest_message(PackCreation.cloning_title, F.text)
async def process_cloning_title(message: types.Message, state: FSMContext, bot: Bot):
    if not message.text:
        return
    title = message.text.strip()
    await state.update_data(cloning_title=title)

    # Check if title can be used as short name (latin + digits)
    slug = title.replace(" ", "")
    if re.match(r"^[a-zA-Z][a-zA-Z0-9_]*$", slug):
        # Title is good for link!
        await finalize_cloning_setup(message, state, bot, slug, title)
    else:
        # Title is not good for link, ask for one
        await state.set_state(PackCreation.cloning_name)
        await guest_safe_reply(message, 
            l10n.get_text(message.from_user.language_code, "prompt-name"),
            parse_mode="HTML",
        )


async def finalize_cloning_setup(
    event: types.Message | types.CallbackQuery,
    state: FSMContext,
    bot: Bot,
    name_short: str,
    title: str,
    target_format: str = None,
):
    data = await state.get_data()
    source_set_name = data.get("source_set_name")

    if not target_format:
        target_format = data.get("target_format")

    if not target_format:
        if data.get("pending_is_emoji"):
            pending_type = data.get("pending_sticker_type", "static")
            if pending_type == "animated":
                target_format = "custom_emoji_anim"
            elif pending_type == "video":
                target_format = "custom_emoji_video"
            else:
                target_format = "custom_emoji"
        else:
            target_format = "regular"

    if not title:
        title = data.get("cloning_title") or data.get("pack_title") or name_short

    me = await bot.get_me()
    full_name = f"{name_short}_by_{me.username}"

    await state.update_data(
        pack_title=title, pack_name_short=name_short, target_format=target_format
    )
    user = event.from_user
    text = l10n.get_text(user.language_code, "copy-started", title=title, name=full_name)
    progress_msg_id = None
    inline_msg_id = None

    if isinstance(event, types.CallbackQuery):
        msg = await guest_safe_edit_text(event, text, parse_mode="HTML")
        if event.inline_message_id:
            inline_msg_id = event.inline_message_id
        elif isinstance(msg, types.Message):
            progress_msg_id = msg.message_id
        elif getattr(event, "message", None):
            progress_msg_id = event.message.message_id
    else:
        msg = await guest_safe_reply(event, text, parse_mode="HTML")
        if isinstance(msg, types.Message):
            progress_msg_id = msg.message_id

    asyncio.create_task(
        run_cloning(
            user_id=user.id,
            bot=bot,
            source_name=source_set_name,
            target_name=full_name,
            target_title=title,
            locale=user.language_code,
            target_format=target_format,
            progress_msg_id=progress_msg_id,
            inline_message_id=inline_msg_id,
            is_premium=bool(user.is_premium),
        )
    )
    await state.clear()


@router.message(PackCreation.cloning_name, F.text)
@router.guest_message(PackCreation.cloning_name, F.text)
async def process_cloning_name(message: types.Message, state: FSMContext, bot: Bot):
    if not message.text:
        return
    name_short = message.text.strip()
    data = await state.get_data()
    error_count = data.get("name_error_count", 0)

    if not re.match(r"^[a-zA-Z][a-zA-Z0-9_]*$", name_short):
        error_count += 1
        await state.update_data(name_error_count=error_count)
        msg_text = l10n.get_text(message.from_user.language_code, "err-invalid-name")
        if error_count >= 2:
            msg_text += "\n\n" + l10n.get_text(message.from_user.language_code, "hint-cancel")
        await guest_safe_reply(
            message,
            msg_text,
            reply_markup=get_cancel_keyboard(message.from_user.language_code),
            parse_mode="HTML",
        )
        return

    title = data.get("cloning_title") or data.get("pack_title")
    target_format = data.get("target_format")
    await finalize_cloning_setup(message, state, bot, name_short, title, target_format)


async def run_cloning(
    user_id: int,
    bot: Bot,
    source_name: str,
    target_name: str,
    target_title: str,
    locale: str,
    target_format: str,
    progress_msg_id: int = None,
    inline_message_id: str = None,
    is_premium: bool = False,
):
    pack_service = container.resolve(PackService)
    sticker_service = container.resolve(StickerService)
    started = time.monotonic()
    copied = 0
    ok = False

    try:
        source_set = await bot.get_sticker_set(source_name)

        # Determine target set type
        set_type = "regular"
        if "emoji" in target_format:
            set_type = "custom_emoji"
        elif target_format == "animated":
            set_type = "animated"
        elif target_format == "video":
            set_type = "video"

        # Determine if we need to process or just copy
        # If formats match and it's not emoji conversion, we can skip processing
        source_type = "regular"
        if source_set.is_animated:
            source_type = "animated"
        elif source_set.is_video:
            source_type = "video"

        # Emojis ALWAYS need processing to stay under 64KB and 100x100
        needs_processing_first = ("emoji" in target_format) or (set_type != source_type)

        # Force processing for the first sticker only if formats don't match or it's emoji
        first = source_set.stickers[0]
        file_data, sticker_format = await sticker_service.download_and_process(
            bot,
            first.file_id,
            target_format if needs_processing_first else "copy_only",
            source_sticker=first,
        )

        input_sticker = sticker_service.create_input_sticker(
            file_data, first.emoji or "😀", sticker_format
        )
        await pack_service.create_new_set(
            user_id, target_name, target_title, [input_sticker], set_type
        )
        copied = 1

        # Wait a bit for Telegram to index the new set
        await asyncio.sleep(2)

        total = len(source_set.stickers)
        target = target_name  # moves on if the copy does not fit into one pack
        continued = []
        for i, s in enumerate(source_set.stickers[1:], start=2):
            # For remaining stickers, we can use copy_only if formats match and not emoji
            needs_processing_rest = ("emoji" in target_format) or (
                set_type != source_type
            )
            file_data, sticker_format = await sticker_service.download_and_process(
                bot,
                s.file_id,
                target_format if needs_processing_rest else "copy_only",
                source_sticker=s,
            )

            input_sticker = sticker_service.create_input_sticker(
                file_data, s.emoji or "😀", sticker_format
            )
            landed = await pack_service.add_sticker(user_id, target, input_sticker)
            if landed != target:
                target = landed
                continued.append(landed)
            copied = i

            # Update progress every 5 stickers or last one
            if (progress_msg_id or inline_message_id) and (i % 5 == 0 or i == total):
                try:
                    text = l10n.get_text(
                        locale,
                        "copy-progress",
                        title=target_title,
                        name=target_name,
                        current=i,
                        total=total,
                        percent=int((i / total) * 100),
                    )
                    if inline_message_id:
                        await bot.edit_message_text(
                            text,
                            inline_message_id=inline_message_id,
                            reply_markup=get_open_pack_keyboard(locale, target_name),
                            parse_mode="HTML",
                        )
                    else:
                        await bot.edit_message_text(
                            text,
                            chat_id=user_id,
                            message_id=progress_msg_id,
                            reply_markup=get_open_pack_keyboard(locale, target_name),
                            parse_mode="HTML",
                        )
                except Exception:
                    pass  # Ignore rate limits or message not changed

            await asyncio.sleep(0.4)

        ok = True
        for_status = is_premium and set_type == "custom_emoji"
        await bot.send_message(
            user_id,
            l10n.get_text(
                locale, "create-success", title=target_title, name=target_name
            ),
            reply_markup=finished_pack_keyboard(
                locale, target_name, for_status=for_status
            ),
        )
        for name in continued:
            part = await container.resolve(StickerRepository).get_by_name(name)
            await bot.send_message(
                user_id,
                l10n.get_text(
                    locale,
                    "msg-pack-continued",
                    title=html.quote(part.title if part else target_title),
                    link=f"https://t.me/addstickers/{name}",
                ),
                reply_markup=finished_pack_keyboard(locale, name, for_status=for_status),
            )
    except Exception as e:
        logger.exception(f"Error during cloning: {e}")
        await bot.send_message(
            user_id, f"❌ Error during cloning: {html.quote(str(e))}"
        )
    finally:
        await container.resolve(StatsService).record(
            "chat:copy",
            user_id,
            items=copied,
            work_seconds=time.monotonic() - started,
            ok=ok,
        )


# --- Rename ---


async def is_rename_chat(message: types.Message, state: FSMContext) -> bool:
    # FSM is global per user, so don't take messages from other chats as a title
    chat_id = (await state.get_data()).get("rename_chat_id")
    return chat_id is None or chat_id == message.chat.id


@router.message(PackCreation.renaming, F.text & ~F.text.startswith("/"), is_rename_chat)
@router.guest_message(
    PackCreation.renaming, F.text & ~F.text.startswith("/"), is_rename_chat
)
async def process_rename_title(message: types.Message, state: FSMContext):
    locale = message.from_user.language_code or "uk"
    pack_name = (await state.get_data()).get("rename_pack_name")
    pack_service = container.resolve(PackService)

    try:
        title = await pack_service.rename_pack(
            pack_name, " ".join(message.text.split())
        )
    except Exception as e:
        logger.exception(f"Error renaming pack {pack_name}: {e}")
        await guest_safe_reply(
            message,
            l10n.get_text(locale, "err-generic", error=html.quote(str(e))),
            reply_markup=get_cancel_keyboard(locale),
            parse_mode="HTML",
        )
        return

    await state.clear()
    await guest_safe_reply(
        message,
        l10n.get_text(
            locale, "msg-pack-renamed", title=html.quote(title), name=pack_name
        ),
        reply_markup=get_open_pack_keyboard(locale, pack_name),
        parse_mode="HTML",
    )


# --- New Interactive Copy Logic ---


@router.message(
    ~StateFilter(LetterGeneratorState),
    F.sticker
    | F.photo
    | F.video
    | F.video_note
    | F.animation
    | F.document
    | (F.text & ~F.text.startswith("/")),
)
@router.guest_message(
    ~StateFilter(LetterGeneratorState),
    F.sticker
    | F.photo
    | F.video
    | F.video_note
    | F.animation
    | F.document
    | (F.text & ~F.text.startswith("/")),
)
async def handle_incoming_media(message: types.Message, state: FSMContext, bot: Bot):
    # If in active copy mode, add immediately
    current_state = await state.get_state()
    data = await state.get_data()

    if current_state == CopyMode.active.state:
        target_pack = data.get("target_pack")
        if target_pack:
            await add_item_to_pack(message, target_pack, state, bot)
            return

    # --- GUEST MODE: Check if this is a reply to premium content ---
    if message.reply_to_message:
        me = await bot.get_me()
        bot_username = me.username.lower()
        user_text = (message.text or message.caption or "").strip().lower()
        is_reply_to_bot = (
            message.reply_to_message.from_user
            and message.reply_to_message.from_user.id == me.id
        )
        if bot_username in user_text or f"@{bot_username}" in user_text or is_reply_to_bot:
            await handle_guest_mode_reply(message, state, bot, me)
            return

    # In group/supergroup chats, ignore messages not addressed to the bot
    if message.chat.type in ("group", "supergroup"):
        me = await bot.get_me()
        bot_username = me.username.lower()
        text_content = (message.text or message.caption or "").lower()
        is_mentioned = bot_username in text_content or f"@{bot_username}" in text_content
        is_reply_to_bot = (
            message.reply_to_message
            and message.reply_to_message.from_user
            and message.reply_to_message.from_user.id == me.id
        )
        if not (is_mentioned or is_reply_to_bot):
            return

    # Check if it's an emoji or media
    custom_emoji_ids = []
    if message.entities:
        for entity in message.entities:
            if entity.type == "custom_emoji":
                custom_emoji_ids.append(entity.custom_emoji_id)
    if message.caption_entities:
        for entity in message.caption_entities:
            if entity.type == "custom_emoji":
                custom_emoji_ids.append(entity.custom_emoji_id)
    if message.sticker and message.sticker.custom_emoji_id:
        custom_emoji_ids.append(message.sticker.custom_emoji_id)

    has_custom_emoji = bool(custom_emoji_ids)
    is_text_emoji = False
    if message.text and len(message.text) <= 2:  # Simple emoji check
        is_text_emoji = True
    if has_custom_emoji:
        is_text_emoji = True

    link_name = pack_name_from(message.text)

    if not any(
        [
            link_name,
            message.sticker,
            message.photo,
            message.video,
            message.video_note,
            message.animation,
            message.document,
            is_text_emoji,
        ]
    ):
        return

    # Ask what to do
    sticker_type = "static"
    file_id = None
    emoji = "🖼"
    set_name = None
    is_source_emoji = False

    if message.sticker:
        file_id = message.sticker.file_id
        emoji = message.sticker.emoji or "😀"
        set_name = message.sticker.set_name
        is_source_emoji = message.sticker.type == "custom_emoji"
        if message.sticker.is_animated:
            sticker_type = "animated"
        elif message.sticker.is_video:
            sticker_type = "video"
    elif message.photo:
        file_id = message.photo[-1].file_id
    elif message.video:
        file_id = message.video.file_id
        sticker_type = "video"
        emoji = "🎥"
    elif message.video_note:
        file_id = message.video_note.file_id
        sticker_type = "video"
        emoji = "🎥"
    elif message.animation:
        file_id = message.animation.file_id
        sticker_type = "video"  # Animations (GIFs) are converted to video stickers
        emoji = "✨"
    elif message.document:
        mime = message.document.mime_type or ""
        if mime.startswith("video/"):
            sticker_type = "video"
        file_id = message.document.file_id
        emoji = "📄"
    elif message.text:
        if link_name:
            set_name = link_name
            file_id = "link"
            try:
                # The format buttons depend on what is in the pack
                source_set = await bot.get_sticker_set(link_name)
            except Exception as e:
                logger.warning(f"Cannot open the linked pack {link_name}: {e}")
                await guest_safe_reply(
                    message,
                    l10n.get_text(message.from_user.language_code, "err-pack-link"),
                )
                return
            is_source_emoji = source_set.sticker_type == "custom_emoji"
            first = source_set.stickers[0] if source_set.stickers else None
            if first and first.is_animated:
                sticker_type = "animated"
            elif first and first.is_video:
                sticker_type = "video"
        elif is_text_emoji:
            emoji = message.text
        else:
            return  # Not an emoji or link

    if not set_name and custom_emoji_ids:
        unique_emoji_ids = list(dict.fromkeys(custom_emoji_ids))
        if len(unique_emoji_ids) > 1:
            try:
                stickers = await bot.get_custom_emoji_stickers(unique_emoji_ids)
                if stickers:
                    from keyboards.inline import get_multiple_emojis_keyboard
                    await guest_safe_reply(
                        message,
                        l10n.get_text(message.from_user.language_code, "msg-select-emoji"),
                        reply_markup=get_multiple_emojis_keyboard(message.from_user.language_code, stickers)
                    )
                    return
            except Exception as e:
                logger.error(f"Error fetching multiple custom emoji stickers: {e}")
        try:
            stickers = await bot.get_custom_emoji_stickers([custom_emoji_ids[0]])
            if stickers:
                set_name = stickers[0].set_name
                file_id = stickers[0].file_id
                emoji = stickers[0].emoji or "😀"
                is_source_emoji = True
                if stickers[0].is_animated:
                    sticker_type = "animated"
                elif stickers[0].is_video:
                    sticker_type = "video"
        except Exception as e:
            logger.error(f"Error fetching custom emoji stickers: {e}")

    emoji = caption_emoji(message.caption) or emoji

    await state.update_data(
        pending_file_id=file_id,
        pending_emoji=emoji,
        pending_set_name=set_name,
        pending_sticker_type=sticker_type,
        pending_is_emoji=is_source_emoji,
        pending_round=bool(message.video_note),
        pending_duration=media_seconds(message),
        pending_kind=(kind := media_kind(message, file_id, is_source_emoji)),
    )

    await guest_safe_reply(message, 
        l10n.get_text(message.from_user.language_code, prompt_key(kind)),
        reply_markup=get_copy_menu(
            message.from_user.language_code,
            has_pack=bool(set_name),
            is_emoji=is_source_emoji,
            kind=kind,
        ),
    )


async def handle_guest_mode_reply(
    message: types.Message, state: FSMContext, bot: Bot, me: types.User
):
    """Handle guest mode: user replies with bot username to premium content"""
    replied = message.reply_to_message
    if not replied:
        return

    user_service = container.resolve(UserService)
    user = await user_service.get_or_create_user(
        message.from_user.id,
        message.from_user.username,
        message.from_user.full_name,
        message.from_user.language_code or "uk",
    )

    locale = user.language_code

    # Extract premium content from the replied message
    custom_emoji_ids = []
    if replied.entities:
        for entity in replied.entities:
            if entity.type == "custom_emoji":
                custom_emoji_ids.append(entity.custom_emoji_id)
    if replied.caption_entities:
        for entity in replied.caption_entities:
            if entity.type == "custom_emoji":
                custom_emoji_ids.append(entity.custom_emoji_id)
    if replied.sticker and replied.sticker.custom_emoji_id:
        custom_emoji_ids.append(replied.sticker.custom_emoji_id)

    sticker_type = "static"
    file_id = None
    emoji = "🖼"
    set_name = None
    is_source_emoji = False

    if replied.sticker:
        file_id = replied.sticker.file_id
        emoji = replied.sticker.emoji or "😀"
        set_name = replied.sticker.set_name
        is_source_emoji = replied.sticker.type == "custom_emoji"
        if replied.sticker.is_animated:
            sticker_type = "animated"
        elif replied.sticker.is_video:
            sticker_type = "video"
    elif replied.photo:
        file_id = replied.photo[-1].file_id
    elif replied.video:
        file_id = replied.video.file_id
        sticker_type = "video"
        emoji = "🎥"
    elif replied.video_note:
        file_id = replied.video_note.file_id
        sticker_type = "video"
        emoji = "🎥"
    elif replied.animation:
        file_id = replied.animation.file_id
        sticker_type = "video"
        emoji = "✨"
    elif replied.document:
        mime = replied.document.mime_type or ""
        if mime.startswith("video/"):
            sticker_type = "video"
        file_id = replied.document.file_id
        emoji = "📄"
    elif replied.text:
        # Check for sticker pack links in text
        pack_match = re.search(r"t\.me/addstickers/([a-zA-Z0-9_]+)", replied.text)
        if pack_match:
            set_name = pack_match.group(1)
            sticker_type = "static"
            file_id = "link"
        elif len(replied.text.strip()) <= 2:
            # Might be a simple emoji
            emoji = replied.text.strip()
            file_id = None
        elif not custom_emoji_ids:
            # Check for sticker pack name directly
            set_name = replied.text.strip()
            sticker_type = "static"
            file_id = "link"
        else:
            # Has custom emojis and text, leave file_id as None to trigger fetch below
            file_id = None

    # If we found custom emoji entities but no file_id yet, fetch them
    if custom_emoji_ids and not file_id:
        unique_emoji_ids = list(dict.fromkeys(custom_emoji_ids))
        if len(unique_emoji_ids) > 1:
            try:
                stickers = await bot.get_custom_emoji_stickers(unique_emoji_ids)
                if stickers:
                    from keyboards.inline import get_multiple_emojis_keyboard
                    await guest_safe_reply(
                        message,
                        l10n.get_text(locale, "msg-select-emoji"),
                        reply_markup=get_multiple_emojis_keyboard(locale, stickers, is_guest_mode=True)
                    )
                    return
            except Exception as e:
                logger.error(f"Error fetching multiple custom emoji stickers in guest mode: {e}")
        try:
            stickers = await bot.get_custom_emoji_stickers([custom_emoji_ids[0]])
            if stickers:
                set_name = stickers[0].set_name
                is_source_emoji = True
                file_id = stickers[0].file_id
                emoji = stickers[0].emoji or emoji
                if stickers[0].is_animated:
                    sticker_type = "animated"
                elif stickers[0].is_video:
                    sticker_type = "video"
                else:
                    sticker_type = "static"
        except Exception as e:
            logger.error(f"Error fetching custom emoji stickers in guest mode: {e}")

    if not file_id and not set_name:
        await guest_safe_reply(
            message,
            "❌ " + l10n.get_text(locale, "err-generic", error="Could not extract content from the replied message.")
        )
        return

    emoji = caption_emoji(replied.caption) or emoji

    await state.update_data(
        pending_file_id=file_id,
        pending_emoji=emoji,
        pending_set_name=set_name,
        pending_sticker_type=sticker_type,
        pending_is_emoji=is_source_emoji,
        pending_round=bool(replied.video_note),
        pending_duration=media_seconds(replied),
        pending_kind=(kind := media_kind(replied, file_id, is_source_emoji)),
    )

    await guest_safe_reply(
        message,
        l10n.get_text(locale, prompt_key(kind)),
        reply_markup=get_copy_menu(
            locale,
            has_pack=bool(set_name),
            is_emoji=is_source_emoji,
            kind=kind,
        ),
    )


@router.callback_query(F.data.startswith("copy_step:"))
async def process_copy_step(callback: types.CallbackQuery, state: FSMContext, bot: Bot):
    step = callback.data.split(":")[1]
    data = await state.get_data()
    sticker_type = data.get("pending_sticker_type", "static")

    if step == "format":
        is_emoji = data.get("pending_is_emoji", False)
        await guest_safe_edit_text(callback, 
            l10n.get_text(
                callback.from_user.language_code,
                format_prompt_key(data.get("pending_kind")),
            ),
            reply_markup=get_format_selection(
                callback.from_user.language_code,
                sticker_type,
                is_emoji=is_emoji,
                kind=data.get("pending_kind"),
            ),
            parse_mode="HTML",
        )
    elif step == "clone_format":
        is_emoji = data.get("pending_is_emoji", False)
        await guest_safe_edit_text(callback, 
            l10n.get_text(callback.from_user.language_code, "msg-select-format"),
            reply_markup=get_clone_format_selection(
                callback.from_user.language_code, sticker_type, is_emoji=is_emoji
            ),
            parse_mode="HTML",
        )
    elif step == "back":
        set_name = data.get("pending_set_name")
        is_emoji = data.get("pending_is_emoji", False)
        await guest_safe_edit_text(callback, 
            l10n.get_text(
                callback.from_user.language_code, prompt_key(data.get("pending_kind"))
            ),
            reply_markup=get_copy_menu(
                callback.from_user.language_code,
                bool(set_name),
                is_emoji=is_emoji,
                kind=data.get("pending_kind"),
            ),
            parse_mode="HTML",
        )
    elif step in ["quick_create", "quick_clone", "quick_clone_emoji"]:
        # Generate unique name and start cloning immediately
        suggestions = await get_unique_suggestions(1)
        title = suggestions[0]
        slug = title.replace(" ", "")

        is_emoji = data.get("pending_is_emoji", False)
        pending_type = data.get("pending_sticker_type", "static")

        if "emoji" in step or is_emoji:
            if pending_type == "animated":
                target_format = "custom_emoji_anim"
            elif pending_type == "video":
                target_format = "custom_emoji_video"
            else:
                target_format = "custom_emoji"
            if "(Emoji)" not in title:
                title = f"{title} (Emoji)"
        else:
            if pending_type == "animated":
                target_format = "animated"
            elif pending_type == "video":
                target_format = "video"
            else:
                target_format = "regular"

        if step == "quick_create":
            await finalize_pack_setup(callback, state, bot, slug, title, target_format)
        else:
            set_name = data.get("pending_set_name")
            if not set_name:
                await callback.answer(
                    "❌ This sticker doesn't belong to a pack.", show_alert=True
                )
                return
            await state.update_data(source_set_name=set_name)
            await finalize_cloning_setup(
                callback, state, bot, slug, title, target_format
            )

    await callback.answer()


@router.callback_query(F.data.startswith("clone_fmt:"))
async def process_clone_format(
    callback: types.CallbackQuery, state: FSMContext, bot: Bot
):
    fmt = callback.data.split(":")[1]
    if fmt == "emoji_nobg":
        await state.update_data(target_format=fmt)
        await guest_safe_edit_text(
            callback,
            l10n.get_text(callback.from_user.language_code, "msg-select-bg-engine"),
            reply_markup=get_bg_engine_keyboard(callback.from_user.language_code, "clone_bg"),
            parse_mode="HTML",
        )
        await callback.answer()
        return

    data = await state.get_data()
    set_name = data.get("pending_set_name")

    if not set_name:
        await callback.answer(
            "❌ This sticker doesn't belong to a pack.", show_alert=True
        )
        return

    # Get source pack info to detect type
    source_type = data.get("pending_sticker_type", "static")
    try:
        source_set = await bot.get_sticker_set(set_name)
        if source_set.is_animated:
            source_type = "animated"
        elif source_set.is_video:
            source_type = "video"
        else:
            source_type = "static"
    except Exception as e:
        logger.warning(
            f"Could not get sticker set {set_name}: {e}. Using pending_sticker_type."
        )
        # source_type remains from state fallback

    # Map 'custom_emoji' to specific type if needed
    target_fmt = fmt
    if fmt == "custom_emoji":
        if source_type == "animated":
            target_fmt = "custom_emoji_anim"
        elif source_type == "video":
            target_fmt = "custom_emoji_video"

    # Generate quick name
    suggestions = await get_unique_suggestions(1)
    title = suggestions[0]
    if "emoji" in fmt:
        title = f"{title} (Emoji)"

    # CLEAN SLUG: only alphanumeric and underscores allowed
    slug = re.sub(r"[^a-zA-Z0-9_]", "", title)

    await state.update_data(source_set_name=set_name)
    await finalize_cloning_setup(callback, state, bot, slug, title, target_fmt)
    await callback.answer()


@router.callback_query(F.data.startswith("copy_fmt:"))
async def process_copy_format(
    callback: types.CallbackQuery, state: FSMContext, bot: Bot
):
    fmt = callback.data.split(":")[1]
    if fmt == "emoji_nobg":
        await state.update_data(target_format=fmt)
        await guest_safe_edit_text(
            callback,
            l10n.get_text(callback.from_user.language_code, "msg-select-bg-engine"),
            reply_markup=get_bg_engine_keyboard(callback.from_user.language_code, "copy_bg"),
            parse_mode="HTML",
        )
        await callback.answer()
        return

    await state.update_data(target_format=fmt)
    data = await state.get_data()

    if data.get("cloning_mode"):
        await state.set_state(PackCreation.cloning_title)
        suggestions = await get_unique_suggestions()
        await guest_safe_edit_text(callback, 
            l10n.get_text(callback.from_user.language_code, "prompt-title"),
            reply_markup=get_title_suggestions_keyboard(
                callback.from_user.language_code, suggestions
            ),
        )
        await callback.answer()
        return

    sticker_repo = container.resolve(StickerRepository)
    packs = await sticker_repo.get_by_creator(callback.from_user.id)

    # Filter packs by format: Custom Emoji vs Regular Stickers
    # Telegram fully supports mixed-format sticker packs (static, animated, and video in the same pack).
    # The only distinction Telegram enforces is custom_emoji vs regular.
    is_target_emoji = "emoji" in fmt
    if is_target_emoji:
        compatible_packs = [p for p in packs if p.set_type == "custom_emoji"]
    else:
        compatible_packs = [p for p in packs if p.set_type != "custom_emoji"]

    if not compatible_packs:
        await ask_new_pack_title(callback, state, fmt, is_first=True)
    else:
        await guest_safe_edit_text(callback, 
            l10n.get_text(callback.from_user.language_code, "msg-select-target"),
            reply_markup=get_user_packs_keyboard(
                compatible_packs, callback.from_user.language_code
            ),
        )
    await callback.answer()



@router.callback_query(F.data.startswith("copy_bg:"))
async def process_copy_bg_engine(callback: types.CallbackQuery, state: FSMContext):
    engine = callback.data.split(":")[1]
    await state.update_data(bg_model=engine, target_format="emoji_nobg")
    data = await state.get_data()

    if data.get("cloning_mode"):
        await state.set_state(PackCreation.cloning_title)
        suggestions = await get_unique_suggestions()
        await guest_safe_edit_text(
            callback,
            l10n.get_text(callback.from_user.language_code, "prompt-title"),
            reply_markup=get_title_suggestions_keyboard(
                callback.from_user.language_code, suggestions
            ),
        )
        await callback.answer()
        return

    sticker_repo = container.resolve(StickerRepository)
    packs = await sticker_repo.get_by_creator(callback.from_user.id)
    compatible_packs = [p for p in packs if p.set_type == "custom_emoji"]

    if not compatible_packs:
        await ask_new_pack_title(callback, state, "emoji_nobg", is_first=True)
    else:
        await guest_safe_edit_text(
            callback,
            l10n.get_text(callback.from_user.language_code, "msg-select-target"),
            reply_markup=get_user_packs_keyboard(
                compatible_packs, callback.from_user.language_code
            ),
        )
    await callback.answer()


@router.callback_query(F.data.startswith("clone_bg:"))
async def process_clone_bg_engine(
    callback: types.CallbackQuery, state: FSMContext, bot: Bot
):
    engine = callback.data.split(":")[1]
    await state.update_data(bg_model=engine, target_format="emoji_nobg")
    data = await state.get_data()
    set_name = data.get("pending_set_name")

    if not set_name:
        await callback.answer(
            "❌ This sticker doesn't belong to a pack.", show_alert=True
        )
        return

    suggestions = await get_unique_suggestions(1)
    title = f"{suggestions[0]} (Emoji)"
    slug = re.sub(r"[^a-zA-Z0-9_]", "", title)

    await state.update_data(source_set_name=set_name)
    await finalize_cloning_setup(callback, state, bot, slug, title, "emoji_nobg")
    await callback.answer()


@router.callback_query(F.data.startswith("create_first:"))
async def start_first_pack(callback: types.CallbackQuery, state: FSMContext):
    sticker_type = callback.data.split(":")[1]
    await state.update_data(sticker_type=sticker_type)
    await state.set_state(PackCreation.waiting_name)

    await guest_safe_edit_text(callback, 
        l10n.get_text(callback.from_user.language_code, "prompt-name"),
        reply_markup=get_cancel_keyboard(callback.from_user.language_code),
    )
    await callback.answer()


@router.callback_query(F.data == "copy_to")
async def start_copy_to(callback: types.CallbackQuery, state: FSMContext):
    sticker_repo = container.resolve(StickerRepository)
    packs = await sticker_repo.get_by_creator(callback.from_user.id)

    if not packs:
        await guest_safe_edit_text(callback, 
            l10n.get_text(callback.from_user.language_code, "msg-no-packs-create"),
            reply_markup=get_first_pack_keyboard(callback.from_user.language_code),
        )
        return

    await guest_safe_edit_text(callback, 
        l10n.get_text(callback.from_user.language_code, "msg-select-target"),
        reply_markup=get_user_packs_keyboard(packs, callback.from_user.language_code),
    )
    await callback.answer()


@router.callback_query(F.data.startswith("target_pack:"))
async def process_copy_target(
    callback: types.CallbackQuery, state: FSMContext, bot: Bot
):
    await callback.answer()
    pack_name = callback.data.split(":")[1]
    data = await state.get_data()

    # Check if we have a pending item
    file_id = data.get("pending_file_id")
    emoji = data.get("pending_emoji", "😀")

    if file_id or (emoji and not file_id):  # It might be just an emoji text
        # Perform one-time copy
        await add_item_to_pack(
            callback, pack_name, state, bot, file_id, emoji, is_callback=True
        )


@router.callback_query(F.data.startswith("target_pack_page:"))
async def process_target_pack_page(callback: types.CallbackQuery, state: FSMContext):
    await callback.answer()
    page = int(callback.data.split(":")[1])
    data = await state.get_data()
    fmt = data.get("target_format", "regular")

    sticker_repo = container.resolve(StickerRepository)
    packs = await sticker_repo.get_by_creator(callback.from_user.id)

    is_target_emoji = "emoji" in fmt
    if is_target_emoji:
        compatible_packs = [p for p in packs if p.set_type == "custom_emoji"]
    else:
        compatible_packs = [p for p in packs if p.set_type != "custom_emoji"]

    await guest_safe_edit_text(
        callback,
        l10n.get_text(callback.from_user.language_code, "msg-select-target"),
        reply_markup=get_user_packs_keyboard(
            compatible_packs,
            callback.from_user.language_code,
            prefix="target_pack",
            page=page,
            page_size=7,
        ),
    )


async def ask_new_pack_title(
    callback: types.CallbackQuery,
    state: FSMContext,
    target_format: str,
    is_first: bool = False,
):
    """The kind of pack is known from the chosen format, so only the title is asked"""
    pack_type = "regular"
    if "emoji" in target_format:
        pack_type = "custom_emoji"
    elif target_format in ("animated", "video"):
        pack_type = target_format

    await state.update_data(pack_type=pack_type, sticker_type=pack_type)
    await state.set_state(PackCreation.waiting_title)

    locale = callback.from_user.language_code
    text = l10n.get_text(locale, "prompt-title")
    if is_first:
        kind = "emoji" if pack_type == "custom_emoji" else "sticker"
        text = l10n.get_text(locale, f"msg-first-{kind}-pack") + "\n\n" + text
    suggestions = await get_unique_suggestions()
    await guest_safe_edit_text(
        callback,
        text,
        reply_markup=get_title_suggestions_keyboard(locale, suggestions),
    )


@router.callback_query(F.data == "create_new_from_copy")
async def handle_create_new_from_copy(
    callback: types.CallbackQuery, state: FSMContext, bot: Bot
):
    data = await state.get_data()
    await ask_new_pack_title(callback, state, data.get("target_format", "regular"))
    await callback.answer()


async def next_part_text(locale: str, full_title: str, landed: str) -> str:
    """Says that the pack is full and the sticker went into its continuation"""
    part = await container.resolve(StickerRepository).get_by_name(landed)
    return l10n.get_text(
        locale,
        "item-added-next-part",
        full=html.quote(full_title),
        title=html.quote(part.title if part else landed),
        name=landed,
    )


async def add_item_to_pack(
    event: types.Message | types.CallbackQuery,
    pack_name: str,
    state: FSMContext,
    bot: Bot,
    file_id=None,
    emoji="😀",
    is_callback=False,
):
    sticker_service = container.resolve(StickerService)
    pack_service = container.resolve(PackService)
    sticker_repo = container.resolve(StickerRepository)

    user = event.from_user
    locale = user.language_code or "uk"
    message = event.message if isinstance(event, types.CallbackQuery) else event

    data = await state.get_data()
    target_format = data.get("target_format", "regular")

    # If not provided, get from message
    if not file_id and not is_callback and message:
        custom_emoji_ids = []
        if message.entities:
            for entity in message.entities:
                if entity.type == "custom_emoji":
                    custom_emoji_ids.append(entity.custom_emoji_id)
        if message.caption_entities:
            for entity in message.caption_entities:
                if entity.type == "custom_emoji":
                    custom_emoji_ids.append(entity.custom_emoji_id)
        if message.sticker and message.sticker.custom_emoji_id:
            custom_emoji_ids.append(message.sticker.custom_emoji_id)

        if message.sticker:
            file_id = message.sticker.file_id
            emoji = message.sticker.emoji or "😀"
        elif message.photo:
            file_id = message.photo[-1].file_id
            emoji = "🖼"
        elif message.video:
            file_id = message.video.file_id
            emoji = "🎥"
        elif message.video_note:
            file_id = message.video_note.file_id
            emoji = "🎥"
        elif message.animation:
            file_id = message.animation.file_id
            emoji = "✨"
        elif message.document:
            file_id = message.document.file_id
            emoji = "📄"
        elif custom_emoji_ids:
            try:
                stickers = await bot.get_custom_emoji_stickers([custom_emoji_ids[0]])
                if stickers:
                    file_id = stickers[0].file_id
                    emoji = stickers[0].emoji or "😀"
            except Exception as e:
                logger.error(f"Error fetching custom emoji sticker in add_item_to_pack: {e}")
        elif message.text and len(message.text) <= 2:
            emoji = message.text

        emoji = caption_emoji(message.caption) or emoji

    if not file_id and not (message and message.text and len(message.text) <= 2):
        return

    # Get pack info to determine type
    pack_info = await sticker_repo.get_by_name(pack_name)
    if not pack_info:
        if isinstance(event, types.CallbackQuery):
            await guest_safe_edit_text(event, "❌ Pack not found in database.")
        else:
            await guest_safe_answer(message, "❌ Pack not found in database.")
        return

    proc_msg = None
    try:
        if file_id:
            copying_text = l10n.get_text(
                locale,
                "msg-copying-one",
                format=target_format,
            )
            if is_callback:
                if isinstance(event, types.CallbackQuery):
                    await guest_safe_edit_text(event, copying_text)
                elif message:
                    await message.edit_text(copying_text)
            else:
                proc_msg = await guest_safe_answer(message, copying_text)

            # We use the selected format for processing, but the pack type for final storage
            bg_model = data.get("bg_model", "isnet-general-use")
            source_stk = message.sticker if (message and not is_callback) else None
            # From a button the media is the remembered one, otherwise this message
            round_video = (
                data.get("pending_round", False)
                if is_callback
                else bool(message.video_note)
            )
            async with container.resolve(StatsService).timed("chat:add", user.id):
                file_data, sticker_format = await sticker_service.download_and_process(
                    bot,
                    file_id,
                    target_format,
                    source_sticker=source_stk,
                    source_type=data.get("pending_sticker_type"),
                    is_source_emoji=data.get("pending_is_emoji"),
                    bg_model=bg_model,
                    round_video=round_video,
                )

                input_sticker = sticker_service.create_input_sticker(
                    file_data, emoji, sticker_format
                )
                before = await sticker_ids(bot, pack_name)
                # Use creator_id of the pack so Telegram API never receives negative group chat ID
                landed = await pack_service.add_sticker(
                    pack_info.creator_id, pack_name, input_sticker
                )

            msg_text = l10n.get_text(
                locale,
                "item-added",
                title=html.quote(pack_info.title),
                name=pack_name,
                count=pack_info.sticker_count + 1,
            )
            if landed != pack_name:
                if data.get("target_pack") == pack_name:  # copy mode follows along
                    await state.update_data(target_pack=landed)
                msg_text = await next_part_text(locale, pack_info.title, landed)
            msg_text, open_markup = await added_message(
                bot,
                message,
                locale,
                msg_text,
                landed,
                pack_info.set_type,
                before,
                note_file_id=file_id if round_video else None,
                long=long_video(
                    data.get("pending_duration", 0) if is_callback else media_seconds(message),
                    file_id,
                    round_video,
                    target_format,
                    bg_model,
                ),
                user_id=user.id,
            )
            if is_callback:
                if isinstance(event, types.CallbackQuery):
                    await guest_safe_edit_text(
                        event, msg_text, parse_mode="HTML", reply_markup=open_markup
                    )
                elif message:
                    await message.edit_text(
                        msg_text, parse_mode="HTML", reply_markup=open_markup
                    )
            elif proc_msg:
                await proc_msg.edit_text(
                    msg_text, parse_mode="HTML", reply_markup=open_markup
                )
        else:
            if isinstance(event, types.CallbackQuery):
                await guest_safe_edit_text(event, "❌ Support for text-only items coming soon.")
            else:
                await guest_safe_answer(message, "❌ Support for text-only items coming soon.")
    except Exception as e:
        logger.exception(f"Error in add_item_to_pack: {e}")
        err_msg = l10n.get_text(locale, "err-generic", error=html.quote(str(e)))
        if is_callback:
            if isinstance(event, types.CallbackQuery):
                await guest_safe_edit_text(event, err_msg)
            elif message:
                await message.edit_text(err_msg)
        elif proc_msg:
            await proc_msg.edit_text(err_msg)


@router.callback_query(F.data == "sticker_create_menu")
async def handle_create_menu(callback: types.CallbackQuery):
    await guest_safe_edit_text(callback, 
        l10n.get_text(callback.from_user.language_code, "msg-select-type"),
        reply_markup=get_create_keyboard(callback.from_user.language_code),
    )
    await callback.answer()


@router.callback_query(F.data == "packs-menu")
async def handle_packs_menu(callback: types.CallbackQuery):
    await guest_safe_edit_text(callback, 
        l10n.get_text(callback.from_user.language_code, "msg-my-packs"),
        reply_markup=get_packs_keyboard(callback.from_user.language_code),
    )
    await callback.answer()


@router.callback_query(F.data.startswith("pack_details:"))
async def show_pack_details(callback: types.CallbackQuery, state: FSMContext):
    pack_name = callback.data.split(":")[1]
    sticker_repo = container.resolve(StickerRepository)
    pack_info = await sticker_repo.get_by_name(pack_name)

    if not pack_info:
        await callback.answer("❌ Pack not found.", show_alert=True)
        return

    back_cat = "emojis" if pack_info.set_type == "custom_emoji" else "stickers"
    await guest_safe_edit_text(
        callback, 
        l10n.get_text(
            callback.from_user.language_code, "msg-pack-manage", title=html.quote(pack_info.title)
        ),
        reply_markup=get_pack_manage_keyboard(
            callback.from_user.language_code, pack_name, back_cat=back_cat
        ),
        parse_mode="HTML",
    )
    await callback.answer()


@router.callback_query(F.data.startswith("rename_pack:"))
async def start_rename_pack(callback: types.CallbackQuery, state: FSMContext):
    pack_name = callback.data.split(":")[1]
    sticker_repo = container.resolve(StickerRepository)
    pack_info = await sticker_repo.get_by_name(pack_name)

    if not pack_info or pack_info.creator_id != callback.from_user.id:
        await callback.answer("❌ Pack not found.", show_alert=True)
        return

    await state.set_state(PackCreation.renaming)
    await state.update_data(
        rename_pack_name=pack_name,
        rename_chat_id=callback.message.chat.id if callback.message else None,
    )

    locale = callback.from_user.language_code or "uk"
    await guest_safe_edit_text(
        callback,
        l10n.get_text(locale, "prompt-rename", title=html.quote(pack_info.title)),
        reply_markup=get_cancel_keyboard(locale),
        parse_mode="HTML",
    )
    await callback.answer()


@router.callback_query(F.data.startswith("activate_mode:"))
async def activate_copy_mode(callback: types.CallbackQuery, state: FSMContext):
    pack_name = callback.data.split(":")[1]
    sticker_repo = container.resolve(StickerRepository)
    pack_info = await sticker_repo.get_by_name(pack_name)

    await state.set_state(CopyMode.active)

    # Determine target format based on pack type
    target_fmt = "regular"
    if pack_info.set_type == "custom_emoji":
        target_fmt = "custom_emoji"
    elif pack_info.set_type == "animated":
        target_fmt = "animated"
    elif pack_info.set_type == "video":
        target_fmt = "video"

    await state.update_data(target_pack=pack_name, target_format=target_fmt)

    await guest_safe_edit_text(callback, 
        l10n.get_text(
            callback.from_user.language_code, "msg-copy-mode-on", title=html.quote(pack_info.title)
        ),
        reply_markup=get_disable_keyboard(callback.from_user.language_code),
    )
    await callback.answer()


@router.callback_query(F.data == "copy_mode_off")
async def deactivate_copy_mode(callback: types.CallbackQuery, state: FSMContext):
    await state.clear()
    await guest_safe_edit_text(callback, 
        l10n.get_text(callback.from_user.language_code, "msg-copy-mode-off")
    )
    await callback.answer()


@router.callback_query(F.data == "copy_back")
async def process_copy_back(callback: types.CallbackQuery, state: FSMContext):
    data = await state.get_data()
    if data.get("pending_file_id") or data.get("pending_emoji"):
        set_name = data.get("pending_set_name")
        is_emoji = data.get("pending_is_emoji", False)
        await guest_safe_edit_text(callback, 
            l10n.get_text(
                callback.from_user.language_code, prompt_key(data.get("pending_kind"))
            ),
            reply_markup=get_copy_menu(
                callback.from_user.language_code,
                bool(set_name),
                is_emoji=is_emoji,
                kind=data.get("pending_kind"),
            ),
            parse_mode="HTML",
        )
    else:
        # Fallback to main menu if no pending item
        user_service = container.resolve(UserService)
        user = await user_service.get_or_create_user(
            callback.from_user.id,
            callback.from_user.username,
            callback.from_user.full_name,
            callback.from_user.language_code or "uk",
        )
        await guest_safe_edit_text(callback, 
            l10n.get_text(user.language_code, "msg-my-packs"),
            reply_markup=get_packs_keyboard(user.language_code),
            parse_mode="HTML",
        )
    await callback.answer()


@router.callback_query(F.data == "sticker_done")
async def finish_creation(callback: types.CallbackQuery, state: FSMContext, bot: Bot):
    data = await state.get_data()
    me = await bot.get_me()
    full_name = f"{data.get('pack_name_short')}_by_{me.username}"
    set_type = data.get("sticker_type") or data.get("pack_type")

    await guest_safe_edit_text(callback, 
        l10n.get_text(
            callback.from_user.language_code,
            "create-success",
            title=data.get("pack_title"),
            name=full_name,
        ),
        reply_markup=finished_pack_keyboard(
            callback.from_user.language_code,
            full_name,
            callback.message,
            for_status=bool(callback.from_user.is_premium) and set_type == "custom_emoji",
        ),
    )
    await state.clear()
    await callback.answer()


@router.callback_query(F.data.startswith("remove_pack:"))
async def remove_pack_from_list(callback: types.CallbackQuery, state: FSMContext):
    pack_name = callback.data.split(":")[1]
    pack_service = container.resolve(PackService)

    await pack_service.delete_pack(pack_name)

    await guest_safe_edit_text(callback, 
        l10n.get_text(callback.from_user.language_code, "msg-pack-removed"),
        reply_markup=get_packs_keyboard(callback.from_user.language_code),
    )
    await callback.answer()


@router.callback_query(F.data == "sticker_cancel")
async def cancel_creation(callback: types.CallbackQuery, state: FSMContext):
    await state.clear()
    try:
        if callback.inline_message_id:
            await guest_safe_edit_text(callback, '❌ Cancelled.')
        else:
            await callback.message.delete()
    except Exception:
        pass
    await callback.answer()


@router.callback_query(F.data == "sticker_my_packs")
async def show_my_packs_for_mode(callback: types.CallbackQuery, state: FSMContext):
    sticker_repo = container.resolve(StickerRepository)
    packs = await sticker_repo.get_by_creator(callback.from_user.id)

    if not packs:
        await guest_safe_edit_text(
            callback, 
            l10n.get_text(callback.from_user.language_code, "msg-no-packs-create"),
            reply_markup=get_first_pack_keyboard(callback.from_user.language_code),
        )
        return

    stickers_count = sum(1 for p in packs if p.set_type != "custom_emoji")
    emojis_count = sum(1 for p in packs if p.set_type == "custom_emoji")

    await guest_safe_edit_text(
        callback, 
        l10n.get_text(callback.from_user.language_code, "msg-select-cat"),
        reply_markup=get_pack_categories_keyboard(
            callback.from_user.language_code, stickers_count, emojis_count
        ),
    )
    await callback.answer()


@router.callback_query(F.data.startswith("my_packs_cat:"))
async def show_my_packs_category(callback: types.CallbackQuery, state: FSMContext):
    parts = callback.data.split(":")
    category = parts[1]  # "stickers" or "emojis"
    page = int(parts[2]) if len(parts) > 2 else 1

    sticker_repo = container.resolve(StickerRepository)
    packs = await sticker_repo.get_by_creator(callback.from_user.id)

    if category == "emojis":
        cat_packs = [p for p in packs if p.set_type == "custom_emoji"]
        header_text = l10n.get_text(callback.from_user.language_code, "msg-cat-emojis")
    else:
        cat_packs = [p for p in packs if p.set_type != "custom_emoji"]
        header_text = l10n.get_text(callback.from_user.language_code, "msg-cat-stickers")

    if not cat_packs:
        await guest_safe_edit_text(
            callback,
            l10n.get_text(callback.from_user.language_code, "msg-no-packs-create"),
            reply_markup=get_first_pack_keyboard(callback.from_user.language_code),
        )
        return

    await guest_safe_edit_text(
        callback,
        header_text,
        reply_markup=get_user_packs_keyboard(
            cat_packs,
            callback.from_user.language_code,
            prefix="pack_details",
            page=page,
            page_size=7,
            category=category,
        ),
        parse_mode="HTML",
    )
    await callback.answer()


@router.callback_query(F.data == "noop")
async def callback_noop(callback: types.CallbackQuery):
    await callback.answer()


@router.callback_query(F.data.startswith("select_emoji:"))
async def process_select_emoji(callback: types.CallbackQuery, state: FSMContext, bot: Bot):
    emoji_id = callback.data.split(":")[1]
    
    try:
        stickers = await bot.get_custom_emoji_stickers([emoji_id])
        if not stickers:
            await guest_safe_edit_text(callback, "❌ Emoji not found.")
            return
            
        s = stickers[0]
        set_name = s.set_name
        file_id = s.file_id
        emoji = s.emoji or "😀"
        is_source_emoji = True
        
        sticker_type = "static"
        if s.is_animated:
            sticker_type = "animated"
        elif s.is_video:
            sticker_type = "video"
            
        await state.update_data(
            pending_file_id=file_id,
            pending_emoji=emoji,
            pending_set_name=set_name,
            pending_sticker_type=sticker_type,
            pending_is_emoji=is_source_emoji,
            pending_round=False,
            pending_duration=0,
            pending_kind="emoji",
        )
        
        locale = callback.from_user.language_code
        await guest_safe_edit_text(
            callback,
            l10n.get_text(locale, prompt_key("emoji")),
            reply_markup=get_copy_menu(
                locale,
                has_pack=bool(set_name),
                is_emoji=is_source_emoji,
                kind="emoji",
            ),
        )
    except Exception as e:
        logger.error(f"Error processing emoji selection: {e}")
        await guest_safe_edit_text(callback, f"❌ Error: {e}")
