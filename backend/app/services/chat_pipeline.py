"""
Общий пайплайн RAG-чата: веб / Telegram вызывают одну и ту же функцию.
"""

from __future__ import annotations

from typing import Any

from pydantic import BaseModel, Field

from app.rag.retriever import retrieve_top_k
from app.services.dialog_manager import append_message, get_recent_history, trim_history
from app.services.llm import generate_answer_with_rag
from app.services.rag_dialog_config import DEFAULT_RAG_TOP_K


class UsedSource(BaseModel):
    score: float
    source_type: str
    source_path: str
    title: str | None


class ChatResponse(BaseModel):
    reply: str
    used_sources: list[UsedSource]


async def run_chat_turn(session_id: str, message: str, top_k: int = DEFAULT_RAG_TOP_K) -> ChatResponse:
    """
    Одна итерация диалога: история в Redis, RAG, ответ LLM.
    """
    rag_results: list[dict[str, Any]] = []

    await append_message(session_id, "user", message)
    await trim_history(session_id, max_len=50)

    history = await get_recent_history(session_id, limit=10)

    rag_results = await retrieve_top_k(message, top_k=top_k)
    chunks = [r["chunk"] for r in rag_results]

    reply = await generate_answer_with_rag(
        question=message,
        history=history[:-1],
        context_chunks=chunks,
    )

    await append_message(session_id, "assistant", reply)
    await trim_history(session_id, max_len=50)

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
