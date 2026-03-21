const STORAGE_KEY = 'rag_chat_session_id';

function generateSessionId(): string {
  return `sess_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
}

export function getOrCreateSessionId(): string {
  if (typeof window === 'undefined') {
    return generateSessionId();
  }
  const existing = window.localStorage.getItem(STORAGE_KEY);
  if (existing) return existing;

  const next = generateSessionId();
  window.localStorage.setItem(STORAGE_KEY, next);
  return next;
}
