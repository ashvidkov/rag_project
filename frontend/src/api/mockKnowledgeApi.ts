/**
 * Локальный mock (демо без backend).
 * Админка «База знаний» использует `src/api/knowledgeApi.ts` для списка/удаления/переиндексации.
 */
import { KnowledgeSource, SourceType } from '../types/knowledge';

let mockSources: KnowledgeSource[] = [
  {
    id: 'file:1',
    kind: 'file',
    type: 'CSV',
    name: 'catalog_facade_materials.csv',
    size: '1.2 MB',
    status: 'Готов',
    createdAt: '2024-03-10T10:00:00Z',
  },
  {
    id: 'file:2',
    kind: 'file',
    type: 'Markdown',
    name: 'faq_facade_materials.md',
    size: '45 KB',
    status: 'Готов',
    createdAt: '2024-03-12T14:30:00Z',
  },
  {
    id: 'file:3',
    kind: 'file',
    type: 'Markdown',
    name: 'installation_guide.md',
    size: '120 KB',
    status: 'Готов',
    createdAt: '2024-03-15T09:15:00Z',
  },
];

export const mockKnowledgeApi = {
  listSources: async (): Promise<KnowledgeSource[]> => {
    return [...mockSources];
  },

  addFileSource: async (name: string, type: SourceType, size?: string): Promise<KnowledgeSource> => {
    const newSource: KnowledgeSource = {
      id: `file:${Math.random().toString(36).slice(2, 9)}`,
      kind: 'file',
      type,
      name,
      size: size || '0 KB',
      status: 'Требуется индексировать',
      createdAt: new Date().toISOString(),
    };
    mockSources = [newSource, ...mockSources];
    return newSource;
  },

  addUrlSource: async (url: string): Promise<KnowledgeSource> => {
    const newSource: KnowledgeSource = {
      id: `url:${Math.random().toString(36).slice(2, 9)}`,
      kind: 'url',
      type: 'URL',
      name: url,
      sourceUrl: url,
      parseStatus: 'not_parsed',
      status: 'Требуется индексировать',
      createdAt: new Date().toISOString(),
    };
    mockSources = [newSource, ...mockSources];
    return newSource;
  },

  reindexAll: async (): Promise<void> => {
    mockSources = mockSources.map((s) => ({ ...s, status: 'В процессе' as const }));
    await new Promise((resolve) => setTimeout(resolve, 2000));
    mockSources = mockSources.map((s) => ({ ...s, status: 'Готов' as const }));
  },
};
