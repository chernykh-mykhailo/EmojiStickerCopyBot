"""Stickers inside one pack"""

from aiohttp import web

from web.background.track import new_sticker_uid, sticker_uids
from web.context import BOT, REPO
from web.lookup import input_sticker, owned_pack, pack_sticker, user_asset
from web.params import emoji_list, int_field, read_json

routes = web.RouteTableDef()

STICKER_URL = "/api/packs/{name}/stickers/{uid}"


@routes.patch(STICKER_URL)
async def update_sticker(request: web.Request):
    """Changes emojis, position or the picture of one sticker"""
    pack = await owned_pack(request)
    body = await read_json(request)
    bot = request.app[BOT]
    sticker = await pack_sticker(request, pack.name)

    new_uid = None
    if "asset" in body:
        before = await sticker_uids(bot, pack.name)
        emojis = emoji_list(body.get("emojis") or [sticker.emoji or "🙂"])
        new_sticker = await input_sticker(user_asset(request, body["asset"]), emojis)
        await bot.replace_sticker_in_set(
            user_id=pack.creator_id,
            name=pack.name,
            old_sticker=sticker.file_id,
            sticker=new_sticker,
        )
        new_uid = await new_sticker_uid(bot, pack.name, before)
    if "emojis" in body and "asset" not in body:
        await bot.set_sticker_emoji_list(
            sticker=sticker.file_id, emoji_list=emoji_list(body["emojis"])
        )
    if "position" in body:
        position = int_field(body, "position", 0, 199)
        await bot.set_sticker_position_in_set(
            sticker=sticker.file_id, position=position
        )
    return web.json_response({"ok": True, "uid": new_uid})


@routes.delete(STICKER_URL)
async def delete_sticker(request: web.Request):
    pack = await owned_pack(request)
    sticker = await pack_sticker(request, pack.name)
    await request.app[BOT].delete_sticker_from_set(sticker.file_id)
    await request.app[REPO].increment_count(pack.name, -1)
    return web.json_response({"ok": True})
