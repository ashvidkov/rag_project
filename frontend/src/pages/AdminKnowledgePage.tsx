import { useState, useEffect, useMemo, useCallback } from 'react';
import { KnowledgeSource } from '../types/knowledge';
import {
  fetchKnowledgeSources,
  deleteKnowledgeSource,
  postReindexAll,
  uploadSource,
  createUrlSource,
  parseUrlSource,
  formatBytes,
  type KnowledgeSourceDto,
} from '../api/knowledgeApi';
import { SourcesTable } from '../components/knowledge/SourcesTable';
import { UploadSourceDialog } from '../components/knowledge/UploadSourceDialog';
import { ReindexButton } from '../components/knowledge/ReindexButton';
import { Badge } from '../components/common/Badge';
import { Database, Info } from 'lucide-react';

function mapDtoToSource(d: KnowledgeSourceDto): KnowledgeSource {
  const isUrl = d.kind === 'url';
  const hasSize = d.size_bytes > 0;
  return {
    id: d.id,
    kind: d.kind,
    type: d.source_type,
    name: d.name,
    size: hasSize ? formatBytes(d.size_bytes) : isUrl ? '—' : formatBytes(d.size_bytes),
    sizeBytes: d.size_bytes,
    status:
      isUrl
        ? d.parse_status === 'parsed'
          ? 'Готов'
          : 'Требуется индексировать'
        : 'Готов',
    createdAt: d.modified_at,
    relativePath: d.relative_path ? d.relative_path.replace(/\\/g, '/') : undefined,
    sourceUrl: d.url,
    parseStatus: d.parse_status,
    parseError: d.parse_error,
  };
}

