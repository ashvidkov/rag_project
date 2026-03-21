import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Button } from '../components/common/Button';
import { Input } from '../components/common/Input';
import { APP_BASE } from '../config';
import { encodeBasicAuth, setStoredCredentials } from '../lib/adminAuth';

export const AdminLoginPage = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state as { from?: { pathname?: string } } | null)?.from?.pathname;

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const headers: Record<string, string> = {
        Accept: 'application/json',
        Authorization: `Basic ${encodeBasicAuth(username.trim(), password)}`,
      };
      const res = await fetch(`${APP_BASE}/api/settings`, {
        method: 'GET',
        headers,
      });
      if (res.status === 401) {
        setError('Неверный логин или пароль.');
        return;
      }
      if (res.status === 503) {
        setError(
          'На сервере не заданы ADMIN_USERNAME / ADMIN_PASSWORD. Обратитесь к администратору.',
        );
        return;
      }
      if (!res.ok) {
        const t = await res.text().catch(() => '');
        setError(`Ошибка сервера: ${res.status}${t ? ` — ${t.slice(0, 200)}` : ''}`);
        return;
      }
      setStoredCredentials(username.trim(), password);
      navigate(from && from !== '/admin/login' ? from : '/admin/knowledge', { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Ошибка сети');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-stone-950 text-stone-100 flex items-center justify-center p-6">
      <div className="w-full max-w-md rounded-2xl border border-stone-800 bg-stone-900/80 p-8 shadow-xl">
        <h1 className="text-xl font-semibold tracking-tight mb-1">Вход в админку</h1>
        <p className="text-sm text-stone-500 mb-6">
          Логин и пароль задаются на сервере (ADMIN_USERNAME / ADMIN_PASSWORD).
        </p>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="text-xs font-medium text-stone-500 uppercase tracking-wider block mb-1.5">
              Логин
            </label>
            <Input
              type="text"
              autoComplete="username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="admin"
              required
            />
          </div>
          <div>
            <label className="text-xs font-medium text-stone-500 uppercase tracking-wider block mb-1.5">
              Пароль
            </label>
            <Input
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              required
            />
          </div>
          {error && (
            <div className="rounded-lg border border-red-500/40 bg-red-950/40 px-3 py-2 text-sm text-red-200">
              {error}
            </div>
          )}
          <Button type="submit" className="w-full" disabled={loading}>
            {loading ? 'Проверка…' : 'Войти'}
          </Button>
        </form>
      </div>
    </div>
  );
};
