import { KnowledgeSource } from '../../types/knowledge';
import { Badge } from '../common/Badge';
import { FileText, Link as LinkIcon, Trash2, ExternalLink, Download } from 'lucide-react';

interface SourcesTableProps {
  sources: KnowledgeSource[];
  onDelete?: (source: KnowledgeSource) => void | Promise<void>;
  onParseUrl?: (source: KnowledgeSource) => void | Promise<void>;
  parsingIds?: Set<string>;
}

const KIND_LABEL: Record<KnowledgeSource['kind'], string> = {
  file: 'FILE',
  url: 'URL',
};

function parseStatusLabel(s: KnowledgeSource['parseStatus']): string {
  switch (s) {
    case 'not_parsed':
      return 'Не спарсено';
    case 'in_progress':
      return 'Парсинг…';
    case 'parsed':
      return 'Спарсено';
    case 'error':
      return 'Ошибка парсинга';
    default:
      return '—';
  }
}

function parseStatusVariant(
  s: KnowledgeSource['parseStatus'],
): 'success' | 'warning' | 'info' | 'default' | 'destructive' {
  switch (s) {
    case 'parsed':
      return 'success';
    case 'in_progress':
      return 'warning';
    case 'error':
      return 'destructive';
    case 'not_parsed':
      return 'info';
    default:
      return 'default';
  }
}

export const SourcesTable = ({ sources, onDelete, onParseUrl, parsingIds }: SourcesTableProps) => {
  const getStatusVariant = (status: KnowledgeSource['status']) => {
    switch (status) {
      case 'Готов':
        return 'success';
      case 'В процессе':
        return 'warning';
      case 'Требуется индексировать':
        return 'info';
      default:
        return 'default';
    }
  };

  const getIcon = (source: KnowledgeSource) => {
    return source.kind === 'url' || source.type === 'URL' ? (
      <LinkIcon className="w-4 h-4" />
    ) : (
      <FileText className="w-4 h-4" />
    );
  };

  const handleDeleteClick = (source: KnowledgeSource) => {
    if (!onDelete) return;
    const label = source.kind === 'url' ? source.sourceUrl || source.name : source.name;
    const ok = window.confirm(
      source.kind === 'url'
        ? `Удалить URL-источник «${label}»? Спарсенный файл на диске тоже будет удалён.`
        : `Удалить файл «${label}» с сервера? Это действие нельзя отменить.`,
    );
    if (ok) void onDelete(source);
  };

  const parseDisabled = (source: KnowledgeSource) => {
    if (source.kind !== 'url' || !onParseUrl) return true;
    const st = source.parseStatus;
    if (st === 'in_progress' || st === 'parsed') return true;
    if (parsingIds?.has(source.id)) return true;
    return false;
  };

  return (
    <div className="overflow-x-auto rounded-xl border border-stone-800 bg-stone-900/30">
      <table className="w-full text-left text-sm">
        <thead className="bg-stone-900/50 text-stone-400 font-medium border-b border-stone-800">
          <tr>
            <th className="px-6 py-4">Вид</th>
            <th className="px-6 py-4">Формат</th>
            <th className="px-6 py-4">Имя / путь / URL</th>
            <th className="px-6 py-4">Размер</th>
            <th className="px-6 py-4">Статус (RAG)</th>
            <th className="px-6 py-4">Парсинг</th>
            <th className="px-6 py-4">Дата</th>
            <th className="px-6 py-4 text-right">Действия</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-stone-800">
          {sources.map((source) => (
            <tr key={source.id} className="hover:bg-stone-800/30 transition-colors">
              <td className="px-6 py-4">
                <div className="flex items-center gap-2 text-stone-300">
                  {getIcon(source)}
                  <span className="text-xs font-semibold">{KIND_LABEL[source.kind]}</span>
                </div>
              </td>
              <td className="px-6 py-4 text-xs text-stone-400 font-medium">{source.type}</td>
              <td className="px-6 py-4">
                <div className="flex flex-col gap-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-medium text-stone-200 truncate max-w-[220px]">{source.name}</span>
                    {source.kind === 'url' && source.sourceUrl && (
                      <a
                        href={source.sourceUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-stone-500 hover:text-orange-400"
                        title={source.sourceUrl}
                      >
                        <ExternalLink className="w-3 h-3 shrink-0" />
                      </a>
                    )}
                  </div>
                  {source.relativePath && (
                    <span
                      className="text-[10px] text-stone-500 font-mono truncate max-w-[320px]"
                      title={source.relativePath}
                    >
                      {source.relativePath}
                    </span>
                  )}
                  {source.parseError && source.kind === 'url' && (
                    <span className="text-[10px] text-red-400/90 truncate max-w-[320px]" title={source.parseError}>
                      {source.parseError}
                    </span>
                  )}
                </div>
              </td>
              <td className="px-6 py-4 text-stone-500">{source.size || '—'}</td>
              <td className="px-6 py-4">
                <Badge variant={getStatusVariant(source.status)}>{source.status}</Badge>
              </td>
              <td className="px-6 py-4">
                {source.kind === 'url' ? (
                  <Badge variant={parseStatusVariant(source.parseStatus ?? null)}>
                    {parseStatusLabel(source.parseStatus ?? null)}
                  </Badge>
                ) : (
                  <span className="text-stone-600 text-xs">—</span>
                )}
              </td>
              <td className="px-6 py-4 text-stone-500">
                {new Date(source.createdAt).toLocaleDateString()}
              </td>
              <td className="px-6 py-4 text-right">
                <div className="flex items-center justify-end gap-1">
                  {source.kind === 'url' && onParseUrl && (
                    <button
                      type="button"
                      className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-medium text-stone-400 hover:text-orange-400 hover:bg-stone-800/80 transition-colors disabled:opacity-40 disabled:pointer-events-none"
                      onClick={() => void onParseUrl(source)}
                      disabled={parseDisabled(source)}
                      title="Скачать HTML и сохранить текст в raw для последующей индексации"
                    >
                      <Download className="w-3.5 h-3.5 shrink-0" />
                      Спарсить
                    </button>
                  )}
                  {onDelete ? (
                    <button
                      type="button"
                      className="p-2 text-stone-500 hover:text-red-400 transition-colors"
                      onClick={() => handleDeleteClick(source)}
                      title="Удалить"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  ) : (
                    <span className="text-stone-600 text-xs">—</span>
                  )}
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};
