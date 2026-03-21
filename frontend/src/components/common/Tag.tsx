import React from 'react';
import { cn } from '../../lib/utils';

export const Tag = ({ children, onClick, className }: { children: React.ReactNode; onClick?: () => void; className?: string; key?: React.Key }) => {
  return (
    <button
      onClick={onClick}
      className={cn(
        'inline-flex items-center rounded-md bg-stone-800 px-2 py-1 text-xs font-medium text-stone-300 hover:bg-stone-700 hover:text-stone-100 transition-colors',
        className
      )}
    >
      {children}
    </button>
  );
};
