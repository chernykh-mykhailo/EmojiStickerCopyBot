"""Reading and validating request data"""

from aiohttp import web

from web.errors import ApiError
from web.media import STICKER_TYPES


async def read_json(request: web.Request) -> dict:
    try:
        body = await request.json()
    except ValueError:
        raise ApiError("Bad JSON")
    if not isinstance(body, dict):
        raise ApiError("Bad JSON")
    return body


async def read_form(request: web.Request) -> tuple[dict, list[bytes]]:
    """Multipart form: text fields plus any number of file parts"""
    form = await request.post()
    fields, files = {}, []
    for key, value in form.items():
        if isinstance(value, web.FileField):
            files.append(value.file.read())
        else:
            fields[key] = value
    return fields, files


def int_field(fields: dict, name: str, low: int, high: int) -> int:
    try:
        value = int(fields.get(name, ""))
    except (TypeError, ValueError):
        raise ApiError(f"Bad {name}")
    if not low <= value <= high:
        raise ApiError(f"Bad {name}")
    return value


def title_field(body: dict) -> str:
    title = " ".join(str(body.get("title", "")).split())
    if not title:
        raise ApiError("Title is empty")
    return title


def sticker_type_field(fields: dict) -> str:
    sticker_type = fields.get("type")
    if sticker_type not in STICKER_TYPES:
        raise ApiError("Bad pack type")
    return sticker_type


def emoji_list(value) -> list[str]:
    is_valid = (
        isinstance(value, list)
        and 1 <= len(value) <= 20
        and all(isinstance(e, str) and 0 < len(e) <= 16 for e in value)
    )
    if not is_valid:
        raise ApiError("Choose from 1 to 20 emojis")
    # Telegram rejects text: plain ASCII (letters, digits, punctuation) is never an emoji
    emojis = [e for e in value if not e.isascii() or "⃣" in e]
    return emojis or ["⭐"]
