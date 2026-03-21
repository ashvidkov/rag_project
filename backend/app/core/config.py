from functools import lru_cache

from dotenv import load_dotenv
from pydantic_settings import BaseSettings, SettingsConfigDict


load_dotenv()


class Settings(BaseSettings):
    app_name: str = "RAG Project Demo API"
    api_prefix: str = "/rag_project/api"

    # General
    app_env: str = "dev"
    redis_url: str = "redis://127.0.0.1:6379/0"
    log_level: str = "info"
    # Базовый URL FastAPI для HTTP-вызовов из отдельного процесса (Telegram-бот), без второго embedded Qdrant
    internal_api_base_url: str = "http://127.0.0.1:8005"

    # LLM / Embeddings
    llm_provider: str = "openai_compatible"
    llm_api_base: str = "https://api.openai.com/v1"
    llm_api_key: str = ""
    # chat completions (модель из админки / LLM_CHAT_MODEL)
    llm_chat_model: str = "gpt-4o-mini"
    embeddings_model: str = "text-embedding-3-small"
    telegram_bot_token: str = ""

    # Qdrant (если задан qdrant_path — используется embedded-хранилище на диске, без отдельного сервера)
    qdrant_url: str = "http://127.0.0.1:6333"
    qdrant_path: str = ""
    qdrant_api_key: str | None = None
    qdrant_collection_docs: str = "rag_docs"
    qdrant_collection_products: str = "rag_products"

    # Postgres
    database_url: str = ""
    database_schema: str = "public"

    # Парсинг URL в админке (httpx verify); на хостах без полного CA можно выставить false
    knowledge_url_fetch_verify_ssl: bool = True
    # Минимальная защита админских API (HTTP Basic); пустые значения — эндпоинты вернут 503
    admin_username: str = ""
    admin_password: str = ""
    # Быстрая проверка доступности URL при создании источника (GET, таймаут ~20 с)
    knowledge_url_probe_on_create: bool = True

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )


@lru_cache
def get_settings() -> Settings:
    return Settings()
