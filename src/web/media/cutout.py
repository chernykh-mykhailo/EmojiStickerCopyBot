"""Neural background removal for a sprite sheet (the bot's rembg pipeline)"""

import io

import numpy as np
from PIL import Image, ImageChops
from scipy import ndimage

from utils.image import ImageProcessor
from web.media.errors import MediaError

MAX_CUTOUT_FRAMES = 40
FAINT_ALPHA = 24  # fainter than this is noise, not picture
SPECK_SHARE = 0.0008  # islands smaller than this share of the frame are specks
CUTOUT_MODELS = ("isnet", "u2net", "silueta", "anime")


def _on_white(frame: Image.Image) -> Image.Image:
    """The models ignore transparency and see its black RGB as a dark object (black bars)"""
    flat = Image.new("RGBA", frame.size, (255, 255, 255, 255))
    flat.alpha_composite(frame)
    return flat


def _despeckle(mask: Image.Image) -> Image.Image:
    """Removes faint pixels and tiny islands: an outline effect would turn each into a visible ring"""
    alpha = np.array(mask)
    alpha[alpha < FAINT_ALPHA] = 0
    islands, count = ndimage.label(alpha > 0)
    if count > 1:
        sizes = ndimage.sum(np.ones_like(alpha), islands, range(1, count + 1))
        small = [i + 1 for i, size in enumerate(sizes) if size < alpha.size * SPECK_SHARE]
        alpha[np.isin(islands, small)] = 0
    return Image.fromarray(alpha)


def cutout_sheet(
    data: bytes, frames: int, model: str = "isnet", on_frame=lambda done: None
) -> bytes:
    """Cuts the background out of every frame of a PNG sprite sheet"""
    if model not in CUTOUT_MODELS:
        raise MediaError("Unknown model")
    if not 1 <= frames <= MAX_CUTOUT_FRAMES:
        raise MediaError(f"Too many frames, at most {MAX_CUTOUT_FRAMES}")
    try:
        sheet = Image.open(io.BytesIO(data)).convert("RGBA")
    except OSError as e:
        raise MediaError("Cannot read the picture") from e

    width, height = sheet.width, sheet.height // frames
    if not width or not height:
        raise MediaError("Cannot read the picture")
    result = Image.new("RGBA", sheet.size, (0, 0, 0, 0))
    for index in range(frames):
        frame = sheet.crop((0, height * index, width, height * (index + 1)))
        cut = ImageProcessor.remove_background(_on_white(frame), model=model)
        if cut.size != (width, height):
            cut = cut.resize((width, height), Image.LANCZOS)
        # only the model's decision is used: the colors stay the picture's own (no white fringe),
        # and what was transparent before stays transparent
        mask = _despeckle(ImageChops.multiply(cut.getchannel("A"), frame.getchannel("A")))
        cut = frame.copy()
        cut.putalpha(mask)
        result.paste(cut, (0, height * index))
        on_frame(index + 1)
    out = io.BytesIO()
    result.save(out, format="PNG")
    return out.getvalue()
