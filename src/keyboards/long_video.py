"""A video longer than a sticker may be: say it was cut, offer to speed it up"""

import secrets
from collections import OrderedDict
from dataclasses import dataclass

from aiogram import types

from utils.clip import MAX_PIECE_SECONDS

STICKER_LIMIT = 3
MAX_OFFERS = 500


def media_seconds(message: types.Message) -> int:
    media = message.video_note or message.video or message.animation
    return (getattr(media, "duration", 0) or 0) if media else 0


@dataclass(frozen=True)
class LongVideo:
    file_id: str
    seconds: int
    is_round: bool
    target_format: str
    bg_model: str = "isnet-general-use"

    @property
    def can_speed_up(self) -> bool:
        return self.seconds <= MAX_PIECE_SECONDS


def long_video(seconds: int, file_id: str, is_round: bool, target_format: str,
               bg_model: str = "isnet-general-use") -> LongVideo | None:
    if seconds <= STICKER_LIMIT:
        return None
    return LongVideo(file_id, seconds, is_round, target_format, bg_model)


@dataclass(frozen=True)
class SpeedOffer:
    user_id: int
    pack_name: str
    sticker_uid: str
    video: LongVideo


# Button data is limited to 64 bytes, so the details wait here. They are lost on
# a restart; the button then says to send the video again.
_offers: OrderedDict[str, SpeedOffer] = OrderedDict()


def remember_offer(offer: SpeedOffer) -> str:
    token = secrets.token_urlsafe(8)
    restore_offer(token, offer)
    return token


def restore_offer(token: str, offer: SpeedOffer):
    _offers[token] = offer
    while len(_offers) > MAX_OFFERS:
        _offers.popitem(last=False)


def take_offer(token: str, user_id: int) -> SpeedOffer | None:
    offer = _offers.get(token)
    if not offer or offer.user_id != user_id:
        return None
    return _offers.pop(token)
