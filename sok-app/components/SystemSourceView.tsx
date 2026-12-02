import React, { useRef, useState } from 'react';
import {
  Activity,
  Bell,
  Brain,
  CalendarClock,
  CheckCircle2,
  Cpu,
  Download,
  ExternalLink,
  FolderTree,
  GitBranch,
  Hand,
  Layers,
  Play,
  PlugZap,
  Plus,
  RefreshCw,
  ShieldCheck,
  SlidersHorizontal,
  Smartphone,
  Trash2,
  Upload,
  UploadCloud,
} from 'lucide-react';
import {
  KORVIL_ECOSYSTEM_APPS,
  SOK_CORE_METADATA,
  SOK_FUSION_MODELS,
  SOK_REPOS_CONFIG,
  SOK_SYSTEM_MODULES,
} from '../../sok/index';
import type { GcmConfig } from '../../sok/gcmConfig';
import type {
  SokAutomationStatus,
  SokConnectorId,
  SokConnectorState,
  SokDynamicTool,
  SokManualCodeFile,
  SokMemoryItem,
  SokReleaseStatus,
  SokReminder,
  SokTrinityState,
} from '../../sok/types';
import { isNotificationSupported, requestSokNotificationPermission } from '../utils/notifications';
import { ConnectorsPanel } from './ConnectorsPanel';
import { CreatorVaultPanel } from './CreatorVaultPanel';
import { GcmGestureGuide } from './GcmGestureGuide';
import { SokTrinityWorkspace, type KaiInnerSection } from './SokTrinityWorkspace';

interface SystemSourceViewProps {
  memoryItems: SokMemoryItem[];
  onAddMemory: (kind: SokMemoryItem['kind'], content: string) => void;
  onDeleteMemory: (id: string) => void;
  creatorToken: string | null;
  onCreatorTokenChange: (token: string | null) => void;
  creatorUserEmail?: string | null;
  gcmConfig: GcmConfig;
  onOpenGcmConfig: () => void;
  onSpeak: (text: string) => void;
  automationStatus: SokAutomationStatus | null;
  reminders: SokReminder[];
  onRunAutonomousToday: () => Promise<void>;
  onTriggerBackup: () => Promise<void>;
  onAddReminder: (title: string, dueAt: number) => Promise<void>;
  onToggleReminderDone: (reminder: SokReminder) => Promise<void>;
  onDeleteReminder: (id: string) => Promise<void>;
  onExportSyncPackage: () => void;
  onImportSyncPackage: (file: File) => Promise<void>;
  connectors: SokConnectorState[];
  onConnectOfficial: (id: SokConnectorId) => Promise<void> | void;
  onConfirmConnected: (id: SokConnectorId) => void;
  onDisconnectConnector: (id: SokConnectorId) => void;
  releaseStatus: SokReleaseStatus | null;
  bridgeFiles: SokManualCodeFile[];
  onUpdateApp: () => void;
  onPublishApp: () => void;
  isPublishing: boolean;
  trinityState: SokTrinityState;
  recognizedNames?: string[];
  requestedKaiSection?: KaiInnerSection | null;
  onClearRequestedKaiSection?: () => void;
  onChangeTrinityState: (next: SokTrinityState) => void;
  onSendTrinityPromptToChat: (prompt: string) => void;
  onOpenDynamicTool: (tool: SokDynamicTool) => void;
  onActivateVoiceStandby?: () => void;
  onNotify: (msg: string) => void;
}

const INTEGRATED_PLATFORMS: Array<{
  name: string;
  role: string;
  status: string;
  url?: string;
}> = [
  { name: 'AI Studio / Bolt / Lovable', role: 'Criação autônoma escondida dentro do chat da K-AI', status: 'Ativo no chat' },
  { name: 'Pollinations + Meta AI', role: 'Motor base gratuito sempre ativo sem chave obrigatória', status: 'Ativo sem chave' },
  { name: 'Groq / Gemini / ChatGPT / Kimi', role: 'Fusão de cérebros extras e contexto longo no S.O.K', status: 'Integrado' },
  { name: 'Supabase & Firebase', role: 'Persistência, sincronização celular-computador e chaves', status: 'Conectado' },
  { name: 'GitHub (korvil-app/sok)', role: 'Auto-commit direto e publicação no GitHub Pages', status: 'Ativo', url: 'https://github.com/korvil-app/sok' },
  { name: 'Meta Developers (App & WhatsApp)', role: 'Token META_APP_TOKEN no Cofre + envio WhatsApp', status: 'Integrado', url: 'https://developers.facebook.com/app' },
];

