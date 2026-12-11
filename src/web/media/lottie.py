"""TGS (a gzipped Lottie animation, Telegram's vector stickers) -> PNG frames"""

import json
import logging
import os
import subprocess
import sys
import zlib

from web.media.errors import MediaError

logger = logging.getLogger(__name__)

LOTTIE_FPS = 15  # the rate stickers are exported with, so no frame is resampled
MAX_FRAMES = 43  # 2.9 seconds, the longest the editor exports
MAX_JSON_BYTES = 4 * 1024 * 1024
TIMEOUT_SECONDS = 60
WORKER = os.path.join(os.path.dirname(__file__), "lottie_worker.py")
BROKEN = "Cannot read this animation"


def is_tgs(data: bytes) -> bool:
    return data[:2] == b"\x1f\x8b"


def _unpack(data: bytes) -> bytes:
    """The JSON inside, checked: anyone can upload anything"""
    try:
        text = zlib.decompressobj(16 + zlib.MAX_WBITS).decompress(data, MAX_JSON_BYTES + 1)
        if len(text) > MAX_JSON_BYTES:
            raise MediaError("The animation is too big")
        animation = json.loads(text)
        # only compositions: a picture asset would make the renderer open a file by its path
        if any("layers" not in asset for asset in animation.get("assets", [])):
            raise MediaError("Animations with pictures inside are not supported")
        if not animation["layers"]:
            raise MediaError(BROKEN)
    except MediaError:
        raise
    except (zlib.error, ValueError, KeyError, TypeError, AttributeError):
        raise MediaError(BROKEN)
    return json.dumps(animation).encode()


def render_tgs(data: bytes, folder: str, side: int):
    """Writes f0000.png, f0001.png... into the folder, LOTTIE_FPS per second"""
    source = os.path.join(folder, "animation.json")
    with open(source, "wb") as f:
        f.write(_unpack(data))
    command = [sys.executable, WORKER, source, folder, str(side), str(LOTTIE_FPS), str(MAX_FRAMES)]
    try:
        result = subprocess.run(command, capture_output=True, timeout=TIMEOUT_SECONDS)
    except subprocess.TimeoutExpired:
        raise MediaError("The animation takes too long to draw")
    if result.returncode:
        logger.warning(f"Lottie renderer failed: {result.stderr.decode(errors='replace')[-500:]}")
        raise MediaError(BROKEN)
