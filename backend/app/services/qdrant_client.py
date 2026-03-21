"""
Единый Qdrant-клиент на процесс.

В embedded-режиме (`QDRANT_PATH`) локальное хранилище блокируется flock'ом: второй клиент
с тем же путём в том же процессе (гонка при первом обращении) или второй процесс
(uvicorn --workers>1, отдельный скрипт) получит RuntimeError.

Поэтому:
- здесь потокобезопасная ленивая инициализация (Lock), без гонки при concurrent get_qdrant_client();
- при нескольких процессах с одним путём по-прежнему нужен Qdrant server или один воркер.

Приоритет режима (без изменения контрактов коллекций):
- если задан непустой `QDRANT_PATH` — embedded;
- иначе — подключение к `QDRANT_URL` (серверный режим).
"""

from __future__ import annotations

import threading
from typing import Optional

from qdrant_client import QdrantClient

from app.core.config import get_settings

_lock = threading.Lock()
_client: Optional[QdrantClient] = None


def _build_client() -> QdrantClient:
    settings = get_settings()
    path = (settings.qdrant_path or "").strip()
    if path:
        return QdrantClient(path=path)
    return QdrantClient(
        url=settings.qdrant_url,
        api_key=settings.qdrant_api_key or None,
        timeout=10.0,
    )


def get_qdrant_client() -> QdrantClient:
    """
    Возвращает один и тот же QdrantClient на процесс.
    Потокобезопасно при параллельных запросах (RAG + reindex).
    """
    global _client
    if _client is not None:
        return _client
    with _lock:
        if _client is not None:
            return _client
        _client = _build_client()
        return _client
