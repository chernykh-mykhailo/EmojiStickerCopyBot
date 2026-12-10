"""A piece of a long video, squeezed into the three seconds a sticker may last"""

import os
import tempfile

from web.media.decode import _check_container
from web.media.ffmpeg import run_ffmpeg

STICKER_SECONDS = 2.9
# a longer piece would have to be sped up more than anyone can follow
MAX_PIECE_SECONDS = 10.0
TIMELINE_FRAMES = 12


def speed_for(length: float) -> float:
    return max(1.0, length / STICKER_SECONDS)


def _run_on(data: bytes, name: str, before: list[str], after: list[str]) -> bytes:
    _check_container(data)
    with tempfile.TemporaryDirectory() as tmp:
        source = os.path.join(tmp, "input")
        with open(source, "wb") as f:
            f.write(data)
        out = os.path.join(tmp, name)
        run_ffmpeg("-protocol_whitelist", "file", *before, "-i", source, *after, out)
        with open(out, "rb") as f:
            return f.read()


def cut_clip(data: bytes, start: float, length: float) -> bytes:
    """The piece starting at `start`, sped up if it is longer than a sticker"""
    length = min(length, MAX_PIECE_SECONDS)
    filters = f"setpts=(PTS-STARTPTS)/{speed_for(length):.4f},scale=trunc(iw/2)*2:trunc(ih/2)*2"
    return _run_on(
        data,
        "clip.mp4",
        ["-ss", f"{start:.2f}", "-t", f"{length:.2f}"],
        ["-vf", filters, "-an", "-c:v", "libx264", "-preset", "veryfast", "-crf", "18",
         "-pix_fmt", "yuv420p"],
    )


def timeline(data: bytes, seconds: float) -> bytes:
    """Small frames from the whole video side by side, to pick a piece by eye"""
    filters = (
        f"fps={TIMELINE_FRAMES / seconds:.5f},scale=96:96:force_original_aspect_ratio=increase,"
        f"crop=96:96,tile={TIMELINE_FRAMES}x1"
    )
    return _run_on(data, "timeline.jpg", [], ["-vf", filters, "-frames:v", "1"])
