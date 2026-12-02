import React, { useState } from 'react';
import { Clock, History, RotateCcw, ShieldCheck, Undo2, X } from 'lucide-react';
import type { SokVersionEntry } from '../../sok/types';

interface VersionHistoryModalProps {
  open: boolean;
  versions: SokVersionEntry[];
  canQuickUndo: boolean;
  quickUndoLabel?: string;
  onQuickUndo: () => void;
  onRestoreVersion: (version: SokVersionEntry) => Promise<void>;
  onSaveSnapshotNow: () => Promise<void>;
  onClose: () => void;
}

const SOURCE_LABELS: Record<SokVersionEntry['source'], string> = {
  update: 'Atualização',
  publish: 'Publicado no GitHub',
  'auto-backup': 'Backup Automático',
  restore: 'Restauração',
  agent: 'Agente S.O.K',
};

export const VersionHistoryModal: React.FC<VersionHistoryModalProps> = ({
  open,
  versions,
  canQuickUndo,
  quickUndoLabel,
  onQuickUndo,
  onRestoreVersion,
  onSaveSnapshotNow,
  onClose,
}) => {
  const [restoringId, setRestoringId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  if (!open) return null;

  const formatDateTime = (ts: number) => {
    try {
      return new Date(ts).toLocaleString('pt-BR', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return '';
    }
  };

  const handleRestore = async (v: SokVersionEntry) => {
    setRestoringId(v.id);
    try {
      await onRestoreVersion(v);
    } finally {
      setRestoringId(null);
    }
  };

  const handleSaveNow = async () => {
    setSaving(true);
    try {
      await onSaveSnapshotNow();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="versions-modal-title"
    >
      <div className="w-full max-w-2xl max-h-[88vh] flex flex-col rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] shadow-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-600/10 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
              <History className="w-5 h-5" />
            </div>
            <div>
              <h3
                id="versions-modal-title"
                className="text-base font-semibold text-slate-900 dark:text-white"
              >
                Histórico de Versões & Desfazer
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Volte para qualquer versão anterior boa (Versão 1, 2, 3...) com backup automático antes.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            aria-label="Fechar histórico de versões"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Quick Actions Bar */}
        <div className="px-5 py-3 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#0D1320] flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            disabled={!canQuickUndo}
            onClick={() => {
              onQuickUndo();
              onClose();
            }}
            className="min-h-[38px] px-3.5 rounded-xl border border-amber-500/40 bg-amber-500/10 hover:bg-amber-500/20 disabled:opacity-40 text-xs font-semibold text-amber-800 dark:text-amber-300 inline-flex items-center gap-2 cursor-pointer"
          >
            <Undo2 className="w-4 h-4 shrink-0" />
            <span>
              {canQuickUndo
                ? `Desfazer última ação (${quickUndoLabel || 'Voltar'})`
                : 'Desfazer (nenhuma ação pendente)'}
            </span>
          </button>

          <button
            type="button"
            disabled={saving}
            onClick={() => void handleSaveNow()}
            className="min-h-[38px] px-3.5 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <ShieldCheck className="w-4 h-4 shrink-0" />
            <span>{saving ? 'Salvando...' : 'Salvar Versão Agora'}</span>
          </button>
        </div>

        {/* Versions List */}
        <div className="flex-1 overflow-y-auto p-5 space-y-2.5">
          {versions.length === 0 ? (
            <div className="py-10 text-center space-y-2 text-sm text-slate-500 dark:text-slate-400">
              <p>Nenhuma versão numerada salva ainda.</p>
              <p className="text-xs">
                Clique em <strong>Salvar Versão Agora</strong> ou em <strong>Atualizar</strong> para criar a Versão 1.
              </p>
            </div>
          ) : (
            versions.map((v) => (
              <div
                key={v.id}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1320] p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-semibold text-slate-900 dark:text-white">
                      {v.label}
                    </span>
                    <span className="text-xs text-blue-600 dark:text-blue-400 font-medium">
                      {SOURCE_LABELS[v.source] || v.source}
                    </span>
                    <span className="text-xs text-slate-400 inline-flex items-center gap-1 tabular-nums">
                      <Clock className="w-3 h-3" />
                      {formatDateTime(v.createdAt)}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                    {v.summary}
                  </p>
                  <p className="text-[11px] text-slate-400 tabular-nums">
                    Escopo: {v.target === 'both' ? 'S.O.K + K-AI APP' : v.target} · {v.filesCount} arquivo(s) protegidos
                  </p>
                </div>

                <button
                  type="button"
                  disabled={restoringId !== null}
                  onClick={() => void handleRestore(v)}
                  className="min-h-[38px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:border-blue-600/60 bg-slate-50 dark:bg-slate-900 text-xs font-semibold text-slate-800 dark:text-slate-100 inline-flex items-center justify-center gap-1.5 shrink-0 cursor-pointer disabled:opacity-50"
                >
                  <RotateCcw className="w-3.5 h-3.5 text-blue-600" />
                  <span>{restoringId === v.id ? 'Voltando...' : 'Voltar para esta versão'}</span>
                </button>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
