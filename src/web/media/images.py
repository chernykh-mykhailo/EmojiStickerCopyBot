import io
import os

from PIL import Image

from web.media.errors import MediaError

MAX_PIXELS = 4096 * 4096


def load_image(data: bytes) -> Image.Image:
    try:
        img = Image.open(io.BytesIO(data))
        if img.format not in ("PNG", "JPEG", "WEBP"):
            raise MediaError("Unsupported image format")
        if img.width * img.height > MAX_PIXELS:
            raise MediaError("Image is too large")
        img.load()
    except MediaError:
        raise
    except Exception as e:
        raise MediaError("Broken image") from e
    return img


def write_frames(frames: list[bytes], folder: str, size: tuple[int, int]) -> str:
    """Re-saves client frames as numbered PNGs and returns the ffmpeg pattern"""
    for index, data in enumerate(frames):
        img = load_image(data).convert("RGBA")
        if img.size != size:
            img = img.resize(size, Image.LANCZOS)
        img.save(os.path.join(folder, f"f{index:04d}.png"), compress_level=1)
    return os.path.join(folder, "f%04d.png")
