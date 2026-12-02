import React from 'react';
import { History, Menu, PlugZap, Undo2, Wrench } from 'lucide-react';
import { SOK_CONNECTORS } from '../../sok/connectors';
import type { SokDynamicTool } from '../../sok/types';
import { PWAInstallButton } from './PWAInstallButton';

export type SokMainTab = 'chat' | 'agents' | 'dashboard' | 'creations' | 'system';

interface TopBarProps {
  activeTab: SokMainTab;
  onChangeTab: (tab: SokMainTab) => void;
  onOpenSidebar: () => void;
  onOpenConnectors: () => void;
  connectedConnectorsCount: number;
  creationsCount: number;
  canUndo?: boolean;
  onUndo?: () => void;
  versionsCount?: number;
  onOpenVersions?: () => void;
  dynamicTopbarTools?: SokDynamicTool[];
  onOpenDynamicTool?: (tool: SokDynamicTool) => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  activeTab,
  onChangeTab,
  onOpenSidebar,
  onOpenConnectors,
  connectedConnectorsCount,
  creationsCount,
  canUndo,
  onUndo,
  versionsCount = 0,
  onOpenVersions,
  dynamicTopbarTools = [],
  onOpenDynamicTool,
}) => {
  return (
    <header className="sticky top-0 z-30 h-14 px-3 sm:px-4 lg:px-6 border-b border-slate-200 dark:border-slate-800/80 bg-white/90 dark:bg-[#090D16]/90 backdrop-blur-md flex items-center justify-between gap-3 lg:gap-6">
      {/* Zone 1: Brand / Menu Trigger */}
      <div className="flex items-center gap-2.5 min-w-0 shrink-0">
        <button
          type="button"
          onClick={onOpenSidebar}
          className="lg:hidden min-w-[44px] min-h-[44px] -ml-2 rounded-xl flex items-center justify-center text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          aria-label="Abrir pastas e histórico"
        >
          <Menu className="w-5 h-5" />
        </button>
        <span className="font-display text-base font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap shrink-0">
          K-AI
        </span>
      </div>

      {/* Zone 2: Concise single-line nav links (5 core destinations) */}
      <nav className="flex items-center gap-3.5 sm:gap-5 text-sm font-medium overflow-x-auto no-scrollbar">
        <button
          type="button"
          onClick={() => onChangeTab('chat')}
          className={`min-h-[40px] whitespace-nowrap shrink-0 border-b-2 transition-colors cursor-pointer ${
            activeTab === 'chat'
              ? 'border-blue-600 text-slate-900 dark:text-white'
              : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          Conversa
        </button>

        <button
          type="button"
          onClick={() => onChangeTab('agents')}
          className={`min-h-[40px] whitespace-nowrap shrink-0 border-b-2 transition-colors cursor-pointer ${
            activeTab === 'agents'
              ? 'border-blue-600 text-slate-900 dark:text-white'
              : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          Agentes IA
        </button>

        <button
          type="button"
          onClick={() => onChangeTab('dashboard')}
          className={`min-h-[40px] whitespace-nowrap shrink-0 border-b-2 transition-colors cursor-pointer ${
            activeTab === 'dashboard'
              ? 'border-blue-600 text-slate-900 dark:text-white'
              : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          Dashboard
        </button>

        <button
          type="button"
          onClick={() => onChangeTab('creations')}
          className={`min-h-[40px] whitespace-nowrap shrink-0 border-b-2 transition-colors cursor-pointer ${
            activeTab === 'creations'
              ? 'border-blue-600 text-slate-900 dark:text-white'
              : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          Criações ({creationsCount})
        </button>

        <button
          type="button"
          onClick={() => onChangeTab('system')}
          className={`min-h-[40px] whitespace-nowrap shrink-0 border-b-2 transition-colors cursor-pointer inline-flex items-center gap-1.5 ${
            activeTab === 'system'
              ? 'border-blue-600 text-slate-900 dark:text-white'
              : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
          }`}
          title="S.O.K · Trindade e Ideias (K-AI, K-B.D, K-O.R)"
        >
          <span>Fonte S.O.K</span>
          <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded-md bg-blue-600/15 text-blue-600 dark:text-blue-400 leading-none">
            Trindade
          </span>
        </button>
      </nav>

      {/* Zone 3: Dynamic Positioned Tools, Undo, Versions, Connectors & Prominent Install */}
      <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
        {dynamicTopbarTools.map((tool) => (
          <button
            key={tool.id}
            type="button"
            onClick={() => onOpenDynamicTool?.(tool)}
            className="min-h-[36px] px-2.5 rounded-xl border border-indigo-500/40 bg-indigo-500/10 hover:bg-indigo-500/20 text-indigo-700 dark:text-indigo-300 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            title={`${tool.name} — ${tool.description}`}
          >
            <Wrench className="w-3.5 h-3.5 shrink-0" />
            <span className="max-w-[110px] truncate">{tool.buttonLabel || tool.name}</span>
          </button>
        ))}

        {canUndo && onUndo && (
          <button
            type="button"
            onClick={onUndo}
            className="min-h-[36px] px-2.5 rounded-xl border border-amber-500/40 bg-amber-500/10 hover:bg-amber-500/20 text-amber-700 dark:text-amber-300 text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            title="Desfazer última ação"
          >
            <Undo2 className="w-3.5 h-3.5 shrink-0" />
            <span className="hidden xl:inline">Desfazer</span>
          </button>
        )}

        {onOpenVersions && (
          <button
            type="button"
            onClick={onOpenVersions}
            className="min-h-[36px] px-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] hover:border-blue-600/60 text-xs font-medium text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            title="Histórico de Versões (Voltar para versão boa)"
          >
            <History className="w-3.5 h-3.5 text-blue-600 shrink-0" />
            <span className="hidden xl:inline">Versões</span>
            {versionsCount > 0 && (
              <span className="font-mono text-[11px] tabular-nums text-slate-500 dark:text-slate-400">
                {versionsCount}
              </span>
            )}
          </button>
        )}

        <button
          type="button"
          onClick={onOpenConnectors}
          className="hidden sm:inline-flex min-h-[36px] px-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] hover:border-blue-600/60 text-xs font-medium text-slate-700 dark:text-slate-200 items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
          title="Conectores Oficiais"
        >
          <PlugZap className="w-3.5 h-3.5 text-blue-600 shrink-0" />
          <span className="hidden lg:inline">Conectores</span>
          <span className="font-mono text-[11px] tabular-nums text-slate-500 dark:text-slate-400">
            {connectedConnectorsCount}/{SOK_CONNECTORS.length}
          </span>
        </button>

        <PWAInstallButton compact />
      </div>
    </header>
  );
};
