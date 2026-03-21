import { Outlet } from 'react-router-dom';
import { Sidebar } from './Sidebar';

export const AdminLayout = () => {
  return (
    <div className="min-h-screen bg-stone-950 text-stone-100 flex">
      <Sidebar />
      <div className="flex-1 flex flex-col overflow-hidden">
        <header className="h-16 border-b border-stone-800 flex items-center px-8 bg-stone-900/50 backdrop-blur-md">
          <h2 className="text-sm font-medium text-stone-400 uppercase tracking-wider">Панель управления</h2>
        </header>
        <main className="flex-1 overflow-y-auto p-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
};
