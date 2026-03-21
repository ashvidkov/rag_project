from __future__ import annotations

import json
import logging
import re
import threading
import uuid
from datetime import datetime, timezone
from html.parser import HTMLParser
from pathlib import Path
from typing import Any, Literal
from urllib.parse import urlparse

import httpx
from fastapi import APIRouter, BackgroundTasks, File, HTTPException, UploadFile
from pydantic import BaseModel, Field

from app.core.config import get_settings

router = APIRouter()
logger = logging.getLogger(__name__)

# Служебные файлы парсинга URL — не показываем как отдельные FILE-источники
_URL_PARSED_FILE_RE = re.compile(
    r"^url_[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.txt$",
    re.IGNORECASE,
)

# Корень пакета app/ — как в app/rag/ingest.py
_APP_DIR = Path(__file__).resolve().parent.parent.parent
_BACKEND_ROOT = _APP_DIR.parent
RAW_DIR = (_APP_DIR / "knowledge_base" / "raw").resolve()
URL_STORE_PATH = (_APP_DIR / "knowledge_base" / "url_sources.json").resolve()

_url_store_lock = threading.Lock()

SourceKind = Literal["CSV", "Markdown", "PDF", "Other", "URL"]
EntryKind = Literal["file", "url"]
ParseStatus = Literal["not_parsed", "in_progress", "parsed", "error"]


def _validate_flat_filename(name: str) -> str:
    if not name or not name.strip():
        raise HTTPException(status_code=400, detail="Имя файла не задано")
    name = name.strip()
    if "/" in name or "\\" in name or name.startswith("..") or ".." in name:
        raise HTTPException(status_code=400, detail="Недопустимое имя файла")
    base = Path(name).name
    if base != name:
        raise HTTPException(status_code=400, detail="Недопустимое имя файла")
    return base


def _resolved_file_path(filename: str) -> Path:
    safe = _validate_flat_filename(filename)
    path = (RAW_DIR / safe).resolve()
    try:
        path.relative_to(RAW_DIR)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail="Путь выходит за пределы каталога") from exc
    return path


def _classify_source_type(suffix: str) -> SourceKind:
    s = suffix.lower()
    if s == ".csv":
        return "CSV"
    if s in (".md", ".markdown"):
        return "Markdown"
    if s == ".pdf":
        return "PDF"
    return "Other"


class KnowledgeSourceOut(BaseModel):
    id: str
    kind: EntryKind
    name: str
    source_type: SourceKind
    relative_path: str = ""
    url: str | None = None
    size_bytes: int
    modified_at: str = Field(description="ISO8601 время изменения / обновления записи")
    parse_status: ParseStatus | None = None
    parse_error: str | None = None


class DeleteSourceBody(BaseModel):
    source_id: str | None = Field(None, description="file:<name> или url:<uuid>")
    filename: str | None = Field(
        None,
        description="legacy: только имя файла в raw",
    )


class UrlCreateBody(BaseModel):
    url: str = Field(..., min_length=1)


def _load_url_store_locked() -> dict[str, Any]:
    if not URL_STORE_PATH.is_file():
        return {"sources": []}
    try:
        return json.loads(URL_STORE_PATH.read_text(encoding="utf-8"))
    except (json.JSONDecodeError, OSError) as exc:
        logger.warning("url_sources.json read failed: %s", exc)
        return {"sources": []}


def _save_url_store_locked(data: dict[str, Any]) -> None:
    URL_STORE_PATH.parent.mkdir(parents=True, exist_ok=True)
    URL_STORE_PATH.write_text(
        json.dumps(data, ensure_ascii=False, indent=2),
        encoding="utf-8",
    )


def _url_display_name(u: str) -> str:
    try:
        p = urlparse(u)
        host = p.netloc or u[:80]
        if len(u) > 80:
            return u[:77] + "..."
        return u
    except Exception:
        return u[:80]


def _validate_http_url(url: str) -> str:
    url = url.strip()
    parsed = urlparse(url)
    if parsed.scheme not in ("http", "https"):
        raise HTTPException(
            status_code=400,
            detail="URL должен начинаться с http:// или https://",
        )
    if not parsed.netloc:
        raise HTTPException(status_code=400, detail="Некорректный URL")
    # Явно отсекаем не-HTTP(S)
    if parsed.username or parsed.password:
        raise HTTPException(
            status_code=400,
            detail="URL с логином/паролем в строке не поддерживается",
        )
    return url


# Минимум осмысленного текста после очистки HTML (ниже — не сохраняем файл)
MIN_URL_PARSED_TEXT_LEN = 280
# Максимум размера ответа при парсинге (защита от OOM)
MAX_URL_RESPONSE_BYTES = 15 * 1024 * 1024


