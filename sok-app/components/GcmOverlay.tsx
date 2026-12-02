import React, { useEffect, useRef, useState } from 'react';
import {
  BookOpen,
  ChevronRight,
  Copy,
  ExternalLink,
  FolderInput,
  Globe,
  Hand,
  Pencil,
  Printer,
  RotateCcw,
  Share2,
  SlidersHorizontal,
  Smartphone,
  Trash2,
  Volume2,
  X,
} from 'lucide-react';
import {
  GCM_COMMAND_META,
  GCM_GESTURE_DEFINITIONS,
  isHapticSupported,
  triggerGcmHaptic,
  type GcmCommandId,
  type GcmConfig,
  type GcmGestureId,
} from '../../sok/gcmConfig';
import type { GcmGestureMode, GcmPointer } from '../hooks/useHandGestures';
import { GcmGestureGuide, GestureHandDiagram } from './GcmGestureGuide';

export type GcmOverlayPanelMode = 'closed' | 'config' | 'guide';

export interface GcmContextTarget {
  x: number;
  y: number;
  label: string;
  kind: 'conversation' | 'folder' | 'creation' | 'message' | 'general';
  id?: string;
  textContent?: string;
}

export interface GcmRenameTarget {
  x: number;
  y: number;
  kind: 'conversation' | 'folder' | 'creation';
  id: string;
  currentName: string;
}

interface GcmOverlayProps {
  isActive: boolean;
  gestureMode: GcmGestureMode;
  statusMessage: string;
  pointer: GcmPointer;
  contextMenu: GcmContextTarget | null;
  onCloseContextMenu: () => void;
  onContextAction: (
    action: 'open' | 'edit' | 'share' | 'delete' | 'duplicate' | 'print' | 'publish' | 'speak' | 'move',
    target: GcmContextTarget
  ) => void;
  renameTarget: GcmRenameTarget | null;
  onSaveRename: (target: GcmRenameTarget, newName: string) => void;
  onCancelRename: () => void;
  onStopGcm: () => void;
  gcmConfig: GcmConfig;
  onUpdateGestureMapping: (gestureId: GcmGestureId, commandId: GcmCommandId) => void;
  onToggleHaptic: () => void;
  onResetGcmConfig: () => void;
  panelMode: GcmOverlayPanelMode;
  onPanelModeChange: (mode: GcmOverlayPanelMode) => void;
  onSpeak?: (text: string) => void;
  onSimulateCommand?: (cmd: GcmCommandId) => void;
}

const ALL_COMMANDS: GcmCommandId[] = [
  'click',
  'double_click_rename',
  'drag',
  'right_click',
  'scroll',
  'speak_help',
  'toggle_voice',
  'pointer_only',
  'none',
];

