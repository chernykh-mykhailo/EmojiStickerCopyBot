"""The emoji typed in a media caption becomes the sticker's emoji"""

import re

_SYMBOL = (
    "[\U0001f300-\U0001faff\U0001f000-\U0001f0ff"
    "⌀-⏿☀-➿⬅-⭕↔-↪‼⁉〰]"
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
