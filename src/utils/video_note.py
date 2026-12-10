"""Telegram video note ("circle") -> round video sticker with a transparent background"""

import os
import tempfile

from PIL import Image, ImageDraw

from web.media.errors import MediaError
from web.media.ffmpeg import run_ffmpeg
from web.media.stickers import BITRATES_KBPS, MAX_VIDEO_SECONDS, STICKER_TYPES

FPS = 30
# The corners of a video note are white pixels: cut a bit inside the circle,
# otherwise a light rim stays around it
EDGE_INSET = 0.015
SMOOTHING = 4


def _circle_mask(side: int) -> Image.Image:
    big = side * SMOOTHING
    inset = round(big * EDGE_INSET)
    mask = Image.new("L", (big, big), 0)
    ImageDraw.Draw(mask).ellipse((inset, inset, big - inset - 1, big - inset - 1), fill=255)
    return mask.resize((side, side), Image.LANCZOS)


def round_sticker(data: bytes, sticker_type: str) -> bytes:
    """First seconds of the note as a WEBM sticker; sticker_type: regular | custom_emoji"""
    limits = STICKER_TYPES[sticker_type]
    side = limits.side

    with tempfile.TemporaryDirectory() as tmp:
        source = os.path.join(tmp, "note.mp4")
        with open(source, "wb") as f:
            f.write(data)
        mask = os.path.join(tmp, "mask.png")
        _circle_mask(side).save(mask)
        out = os.path.join(tmp, "out.webm")

        graph = (
            f"[0:v]fps={FPS},crop='min(iw,ih)':'min(iw,ih)',"
            f"scale={side}:{side},format=yuva420p[video];"
            "[1:v]format=gray[mask];"
            "[video][mask]alphamerge[round]"
        )
        # Lower the bitrate until the file fits into the limit
        for kbps in BITRATES_KBPS:
            run_ffmpeg(
                "-t", str(MAX_VIDEO_SECONDS), "-i", source, "-i", mask,
                "-filter_complex", graph, "-map", "[round]",
                "-c:v", "libvpx-vp9", "-row-mt", "1", "-pix_fmt", "yuva420p",
                "-b:v", f"{kbps}k", "-maxrate", f"{kbps}k", "-bufsize", f"{kbps * 2}k",
                "-auto-alt-ref", "0", "-an", out,
            )
            if os.path.getsize(out) <= limits.video_bytes:
                with open(out, "rb") as f:
                    return f.read()
    raise MediaError("Video is too complex to fit into Telegram's size limit")
