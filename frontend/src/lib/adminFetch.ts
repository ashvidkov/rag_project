import { adminLoginFullPath, clearStoredCredentials, getAdminAuthHeaders } from './adminAuth';

/**
 * fetch с заголовком Basic для админских API; при 401 очищает сессию и ведёт на логин.
 */
export async function adminFetch(
  input: RequestInfo | URL,
  init?: RequestInit,
): Promise<Response> {
  const headers = new Headers(init?.headers);
  const auth = getAdminAuthHeaders();
  Object.entries(auth).forEach(([k, v]) => headers.set(k, v));

  const res = await fetch(input, { ...init, headers });

  if (res.status === 401) {
    clearStoredCredentials();
    const path = window.location.pathname.replace(/\/$/, '');
    if (!path.endsWith('/admin/login')) {
      window.location.assign(adminLoginFullPath());
    }
  }
  return res;
}
