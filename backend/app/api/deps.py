"""
Зависимости FastAPI: минимальная защита админских эндпоинтов (HTTP Basic).
"""

from __future__ import annotations

import secrets

from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPBasic, HTTPBasicCredentials

from app.core.config import get_settings

_http_basic = HTTPBasic(auto_error=False)


async def require_admin(
    credentials: HTTPBasicCredentials | None = Depends(_http_basic),
) -> str:
    """
    Проверка логина/пароля из Authorization: Basic … против ADMIN_USERNAME / ADMIN_PASSWORD.
    """
    s = get_settings()
    user = (s.admin_username or "").strip()
    pw = s.admin_password or ""
    if not user or not pw:
        raise HTTPException(
            status_code=503,
            detail=(
                "Аутентификация администратора не настроена: задайте "
                "ADMIN_USERNAME и ADMIN_PASSWORD в окружении"
            ),
        )
    if credentials is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Требуется аутентификация",
            headers={"WWW-Authenticate": 'Basic realm="RAG Admin"'},
        )
    ok_user = secrets.compare_digest(credentials.username, user)
    ok_pw = secrets.compare_digest(credentials.password, pw)
    if not (ok_user and ok_pw):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Неверный логин или пароль",
            headers={"WWW-Authenticate": 'Basic realm="RAG Admin"'},
        )
    return credentials.username
