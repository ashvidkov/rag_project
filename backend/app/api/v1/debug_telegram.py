"""
Отладочный эндпоинт: маскированный Telegram Bot Token (без полного значения в ответе и логах).
Источник значения тот же, что для GET /settings (merge runtime + .env).
"""

from __future__ import annotations

from typing import Literal

from fastapi import APIRouter
from pydantic import BaseModel, Field

from app.services.telegram_config import get_effective_telegram_token_and_source

router = APIRouter()


def _mask_secret(value: str, head_len: int = 4, tail_len: int = 4) -> str:
    """Согласовано по смыслу с maskSecret на фронте (админка)."""
    if not value:
        return ""
    if len(value) <= head_len + tail_len:
        if len(value) <= 1:
            return "·" * min(8, max(1, len(value)))
        return f"{value[:1]}{'·' * max(8, len(value) - 2)}{value[-1:]}"
    return f"{value[:head_len]}{'·' * 8}{value[-tail_len:]}"


class TelegramTokenDebugOut(BaseModel):
    masked_token: str = Field(description="Маска: начало + ········ + конец")
    length: int = Field(description="Длина строки токена (0 если не задан)")
    source: Literal["runtime", "env"] = Field(
        description="runtime — из app/data/runtime_settings.json; env — из TELEGRAM_BOT_TOKEN / .env"
    )


@router.get("/telegram-token", response_model=TelegramTokenDebugOut)
async def get_telegram_token_debug() -> TelegramTokenDebugOut:
    """Возвращает только маску и метаданные; полный токен не отдаётся и не логируется."""
    raw, source = get_effective_telegram_token_and_source()
    return TelegramTokenDebugOut(
        masked_token=_mask_secret(raw.strip()),
        length=len(raw.strip()),
        source=source,
    )
