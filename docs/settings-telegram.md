# Сохранение Telegram Bot Token (админка)

## Поток данных

1. **Фронтенд** (`Настройки` → «Сохранить настройки»):  
   `POST /rag_project/api/settings`  
   Тело JSON: `llm_provider`, `llm_chat_model`, `llm_api_key`, `telegram_bot_token`.

2. **Backend** (`app/api/v1/app_settings.py`):  
   Валидация провайдера и модели → поле `telegram_bot_token` записывается в **runtime JSON** через `save_runtime_settings()`.

3. **Файл на диске** (не в git):  
   `backend/app/data/runtime_settings.json`  
   Ключ: `"telegram_bot_token"`.

4. **Fallback**, если ключа нет в JSON (первый запуск / не сохраняли из UI):  
   переменная окружения **`TELEGRAM_BOT_TOKEN`** (см. `backend/.env.example` и Pydantic `Settings` в `app/core/config.py`).

## Источник истины (эффективное значение)

Используется **тот же merge**, что в `GET /settings`:

- если в `runtime_settings.json` **есть** ключ `telegram_bot_token` (в т.ч. пустая строка) — берётся **он**;
- иначе — **`settings.telegram_bot_token`** из `.env` / окружения.

Телеграм-бот (когда появится) должен читать значение тем же способом: `load_runtime_settings()` + fallback на `get_settings().telegram_bot_token`.

## Проверка без полного токена

`GET /rag_project/api/debug/telegram-token`

Ответ: `masked_token`, `length`, `source` (`runtime` | `env`).

Эндпоинт для отладки: в проде ограничьте доступ (nginx / VPN / удаление).
