"""Draws the frames of a Lottie animation into PNG files.

Runs as a separate process: the renderer is native code, and a broken file must
not take the bot down with it. So this script imports nothing from the project.

usage: lottie_worker.py animation.json folder side fps max_frames
"""

import os
import sys

from PIL import Image
from rlottie_python import LottieAnimation


def main(source: str, folder: str, side: int, fps: int, max_frames: int):
    with open(source, encoding="utf-8") as f:
        animation = LottieAnimation.from_data(f.read())

    total = animation.lottie_animation_get_totalframe()
    rate = animation.lottie_animation_get_framerate() or 60
    # spread over the whole loop, so a long one plays a bit faster instead of being cut
    count = max(1, min(max_frames, round(total / rate * fps)))
    for index in range(count):
        buffer = animation.lottie_animation_render(
            frame_num=index * total // count, width=side, height=side
        )
        # the renderer gives colours already multiplied by alpha ("BGRa")
        frame = Image.frombuffer("RGBA", (side, side), buffer, "raw", "BGRa", 0, 1)
        frame.save(os.path.join(folder, f"f{index:04d}.png"))


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2], *map(int, sys.argv[3:6]))
