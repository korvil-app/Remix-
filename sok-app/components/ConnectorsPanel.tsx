import React, { useState } from 'react';
import {
  AlertTriangle,
  Bot,
  Check,
  Cloud,
  Database,
  ExternalLink,
  FileText,
  Flame,
  FolderOpen,
  GitBranch,
  Instagram,
  Link2,
  MessageCircle,
  PlugZap,
  Triangle,
  Wallet,
  X,
  Youtube,
} from 'lucide-react';
import { SOK_CONNECTORS } from '../../sok/connectors';
import type { SokConnectorId, SokConnectorState } from '../../sok/types';

interface ConnectorsPanelProps {
  connectors: SokConnectorState[];
  highlightConnectorId?: SokConnectorId | null;
  requiredReason?: string | null;
  onConnectOfficial: (id: SokConnectorId) => Promise<void> | void;
  onConfirmConnected: (id: SokConnectorId) => void;
  onDisconnect: (id: SokConnectorId) => void;
  compact?: boolean;
}

const CONNECTOR_VISUALS: Record<
  SokConnectorId,
  { icon: React.FC<{ className?: string }>; accentClass: string }
> = {
  github: { icon: GitBranch, accentClass: 'text-slate-900 dark:text-white' },
  google: { icon: Cloud, accentClass: 'text-blue-600 dark:text-blue-400' },
  google_drive: { icon: FolderOpen, accentClass: 'text-amber-600 dark:text-amber-400' },
  firebase: { icon: Flame, accentClass: 'text-orange-600 dark:text-orange-400' },
  supabase: { icon: Database, accentClass: 'text-emerald-600 dark:text-emerald-400' },
  openai: { icon: Bot, accentClass: 'text-teal-600 dark:text-teal-400' },
  whatsapp: { icon: MessageCircle, accentClass: 'text-green-600 dark:text-green-400' },
  instagram: { icon: Instagram, accentClass: 'text-pink-600 dark:text-pink-400' },
  youtube: { icon: Youtube, accentClass: 'text-red-600 dark:text-red-400' },
  notion: { icon: FileText, accentClass: 'text-slate-700 dark:text-slate-200' },
  vercel: { icon: Triangle, accentClass: 'text-slate-900 dark:text-white' },
  paypal: { icon: Wallet, accentClass: 'text-sky-600 dark:text-sky-400' },
};

