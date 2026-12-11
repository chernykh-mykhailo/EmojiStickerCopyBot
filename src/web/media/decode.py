"""GIF/video/TGS -> PNG sprite sheet, which every browser can draw frame by frame"""

import io
import os
import tempfile

from PIL import Image

from web.media.errors import MediaError
from web.media.ffmpeg import run_ffmpeg
from web.media.lottie import LOTTIE_FPS, is_tgs, render_tgs
from web.media.stickers import MAX_VIDEO_SECONDS

DECODE_FPS = 12
DECODE_SIDE = 512


def _is_webm(data: bytes) -> bool:
    return data[:4] == b"\x1a\x45\xdf\xa3"


def _check_container(data: bytes):
    # Only known containers: ffmpeg would also happily follow playlist files
    is_gif = data[:6] in (b"GIF87a", b"GIF89a")
    is_mp4 = data[4:8] == b"ftyp"
    if not (is_gif or is_mp4 or _is_webm(data)):
        raise MediaError("Only GIF, MP4, WEBM and TGS are supported")


def _stack_frames(folder: str, names: list[str]) -> bytes:
    with Image.open(os.path.join(folder, names[0])) as first:
        width, height = first.size
    sheet = Image.new("RGBA", (width, height * len(names)), (0, 0, 0, 0))
    for index, name in enumerate(names):
        with Image.open(os.path.join(folder, name)) as frame:
            sheet.paste(frame.convert("RGBA"), (0, height * index))
    out = io.BytesIO()
    sheet.save(out, format="PNG")
    return out.getvalue()


def _frame_names(folder: str) -> list[str]:
    names = sorted(n for n in os.listdir(folder) if n.endswith(".png"))
    if not names:
        raise MediaError("No frames found")
    return names


def decode_animation(data: bytes) -> tuple[bytes, int, int]:
    """Returns (sprite sheet png, frame count, fps)"""
    if is_tgs(data):
        with tempfile.TemporaryDirectory() as tmp:
            render_tgs(data, tmp, DECODE_SIDE)
            names = _frame_names(tmp)
            return _stack_frames(tmp, names), len(names), LOTTIE_FPS
    _check_container(data)

    with tempfile.TemporaryDirectory() as tmp:
        source = os.path.join(tmp, "input")
        with open(source, "wb") as f:
            f.write(data)

        # The native vp9 decoder drops transparency, libvpx keeps it
        is_vp9 = _is_webm(data) and b"V_VP9" in data[:4096]
        decoder = ["-c:v", "libvpx-vp9"] if is_vp9 else []
        scale = (
            f"scale='min({DECODE_SIDE},iw)':'min({DECODE_SIDE},ih)'"
            ":force_original_aspect_ratio=decrease"
        )
        run_ffmpeg(
            "-protocol_whitelist", "file", *decoder,
            "-t", str(MAX_VIDEO_SECONDS), "-i", source,
            "-vf", f"fps={DECODE_FPS},{scale}",
            os.path.join(tmp, "f%04d.png"),
        )

        names = _frame_names(tmp)
        return _stack_frames(tmp, names), len(names), DECODE_FPS
