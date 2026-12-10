from aiogram.types import WebAppInfo
from aiogram.utils.keyboard import InlineKeyboardBuilder
from core.config import config
from keyboards.media_kind import add_button_key, format_button_keys
from utils.l10n import l10n


def get_packs_keyboard(locale: str):
    builder = InlineKeyboardBuilder()
    if config.webapp_url:
        builder.button(
            text=l10n.get_text(locale, "btn-studio"),
            web_app=WebAppInfo(url=config.webapp_url),
        )
    builder.button(
        text=l10n.get_text(locale, "btn-my-packs"), callback_data="sticker_my_packs"
    )
    builder.button(
        text=l10n.get_text(locale, "btn-create-new"),
        callback_data="sticker_create_menu",
    )
    builder.button(
        text=l10n.get_text(locale, "btn-clone-pack"), callback_data="sticker_type:clone"
    )
    builder.button(
        text="✨ Генератор літер" if locale == "uk" else "✨ Letter Generator",
        callback_data="lg_start",
    )
    builder.adjust(1)
    return builder.as_markup()


def get_create_keyboard(locale: str):
    builder = InlineKeyboardBuilder()
    builder.button(
        text=l10n.get_text(locale, "btn-create-regular"),
        callback_data="sticker_type:regular",
    )
    builder.button(
        text=l10n.get_text(locale, "btn-create-emoji"),
        callback_data="sticker_type:custom_emoji",
    )
    builder.button(
        text=l10n.get_text(locale, "btn-create-animated"),
        callback_data="sticker_type:animated",
    )
    builder.button(
        text=l10n.get_text(locale, "btn-create-video"),
        callback_data="sticker_type:video",
    )
    builder.button(text=l10n.get_text(locale, "btn-back"), callback_data="packs-menu")
    builder.adjust(2)
    return builder.as_markup()


def get_cancel_keyboard(locale: str):
    builder = InlineKeyboardBuilder()
    builder.button(
        text=l10n.get_text(locale, "btn-cancel"), callback_data="sticker_cancel"
    )
    return builder.as_markup()


def get_done_keyboard(locale: str):
    builder = InlineKeyboardBuilder()
    builder.button(text=l10n.get_text(locale, "btn-done"), callback_data="sticker_done")
    return builder.as_markup()


def get_copy_menu(
    locale: str, has_pack: bool = True, is_emoji: bool = False, kind: str | None = None
):
    builder = InlineKeyboardBuilder()
    btn_text_key = add_button_key(kind or ("emoji" if is_emoji else None))
    one_item = kind != "link"  # a link has no single sticker to take
    if one_item:
        builder.button(
            text=l10n.get_text(locale, btn_text_key), callback_data="copy_step:format"
        )
    if has_pack:
        builder.button(
            text=l10n.get_text(locale, "btn-clone-all"),
            callback_data="copy_step:clone_format",
        )
    if one_item:
        builder.button(
            text=l10n.get_text(locale, "btn-quick-create"),
            callback_data="copy_step:quick_create",
        )
    builder.button(
        text=l10n.get_text(locale, "btn-cancel"), callback_data="sticker_cancel"
    )
    builder.adjust(1)
    return builder.as_markup()


def get_format_selection(
    locale: str,
    sticker_type: str = "static",
    is_emoji: bool = False,
    kind: str | None = None,
):
    builder = InlineKeyboardBuilder()

    if sticker_type == "static":
        orig_callback = "copy_fmt:custom_emoji" if is_emoji else "copy_fmt:regular"
        alt_callback = "copy_fmt:regular" if is_emoji else "copy_fmt:custom_emoji"
    elif sticker_type == "animated":
        orig_callback = "copy_fmt:custom_emoji_anim" if is_emoji else "copy_fmt:animated"
        alt_callback = "copy_fmt:animated" if is_emoji else "copy_fmt:custom_emoji_anim"
    else:  # video
        orig_callback = "copy_fmt:custom_emoji_video" if is_emoji else "copy_fmt:video"
        alt_callback = "copy_fmt:video" if is_emoji else "copy_fmt:custom_emoji_video"

    main_key, alt_key, nobg_key = format_button_keys(kind, is_emoji)

    builder.button(
        text=l10n.get_text(locale, main_key),
        callback_data=orig_callback,
    )
    builder.button(
        text=l10n.get_text(locale, alt_key),
        callback_data=alt_callback,
    )
    builder.button(
        text=l10n.get_text(locale, nobg_key),
        callback_data="copy_fmt:emoji_nobg",
    )

    builder.button(text=l10n.get_text(locale, "btn-back"), callback_data="copy_back")
    builder.adjust(1)
    return builder.as_markup()