const MEMORY_KIND_LABELS: Record<SokMemoryItem['kind'], string> = {
  preference: 'Preferência',
  project: 'Projeto',
  lesson: 'Aprendizado',
  error_avoid: 'Erro a evitar',
};

export const SystemSourceView: React.FC<SystemSourceViewProps> = ({
  memoryItems,
  onAddMemory,
  onDeleteMemory,
  creatorToken,
  onCreatorTokenChange,
  creatorUserEmail,
  gcmConfig,
  onOpenGcmConfig,
  onSpeak,
  automationStatus,
  reminders,
  onRunAutonomousToday,
  onTriggerBackup,
  onAddReminder,
  onToggleReminderDone,
  onDeleteReminder,
  onExportSyncPackage,
  onImportSyncPackage,
  connectors,
  onConnectOfficial,
  onConfirmConnected,
  onDisconnectConnector,
  releaseStatus,
  bridgeFiles,
  onUpdateApp,
  onPublishApp,
  isPublishing,
  trinityState,
  recognizedNames = [],
  requestedKaiSection = null,
  onClearRequestedKaiSection,
  onChangeTrinityState,
  onSendTrinityPromptToChat,
  onOpenDynamicTool,
  onActivateVoiceStandby,
  onNotify,
}) => {
  const [newMemoryText, setNewMemoryText] = useState('');
  const [newMemoryKind, setNewMemoryKind] = useState<SokMemoryItem['kind']>('preference');
  const [reminderTitle, setReminderTitle] = useState('');
  const [reminderMinutes, setReminderMinutes] = useState('60');
  const [runningAuto, setRunningAuto] = useState(false);
  const [showBridgeCode, setShowBridgeCode] = useState(false);
  const [notifPermission, setNotifPermission] = useState<string>(() =>
    isNotificationSupported() ? Notification.permission : 'unsupported'
  );
  const syncInputRef = useRef<HTMLInputElement | null>(null);
  const vaultRef = useRef<HTMLDivElement | null>(null);

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newMemoryText.trim();
    if (!trimmed) return;
    onAddMemory(newMemoryKind, trimmed);
    setNewMemoryText('');
  };

  const handleCreateReminder = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = reminderTitle.trim();
    if (!trimmed) return;
    const mins = Math.max(1, Number(reminderMinutes) || 60);
    await onAddReminder(trimmed, Date.now() + mins * 60 * 1000);
    setReminderTitle('');
  };

  const handleEnableNotifications = async () => {
    const res = await requestSokNotificationPermission();
    setNotifPermission(res);
  };

  return (
    <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-6">
      <div className="max-w-4xl mx-auto space-y-8">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center gap-4 pb-6 border-b border-slate-200 dark:border-slate-800">
          <img
            src="/src/assets/images/sok_emblem_icon_1795740511535.jpg"
            alt="S.O.K Emblem"
            referrerPolicy="no-referrer"
            className="w-14 h-14 rounded-2xl object-cover border border-slate-200 dark:border-slate-700 shrink-0"
          />
          <div className="space-y-1">
            <div className="inline-flex items-center gap-2">
              <span className="text-xs font-bold uppercase tracking-wider px-2 py-0.5 rounded-md bg-blue-600/15 text-blue-600 dark:text-blue-400">
                Trindade
              </span>
              <span className="text-xs text-slate-500 dark:text-slate-400">
                Trindade e as ideias · K-AI · K-B.D · K-O.R
              </span>
            </div>
            <h1 className="font-display text-xl sm:text-2xl font-bold text-slate-900 dark:text-white">
              {SOK_CORE_METADATA.systemName}
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              Sistema operacional fonte que pensa, decide e executa. O <span className="font-mono text-xs">/sok</span> é o cérebro unificado e o <span className="font-mono text-xs">/sok-app</span> é o corpo visual conectado no mesmo repositório.
            </p>
          </div>
        </div>

        {/* S.O.K Trindade (K-AI > Laboratório + Cérebro, K-B.D, K-O.R), Fonte de Rascunho e Prompts 1-19 */}
        <SokTrinityWorkspace
          state={trinityState}
          recognizedNames={recognizedNames}
          requestedKaiSection={requestedKaiSection}
          onClearRequestedKaiSection={onClearRequestedKaiSection}
          onChangeState={onChangeTrinityState}
          onSendToChat={onSendTrinityPromptToChat}
          onSpeak={onSpeak}
          onActivateVoiceStandby={onActivateVoiceStandby}
          onOpenTool={onOpenDynamicTool}
          onScrollToVault={() => vaultRef.current?.scrollIntoView({ behavior: 'smooth' })}
          onNotify={onNotify}
        />

        {/* Repository & Companion Architecture Links */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <a
            href={SOK_CORE_METADATA.repoUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] hover:border-blue-600/60 transition-colors flex items-center justify-between gap-3"
          >
            <div className="min-w-0">
              <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                korvil-app/sok
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                S.O.K + S.O.K APP juntos
              </div>
            </div>
            <ExternalLink className="w-4 h-4 text-slate-400 shrink-0" />
          </a>

          <a
            href={SOK_CORE_METADATA.pagesUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] hover:border-blue-600/60 transition-colors flex items-center justify-between gap-3"
          >
            <div className="min-w-0">
              <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                GitHub Pages Ativo
              </div>
              <div className="text-xs font-mono text-blue-600 dark:text-blue-400 truncate mt-0.5">
                korvil-app.github.io/sok/
              </div>
            </div>
            <ExternalLink className="w-4 h-4 text-slate-400 shrink-0" />
          </a>

          <a
            href={SOK_REPOS_CONFIG.kaiApp.pagesUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] hover:border-blue-600/60 transition-colors flex items-center justify-between gap-3"
          >
            <div className="min-w-0">
              <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                korvil-app/kai-app
              </div>
              <div className="text-xs font-mono text-blue-600 dark:text-blue-400 truncate mt-0.5">
                korvil-app.github.io/kai-app/
              </div>
            </div>
            <ExternalLink className="w-4 h-4 text-slate-400 shrink-0" />
          </a>
        </div>

        {/* Conexão e Publicação Sincronizada S.O.K <-> K-AI APP */}
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
              <GitBranch className="w-4 h-4 text-blue-600 shrink-0" />
              <span>Conexão dos Repositórios (Atualizar & Publicar Real)</span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={onUpdateApp}
                className="min-h-[36px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-medium text-slate-800 dark:text-slate-100 inline-flex items-center gap-1.5 cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5 text-blue-600" />
                <span>Atualizar APP</span>
              </button>
              <button
                type="button"
                disabled={isPublishing}
                onClick={onPublishApp}
                className="min-h-[36px] px-3.5 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
              >
                <UploadCloud className="w-3.5 h-3.5" />
                <span>{isPublishing ? 'Publicando...' : 'Publicar (Commit + Push)'}</span>
              </button>
            </div>
          </div>

          <div className="p-5 space-y-4 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800 space-y-1">
                <div className="text-slate-500 dark:text-slate-400">
                  Atualização Local (sem publicar)
                </div>
                <div className="font-semibold text-slate-900 dark:text-white">
                  {releaseStatus?.hasPendingUpdate && releaseStatus.pendingUpdate
                    ? `Salva (${releaseStatus.pendingUpdate.version}) · ${releaseStatus.pendingUpdate.filesPrepared} arquivos`
                    : 'Nenhuma atualização pendente'}
                </div>
                {releaseStatus?.pendingUpdate && (
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    Salvo em {new Date(releaseStatus.pendingUpdate.updatedAt).toLocaleString('pt-BR')}
                  </div>
                )}
              </div>

              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800 space-y-1">
                <div className="text-slate-500 dark:text-slate-400">
                  Último Commit & Push Real (2 Repositórios)
                </div>
                <div className="font-semibold text-slate-900 dark:text-white">
                  {releaseStatus?.lastPublishedAt
                    ? `Publicado em ${new Date(releaseStatus.lastPublishedAt).toLocaleString('pt-BR')}`
                    : 'Aguardando primeira publicação via GitHub'}
                </div>
                {releaseStatus?.lastPublishReports && releaseStatus.lastPublishReports.length > 0 && (
                  <div className="flex flex-wrap gap-2 pt-0.5">
                    {releaseStatus.lastPublishReports.map((r) => (
                      <span
                        key={r.repoSlug}
                        className={`font-mono text-[11px] ${
                          r.ok
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-red-600 dark:text-red-400'
                        }`}
                      >
                        {r.repoSlug}: {r.ok ? 'OK' : 'Falhou'}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {bridgeFiles.length > 0 && (
              <div className="space-y-2">
                <button
                  type="button"
                  onClick={() => setShowBridgeCode((v) => !v)}
                  className="text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
                >
                  {showBridgeCode
                    ? 'Ocultar código de conexão S.O.K ↔ K-AI APP'
                    : `Ver código pronto de conexão S.O.K ↔ K-AI APP (${bridgeFiles.length} arquivos)`}
                </button>

                {showBridgeCode && (
                  <div className="space-y-2.5">
                    {bridgeFiles.map((bf) => (
                      <div
                        key={`${bf.repoSlug}-${bf.filePath}`}
                        className="rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden bg-[#0B1120] text-slate-100"
                      >
                        <div className="px-3 py-2 bg-slate-900 border-b border-slate-800 flex items-center justify-between text-[11px] font-mono">
                          <span>
                            <strong className="text-blue-400">{bf.repoSlug}</strong> · {bf.filePath}
                          </span>
                          <button
                            type="button"
                            onClick={() => void navigator.clipboard.writeText(bf.content)}
                            className="text-slate-300 hover:text-white cursor-pointer"
                          >
                            Copiar
                          </button>
                        </div>
                        <pre className="p-3 overflow-x-auto max-h-40 text-[11px] font-mono leading-relaxed">
                          <code>{bf.content}</code>
                        </pre>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Conectores Oficiais (GitHub, Google, Drive, Firebase, Supabase, OpenAI, WhatsApp, Instagram, YouTube, Notion, Vercel) */}
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
            <PlugZap className="w-4 h-4 text-blue-600 shrink-0" />
            <span>Conectores Oficiais do K-AI APP e S.O.K</span>
          </div>
          <div className="p-4 sm:p-5">
            <ConnectorsPanel
              connectors={connectors}
              onConnectOfficial={onConnectOfficial}
              onConfirmConnected={onConfirmConnected}
              onDisconnect={onDisconnectConnector}
              compact
            />
          </div>
        </div>

        {/* Creator Keys, Tokens, Secrets & AI API Vault */}
        <div ref={vaultRef}>
          <CreatorVaultPanel
            creatorToken={creatorToken}
            onCreatorTokenChange={onCreatorTokenChange}
            creatorUserEmail={creatorUserEmail}
          />
        </div>

        {/* Central Autônoma Node + Auto-Agenda + Sincronização Celular/Computador */}
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
              <Activity className="w-4 h-4 text-emerald-500 shrink-0" />
              <span>Central Autônoma S.O.K (Automação Node + Sync + Agenda)</span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={runningAuto}
                onClick={async () => {
                  setRunningAuto(true);
                  try {
                    await onRunAutonomousToday();
                  } finally {
                    setRunningAuto(false);
                  }
                }}
                className="min-h-[36px] px-3.5 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Play className="w-3.5 h-3.5" />
                <span>{runningAuto ? 'Executando...' : 'Cuida de Tudo Hoje'}</span>
              </button>
              <button
                type="button"
                onClick={() => void onTriggerBackup()}
                className="min-h-[36px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Auto-Backup</span>
              </button>
            </div>
          </div>

          <div className="p-5 space-y-5">
            {/* Daemon Status & Health Checks */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800">
                <div className="text-slate-500 dark:text-slate-400">Daemon Node em 2º plano</div>
                <div className="text-sm font-semibold text-slate-900 dark:text-white mt-0.5">
                  {automationStatus?.daemonActive ? 'Ativo (mesmo fechado)' : 'Modo Cliente / Estático'}
                </div>
              </div>
              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800">
                <div className="text-slate-500 dark:text-slate-400">Auto-Backups & Catálogo</div>
                <div className="text-sm font-semibold text-slate-900 dark:text-white mt-0.5">
                  {automationStatus ? `${automationStatus.backupsCount} backups · ${automationStatus.creationsIndexed} arquivos` : 'Sincronização local ativa'}
                </div>
              </div>
              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
                <div>
                  <div className="text-slate-500 dark:text-slate-400">Notificações</div>
                  <div className="text-sm font-semibold text-slate-900 dark:text-white mt-0.5">
                    {notifPermission === 'granted' ? 'Ativas' : notifPermission === 'denied' ? 'Bloqueadas' : 'Opcional'}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => void handleEnableNotifications()}
                  className="min-h-[34px] px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-200/70 dark:hover:bg-slate-800 text-xs font-medium inline-flex items-center gap-1 cursor-pointer"
                >
                  <Bell className="w-3.5 h-3.5 text-blue-600" />
                  <span>Ativar</span>
                </button>
              </div>
            </div>

            {automationStatus?.healthChecks && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                {automationStatus.healthChecks.map((chk) => (
                  <div
                    key={chk.name}
                    className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#0B1120] flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="font-medium text-slate-900 dark:text-slate-100 truncate">{chk.name}</div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">{chk.detail}</div>
                    </div>
                    <span className={`font-medium shrink-0 ${chk.ok ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400'}`}>
                      {chk.ok ? 'OK' : 'Híbrido'}
                    </span>
                  </div>
                ))}
              </div>
            )}

            {/* Sincronizar Celular e Computador (sem exigir Login Google) */}
            <div className="p-4 rounded-xl bg-slate-50 dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-0.5">
                <div className="text-xs font-semibold text-slate-900 dark:text-white flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-blue-600" />
                  <span>Sincronizar Celular e Computador (Sem Login Obrigatório)</span>
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Exporte suas conversas, criações, memórias e agenda em 1 arquivo ou importe em outro aparelho.
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={onExportSyncPackage}
                  className="min-h-[36px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111827] hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Exportar Sync</span>
                </button>
                <button
                  type="button"
                  onClick={() => syncInputRef.current?.click()}
                  className="min-h-[36px] px-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>Importar Sync</span>
                </button>
                <input
                  ref={syncInputRef}
                  type="file"
                  accept="application/json,.json"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) {
                      void onImportSyncPackage(f);
                    }
                    e.target.value = '';
                  }}
                />
              </div>
            </div>

            {/* Auto-Agenda & Lembretes */}
            <div className="space-y-3 border-t border-slate-200 dark:border-slate-800 pt-4">
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-900 dark:text-white">
                <CalendarClock className="w-4 h-4 text-blue-600" />
                <span>Auto-Lembrete & Auto-Agenda ({reminders.length})</span>
              </div>

              <form onSubmit={(e) => void handleCreateReminder(e)} className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  value={reminderTitle}
                  onChange={(e) => setReminderTitle(e.target.value)}
                  placeholder="Ex: Revisar loja publicada ou enviar relatório..."
                  className="flex-1 min-w-0 min-h-[38px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs focus:outline-none focus:ring-2 focus:ring-blue-600/40"
                />
                <select
                  value={reminderMinutes}
                  onChange={(e) => setReminderMinutes(e.target.value)}
                  className="min-h-[38px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
                >
                  <option value="1">Em 1 minuto</option>
                  <option value="15">Em 15 minutos</option>
                  <option value="60">Em 1 hora</option>
                  <option value="180">Em 3 horas</option>
                  <option value="1440">Amanhã (24h)</option>
                </select>
                <button
                  type="submit"
                  className="min-h-[38px] px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium inline-flex items-center justify-center gap-1 cursor-pointer shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Agendar</span>
                </button>
              </form>

              {reminders.length > 0 && (
                <div className="divide-y divide-slate-200 dark:divide-slate-800 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden max-h-48 overflow-y-auto">
                  {reminders.map((rem) => (
                    <div
                      key={rem.id}
                      className="px-3.5 py-2.5 bg-slate-50/60 dark:bg-[#0B1120] flex items-center justify-between gap-2 text-xs"
                    >
                      <button
                        type="button"
                        onClick={() => void onToggleReminderDone(rem)}
                        className="flex items-center gap-2 min-w-0 text-left cursor-pointer"
                      >
                        <CheckCircle2
                          className={`w-4 h-4 shrink-0 ${
                            rem.completed ? 'text-emerald-500' : 'text-slate-400'
                          }`}
                        />
                        <div className="min-w-0">
                          <div className={`truncate font-medium ${rem.completed ? 'line-through text-slate-400' : 'text-slate-800 dark:text-slate-100'}`}>
                            {rem.title}
                          </div>
                          <div className="text-[11px] text-slate-400">
                            {new Date(rem.dueAt).toLocaleString('pt-BR')}
                          </div>
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={() => void onDeleteReminder(rem.id)}
                        className="min-w-[30px] min-h-[30px] rounded-lg flex items-center justify-center text-slate-400 hover:text-red-500 cursor-pointer shrink-0"
                        title="Remover lembrete"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Matriz Organizada das Plataformas Reais Integradas */}
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
            <Layers className="w-4 h-4 text-blue-600" />
            <span>Plataformas e Capacidades Organizadas no S.O.K</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-4">
            {INTEGRATED_PLATFORMS.map((item) => (
              <div
                key={item.name}
                className="p-3.5 rounded-xl bg-slate-50 dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800 flex items-start justify-between gap-2"
              >
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                    {item.name}
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 leading-snug">
                    {item.role}
                  </p>
                </div>
                {item.url ? (
                  <a
                    href={item.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[11px] font-medium text-blue-600 dark:text-blue-400 hover:underline inline-flex items-center gap-1 shrink-0"
                  >
                    <span>{item.status}</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                ) : (
                  <span className="text-[11px] font-medium text-emerald-600 dark:text-emerald-400 shrink-0">
                    {item.status}
                  </span>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Interactive Visual Gesture Guide (GCM) */}
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white min-w-0">
              <Hand className="w-4 h-4 text-blue-600 shrink-0" />
              <span className="truncate">Guia Visual de Gestos GCM</span>
            </div>
            <button
              type="button"
              onClick={onOpenGcmConfig}
              className="min-h-[36px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>Personalizar Gestos</span>
            </button>
          </div>
          <div className="p-4 sm:p-5">
            <GcmGestureGuide
              config={gcmConfig}
              onSpeak={onSpeak}
              onOpenConfig={onOpenGcmConfig}
            />
          </div>
        </div>

        {/* Unified Free AI Models Fusion */}
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
            <Cpu className="w-4 h-4 text-blue-600" />
            <span>Fusão de Modelos Gratuitos do S.O.K</span>
          </div>
          <div className="divide-y divide-slate-200 dark:divide-slate-800">
            {SOK_FUSION_MODELS.map((model) => (
              <div
                key={model.id}
                className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-sm"
              >
                <div>
                  <div className="font-medium text-slate-900 dark:text-slate-100">
                    {model.name}
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    {model.provider} · {model.role}
                  </div>
                </div>
                <span className="text-xs text-emerald-600 dark:text-emerald-400 font-medium shrink-0">
                  {model.alwaysOnFree ? 'Sempre ativo sem chave' : 'Cérebro extra integrado'}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* S.O.K Persistent Memory & Self-Learning */}
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
              <Brain className="w-4 h-4 text-blue-600" />
              <span>Memória & Evolução Contínua ({memoryItems.length})</span>
            </div>
          </div>

          <form
            onSubmit={handleAdd}
            className="p-4 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row gap-2"
          >
            <select
              value={newMemoryKind}
              onChange={(e) => setNewMemoryKind(e.target.value as SokMemoryItem['kind'])}
              className="min-h-[40px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs font-medium"
            >
              <option value="preference">Preferência</option>
              <option value="project">Projeto</option>
              <option value="lesson">Aprendizado</option>
              <option value="error_avoid">Erro a evitar</option>
            </select>
            <input
              type="text"
              value={newMemoryText}
              onChange={(e) => setNewMemoryText(e.target.value)}
              placeholder="Ensinar regra, preferência ou erro para o S.O.K nunca repetir..."
              className="flex-1 min-w-0 min-h-[40px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600/40"
            />
            <button
              type="submit"
              className="min-h-[40px] px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Memorizar</span>
            </button>
          </form>

          {memoryItems.length === 0 ? (
            <p className="p-5 text-xs text-slate-500 dark:text-slate-400">
              Nenhuma memória gravada ainda. Conforme você cria projetos ou corrige erros, o S.O.K aprende automaticamente aqui.
            </p>
          ) : (
            <div className="divide-y divide-slate-200 dark:divide-slate-800 max-h-64 overflow-y-auto">
              {memoryItems.map((item) => (
                <div
                  key={item.id}
                  className="px-5 py-3 flex items-center justify-between gap-3 text-sm"
                >
                  <div className="min-w-0">
                    <span className="text-xs font-mono text-blue-600 dark:text-blue-400 mr-2">
                      [{MEMORY_KIND_LABELS[item.kind]}]
                    </span>
                    <span className="text-xs text-slate-700 dark:text-slate-200">
                      {item.content}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => onDeleteMemory(item.id)}
                    className="min-w-[32px] min-h-[32px] rounded-lg flex items-center justify-center text-slate-400 hover:text-red-500 cursor-pointer shrink-0"
                    title="Remover memória"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* KORVIL Ecosystem Control */}
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
            <Smartphone className="w-4 h-4 text-blue-600" />
            <span>Ecossistema KORVIL Controlado pelo S.O.K</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-4">
            {KORVIL_ECOSYSTEM_APPS.map((app) => (
              <div
                key={app.id}
                className="p-4 rounded-xl bg-slate-50 dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800 space-y-1.5"
              >
                <div className="text-sm font-semibold text-slate-900 dark:text-white">
                  {app.name}
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                  {app.role}
                </p>
                <div className="text-[11px] font-mono text-blue-600 dark:text-blue-400">
                  {app.capabilities.join(' · ')}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Architecture Separation & Modules */}
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 space-y-4">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
            <FolderTree className="w-4 h-4 text-blue-600" />
            <span>Estrutura Separada na Raiz</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
            <div className="p-4 rounded-xl bg-slate-50 dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800 space-y-1">
              <div className="font-mono text-xs font-semibold text-blue-600 dark:text-blue-400">
                /sok (Cérebro e Sistema Operacional)
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                Unifica Pollinations, Gemini, Groq, ChatGPT e Meta AI, orquestra criação autônoma oculta, memória persistente, navegador web e comandos KORVIL.
              </p>
            </div>
            <div className="p-4 rounded-xl bg-slate-50 dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800 space-y-1">
              <div className="font-mono text-xs font-semibold text-blue-600 dark:text-blue-400">
                /sok-app (Corpo Visual do K-AI APP)
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                Interface responsiva estilo Meta AI, voz Jarvis (&ldquo;Kai&rdquo;), fila multitarefa pausável, renderizador ao vivo dentro do chat, impressão PDF e instalador PWA/APK.
              </p>
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
            <Layers className="w-4 h-4 text-blue-600" />
            <span>Capacidades Ativas no S.O.K</span>
          </div>
          <div className="divide-y divide-slate-200 dark:divide-slate-800">
            {SOK_SYSTEM_MODULES.map((mod) => (
              <div
                key={mod.id}
                className="px-5 py-3.5 flex items-center justify-between gap-4 text-sm"
              >
                <span className="font-medium text-slate-900 dark:text-slate-100">{mod.name}</span>
                <span className="text-xs text-emerald-600 dark:text-emerald-400 font-medium">
                  Ativo
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
