/**
 * Учётные данные админки (HTTP Basic): только в sessionStorage, не в коде.
 */

import { APP_BASE } from '../config';

const STORAGE_KEY = 'rag_admin_credentials_v1';

export interface AdminCredentials {
  username: string;
  password: string;
}

export function getStoredCredentials(): AdminCredentials | null {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const o = JSON.parse(raw) as { username?: string; password?: string };
    if (typeof o.username !== 'string' || typeof o.password !== 'string') return null;
    return { username: o.username, password: o.password };
  } catch {
    return null;
  }
}

export function setStoredCredentials(username: string, password: string): void {
  sessionStorage.setItem(
    STORAGE_KEY,
    JSON.stringify({ username, password }),
  );
}

export function clearStoredCredentials(): void {
  sessionStorage.removeItem(STORAGE_KEY);
}

/** Base64 для Basic с поддержкой не-ASCII в пароле (UTF-8). */
export function encodeBasicAuth(username: string, password: string): string {
  const s = `${username}:${password}`;
  const bytes = new TextEncoder().encode(s);
  let binary = '';
  bytes.forEach((b) => {
    binary += String.fromCharCode(b);
  });
  return btoa(binary);
}

export function getAdminAuthHeaders(): Record<string, string> {
  const c = getStoredCredentials();
  if (!c) return {};
  return {
    Authorization: `Basic ${encodeBasicAuth(c.username, c.password)}`,
  };
}

/** Полный путь страницы входа (редирект при 401 вне React). */
export function adminLoginFullPath(): string {
  return `${APP_BASE}/admin/login`;
}
