import React, { useState } from 'react';
import {
  BookOpen,
  Cloud,
  FlaskConical,
  Folder as FolderIcon,
  FolderPlus,
  Hand,
  History,
  LogIn,
  LogOut,
  MessageSquare,
  Moon,
  PlugZap,
  Plus,
  Radio,
  Search,
  SlidersHorizontal,
  Sparkles,
  Sun,
  Trash2,
  Type,
  Undo2,
  UserCircle2,
  Volume2,
  Wrench,
  X,
} from 'lucide-react';
import { SOK_CONNECTORS } from '../../sok/connectors';
import { PWAInstallButton } from './PWAInstallButton';
import type { User } from 'firebase/auth';
import type { SokConversation, SokDynamicTool, SokFolder, SokUserSettings } from '../../sok/types';

interface SidebarProps {
  open: boolean;
  onClose: () => void;
  folders: SokFolder[];
  activeFolderId: string;
  onSelectFolder: (folderId: string) => void;
  onCreateFolder: (name: string) => void;
  conversations: SokConversation[];
  activeConversationId: string | null;
  onSelectConversation: (id: string) => void;
  onNewConversation: () => void;
  onDeleteConversation: (id: string) => void;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  settings: SokUserSettings;
  onToggleTheme: () => void;
  onToggleLargeText: () => void;
  onToggleWakeWord: () => void;
  gcmActive: boolean;
  onToggleGcm: () => void;
  onOpenGcmGuide?: () => void;
  onOpenGcmConfig?: () => void;
  onContextTarget?: (info: {
    x: number;
    y: number;
    label: string;
    kind: 'conversation' | 'folder';
    id: string;
  }) => void;
  onChangeEngine: (engine: SokUserSettings['enginePreference']) => void;
  onOpenTutorial: () => void;
  onOpenConnectors?: () => void;
  connectedConnectorsCount?: number;
  canUndo?: boolean;
  undoLabel?: string;
  onUndo?: () => void;
  versionsCount?: number;
  onOpenVersions?: () => void;
  onOpenBlogProfile?: () => void;
  onOpenTrinity?: () => void;
  onOpenLaboratory?: () => void;
  onOpenKaiSettings?: () => void;
  dynamicSidebarTools?: SokDynamicTool[];
  onOpenDynamicTool?: (tool: SokDynamicTool) => void;
  user: User | null;
  onSignIn: () => void;
  onSignOut: () => void;
  authLoading: boolean;
}

const ENGINE_OPTIONS: Array<{ id: SokUserSettings['enginePreference']; label: string }> = [
  { id: 'hybrid', label: 'Híbrido' },
  { id: 'pollinations', label: 'Pollinations' },
  { id: 'gemini', label: 'Gemini' },
  { id: 'groq', label: 'Groq' },
  { id: 'chatgpt', label: 'ChatGPT' },
  { id: 'kimi', label: 'Kimi' },
  { id: 'meta', label: 'Meta AI' },
];

