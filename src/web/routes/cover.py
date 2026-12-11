"""Choosing which sticker represents the whole pack"""

import asyncio

from aiogram.types import BufferedInputFile, Sticker
from aiohttp import web

from web.context import BOT, FILES, HEAVY, STATS
from web.errors import ApiError
from web.lookup import owned_pack, pack_sticker
from web.media.cover import static_cover, video_cover
from web.timing import timed_slot

routes = web.RouteTableDef()


async def _cover_of(request: web.Request, sticker: Sticker) -> tuple[bytes, str]:
    """(file, format) made from the sticker"""
    if sticker.is_video:
        make, file_id, fmt = video_cover, sticker.file_id, "video"
    elif sticker.is_animated:
        # a vector animation cannot be shrunk here, so its still preview is used
        if not sticker.thumbnail:
            raise ApiError("This sticker cannot be a cover")
        make, file_id, fmt = static_cover, sticker.thumbnail.file_id, "static"
    else:
        make, file_id, fmt = static_cover, sticker.file_id, "static"

    data = await request.app[FILES].get(file_id)
    slot = timed_slot(request.app[HEAVY], request.app[STATS], "cover", request["user_id"])
    async with slot:
        return await asyncio.to_thread(make, data), fmt


@routes.post("/api/packs/{name}/stickers/{uid}/cover")
async def set_cover(request: web.Request):
    pack = await owned_pack(request)
    sticker = await pack_sticker(request, pack.name)
    bot = request.app[BOT]

    # emoji packs just point at one of their emoji
    if pack.set_type == "custom_emoji":
        await bot.set_custom_emoji_sticker_set_thumbnail(
            name=pack.name, custom_emoji_id=sticker.custom_emoji_id
        )
    else:
        data, fmt = await _cover_of(request, sticker)
        extension = "webm" if fmt == "video" else "png"
        await bot.set_sticker_set_thumbnail(
            name=pack.name,
            user_id=pack.creator_id,
            format=fmt,
            thumbnail=BufferedInputFile(data, filename=f"cover.{extension}"),
        )
    return web.json_response({"ok": True})
