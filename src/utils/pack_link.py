"""A link to a sticker or emoji pack sent as ordinary text"""

import re

PACK_LINK = re.compile(r"t\.me/add(?:stickers|emoji)/([a-zA-Z0-9_]+)")


def pack_name_from(text: str | None) -> str | None:
    match = PACK_LINK.search(text or "")
    return match.group(1) if match else None
