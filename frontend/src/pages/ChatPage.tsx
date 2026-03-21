import { useState, useCallback, useRef, useEffect } from 'react';
import { ChatWindow } from '../components/chat/ChatWindow';
import { QuickActionsBar } from '../components/chat/QuickActionsBar';
import { ChatMessage } from '../types/chat';
import { sendChatMessage } from '../api/chatApi';
import { transcribeChunk } from '../api/audioApi';
import { getOrCreateSessionId } from '../lib/session';
import { Button } from '../components/common/Button';
import { Textarea } from '../components/common/Textarea';
import { Send, Mic, Square } from 'lucide-react';
import { cn } from '../lib/utils';

const CHUNK_INTERVAL_MS = 2500;
const MIN_BLOB_INTERVAL = 1200;
const MIN_BLOB_FINAL = 200;

export const ChatPage = () => {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [inputText, setInputText] = useState('');
  const [sessionId] = useState<string>(() => getOrCreateSessionId());
  const [isSending, setIsSending] = useState(false);
  const sendingRef = useRef(false);
  const [recording, setRecording] = useState(false);

  const inputTextRef = useRef(inputText);
  const prefixRef = useRef('');
  const chunksRef = useRef<Blob[]>([]);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const mimeRef = useRef('audio/webm');

  useEffect(() => {
    inputTextRef.current = inputText;
  }, [inputText]);

  const stopMedia = useCallback(() => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    recorderRef.current = null;
    chunksRef.current = [];
  }, []);

  useEffect(() => () => stopMedia(), [stopMedia]);

  const handleSendMessage = useCallback(async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || sendingRef.current) return;
    sendingRef.current = true;

    const userMessage: ChatMessage = {
      id: Date.now().toString(),
      role: 'user',
      type: 'text',
      text: trimmed,
      createdAt: new Date().toISOString()
    };

    setMessages(prev => [...prev, userMessage]);
    setInputText('');
    setIsSending(true);

    try {
      const resp = await sendChatMessage({
        sessionId,
        message: trimmed,
        topK: 7,
      });

      const assistantMessage: ChatMessage = {
        id: `${Date.now()}-a`,
        role: 'assistant',
        type: 'text',
        text: resp.reply,
        createdAt: new Date().toISOString(),
      };
      setMessages(prev => [...prev, assistantMessage]);
    } catch (error) {
      console.error('Failed to send message:', error);
      const errMsg: ChatMessage = {
        id: `${Date.now()}-err`,
        role: 'assistant',
        type: 'text',
        text: 'Произошла ошибка при обращении к серверу. Попробуйте ещё раз.',
        createdAt: new Date().toISOString(),
      };
      setMessages(prev => [...prev, errMsg]);
    } finally {
      sendingRef.current = false;
      setIsSending(false);
    }
  }, [sessionId]);

  const startRecording = useCallback(async () => {
    prefixRef.current = inputTextRef.current.trimEnd();
    chunksRef.current = [];

    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch {
      setInputText((prev) =>
        prev ? `${prev}\n[Не удалось получить доступ к микрофону]` : '[Не удалось получить доступ к микрофону]'
      );
      return;
    }

    streamRef.current = stream;

    const mime =
      MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
        ? 'audio/webm;codecs=opus'
        : MediaRecorder.isTypeSupported('audio/webm')
          ? 'audio/webm'
          : '';

    const recorder = mime
      ? new MediaRecorder(stream, { mimeType: mime })
      : new MediaRecorder(stream);

    mimeRef.current = recorder.mimeType || 'audio/webm';

    recorder.ondataavailable = (e) => {
      if (e.data.size > 0) {
        chunksRef.current.push(e.data);
      }
    };

    recorder.start(250);
    recorderRef.current = recorder;
    setRecording(true);

    intervalRef.current = setInterval(async () => {
      const rec = recorderRef.current;
      if (!rec || rec.state !== 'recording') return;
      const blob = new Blob(chunksRef.current, { type: mimeRef.current });
      if (blob.size < MIN_BLOB_INTERVAL) return;
      try {
        const r = await transcribeChunk(blob, false);
        const t = r.text.trim();
        if (t) {
          const p = prefixRef.current;
          setInputText(p + (p && t ? ' ' : '') + t);
        }
      } catch {
        /* не спамим консоль содержимым */
      }
    }, CHUNK_INTERVAL_MS);
  }, []);

  const stopRecording = useCallback(() => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }

    const recorder = recorderRef.current;
    if (!recorder || recorder.state === 'inactive') {
      stopMedia();
      setRecording(false);
      return;
    }

    recorder.onstop = async () => {
      const blob = new Blob(chunksRef.current, { type: mimeRef.current });
      recorderRef.current = null;
      chunksRef.current = [];

      try {
        if (blob.size >= MIN_BLOB_FINAL) {
          const r = await transcribeChunk(blob, true);
          const t = r.text.trim();
          const p = prefixRef.current;
          setInputText(p + (p && t ? ' ' : '') + t);
        }
      } catch {
        /* ошибка финальной транскрибации — поле уже может содержать черновик с интервалов */
      }

      streamRef.current?.getTracks().forEach((tr) => tr.stop());
      streamRef.current = null;
      setRecording(false);
    };

    recorder.stop();
  }, [stopMedia]);

  const handleToggleRecording = useCallback(() => {
    if (!recording) {
      void startRecording();
    } else {
      stopRecording();
    }
  }, [recording, startRecording, stopRecording]);

  return (
    <div className="flex-1 flex flex-col max-w-5xl mx-auto w-full bg-stone-900/20 border-x border-stone-800 shadow-2xl">
      <ChatWindow messages={messages} isTyping={isSending} />
      
      <div className="mt-auto">
        <QuickActionsBar onAction={(text) => setInputText(text)} />
        
        <div className="p-4 bg-stone-950/80 backdrop-blur-xl border-t border-stone-800">
          <div className="flex items-end gap-3 bg-stone-900/50 p-2 rounded-2xl border border-stone-700 focus-within:border-orange-500/50 transition-colors">
            <Textarea
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              placeholder="Спросите о материалах, расчете или монтаже..."
              readOnly={recording}
              className="border-none bg-transparent focus-visible:ring-0 focus-visible:ring-offset-0 min-h-[44px] max-h-32 py-3 font-normal read-only:opacity-95"
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  if (!isSending && !recording) {
                    handleSendMessage(inputText);
                  }
                }
              }}
            />
            <div className="flex gap-2 mb-1 mr-1">
              <Button
                size="icon"
                variant={recording ? 'primary' : 'ghost'}
                className={cn(
                  "h-9 w-9 shrink-0 rounded-xl transition-all duration-300",
                  recording ? "bg-orange-500 hover:bg-orange-600 text-white animate-pulse" : "text-stone-400 hover:text-stone-100"
                )}
                onClick={handleToggleRecording}
                disabled={isSending}
                title={recording ? 'Остановить запись' : 'Начать голосовой ввод'}
              >
                {recording ? <Square className="w-4 h-4" /> : <Mic className="w-5 h-5" />}
              </Button>
              <Button
                size="icon"
                className="h-9 w-9 shrink-0 rounded-xl"
                onClick={() => handleSendMessage(inputText)}
                disabled={!inputText.trim() || isSending || recording}
              >
                <Send className="w-4 h-4" />
              </Button>
            </div>
          </div>
          {recording && (
            <p className="text-[10px] text-orange-400/90 text-center mt-2 font-medium">
              Идёт запись… Текст обновляется по мере распознавания. Нажмите квадрат, чтобы остановить.
            </p>
          )}
          <p className="text-[10px] text-stone-500 text-center mt-2 uppercase tracking-widest font-semibold opacity-50">
            Фасадный ИИ-консультант может ошибаться. Проверяйте важную информацию.
          </p>
        </div>
      </div>
    </div>
  );
};
