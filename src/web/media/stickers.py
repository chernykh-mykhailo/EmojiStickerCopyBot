"""Encoding of rendered frames into files that Telegram accepts as stickers"""

import gzip
import io
import json
import os
import tempfile
from dataclasses import dataclass

from PIL import Image

from web.media.errors import MediaError
from web.media.ffmpeg import run_ffmpeg
from web.media.images import load_image, write_frames


@dataclass(frozen=True)
class StickerLimits:
    side: int
    static_bytes: int
    video_bytes: int
    tgs_bytes: int = 64_000


# Telegram limits per set type
STICKER_TYPES = {
    "custom_emoji": StickerLimits(side=100, static_bytes=64_000, video_bytes=64_000),
    "regular": StickerLimits(side=512, static_bytes=500_000, video_bytes=256_000),
}
MAX_VIDEO_SECONDS = 2.95
MAX_TGS_JSON_BYTES = 2 * 1024 * 1024
BITRATES_KBPS = (400, 250, 160, 110, 70, 45)


def _square(img: Image.Image, side: int) -> Image.Image:
    if img.size == (side, side):
        return img
    img.thumbnail((side, side), Image.LANCZOS)
    canvas = Image.new("RGBA", (side, side), (0, 0, 0, 0))
    canvas.paste(img, ((side - img.width) // 2, (side - img.height) // 2))
    return canvas


def _webp(img: Image.Image, **options) -> bytes:
    out = io.BytesIO()
    img.save(out, format="WEBP", **options)
    return out.getvalue()


def encode_static_sticker(data: bytes, sticker_type: str) -> bytes:
    limits = STICKER_TYPES[sticker_type]
    img = _square(load_image(data).convert("RGBA"), limits.side)

    encoded = _webp(img, lossless=True)
    for quality in range(95, 0, -10):
        if len(encoded) <= limits.static_bytes:
            return encoded
        encoded = _webp(img, quality=quality)
    return encoded


def encode_video_sticker(frames: list[bytes], fps: int, sticker_type: str) -> bytes:
    limits = STICKER_TYPES[sticker_type]
    frames = frames[: int(fps * MAX_VIDEO_SECONDS)]

    with tempfile.TemporaryDirectory() as tmp:
        pattern = write_frames(frames, tmp, (limits.side, limits.side))
        out = os.path.join(tmp, "out.webm")
        # Lower the bitrate until the file fits into the limit
        for kbps in BITRATES_KBPS:
            run_ffmpeg(
                "-framerate", str(fps), "-i", pattern,
                "-c:v", "libvpx-vp9", "-row-mt", "1", "-pix_fmt", "yuva420p",
                "-b:v", f"{kbps}k", "-maxrate", f"{kbps}k", "-bufsize", f"{kbps * 2}k",
                "-auto-alt-ref", "0", "-an", out,
            )
            if os.path.getsize(out) <= limits.video_bytes:
                with open(out, "rb") as f:
                    return f.read()
    raise MediaError("Animation is too complex to fit into Telegram's size limit")


def encode_tgs_sticker(animation: dict, sticker_type: str) -> bytes:
    """Validate a vector Lottie composition and package it as Telegram TGS."""
    if not isinstance(animation, dict):
        raise MediaError("Bad TGS animation")
    if (animation.get("w"), animation.get("h"), animation.get("fr")) != (512, 512, 60):
        raise MediaError("TGS must be 512x512 at 60 fps")
    try:
        frames = int(animation.get("op", 0)) - int(animation.get("ip", 0))
    except (TypeError, ValueError):
        raise MediaError("Bad TGS duration")
    if not 1 <= frames <= 180 or not isinstance(animation.get("layers"), list) or not animation["layers"]:
        raise MediaError("TGS must be no longer than 3 seconds")
    if animation.get("assets"):
        raise MediaError("TGS image assets are not supported")
    if any(not isinstance(layer, dict) or layer.get("ty") != 4 for layer in animation["layers"]):
        raise MediaError("TGS supports vector shape layers only")
    raw = json.dumps(animation, ensure_ascii=False, separators=(",", ":")).encode("utf-8")
    if len(raw) > MAX_TGS_JSON_BYTES:
        raise MediaError("Vector animation is too complex to package")
    packed = gzip.compress(raw, compresslevel=9, mtime=0)
    if len(packed) > STICKER_TYPES[sticker_type].tgs_bytes:
        raise MediaError("TGS exceeds Telegram's 64 KB limit; simplify the text or style")
    return packed
