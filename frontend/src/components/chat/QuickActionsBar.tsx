import React from 'react';
import { Tag } from '../common/Tag';

interface QuickActionsBarProps {
  onAction: (text: string) => void;
  key?: React.Key;
}

export const QuickActionsBar = ({ onAction }: QuickActionsBarProps) => {
  const actions = [
    'Подобрать материал',
    'Рассчитать количество',
    'Спросить про монтаж',
    'Цены на гибкий кирпич',
  ];

  return (
    <div className="flex flex-wrap gap-2 px-4 py-2 border-t border-stone-800 bg-stone-950/50">
      {actions.map((action) => (
        <Tag key={action} onClick={() => onAction(action)}>
          {action}
        </Tag>
      ))}
    </div>
  );
};
