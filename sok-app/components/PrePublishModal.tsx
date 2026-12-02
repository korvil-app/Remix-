import React from 'react';
import { CheckCircle2, FileCode2, GitBranch, ShieldCheck, UploadCloud, X } from 'lucide-react';
import type { SokPrePublishChangeItem, SokPrePublishDiff } from '../../sok/types';

interface PrePublishModalProps {
  open: boolean;
  diff: SokPrePublishDiff | null;
  loading: boolean;
  isPublishing: boolean;
  onApproveAndPublish: () => void;
  onCancel: () => void;
}

const ChangeList: React.FC<{
  title: string;
  repoSlug: string;
  items: SokPrePublishChangeItem[];
}> = ({ title, repoSlug, items }) => {
  const changed = items.filter((i) => i.status !== 'unchanged');
  const unchangedCount = items.length - changed.length;

  return (
    <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#0D1320] p-4 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h4 className="text-sm font-semibold text-slate-900 dark:text-white">{title}</h4>
          <p className="text-xs font-mono text-slate-500 dark:text-slate-400">{repoSlug}</p>
        </div>
        <span className="text-xs font-medium text-blue-600 dark:text-blue-400 tabular-nums">
          {changed.length} alteração(ões) · {items.length} total
        </span>
      </div>

      {changed.length === 0 ? (
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Nenhum arquivo alterado desde a última publicação ({unchangedCount} arquivo(s) íntegros).
        </p>
      ) : (
        <div className="max-h-52 overflow-y-auto space-y-1.5 pr-1">
          {changed.slice(0, 40).map((item) => (
            <div
              key={item.filePath}
              className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-white dark:bg-[#111827] border border-slate-200/80 dark:border-slate-800 text-xs"
            >
              <span className="flex items-center gap-2 min-w-0">
                <FileCode2 className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                <span className="font-mono truncate text-slate-800 dark:text-slate-200">
                  {item.filePath}
                </span>
              </span>
              <span
                className={`text-[11px] font-medium shrink-0 ${
                  item.status === 'added'
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : 'text-amber-600 dark:text-amber-400'
                }`}
              >
                {item.status === 'added' ? 'Novo' : 'Editado'}
              </span>
            </div>
          ))}
          {unchangedCount > 0 && (
            <p className="text-[11px] text-slate-400 pt-1">
              + {unchangedCount} arquivo(s) sem alteração mantidos no repositório.
            </p>
          )}
        </div>
      )}
    </div>
  );
};

export const PrePublishModal: React.FC<PrePublishModalProps> = ({
  open,
  diff,
  loading,
  isPublishing,
  onApproveAndPublish,
  onCancel,
}) => {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="prepublish-title"
    >
      <div className="w-full max-w-3xl max-h-[90vh] flex flex-col rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-600/10 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
              <GitBranch className="w-5 h-5" />
            </div>
            <div>
              <h3
                id="prepublish-title"
                className="text-base font-semibold text-slate-900 dark:text-white"
              >
                Prévia antes de Publicar
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Confira exatamente o que vai mudar no K-AI APP e no S.O.K antes de aprovar.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onCancel}
            className="min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            aria-label="Fechar prévia"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {loading || !diff ? (
            <div className="py-12 text-center text-sm text-slate-500 dark:text-slate-400">
              Calculando alterações entre os repositórios S.O.K e K-AI APP...
            </div>
          ) : (
            <>
              <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 flex items-start gap-2.5 text-xs text-emerald-800 dark:text-emerald-300">
                <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5" />
                <div>
                  <strong className="font-semibold">
                    {diff.nextVersionLabel} · Backup Automático Garantido
                  </strong>
                  <p className="mt-0.5 opacity-90">{diff.summary}</p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <ChangeList
                  title="Fonte S.O.K (Lógica e Memória)"
                  repoSlug={diff.sokRepoSlug}
                  items={diff.sokChanges}
                />
                <ChangeList
                  title="K-AI APP (Interface e Execução)"
                  repoSlug={diff.kaiRepoSlug}
                  items={diff.kaiAppChanges}
                />
              </div>
            </>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-4 border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#0B101B] flex flex-wrap items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onCancel}
            disabled={isPublishing}
            className="min-h-[44px] px-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer disabled:opacity-50"
          >
            Cancelar e Revisar
          </button>
          <button
            type="button"
            onClick={onApproveAndPublish}
            disabled={loading || isPublishing || !diff}
            className="min-h-[44px] px-5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold inline-flex items-center gap-2 cursor-pointer disabled:opacity-50 transition-colors"
          >
            {isPublishing ? (
              <>
                <UploadCloud className="w-4 h-4 animate-bounce" />
                <span>Publicando nos 2 repositórios...</span>
              </>
            ) : (
              <>
                <CheckCircle2 className="w-4 h-4" />
                <span>Aprovar e Publicar Agora</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
