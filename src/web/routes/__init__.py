from aiohttp import web

from web.routes import (
    banner, clips, cover, files, notes, packs, publish, published, stickers, uploads,
)


def setup_routes(app: web.Application):
    modules = (packs, publish, published, stickers, cover, uploads, notes, clips, banner, files)
    for module in modules:
        app.add_routes(module.routes)
