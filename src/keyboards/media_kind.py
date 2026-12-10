"""What the user sent, so the bot can talk about that thing and not "this object" """

from aiogram import types

# Made into a sticker or emoji from scratch, not copied from a pack
RAW_KINDS = ("note", "photo", "video", "gif", "file")


def media_kind(
    message: types.Message, file_id: str | None, is_emoji: bool
) -> str | None:
    if file_id == "link":
        return "link"
    if message.video_note:
        return "note"
    if is_emoji:
        return "emoji"
    if message.sticker:
        return "sticker"
    if message.photo:
        return "photo"
    if message.video:
        return "video"
    if message.animation:  # a GIF also arrives as a document: check it first
        return "gif"
    if message.document:
        return "file"
    return None


def prompt_key(kind: str | None) -> str:
    return f"msg-what-{kind}" if kind else "msg-what-to-do"


def add_button_key(kind: str | None) -> str:
    if kind == "emoji":
        return "btn-copy-one-emoji"
    return f"btn-add-{kind}" if kind in RAW_KINDS else "btn-copy-one"


def format_prompt_key(kind: str | None) -> str:
    if kind == "note":
        return "msg-format-note"
    return "msg-format-raw" if kind in RAW_KINDS else "msg-select-format"


def format_button_keys(kind: str | None, is_emoji: bool) -> tuple[str, str, str]:
    """Labels of: the main format, the other one, the one without background"""
    if kind == "note":
        return "btn-note-sticker", "btn-note-emoji", "btn-note-nobg"
    if kind in RAW_KINDS:
        return "btn-raw-sticker", "btn-raw-emoji", "btn-fmt-emoji-nobg"
    other = "btn-fmt-sticker" if is_emoji else "btn-fmt-emoji"
    return "btn-fmt-original", other, "btn-fmt-emoji-nobg"
