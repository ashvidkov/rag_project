from __future__ import annotations

from typing import Any

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field

from app.core.config import get_settings
from app.core.runtime_settings import load_runtime_settings, save_runtime_settings

router = APIRouter()

ALLOWED_LLM_CHAT_MODELS = frozenset(
    {
        "gpt-4.1-mini",
        "gpt-4o-mini",
        "gpt-4o",
        "gpt-5.1-mini",
    }
)


class AppSettingsOut(BaseModel):
    llm_provider: str
    llm_chat_model: str
    llm_api_key: str
    telegram_bot_token: str


class AppSettingsUpdate(BaseModel):
    llm_provider: str = Field(..., min_length=1)
    llm_chat_model: str = Field(..., min_length=1)
    llm_api_key: str = ""
    telegram_bot_token: str = ""


def _rt_str(rt: dict[str, Any], key: str, env_fallback: str) -> str:
    """Если ключ есть в runtime (в т.ч. пустая строка) — берём его, иначе значение из .env/дефолта."""
    if key in rt:
        return str(rt[key])
    return env_fallback


def _merged_public_settings() -> AppSettingsOut:
    s = get_settings()
    rt = load_runtime_settings()
    return AppSettingsOut(
        llm_provider=_rt_str(rt, "llm_provider", s.llm_provider),
        llm_chat_model=_rt_str(rt, "llm_chat_model", s.llm_chat_model),
        llm_api_key=_rt_str(rt, "llm_api_key", s.llm_api_key),
        telegram_bot_token=_rt_str(rt, "telegram_bot_token", s.telegram_bot_token),
    )


@router.get("/settings", response_model=AppSettingsOut)
async def get_app_settings() -> AppSettingsOut:
    return _merged_public_settings()


@router.post("/settings", response_model=AppSettingsOut)
async def save_app_settings(body: AppSettingsUpdate) -> AppSettingsOut:
    if body.llm_chat_model not in ALLOWED_LLM_CHAT_MODELS:
        raise HTTPException(
            status_code=400,
            detail=f"Недопустимая модель. Допустимо: {', '.join(sorted(ALLOWED_LLM_CHAT_MODELS))}",
        )
    if body.llm_provider != "openai_compatible":
        raise HTTPException(
            status_code=400,
            detail="Сейчас поддерживается только провайдер openai_compatible",
        )

    rt = load_runtime_settings()
    rt["llm_provider"] = body.llm_provider
    rt["llm_chat_model"] = body.llm_chat_model
    rt["llm_api_key"] = body.llm_api_key
    rt["telegram_bot_token"] = body.telegram_bot_token
    save_runtime_settings(rt)
    return _merged_public_settings()