export const AdminKnowledgePage = () => {
  const [sources, setSources] = useState<KnowledgeSource[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [infoBanner, setInfoBanner] = useState<string | null>(null);
  const [lastIndexedCount, setLastIndexedCount] = useState<number | null>(null);
  const [parsingIds, setParsingIds] = useState<Set<string>>(() => new Set());

  const loadSources = useCallback(async () => {
    setLoadError(null);
    setIsLoading(true);
    try {
      const list = await fetchKnowledgeSources();
      setSources(list.map(mapDtoToSource));
    } catch (e) {
      setLoadError(
        e instanceof Error ? e.message : 'Не удалось загрузить список источников',
      );
      setSources([]);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadSources();
  }, [loadSources]);

  const handleUploadFile = async (file: File) => {
    setActionError(null);
    setInfoBanner(null);
    try {
      const uploaded = await uploadSource(file);
      setInfoBanner(`Файл загружен: ${uploaded.name}`);
      await loadSources();
    } catch (e) {
      setActionError(
        e instanceof Error ? e.message : 'Не удалось загрузить файл',
      );
    }
  };

  const handleAddUrl = async (url: string) => {
    setActionError(null);
    setInfoBanner(null);
    try {
      const created = await createUrlSource(url);
      setInfoBanner(`URL добавлен: ${created.name}`);
      await loadSources();
    } catch (e) {
      setActionError(
        e instanceof Error ? e.message : 'Не удалось добавить URL',
      );
      throw e;
    }
  };

  const handleParseUrl = async (source: KnowledgeSource) => {
    if (source.kind !== 'url') return;
    const uid = source.id.startsWith('url:') ? source.id.slice(4) : source.id;
    setActionError(null);
    setInfoBanner(null);
    setParsingIds((prev) => new Set(prev).add(source.id));
    try {
      await parseUrlSource(uid);
      setInfoBanner('Парсинг запущен. Ждём завершения…');
      await loadSources();

      for (let i = 0; i < 24; i++) {
        await new Promise((r) => setTimeout(r, 1500));
        const list = await fetchKnowledgeSources();
        setSources(list.map(mapDtoToSource));
        const row = list.find((d) => d.id === `url:${uid}`);
        if (!row || row.parse_status !== 'in_progress') {
          break;
        }
      }
      setInfoBanner('Парсинг завершён или обновлён. При необходимости нажмите «Переиндексировать всё».');
    } catch (e) {
      setActionError(
        e instanceof Error ? e.message : 'Не удалось запустить парсинг',
      );
    } finally {
      setParsingIds((prev) => {
        const n = new Set(prev);
        n.delete(source.id);
        return n;
      });
    }
  };

  const handleReindex = async () => {
    setActionError(null);
    setInfoBanner(null);
    try {
      const r = await postReindexAll();
      setLastIndexedCount(r.indexed);
      setInfoBanner(`Переиндексировано фрагментов: ${r.indexed}.`);
      await loadSources();
    } catch (e) {
      setActionError(
        e instanceof Error ? e.message : 'Ошибка при переиндексации',
      );
    }
  };

  const handleDeleteSource = async (source: KnowledgeSource) => {
    setActionError(null);
    setInfoBanner(null);
    try {
      await deleteKnowledgeSource(source.id);
      await loadSources();
    } catch (e) {
      setActionError(
        e instanceof Error ? e.message : 'Не удалось удалить источник',
      );
    }
  };

  const totalBytes = useMemo(
    () => sources.reduce((acc, s) => acc + (s.sizeBytes ?? 0), 0),
    [sources],
  );

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      {(actionError || infoBanner) && (
        <div
          className={`rounded-xl border px-4 py-3 text-sm ${
            actionError
              ? 'border-red-500/40 bg-red-950/40 text-red-200'
              : 'border-emerald-500/30 bg-emerald-950/30 text-emerald-100'
          }`}
        >
          {actionError ?? infoBanner}
        </div>
      )}

      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight mb-2">База знаний (Фасадный ИИ)</h1>
          <p className="text-stone-400 font-normal">Управляйте источниками данных для обучения ИИ-консультанта.</p>
        </div>
        <div className="flex gap-3">
          <ReindexButton onReindex={handleReindex} />
          <UploadSourceDialog onUploadFile={handleUploadFile} onAddUrl={handleAddUrl} />
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          <div className="bg-stone-900/50 border border-stone-800 rounded-2xl p-6">
            <div className="flex items-center gap-3 mb-6">
              <Database className="w-5 h-5 text-orange-500" />
              <h2 className="text-lg font-semibold">Активные источники</h2>
            </div>
            {isLoading ? (
              <div className="h-64 flex flex-col items-center justify-center gap-2">
                <div className="animate-spin rounded-full h-8 w-8 border-2 border-orange-600 border-t-transparent" />
                <p className="text-sm text-stone-500">Загрузка списка…</p>
              </div>
            ) : loadError ? (
              <div className="rounded-xl border border-red-500/30 bg-red-950/20 px-4 py-6 text-center text-red-200 text-sm">
                {loadError}
                <div className="mt-4">
                  <button
                    type="button"
                    className="text-orange-400 hover:underline"
                    onClick={() => void loadSources()}
                  >
                    Повторить запрос
                  </button>
                </div>
              </div>
            ) : sources.length === 0 ? (
              <p className="text-stone-500 text-sm text-center py-12">
                Нет источников. Загрузите файл или добавьте URL.
              </p>
            ) : (
              <SourcesTable
                sources={sources}
                onDelete={handleDeleteSource}
                onParseUrl={handleParseUrl}
                parsingIds={parsingIds}
              />
            )}
          </div>
        </div>

        <div className="space-y-6">
          <div className="bg-orange-600/10 border border-orange-500/20 rounded-2xl p-6">
            <div className="flex items-center gap-3 mb-4 text-orange-500">
              <Info className="w-5 h-5" />
              <h3 className="font-semibold">Как это работает?</h3>
            </div>
            <div className="space-y-4 text-sm text-stone-300 leading-relaxed">
              <p>
                Система использует технологию <strong>RAG (Retrieval-Augmented Generation)</strong>.
                Ваши документы разбиваются на фрагменты и преобразуются в векторные представления.
              </p>
              <p>
                Когда пользователь задает вопрос, бот находит наиболее релевантные фрагменты в базе знаний
                и использует их для генерации точного ответа.
              </p>
              <div className="pt-2">
                <Badge variant="warning">Совет</Badge>
                <p className="mt-2 text-xs text-stone-500 italic">
                  Для URL после парсинга нажмите «Переиндексировать всё», чтобы векторная база подхватила текст.
                </p>
              </div>
            </div>
          </div>

          <div className="bg-stone-900/50 border border-stone-800 rounded-2xl p-6">
            <h3 className="font-semibold mb-4">Статистика базы</h3>
            <div className="space-y-3">
              <div className="flex justify-between text-sm">
                <span className="text-stone-500">Всего источников</span>
                <span className="font-mono text-orange-500">{sources.length}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-stone-500">Общий объём файлов</span>
                <span className="font-mono text-orange-500">
                  {sources.length ? formatBytes(totalBytes) : '—'}
                </span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-stone-500">Фрагментов при последней индексации</span>
                <span className="font-mono text-orange-500">
                  {lastIndexedCount !== null ? lastIndexedCount : '—'}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
