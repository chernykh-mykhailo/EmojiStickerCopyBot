"""The emoji typed in a media caption becomes the sticker's emoji"""

import re

# Older symbols that are emoji by themselves; others from that range (★ ♪ ✓)
# are plain text to Telegram unless the emoji marker U+FE0F follows
_OLD_EMOJI = "⌚⌛⏩⏪⏫⏬⏰⏳◽◾☔☕♈♉♊♋♌♍♎♏♐♑♒♓♿⚓⚡⚪⚫⚽⚾⛄⛅⛎⛔⛪⛲⛳⛵⛺⛽✅✊✋✨❌❎❓❔❕❗➕➖➗➰➿⬛⬜⭐⭕"
_SYMBOL = (
    f"(?:[\U0001f300-\U0001faff\U0001f004\U0001f0cf{_OLD_EMOJI}]"
    "|[↔-⯿‼⁉〰](?=️))"
)
_MODIFIERS = "[️\U0001f3fb-\U0001f3ff\U000e0020-\U000e007f]*"
_EMOJI = re.compile(
    "[\U0001f1e6-\U0001f1ff]{2}"  # flags
    "|[0-9#*]️?⃣"  # keycaps
    f"|{_SYMBOL}{_MODIFIERS}(?:‍{_SYMBOL}{_MODIFIERS})*"
)


def caption_emoji(caption: str | None) -> str | None:
    """The first emoji of the caption, if there is one"""
    match = _EMOJI.search(caption or "")
    return match.group(0) if match else None
