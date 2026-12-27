import asyncio

from aiohttp import web

from web import media
from web.background.banner_job import BannerJob, send_banner
from web.context import BOT, HEAVY, JOBS, STATS
from web.errors import ApiError
from web.params import int_field, read_form

routes = web.RouteTableDef()

MAX_BANNER_FRAMES = 160


async def read_banner(request: web.Request):
    fields, frames = await read_form(request)
    fmt = fields.get("format")
    if fmt not in media.BANNER_FORMATS:
        raise ApiError("Unknown format")
    quality = fields.get("quality", "compact")
    if quality not in ("original", "compact"):
        raise ApiError("Unknown GIF quality")
    size = (
        int_field(fields, "width", 200, 1920),
        int_field(fields, "height", 200, 1080),
    )
    fps = int_field(fields, "fps", 1, 30)
    if not 1 <= len(frames) <= MAX_BANNER_FRAMES:
        raise ApiError("Bad frame count")
    return frames, fps, size, fmt, quality


@routes.post("/api/banner/preview")
async def preview_banner(request: web.Request):
    """Return the encoded GIF so the user can inspect the real output"""
    frames, fps, size, fmt, quality = await read_banner(request)
    if fmt != "gif":
        raise ApiError("Encoded preview is only available for GIF")
    data = await asyncio.to_thread(media.encode_banner, frames, fps, size, fmt, quality)
    if len(data) > 50 * 1024 * 1024:
        raise ApiError("GIF is over Telegram's 50 MB limit; choose compressed quality")
    return web.Response(body=data, content_type="image/gif", headers={"Cache-Control": "no-store"})


@routes.post("/api/banner")
async def create_banner(request: web.Request):
    """The banner is encoded in the background and sent to the user's chat"""
    frames, fps, size, fmt, quality = await read_banner(request)

    user_id = request["user_id"]
    request.app[JOBS].ensure_room(user_id)
    app = request.app
    job = BannerJob(user_id, request["language"], frames, fps, size, fmt, quality)
    app[JOBS].start(user_id, send_banner(app[BOT], app[HEAVY], app[STATS], job))
    return web.json_response({"ok": True}, status=202)
