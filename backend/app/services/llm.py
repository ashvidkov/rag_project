from __future__ import annotations

from typing import Any, Sequence

import httpx

from app.core.config import get_settings
from app.core.runtime_settings import load_runtime_settings
from app.rag.types import KnowledgeChunk
from app.services.dialog_manager import ChatMessage


def _effective_llm_api_key() -> str:
    s = get_settings()
    rt = load_runtime_settings()
    if "llm_api_key" in rt:
        v = (rt.get("llm_api_key") or "").strip()
        return v or s.llm_api_key
    return s.llm_api_key


def _effective_chat_model(override: str | None) -> str:
    if override:
        return override
    s = get_settings()
    rt = load_runtime_settings()
    if "llm_chat_model" in rt:
        v = (rt.get("llm_chat_model") or "").strip()
        return v or s.llm_chat_model
    return s.llm_chat_model


async def generate_chat_completion(
    prompt: str,
    model: str | None = None,
    temperature: float = 0.2,
) -> str:
    """
    Делает простой запрос к совместимому с OpenAI chat-completions API
    и возвращает текст первого ответа.
    """
    settings = get_settings()
    base_url = settings.llm_api_base.rstrip("/")
    api_key = _effective_llm_api_key()

    if not api_key:
        raise RuntimeError("LLM_API_KEY is not configured")

    model_name = _effective_chat_model(model)

    url = f"{base_url}/chat/completions"
    headers = {
        "Authorization": f"Bearer {api_key}",
        "Content-Type": "application/json",
    }
    payload: dict[str, Any] = {
        "model": model_name,
        "temperature": temperature,
        "messages": [
            {"role": "system", "content": "You are a helpful assistant."},
            {"role": "user", "content": prompt},
        ],
    }

    async with httpx.AsyncClient(timeout=20.0) as client:
        resp = await client.post(url, headers=headers, json=payload)
        resp.raise_for_status()
        data = resp.json()

    try:
        return data["choices"][0]["message"]["content"]
    except Exception as exc:  # noqa: BLE001
        raise RuntimeError(f"Unexpected LLM response format: {data}") from exc


async def generate_answer_with_rag(
    question: str,
    history: Sequence[ChatMessage],
    context_chunks: Sequence[KnowledgeChunk],
    model: str | None = None,
    temperature: float = 0.2,
) -> str:
    """
    Формирует промпт для LLM с учётом истории (последние сообщения)
    и контекста RAG (топ-чанки), и возвращает ответ.
    """
    settings = get_settings()
    base_url = settings.llm_api_base.rstrip("/")
    api_key = _effective_llm_api_key()
    if not api_key:
        raise RuntimeError("LLM_API_KEY is not configured")

    model_name = _effective_chat_model(model)

    system_prompt = (
        "Ты фасадный ИИ-консультант. "
        "Отвечай кратко и по делу, опираясь на предоставленный контекст. "
        "Если чего-то нет в контексте, отвечай из общих знаний, но помечай это как общее правило. "
    )

    context_texts: list[str] = []
    for chunk in context_chunks:
        prefix = f"[{chunk.source_type}] {chunk.source_path}"
        if chunk.title:
            prefix += f" — {chunk.title}"
        context_texts.append(prefix + "\n" + chunk.text)

    context_block = "\n\n---\n\n".join(context_texts)

    messages: list[dict[str, str]] = [{"role": "system", "content": system_prompt}]
    if context_block:
        messages.append(
            {
                "role": "system",
                "content": f"Контекст из базы знаний:\n\n{context_block}",
            }
        )

    for msg in history:
        messages.append({"role": msg["role"], "content": msg["content"]})

    messages.append({"role": "user", "content": question})

    url = f"{base_url}/chat/completions"
    headers = {
        "Authorization": f"Bearer {api_key}",
        "Content-Type": "application/json",
    }
    payload: dict[str, Any] = {
        "model": model_name,
        "temperature": temperature,
        "messages": messages,
    }

    async with httpx.AsyncClient(timeout=30.0) as client:
        resp = await client.post(url, headers=headers, json=payload)
        resp.raise_for_status()
        data = resp.json()

    try:
        return data["choices"][0]["message"]["content"]
    except Exception as exc:  # noqa: BLE001
        raise RuntimeError(f"Unexpected LLM response format: {data}") from exc