def _remove_parsed_url_file(url_id: str) -> None:
    """Удаляет спарсенный txt, чтобы ingest не подхватывал битый источник."""
    p = RAW_DIR / f"url_{url_id}.txt"
    if p.is_file():
        try:
            p.unlink()
        except OSError as exc:
            logger.warning("Не удалось удалить %s: %s", p, exc)


def _format_parse_error(exc: BaseException) -> str:
    """Краткое сообщение без стектрейсов (для parse_error в JSON)."""
    if isinstance(exc, httpx.HTTPStatusError):
        return f"HTTP {exc.response.status_code}"
    if isinstance(exc, httpx.TimeoutException):
        return "Таймаут при загрузке страницы"
    if isinstance(exc, httpx.RequestError):
        return f"Ошибка сети: {type(exc).__name__}"
    if isinstance(exc, ValueError):
        msg = str(exc).strip()
        return (msg[:500] + ("…" if len(msg) > 500 else "")) if msg else "Некорректные данные"
    msg = str(exc).strip()
    if not msg:
        return type(exc).__name__
    return msg[:500] + ("…" if len(msg) > 500 else "")


def _reject_binary_or_huge_response(resp: httpx.Response) -> None:
    if len(resp.content) > MAX_URL_RESPONSE_BYTES:
        raise ValueError(f"Ответ слишком большой (>{MAX_URL_RESPONSE_BYTES // (1024 * 1024)} МБ)")
    head = resp.content[:8]
    if head.startswith(b"%PDF"):
        raise ValueError("Ответ похож на PDF; загрузите файл через форму загрузки.")
    if head.startswith(b"\x89PNG") or head.startswith(b"\xff\xd8\xff"):
        raise ValueError("Ответ похож на изображение; ожидается HTML или текст.")


def _reject_unsupported_content_type_header(content_type: str) -> None:
    ct = (content_type or "").lower().split(";")[0].strip()
    if not ct:
        return
    bad_prefixes = ("image/", "video/", "audio/", "application/pdf", "application/zip", "font/")
    for p in bad_prefixes:
        if ct.startswith(p):
            raise ValueError(f"Неподдерживаемый тип контента: {ct}")


async def _optional_probe_url(url: str) -> None:
    """Быстрая проверка при создании источника: статус, сигнатура PDF в начале ответа."""
    s = get_settings()
    if not s.knowledge_url_probe_on_create:
        return
    verify = s.knowledge_url_fetch_verify_ssl
    try:
        async with httpx.AsyncClient(timeout=20.0, follow_redirects=True, verify=verify) as client:
            async with client.stream("GET", url) as resp:
                if resp.status_code >= 400:
                    raise HTTPException(
                        status_code=400,
                        detail=f"Сервер вернул HTTP {resp.status_code}",
                    )
                ct = resp.headers.get("content-type", "")
                try:
                    _reject_unsupported_content_type_header(ct)
                except ValueError as e:
                    raise HTTPException(status_code=400, detail=str(e)) from e
                body = b""
                async for chunk in resp.aiter_bytes():
                    body += chunk
                    if len(body) >= 65536:
                        break
    except HTTPException:
        raise
    except httpx.RequestError as e:
        raise HTTPException(
            status_code=400,
            detail=f"Не удалось подключиться к URL: {type(e).__name__}",
        ) from e
    if body.startswith(b"%PDF"):
        raise HTTPException(
            status_code=400,
            detail="Ссылка ведёт на PDF. Загрузите файл через форму загрузки.",
        )


def _url_entry_to_out(entry: dict[str, Any]) -> KnowledgeSourceOut:
    uid = entry["id"]
    url = entry["url"]
    parse_status = entry.get("parse_status", "not_parsed")
    parse_error = entry.get("parse_error")
    updated = entry.get("updated_at") or entry.get("created_at")
    if not updated:
        updated = datetime.now(tz=timezone.utc).isoformat()

    size_b = 0
    rel = ""
    ptxt = RAW_DIR / f"url_{uid}.txt"
    if ptxt.is_file():
        try:
            st = ptxt.stat()
            size_b = st.st_size
            rel = str(ptxt.relative_to(_BACKEND_ROOT)).replace("\\", "/")
        except OSError:
            pass

    return KnowledgeSourceOut(
        id=f"url:{uid}",
        kind="url",
        name=entry.get("name") or _url_display_name(url),
        source_type="URL",
        relative_path=rel,
        url=url,
        size_bytes=size_b,
        modified_at=updated,
        parse_status=parse_status,
        parse_error=parse_error,
    )


def _source_out_from_path(path: Path) -> KnowledgeSourceOut:
    stat = path.stat()
    rel = str(path.relative_to(_BACKEND_ROOT)).replace("\\", "/")
    return KnowledgeSourceOut(
        id=f"file:{path.name}",
        kind="file",
        name=path.name,
        source_type=_classify_source_type(path.suffix),
        relative_path=rel,
        url=None,
        size_bytes=stat.st_size,
        modified_at=datetime.fromtimestamp(stat.st_mtime, tz=timezone.utc).isoformat(),
        parse_status=None,
        parse_error=None,
    )


