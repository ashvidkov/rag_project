/**
 * API админки: файлы в knowledge_base/raw на backend + переиндексация RAG.
 * Требует HTTP Basic (см. adminFetch).
 */

import { APP_BASE } from '../config';
import { adminFetch } from '../lib/adminFetch';

export type KnowledgeEntryKind = 'file' | 'url';

export type ParseStatusDto =
  | 'not_parsed'
  | 'in_progress'
  | 'parsed'
  | 'error';

export interface KnowledgeSourceDto {
  id: string;
  kind: KnowledgeEntryKind;
  name: string;
  source_type: 'CSV' | 'Markdown' | 'PDF' | 'Other' | 'URL';
  relative_path: string;
  url: string | null;
  size_bytes: number;
  modified_at: string;
  parse_status: ParseStatusDto | null;
  parse_error: string | null;
}

export interface ReindexResponse {
  indexed: number;
}

export interface ParseUrlResponse {
  status: string;
  id: string;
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

export async function fetchKnowledgeSources(): Promise<KnowledgeSourceDto[]> {
  const base = getApiBase();
  const res = await adminFetch(`${base}/knowledge/sources`, {
    method: 'GET',
    headers: { Accept: 'application/json' },
  });
  await checkOkText(res, 'Список источников');
  return (await res.json()) as KnowledgeSourceDto[];
}

export async function deleteKnowledgeSource(sourceId: string): Promise<void> {
  const base = getApiBase();
  const res = await adminFetch(`${base}/knowledge/source`, {
    method: 'DELETE',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ source_id: sourceId }),
  });
  await checkOkText(res, 'Удаление источника');
}

export async function uploadSource(file: File): Promise<KnowledgeSourceDto> {
  const base = getApiBase();
  const formData = new FormData();
  formData.append('file', file);

  const res = await adminFetch(`${base}/knowledge/source/upload`, {
    method: 'POST',
    body: formData,
  });
  await checkOkText(res, 'Загрузка файла');
  return (await res.json()) as KnowledgeSourceDto;
}

export async function createUrlSource(url: string): Promise<KnowledgeSourceDto> {
  const base = getApiBase();
  const res = await adminFetch(`${base}/knowledge/url`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ url }),
  });
  await checkOkText(res, 'Добавление URL');
  return (await res.json()) as KnowledgeSourceDto;
}

/** id без префикса url: */
export async function parseUrlSource(urlId: string): Promise<ParseUrlResponse> {
  const base = getApiBase();
  const res = await adminFetch(`${base}/knowledge/url/${encodeURIComponent(urlId)}/parse`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
  });
  await checkOkText(res, 'Запуск парсинга URL');
  return (await res.json()) as ParseUrlResponse;
}

export async function postReindexAll(): Promise<ReindexResponse> {
  const base = getApiBase();
  const res = await adminFetch(`${base}/rag/reindex`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
  });
  await checkOkText(res, 'Переиндексация');
  return (await res.json()) as ReindexResponse;
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} Б`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} КБ`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} МБ`;
}
