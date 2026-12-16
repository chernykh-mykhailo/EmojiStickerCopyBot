"""Resolving ids from a request into objects the user is allowed to touch"""

from aiogram.types import BufferedInputFile, InputSticker, Sticker
from aiohttp import web

from database.models import StickerSet
from web.assets import Asset
from web.context import ASSETS, BOT, REPO
from web.errors import ApiError


async def owned_pack(request: web.Request, name: str | None = None) -> StickerSet:
    """The user's pack: the given one, or the one from the URL"""
    pack = await request.app[REPO].get_by_name(name or request.match_info["name"])
    if not pack or pack.creator_id != request["user_id"]:
        raise ApiError("Pack not found", 404)
    return pack


async def pack_sticker(request: web.Request, pack_name: str) -> Sticker:
    """The sticker from the URL, but only if it belongs to this pack"""
    sticker_set = await request.app[BOT].get_sticker_set(pack_name)
    uid = request.match_info["uid"]
    for sticker in sticker_set.stickers:
        if sticker.file_unique_id == uid:
            return sticker
    raise ApiError("Sticker not found", 404)


def user_asset(request: web.Request, asset_id) -> Asset:
    asset = request.app[ASSETS].get(request["user_id"], asset_id)
    if not asset:
        raise ApiError("Upload expired, try again")
    return asset


async def input_sticker(asset: Asset, emojis: list[str]) -> InputSticker:
    """Waits for the encoding to finish if it is still going"""
    extension = "webm" if asset.format == "video" else "tgs" if asset.format == "animated" else "webp"
    return InputSticker(
        sticker=BufferedInputFile(await asset.encoding, filename=f"sticker.{extension}"),
        emoji_list=emojis,
        format=asset.format,
    )
