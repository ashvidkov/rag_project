# Ошибки переиндексации (500) и эмбеддингов

## `HTTPStatusError: 400 Bad Request` на `https://api.openai.com/v1/embeddings`

Переиндексация вызывает `POST /v1/embeddings` с моделью из **`EMBEDDINGS_MODEL`** (по умолчанию `text-embedding-3-small`) и ключом из **`LLM_API_KEY`** / админки (`runtime_settings.json`).

### Что проверить

1. **Ключ API**  
   Действующий ключ OpenAI с доступом к эмбеддингам и положительным балансом/лимитом. Ключ из админки перекрывает `.env`.

2. **`LLM_API_BASE`**  
   Для официального OpenAI: `https://api.openai.com/v1`. Другие провайдеры могут требовать **другое имя модели** эмбеддингов — смотрите их документацию.

3. **`EMBEDDINGS_MODEL`**  
   Для `api.openai.com` обычно: `text-embedding-3-small` или `text-embedding-3-large`. Опечатка в имени модели даёт **400**.

4. **Длина текста**  
   Слишком длинные чанки обрезаются в коде (см. `_MAX_EMBEDDING_INPUT_CHARS` в `ingest.py`). Если 400 сохраняется — смотрите **текст ошибки в ответе API** (теперь он пробрасывается в `detail`).

5. **Тело ответа OpenAI**  
   В сообщении об ошибке переиндексации теперь кратко видно JSON/текст ответа провайдера — по нему проще понять причину (модель, квота, формат).

### Быстрая проверка ключа (с сервера)

```bash
cd backend && source .venv/bin/activate
python -c "
import asyncio, httpx, os
from dotenv import load_dotenv
load_dotenv()
key = os.getenv('LLM_API_KEY','')
async def t():
    r = await httpx.AsyncClient(timeout=30).post(
        'https://api.openai.com/v1/embeddings',
        headers={'Authorization': f'Bearer {key}', 'Content-Type': 'application/json'},
        json={'model': 'text-embedding-3-small', 'input': 'test'},
    )
    print(r.status_code, r.text[:500])
asyncio.run(t())
"
```

`200` — ключ и модель подходят; `401` — неверный ключ; `400` — смотрите тело ответа.
