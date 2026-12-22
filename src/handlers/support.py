"""MyshCode Support integration."""
from myshcode_support import SQLiteLedger
from myshcode_support.telegram import create_telegram_router

from aiogram import Router, types
from aiogram.filters import Command
from utils.guest import guest_safe_answer

PROJECT = "emojistickercopybot"

router = Router()


@router.guest_message(Command("support", "donate"))
async def guest_support(message: types.Message):
    from myshcode_support import support_url

    keyboard = types.InlineKeyboardMarkup(inline_keyboard=[[
        types.InlineKeyboardButton(text="💛 Підтримати / Support", url=support_url(PROJECT))
    ]])
    await guest_safe_answer(message, "💛 Підтримка / Support", reply_markup=keyboard)


def build_router():
    ledger = SQLiteLedger("data/support.sqlite3")
    support = create_telegram_router(PROJECT, ledger, payment_support=True)
    async def close_ledger():
        ledger.close()
    support.shutdown.register(close_ledger)
    router.include_router(support)
    return router
