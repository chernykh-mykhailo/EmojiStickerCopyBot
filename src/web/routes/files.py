"""Static pages and a proxy for Telegram files"""

import os

from aiohttp import web

from web.context import BOT

routes = web.RouteTableDef()

STATIC_DIR = os.path.join(os.path.dirname(os.path.dirname(__file__)), "static")


@routes.get("/")
async def index(request: web.Request):
    return web.FileResponse(os.path.join(STATIC_DIR, "index.html"))


@routes.get("/api/file/{file_id}")
async def get_file(request: web.Request):
    # Direct Telegram file URLs contain the bot token, so proxy the bytes
    bot = request.app[BOT]
    file = await bot.get_file(request.match_info["file_id"])
    data = (await bot.download_file(file.file_path)).read()
    return web.Response(body=data, content_type="application/octet-stream")


routes.static("/static", STATIC_DIR)
