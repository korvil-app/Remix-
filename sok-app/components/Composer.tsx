import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AppWindow,
  Box,
  Code2,
  Compass,
  FileText,
  Film,
  Globe,
  History,
  Image as ImageIcon,
  Layout,
  Mic,
  MicOff,
  Music,
  Paperclip,
  PlugZap,
  Presentation,
  Radio,
  RefreshCw,
  ScanLine,
  Send,
  Sparkles,
  Table,
  Undo2,
  UploadCloud,
  Wrench,
  X,
} from 'lucide-react';
import { SOK_CONNECTORS } from '../../sok/connectors';
import { analyzeForgeSemanticCommand } from '../../sok/index';
import type { SokAttachment, SokDynamicTool, SokMode } from '../../sok/types';
import type { WakeState } from '../hooks/useSpeechAndVoice';

interface ComposerProps {
  input: string;
  onChangeInput: (val: string) => void;
  mode: SokMode;
  onChangeMode: (mode: SokMode) => void;
  attachment: SokAttachment | null;
  onAttach: (file: SokAttachment | null) => void;
  onSend: () => void;
  isGenerating: boolean;
  isListening: boolean;
  onToggleListen: () => void;
  isLiveActive: boolean;
  onToggleLive: () => void;
  liveTranscript: string;
  voiceError: string | null;
  wakeState?: WakeState;
  wakeTranscript?: string;
  onTriggerWake?: () => void;
  onOpenConnectors: () => void;
  onOpenScanner: () => void;
  onOpenPublishLink?: () => void;
  connectedConnectorsCount: number;
  onUpdateApp: () => void;
  onPublishApp: () => void;
  onPreviewPublish?: () => void;
  canUndo?: boolean;
  onUndo?: () => void;
  versionsCount?: number;
  onOpenVersions?: () => void;
  hasPendingUpdate: boolean;
  isPublishing: boolean;
  dynamicComposerTools?: SokDynamicTool[];
  onOpenDynamicTool?: (tool: SokDynamicTool) => void;
}

const MODE_BUTTONS: Array<{
  id: SokMode;
  label: string;
  icon: React.FC<{ className?: string }>;
}> = [
  { id: 'auto', label: 'Auto', icon: Sparkles },
  { id: 'search', label: 'Pesquisar', icon: Globe },
  { id: 'browse', label: 'Navegar', icon: Compass },
  { id: 'site', label: 'Site', icon: Layout },
  { id: 'app', label: 'App', icon: AppWindow },
  { id: 'game3d', label: '3D', icon: Box },
  { id: 'image', label: 'Imagem', icon: ImageIcon },
  { id: 'video', label: 'Vídeo', icon: Film },
  { id: 'music', label: 'Música', icon: Music },
  { id: 'slides', label: 'Slides', icon: Presentation },
  { id: 'sheet', label: 'Planilha', icon: Table },
  { id: 'doc', label: 'Doc/PDF', icon: FileText },
  { id: 'code', label: 'Código', icon: Code2 },
];