export const GcmOverlay: React.FC<GcmOverlayProps> = ({
  isActive,
  gestureMode,
  statusMessage,
  pointer,
  contextMenu,
  onCloseContextMenu,
  onContextAction,
  renameTarget,
  onSaveRename,
  onCancelRename,
  onStopGcm,
  gcmConfig,
  onUpdateGestureMapping,
  onToggleHaptic,
  onResetGcmConfig,
  panelMode,
  onPanelModeChange,
  onSpeak,
  onSimulateCommand,
}) => {
  const [showMore, setShowMore] = useState(false);
  const [draftName, setDraftName] = useState('');
  const [hapticTestNote, setHapticTestNote] = useState<string | null>(null);
  const renameInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setShowMore(false);
  }, [contextMenu]);

  useEffect(() => {
    if (renameTarget) {
      setDraftName(renameTarget.currentName);
      setTimeout(() => {
        renameInputRef.current?.focus();
        renameInputRef.current?.select();
      }, 40);
    }
  }, [renameTarget]);

  const commitRename = () => {
    if (!renameTarget) return;
    const trimmed = draftName.trim();
    if (trimmed && trimmed !== renameTarget.currentName) {
      onSaveRename(renameTarget, trimmed);
    } else {
      onCancelRename();
    }
  };

  const handleTestHaptic = () => {
    const ok = triggerGcmHaptic('double_click_rename', true);
    if (ok) {
      setHapticTestNote('Vibração executada no dispositivo.');
    } else if (!isHapticSupported()) {
      setHapticTestNote('Este navegador/aparelho não possui suporte a vibração.');
    } else {
      setHapticTestNote('Vibração enviada.');
    }
  };

  const menuLeft = contextMenu
    ? Math.max(12, Math.min(window.innerWidth - 250, contextMenu.x))
    : 12;
  const menuTop = contextMenu
    ? Math.max(12, Math.min(window.innerHeight - (showMore ? 380 : 240), contextMenu.y))
    : 12;

  return (
    <>
      {/* Status Banner when GCM is active or denied */}
      {(isActive || gestureMode === 'denied' || gestureMode === 'error') && statusMessage && (
        <div className="fixed top-16 right-4 z-50 max-w-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-white/95 dark:bg-[#0D1320]/95 backdrop-blur-md px-3 py-2 shadow-lg flex items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 min-w-0">
            <Hand className="w-4 h-4 text-blue-600 shrink-0" />
            <span className="text-slate-700 dark:text-slate-200 truncate">{statusMessage}</span>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => onPanelModeChange('guide')}
              className="min-w-[30px] min-h-[30px] px-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
              title="Abrir guia visual de gestos"
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Guia</span>
            </button>
            <button
              type="button"
              onClick={() => onPanelModeChange('config')}
              className="min-w-[30px] min-h-[30px] px-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
              title="Configurar comandos dos gestos"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Config</span>
            </button>
            {isActive && (
              <button
                type="button"
                onClick={onStopGcm}
                className="min-w-[30px] min-h-[30px] rounded-lg flex items-center justify-center text-slate-400 hover:text-red-500 cursor-pointer shrink-0"
                title="Desativar GCM"
                aria-label="Desativar GCM"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      )}

      {/* Floating Mouse-like Hand Pointer */}
      {isActive && pointer.visible && (
        <div
          aria-hidden="true"
          style={{
            transform: `translate3d(${pointer.x - 14}px, ${pointer.y - 14}px, 0)`,
          }}
          className="fixed top-0 left-0 z-[95] pointer-events-none transition-transform duration-75"
        >
          <div
            className={`w-7 h-7 rounded-full border-2 flex items-center justify-center shadow-lg ${
              gestureMode === 'dragging'
                ? 'border-amber-400 bg-amber-500/35 scale-90'
                : gestureMode === 'clicking'
                ? 'border-emerald-400 bg-emerald-500/40 scale-125'
                : gestureMode === 'double_click'
                ? 'border-purple-400 bg-purple-500/40 scale-125'
                : gestureMode === 'right_click'
                ? 'border-cyan-400 bg-cyan-500/40 scale-115'
                : 'border-blue-500 bg-blue-600/25'
            }`}
          >
            <div className="w-2 h-2 rounded-full bg-white shadow" />
          </div>
        </div>
      )}

      {/* Visual Configuration Panel & Interactive Gesture Guide */}
      {panelMode !== 'closed' && (
        <div className="fixed inset-0 z-[90] flex items-center justify-center p-3 sm:p-6 bg-black/60 backdrop-blur-sm">
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Gestos de Controle por Mão GCM"
            className="w-full max-w-4xl max-h-[90dvh] flex flex-col rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] shadow-2xl overflow-hidden"
          >
            {/* Header */}
            <div className="px-4 sm:px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="min-w-0">
                <h2 className="font-display text-base sm:text-lg font-bold text-slate-900 dark:text-white truncate">
                  Gestos de Controle por Mão (GCM)
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Aprenda os gestos visuais ou personalize quais comandos cada movimento executa.
                </p>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => onPanelModeChange('guide')}
                    className={`min-h-[36px] px-3 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                      panelMode === 'guide'
                        ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    Guia Visual
                  </button>
                  <button
                    type="button"
                    onClick={() => onPanelModeChange('config')}
                    className={`min-h-[36px] px-3 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                      panelMode === 'config'
                        ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    Configurar Gestos
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => onPanelModeChange('closed')}
                  className="min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer shrink-0"
                  aria-label="Fechar painel GCM"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Scrollable Body */}
            <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5">
              {panelMode === 'guide' ? (
                <GcmGestureGuide
                  config={gcmConfig}
                  activeGestureMode={gestureMode}
                  onSpeak={onSpeak}
                  onOpenConfig={() => onPanelModeChange('config')}
                  onSimulateCommand={onSimulateCommand}
                />
              ) : (
                <div className="space-y-5">
                  {/* Haptic Feedback & Reset Bar */}
                  <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B1120] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="space-y-1 min-w-0">
                      <div className="text-sm font-semibold text-slate-900 dark:text-white">
                        Feedback háptico (vibração do aparelho)
                      </div>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {isHapticSupported()
                          ? 'Vibra suavemente para confirmar clique, arrastar, edição e botão direito.'
                          : 'Este dispositivo não expõe motor de vibração; o retorno visual segue ativo.'}
                      </p>
                      {hapticTestNote && (
                        <div className="text-xs text-emerald-700 dark:text-emerald-300 font-medium">
                          {hapticTestNote}
                        </div>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={onToggleHaptic}
                        aria-pressed={gcmConfig.hapticEnabled}
                        className={`min-h-[44px] px-4 rounded-xl text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                          gcmConfig.hapticEnabled
                            ? 'bg-blue-600 hover:bg-blue-700 text-white'
                            : 'border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111827] text-slate-700 dark:text-slate-200'
                        }`}
                      >
                        {gcmConfig.hapticEnabled ? 'Vibração: Ativada' : 'Vibração: Desativada'}
                      </button>

                      <button
                        type="button"
                        onClick={handleTestHaptic}
                        className="min-h-[44px] px-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111827] hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <Smartphone className="w-4 h-4" />
                        <span>Testar</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          onResetGcmConfig();
                          setHapticTestNote('Configurações padrão restauradas.');
                        }}
                        className="min-h-[44px] px-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111827] hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <RotateCcw className="w-4 h-4" />
                        <span>Restaurar Padrão</span>
                      </button>
                    </div>
                  </div>

                  {/* Gesture-to-Command Visual Mapper */}
                  <div className="divide-y divide-slate-200 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden bg-white dark:bg-[#0B1120]">
                    {GCM_GESTURE_DEFINITIONS.map((gesture) => {
                      const currentCmd = gcmConfig.mappings[gesture.id];
                      const allowedCommands =
                        gesture.id === 'open_palm'
                          ? ALL_COMMANDS
                          : ALL_COMMANDS.filter((c) => c !== 'pointer_only');

                      return (
                        <div
                          key={gesture.id}
                          className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                        >
                          <div className="flex items-center gap-3.5 min-w-0">
                            <div className="w-12 h-12 rounded-xl bg-slate-100 dark:bg-slate-900 flex items-center justify-center shrink-0">
                              <GestureHandDiagram gestureId={gesture.id} size="sm" />
                            </div>
                            <div className="min-w-0">
                              <div className="text-sm font-semibold text-slate-900 dark:text-white">
                                {gesture.title}
                              </div>
                              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">
                                {gesture.howTo}
                              </p>
                            </div>
                          </div>

                          <div className="sm:w-64 shrink-0">
                            <label
                              htmlFor={`gcm-map-${gesture.id}`}
                              className="sr-only"
                            >
                              Comando para {gesture.title}
                            </label>
                            <select
                              id={`gcm-map-${gesture.id}`}
                              value={currentCmd}
                              onChange={(e) =>
                                onUpdateGestureMapping(
                                  gesture.id,
                                  e.target.value as GcmCommandId
                                )
                              }
                              className="w-full min-h-[44px] px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs sm:text-sm font-medium text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600 cursor-pointer"
                            >
                              {allowedCommands.map((cmdId) => (
                                <option key={cmdId} value={cmdId}>
                                  {GCM_COMMAND_META[cmdId].label}
                                </option>
                              ))}
                            </select>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Right-Click Flap Mini-Screen Context Menu */}
      {contextMenu && (
        <>
          <div
            className="fixed inset-0 z-[88]"
            onClick={onCloseContextMenu}
            aria-hidden="true"
          />
          <div
            role="menu"
            style={{ left: menuLeft, top: menuTop }}
            className="fixed z-[92] w-60 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111827] shadow-2xl p-1.5 space-y-1"
          >
            <div className="px-3 py-1.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                {contextMenu.label}
              </span>
              <button
                type="button"
                onClick={onCloseContextMenu}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            <button
              type="button"
              onClick={() => onContextAction('open', contextMenu)}
              className="w-full min-h-[38px] px-3 rounded-xl flex items-center gap-2.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-blue-600 hover:text-white cursor-pointer"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>Abrir</span>
            </button>

            <button
              type="button"
              onClick={() => onContextAction('edit', contextMenu)}
              className="w-full min-h-[38px] px-3 rounded-xl flex items-center gap-2.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-blue-600 hover:text-white cursor-pointer"
            >
              <Pencil className="w-3.5 h-3.5" />
              <span>Editar</span>
            </button>

            <button
              type="button"
              onClick={() => onContextAction('share', contextMenu)}
              className="w-full min-h-[38px] px-3 rounded-xl flex items-center gap-2.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-blue-600 hover:text-white cursor-pointer"
            >
              <Share2 className="w-3.5 h-3.5" />
              <span>Compartilhar</span>
            </button>

            <button
              type="button"
              onClick={() => onContextAction('delete', contextMenu)}
              className="w-full min-h-[38px] px-3 rounded-xl flex items-center gap-2.5 text-xs font-medium text-red-600 dark:text-red-400 hover:bg-red-600 hover:text-white cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Excluir</span>
            </button>

            <div className="pt-1 border-t border-slate-200 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setShowMore((m) => !m)}
                className="w-full min-h-[36px] px-3 rounded-xl flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <span>Mais opções</span>
                <ChevronRight className={`w-3.5 h-3.5 transition-transform ${showMore ? 'rotate-90' : ''}`} />
              </button>

              {showMore && (
                <div className="pt-1 space-y-1">
                  <button
                    type="button"
                    onClick={() => onContextAction('duplicate', contextMenu)}
                    className="w-full min-h-[36px] px-3 rounded-xl flex items-center gap-2.5 text-xs text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    <span>Copiar / Duplicar</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onContextAction('print', contextMenu)}
                    className="w-full min-h-[36px] px-3 rounded-xl flex items-center gap-2.5 text-xs text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    <span>Imprimir / PDF</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onContextAction('publish', contextMenu)}
                    className="w-full min-h-[36px] px-3 rounded-xl flex items-center gap-2.5 text-xs text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    <Globe className="w-3.5 h-3.5" />
                    <span>Publicar no GitHub</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onContextAction('speak', contextMenu)}
                    className="w-full min-h-[36px] px-3 rounded-xl flex items-center gap-2.5 text-xs text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    <Volume2 className="w-3.5 h-3.5" />
                    <span>Ouvir com K-AI</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onContextAction('move', contextMenu)}
                    className="w-full min-h-[36px] px-3 rounded-xl flex items-center gap-2.5 text-xs text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    <FolderInput className="w-3.5 h-3.5" />
                    <span>Mover de pasta</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </>
      )}

      {/* Double-Close Inline Name Editor (auto-focus opens mobile keyboard, saves on blur!) */}
      {renameTarget && (
        <div
          className="fixed inset-x-4 top-20 sm:inset-auto sm:w-80 z-[94] rounded-2xl border border-blue-500 bg-white dark:bg-[#111827] p-3.5 shadow-2xl space-y-2"
          style={
            typeof window !== 'undefined' && window.innerWidth >= 640
              ? {
                  left: Math.max(16, Math.min(window.innerWidth - 336, renameTarget.x - 120)),
                  top: Math.max(16, Math.min(window.innerHeight - 130, renameTarget.y)),
                }
              : undefined
          }
        >
          <div className="text-xs font-medium text-blue-600 dark:text-blue-400">
            Editar nome (salva automático ao clicar fora)
          </div>
          <input
            ref={renameInputRef}
            type="text"
            value={draftName}
            onChange={(e) => setDraftName(e.target.value)}
            onBlur={commitRename}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                commitRename();
              } else if (e.key === 'Escape') {
                e.preventDefault();
                onCancelRename();
              }
            }}
            maxLength={120}
            autoFocus
            className="w-full min-h-[44px] px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-600"
          />
        </div>
      )}
    </>
  );
};
