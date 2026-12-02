import React, { useCallback, useEffect, useState } from 'react';
import {
  Check,
  Cpu,
  KeyRound,
  Lock,
  Pencil,
  Save,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Unlock,
} from 'lucide-react';
import type { SokVaultCategory, SokVaultKeyMeta } from '../../sok/types';
import {
  claimCreatorVaultPasscode,
  deleteCreatorVaultKey,
  getCreatorVaultStatus,
  listCreatorVaultKeys,
  saveCreatorVaultKey,
  unlockCreatorVault,
  type VaultStatusResponse,
} from '../services/sokApiClient';

interface CreatorVaultPanelProps {
  creatorToken: string | null;
  onCreatorTokenChange: (token: string | null) => void;
  creatorUserEmail?: string | null;
}

const CATEGORY_OPTIONS: Array<{
  id: SokVaultCategory;
  label: string;
  icon: React.FC<{ className?: string }>;
}> = [
  { id: 'token', label: 'Token', icon: KeyRound },
  { id: 'secret', label: 'Secret', icon: ShieldCheck },
  { id: 'ai_api', label: 'API de IA', icon: Cpu },
];

const QUICK_KEY_NAMES = [
  'SOK_REPO_TOKEN',
  'GEMINI_API_KEY',
  'GROQ_API_KEY',
  'MOONSHOT_API_KEY',
  'OPENAI_API_KEY',
  'SUPABASE_URL',
  'META_APP_TOKEN',
];