def get_clone_format_selection(locale: str, sticker_type: str = "static", is_emoji: bool = False):
    builder = InlineKeyboardBuilder()

    if sticker_type == "static":
        orig_callback = "clone_fmt:custom_emoji" if is_emoji else "clone_fmt:regular"
        alt_callback = "clone_fmt:regular" if is_emoji else "clone_fmt:custom_emoji"
    elif sticker_type == "animated":
        orig_callback = "clone_fmt:custom_emoji_anim" if is_emoji else "clone_fmt:animated"
        alt_callback = "clone_fmt:animated" if is_emoji else "clone_fmt:custom_emoji_anim"
    else:  # video
        orig_callback = "clone_fmt:custom_emoji_video" if is_emoji else "clone_fmt:video"
        alt_callback = "clone_fmt:video" if is_emoji else "clone_fmt:custom_emoji_video"

    alt_text_key = "btn-fmt-sticker" if is_emoji else "btn-fmt-emoji"

    builder.button(
        text=l10n.get_text(locale, "btn-fmt-original"),
        callback_data=orig_callback,
    )
    builder.button(
        text=l10n.get_text(locale, alt_text_key),
        callback_data=alt_callback,
    )
    builder.button(
        text=l10n.get_text(locale, "btn-fmt-emoji-nobg"),
        callback_data="clone_fmt:emoji_nobg",
    )

    builder.button(text=l10n.get_text(locale, "btn-back"), callback_data="copy_back")
    builder.adjust(1)
    return builder.as_markup()


def get_first_pack_keyboard(locale: str):
    builder = InlineKeyboardBuilder()
    builder.button(
        text=l10n.get_text(locale, "btn-create-first-regular"),
        callback_data="create_first:regular",
    )
    builder.button(
        text=l10n.get_text(locale, "btn-create-first-emoji"),
        callback_data="create_first:custom_emoji",
    )
    builder.button(
        text=l10n.get_text(locale, "btn-cancel"), callback_data="sticker_cancel"
    )
    builder.adjust(1)
    return builder.as_markup()


def get_pack_categories_keyboard(locale: str, stickers_count: int, emojis_count: int):
    builder = InlineKeyboardBuilder()
    builder.button(
        text=l10n.get_text(locale, "btn-cat-stickers", count=stickers_count),
        callback_data="my_packs_cat:stickers:1",
    )
    builder.button(
        text=l10n.get_text(locale, "btn-cat-emojis", count=emojis_count),
        callback_data="my_packs_cat:emojis:1",
    )
    builder.button(
        text=l10n.get_text(locale, "btn-back"),
        callback_data="packs-menu",
    )
    builder.adjust(1)
    return builder.as_markup()


