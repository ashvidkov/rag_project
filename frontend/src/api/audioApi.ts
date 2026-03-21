/**
 * Транскрибация аудио через backend → OpenAI Whisper (тот же API-ключ, что для LLM).
 */

import { APP_BASE } from '../config';

export interface TranscribeChunkResponse {
  text: string;
  is_final: boolean;
}

function getApiBase(): string {
  return `${APP_BASE}/api`;
}

export async function transcribeChunk(
  blob: Blob,
  isFinal: boolean,
  filename = 'chunk.webm',
): Promise<TranscribeChunkResponse> {
  const formData = new FormData();
  formData.append('file', blob, filename);
  formData.append('is_final', String(isFinal));

  const res = await fetch(`${getApiBase()}/audio/transcribe-chunk`, {
    method: 'POST',
    body: formData,
  });

  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(`Транскрибация: ${res.status} ${res.statusText}${text ? ` — ${text}` : ''}`);
  }

  return (await res.json()) as TranscribeChunkResponse;
}
