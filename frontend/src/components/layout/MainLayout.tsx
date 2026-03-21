import { Outlet } from 'react-router-dom';
import { TopNav } from './TopNav';

export const MainLayout = () => {
  return (
    <div className="min-h-screen bg-stone-950 text-stone-100 flex flex-col">
      <TopNav />
      <main className="flex-1 flex flex-col overflow-hidden">
        <Outlet />
      </main>
    </div>
  );
};
