"""
Эффективный Telegram Bot Token: как в админке (runtime JSON) с fallback на .env.
Не логировать возвращаемое значение.
"""

from __future__ import annotations

from typing import Literal

from app.core.config import get_settings
from app.core.runtime_settings import load_runtime_settings


def get_effective_telegram_bot_token() -> str:
    s = get_settings()
    rt = load_runtime_settings()
    if "telegram_bot_token" in rt:
        return str(rt["telegram_bot_token"]).strip()
    return (s.telegram_bot_token or "").strip()


def get_effective_telegram_token_and_source() -> tuple[str, Literal["runtime", "env"]]:
    s = get_settings()
    rt = load_runtime_settings()
    if "telegram_bot_token" in rt:
        return str(rt["telegram_bot_token"]), "runtime"
    return (s.telegram_bot_token or ""), "env"
