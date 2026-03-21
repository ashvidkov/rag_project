from fastapi import APIRouter

from app.services.db import test_connection


router = APIRouter()


@router.get("/health")
def health_check() -> dict[str, str]:
    return {"status": "ok"}


@router.get("/health/db")
async def health_db() -> dict[str, bool]:
    ok = await test_connection()
    return {"postgres_ok": ok}
