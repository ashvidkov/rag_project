# Развёртывание

В репозитории **нет** готовых `Dockerfile` / `docker-compose` — запуск предполагается через **uvicorn** и обратный прокси (например, nginx) к backend, а фронтенд — как статическая сборка или через `vite preview` / отдельный хостинг.

Типичный production-паттерн:

1. Backend: `uvicorn app.main:app --host 127.0.0.1 --port 8005` (или другой порт).
2. Nginx: проксирование префикса `/rag_project/api` на backend.
3. Frontend: `npm run build`, раздача каталога `frontend/dist`.

Systemd unit-файлы при необходимости добавляются на стороне сервера и **не обязаны** лежать в этом репозитории.
