import os
import tempfile

from web.media.errors import MediaError
from web.media.ffmpeg import run_ffmpeg
from web.media.images import write_frames

GIF_COMPACT_WIDTH = 960

_OUTPUT_ARGS = {
    "png": ["-frames:v", "1"],
    "mp4": [
        "-c:v", "libx264", "-preset", "veryfast", "-crf", "18",
        "-pix_fmt", "yuv420p", "-movflags", "+faststart",
    ],
    "webm": [
        "-c:v", "libvpx-vp9", "-row-mt", "1", "-pix_fmt", "yuva420p",
        "-b:v", "0", "-crf", "28", "-deadline", "realtime", "-cpu-used", "5",
    ],
}
BANNER_FORMATS = ("mp4", "gif", "webm", "png")


def _gif_args(width: int, quality: str) -> list[str]:
    target_width = width if quality == "original" else min(width, GIF_COMPACT_WIDTH)
    dither = "sierra2_4a" if quality == "original" else "bayer"
    return [
        "-filter_complex",
        f"scale={target_width}:-2:flags=lanczos,split[a][b];"
        f"[a]palettegen[p];[b][p]paletteuse=dither={dither}",
        "-loop", "0",
    ]


def encode_banner(
    frames: list[bytes], fps: int, size: tuple[int, int], fmt: str,
    quality: str = "compact",
) -> bytes:
    if fmt not in BANNER_FORMATS:
        raise MediaError("Unknown format")
    if quality not in ("original", "compact"):
        raise MediaError("Unknown GIF quality")
    width, height = (side - side % 2 for side in size)  # yuv420p needs even sides

    with tempfile.TemporaryDirectory() as tmp:
        pattern = write_frames(frames, tmp, (width, height))
        out = os.path.join(tmp, f"banner.{fmt}")
        output_args = _gif_args(width, quality) if fmt == "gif" else _OUTPUT_ARGS[fmt]
        run_ffmpeg("-framerate", str(fps), "-i", pattern, *output_args, out)
        with open(out, "rb") as f:
            return f.read()
