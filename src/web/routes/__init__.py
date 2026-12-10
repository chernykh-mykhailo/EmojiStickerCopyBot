from aiohttp import web

from web.routes import banner, clips, files, notes, packs, publish, stickers, uploads


def setup_routes(app: web.Application):
    for module in (packs, publish, stickers, uploads, notes, clips, banner, files):
        app.add_routes(module.routes)
