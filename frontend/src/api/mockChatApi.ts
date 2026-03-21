/**
 * Локальный mock для демо без backend.
 * В продакшене UI использует `src/api/chatApi.ts` (POST /rag_project/api/chat).
 */
import { ChatMessage, ChatProduct } from '../types/chat';

const MOCK_PRODUCTS: ChatProduct[] = [
  {
    id: '1',
    title: 'Гибкий кирпич "Классик"',
    category: 'Гибкий кирпич',
    price: 1250,
    unit: 'м²',
    mainProperties: 'Вес: 4 кг/м², Толщина: 4мм, 48 шт/м²'
  },
  {
    id: '2',
    title: 'Клинкерная плитка "Лофт"',
    category: 'Клинкер',
    price: 2100,
    unit: 'м²',
    mainProperties: 'Морозостойкость: F300, Водопоглощение: <3%'
  },
  {
    id: '3',
    title: 'Декоративная штукатурка "Короед"',
    category: 'Штукатурки',
    price: 850,
    unit: 'уп (25кг)',
    mainProperties: 'Расход: 3 кг/м², Зерно: 2мм'
  }
];

export const mockChatApi = {
  sendMessage: async (text: string): Promise<ChatMessage[]> => {
    // Simulate network delay
    await new Promise(resolve => setTimeout(resolve, 1000));

    const lowerText = text.toLowerCase();
    const responses: ChatMessage[] = [];

    if (lowerText.includes('монтаж')) {
      responses.push({
        id: Math.random().toString(36).substr(2, 9),
        role: 'assistant',
        type: 'text',
        text: 'Для монтажа гибкого кирпича вам потребуется специальный клеевой состав. Вы можете ознакомиться с подробной инструкцией по ссылке: [Инструкция по монтажу](https://example.com/guide).',
        createdAt: new Date().toISOString()
      });
    } else if (lowerText.includes('рассчитать') || lowerText.includes('м²') || lowerText.includes('расчет')) {
      responses.push({
        id: Math.random().toString(36).substr(2, 9),
        role: 'assistant',
        type: 'text',
        text: 'Для расчета стоимости мне нужно знать площадь фасада. Например, для 100 м² гибкого кирпича "Классик" расчет будет выглядеть так:',
        createdAt: new Date().toISOString()
      });
      responses.push({
        id: Math.random().toString(36).substr(2, 9),
        role: 'assistant',
        type: 'products',
        products: [MOCK_PRODUCTS[0]],
        createdAt: new Date().toISOString()
      });
    } else if (lowerText.includes('кирпич') || lowerText.includes('клинкер')) {
      responses.push({
        id: Math.random().toString(36).substr(2, 9),
        role: 'assistant',
        type: 'text',
        text: 'Вот наиболее популярные варианты фасадного кирпича и клинкера из нашего каталога:',
        createdAt: new Date().toISOString()
      });
      responses.push({
        id: Math.random().toString(36).substr(2, 9),
        role: 'assistant',
        type: 'products',
        products: MOCK_PRODUCTS.slice(0, 2),
        createdAt: new Date().toISOString()
      });
    } else {
      responses.push({
        id: Math.random().toString(36).substr(2, 9),
        role: 'assistant',
        type: 'text',
        text: 'Я могу помочь вам подобрать фасадные материалы, рассчитать их количество или проконсультировать по вопросам монтажа. Что вас интересует?',
        createdAt: new Date().toISOString()
      });
    }

    return responses;
  }
};
