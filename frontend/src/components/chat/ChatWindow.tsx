import React, { useEffect, useRef } from 'react';
import { ChatMessage } from '../../types/chat';
import { MessageBubble } from './MessageBubble';
import { Spinner } from '../common/Spinner';

interface ChatWindowProps {
  messages: ChatMessage[];
  isTyping: boolean;
  key?: React.Key;
}

export const ChatWindow = ({ messages, isTyping }: ChatWindowProps) => {
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, isTyping]);

  return (
    <div ref={scrollRef} className="flex-1 overflow-y-auto p-4 space-y-6 scroll-smooth">
      {messages.length === 0 && (
        <div className="h-full flex flex-col items-center justify-center text-center space-y-4 opacity-50">
          <div className="w-16 h-16 bg-stone-900 rounded-full flex items-center justify-center">
            <div className="w-8 h-8 bg-orange-600 rounded-lg" />
          </div>
          <div>
            <h3 className="text-lg font-medium">Добро пожаловать!</h3>
            <p className="text-sm max-w-xs">Я ваш персональный помощник по фасадным материалам. Спросите меня о чем угодно.</p>
          </div>
        </div>
      )}
      
      {messages.map((message) => (
        <MessageBubble key={message.id} message={message} />
      ))}

      {isTyping && (
        <div className="flex items-start gap-3 animate-in fade-in slide-in-from-bottom-2">
          <div className="w-8 h-8 rounded-lg bg-orange-600 flex items-center justify-center text-white font-bold text-xs shrink-0">R</div>
          <div className="bg-stone-900 rounded-2xl rounded-tl-none px-4 py-3 flex items-center gap-3">
            <Spinner className="w-3 h-3" />
            <span className="text-sm text-stone-400">Бот печатает...</span>
          </div>
        </div>
      )}
    </div>
  );
};
