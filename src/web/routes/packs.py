"""The user's sticker and emoji packs"""

from aiohttp import web
import json
import re
from aiogram.exceptions import TelegramBadRequest

from database.models import StickerSet
from web.background.merge_job import merge_packs
from web.context import BOT, JOBS, PACKS, REPO
from web.errors import ApiError
from web.lookup import owned_pack
from web.params import read_json, title_field

routes = web.RouteTableDef()

PACK_LIMITS = {"custom_emoji": 200, "regular": 120}
PACK_NAME = re.compile(r"^[A-Za-z0-9_]{1,64}$")


def pack_json(pack: StickerSet) -> dict:
    pack_type = "custom_emoji" if pack.set_type == "custom_emoji" else "regular"
    return {
        "name": pack.name,
        "title": pack.title,
        "type": pack_type,
        "count": pack.sticker_count,
        "limit": PACK_LIMITS[pack_type],
    }


@routes.get("/api/packs")
async def list_packs(request: web.Request):
    packs = await request.app[REPO].get_by_creator(request["user_id"])
    return web.json_response({"packs": [pack_json(p) for p in packs]})


@routes.get("/api/packs/saved")
async def list_saved_pack_references(request: web.Request):
    saved = await request.app[REPO].get_saved_pack_references(request["user_id"])
    return web.json_response(
        {
            "packs": [
                {
                    "name": pack.name,
                    "title": pack.title,
                    "type": pack.set_type,
                    "saved": True,
                }
                for pack in saved
            ]
        }
    )


@routes.post("/api/packs/import")
async def import_public_pack(request: web.Request):
    body = await read_json(request)
    name = str(body.get("name", "")).strip()
    if not PACK_NAME.fullmatch(name):
        raise ApiError("Enter a Telegram pack link or short name")
    try:
        sticker_set = await request.app[BOT].get_sticker_set(name)
    except TelegramBadRequest as error:
        raise ApiError("Telegram could not find this public sticker pack", 404) from error
    stickers = sticker_set.stickers
    if not stickers:
        raise ApiError("This pack has no stickers", 404)
    set_type = "custom_emoji" if stickers[0].type == "custom_emoji" else "regular"
    await request.app[REPO].save_pack_reference(
        request["user_id"], sticker_set.name, sticker_set.title, set_type
    )
    return web.json_response(
        {
            "name": sticker_set.name,
            "title": sticker_set.title,
            "type": set_type,
            "count": len(stickers),
            "stickers": [
                {
                    "uid": sticker.file_unique_id,
                    "file_id": sticker.file_id,
                    "thumb_id": sticker.thumbnail.file_id if sticker.thumbnail else None,
                    "emoji": sticker.emoji,
                    "format": (
                        "video"
                        if sticker.is_video
                        else "animated"
                        if sticker.is_animated
                        else "static"
                    ),
                }
                for sticker in stickers
            ],
        }
    )


@routes.get("/api/packs/{name}")
async def get_pack(request: web.Request):
    pack = await owned_pack(request)
    sticker_set = await request.app[BOT].get_sticker_set(pack.name)
    stickers = [
        {
            "uid": s.file_unique_id,
            "file_id": s.file_id,
            "thumb_id": s.thumbnail.file_id if s.thumbnail else None,
            "emoji": s.emoji,
            "format": "video" if s.is_video else "animated" if s.is_animated else "static",
        }
        for s in sticker_set.stickers
    ]
    return web.json_response(
        {
            **pack_json(pack),
            "title": sticker_set.title,
            "stickers": stickers,
            "generatorProject": (
                json.loads(project) if (project := await request.app[REPO].get_generator_project(pack.name, request["user_id"])) else None
            ),
        }
    )


@routes.patch("/api/packs/{name}")
async def rename_pack(request: web.Request):
    pack = await owned_pack(request)
    title = title_field(await read_json(request))
    title = await request.app[PACKS].rename_pack(pack.name, title)
    return web.json_response({"title": title})


@routes.delete("/api/packs/{name}")
async def forget_pack(request: web.Request):
    """Removes the pack from the bot's list; Telegram keeps it"""
    pack = await owned_pack(request)
    await request.app[PACKS].delete_pack(pack.name)
    return web.json_response({"ok": True})


@routes.post("/api/packs/merge")
async def merge(request: web.Request):
    """Move one owned emoji pack into another, optionally splitting on Telegram's limit."""
    body = await read_json(request)
    source_name = str(body.get("sourceName", ""))
    target_name = str(body.get("targetName", ""))
    if not source_name or not target_name or source_name == target_name:
        raise ApiError("Choose two different packs")

    source = await owned_pack(request, source_name)
    target = await owned_pack(request, target_name)
    if source.set_type != "custom_emoji" or target.set_type != "custom_emoji":
        raise ApiError("Only custom emoji packs can be merged")

    source_set = await request.app[BOT].get_sticker_set(source.name)
    target_set = await request.app[BOT].get_sticker_set(target.name)
    allow_split = bool(body.get("allowSplit"))
    total = len(source_set.stickers) + len(target_set.stickers)
    if total > PACK_LIMITS["custom_emoji"] and not allow_split:
        raise ApiError("The packs exceed the 200 emoji limit", 409)

    request.app[JOBS].ensure_room(request["user_id"])
    request.app[JOBS].start(
        request["user_id"],
        merge_packs(
            request.app[BOT],
            request.app[PACKS],
            request.app[REPO],
            request["user_id"],
            request["language"],
            source,
            target,
            source_set.stickers,
            forget_source=bool(body.get("forgetSource")),
        ),
    )
    return web.json_response({"accepted": True, "total": len(source_set.stickers)}, status=202)
