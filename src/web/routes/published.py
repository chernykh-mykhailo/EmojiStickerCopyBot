"""Which sticker an upload became, so saved work can replace it later"""

from aiohttp import web

from web.context import REPO
from web.errors import ApiError
from web.lookup import owned_pack

routes = web.RouteTableDef()


@routes.get("/api/published/{asset}")
async def get_published(request: web.Request):
    found = await request.app[REPO].find_published(
        request.match_info["asset"], request["user_id"]
    )
    if not found:
        raise ApiError("Sticker not found", 404)
    pack = await owned_pack(request, found.pack_name)
    return web.json_response({
        "packName": pack.name,
        "uid": found.sticker_uid,
        "type": "custom_emoji" if pack.set_type == "custom_emoji" else "regular",
    })
