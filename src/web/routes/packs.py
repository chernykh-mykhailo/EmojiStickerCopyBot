"""The user's sticker and emoji packs"""

from aiohttp import web

from database.models import StickerSet
from web.context import BOT, PACKS, REPO
from web.lookup import owned_pack
from web.params import read_json, title_field

routes = web.RouteTableDef()


def pack_json(pack: StickerSet) -> dict:
    return {
        "name": pack.name,
        "title": pack.title,
        "type": "custom_emoji" if pack.set_type == "custom_emoji" else "regular",
        "count": pack.sticker_count,
    }


@routes.get("/api/packs")
async def list_packs(request: web.Request):
    packs = await request.app[REPO].get_by_creator(request["user_id"])
    return web.json_response({"packs": [pack_json(p) for p in packs]})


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
        {**pack_json(pack), "title": sticker_set.title, "stickers": stickers}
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