export const Sidebar: React.FC<SidebarProps> = ({
  open,
  onClose,
  folders,
  activeFolderId,
  onSelectFolder,
  onCreateFolder,
  conversations,
  activeConversationId,
  onSelectConversation,
  onNewConversation,
  onDeleteConversation,
  searchQuery,
  onSearchChange,
  settings,
  onToggleTheme,
  onToggleLargeText,
  onToggleWakeWord,
  gcmActive,
  onToggleGcm,
  onOpenGcmGuide,
  onOpenGcmConfig,
  onContextTarget,
  onChangeEngine,
  onOpenTutorial,
  onOpenConnectors,
  connectedConnectorsCount = 0,
  canUndo,
  undoLabel,
  onUndo,
  versionsCount = 0,
  onOpenVersions,
  onOpenBlogProfile,
  onOpenTrinity,
  onOpenLaboratory,
  onOpenKaiSettings,
  dynamicSidebarTools = [],
  onOpenDynamicTool,
  user,
  onSignIn,
  onSignOut,
  authLoading,
}) => {
  const [creatingFolder, setCreatingFolder] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');

  const handleAddFolder = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newFolderName.trim();
    if (!trimmed) return;
    onCreateFolder(trimmed);
    setNewFolderName('');
    setCreatingFolder(false);
  };

  const filteredConversations = conversations.filter((c) => {
    const matchesFolder = activeFolderId === 'all' || c.folderId === activeFolderId;
    const q = searchQuery.trim().toLowerCase();
    const matchesSearch =
      !q ||
      c.title.toLowerCase().includes(q) ||
      c.preview.toLowerCase().includes(q);
    return matchesFolder && matchesSearch;
  });

  const sidebarContent = (
    <aside className="flex flex-col h-full w-72 bg-white dark:bg-[#0D1320] border-r border-slate-200 dark:border-slate-800/80 text-slate-900 dark:text-slate-100 select-none">
      {/* Top Brand + New Chat */}
      <div className="p-4 border-b border-slate-200 dark:border-slate-800/80 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <img
              src="/src/assets/images/sok_emblem_icon_1795740511535.jpg"
              alt="S.O.K"
              referrerPolicy="no-referrer"
              className="w-8 h-8 rounded-lg object-cover border border-slate-200 dark:border-slate-700 shrink-0"
            />
            <div className="min-w-0">
              <div className="font-display text-sm font-bold tracking-tight truncate">
                S.O.K · K-AI
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                Sistema Operacional Korvil
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="lg:hidden min-w-[40px] min-h-[40px] rounded-lg flex items-center justify-center text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            aria-label="Fechar menu"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <button
          type="button"
          onClick={() => {
            onNewConversation();
            onClose();
          }}
          className="w-full min-h-[44px] flex items-center justify-center gap-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium transition-colors cursor-pointer"
        >
          <Plus className="w-4 h-4 shrink-0" />
          <span>Nova conversa</span>
        </button>

        {onOpenTrinity && (
          <div className="space-y-1.5">
            <button
              type="button"
              onClick={() => {
                onOpenTrinity();
                onClose();
              }}
              className="w-full px-3 py-2.5 rounded-xl border border-blue-600/35 bg-blue-600/10 hover:bg-blue-600/15 text-left transition-colors cursor-pointer"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-slate-900 dark:text-white">
                  S.O.K · Trindade
                </span>
                <Sparkles className="w-3.5 h-3.5 text-blue-600 shrink-0" />
              </div>
              <div className="text-[11px] text-blue-700 dark:text-blue-300 font-medium mt-0.5">
                Trindade e Ideias (K-AI · K-B.D · K-O.R)
              </div>
            </button>
            {onOpenLaboratory && (
              <button
                type="button"
                onClick={() => {
                  onOpenLaboratory();
                  onClose();
                }}
                className="w-full min-h-[36px] px-3 rounded-xl border border-cyan-500/35 bg-cyan-500/10 hover:bg-cyan-500/20 flex items-center justify-between gap-2 text-xs font-semibold text-cyan-700 dark:text-cyan-300 transition-colors cursor-pointer"
              >
                <span className="flex items-center gap-2 truncate">
                  <FlaskConical className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">K-AI · Laboratório (3D &amp; Texto)</span>
                </span>
                <span className="text-[10px] font-mono opacity-80 shrink-0">Acima Cérebro</span>
              </button>
            )}
          </div>
        )}

        <div className="grid grid-cols-2 gap-1.5">
          {onUndo && (
            <button
              type="button"
              disabled={!canUndo}
              onClick={onUndo}
              className="min-h-[36px] px-2.5 rounded-xl border border-amber-500/40 bg-amber-500/10 hover:bg-amber-500/20 disabled:opacity-40 disabled:pointer-events-none text-amber-700 dark:text-amber-300 text-xs font-medium flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
              title={undoLabel || 'Desfazer última alteração'}
            >
              <Undo2 className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">Desfazer</span>
            </button>
          )}
          {onOpenVersions && (
            <button
              type="button"
              onClick={() => {
                onOpenVersions();
                onClose();
              }}
              className="min-h-[36px] px-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-medium flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
              title="Histórico de Versões (Versão 1, 2, 3...)"
            >
              <History className="w-3.5 h-3.5 text-blue-600 shrink-0" />
              <span className="truncate">Versões ({versionsCount})</span>
            </button>
          )}
        </div>

        {/* Search Input */}
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Buscar conversas e pastas..."
            aria-label="Buscar conversas e pastas"
            className="w-full min-h-[40px] pl-9 pr-3 rounded-xl bg-slate-100 dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600/40"
          />
        </div>
      </div>

      {/* Scrollable Folders, Positioned Tools & History */}
      <div className="flex-1 overflow-y-auto p-3 space-y-5">
        {dynamicSidebarTools.length > 0 && (
          <div className="space-y-1.5">
            <div className="px-2 text-xs font-semibold text-indigo-600 dark:text-indigo-400">
              Ferramentas no Menu
            </div>
            <div className="space-y-1">
              {dynamicSidebarTools.map((tool) => (
                <button
                  key={tool.id}
                  type="button"
                  onClick={() => {
                    onOpenDynamicTool?.(tool);
                    onClose();
                  }}
                  className="w-full min-h-[38px] px-2.5 rounded-xl border border-indigo-500/30 bg-indigo-500/10 hover:bg-indigo-500/20 flex items-center gap-2 text-xs font-semibold text-indigo-700 dark:text-indigo-300 cursor-pointer"
                >
                  <Wrench className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{tool.buttonLabel || tool.name}</span>
                </button>
              ))}
            </div>
          </div>
        )}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between px-2">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              Pastas
            </span>
            <button
              type="button"
              onClick={() => setCreatingFolder((v) => !v)}
              className="min-w-[32px] min-h-[32px] rounded-lg flex items-center justify-center text-slate-500 hover:text-blue-600 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              title="Criar nova pasta"
              aria-label="Criar nova pasta"
            >
              <FolderPlus className="w-4 h-4" />
            </button>
          </div>

          {creatingFolder && (
            <form onSubmit={handleAddFolder} className="px-1 pb-1 flex gap-1.5">
              <input
                type="text"
                value={newFolderName}
                onChange={(e) => setNewFolderName(e.target.value)}
                placeholder="Nome da pasta"
                maxLength={40}
                autoFocus
                className="flex-1 min-w-0 min-h-[36px] px-2.5 rounded-lg bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs focus:outline-none focus:ring-2 focus:ring-blue-600/40"
              />
              <button
                type="submit"
                className="px-3 min-h-[36px] rounded-lg bg-blue-600 text-white text-xs font-medium hover:bg-blue-700 cursor-pointer"
              >
                Salvar
              </button>
            </form>
          )}

          <button
            type="button"
            onClick={() => onSelectFolder('all')}
            className={`w-full min-h-[40px] px-2.5 rounded-xl flex items-center justify-between text-sm transition-colors cursor-pointer ${
              activeFolderId === 'all'
                ? 'bg-slate-100 dark:bg-slate-800/90 text-slate-900 dark:text-white font-medium'
                : 'text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800/50'
            }`}
          >
            <span className="flex items-center gap-2.5 truncate">
              <FolderIcon className="w-4 h-4 text-blue-600 shrink-0" />
              <span className="truncate">Todas as conversas</span>
            </span>
            <span className="text-xs tabular-nums text-slate-400">{conversations.length}</span>
          </button>

          {folders.map((folder) => {
            const count = conversations.filter((c) => c.folderId === folder.id).length;
            const active = activeFolderId === folder.id;
            return (
              <button
                key={folder.id}
                type="button"
                data-sok-folder-id={folder.id}
                data-sok-editable="folder"
                data-sok-name={folder.name}
                onClick={() => onSelectFolder(folder.id)}
                onContextMenu={(e) => {
                  if (onContextTarget) {
                    e.preventDefault();
                    onContextTarget({
                      x: e.clientX,
                      y: e.clientY,
                      label: folder.name,
                      kind: 'folder',
                      id: folder.id,
                    });
                  }
                }}
                className={`w-full min-h-[40px] px-2.5 rounded-xl flex items-center justify-between text-sm transition-colors cursor-pointer ${
                  active
                    ? 'bg-slate-100 dark:bg-slate-800/90 text-slate-900 dark:text-white font-medium'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800/50'
                }`}
              >
                <span className="flex items-center gap-2.5 truncate">
                  <FolderIcon className="w-4 h-4 shrink-0" style={{ color: folder.color }} />
                  <span className="truncate">{folder.name}</span>
                </span>
                <span className="text-xs tabular-nums text-slate-400">{count}</span>
              </button>
            );
          })}
        </div>

        {/* Conversations History */}
        <div className="space-y-1.5">
          <div className="px-2 text-xs font-semibold text-slate-500 dark:text-slate-400">
            Conversas recentes
          </div>

          {filteredConversations.length === 0 ? (
            <p className="px-2 py-3 text-xs text-slate-400 dark:text-slate-500">
              Nenhuma conversa encontrada nesta pasta.
            </p>
          ) : (
            <div className="space-y-1">
              {filteredConversations.map((conv) => {
                const isActive = conv.id === activeConversationId;
                return (
                  <div
                    key={conv.id}
                    data-sok-conv-id={conv.id}
                    data-sok-editable="conversation"
                    data-sok-name={conv.title}
                    onContextMenu={(e) => {
                      if (onContextTarget) {
                        e.preventDefault();
                        onContextTarget({
                          x: e.clientX,
                          y: e.clientY,
                          label: conv.title,
                          kind: 'conversation',
                          id: conv.id,
                        });
                      }
                    }}
                    className={`group flex items-center gap-1 rounded-xl px-2.5 min-h-[42px] transition-colors ${
                      isActive
                        ? 'bg-blue-600/10 text-blue-700 dark:text-blue-300'
                        : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/60'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        onSelectConversation(conv.id);
                        onClose();
                      }}
                      className="flex-1 min-w-0 flex items-center gap-2.5 py-2 text-left cursor-pointer"
                    >
                      <MessageSquare className="w-4 h-4 shrink-0 opacity-70" />
                      <span className="text-sm truncate">{conv.title}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteConversation(conv.id)}
                      className="opacity-0 group-hover:opacity-100 focus:opacity-100 min-w-[32px] min-h-[32px] rounded-lg flex items-center justify-center text-slate-400 hover:text-red-500 transition-opacity cursor-pointer"
                      aria-label={`Excluir ${conv.title}`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Bottom Controls */}
      <div className="p-3 border-t border-slate-200 dark:border-slate-800/80 space-y-2.5 bg-slate-50/70 dark:bg-[#0B101B]">
        {/* Multi-Model Engine Switch */}
        <div className="space-y-1">
          <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-500 dark:text-slate-400 px-1">
            <Sparkles className="w-3.5 h-3.5 text-blue-600" />
            <span>Cérebro S.O.K (Modelos Grátis)</span>
          </div>
          <div className="grid grid-cols-4 gap-1 p-1 rounded-xl bg-slate-200/70 dark:bg-slate-900">
            {ENGINE_OPTIONS.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => onChangeEngine(item.id)}
                className={`min-h-[30px] rounded-lg text-[10px] font-medium transition-colors cursor-pointer whitespace-nowrap px-1 ${
                  settings.enginePreference === item.id
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        {/* Jarvis Wake Word + GCM Gestures + Theme + A+ + Tutorial */}
        <div className="grid grid-cols-5 gap-1.5">
          <button
            type="button"
            onClick={onToggleWakeWord}
            className={`min-h-[40px] rounded-xl border flex items-center justify-center gap-1 text-[11px] font-medium transition-colors cursor-pointer ${
              settings.wakeWordEnabled
                ? 'border-blue-600 bg-blue-600 text-white'
                : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
            title='Ativar comando de voz "Kai" (Jarvis / Alexa)'
          >
            <Radio className="w-3.5 h-3.5" />
            <span>Kai</span>
          </button>

          <button
            type="button"
            onClick={onToggleGcm}
            className={`min-h-[40px] rounded-xl border flex items-center justify-center gap-1 text-[11px] font-medium transition-colors cursor-pointer ${
              gcmActive
                ? 'border-emerald-600 bg-emerald-600 text-white'
                : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
            title='Ativar Gestos de Mão (GCM) com câmera oculta'
          >
            <Hand className="w-3.5 h-3.5" />
            <span>GCM</span>
          </button>

          <button
            type="button"
            onClick={onToggleTheme}
            className="min-h-[40px] rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex items-center justify-center text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            title="Alternar tema claro/escuro"
            aria-label="Alternar tema claro ou escuro"
          >
            {settings.theme === 'dark' ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
          </button>

          <button
            type="button"
            onClick={onToggleLargeText}
            className={`min-h-[40px] rounded-xl border flex items-center justify-center text-xs font-medium transition-colors cursor-pointer ${
              settings.largeText
                ? 'border-blue-600 bg-blue-600/10 text-blue-700 dark:text-blue-300'
                : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
            title="Ativar letra grande"
          >
            <Type className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={onOpenTutorial}
            className="min-h-[40px] rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex items-center justify-center text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            title="Ouvir tutorial do S.O.K"
            aria-label="Abrir tutorial falado"
          >
            <Volume2 className="w-3.5 h-3.5" />
          </button>
        </div>

        {(onOpenGcmGuide || onOpenGcmConfig) && (
          <div className="grid grid-cols-2 gap-1.5">
            {onOpenGcmGuide && (
              <button
                type="button"
                onClick={() => {
                  onOpenGcmGuide();
                  onClose();
                }}
                className="min-h-[36px] px-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center gap-1.5 text-[11px] font-medium text-slate-700 dark:text-slate-300 whitespace-nowrap cursor-pointer"
              >
                <BookOpen className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                <span>Guia Gestos</span>
              </button>
            )}
            {onOpenGcmConfig && (
              <button
                type="button"
                onClick={() => {
                  onOpenGcmConfig();
                  onClose();
                }}
                className="min-h-[36px] px-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center gap-1.5 text-[11px] font-medium text-slate-700 dark:text-slate-300 whitespace-nowrap cursor-pointer"
              >
                <SlidersHorizontal className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                <span>Config GCM</span>
              </button>
            )}
          </div>
        )}

        {onOpenBlogProfile && (
          <button
            type="button"
            onClick={() => {
              onOpenBlogProfile();
              onClose();
            }}
            className="w-full min-h-[38px] px-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-between gap-2 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer"
          >
            <span className="flex items-center gap-2">
              <UserCircle2 className="w-3.5 h-3.5 text-blue-600 shrink-0" />
              <span>Blog &amp; Perfil</span>
            </span>
            <span className="text-[11px] text-slate-400">
              {user ? 'Ativo' : '1 clique'}
            </span>
          </button>
        )}

        {onOpenKaiSettings && (
          <button
            type="button"
            onClick={() => {
              onOpenKaiSettings();
              onClose();
            }}
            className="w-full min-h-[38px] px-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-between gap-2 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer"
          >
            <span className="flex items-center gap-2">
              <SlidersHorizontal className="w-3.5 h-3.5 text-sky-600 shrink-0" />
              <span>Voz Kai, Nomes &amp; PayPal</span>
            </span>
            <span className="text-[11px] text-slate-400">Ajustar</span>
          </button>
        )}

        {onOpenConnectors && (
          <button
            type="button"
            onClick={() => {
              onOpenConnectors();
              onClose();
            }}
            className="w-full min-h-[38px] px-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-between gap-2 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer"
          >
            <span className="flex items-center gap-2">
              <PlugZap className="w-3.5 h-3.5 text-blue-600 shrink-0" />
              <span>Conectores Oficiais</span>
            </span>
            <span className="inline-flex items-center gap-1.5 font-mono text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
              {connectedConnectorsCount > 0 && (
                <span className="w-2 h-2 rounded-full bg-emerald-500" />
              )}
              <span>{connectedConnectorsCount}/{SOK_CONNECTORS.length}</span>
            </span>
          </button>
        )}

        <div className="pt-0.5 flex flex-col gap-1.5">
          <PWAInstallButton />
        </div>

        {/* Optional Cloud Sync (Non-blocking) */}
        {user ? (
          <div className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
            <div className="flex items-center gap-2 min-w-0">
              <Cloud className="w-4 h-4 text-emerald-500 shrink-0" />
              <div className="min-w-0">
                <div className="text-xs font-medium truncate">
                  {user.displayName || user.email}
                </div>
                <div className="text-[11px] text-slate-400 truncate">Nuvem ativa</div>
              </div>
            </div>
            <button
              type="button"
              onClick={onSignOut}
              className="min-w-[36px] min-h-[36px] rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
              title="Sair da conta"
              aria-label="Sair da conta"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={onSignIn}
            disabled={authLoading}
            className="w-full min-h-[40px] px-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center gap-2 text-xs font-medium text-slate-600 dark:text-slate-300 transition-colors cursor-pointer disabled:opacity-60"
          >
            <LogIn className="w-3.5 h-3.5 text-blue-600 shrink-0" />
            <span>{authLoading ? 'Conectando...' : 'Nuvem Google (opcional)'}</span>
          </button>
        )}
      </div>
    </aside>
  );

  return (
    <>
      <div className="hidden lg:block h-full shrink-0">{sidebarContent}</div>
      {open && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/50 backdrop-blur-sm"
            onClick={onClose}
            aria-hidden="true"
          />
          <div className="relative z-10 h-full">{sidebarContent}</div>
        </div>
      )}
    </>
  );
};
