import { LayoutPanelLeft } from 'lucide-react';
import { Link } from 'react-router-dom';

export const TopNav = () => {
  return (
    <header className="h-16 border-b border-stone-800 bg-stone-900/80 backdrop-blur-md px-6 flex items-center justify-between sticky top-0 z-50">
      <div className="flex items-center gap-4">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 bg-orange-600 rounded-lg flex items-center justify-center text-white font-semibold">Ф</div>
          <h1 className="font-semibold text-lg tracking-tight">Фасадный ИИ‑консультант</h1>
        </div>
        <div className="h-4 w-px bg-stone-700 mx-2" />
        <p className="text-[11px] text-stone-400 hidden sm:block font-normal">
          Интеллектуальный подбор фасадных материалов (гибкий кирпич, клинкер, штукатурки)
        </p>
      </div>
      <div className="flex items-center gap-4">
        <Link to="/admin/knowledge" className="text-xs font-medium text-stone-400 hover:text-orange-500 transition-colors flex items-center gap-2">
          <LayoutPanelLeft className="w-4 h-4" />
          Админ-панель
        </Link>
      </div>
    </header>
  );
};
