from __future__ import annotations

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field

from app.services.chat_pipeline import ChatResponse, run_chat_turn
from app.services.rag_dialog_config import DEFAULT_RAG_TOP_K


router = APIRouter()


class ChatRequest(BaseModel):
    session_id: str = Field(..., min_length=1)
    message: str = Field(..., min_length=1)
    top_k: int = Field(default=DEFAULT_RAG_TOP_K, ge=1, le=10)


@router.post("/chat", response_model=ChatResponse)
async def chat_handler(req: ChatRequest) -> ChatResponse:
    try:
        return await run_chat_turn(
            session_id=req.session_id,
            message=req.message,
            top_k=req.top_k,
        )
    except Exception as exc:  # noqa: BLE001
        raise HTTPException(status_code=500, detail=f"Chat error: {exc}") from exc
