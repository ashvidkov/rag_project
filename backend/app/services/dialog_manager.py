from __future__ import annotations

import json
from typing import Literal, TypedDict

from app.services.redis_client import get_redis_client

MessageRole = Literal["user", "assistant"]


class ChatMessage(TypedDict):
    role: MessageRole
    content: str


REDIS_SESSION_PREFIX = "rag_chat:session"


def _history_key(session_id: str) -> str:
    return f"{REDIS_SESSION_PREFIX}:{session_id}:history"


async def append_message(session_id: str, role: MessageRole, content: str) -> None:
    """
    Добавляет сообщение в конец списка истории в Redis.
    Хранится как JSON-строка.
    """
    client = get_redis_client()
    key = _history_key(session_id)
    msg: ChatMessage = {"role": role, "content": content}
    await client.rpush(key, json.dumps(msg, ensure_ascii=False))


async def get_recent_history(session_id: str, limit: int = 10) -> list[ChatMessage]:
    """
    Возвращает последние N сообщений истории (user + assistant).
    """
    client = get_redis_client()
    key = _history_key(session_id)
    raw_items = await client.lrange(key, -limit, -1)
    out: list[ChatMessage] = []
    for raw in raw_items:
        try:
            msg = json.loads(raw)
            if isinstance(msg, dict) and "role" in msg and "content" in msg:
                out.append(msg)  # type: ignore[arg-type]
        except Exception:
            continue
    return out


async def trim_history(session_id: str, max_len: int = 50) -> None:
    client = get_redis_client()
    key = _history_key(session_id)
    await client.ltrim(key, -max_len, -1)
