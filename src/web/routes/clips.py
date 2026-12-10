"""A long video from the chat, so a piece of it can be picked in the editor"""

import asyncio

from aiohttp import web

from utils.clip import MAX_PIECE_SECONDS, cut_clip, timeline
from utils.video_note import round_sheet
from web import media
from web.context import FILES, HEAVY, STATS
from web.errors import ApiError
from web.timing import timed_slot

routes = web.RouteTableDef()

MAX_VIDEO_LENGTH = 600


def _number(request: web.Request, name: str, low: float, high: float) -> float:
    try:
        value = float(request.query.get(name, ""))
    except ValueError:
        raise ApiError(f"Bad {name}")
    if not low <= value <= high:  # also rejects "nan"
        raise ApiError(f"Bad {name}")
    return value


async def _work(request: web.Request, job, *args):
    data = await request.app[FILES].get(request.match_info["file_id"])
    slot = timed_slot(
        request.app[HEAVY], request.app[STATS], "decode", request["user_id"]
    )
    async with slot:
        return await asyncio.to_thread(job, data, *args)


def _piece(data: bytes, start: float, length: float, is_round: bool):
    sheet, frames, fps = media.decode_animation(cut_clip(data, start, length))
    return (round_sheet(sheet, frames) if is_round else sheet), frames, fps


@routes.get("/api/clip/{file_id}")
async def get_clip(request: web.Request):
    """The chosen piece as a sprite sheet; round=1 for video notes"""
    start = _number(request, "start", 0, MAX_VIDEO_LENGTH)
    length = _number(request, "length", 0.3, MAX_PIECE_SECONDS)
    is_round = request.query.get("round") == "1"
    png, frames, fps = await _work(request, _piece, start, length, is_round)
    return web.Response(
        body=png,
        content_type="image/png",
        headers={"X-Frames": str(frames), "X-Fps": str(fps)},
    )


@routes.get("/api/clip/{file_id}/timeline")
async def get_timeline(request: web.Request):
    seconds = _number(request, "seconds", 1, MAX_VIDEO_LENGTH)
    jpeg = await _work(request, timeline, seconds)
    return web.Response(body=jpeg, content_type="image/jpeg")
