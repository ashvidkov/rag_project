from __future__ import annotations

from functools import lru_cache

import asyncpg

from app.core.config import get_settings


@lru_cache
def get_db_config() -> dict[str, str]:
    settings = get_settings()
    return {
        "dsn": settings.database_url,
    }


async def test_connection() -> bool:
    cfg = get_db_config()
    conn: asyncpg.Connection | None = None
    try:
        conn = await asyncpg.connect(dsn=cfg["dsn"])
        await conn.fetchval("SELECT 1;")
        return True
    finally:
        if conn is not None:
            await conn.close()
