import React from 'react';
import { cn } from '../../lib/utils';

interface BadgeProps {
  children: React.ReactNode;
  variant?: 'success' | 'warning' | 'info' | 'default' | 'destructive';
  className?: string;
}

export const Badge = ({ children, variant = 'default', className }: BadgeProps) => {
  const variants = {
    default: 'bg-stone-800 text-stone-300',
    success: 'bg-emerald-900/30 text-emerald-400 border border-emerald-800/50',
    warning: 'bg-amber-900/30 text-amber-400 border border-amber-800/50',
    info: 'bg-blue-900/30 text-blue-400 border border-blue-800/50',
    destructive: 'bg-red-900/30 text-red-300 border border-red-800/50',
  };

  return (
    <span className={cn('inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium', variants[variant], className)}>
      {children}
    </span>
  );
};
