from __future__ import annotations

import asyncio
import csv
import logging
import uuid
from pathlib import Path
from typing import Any

import httpx
from qdrant_client.http import models as qmodels

from app.core.config import get_settings
from app.core.runtime_settings import load_runtime_settings
from app.rag.types import KnowledgeChunk
from app.services.qdrant_client import get_qdrant_client

BASE_DIR = Path(__file__).resolve().parent.parent
RAW_DIR = BASE_DIR / "knowledge_base" / "raw"

logger = logging.getLogger(__name__)

# OpenAI text-embedding-3-small default dimension
EMBEDDING_DIM = 1536
# Лимит токенов на одно поле input в /v1/embeddings — ~8192; без tiktoken режем по символам (запас для кириллицы)
_MAX_EMBEDDING_INPUT_CHARS = 12000


def _clip_for_embedding(text: str) -> str:
    """Пустые строки и слишком длинные чанки дают 400 от OpenAI embeddings."""
    t = (text or "").strip()
    if not t:
        return " "
    if len(t) > _MAX_EMBEDDING_INPUT_CHARS:
        return t[:_MAX_EMBEDDING_INPUT_CHARS]
    return t

MD_SUFFIXES = (".md", ".markdown")


def _rel_path(path: Path) -> str:
    try:
        return str(path.relative_to(BASE_DIR))
    except ValueError:
        return str(path)


def load_csv_file_chunks(path: Path) -> list[KnowledgeChunk]:
    """Читает один CSV каталога: каждая строка — чанк product."""
    chunks: list[KnowledgeChunk] = []
    rel = _rel_path(path)
    stem = path.stem
    with path.open(encoding="utf-8", newline="") as f:
        reader = csv.DictReader(f)
        for row in reader:
            sku = (row.get("артикул") or "").strip()
            title = (row.get("название") or "").strip()
            parts: list[str] = []
            for key, val in row.items():
                if val is None:
                    continue
                v = str(val).strip()
                if v:
                    parts.append(f"{key}: {v}")
            text = "\n".join(parts)
            if not text:
                continue
            if sku:
                cid = f"product:{stem}:{sku}"
            else:
                cid = f"product:{stem}:row-{len(chunks)}"
            chunks.append(
                KnowledgeChunk(
                    id=cid,
                    source_type="product",
                    source_path=rel,
                    title=title or None,
                    text=text,
                )
            )
    return chunks


def _markdown_source_type(path: Path) -> str:
    """Эвристика по имени файла (без жёстких имён файлов)."""
    n = path.name.lower()
    if "faq" in n:
        return "faq"
    if "install" in n or "guide" in n:
        return "instruction"
    return "instruction"


def load_plain_text_chunks(path: Path) -> list[KnowledgeChunk]:
    """Текстовые файлы (в т.ч. спарсенные URL): нарезка по абзацам как у Markdown."""
    return load_markdown_chunks(path, "instruction")


def load_markdown_chunks(path: Path, source_type: str) -> list[KnowledgeChunk]:
    """Нарезка Markdown по абзацам (двойной перенос строки)."""
    rel = _rel_path(path)
    raw = path.read_text(encoding="utf-8")
    pieces = [p.strip() for p in raw.split("\n\n")]
    chunks: list[KnowledgeChunk] = []
    for i, piece in enumerate(pieces):
        if len(piece) < 50:
            continue
        title: str | None = None
        first_line = piece.split("\n", 1)[0].strip()
        if first_line.startswith("#"):
            title = first_line.lstrip("#").strip() or None
        cid = f"{source_type}:{path.stem}:{i}"
        chunks.append(
            KnowledgeChunk(
                id=cid,
                source_type=source_type,
                source_path=rel,
                title=title,
                text=piece,
            )
        )
    return chunks


def load_all_chunks() -> list[KnowledgeChunk]:
    """
    Сканирует knowledge_base/raw: все .csv как product, .md/.markdown по эвристике типа.
    Один битый файл не валит всю загрузку — warning в лог и переход к следующему.
    """
    if not RAW_DIR.is_dir():
        logger.warning("Knowledge raw directory missing or not a directory: %s", RAW_DIR)
        return []

    out: list[KnowledgeChunk] = []
    summary_parts: list[str] = []

    for entry in sorted(RAW_DIR.iterdir(), key=lambda p: p.name.lower()):
        if not entry.is_file():
            continue
        if entry.name.startswith("."):
            continue
        suffix = entry.suffix.lower()
        try:
            if suffix == ".csv":
                batch = load_csv_file_chunks(entry)
                out.extend(batch)
                summary_parts.append(f"{entry.name}→{len(batch)} product chunks")
            elif suffix in MD_SUFFIXES:
                st = _markdown_source_type(entry)
                batch = load_markdown_chunks(entry, st)
                out.extend(batch)
                summary_parts.append(f"{entry.name}→{len(batch)} {st} chunks")
            elif suffix == ".txt":
                batch = load_plain_text_chunks(entry)
                out.extend(batch)
                summary_parts.append(f"{entry.name}→{len(batch)} instruction chunks")
            else:
                logger.warning(
                    "Skipping unsupported file (only .csv, .md, .markdown, .txt): %s",
                    entry.name,
                )
        except FileNotFoundError as exc:
            logger.warning("File disappeared during ingest %s: %s", entry.name, exc)
        except OSError as exc:
            logger.warning("Cannot read %s: %s", entry.name, exc)
        except Exception as exc:
            logger.warning(
                "Пропуск файла при ingest %s: %s",
                entry.name,
                exc,
            )

    if not out:
        logger.warning(
            "No chunks produced from %s. Check files and formats.",
            RAW_DIR,
        )
    else:
        logger.info(
            "Prepared %s total chunks from raw/: %s",
            len(out),
            "; ".join(summary_parts),
        )
    return out


