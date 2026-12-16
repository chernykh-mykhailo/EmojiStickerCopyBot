"""Files coming from the browser"""

import asyncio

from aiohttp import web

from web import media
from web.context import ASSETS, CUTOUTS, ENCODER, HEAVY, STATS
from web.errors import ApiError
from web.media.errors import MediaError
from web.params import int_field, read_form, read_json, sticker_type_field
from web.timing import timed_slot

routes = web.RouteTableDef()

MAX_STICKER_FRAMES = 90
MAX_SOURCE_BYTES = 20 * 1024 * 1024


@routes.post("/api/assets/tgs")
async def create_tgs_asset(request: web.Request):
    """Accept a vector Lottie composition and store its gzipped TGS bytes."""
    body = await read_json(request)
    sticker_type = sticker_type_field(body)
    try:
        data = await asyncio.to_thread(media.encode_tgs_sticker, body.get("animation"), sticker_type)
    except MediaError as error:
        raise ApiError(str(error))

    async def ready():
        return data

    task = asyncio.create_task(ready())
    asset_id = request.app[ASSETS].add(request["user_id"], task, "animated")
    return web.json_response({"asset": asset_id, "format": "animated"})


@routes.post("/api/assets")
async def create_asset(request: web.Request):
    """Receives rendered frames; the sticker is encoded in the background"""
    fields, frames = await read_form(request)
    sticker_type = sticker_type_field(fields)
    if not 1 <= len(frames) <= MAX_STICKER_FRAMES:
        raise ApiError("Bad frame count")

    is_video = len(frames) > 1
    fps = int_field(fields, "fps", 1, 30) if is_video else 0
    encoding = request.app[ENCODER].start(
        request["user_id"], frames, fps, sticker_type
    )
    fmt = "video" if is_video else "static"
    asset_id = request.app[ASSETS].add(request["user_id"], encoding, fmt)
    return web.json_response({"asset": asset_id, "format": fmt})


@routes.post("/api/decode")
async def decode(request: web.Request):
    """GIF or video -> sprite sheet for the editor"""
    _, files = await read_form(request)
    if len(files) != 1 or len(files[0]) > MAX_SOURCE_BYTES:
        raise ApiError("Send one file up to 20 MB")
    slot = timed_slot(
        request.app[HEAVY], request.app[STATS], "decode", request["user_id"]
    )
    async with slot:
        png, count, fps = await asyncio.to_thread(media.decode_animation, files[0])
    return web.Response(
        body=png,
        content_type="image/png",
        headers={"X-Frames": str(count), "X-Fps": str(fps)},
    )


@routes.post("/api/cutout")
async def start_cutout(request: web.Request):
    """Starts cutting a sprite sheet in the background: it takes far longer than a proxy waits"""
    fields, files = await read_form(request)
    frames = int_field(fields, "frames", 1, media.MAX_CUTOUT_FRAMES)
    model = fields.get("model", "isnet")
    if model not in media.CUTOUT_MODELS:
        raise ApiError("Bad model")
    if len(files) != 1 or len(files[0]) > MAX_SOURCE_BYTES:
        raise ApiError("Send one picture up to 20 MB")
    job = request.app[CUTOUTS].start(request["user_id"], files[0], frames, model)
    return web.json_response({"job": job}, status=202)


@routes.get("/api/cutout/{job}")
async def cutout_result(request: web.Request):
    """202 with progress while working, the PNG when done"""
    job = request.app[CUTOUTS].get(request["user_id"], request.match_info["job"])
    if not job:
        raise ApiError("Cut-out not found", 404)
    if not job.task.done():
        return web.json_response({"done": job.done, "total": job.total}, status=202)
    return web.Response(body=job.task.result(), content_type="image/png")
