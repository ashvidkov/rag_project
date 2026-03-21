import { useState, useEffect, useCallback } from 'react';
import { Button } from '../components/common/Button';
import { Input } from '../components/common/Input';
import { Shield, Cpu, Loader2 } from 'lucide-react';
import { fetchAppSettings, saveAppSettings } from '../api/settingsApi';

/** Фактически поддерживается только OpenAI; остальные — заглушки UI. */
export type LlmProviderUiValue = 'openai_compatible' | 'gigachat' | 'local';

const LLM_PROVIDER_OPTIONS: {
  value: LlmProviderUiValue;
  label: string;
  disabled: boolean;
}[] = [
  { value: 'openai_compatible', label: 'OpenAI-совместимый', disabled: false },
  {
    value: 'gigachat',
    label: 'GigaChat (недоступно, требуется ключ GigaChat)',
    disabled: true,
  },
  {
    value: 'local',
    label: 'Local (недоступно, требуется GPU)',
    disabled: true,
  },
];

const CHAT_MODELS = ['gpt-4.1-mini', 'gpt-4o-mini', 'gpt-4o', 'gpt-5.1-mini'] as const;

/** Пустой плейсхолдер; реальный токен задаётся в настройках или через .env. */
const DEMO_TELEGRAM_TOKEN = '';

/** Маска: первые 4 + последние 4 символа, без логирования. */
export function maskSecret(value: string, headLen = 4, tailLen = 4): string {
  if (!value) return '';
  if (value.length <= headLen + tailLen) {
    return `${value.slice(0, 1)}${'·'.repeat(Math.max(8, value.length - 2))}${value.slice(-1)}`;
  }
  return `${value.slice(0, headLen)}${'·'.repeat(8)}${value.slice(-tailLen)}`;
}

