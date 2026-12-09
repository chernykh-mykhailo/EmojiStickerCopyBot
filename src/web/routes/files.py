"""Static pages and a proxy for Telegram files"""

import os
import time

from aiohttp import web

from web.context import FILES

routes = web.RouteTableDef()

STATIC_DIR = os.path.join(os.path.dirname(os.path.dirname(__file__)), "static")


# Every start gets its own address for the files. Caches (the Telegram client, a
# proxy) cannot keep an old page: after a deploy it simply asks for new URLs.
BUILD = f"v{int(time.time())}"


@routes.get("/")
async def index(request: web.Request):
    with open(os.path.join(STATIC_DIR, "index.html"), encoding="utf-8") as page:
        html = page.read().replace("/static/", f"/static/{BUILD}/")
    return web.Response(text=html, content_type="text/html")


@routes.get("/favicon.ico")
async def favicon(request: web.Request):
    return web.Response(status=204)  # browsers ask every time; there is no icon to give


@routes.get("/api/file/{file_id}")
async def get_file(request: web.Request):
    # Direct Telegram file URLs contain the bot token, so proxy the bytes
    data = await request.app[FILES].get(request.match_info["file_id"])
    # A file_id always means the same bytes, so the browser may keep them for a day
    return web.Response(
        body=data,
        content_type="application/octet-stream",
        headers={"Cache-Control": "private, max-age=86400, immutable"},
    )


routes.static(f"/static/{BUILD}", STATIC_DIR)
routes.static("/static", STATIC_DIR)  # the plain address keeps working for old pages
