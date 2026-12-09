import logging
import subprocess

from web.media.errors import MediaError

logger = logging.getLogger(__name__)

TIMEOUT_SECONDS = 180


def run_ffmpeg(*args: str):
    result = subprocess.run(
        ["ffmpeg", "-hide_banner", "-loglevel", "error", "-y", *args],
        capture_output=True,
        timeout=TIMEOUT_SECONDS,
    )
    if result.returncode != 0:
        # The log goes to the server only: users don't need ffmpeg internals
        logger.warning(f"ffmpeg failed: {result.stderr.decode(errors='replace')[-1000:]}")
        raise MediaError("Cannot process this file")
