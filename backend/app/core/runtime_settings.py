"""
Персистентные настройки админки (поверх .env), JSON в app/data/runtime_settings.json.
Не логировать содержимое.
"""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any

_DATA_DIR = Path(__file__).resolve().parent.parent / "data"
_RUNTIME_PATH = _DATA_DIR / "runtime_settings.json"


def load_runtime_settings() -> dict[str, Any]:
    if not _RUNTIME_PATH.is_file():
        return {}
    try:
        raw = _RUNTIME_PATH.read_text(encoding="utf-8")
        data = json.loads(raw)
        return data if isinstance(data, dict) else {}
    except (json.JSONDecodeError, OSError, TypeError):
        return {}


def save_runtime_settings(data: dict[str, Any]) -> None:
    _DATA_DIR.mkdir(parents=True, exist_ok=True)
    _RUNTIME_PATH.write_text(
        json.dumps(data, ensure_ascii=False, indent=2),
        encoding="utf-8",
    )
