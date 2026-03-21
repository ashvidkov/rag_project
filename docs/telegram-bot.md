# Telegram-бот (RAG)

## Поведение

- Сообщения обрабатываются через **HTTP** `POST {INTERNAL_API_BASE_URL}{API_PREFIX}/chat` — тот же endpoint, что и веб-чат (единый `run_chat_turn` внутри API). Так отдельный процесс бота **не открывает** локальный embedded Qdrant второй раз (иначе flock на `QDRANT_PATH` конфликтует с uvicorn).
- Сессия в Redis на стороне API: `session_id = tg:<telegram_chat_id>`.
- Токен бота: **`get_effective_telegram_bot_token()`** — админка (`runtime_settings.json`) или `TELEGRAM_BOT_TOKEN` в `backend/.env`.
- Переменная **`INTERNAL_API_BASE_URL`** (по умолчанию `http://127.0.0.1:8005`) — базовый URL FastAPI; при смене порта/хоста задайте в `backend/.env` и перезапустите бота.

## Запуск (отдельный процесс)

### Вручную

Из каталога **`backend/`**:

```bash
source .venv/bin/activate   # при необходимости
python -m app.telegram_bot.run_bot
```

или:

```bash
python -m app.telegram_bot
```

Если токен не задан — процесс завершится с сообщением в логе (без вывода токена).

### Systemd (сервер)

Юнит-файл: [`deploy/rag-project-telegram-bot.service`](../deploy/rag-project-telegram-bot.service).

```bash
sudo cp deploy/rag-project-telegram-bot.service /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable --now rag-project-telegram-bot.service
sudo systemctl status rag-project-telegram-bot.service
```

Логи: `journalctl -u rag-project-telegram-bot.service -f`

После **смены токена** в админке перезапустите бота: `sudo systemctl restart rag-project-telegram-bot` (токен читается при старте процесса).

## Зависимости

- **Redis** (как у API) — история диалога.
- Доступ к **LLM** и **Qdrant** — как у основного backend.

## Команды в Telegram

- `/start` — приветствие и краткая инструкция.
- Любой текст — запрос в RAG-чат.

## Связь с systemd

API обычно крутится отдельным unit-файлом; бот можно оформить отдельным unit (`ExecStart=.../python -m app.telegram_bot.run_bot`, `WorkingDirectory=.../backend`), пример в репозитории не фиксируется — по желанию.
