from __future__ import annotations

from typing import Any

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field

from app.rag.retriever import retrieve_top_k
from app.services.dialog_manager import append_message, get_recent_history, trim_history
from app.services.llm import generate_answer_with_rag


router = APIRouter()


class ChatRequest(BaseModel):
    session_id: str = Field(..., min_length=1)
    message: str = Field(..., min_length=1)
    top_k: int = Field(default=5, ge=1, le=10)


class UsedSource(BaseModel):
    score: float
    source_type: str
    source_path: str
    title: str | None


class ChatResponse(BaseModel):
    reply: str
    used_sources: list[UsedSource]


@router.post("/chat", response_model=ChatResponse)
async def chat_handler(req: ChatRequest) -> ChatResponse:
    session_id = req.session_id
    user_message = req.message
    rag_results: list[dict[str, Any]] = []

    try:
        await append_message(session_id, "user", user_message)
        await trim_history(session_id, max_len=50)

        history = await get_recent_history(session_id, limit=10)

        rag_results = await retrieve_top_k(user_message, top_k=req.top_k)
        chunks = [r["chunk"] for r in rag_results]

        reply = await generate_answer_with_rag(
            question=user_message,
            history=history[:-1],
            context_chunks=chunks,
        )

        await append_message(session_id, "assistant", reply)
        await trim_history(session_id, max_len=50)

    except Exception as exc:  # noqa: BLE001
        raise HTTPException(status_code=500, detail=f"Chat error: {exc}") from exc

    used_sources = [
        UsedSource(
            score=float(r["score"]),
            source_type=r["chunk"].source_type,
            source_path=r["chunk"].source_path,
            title=r["chunk"].title,
        )
        for r in rag_results
    ]

    return ChatResponse(reply=reply, used_sources=used_sources)
