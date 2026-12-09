from aiohttp import web

from web import media
from web.background.banner_job import BannerJob, send_banner
from web.context import BOT, HEAVY, JOBS, STATS
from web.errors import ApiError
from web.params import int_field, read_form

routes = web.RouteTableDef()

MAX_BANNER_FRAMES = 160


@routes.post("/api/banner")
async def create_banner(request: web.Request):
    """The banner is encoded in the background and sent to the user's chat"""
    fields, frames = await read_form(request)
    fmt = fields.get("format")
    if fmt not in media.BANNER_FORMATS:
        raise ApiError("Unknown format")
    size = (
        int_field(fields, "width", 200, 1920),
        int_field(fields, "height", 200, 1080),
    )
    fps = int_field(fields, "fps", 1, 30)
    if not 1 <= len(frames) <= MAX_BANNER_FRAMES:
        raise ApiError("Bad frame count")

    user_id = request["user_id"]
    request.app[JOBS].ensure_room(user_id)
    app = request.app
    job = BannerJob(user_id, request["language"], frames, fps, size, fmt)
    app[JOBS].start(user_id, send_banner(app[BOT], app[HEAVY], app[STATS], job))
    return web.json_response({"ok": True}, status=202)
