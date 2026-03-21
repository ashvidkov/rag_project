from __future__ import annotations

import asyncio
from typing import Any

from app.core.config import get_settings
from app.rag.ingest import chunk_from_payload, embed_texts
from app.rag.types import KnowledgeChunk
from app.services.qdrant_client import get_qdrant_client


async def retrieve_top_k(question: str, top_k: int = 5) -> list[dict[str, Any]]:
    """
    Эмбеддинг вопроса + векторный поиск в Qdrant (cosine).
    """
    settings = get_settings()
    name = settings.qdrant_collection_docs
    client = get_qdrant_client()

    vectors = await embed_texts([question])
    query_vector = vectors[0]

    def _sync_search() -> Any:
        return client.query_points(
            collection_name=name,
            query=query_vector,
            limit=top_k,
            with_payload=True,
        )

    resp = await asyncio.to_thread(_sync_search)

    out: list[dict[str, Any]] = []
    for pt in resp.points:
        payload = pt.payload or {}
        if not payload:
            continue
        chunk = chunk_from_payload(dict(payload))
        score = float(pt.score) if pt.score is not None else 0.0
        out.append({"score": score, "chunk": chunk})
    return out
