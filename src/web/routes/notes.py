"""A video note from the chat, ready to be edited"""

import asyncio

from aiohttp import web

from utils.video_note import round_sheet
from web import media
from web.context import FILES, HEAVY, STATS
from web.timing import timed_slot

routes = web.RouteTableDef()


def _decode(data: bytes) -> tuple[bytes, int, int]:
    sheet, frames, fps = media.decode_animation(data)
    return round_sheet(sheet, frames), frames, fps


@routes.get("/api/note/{file_id}")
async def get_note(request: web.Request):
    """The note as a round sprite sheet, so the phone need not download the video"""
    data = await request.app[FILES].get(request.match_info["file_id"])
    slot = timed_slot(
        request.app[HEAVY], request.app[STATS], "decode", request["user_id"]
    )
    async with slot:
        png, frames, fps = await asyncio.to_thread(_decode, data)
    return web.Response(
        body=png,
        content_type="image/png",
        headers={"X-Frames": str(frames), "X-Fps": str(fps)},
    )
