/**
 * Реальный HTTP-клиент к backend `/rag_project/api/chat`.
 * Mock-см. `mockChatApi.ts` (для локальных прототипов, не используется в проде).
 */

export interface ChatRequestPayload {
  sessionId: string;
  message: string;
  topK?: number;
}

export interface UsedSource {
  score: number;
  source_type: string;
  source_path: string;
  title: string | null;
}

export interface ChatApiResponse {
  reply: string;
  used_sources: UsedSource[];
}

function getApiBase(): string {
  // Приложение под /rag_project/, API — /rag_project/api (тот же origin, что и фронт)
  return '/rag_project/api';
}

export async function sendChatMessage(
  payload: ChatRequestPayload,
): Promise<ChatApiResponse> {
  const base = getApiBase();
  const res = await fetch(`${base}/chat`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      session_id: payload.sessionId,
      message: payload.message,
      top_k: payload.topK ?? 5,
    }),
  });

  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(
      `Chat API error: ${res.status} ${res.statusText} ${text}`,
    );
  }

  const data = (await res.json()) as ChatApiResponse;
  return data;
}