class _HTMLTextExtractor(HTMLParser):
    def __init__(self) -> None:
        super().__init__()
        self._chunks: list[str] = []
        self._skip = 0

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        if tag in ("script", "style", "noscript"):
            self._skip += 1

    def handle_endtag(self, tag: str) -> None:
        if tag in ("script", "style", "noscript") and self._skip > 0:
            self._skip -= 1

    def handle_data(self, data: str) -> None:
        if self._skip == 0 and data.strip():
            self._chunks.append(data)

    def text(self) -> str:
        return re.sub(r"\s+", " ", " ".join(self._chunks)).strip()


def _html_to_text(html: str) -> str:
    parser = _HTMLTextExtractor()
    try:
        parser.feed(html)
        parser.close()
        t = parser.text()
    except Exception:
        t = re.sub(r"(?is)<(script|style)[^>]*>.*?</\1>", " ", html)
        t = re.sub(r"(?s)<[^>]+>", " ", t)
        t = re.sub(r"\s+", " ", t).strip()
    return t


def _run_url_parse(url_id: str) -> None:
    """Синхронная задача для BackgroundTasks."""
    with _url_store_lock:
        data = _load_url_store_locked()
        entry: dict[str, Any] | None = None
        for e in data.get("sources", []):
            if e.get("id") == url_id:
                entry = e
                break
        if entry is None:
            logger.warning("parse: url id not found: %s", url_id)
            return
        url = entry.get("url", "")
        entry["parse_status"] = "in_progress"
        entry["parse_error"] = None
        entry["updated_at"] = datetime.now(tz=timezone.utc).isoformat()
        _save_url_store_locked(data)

    # Старый битый файл не должен попасть в ingest, пока парсим заново
    _remove_parsed_url_file(url_id)

    verify = get_settings().knowledge_url_fetch_verify_ssl
    if not verify:
        logger.warning("URL fetch: SSL verification disabled (knowledge_url_fetch_verify_ssl=false)")

    try:
        with httpx.Client(timeout=60.0, follow_redirects=True, verify=verify) as client:
            resp = client.get(url)
            resp.raise_for_status()
            _reject_unsupported_content_type_header(resp.headers.get("content-type", ""))
            _reject_binary_or_huge_response(resp)
            try:
                raw_html = resp.text
            except UnicodeDecodeError as ude:
                raise ValueError("Не удалось декодировать ответ (кодировка)") from ude
            try:
                text = _html_to_text(raw_html)
            except Exception as html_exc:
                raise ValueError(f"Ошибка извлечения текста: {type(html_exc).__name__}") from html_exc

        if len(text.strip()) < MIN_URL_PARSED_TEXT_LEN:
            raise ValueError(
                f"После очистки слишком мало текста (минимум ~{MIN_URL_PARSED_TEXT_LEN} символов). "
                "Страница может быть пустой, динамической или не HTML.",
            )

        RAW_DIR.mkdir(parents=True, exist_ok=True)
        out_path = RAW_DIR / f"url_{url_id}.txt"
        out_path.write_text(
            f"Источник (URL): {url}\n\n{text}",
            encoding="utf-8",
        )

        with _url_store_lock:
            data = _load_url_store_locked()
            for e in data.get("sources", []):
                if e.get("id") == url_id:
                    e["parse_status"] = "parsed"
                    e["parse_error"] = None
                    e["updated_at"] = datetime.now(tz=timezone.utc).isoformat()
                    break
            _save_url_store_locked(data)
        logger.info("URL parse completed: id=%s url=%s", url_id, url[:80])
    except Exception as exc:
        _remove_parsed_url_file(url_id)
        err_short = _format_parse_error(exc)
        if isinstance(exc, (httpx.HTTPStatusError, httpx.RequestError, ValueError)):
            logger.warning("URL parse failed: id=%s err=%s", url_id, err_short)
        else:
            logger.exception("URL parse failed: id=%s", url_id)
        with _url_store_lock:
            data = _load_url_store_locked()
            for e in data.get("sources", []):
                if e.get("id") == url_id:
                    e["parse_status"] = "error"
                    e["parse_error"] = err_short
                    e["updated_at"] = datetime.now(tz=timezone.utc).isoformat()
                    break
            _save_url_store_locked(data)


