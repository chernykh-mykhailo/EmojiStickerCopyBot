import re

PACK_TITLE_TAG = "@emojimi"
# Telegram limit for sticker set titles
MAX_TITLE_LENGTH = 64

_TAG_RE = re.compile(rf"\s*{re.escape(PACK_TITLE_TAG)}(?!\w)", re.IGNORECASE)


def strip_pack_tag(title: str) -> str:
    """Returns the title without PACK_TITLE_TAG."""
    return _TAG_RE.sub("", title).strip()


def build_pack_title(title: str, credit: str = "") -> str:
    """Appends PACK_TITLE_TAG to a pack title, keeping it within Telegram's limit.

    Only the user's part of the title gets truncated. A tag that is already there
    (e.g. when cloning our own pack) is not duplicated.
    """
    base = strip_pack_tag(title)
    suffix = credit if _TAG_RE.search(credit) else f"{credit} {PACK_TITLE_TAG}"
    base = base[: MAX_TITLE_LENGTH - len(suffix)].rstrip()
    return f"{base}{suffix}".strip()
