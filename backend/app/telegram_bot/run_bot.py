"""
Запуск long polling для Telegram.

Диалог идёт через HTTP POST к тому же FastAPI (`/rag_project/api/chat`), что и веб-чат,
чтобы отдельный процесс бота не открывал локальный Qdrant (flock на QDRANT_PATH).

Из каталога backend:
  python -m app.telegram_bot.run_bot
"""

from __future__ import annotations

import logging
import sys
from pathlib import Path

import httpx
from dotenv import load_dotenv
from telegram import Update
from telegram.ext import Application, CommandHandler, ContextTypes, MessageHandler, filters

from app.core.config import get_settings
from app.services.rag_dialog_config import DEFAULT_RAG_TOP_K
from app.services.telegram_config import get_effective_telegram_bot_token

logger = logging.getLogger(__name__)

# .env рядом с каталогом app/ (backend/.env)
_BACKEND_ROOT = Path(__file__).resolve().parent.parent.parent
load_dotenv(_BACKEND_ROOT / ".env")


def _telegram_session_id(chat_id: int) -> str:
    """Совпадает с префиксом в Redis: rag_chat:session:tg:<id>:history"""
    return f"tg:{chat_id}"


def _chunk_reply(text: str, max_len: int = 4096) -> list[str]:
    """Telegram лимит ~4096 символов на сообщение."""
    if not text:
        return [""]
    return [text[i : i + max_len] for i in range(0, len(text), max_len)]


def _chat_http_url() -> str:
    s = get_settings()
    base = s.internal_api_base_url.rstrip("/")
    prefix = s.api_prefix.rstrip("/")
    return f"{base}{prefix}/chat"


async def start_cmd(update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
    if not update.message:
        return
    await update.message.reply_text(
        "Привет! Я AI-консультант по строительным материалам.\n"
        "Напишите вопрос текстом — ответ будет с учётом базы знаний (как в веб-чате).\n"
        "Контекст диалога хранится в этой переписке.",
    )


async def on_text_message(update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
    if not update.message or update.effective_chat is None:
        return
    raw = update.message.text
    if raw is None:
        return
    text = raw.strip()
    if not text:
        return

    chat_id = update.effective_chat.id
    session_id = _telegram_session_id(chat_id)
    url = _chat_http_url()
    logger.info("Telegram message, chat_id=%s, session_id=%s, chat_url=%s", chat_id, session_id, url)

    try:
        async with httpx.AsyncClient(timeout=120.0) as client:
            r = await client.post(
                url,
                json={
                    "session_id": session_id,
                    "message": text,
                    "top_k": DEFAULT_RAG_TOP_K,
                },
            )
            r.raise_for_status()
            data = r.json()
        reply = str(data.get("reply", "") or "")
        for part in _chunk_reply(reply):
            await update.message.reply_text(part)
    except httpx.HTTPStatusError as exc:
        logger.exception("Chat API HTTP error for Telegram")
        await update.message.reply_text(
            f"Сервис чата вернул ошибку ({exc.response.status_code}). "
            "Проверьте, что backend запущен и доступен по INTERNAL_API_BASE_URL.",
        )
    except Exception:
        logger.exception("Chat API request failed for Telegram")
        await update.message.reply_text(
            "Не удалось обработать запрос. Проверьте backend, Redis и LLM, затем попробуйте снова.",
        )


def run_telegram_bot() -> None:
    logging.basicConfig(
        level=logging.INFO,
        format="%(asctime)s %(levelname)s [%(name)s] %(message)s",
        datefmt="%Y-%m-%dT%H:%M:%S",
    )
    # Иначе httpx логирует полный URL с токеном в запросах к api.telegram.org
    logging.getLogger("httpx").setLevel(logging.WARNING)
    logging.getLogger("httpcore").setLevel(logging.WARNING)

    token = get_effective_telegram_bot_token()
    if not token:
        logger.error(
            "Telegram bot token is not configured. "
            "Set it in the admin UI (Settings) or TELEGRAM_BOT_TOKEN in backend/.env, then restart.",
        )
        sys.exit(1)

    application = (
        Application.builder()
        .token(token)
        .build()
    )
    application.add_handler(CommandHandler("start", start_cmd))
    application.add_handler(MessageHandler(filters.TEXT & ~filters.COMMAND, on_text_message))

    logger.info("Telegram bot starting (long polling), chat backend=%s", _chat_http_url())
    application.run_polling(allowed_updates=Update.ALL_TYPES)


def main() -> None:
    run_telegram_bot()


if __name__ == "__main__":
    main()