def get_user_packs_keyboard(
    packs: list,
    locale: str,
    prefix: str = "target_pack",
    page: int = 1,
    page_size: int = 7,
    category: str = "stickers",
):
    builder = InlineKeyboardBuilder()
    total_packs = len(packs)
    total_pages = max(1, (total_packs + page_size - 1) // page_size)
    page = max(1, min(page, total_pages))

    start_idx = (page - 1) * page_size
    end_idx = start_idx + page_size
    current_page_packs = packs[start_idx:end_idx]

    for pack in current_page_packs:
        builder.button(text=pack.title, callback_data=f"{prefix}:{pack.name}")
    builder.adjust(1)

    if total_pages > 1:
        nav_builder = InlineKeyboardBuilder()
        if prefix == "pack_details":
            prev_cb = f"my_packs_cat:{category}:{page-1}" if page > 1 else "noop"
            next_cb = f"my_packs_cat:{category}:{page+1}" if page < total_pages else "noop"
        else:
            prev_cb = f"target_pack_page:{page-1}" if page > 1 else "noop"
            next_cb = f"target_pack_page:{page+1}" if page < total_pages else "noop"

        nav_builder.button(text="⬅️" if page > 1 else "·", callback_data=prev_cb)
        nav_builder.button(text=f"{page}/{total_pages}", callback_data="noop")
        nav_builder.button(text="➡️" if page < total_pages else "·", callback_data=next_cb)
        nav_builder.adjust(3)
        builder.attach(nav_builder)

    bottom_builder = InlineKeyboardBuilder()
    if prefix == "pack_details":
        bottom_builder.button(
            text=l10n.get_text(locale, "btn-create-new"),
            callback_data="sticker_create_menu",
        )
        bottom_builder.button(
            text=l10n.get_text(locale, "btn-back-cats"),
            callback_data="sticker_my_packs",
        )
    else:
        bottom_builder.button(
            text=l10n.get_text(locale, "btn-create-new"),
            callback_data="create_new_from_copy",
        )
        bottom_builder.button(
            text=l10n.get_text(locale, "btn-back"),
            callback_data="copy_back",
        )
        bottom_builder.button(
            text=l10n.get_text(locale, "btn-cancel"),
            callback_data="sticker_cancel",
        )
    bottom_builder.adjust(1)
    builder.attach(bottom_builder)

    return builder.as_markup()


def get_disable_keyboard(locale: str):
    builder = InlineKeyboardBuilder()
    builder.button(
        text=l10n.get_text(locale, "btn-disable"), callback_data="copy_mode_off"
    )
    return builder.as_markup()


def get_open_pack_keyboard(locale: str, name: str):
    builder = InlineKeyboardBuilder()
    builder.button(
        text=l10n.get_text(locale, "btn-open-pack"),
        url=f"https://t.me/addstickers/{name}",
    )
    return builder.as_markup()


def get_pack_manage_keyboard(locale: str, name: str, back_cat: str = "stickers"):
    builder = InlineKeyboardBuilder()
    builder.button(
        text=l10n.get_text(locale, "btn-open-pack"),
        url=f"https://t.me/addstickers/{name}",
    )
    builder.button(
        text=l10n.get_text(locale, "btn-copy-to-this"),
        callback_data=f"activate_mode:{name}",
    )
    builder.button(
        text=l10n.get_text(locale, "btn-rename"),
        callback_data=f"rename_pack:{name}",
    )
    builder.button(
        text=l10n.get_text(locale, "btn-remove-from-list"),
        callback_data=f"remove_pack:{name}",
    )
    builder.button(
        text=l10n.get_text(locale, "btn-back"), callback_data=f"my_packs_cat:{back_cat}:1"
    )
    builder.adjust(1)
    return builder.as_markup()


def get_title_suggestions_keyboard(locale: str, suggestions: list[str]):
    builder = InlineKeyboardBuilder()
    for suggestion in suggestions:
        builder.button(text=suggestion, callback_data=f"suggested_title:{suggestion}")

    builder.button(
        text=l10n.get_text(locale, "btn-cancel"), callback_data="sticker_cancel"
    )
    builder.adjust(2)
    return builder.as_markup()


def get_multiple_emojis_keyboard(locale: str, stickers: list, is_guest_mode: bool = False):
    builder = InlineKeyboardBuilder()
    for s in stickers:
        if is_guest_mode:
            clean_name = s.set_name.split("_by_")[0].replace("_", " ") if s.set_name else "Emoji"
        else:
            clean_name = " "
        builder.button(
            text=clean_name,
            callback_data=f"select_emoji:{s.custom_emoji_id}",
            icon_custom_emoji_id=s.custom_emoji_id
        )
    
    # Add a cancel button
    builder.button(
        text=l10n.get_text(locale, "btn-cancel"), callback_data="sticker_cancel"
    )
    builder.adjust(3)
    return builder.as_markup()


def get_bg_engine_keyboard(locale: str, action_prefix: str = "copy_bg"):
    builder = InlineKeyboardBuilder()
    builder.button(
        text=l10n.get_text(locale, "btn-bg-isnet"),
        callback_data=f"{action_prefix}:isnet",
    )
    builder.button(
        text=l10n.get_text(locale, "btn-bg-u2net"),
        callback_data=f"{action_prefix}:u2net",
    )
    builder.button(
        text=l10n.get_text(locale, "btn-bg-silueta"),
        callback_data=f"{action_prefix}:silueta",
    )
    builder.button(
        text=l10n.get_text(locale, "btn-back"),
        callback_data="copy_step:format" if action_prefix == "copy_bg" else "copy_step:clone_format",
    )
    builder.adjust(1)
    return builder.as_markup()
