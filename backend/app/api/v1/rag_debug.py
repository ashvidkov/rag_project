from __future__ import annotations

import logging
from typing import Any

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field

from app.rag.ingest import index_all_chunks
from app.rag.retriever import retrieve_top_k


router = APIRouter()
logger = logging.getLogger(__name__)


class RagDebugQuery(BaseModel):
    question: str
    top_k: int = Field(default=5, ge=1, le=50)


class RagDebugChunk(BaseModel):
    score: float
    source_type: str
    source_path: str
    title: str | None
    text: str


class RagDebugResponse(BaseModel):
    chunks: list[RagDebugChunk]


@router.post("/rag/debug_query", response_model=RagDebugResponse)
async def rag_debug_query(req: RagDebugQuery) -> RagDebugResponse:
    results: list[dict[str, Any]] = await retrieve_top_k(req.question, req.top_k)
    chunks = [
        RagDebugChunk(
            score=r["score"],
            source_type=r["chunk"].source_type,
            source_path=r["chunk"].source_path,
            title=r["chunk"].title,
            text=r["chunk"].text,
        )
        for r in results
    ]
    return RagDebugResponse(chunks=chunks)


class RagReindexResponse(BaseModel):
    indexed: int


@router.post("/rag/reindex", response_model=RagReindexResponse)
async def rag_reindex() -> RagReindexResponse:
    logger.info("POST /rag/reindex: started")
    try:
        count = await index_all_chunks()
    except Exception as exc:
        logger.exception(
            "POST /rag/reindex: failed (%s: %s)",
            type(exc).__name__,
            exc,
        )
        raise HTTPException(
            status_code=500,
            detail=(
                f"RAG reindex failed: {type(exc).__name__}: {exc!s}"
            ),
        ) from exc
    logger.info("POST /rag/reindex: completed, indexed=%s chunks", count)
    return RagReindexResponse(indexed=count)
