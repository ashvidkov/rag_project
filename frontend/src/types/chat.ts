export type MessageRole = 'user' | 'assistant';

export type MessageType = 'text' | 'products';

export interface ChatProduct {
  id: string;
  title: string;
  category: string;
  price: number;
  unit: string;
  mainProperties: string; // e.g., "гибкий кирпич, 6 кг/м², 48 шт/м²"
}

export interface ChatMessage {
  id: string;
  role: MessageRole;
  type: MessageType;
  text?: string;
  products?: ChatProduct[];
  createdAt: string;
}