export const AdminSettingsPage = () => {
  const [provider, setProvider] = useState<LlmProviderUiValue>('openai_compatible');
  const [chatModel, setChatModel] = useState<string>('gpt-4o-mini');
  const [llmApiKey, setLlmApiKey] = useState('');
  const [telegramToken, setTelegramToken] = useState<string>(DEMO_TELEGRAM_TOKEN);

  const [focusLlm, setFocusLlm] = useState(false);
  const [focusTg, setFocusTg] = useState(false);

  const [loadError, setLoadError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saveOk, setSaveOk] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoadError(null);
    setLoading(true);
    try {
      const d = await fetchAppSettings();
      setProvider((d.llm_provider as LlmProviderUiValue) || 'openai_compatible');
      setChatModel(d.llm_chat_model || 'gpt-4o-mini');
      setLlmApiKey(d.llm_api_key || '');
      setTelegramToken(
        d.telegram_bot_token && d.telegram_bot_token.trim() !== ''
          ? d.telegram_bot_token
          : DEMO_TELEGRAM_TOKEN,
      );
    } catch (e) {
      setLoadError(e instanceof Error ? e.message : 'Не удалось загрузить настройки');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const handleSave = async () => {
    setSaveError(null);
    setSaveOk(false);
    setSaving(true);
    try {
      await saveAppSettings({
        llm_provider: provider,
        llm_chat_model: chatModel,
        llm_api_key: llmApiKey,
        telegram_bot_token: telegramToken,
      });
      setSaveOk(true);
      window.setTimeout(() => setSaveOk(false), 4000);
    } catch (e) {
      setSaveError(e instanceof Error ? e.message : 'Ошибка сохранения');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-4xl space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div>
        <h1 className="text-3xl font-semibold tracking-tight mb-2">Настройки системы</h1>
        <p className="text-stone-400 font-normal">Конфигурация API и параметров безопасности ИИ-консультанта.</p>
      </div>

      {saveOk && (
        <div className="rounded-xl border border-emerald-500/40 bg-emerald-950/40 px-4 py-3 text-sm text-emerald-100">
          Настройки сохранены.
        </div>
      )}
      {saveError && (
        <div className="rounded-xl border border-red-500/40 bg-red-950/40 px-4 py-3 text-sm text-red-200">
          {saveError}
        </div>
      )}

      {loading ? (
        <div className="flex items-center gap-3 text-stone-400 py-12">
          <Loader2 className="w-6 h-6 animate-spin shrink-0" />
          Загрузка настроек…
        </div>
      ) : loadError ? (
        <div className="rounded-xl border border-red-500/30 bg-red-950/20 px-4 py-6 text-red-200 text-sm">
          {loadError}
          <button type="button" className="block mt-4 text-orange-400 hover:underline" onClick={() => void load()}>
            Повторить
          </button>
        </div>
      ) : (
        <>
          <div className="space-y-6">
            <div className="bg-stone-900/50 border border-stone-800 rounded-2xl p-6 space-y-6">
              <div className="flex items-center gap-3 text-orange-500">
                <Cpu className="w-5 h-5" />
                <h2 className="font-semibold">Модель (LLM)</h2>
              </div>

              <div className="space-y-4">
                <div className="space-y-2">
                  <label className="text-xs font-medium text-stone-500 uppercase tracking-wider">Провайдер</label>
                  <select
                    className="flex h-10 w-full rounded-lg border border-stone-700 bg-stone-950 px-3 py-2 text-sm text-stone-100 focus:outline-none focus:ring-2 focus:ring-orange-600"
                    value={provider}
                    onChange={(e) => {
                      const v = e.target.value as LlmProviderUiValue;
                      if (v === 'openai_compatible') setProvider(v);
                    }}
                    aria-label="Провайдер LLM"
                  >
                    {LLM_PROVIDER_OPTIONS.map((opt) => (
                      <option
                        key={opt.value}
                        value={opt.value}
                        disabled={opt.disabled}
                        title={
                          opt.disabled
                            ? 'Вариант пока недоступен. Сейчас используется только OpenAI-совместимый API.'
                            : undefined
                        }
                        className={opt.disabled ? 'text-stone-500 bg-stone-950' : undefined}
                      >
                        {opt.label}
                      </option>
                    ))}
                  </select>
                  <p className="text-[10px] text-stone-500">
                    Сейчас активен только провайдер OpenAI-совместимый; остальные пункты отображаются для ориентира.
                  </p>
                </div>

                <div className="space-y-2">
                  <label className="text-xs font-medium text-stone-500 uppercase tracking-wider">Модель</label>
                  <select
                    className="flex h-10 w-full rounded-lg border border-stone-700 bg-stone-950 px-3 py-2 text-sm text-stone-100 focus:outline-none focus:ring-2 focus:ring-orange-600"
                    value={chatModel}
                    onChange={(e) => setChatModel(e.target.value)}
                    aria-label="Модель chat"
                  >
                    {CHAT_MODELS.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                  <p className="text-[10px] text-stone-500">
                    Используется для запросов к chat completions (чат и RAG).
                  </p>
                </div>
              </div>
            </div>

            <div className="bg-stone-900/50 border border-stone-800 rounded-2xl p-6 space-y-6">
              <div className="flex items-center gap-3 text-orange-500">
                <Shield className="w-5 h-5" />
                <h2 className="font-semibold">Безопасность</h2>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                <div className="space-y-2">
                  <label className="text-xs font-medium text-stone-500 uppercase tracking-wider">API Key (LLM)</label>
                  {focusLlm ? (
                    <Input
                      type="password"
                      autoComplete="off"
                      value={llmApiKey}
                      onChange={(e) => setLlmApiKey(e.target.value)}
                      onBlur={() => setFocusLlm(false)}
                      className="font-mono text-sm"
                    />
                  ) : (
                    <Input
                      readOnly
                      value={llmApiKey ? maskSecret(llmApiKey) : ''}
                      placeholder="Нажмите для ввода ключа"
                      onFocus={() => setFocusLlm(true)}
                      className="font-mono text-sm text-stone-300 cursor-text"
                    />
                  )}
                </div>
                <div className="space-y-2">
                  <label className="text-xs font-medium text-stone-500 uppercase tracking-wider">Telegram Bot Token</label>
                  {focusTg ? (
                    <Input
                      type="password"
                      autoComplete="off"
                      value={telegramToken}
                      onChange={(e) => setTelegramToken(e.target.value)}
                      onBlur={() => setFocusTg(false)}
                      className="font-mono text-sm"
                    />
                  ) : (
                    <Input
                      readOnly
                      value={telegramToken ? maskSecret(telegramToken) : ''}
                      placeholder="Нажмите для ввода токена"
                      onFocus={() => setFocusTg(true)}
                      className="font-mono text-sm text-stone-300 cursor-text"
                    />
                  )}
                  <p className="text-[10px] text-stone-500 mt-1">
                    Токен для интеграции с Telegram-ботом. По умолчанию показан пример; замените на свой при необходимости.
                  </p>
                </div>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-4 pt-2">
            <Button
              type="button"
              variant="primary"
              onClick={() => void handleSave()}
              disabled={saving}
              isLoading={saving}
            >
              Сохранить настройки
            </Button>
          </div>
        </>
      )}
    </div>
  );
};
