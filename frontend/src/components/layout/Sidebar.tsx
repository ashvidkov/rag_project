import { Settings, MessageSquare, Database, LogOut } from 'lucide-react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { cn } from '../../lib/utils';
import { clearStoredCredentials } from '../../lib/adminAuth';

export const Sidebar = () => {
  const location = useLocation();
  const navigate = useNavigate();

  const handleLogout = () => {
    clearStoredCredentials();
    navigate('/admin/login');
  };

  const navItems = [
    { icon: MessageSquare, label: 'Чат', path: '/' },
    { icon: Database, label: 'База знаний', path: '/admin/knowledge' },
    { icon: Settings, label: 'Настройки', path: '/admin/settings' },
  ];

  return (
    <aside className="w-64 border-r border-stone-800 bg-stone-900/50 flex flex-col">
      <div className="p-6">
        <div className="flex items-center gap-3 text-orange-500 mb-8">
          <div className="w-8 h-8 bg-orange-600 rounded-lg flex items-center justify-center text-white font-semibold">Ф</div>
          <span className="font-semibold text-lg tracking-tight text-stone-100">Фасадный ИИ Admin</span>
        </div>

        <nav className="space-y-1">
          {navItems.map((item) => {
            const isActive = location.pathname === item.path;
            return (
              <Link
                key={item.path}
                to={item.path}
                className={cn(
                  'flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors',
                  isActive
                    ? 'bg-orange-600/10 text-orange-500'
                    : 'text-stone-400 hover:text-stone-100 hover:bg-stone-800'
                )}
              >
                <item.icon className="w-4 h-4" />
                {item.label}
              </Link>
            );
          })}
        </nav>
      </div>
      <div className="mt-auto p-6 border-t border-stone-800 space-y-3">
        <button
          type="button"
          onClick={handleLogout}
          className="flex w-full items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium text-stone-400 hover:text-stone-100 hover:bg-stone-800 transition-colors"
        >
          <LogOut className="w-4 h-4" />
          Выйти из админки
        </button>
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-full bg-stone-800 border border-stone-700 flex items-center justify-center text-xs">AD</div>
          <div className="flex flex-col">
            <span className="text-sm font-medium">Admin</span>
            <span className="text-xs text-stone-500">v1.0.0-beta</span>
          </div>
        </div>
      </div>
    </aside>
  );
};