export const Composer: React.FC<ComposerProps> = ({
  input,
  onChangeInput,
  mode,
  onChangeMode,
  attachment,
  onAttach,
  onSend,
  isGenerating,
  isListening,
  onToggleListen,
  isLiveActive,
  onToggleLive,
  liveTranscript,
  voiceError,
  onOpenConnectors,
  onOpenScanner,
  onOpenPublishLink,
  connectedConnectorsCount,
  onUpdateApp,
  onPublishApp,
  onPreviewPublish,
  canUndo,
  onUndo,
  versionsCount = 0,
  onOpenVersions,
  hasPendingUpdate,
  isPublishing,
  dynamicComposerTools = [],
  onOpenDynamicTool,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const sendMenuWrapRef = useRef<HTMLDivElement | null>(null);
  const [emptyMenuOpen, setEmptyMenuOpen] = useState(false);

  const hasContent = Boolean(input.trim() || attachment);
  const forgeAnalysis = useMemo(
    () => (input.trim() ? analyzeForgeSemanticCommand(input) : null),
    [input]
  );

  useEffect(() => {
    if (hasContent && emptyMenuOpen) {
      setEmptyMenuOpen(false);
    }
  }, [hasContent, emptyMenuOpen]);

  useEffect(() => {
    if (!emptyMenuOpen) return;
    const handleOutside = (event: MouseEvent) => {
      if (sendMenuWrapRef.current && !sendMenuWrapRef.current.contains(event.target as Node)) {
        setEmptyMenuOpen(false);
      }
    };
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setEmptyMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, [emptyMenuOpen]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.type.startsWith('image/') || file.type.startsWith('audio/') || file.type.startsWith('video/')) {
      const reader = new FileReader();
      reader.onloadend = () => {
        const result = String(reader.result || '');
        const base64 = result.split(',')[1];
        onAttach({
          name: file.name,
          mimeType: file.type,
          dataBase64: base64,
        });
      };
      reader.readAsDataURL(file);
    } else {
      const reader = new FileReader();
      reader.onloadend = () => {
        onAttach({
          name: file.name,
          mimeType: file.type || 'text/plain',
          textContent: String(reader.result || ''),
        });
      };
      reader.readAsText(file);
    }
    e.target.value = '';
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      if ((input.trim() || attachment) && !isGenerating) {
        onSend();
      }
    }
  };

  return (
    <div className="px-3 sm:px-6 pb-3 sm:pb-5 pt-2 bg-gradient-to-t from-slate-50 via-slate-50 to-transparent dark:from-[#090D16] dark:via-[#090D16] pb-safe">
      <div className="max-w-3xl mx-auto space-y-2">
        {/* Live Voice or Microphone Error Status (Standby status is shown cleanly via ActiveKaiOrb) */}
        {(isLiveActive || voiceError) && (
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] px-3 py-2 flex items-center justify-between gap-2 text-xs">
            <span className={voiceError ? 'text-red-500' : 'text-blue-600 dark:text-blue-400 font-medium truncate'}>
              {voiceError ? voiceError : liveTranscript || 'Voz ao vivo conectada'}
            </span>
            {isLiveActive && (
              <button
                type="button"
                onClick={onToggleLive}
                className="px-2.5 py-1 rounded-lg bg-red-600 text-white font-medium cursor-pointer shrink-0"
              >
                Encerrar Voz
              </button>
            )}
          </div>
        )}

        {/* Mode Selector Bar + Prominent Yellow Salvar/Atualizar, SCANNER, Publicar & Ferramentas Diretas */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
          <button
            type="button"
            onClick={onUpdateApp}
            className="min-h-[36px] px-3 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer bg-amber-400 hover:bg-amber-300 text-slate-950 shadow-sm"
            title="Salvar e Atualizar tudo diretamente no K-AI APP (não precisa de GitHub)"
          >
            <RefreshCw className="w-3.5 h-3.5 shrink-0" />
            <span>Salvar / Atualizar APP</span>
            {hasPendingUpdate && (
              <span className="w-2 h-2 rounded-full bg-slate-950/75 shrink-0" />
            )}
          </button>

          <button
            type="button"
            onClick={onOpenScanner}
            className="min-h-[36px] px-3 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer bg-blue-600 hover:bg-blue-700 text-white shadow-sm"
            title="Abrir Scanner K-AI (Câmera, Vídeo ou Imagem com Pollinations)"
          >
            <ScanLine className="w-3.5 h-3.5 shrink-0" />
            <span>SCANNER</span>
          </button>

          <button
            type="button"
            onClick={() => (onOpenPublishLink ?? onPreviewPublish ?? onPublishApp)()}
            className="min-h-[36px] px-3 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm"
            title="Publicar no GitHub (quando conectado), ver link de instalação no celular e gerar APK"
          >
            <UploadCloud className="w-3.5 h-3.5 shrink-0" />
            <span>Publicar</span>
            {hasPendingUpdate && (
              <span className="w-2 h-2 rounded-full bg-amber-300 shrink-0" />
            )}
          </button>

          <button
            type="button"
            onClick={onOpenConnectors}
            className="min-h-[36px] px-3 rounded-xl text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 hover:border-blue-600/60"
            title="Abrir Conectores oficiais (GitHub, Google, Drive, Firebase...)"
          >
            <PlugZap className="w-3.5 h-3.5 text-blue-600 shrink-0" />
            <span>Conectores</span>
            {connectedConnectorsCount > 0 && (
              <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" />
            )}
          </button>

          {dynamicComposerTools.map((tool) => (
            <button
              key={tool.id}
              type="button"
              onClick={() => onOpenDynamicTool?.(tool)}
              className="min-h-[36px] px-3 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer bg-indigo-600/15 border border-indigo-500/40 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-600/25"
              title={`${tool.name} — ${tool.description}`}
            >
              <Wrench className="w-3.5 h-3.5 shrink-0" />
              <span>{tool.buttonLabel || tool.name}</span>
            </button>
          ))}

          {MODE_BUTTONS.map((m) => {
            const Icon = m.icon;
            const active = mode === m.id;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => onChangeMode(m.id)}
                className={`min-h-[36px] px-3 rounded-xl text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  active
                    ? 'bg-blue-600 text-white'
                    : 'bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:border-blue-600/50'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span>{m.label}</span>
              </button>
            );
          })}
        </div>

        {/* Main Input Box */}
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] shadow-sm p-2 sm:p-2.5 space-y-2">
          {attachment && (
            <div className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-900 text-xs text-slate-700 dark:text-slate-300">
              <span className="truncate">Anexo: {attachment.name}</span>
              <button
                type="button"
                onClick={() => onAttach(null)}
                className="min-w-[28px] min-h-[28px] rounded-md flex items-center justify-center hover:bg-slate-200 dark:hover:bg-slate-800 cursor-pointer"
                aria-label="Remover anexo"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {forgeAnalysis?.hasCreateCommand && (
            <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-1.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-[11px]">
              <div className="flex flex-wrap items-center gap-1 text-slate-800 dark:text-slate-100">
                <span className="font-mono text-[10px] font-bold uppercase text-amber-700 dark:text-amber-300 mr-1">
                  Forge:
                </span>
                {forgeAnalysis.highlightedSegments.map((seg, i) =>
                  seg.isCreateKeyword ? (
                    <strong
                      key={i}
                      className="px-1.5 py-0.2 rounded bg-amber-400/30 text-amber-900 dark:text-amber-200 font-extrabold"
                    >
                      {seg.text}
                    </strong>
                  ) : (
                    <span key={i}>{seg.text}</span>
                  )
                )}
              </div>
              <span className="text-[10px] text-amber-800 dark:text-amber-300 font-mono">
                {forgeAnalysis.grammaticalPerson}
                {forgeAnalysis.stateOrThemeTerms.length > 0
                  ? ` · tema/estado: ${forgeAnalysis.stateOrThemeTerms.join(', ')}`
                  : ''}
                {` → ${forgeAnalysis.recipientTarget}`}
              </span>
            </div>
          )}

          <div className="flex items-end gap-1.5 sm:gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*,audio/*,video/*,.txt,.md,.json,.ts,.tsx,.js,.html,.css,.py,.csv"
              onChange={handleFileChange}
              className="hidden"
            />

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0 cursor-pointer"
              title="Anexar foto, print, áudio, vídeo ou código"
              aria-label="Anexar arquivo"
            >
              <Paperclip className="w-5 h-5" />
            </button>

            <textarea
              rows={1}
              value={input}
              onChange={(e) => onChangeInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder='Diga "Kai, cria um editor de vídeos" ou peça site, 3D, música, loja PayPal...'
              className="flex-1 min-w-0 max-h-36 resize-none bg-transparent py-2.5 px-1 text-sm sm:text-base text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none"
            />

            <button
              type="button"
              onClick={onToggleListen}
              className={`min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center transition-colors shrink-0 cursor-pointer ${
                isListening
                  ? 'bg-red-600 text-white'
                  : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
              title={isListening ? 'Parar ditado fiel' : 'Falar para transcrever exatamente'}
              aria-label="Falar para escrever"
            >
              {isListening ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
            </button>

            <button
              type="button"
              onClick={onToggleLive}
              className={`min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center transition-colors shrink-0 cursor-pointer ${
                isLiveActive
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
              title="Conversa por voz em tempo real (Jarvis)"
              aria-label="Conversa por voz em tempo real"
            >
              <Radio className="w-5 h-5" />
            </button>

            <div ref={sendMenuWrapRef} className="relative shrink-0">
              {emptyMenuOpen && !hasContent && (
                <div
                  role="menu"
                  aria-label="Opções rápidas do K-AI APP"
                  className="absolute right-0 bottom-13 z-40 w-72 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111827] shadow-2xl p-1.5 space-y-1"
                >
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setEmptyMenuOpen(false);
                      onUpdateApp();
                    }}
                    className="w-full px-3 py-2.5 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 text-left flex items-start gap-2.5 transition-colors cursor-pointer"
                  >
                    <RefreshCw className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2 text-xs font-semibold text-slate-900 dark:text-white">
                        <span>Atualizar</span>
                        {hasPendingUpdate && (
                          <span className="text-[10px] font-medium text-amber-600 dark:text-amber-400">
                            Salvo
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug mt-0.5">
                        Salvar tudo desde a última publicação no APP, sem publicar ainda.
                      </p>
                    </div>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    disabled={isPublishing}
                    onClick={() => {
                      setEmptyMenuOpen(false);
                      (onPreviewPublish ?? onPublishApp)();
                    }}
                    className="w-full px-3 py-2.5 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-60 text-left flex items-start gap-2.5 transition-colors cursor-pointer"
                  >
                    <UploadCloud className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2 text-xs font-semibold text-slate-900 dark:text-white">
                        <span>{isPublishing ? 'Publicando...' : 'Prévia e Publicar'}</span>
                        {hasPendingUpdate && !isPublishing && (
                          <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" />
                        )}
                      </div>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug mt-0.5">
                        Ver o que muda no K-AI APP e S.O.K antes de aprovar o Commit &amp; Push.
                      </p>
                    </div>
                  </button>

                  {canUndo && onUndo && (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setEmptyMenuOpen(false);
                        onUndo();
                      }}
                      className="w-full px-3 py-2.5 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 text-left flex items-start gap-2.5 transition-colors cursor-pointer"
                    >
                      <Undo2 className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-semibold text-slate-900 dark:text-white">
                          Desfazer última ação
                        </div>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug mt-0.5">
                          Volta imediatamente ao estado bom anterior.
                        </p>
                      </div>
                    </button>
                  )}

                  {onOpenVersions && (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setEmptyMenuOpen(false);
                        onOpenVersions();
                      }}
                      className="w-full px-3 py-2.5 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 text-left flex items-start gap-2.5 transition-colors cursor-pointer"
                    >
                      <History className="w-4 h-4 text-sky-500 shrink-0 mt-0.5" />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2 text-xs font-semibold text-slate-900 dark:text-white">
                          <span>Histórico de Versões</span>
                          <span className="text-[10px] font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                            {versionsCount}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug mt-0.5">
                          Versão 1, 2, 3 com data e hora para restaurar quando quiser.
                        </p>
                      </div>
                    </button>
                  )}

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setEmptyMenuOpen(false);
                      onOpenConnectors();
                    }}
                    className="w-full px-3 py-2.5 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 text-left flex items-start gap-2.5 transition-colors cursor-pointer"
                  >
                    <PlugZap className="w-4 h-4 text-violet-600 shrink-0 mt-0.5" />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2 text-xs font-semibold text-slate-900 dark:text-white">
                        <span>Conectores</span>
                        <span className="text-[10px] font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                          {connectedConnectorsCount}/{SOK_CONNECTORS.length}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug mt-0.5">
                        GitHub, Google, Drive, Firebase, Supabase, WhatsApp e mais.
                      </p>
                    </div>
                  </button>
                </div>
              )}

              <button
                type="button"
                onClick={() => {
                  if (hasContent) {
                    if (!isGenerating) onSend();
                  } else {
                    setEmptyMenuOpen((prev) => !prev);
                  }
                }}
                disabled={hasContent && isGenerating}
                className="relative min-w-[44px] min-h-[44px] px-3.5 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-40 disabled:pointer-events-none text-white flex items-center justify-center transition-colors shrink-0 cursor-pointer"
                title={
                  hasContent
                    ? 'Enviar para K-AI'
                    : 'Sem texto: abrir opções (Atualizar, Publicar, Conectores)'
                }
                aria-label={
                  hasContent
                    ? 'Enviar mensagem'
                    : 'Abrir opções Atualizar, Publicar e Conectores'
                }
                aria-expanded={!hasContent ? emptyMenuOpen : undefined}
              >
                <Send className="w-4 h-4" />
                {!hasContent && hasPendingUpdate && (
                  <span
                    className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-amber-400 border-2 border-white dark:border-[#111827]"
                    aria-hidden="true"
                  />
                )}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
