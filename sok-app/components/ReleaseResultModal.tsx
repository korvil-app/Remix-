import React, { useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  GitCommitHorizontal,
  PlugZap,
  X,
} from 'lucide-react';
import type { SokConnectorId, SokReleasePublishResult } from '../../sok/types';

interface ReleaseResultModalProps {
  open: boolean;
  result: SokReleasePublishResult | null;
  onClose: () => void;
  onOpenConnectors: (connectorId?: SokConnectorId) => void;
  onOpenSystemVault: () => void;
}

export const ReleaseResultModal: React.FC<ReleaseResultModalProps> = ({
  open,
  result,
  onClose,
  onOpenConnectors,
  onOpenSystemVault,
}) => {
  const [copiedIdx, setCopiedIdx] = useState<number | null>(null);

  if (!open || !result) return null;

  const handleCopyFile = async (content: string, idx: number) => {
    try {
      await navigator.clipboard.writeText(content);
      setCopiedIdx(idx);
      setTimeout(() => setCopiedIdx(null), 1600);
    } catch {
      // Ignore clipboard failures
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label="Resultado da Publicação S.O.K e K-AI APP"
    >
      <div className="w-full max-w-3xl max-h-[90dvh] rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] shadow-2xl flex flex-col overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            {result.ok ? (
              <CheckCircle2 className="w-5 h-5 text-emerald-500 shrink-0" />
            ) : (
              <AlertCircle className="w-5 h-5 text-amber-500 shrink-0" />
            )}
            <div className="min-w-0">
              <h2 className="font-display text-base font-bold text-slate-900 dark:text-white truncate">
                {result.ok
                  ? 'Publicado com Commit e Push real'
                  : 'Publicação não concluída automaticamente'}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                Separação K-AI APP (korvil-app/kai-app) e Fonte S.O.K (korvil-app/sok)
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="min-w-[36px] min-h-[36px] rounded-xl flex items-center justify-center text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            aria-label="Fechar"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4 text-xs">
          <div
            className={`rounded-xl border px-4 py-3 leading-relaxed ${
              result.ok
                ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-800 dark:text-emerald-200'
                : 'border-amber-500/40 bg-amber-500/10 text-amber-800 dark:text-amber-200'
            }`}
          >
            {result.message}
          </div>

          {/* Per-Repo Commit Reports */}
          {result.reports.length > 0 && (
            <div className="space-y-2.5">
              <div className="font-semibold text-slate-800 dark:text-slate-200">
                Status por Repositório
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {result.reports.map((rep) => (
                  <div
                    key={rep.repoSlug}
                    className={`rounded-xl border p-3.5 space-y-2 ${
                      rep.ok
                        ? 'border-emerald-500/30 bg-emerald-500/5'
                        : 'border-red-500/30 bg-red-500/5'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono font-semibold text-slate-900 dark:text-white">
                        {rep.repoSlug}
                      </span>
                      <span
                        className={`font-medium ${
                          rep.ok
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-red-600 dark:text-red-400'
                        }`}
                      >
                        {rep.ok ? 'Commit + Push OK' : 'Falhou'}
                      </span>
                    </div>

                    {rep.ok ? (
                      <div className="space-y-1 text-[11px] text-slate-600 dark:text-slate-300">
                        <div className="font-mono">
                          Branch: {rep.branch} · {rep.filesCommitted} arquivo(s)
                        </div>
                        {rep.commitUrl && (
                          <a
                            href={rep.commitUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-blue-600 dark:text-blue-400 hover:underline font-medium"
                          >
                            <GitCommitHorizontal className="w-3.5 h-3.5" />
                            <span>Ver Commit ({rep.commitSha?.slice(0, 7)})</span>
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        )}
                      </div>
                    ) : (
                      <p className="text-[11px] text-red-600 dark:text-red-400 leading-snug">
                        {rep.error}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Action Shortcuts when blocked */}
          {!result.ok && (
            <div className="flex flex-wrap gap-2">
              {result.needsConnector && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenConnectors(result.needsConnector);
                  }}
                  className="min-h-[38px] px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-medium inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <PlugZap className="w-4 h-4" />
                  <span>Conectar GitHub agora</span>
                </button>
              )}
              {(result.needsVaultToken || result.needsVaultUnlock) && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenSystemVault();
                  }}
                  className="min-h-[38px] px-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-100 font-medium cursor-pointer"
                >
                  Abrir Cofre do Criador (Fonte S.O.K)
                </button>
              )}
            </div>
          )}

          {/* Ready-to-Use Code Bundle if push failed */}
          {!result.ok && result.manualFallbackFiles && result.manualFallbackFiles.length > 0 && (
            <div className="space-y-3 pt-2 border-t border-slate-200 dark:border-slate-800">
              <div>
                <div className="font-semibold text-slate-900 dark:text-white">
                  Código pronto de conexão entre S.O.K e K-AI APP
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                  Como o Push automático não foi concluído, estes são os arquivos exatos prontos para salvar em cada repositório:
                </p>
              </div>

              {result.manualFallbackFiles.map((file, idx) => (
                <div
                  key={`${file.repoSlug}-${file.filePath}`}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden bg-[#0B1120] text-slate-100"
                >
                  <div className="px-3.5 py-2 bg-slate-900 border-b border-slate-800 flex items-center justify-between gap-2">
                    <div className="font-mono text-[11px] truncate">
                      <span className="text-blue-400">{file.repoSlug}</span>
                      <span className="text-slate-500"> · </span>
                      <span>{file.filePath}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleCopyFile(file.content, idx)}
                      className="inline-flex items-center gap-1 text-[11px] text-slate-300 hover:text-white cursor-pointer shrink-0"
                    >
                      {copiedIdx === idx ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-400" />
                          <span>Copiado</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          <span>Copiar</span>
                        </>
                      )}
                    </button>
                  </div>
                  <pre className="p-3 overflow-x-auto max-h-48 text-[11px] font-mono leading-relaxed">
                    <code>{file.content}</code>
                  </pre>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
