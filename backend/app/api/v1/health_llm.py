from __future__ import annotations

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

from app.services.llm import generate_chat_completion


router = APIRouter()


class LlmTestRequest(BaseModel):
    prompt: str


class LlmTestResponse(BaseModel):
    ok: bool
    answer: str


@router.post("/llm/test", response_model=LlmTestResponse)
async def llm_test(req: LlmTestRequest) -> LlmTestResponse:
    try:
        answer = await generate_chat_completion(req.prompt)
    except Exception as exc:  # noqa: BLE001
        # Не показывай наружу ключ или чувствительные данные
        raise HTTPException(status_code=500, detail=f"LLM error: {exc}") from exc

    return LlmTestResponse(ok=True, answer=answer)