async def embed_texts(texts: list[str]) -> list[list[float]]:
    """
    Вызывает OpenAI-совместимый POST /v1/embeddings.
    """
    if not texts:
        return []
    settings = get_settings()
    rt = load_runtime_settings()
    if "llm_api_key" in rt:
        v = (rt.get("llm_api_key") or "").strip()
        api_key = v or settings.llm_api_key
    else:
        api_key = settings.llm_api_key
    if not api_key:
        raise RuntimeError("LLM_API_KEY is not configured (required for embeddings)")

    base = settings.llm_api_base.rstrip("/")
    url = f"{base}/embeddings"
    headers = {
        "Authorization": f"Bearer {api_key}",
        "Content-Type": "application/json",
    }
    model = settings.embeddings_model
    clipped = [_clip_for_embedding(t) for t in texts]

    async with httpx.AsyncClient(timeout=60.0) as client:
        try:
            resp = await client.post(
                url,
                headers=headers,
                json={
                    "model": model,
                    "input": clipped,
                },
            )
            resp.raise_for_status()
        except httpx.HTTPStatusError as exc:
            err_body = (exc.response.text or "")[:4000]
            raise RuntimeError(
                f"Embeddings API HTTP {exc.response.status_code} for model {model!r}: {err_body}"
            ) from exc
        data = resp.json()

    items = data.get("data") or []
    # сортировка по index на случай неупорядоченного ответа
    items_sorted = sorted(items, key=lambda x: x.get("index", 0))
    vectors: list[list[float]] = []
    for item in items_sorted:
        emb = item.get("embedding")
        if not isinstance(emb, list):
            raise RuntimeError(f"Unexpected embedding item: {item!r}")
        vectors.append([float(x) for x in emb])
    if len(vectors) != len(texts):
        raise RuntimeError(
            f"Embeddings count mismatch: got {len(vectors)}, expected {len(texts)}"
        )
    return vectors


def _chunk_to_payload(chunk: KnowledgeChunk) -> dict[str, Any]:
    return {
        "id": chunk.id,
        "source_type": chunk.source_type,
        "source_path": chunk.source_path,
        "title": chunk.title,
        "text": chunk.text,
    }


def _payload_to_chunk(payload: dict[str, Any]) -> KnowledgeChunk:
    return KnowledgeChunk(
        id=str(payload["id"]),
        source_type=str(payload["source_type"]),
        source_path=str(payload["source_path"]),
        title=payload.get("title"),
        text=str(payload["text"]),
    )


def _point_id(chunk_id: str) -> str:
    """Стабильный UUID из строки id чанка."""
    return str(uuid.uuid5(uuid.NAMESPACE_URL, chunk_id))


async def recreate_collections() -> None:
    """Пересоздаёт коллекцию документов в Qdrant."""
    settings = get_settings()
    name = settings.qdrant_collection_docs
    client = get_qdrant_client()

    def _sync_recreate() -> None:
        try:
            client.delete_collection(collection_name=name)
        except Exception:
            pass
        client.recreate_collection(
            collection_name=name,
            vectors_config=qmodels.VectorParams(
                size=EMBEDDING_DIM,
                distance=qmodels.Distance.COSINE,
            ),
        )

    await asyncio.to_thread(_sync_recreate)


async def index_all_chunks() -> int:
    """
    Загружает чанки, считает эмбеддинги батчами и upsert в Qdrant.
    """
    await recreate_collections()
    chunks = load_all_chunks()
    settings = get_settings()
    name = settings.qdrant_collection_docs

    if not chunks:
        logger.warning(
            "RAG index: collection %r recreated; no chunks to embed (empty raw or all skipped).",
            name,
        )
        return 0

    client = get_qdrant_client()

    batch_size = 32
    total = 0

    async def _upsert_points(points: list[qmodels.PointStruct]) -> None:
        if not points:
            return

        def _sync_upsert() -> None:
            client.upsert(collection_name=name, points=points)

        await asyncio.to_thread(_sync_upsert)

    for start in range(0, len(chunks), batch_size):
        batch = chunks[start : start + batch_size]
        texts = [c.text for c in batch]
        try:
            vectors = await embed_texts(texts)
        except Exception as batch_exc:
            logger.warning(
                "RAG index: батч эмбеддингов не удался (%s), повтор по одному чанку",
                type(batch_exc).__name__,
            )
            for chunk in batch:
                try:
                    one_vec = await embed_texts([chunk.text])
                    pt = qmodels.PointStruct(
                        id=_point_id(chunk.id),
                        vector=one_vec[0],
                        payload=_chunk_to_payload(chunk),
                    )
                    await _upsert_points([pt])
                    total += 1
                except Exception as one_exc:
                    logger.warning(
                        "RAG index: пропуск чанка id=%s file=%s: %s",
                        chunk.id,
                        chunk.source_path,
                        type(one_exc).__name__,
                    )
            continue

        points: list[qmodels.PointStruct] = []
        for chunk, vec in zip(batch, vectors, strict=True):
            points.append(
                qmodels.PointStruct(
                    id=_point_id(chunk.id),
                    vector=vec,
                    payload=_chunk_to_payload(chunk),
                )
            )
        await _upsert_points(points)
        total += len(points)

    logger.info(
        "RAG index: upserted %s vectors into collection %r",
        total,
        name,
    )
    return total


def chunk_from_payload(payload: dict[str, Any]) -> KnowledgeChunk:
    """Публичная обёртка для retriever."""
    return _payload_to_chunk(payload)
