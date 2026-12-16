"""Short-lived in-memory storage for uploaded stickers awaiting publishing"""

import asyncio
import secrets
import time
from dataclasses import dataclass, field

TTL_SECONDS = 3600
MAX_PER_USER = 200


@dataclass(frozen=True)
class Asset:
    user_id: int
    encoding: asyncio.Task  # resolves into the file's bytes
    format: str  # "static" | "video" | "animated" (TGS)
    created: float = field(default_factory=time.time)


class AssetStore:
    def __init__(self):
        self._assets: dict[str, Asset] = {}

    def add(self, user_id: int, encoding: asyncio.Task, fmt: str) -> str:
        self._evict(user_id)
        asset_id = secrets.token_urlsafe(12)
        self._assets[asset_id] = Asset(user_id, encoding, fmt)
        return asset_id

    def get(self, user_id: int, asset_id: str) -> Asset | None:
        asset = self._assets.get(asset_id)
        return asset if asset and asset.user_id == user_id else None

    def _evict(self, user_id: int):
        now = time.time()
        expired = [k for k, a in self._assets.items() if now - a.created > TTL_SECONDS]
        for key in expired:
            del self._assets[key]
        # dicts keep insertion order, so the oldest ones come first
        mine = [k for k, a in self._assets.items() if a.user_id == user_id]
        for key in mine[: max(0, len(mine) - MAX_PER_USER + 1)]:
            del self._assets[key]
