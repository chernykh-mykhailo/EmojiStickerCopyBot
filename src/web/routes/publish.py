"""Accepting a publish request; the work itself happens in the background"""

import re
import secrets
import json

from aiohttp import web

from utils.titles import build_pack_title
from web.background.pack_job import PackJob, publish_pack
from web.context import BOT, JOBS, PACKS, REPO, STATS
from web.errors import ApiError
from web.lookup import owned_pack, user_asset
from web.params import emoji_list, read_json, sticker_type_field, title_field

routes = web.RouteTableDef()

MAX_STICKERS_PER_REQUEST = 120
MAX_NAME_LENGTH = 64


def new_pack_name(title: str, bot_username: str) -> str:
    """A unique link name, so the user never has to invent one"""
    suffix = f"_{secrets.token_hex(3)}_by_{bot_username}"
    slug = re.sub(r"[^a-zA-Z0-9]+", "_", title).strip("_")
    if not slug or not slug[0].isalpha():
        slug = "pack"
    return f"{slug[: MAX_NAME_LENGTH - len(suffix)].rstrip('_')}{suffix}"


def _items(request: web.Request, body: dict) -> list:
    items = body.get("items")
    is_valid = (
        isinstance(items, list)
        and 1 <= len(items) <= MAX_STICKERS_PER_REQUEST
        and all(isinstance(item, dict) for item in items)
    )
    if not is_valid:
        raise ApiError(f"Send from 1 to {MAX_STICKERS_PER_REQUEST} stickers")
    return [
        (user_asset(request, item.get("asset")), emoji_list(item.get("emojis")))
        for item in items
    ]


@routes.post("/api/publish")
async def publish(request: web.Request):
    body = await read_json(request)
    sticker_type = sticker_type_field(body)
    items = _items(request, body)
    is_new = not body.get("packName")

    if is_new:
        title = title_field(body)
        needs_repainting = body.get("needsRepainting", False)
        if not isinstance(needs_repainting, bool):
            raise ApiError("Invalid adaptive emoji option")
        if sticker_type != "custom_emoji":
            needs_repainting = False
        me = await request.app[BOT].get_me()
        name = new_pack_name(title, me.username)
        title = build_pack_title(title)
    else:
        needs_repainting = False
        pack = await owned_pack(request, str(body["packName"]))
        if (pack.set_type == "custom_emoji") != (sticker_type == "custom_emoji"):
            raise ApiError("This pack has another type")
        name, title = pack.name, pack.title

    user_id = request["user_id"]
    request.app[JOBS].ensure_room(user_id)
    project = body.get("project")
    if project is not None:
        if not isinstance(project, dict) or project.get("mode") not in {"letters", "words", "symbols"}:
            raise ApiError("Invalid generator project")
        if len(json.dumps(project, ensure_ascii=False)) > 20000:
            raise ApiError("Generator project is too large")
        await request.app[REPO].save_generator_project(name, user_id, json.dumps(project, ensure_ascii=False))
    # one sticker is the editor's work: note which sticker it becomes
    track = body["items"][0]["asset"] if len(items) == 1 else None
    job = PackJob(
        user_id, request["language"], name, title, sticker_type, is_new, items,
        track, needs_repainting, is_premium=request["premium"],
    )
    app = request.app
    app[JOBS].start(user_id, publish_pack(app[BOT], app[PACKS], app[STATS], job))
    return web.json_response({"name": name}, status=202)
