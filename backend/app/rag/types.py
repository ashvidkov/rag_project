from __future__ import annotations

from pydantic import BaseModel


class KnowledgeChunk(BaseModel):
    id: str
    source_type: str  # "product" | "faq" | "instruction"
    source_path: str  # относительный путь файла
    title: str | None = None
    text: str
