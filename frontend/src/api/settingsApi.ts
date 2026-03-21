/**
 * Настройки приложения (LLM, токены) — GET/POST /rag_project/api/settings
 * Требует HTTP Basic (см. adminFetch).
 */

import { APP_BASE } from '../config';
import { adminFetch } from '../lib/adminFetch';

export interface AppSettingsDto {
  llm_provider: string;
  llm_chat_model: string;
  llm_api_key: string;
  telegram_bot_token: string;
}

function getApiBase(): string {
  return `${APP_BASE}/api`;
}

async function checkOkText(res: Response, action: string): Promise<void> {
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(`${action}: ${res.status} ${res.statusText}${text ? ` — ${text}` : ''}`);
  }
}

export async function fetchAppSettings(): Promise<AppSettingsDto> {
  const res = await adminFetch(`${getApiBase()}/settings`, {
    method: 'GET',
    headers: { Accept: 'application/json' },
  });
  await checkOkText(res, 'Загрузка настроек');
  return (await res.json()) as AppSettingsDto;
}

export async function saveAppSettings(payload: AppSettingsDto): Promise<AppSettingsDto> {
  const res = await adminFetch(`${getApiBase()}/settings`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  await checkOkText(res, 'Сохранение настроек');
  return (await res.json()) as AppSettingsDto;
}
