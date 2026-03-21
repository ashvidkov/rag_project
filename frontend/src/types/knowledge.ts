export type SourceType = 'CSV' | 'Markdown' | 'PDF' | 'URL' | 'Other';

export type EntryKind = 'file' | 'url';

export type ParseStatus = 'not_parsed' | 'in_progress' | 'parsed' | 'error';

export type IndexStatus = 'Готов' | 'Требуется индексировать' | 'В процессе';

export interface KnowledgeSource {
  id: string;
  kind: EntryKind;
  /** Формат контента: CSV, Markdown, … или URL для ссылок */
  type: SourceType;
  name: string;
  size?: string;
  status: IndexStatus;
  createdAt: string;
  relativePath?: string;
  sizeBytes?: number;
  /** Исходный URL (только kind === url) */
  sourceUrl?: string | null;
  parseStatus?: ParseStatus | null;
  parseError?: string | null;
}
