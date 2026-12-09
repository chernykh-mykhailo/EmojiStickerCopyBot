"""Typed keys for objects shared by all request handlers"""

import asyncio

from aiogram import Bot
from aiohttp import web

from database.repositories.sticker_repo import StickerRepository
from services.pack_service import PackService
from services.stats_service import StatsService
from web.assets import AssetStore
from web.background.runner import BackgroundJobs
from web.cutouts import CutoutStore
from web.encoding import StickerEncoder
from web.file_proxy import FileProxy

BOT = web.AppKey("bot", Bot)
TOKEN = web.AppKey("token", str)
PACKS = web.AppKey("packs", PackService)
REPO = web.AppKey("repo", StickerRepository)
ASSETS = web.AppKey("assets", AssetStore)
JOBS = web.AppKey("jobs", BackgroundJobs)
STATS = web.AppKey("stats", StatsService)
CUTOUTS = web.AppKey("cutouts", CutoutStore)
FILES = web.AppKey("files", FileProxy)
ENCODER = web.AppKey("encoder", StickerEncoder)
# Limits how many encodings run at once
HEAVY = web.AppKey("heavy", asyncio.Semaphore)
