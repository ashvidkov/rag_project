import { useRef, useState } from 'react';
import { Button } from '../common/Button';
import { Input } from '../common/Input';
import { Upload, Link as LinkIcon, X } from 'lucide-react';

interface UploadSourceDialogProps {
  onUploadFile: (file: File) => Promise<void>;
  onAddUrl: (url: string) => Promise<void>;
}

export const UploadSourceDialog = ({ onUploadFile, onAddUrl }: UploadSourceDialogProps) => {
  const [isOpen, setIsOpen] = useState(false);
  const [url, setUrl] = useState('');
  const [urlError, setUrlError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'file' | 'url'>('file');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [isUrlSubmitting, setIsUrlSubmitting] = useState(false);
  const [isDragOver, setIsDragOver] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const closeDialog = () => {
    setIsOpen(false);
    setSelectedFile(null);
    setIsDragOver(false);
    setUrl('');
    setUrlError(null);
  };

  const handleFileSelect = (file: File | null) => {
    if (!file) return;
    setSelectedFile(file);
  };

  const handleUpload = async () => {
    if (!selectedFile || isUploading) return;
    setIsUploading(true);
    try {
      await onUploadFile(selectedFile);
      closeDialog();
    } finally {
      setIsUploading(false);
    }
  };

  const openFilePicker = () => {
    inputRef.current?.click();
  };

  const handleAddUrl = async () => {
    const trimmed = url.trim();
    if (!trimmed) return;

    try {
      const u = new URL(trimmed);
      if (u.protocol !== 'http:' && u.protocol !== 'https:') {
        setUrlError('Укажите ссылку с протоколом http:// или https://');
        return;
      }
    } catch {
      setUrlError('Некорректный URL');
      return;
    }

    setUrlError(null);
    setIsUrlSubmitting(true);
    try {
      await onAddUrl(trimmed);
      closeDialog();
    } catch {
      /* ошибка показывается в родительском баннере */
    } finally {
      setIsUrlSubmitting(false);
    }
  };

  if (!isOpen) {
    return (
      <Button onClick={() => setIsOpen(true)} variant="primary">
        <Upload className="w-4 h-4 mr-2" />
        Добавить источник
      </Button>
    );
  }

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="bg-stone-900 border border-stone-800 rounded-2xl w-full max-w-md shadow-2xl animate-in zoom-in-95 duration-200">
        <div className="flex items-center justify-between p-6 border-b border-stone-800">
          <h3 className="text-lg font-bold">Новый источник знаний</h3>
          <button type="button" onClick={() => closeDialog()} className="text-stone-500 hover:text-stone-100">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-6">
          <div className="flex p-1 bg-stone-950 rounded-lg">
            <button
              type="button"
              onClick={() => setActiveTab('file')}
              className={`flex-1 py-2 text-sm font-medium rounded-md transition-all ${
                activeTab === 'file'
                  ? 'bg-stone-800 text-stone-100 shadow-sm'
                  : 'text-stone-500 hover:text-stone-300'
              }`}
            >
              Файл
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('url')}
              className={`flex-1 py-2 text-sm font-medium rounded-md transition-all ${
                activeTab === 'url'
                  ? 'bg-stone-800 text-stone-100 shadow-sm'
                  : 'text-stone-500 hover:text-stone-300'
              }`}
            >
              URL
            </button>
          </div>

          {activeTab === 'file' ? (
            <div className="space-y-4">
              <input
                ref={inputRef}
                type="file"
                className="hidden"
                onChange={(e) => handleFileSelect(e.target.files?.[0] ?? null)}
              />
              <div
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    openFilePicker();
                  }
                }}
                className={`border-2 border-dashed rounded-xl p-8 flex flex-col items-center justify-center text-center space-y-3 transition-colors cursor-pointer group ${
                  isDragOver
                    ? 'border-orange-500/80 bg-orange-500/10'
                    : 'border-stone-800 hover:border-orange-500/50'
                }`}
                onClick={openFilePicker}
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragOver(true);
                }}
                onDragLeave={(e) => {
                  e.preventDefault();
                  setIsDragOver(false);
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  setIsDragOver(false);
                  const file = e.dataTransfer.files?.[0];
                  handleFileSelect(file ?? null);
                }}
              >
                <div className="w-12 h-12 rounded-full bg-stone-800 flex items-center justify-center text-stone-500 group-hover:text-orange-500 transition-colors">
                  <Upload className="w-6 h-6" />
                </div>
                <div>
                  <p className="text-sm font-medium">
                    {selectedFile
                      ? `Выбран файл: ${selectedFile.name}`
                      : 'Перетащите файл сюда или нажмите для выбора'}
                  </p>
                  <p className="text-xs text-stone-500 mt-1">
                    CSV, PDF, Markdown и другие файлы для каталога
                  </p>
                </div>
              </div>
              <div className="flex justify-end">
                <Button onClick={handleUpload} disabled={!selectedFile || isUploading} isLoading={isUploading}>
                  Загрузить
                </Button>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="space-y-2">
                <label className="text-xs font-medium text-stone-400 uppercase tracking-wider">
                  Ссылка на ресурс
                </label>
                <div className="flex gap-2">
                  <Input
                    placeholder="https://example.com/docs"
                    value={url}
                    onChange={(e) => {
                      setUrl(e.target.value);
                      setUrlError(null);
                    }}
                  />
                </div>
                {urlError && <p className="text-xs text-red-400">{urlError}</p>}
              </div>
              <Button
                className="w-full"
                onClick={handleAddUrl}
                disabled={!url.trim() || isUrlSubmitting}
                isLoading={isUrlSubmitting}
              >
                <LinkIcon className="w-4 h-4 mr-2" />
                Добавить ссылку
              </Button>
              <p className="text-[10px] text-stone-500 text-center">
                URL сохраняется в списке. Парсинг запускается отдельно кнопкой «Спарсить» в таблице.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
