from __future__ import annotations

import logging

import httpx
from fastapi import APIRouter, File, Form, HTTPException, UploadFile
from pydantic import BaseModel

from app.core.config import get_settings
from app.services.llm import _effective_llm_api_key

router = APIRouter()
logger = logging.getLogger(__name__)

# Не логируем содержимое аудио и ключи
WHISPER_MODEL = "whisper-1"


class TranscribeChunkResponse(BaseModel):
    text: str
    is_final: bool


@router.post("/audio/transcribe-chunk", response_model=TranscribeChunkResponse)
async def transcribe_chunk(
    file: UploadFile = File(...),
    is_final: bool = Form(False),
) -> TranscribeChunkResponse:
    api_key = _effective_llm_api_key()
    if not api_key:
        raise HTTPException(status_code=400, detail="LLM API key is not configured")

    content = await file.read()
    if not content:
        raise HTTPException(status_code=400, detail="Empty audio payload")

    settings = get_settings()
    base = settings.llm_api_base.rstrip("/")
    url = f"{base}/audio/transcriptions"

    filename = file.filename or "audio.webm"
    content_type = file.content_type or "application/octet-stream"

    try:
        async with httpx.AsyncClient(timeout=120.0) as client:
            resp = await client.post(
                url,
                headers={"Authorization": f"Bearer {api_key}"},
                files={
                    "file": (filename, content, content_type),
                },
                data={
                    "model": WHISPER_MODEL,
                    "language": "ru",
                },
            )
            resp.raise_for_status()
            data = resp.json()
    except httpx.HTTPStatusError as exc:
        logger.warning("Whisper API HTTP error: %s", exc.response.status_code)
        raise HTTPException(
            status_code=502,
            detail="Speech recognition service error",
        ) from exc
    except httpx.RequestError as exc:
        logger.warning("Whisper API request failed: %s", type(exc).__name__)
        raise HTTPException(
            status_code=502,
            detail="Speech recognition unavailable",
        ) from exc

    text = (data.get("text") or "").strip()
    return TranscribeChunkResponse(text=text, is_final=is_final)
