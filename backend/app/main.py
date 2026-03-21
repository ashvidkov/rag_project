import logging

from fastapi import Depends, FastAPI

from app.api.deps import require_admin
from app.api.v1.chat import router as chat_router
from app.api.v1.chat_main import router as chat_main_router
from app.api.v1.health_llm import router as llm_health_router
from app.api.v1.knowledge import router as knowledge_router
from app.api.v1.rag_debug import router as rag_debug_router
from app.api.v1.app_settings import router as app_settings_router
from app.api.v1.audio_transcribe import router as audio_transcribe_router
from app.api.v1.debug_telegram import router as debug_telegram_router
from app.core.config import get_settings


settings = get_settings()


def _configure_logging() -> None:
    """Минимальная настройка: уровень из Settings, вывод — в stderr (journalctl у systemd)."""
    level_name = (settings.log_level or "info").upper()
    level = getattr(logging, level_name, logging.INFO)
    root = logging.getLogger()
    root.setLevel(level)
    if not root.handlers:
        handler = logging.StreamHandler()
        handler.setFormatter(
            logging.Formatter(
                "%(asctime)s %(levelname)s [%(name)s] %(message)s",
                datefmt="%Y-%m-%dT%H:%M:%S",
            ),
        )
        root.addHandler(handler)


_configure_logging()

app = FastAPI(title=settings.app_name)
app.include_router(chat_router, prefix=settings.api_prefix, tags=["system"])
app.include_router(chat_main_router, prefix=settings.api_prefix, tags=["chat"])
app.include_router(llm_health_router, prefix=settings.api_prefix, tags=["llm"])
app.include_router(
    rag_debug_router,
    prefix=settings.api_prefix,
    tags=["rag"],
    dependencies=[Depends(require_admin)],
)
app.include_router(
    knowledge_router,
    prefix=settings.api_prefix,
    tags=["knowledge"],
    dependencies=[Depends(require_admin)],
)
app.include_router(
    app_settings_router,
    prefix=settings.api_prefix,
    tags=["settings"],
    dependencies=[Depends(require_admin)],
)
app.include_router(audio_transcribe_router, prefix=settings.api_prefix, tags=["audio"])
app.include_router(
    debug_telegram_router,
    prefix=f"{settings.api_prefix}/debug",
    tags=["debug"],
    dependencies=[Depends(require_admin)],
)

logger = logging.getLogger(__name__)


@app.on_event("startup")
async def validate_runtime_settings() -> None:
    if not settings.database_url:
        logger.warning("DATABASE_URL is empty; DB-dependent endpoints may fail.")
    if not settings.redis_url:
        logger.warning("REDIS_URL is empty; cache services may fail.")