export const CreatorVaultPanel: React.FC<CreatorVaultPanelProps> = ({
  creatorToken,
  onCreatorTokenChange,
  creatorUserEmail,
}) => {
  const [status, setStatus] = useState<VaultStatusResponse | null>(null);
  const [keys, setKeys] = useState<SokVaultKeyMeta[]>([]);
  const [passcode, setPasscode] = useState('');
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Form fields
  const [editingId, setEditingId] = useState<string | undefined>(undefined);
  const [category, setCategory] = useState<SokVaultCategory>('token');
  const [siteUrl, setSiteUrl] = useState('https://korvil-app.github.io/sok/');
  const [repoSlug, setRepoSlug] = useState('korvil-app/sok');
  const [activePath, setActivePath] = useState('server.ts · /api/sok');
  const [keyName, setKeyName] = useState('SOK_REPO_TOKEN');
  const [keyValue, setKeyValue] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const refreshStatusAndKeys = useCallback(async () => {
    try {
      const st = await getCreatorVaultStatus(creatorToken);
      setStatus(st);
      if (creatorToken && st.unlocked) {
        const list = await listCreatorVaultKeys(creatorToken);
        setKeys(list);
      } else if (!st.unlocked && creatorToken) {
        onCreatorTokenChange(null);
      }
    } catch {
      // Static/offline mode without Express server
      setStatus(null);
    }
  }, [creatorToken, onCreatorTokenChange]);

  useEffect(() => {
    void refreshStatusAndKeys();
  }, [refreshStatusAndKeys]);

  const handleClaimOrUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!passcode.trim()) return;
    setLoading(true);
    setFeedback(null);
    try {
      const needsClaim = status && !status.hasEnvPasscode && !status.hasPasscodeClaimed;
      const session = needsClaim
        ? await claimCreatorVaultPasscode(passcode.trim())
        : await unlockCreatorVault(passcode.trim(), creatorUserEmail || undefined);
      setPasscode('');
      onCreatorTokenChange(session.token);
      setFeedback({
        type: 'ok',
        text: 'Cofre do criador desbloqueado com segurança. Chaves ocultas prontas para uso.',
      });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Falha na autenticação do cofre.',
      });
    } finally {
      setLoading(false);
    }
  };

  const handleSaveKey = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!creatorToken) return;
    setLoading(true);
    setFeedback(null);
    try {
      await saveCreatorVaultKey(creatorToken, {
        id: editingId,
        name: keyName,
        value: keyValue || undefined,
        category,
        siteUrl,
        repoSlug,
        activePath,
      });
      setKeyValue('');
      setEditingId(undefined);
      await refreshStatusAndKeys();
      setFeedback({
        type: 'ok',
        text: `Chave ${keyName.toUpperCase()} salva com criptografia e ativada sem exibição na tela.`,
      });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Erro ao salvar chave no cofre.',
      });
    } finally {
      setLoading(false);
    }
  };

  const handleConfirmDelete = async (id: string) => {
    if (!creatorToken) return;
    setLoading(true);
    setFeedback(null);
    try {
      await deleteCreatorVaultKey(creatorToken, id);
      setConfirmDeleteId(null);
      await refreshStatusAndKeys();
      setFeedback({ type: 'ok', text: 'Chave removida sob comando explícito do criador.' });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Erro ao remover chave.',
      });
    } finally {
      setLoading(false);
    }
  };

  const handleStartEdit = (item: SokVaultKeyMeta) => {
    setEditingId(item.id);
    setCategory(item.category);
    setSiteUrl(item.siteUrl);
    setRepoSlug(item.repoSlug);
    setActivePath(item.activePath);
    setKeyName(item.name);
    setKeyValue('');
  };

  return (
    <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] overflow-hidden">
      <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
          <Lock className="w-4 h-4 text-blue-600" />
          <span>Cofre do Criador (Tokens, Secrets e APIs de IA)</span>
        </div>
        {creatorToken && status?.unlocked && (
          <button
            type="button"
            onClick={() => {
              onCreatorTokenChange(null);
              setKeys([]);
            }}
            className="min-h-[32px] px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center gap-1 cursor-pointer"
          >
            <Lock className="w-3.5 h-3.5" />
            <span>Trancar Cofre</span>
          </button>
        )}
      </div>

      <div className="p-5 space-y-4">
        {feedback && (
          <div
            className={`rounded-xl px-3.5 py-2.5 text-xs flex items-center gap-2 border ${
              feedback.type === 'ok'
                ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-300'
                : 'bg-red-500/10 border-red-500/30 text-red-600 dark:text-red-400'
            }`}
          >
            {feedback.type === 'ok' ? (
              <Check className="w-4 h-4 shrink-0" />
            ) : (
              <ShieldAlert className="w-4 h-4 shrink-0" />
            )}
            <span>{feedback.text}</span>
          </div>
        )}

        {!status ? (
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Cofre disponível quando conectado ao servidor S.O.K (porta 3000). No modo estático, os modelos gratuitos diretos continuam ativos.
          </p>
        ) : !creatorToken || !status.unlocked ? (
          <form onSubmit={handleClaimOrUnlock} className="space-y-3 max-w-md">
            <div className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              {!status.hasEnvPasscode && !status.hasPasscodeClaimed
                ? `Primeiro acesso do criador (${status.creatorEmail}): defina uma senha para proteger tokens, secrets e o auto-commit com SOK_REPO_TOKEN.`
                : `Acesso exclusivo do criador (${status.creatorEmail}). Nenhuma chave é exibida na tela após salva.`}
            </div>
            <div className="flex gap-2">
              <input
                type="password"
                value={passcode}
                onChange={(e) => setPasscode(e.target.value)}
                placeholder={
                  !status.hasEnvPasscode && !status.hasPasscodeClaimed
                    ? 'Criar senha do criador (mín. 6 caracteres)'
                    : 'Senha do criador'
                }
                autoComplete="new-password"
                className="flex-1 min-w-0 min-h-[42px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
              <button
                type="submit"
                disabled={loading || passcode.trim().length < 4}
                className="min-h-[42px] px-4 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer shrink-0"
              >
                <Unlock className="w-3.5 h-3.5" />
                <span>
                  {!status.hasEnvPasscode && !status.hasPasscodeClaimed
                    ? 'Ativar Cofre'
                    : 'Desbloquear'}
                </span>
              </button>
            </div>
          </form>
        ) : (
          <div className="space-y-6">
            {/* Key Editor Form */}
            <form onSubmit={handleSaveKey} className="space-y-4">
              {/* Category Mini Icons */}
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
                  Tipo da Chave
                </label>
                <div className="flex items-center gap-2 flex-wrap">
                  {CATEGORY_OPTIONS.map((opt) => {
                    const Icon = opt.icon;
                    const active = category === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setCategory(opt.id)}
                        className={`min-h-[38px] px-3.5 rounded-xl border text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                          active
                            ? 'border-blue-600 bg-blue-600 text-white'
                            : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-700 dark:text-slate-300'
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5" />
                        <span>{opt.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="space-y-1">
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
                    Link do Site
                  </label>
                  <input
                    type="url"
                    value={siteUrl}
                    onChange={(e) => setSiteUrl(e.target.value)}
                    placeholder="https://korvil-app.github.io/sok/"
                    className="w-full min-h-[40px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>

                <div className="space-y-1">
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
                    Repositório do GitHub
                  </label>
                  <input
                    type="text"
                    value={repoSlug}
                    onChange={(e) => setRepoSlug(e.target.value)}
                    placeholder="korvil-app/sok"
                    className="w-full min-h-[40px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs font-mono focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>

                <div className="space-y-1">
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
                    Caminho Ativo
                  </label>
                  <input
                    type="text"
                    value={activePath}
                    onChange={(e) => setActivePath(e.target.value)}
                    placeholder="server.ts · /api/sok"
                    className="w-full min-h-[40px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs font-mono focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
                    Nome da Chave
                  </label>
                  <input
                    type="text"
                    value={keyName}
                    onChange={(e) => setKeyName(e.target.value.toUpperCase())}
                    placeholder="Ex: SOK_REPO_TOKEN"
                    required
                    className="w-full min-h-[40px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs font-mono focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                  <div className="flex flex-wrap gap-1">
                    {QUICK_KEY_NAMES.map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => {
                          setKeyName(preset);
                          setCategory(preset === 'SOK_REPO_TOKEN' ? 'token' : 'ai_api');
                        }}
                        className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-[11px] font-mono text-slate-600 dark:text-slate-300 hover:text-blue-600 cursor-pointer"
                      >
                        {preset}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
                    Chave / Token / Secret {editingId ? '(deixe vazio para manter atual)' : ''}
                  </label>
                  <input
                    type="password"
                    value={keyValue}
                    onChange={(e) => setKeyValue(e.target.value)}
                    placeholder="Cole aqui — nunca será exibida na tela após salvar"
                    autoComplete="new-password"
                    required={!editingId}
                    className="w-full min-h-[40px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs font-mono focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                  <p className="text-[11px] text-slate-400">
                    Criptografada no servidor (AES-256-GCM). Ninguém pode visualizar ou copiar.
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="submit"
                  disabled={loading}
                  className="min-h-[42px] px-5 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-xs font-medium inline-flex items-center gap-2 cursor-pointer"
                >
                  <Save className="w-4 h-4" />
                  <span>{editingId ? 'Atualizar e Manter Ativa' : 'Salvar e Ativar'}</span>
                </button>
                {editingId && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingId(undefined);
                      setKeyValue('');
                    }}
                    className="min-h-[42px] px-4 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-medium cursor-pointer"
                  >
                    Cancelar edição
                  </button>
                )}
              </div>
            </form>

            {/* Saved Active Keys List (Copy-Protected, Zero Raw Values) */}
            <div
              onCopy={(e) => e.preventDefault()}
              className="border-t border-slate-200 dark:border-slate-800 pt-4 space-y-2.5 sok-protected-copy"
            >
              <div className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                Chaves Salvas e Ativas ({keys.length})
              </div>

              {keys.length === 0 ? (
                <p className="text-xs text-slate-400">
                  Nenhuma chave cadastrada no cofre ainda. Adicione SOK_REPO_TOKEN para commitar automaticamente em korvil-app/sok.
                </p>
              ) : (
                <div className="divide-y divide-slate-200 dark:divide-slate-800 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
                  {keys.map((item) => {
                    const CatIcon =
                      CATEGORY_OPTIONS.find((c) => c.id === item.category)?.icon || ShieldCheck;
                    return (
                      <div
                        key={item.id}
                        className="p-3.5 bg-slate-50/70 dark:bg-[#0B1120] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <div className="min-w-0 space-y-1">
                          <div className="flex items-center gap-2">
                            <CatIcon className="w-4 h-4 text-blue-600 shrink-0" />
                            <span className="text-xs font-mono font-semibold text-slate-900 dark:text-white">
                              {item.name}
                            </span>
                            <span className="text-[11px] text-emerald-600 dark:text-emerald-400 font-medium">
                              ● Ativa (oculta)
                            </span>
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400 font-mono truncate">
                            Repo: {item.repoSlug} · Caminho: {item.activePath}
                            {item.siteUrl ? ` · Site: ${item.siteUrl}` : ''}
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleStartEdit(item)}
                            className="min-h-[34px] px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800 inline-flex items-center gap-1 cursor-pointer"
                            title="Editar metadados ou substituir valor"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                            <span>Editar</span>
                          </button>

                          {confirmDeleteId === item.id ? (
                            <button
                              type="button"
                              onClick={() => void handleConfirmDelete(item.id)}
                              className="min-h-[34px] px-2.5 rounded-lg bg-red-600 text-white text-xs font-medium cursor-pointer"
                            >
                              Confirmar remoção
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(item.id)}
                              className="min-h-[34px] px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs text-slate-500 hover:text-red-500 inline-flex items-center gap-1 cursor-pointer"
                              title="Remover chave"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