@router.get("/knowledge/sources", response_model=list[KnowledgeSourceOut])
async def list_knowledge_sources() -> list[KnowledgeSourceOut]:
    out: list[KnowledgeSourceOut] = []

    if RAW_DIR.is_dir():
        try:
            for entry in sorted(RAW_DIR.iterdir(), key=lambda p: p.name.lower()):
                if not entry.is_file():
                    continue
                if entry.name.startswith("."):
                    continue
                if _URL_PARSED_FILE_RE.match(entry.name):
                    continue
                out.append(_source_out_from_path(entry))
        except OSError as exc:
            raise HTTPException(
                status_code=500,
                detail=f"Не удалось прочитать каталог источников: {exc}",
            ) from exc

    with _url_store_lock:
        data = _load_url_store_locked()
        for entry in sorted(
            data.get("sources", []),
            key=lambda e: (e.get("name") or e.get("url") or "").lower(),
        ):
            out.append(_url_entry_to_out(entry))

    return out


@router.delete("/knowledge/source", status_code=204)
async def delete_knowledge_source(body: DeleteSourceBody) -> None:
    if not (body.source_id or "").strip() and not (body.filename or "").strip():
        raise HTTPException(
            status_code=400,
            detail="Укажите source_id (file:… / url:…) или filename",
        )

    sid = (body.source_id or "").strip()
    if sid.startswith("url:"):
        uid = sid[4:].strip()
        if not uid:
            raise HTTPException(status_code=400, detail="Неверный source_id")
        with _url_store_lock:
            data = _load_url_store_locked()
            sources = data.get("sources", [])
            new_list = [e for e in sources if e.get("id") != uid]
            if len(new_list) == len(sources):
                raise HTTPException(status_code=404, detail="Источник не найден")
            data["sources"] = new_list
            _save_url_store_locked(data)
        ptxt = RAW_DIR / f"url_{uid}.txt"
        if ptxt.is_file():
            try:
                ptxt.unlink()
            except OSError as exc:
                logger.warning("Could not delete parsed url file: %s", exc)
        return

    fname = sid[5:] if sid.startswith("file:") else (body.filename or "").strip()
    if not fname:
        raise HTTPException(
            status_code=400,
            detail="Укажите source_id (file:… или url:…) или filename",
        )

    path = _resolved_file_path(fname)
    if not path.is_file():
        raise HTTPException(status_code=404, detail="Файл не найден")
    try:
        path.unlink()
    except OSError as exc:
        raise HTTPException(
            status_code=500,
            detail=f"Не удалось удалить файл: {exc}",
        ) from exc


@router.post("/knowledge/source/upload", response_model=KnowledgeSourceOut)
async def upload_knowledge_source(file: UploadFile = File(...)) -> KnowledgeSourceOut:
    if not file.filename:
        raise HTTPException(status_code=400, detail="Имя файла отсутствует")

    path = _resolved_file_path(file.filename)
    try:
        RAW_DIR.mkdir(parents=True, exist_ok=True)
        content = await file.read()
        path.write_bytes(content)
        return _source_out_from_path(path)
    except OSError as exc:
        raise HTTPException(
            status_code=500,
            detail=f"Не удалось сохранить файл: {exc}",
        ) from exc
    finally:
        await file.close()


@router.post("/knowledge/url", response_model=KnowledgeSourceOut)
async def create_url_source(body: UrlCreateBody) -> KnowledgeSourceOut:
    url = _validate_http_url(body.url)
    await _optional_probe_url(url)
    uid = str(uuid.uuid4())
    now = datetime.now(tz=timezone.utc).isoformat()
    entry: dict[str, Any] = {
        "id": uid,
        "url": url,
        "name": _url_display_name(url),
        "parse_status": "not_parsed",
        "parse_error": None,
        "created_at": now,
        "updated_at": now,
    }
    with _url_store_lock:
        data = _load_url_store_locked()
        data.setdefault("sources", []).append(entry)
        _save_url_store_locked(data)
    logger.info("URL source created: id=%s", uid)
    return _url_entry_to_out(entry)


@router.post("/knowledge/url/{url_id}/parse")
async def parse_url_source(url_id: str, background_tasks: BackgroundTasks) -> dict[str, str]:
    url_id = url_id.strip()
    if not url_id or ".." in url_id:
        raise HTTPException(status_code=400, detail="Неверный id")

    with _url_store_lock:
        data = _load_url_store_locked()
        entry = next((e for e in data.get("sources", []) if e.get("id") == url_id), None)
        if entry is None:
            raise HTTPException(status_code=404, detail="URL-источник не найден")
        st = entry.get("parse_status", "not_parsed")
        if st == "in_progress":
            raise HTTPException(status_code=409, detail="Парсинг уже выполняется")
        if st == "parsed":
            raise HTTPException(
                status_code=409,
                detail="Уже спарсено. Удалите его и добавьте снова для перепарсинга.",
            )

    background_tasks.add_task(_run_url_parse, url_id)
    logger.info("URL parse scheduled: id=%s", url_id)
    return {"status": "started", "id": url_id}