export const ConnectorsPanel: React.FC<ConnectorsPanelProps> = ({
  connectors,
  highlightConnectorId,
  requiredReason,
  onConnectOfficial,
  onConfirmConnected,
  onDisconnect,
  compact = false,
}) => {
  const [awaitingConfirm, setAwaitingConfirm] = useState<Partial<Record<SokConnectorId, boolean>>>(
    {}
  );

  const connectedCount = connectors.filter((c) => c.connected).length;

  const handleOpenOfficial = (id: SokConnectorId) => {
    setAwaitingConfirm((prev) => ({ ...prev, [id]: true }));
    void onConnectOfficial(id);
  };

  return (
    <div className="space-y-4">
      {highlightConnectorId && requiredReason && (
        <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-xs text-amber-800 dark:text-amber-200 flex items-start gap-2.5">
          <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
          <div>
            <div className="font-semibold">Conexão necessária antes de salvar</div>
            <p className="mt-0.5 leading-relaxed">{requiredReason}</p>
          </div>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
        <span>
          Cada conector abre diretamente a página oficial de autorização (nenhuma senha é salva no APP).
        </span>
        <span className="font-mono font-semibold text-slate-800 dark:text-slate-200 tabular-nums">
          {connectedCount}/{SOK_CONNECTORS.length} conectados
        </span>
      </div>

      <div
        className={`grid gap-3 ${
          compact ? 'grid-cols-1 sm:grid-cols-2' : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3'
        }`}
      >
        {SOK_CONNECTORS.map((def) => {
          const state = connectors.find((c) => c.id === def.id);
          const connected = Boolean(state?.connected);
          const isHighlighted = highlightConnectorId === def.id && !connected;
          const pendingConfirm = Boolean(awaitingConfirm[def.id]) && !connected;
          const visual = CONNECTOR_VISUALS[def.id];
          const Icon = visual.icon;

          return (
            <div
              key={def.id}
              className={`rounded-xl border p-3.5 flex flex-col justify-between gap-3 transition-colors ${
                isHighlighted
                  ? 'border-amber-500 bg-amber-500/5 dark:bg-amber-500/10'
                  : connected
                  ? 'border-emerald-500/40 bg-emerald-500/5 dark:bg-[#0B1416]'
                  : 'border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#0B1120]'
              }`}
            >
              <div className="space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-9 h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111827] flex items-center justify-center shrink-0">
                      <Icon className={`w-4 h-4 ${visual.accentClass}`} />
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                        {def.name}
                      </div>
                      <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400 truncate">
                        {def.savesTarget}
                      </div>
                    </div>
                  </div>

                  {connected && (
                    <span
                      className="inline-flex items-center gap-1.5 text-[11px] font-medium text-emerald-600 dark:text-emerald-400 shrink-0"
                      title="Conector ativo"
                    >
                      <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 shrink-0" />
                      <span>Conectado</span>
                    </span>
                  )}
                </div>

                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  {def.description}
                </p>

                {connected && state?.accountLabel && (
                  <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400 truncate">
                    Conta: {state.accountLabel}
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-1.5 pt-1">
                {connected ? (
                  <>
                    <a
                      href={def.officialAuthUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="min-h-[34px] px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111827] hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-300 inline-flex items-center gap-1"
                    >
                      <span>Site oficial</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                    <button
                      type="button"
                      onClick={() => {
                        setAwaitingConfirm((prev) => ({ ...prev, [def.id]: false }));
                        onDisconnect(def.id);
                      }}
                      className="min-h-[34px] px-3 rounded-lg border border-red-500/30 bg-red-500/10 hover:bg-red-500/20 text-xs font-medium text-red-600 dark:text-red-400 ml-auto cursor-pointer"
                    >
                      Desconectar
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => handleOpenOfficial(def.id)}
                      className="flex-1 min-h-[36px] px-3 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Link2 className="w-3.5 h-3.5" />
                      <span>Conectar</span>
                      <ExternalLink className="w-3 h-3" />
                    </button>

                    {pendingConfirm && (
                      <button
                        type="button"
                        onClick={() => {
                          setAwaitingConfirm((prev) => ({ ...prev, [def.id]: false }));
                          onConfirmConnected(def.id);
                        }}
                        className="min-h-[36px] px-3 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-medium inline-flex items-center gap-1 cursor-pointer"
                        title="Confirmar após autorizar no site oficial"
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>Confirmar</span>
                      </button>
                    )}
                  </>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

interface ConnectorsModalProps extends ConnectorsPanelProps {
  open: boolean;
  onClose: () => void;
}

export const ConnectorsModal: React.FC<ConnectorsModalProps> = ({
  open,
  onClose,
  ...panelProps
}) => {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label="Conectores Oficiais do K-AI APP e S.O.K"
    >
      <div className="w-full max-w-4xl max-h-[90dvh] rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] shadow-2xl flex flex-col overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <PlugZap className="w-5 h-5 text-blue-600 shrink-0" />
            <div className="min-w-0">
              <h2 className="font-display text-base font-bold text-slate-900 dark:text-white truncate">
                Conectores do S.O.K e K-AI APP
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                Conecte nos sites oficiais para criar e salvar nos repositórios e serviços certos.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-w-[38px] min-h-[38px] rounded-xl flex items-center justify-center text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            aria-label="Fechar Conectores"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 sm:p-5">
          <ConnectorsPanel {...panelProps} />
        </div>
      </div>
    </div>
  );
};
