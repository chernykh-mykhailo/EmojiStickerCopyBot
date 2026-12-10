import logging
from utils.clip import cut_clip
from utils.heavy import run_heavy
from utils.image import ImageProcessor
from utils.video import VideoProcessor
from utils.video_note import round_sticker
from aiogram import Bot
from aiogram.types import BufferedInputFile, InputSticker

logger = logging.getLogger(__name__)


class StickerService:
    @staticmethod
    async def download_and_process(
        bot: Bot,
        file_id: str,
        target_format: str,
        source_sticker: any = None,
        source_type: str = None,
        is_source_emoji: bool = None,
        bg_model: str = "isnet-general-use",
        round_video: bool = False,
        squeeze_seconds: float | None = None,
    ) -> tuple[bytes | str, str]:
        """Download file and convert/resize it based on target pack type.

        squeeze_seconds: speed that much of a long video up to fit into a sticker.
        """
        # Determine format if source sticker is known
        source_type = None
        is_source_emoji = None
        if source_sticker:
            source_type = (
                "animated"
                if source_sticker.is_animated
                else ("video" if source_sticker.is_video else "static")
            )
            is_source_emoji = getattr(source_sticker, "type", "") == "custom_emoji"

        if target_format == "copy_only":
            fmt = source_type or ("animated" if "anim" in target_format else ("video" if "video" in target_format else "static"))
            return file_id, fmt

        # Fast path: if it's a sticker and matches target format perfectly
        if "nobg" not in target_format:
            if source_type and is_source_emoji is not None:
                is_target_emoji = "emoji" in target_format
                type_matches = (
                    (source_type == "static" and target_format in ["regular", "copy", "custom_emoji"])
                    or (source_type == "animated" and ("anim" in target_format or target_format == "animated"))
                    or (source_type == "video" and ("video" in target_format or target_format == "video"))
                )

                # For emojis, only fast-path if it's already an emoji (100x100) or regular-to-regular copy
                if type_matches and is_target_emoji == is_source_emoji:
                    if source_type == "animated":
                        if source_sticker.file_size and source_sticker.file_size <= 64000:
                            return file_id, source_type
                    else:
                        return file_id, source_type

        file = await bot.get_file(file_id)
        down_file = await bot.download_file(file.file_path)
        file_data = down_file.read()

        # ffmpeg and rembg block for seconds: keep the bot answering meanwhile
        return await run_heavy(
            StickerService._convert,
            file_data,
            file.file_path,
            target_format,
            bg_model,
            round_video,
            squeeze_seconds,
        )

    @staticmethod
    def _convert(
        file_data: bytes,
        file_path: str,
        target_format: str,
        bg_model: str,
        round_video: bool = False,
        squeeze_seconds: float | None = None,
    ) -> tuple[bytes, str]:
        if squeeze_seconds:
            file_data, file_path = cut_clip(file_data, 0, squeeze_seconds), "clip.mp4"

        # A video note stays a round video whatever the pack format is;
        # "without background" cuts the person out below, like for any video
        if round_video and "nobg" not in target_format:
            sticker_type = "custom_emoji" if "emoji" in target_format else "regular"
            return round_sticker(file_data, sticker_type), "video"

        # Detect source type based on file path extension
        is_source_video = file_path.endswith(
            (".webm", ".mp4", ".gif", ".mov", ".mkv")
        )
        is_source_anim = file_path.endswith(".tgs")

        # 0. Handle Target: NOBG (Video or Static)
        if "nobg" in target_format:
            if is_source_video or "video" in target_format:
                size = 100 if "emoji" in target_format else 512
                return (
                    VideoProcessor.process_video_nobg(file_data, size=size, model=bg_model),
                    "video",
                )
            elif is_source_anim:
                return file_data, "animated"
            else:
                if "emoji" in target_format:
                    return ImageProcessor.prepare_emoji_nobg(file_data, model=bg_model), "static"
                return ImageProcessor.prepare_regular_nobg(file_data, model=bg_model), "static"

        # 1. Handle Target: VIDEO
        if "video" in target_format:
            size = 100 if "emoji" in target_format else 512
            if is_source_video:
                return VideoProcessor.process_to_webm(file_data, size=size), "video"
            elif is_source_anim:
                # Can't easily convert TGS to video here
                return file_data, "animated"
            else:
                return (
                    VideoProcessor.process_to_webm(file_data, size=size, duration=2.9),
                    "video",
                )

        # 2. Handle Target: ANIMATED (TGS)
        if "anim" in target_format:
            if is_source_anim:
                # Check size for emojis
                if len(file_data) > 64000:
                    file_data = StickerService.shrink_tgs(file_data)
                return file_data, "animated"
            else:
                # Can't convert static/video to TGS
                return file_data, "video" if is_source_video else "static"

        # 3. Handle Target: STATIC (Regular or Emoji)
        is_target_emoji = "emoji" in target_format
        if is_source_video or is_source_anim:
            # Try to extract frame
            try:
                frame_data = VideoProcessor.extract_frame(file_data)
                if is_target_emoji:
                    return ImageProcessor.prepare_emoji(frame_data), "static"
                return ImageProcessor.prepare_regular(frame_data), "static"
            except Exception:
                # Fallback to raw if extraction fails (TGS)
                return file_data, "animated" if is_source_anim else "video"

        if target_format in ["regular", "copy"]:
            return ImageProcessor.prepare_regular(file_data), "static"
        elif "emoji" in target_format:
            return ImageProcessor.prepare_emoji(file_data), "static"

        return file_data, "static"

    @staticmethod
    def create_input_sticker(
        sticker_file: bytes | str, emoji: str, format: str
    ) -> InputSticker:
        """Create aiogram InputSticker object"""
        if isinstance(sticker_file, str):
            return InputSticker(sticker=sticker_file, emoji_list=[emoji], format=format)

        ext = (
            "png" if format == "static" else ("tgs" if format == "animated" else "webm")
        )
        return InputSticker(
            sticker=BufferedInputFile(sticker_file, filename=f"sticker.{ext}"),
            emoji_list=[emoji],
            format=format,
        )

    @staticmethod
    def shrink_tgs(tgs_data: bytes) -> bytes:
        """Decompress TGS (gzipped Lottie JSON), round floats to reduce size, minify, and re-compress"""
        import gzip
        import json
        try:
            decompressed = gzip.decompress(tgs_data)
            lottie = json.loads(decompressed.decode('utf-8'))

            def round_floats(obj):
                if isinstance(obj, float):
                    return round(obj, 2)
                elif isinstance(obj, dict):
                    return {k: round_floats(v) for k, v in obj.items()}
                elif isinstance(obj, list):
                    return [round_floats(x) for x in obj]
                return obj

            shrunk_lottie = round_floats(lottie)
            serialized = json.dumps(shrunk_lottie, separators=(',', ':')).encode('utf-8')
            shrunk_data = gzip.compress(serialized)
            logger.info(f"Shrunk TGS from {len(tgs_data)} to {len(shrunk_data)} bytes")
            return shrunk_data
        except Exception as e:
            logger.error(f"Error shrinking TGS: {e}")
            return tgs_data
