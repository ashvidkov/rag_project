import React from 'react';
import { ChatMessage } from '../../types/chat';
import { cn } from '../../lib/utils';
import { ProductCard } from './ProductCard';

export const MessageBubble = ({ message }: { message: ChatMessage; key?: React.Key }) => {
  const isUser = message.role === 'user';

  return (
    <div className={cn('flex items-start gap-3 animate-in fade-in slide-in-from-bottom-4 duration-500', isUser ? 'flex-row-reverse' : 'flex-row')}>
      <div
        className={cn(
          'w-8 h-8 rounded-lg flex items-center justify-center text-white font-bold text-xs shrink-0',
          isUser ? 'bg-stone-700' : 'bg-orange-600'
        )}
      >
        {isUser ? 'U' : 'R'}
      </div>
      <div className={cn('flex flex-col gap-1 max-w-[85%]', isUser ? 'items-end' : 'items-start')}>
        {message.type === 'text' && (
          <div className="flex flex-col gap-1">
            <span className="text-[10px] font-semibold text-stone-500 px-1 uppercase tracking-wider">
              {!isUser ? 'Фасадный ИИ' : 'Вы'}
            </span>
            <div
              className={cn(
                'px-4 py-2.5 rounded-2xl text-[13px] leading-relaxed shadow-sm font-normal',
                isUser ? 'bg-orange-600 text-white rounded-tr-none' : 'bg-stone-900 text-stone-100 rounded-tl-none'
              )}
            >
              {message.text}
            </div>
          </div>
        )}

        {message.type === 'products' && message.products && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 w-full">
            {message.products.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        )}
        
        <span className="text-[10px] text-stone-500 px-1">{new Date(message.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
      </div>
    </div>
  );
};
