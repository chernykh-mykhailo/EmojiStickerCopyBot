"""The small picture Telegram shows for a whole pack"""

import io
import os
import tempfile

from PIL import Image

from web.media.errors import MediaError
from web.media.ffmpeg import run_ffmpeg
from web.media.stickers import BITRATES_KBPS, MAX_VIDEO_SECONDS

SIDE = 100
MAX_VIDEO_BYTES = 32_000  # Telegram's limit for an animated cover


def static_cover(data: bytes) -> bytes:
    """Any still picture as a transparent 100x100 PNG"""
    image = Image.open(io.BytesIO(data)).convert("RGBA")
    image.thumbnail((SIDE, SIDE), Image.LANCZOS)
    square = Image.new("RGBA", (SIDE, SIDE), (0, 0, 0, 0))
    square.paste(image, ((SIDE - image.width) // 2, (SIDE - image.height) // 2))
    out = io.BytesIO()
    square.save(out, format="PNG", optimize=True)
    return out.getvalue()


def video_cover(data: bytes) -> bytes:
    """A video sticker shrunk to a 100x100 WEBM, keeping its transparency"""
    with tempfile.TemporaryDirectory() as tmp:
        source = os.path.join(tmp, "sticker.webm")
        with open(source, "wb") as f:
            f.write(data)
        out = os.path.join(tmp, "cover.webm")
        for kbps in (*BITRATES_KBPS[2:], 25):
            run_ffmpeg(
                "-protocol_whitelist", "file", "-c:v", "libvpx-vp9",
                "-t", str(MAX_VIDEO_SECONDS), "-i", source,
                "-vf", f"fps=20,scale={SIDE}:{SIDE}:force_original_aspect_ratio=decrease,"
                       f"format=yuva420p,pad={SIDE}:{SIDE}:(ow-iw)/2:(oh-ih)/2:color=black@0",
                "-c:v", "libvpx-vp9", "-pix_fmt", "yuva420p",
                "-b:v", f"{kbps}k", "-maxrate", f"{kbps}k", "-bufsize", f"{kbps * 2}k",
                "-auto-alt-ref", "0", "-an", out,
            )
            if os.path.getsize(out) <= MAX_VIDEO_BYTES:
                with open(out, "rb") as f:
                    return f.read()
    raise MediaError("This animation is too complex for a pack cover")
