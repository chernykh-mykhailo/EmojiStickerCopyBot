"""Telegram authorization and error handling for /api/ routes"""

import logging
import time

from aiogram.exceptions import TelegramAPIError
from aiogram.utils.web_app import WebAppUser, safe_parse_webapp_init_data
from aiohttp import web

from web.context import TOKEN
from web.errors import ApiError
from web.media import MediaError

logger = logging.getLogger(__name__)

AUTH_TTL_SECONDS = 24 * 3600
AUTH_SCHEME = "tma "


def authorize(request: web.Request) -> WebAppUser:
    """Returns the Telegram user proven by the signed initData"""
    header = request.headers.get("Authorization", "")
    if not header.startswith(AUTH_SCHEME):
        raise ApiError("Open this app from Telegram", 401)
    try:
        data = safe_parse_webapp_init_data(
            request.app[TOKEN], header[len(AUTH_SCHEME):]
        )
    except ValueError:
        raise ApiError("Invalid Telegram signature", 401)
    if not data.user or time.time() - data.auth_date.timestamp() > AUTH_TTL_SECONDS:
        raise ApiError("Session expired, reopen the app", 401)
    return data.user


def _error(message: str, status: int) -> web.Response:
    return web.json_response({"error": message}, status=status)


@web.middleware
async def api_middleware(request: web.Request, handler):
    if not request.path.startswith("/api/"):
        response = await handler(request)
        response.headers["Cache-Control"] = "no-cache"
        return response

    try:
        user = authorize(request)
        request["user_id"] = user.id
        request["language"] = user.language_code or "uk"
        request["premium"] = bool(user.is_premium)
        return await handler(request)
    except ApiError as e:
        return _error(e.message, e.status)
    except MediaError as e:
        return _error(str(e), 400)
    except TelegramAPIError as e:
        logger.warning(f"Telegram error on {request.path}: {e}")
        return _error(e.message, 400)
    except web.HTTPException:
        raise
    except Exception:
        logger.exception(f"Web app error on {request.path}")
        return _error("Internal error", 500)
