import {
  DEFAULT_SOK_AGENT_MODULES,
  buildPollinationsImageUrl,
  buildScannerVisionPrompt,
  createZipArchiveUint8,
  detectKorvilEcosystemCommand,
  extractArtifactFromResponse,
  getAndroidNativeProjectFiles,
  parseScannerVisionResponse,
  planHiddenSokExecution,
  queryPollinationsText,
  queryPollinationsVision,
  summarizeTitle,
} from '../../sok/index';
import type {
  SokAgentLoopResult,
  SokAgentModule,
  SokAgentPatternId,
  SokAutomationStatus,
  SokBrowsePage,
  SokChatRequest,
  SokChatResponse,
  SokConnectorId,
  SokConnectorState,
  SokCreation,
  SokKaiVoiceProfile,
  SokManualCodeFile,
  SokMemoryItem,
  SokPrePublishDiff,
  SokReleasePublishResult,
  SokReleaseStatus,
  SokReminder,
  SokRepoCommitResult,
  SokScannerAnalysisResult,
  SokScannerConfig,
  SokScannerInputKind,
  SokSource,
  SokVaultCategory,
  SokVaultKeyMeta,
  SokVersionEntry,
  SokWebResearchBlueprint,
} from '../../sok/types';

export interface VaultStatusResponse {
  unlocked: boolean;
  hasEnvPasscode: boolean;
  hasPasscodeClaimed: boolean;
  creatorEmail: string;
  hasRepoToken: boolean;
  totalKeys: number;
}

export async function browseSokUrl(url: string): Promise<SokBrowsePage> {
  const res = await fetch('/api/sok/browse', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ url }),
  });
  if (!res.ok) {
    const err = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(err.error || 'Erro ao abrir site no navegador S.O.K.');
  }
  return (await res.json()) as SokBrowsePage;
}

export async function sendSokChat(
  request: SokChatRequest,
  creatorToken?: string | null
): Promise<SokChatResponse> {
  const plan = planHiddenSokExecution(request.prompt, request.mode);
  const effectiveMode = plan.detectedMode;
  const korvilAction = detectKorvilEcosystemCommand(request.prompt) ?? undefined;

  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    const offlineNote =
      `Estou no **Modo Offline Básico do S.O.K** (sem conexão com a internet no momento).\n\n` +
      `Enquanto a conexão não volta, você continua podendo:\n` +
      `- Consultar e buscar suas conversas e criações salvas.\n` +
      `- Editar, copiar, baixar, imprimir/gerar PDF e usar Desfazer.\n` +
      `- Gerenciar sua agenda/lembretes e pacotes de sincronização celular-computador.\n\n` +
      `Assim que o aparelho voltar a ficar online, posso pesquisar no Google, navegar em sites e usar todos os modelos em nuvem normalmente.`;
    if (effectiveMode === 'site' || effectiveMode === 'app' || effectiveMode === 'doc') {
      const title = summarizeTitle(request.prompt, 'Nota Offline S.O.K');
      const safeTitle = title.replace(/</g, '&lt;').replace(/>/g, '&gt;');
      const safePrompt = request.prompt.replace(/</g, '&lt;').replace(/>/g, '&gt;');
      return {
        text: `${offlineNote}\n\nCriei um modelo local offline para **"${title}"** pronto para editar ou imprimir em PDF:`,
        engine: 'S.O.K · Modo Offline Básico',
        mode: effectiveMode,
        korvilAction,
        creation: {
          type: effectiveMode === 'doc' ? 'doc' : 'site',
          title,
          language: 'html',
          code: `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/><title>${safeTitle}</title><style>body{font-family:system-ui,sans-serif;background:#090d16;color:#f8fafc;margin:0;padding:32px;line-height:1.6}.card{max-width:760px;margin:auto;background:#111827;border:1px solid #1e293b;border-radius:18px;padding:28px}h1{margin-top:0;font-size:24px}textarea{width:100%;min-height:220px;background:#0b1120;color:#e2e8f0;border:1px solid #334155;border-radius:12px;padding:14px;font-size:15px}</style></head><body><div class="card"><h1>${safeTitle}</h1><p>Rascunho offline gerado pelo S.O.K:</p><textarea>${safePrompt}</textarea></div></body></html>`,
        },
      };
    }
    return {
      text: offlineNote,
      engine: 'S.O.K · Modo Offline Básico',
      mode: effectiveMode,
      korvilAction,
    };
  }

  try {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (creatorToken) {
      headers.Authorization = `Bearer ${creatorToken}`;
    }

    const response = await fetch('/api/sok/chat', {
      method: 'POST',
      headers,
      body: JSON.stringify(request),
    });

    if (response.ok) {
      return (await response.json()) as SokChatResponse;
    }

    const contentType = response.headers.get('content-type') || '';
    if (contentType.includes('application/json')) {
      const errBody = (await response.json()) as { error?: string };
      if (response.status !== 404) {
        throw new Error(errBody.error || `Erro ${response.status} no servidor S.O.K`);
      }
    }
  } catch (err) {
    if (request.enginePreference === 'gemini') {
      throw err;
    }
    // Fall through to direct zero-key Pollinations S.O.K base (for GitHub Pages / static mode)
  }

  if (effectiveMode === 'image') {
    let visualPrompt = request.prompt;
    try {
      visualPrompt = await queryPollinationsText(
        `Translate to a concise vivid English image prompt (max 35 words, return only prompt): ${request.prompt}`,
        'image',
        []
      );
    } catch {
      visualPrompt = request.prompt;
    }
    return {
      text: `Imagem gerada pelo S.O.K para: **${request.prompt}**`,
      engine: 'S.O.K Fusão (Pollinations Flux)',
      mode: 'image',
      korvilAction,
      creation: {
        type: 'image',
        title: summarizeTitle(request.prompt, 'Imagem'),
        mediaUrl: buildPollinationsImageUrl(visualPrompt),
      },
    };
  }

  const text = await queryPollinationsText(request.prompt, effectiveMode, request.history, {
    memoryContext: request.memoryContext,
    resumeContext: request.resumeContext,
    preference: request.enginePreference,
  });
  const creation = extractArtifactFromResponse(text, effectiveMode, request.prompt);
  return {
    text,
    engine:
      request.enginePreference === 'kimi'
        ? 'S.O.K Fusão (Kimi / Pollinations)'
        : 'S.O.K Fusão (Pollinations Base Direta)',
    mode: effectiveMode,
    korvilAction,
    creation,
  };
}

export async function requestSokTts(
  text: string,
  opts?: { voice?: string; gender?: 'male' | 'female' | 'auto' }
): Promise<{ audioBase64: string; mimeType: string; voice?: string } | null> {
  try {
    const res = await fetch('/api/sok/tts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        text,
        voice: opts?.voice,
        gender: opts?.gender || 'male',
      }),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { audioBase64?: string; mimeType?: string; voice?: string };
    if (!data.audioBase64) return null;
    return {
      audioBase64: data.audioBase64,
      mimeType: data.mimeType || 'audio/wav',
      voice: data.voice,
    };
  } catch {
    return null;
  }
}

export async function requestSokTranscribe(dataBase64: string, mimeType: string): Promise<string> {
  const res = await fetch('/api/sok/transcribe', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ dataBase64, mimeType }),
  });
  if (!res.ok) {
    const err = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(err.error || 'Erro ao transcrever áudio.');
  }
  const data = (await res.json()) as { text?: string };
  return data.text || '';
}

export async function getCreatorVaultStatus(
  creatorToken?: string | null
): Promise<VaultStatusResponse> {
  const headers: Record<string, string> = {};
  if (creatorToken) {
    headers.Authorization = `Bearer ${creatorToken}`;
  }
  const res = await fetch('/api/sok/vault/status', { headers });
  if (!res.ok) {
    throw new Error('Servidor do cofre indisponível.');
  }
  return (await res.json()) as VaultStatusResponse;
}

export async function claimCreatorVaultPasscode(
  passcode: string
): Promise<{ token: string; expiresAt: number }> {
  const res = await fetch('/api/sok/vault/claim', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ passcode }),
  });
  if (!res.ok) {
    const err = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(err.error || 'Erro ao configurar senha do criador.');
  }
  return (await res.json()) as { token: string; expiresAt: number };
}

export async function unlockCreatorVault(
  passcode: string,
  creatorEmail?: string
): Promise<{ token: string; expiresAt: number }> {
  const res = await fetch('/api/sok/vault/unlock', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ passcode, creatorEmail }),
  });
  if (!res.ok) {
    const err = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(err.error || 'Senha do criador inválida.');
  }
  return (await res.json()) as { token: string; expiresAt: number };
}

export async function listCreatorVaultKeys(creatorToken: string): Promise<SokVaultKeyMeta[]> {
  const res = await fetch('/api/sok/vault/keys', {
    headers: { Authorization: `Bearer ${creatorToken}` },
  });
  if (!res.ok) {
    const err = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(err.error || 'Erro ao carregar chaves do cofre.');
  }
  const data = (await res.json()) as { keys?: SokVaultKeyMeta[] };
  return data.keys || [];
}

export async function saveCreatorVaultKey(
  creatorToken: string,
  payload: {
    id?: string;
    name: string;
    value?: string;
    category: SokVaultCategory;
    siteUrl: string;
    repoSlug: string;
    activePath: string;
  }
): Promise<SokVaultKeyMeta> {
  const res = await fetch('/api/sok/vault/keys', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${creatorToken}`,
    },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const err = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(err.error || 'Erro ao salvar chave.');
  }
  const data = (await res.json()) as { key: SokVaultKeyMeta };
  return data.key;
}

export async function deleteCreatorVaultKey(creatorToken: string, id: string): Promise<void> {
  const res = await fetch(`/api/sok/vault/keys/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${creatorToken}`,
    },
    body: JSON.stringify({ confirmDelete: true }),
  });
  if (!res.ok) {
    const err = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(err.error || 'Erro ao remover chave.');
  }
}

export async function commitCreationToRepo(
  creatorToken: string,
  payload: {
    repoSlug?: string;
    filePath: string;
    content: string;
    commitMessage?: string;
    saveLocalCopy?: boolean;
  }
): Promise<SokRepoCommitResult> {
  const res = await fetch('/api/sok/repo/commit', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${creatorToken}`,
    },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const err = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(err.error || 'Erro ao publicar commit no GitHub.');
  }
  return (await res.json()) as SokRepoCommitResult;
}

export async function getSokAutomationStatus(): Promise<SokAutomationStatus | null> {
  try {
    const res = await fetch('/api/sok/automation/status');
    if (!res.ok) return null;
    return (await res.json()) as SokAutomationStatus;
  } catch {
    return null;
  }
}

export async function runSokAutonomousToday(
  creatorToken?: string | null
): Promise<{
  summary: string;
  status: SokAutomationStatus;
  dueReminders: SokReminder[];
  repoCommit?: SokRepoCommitResult;
} | null> {
  try {
    const headers: Record<string, string> = {};
    if (creatorToken) {
      headers.Authorization = `Bearer ${creatorToken}`;
    }
    const res = await fetch('/api/sok/automation/run-today', {
      method: 'POST',
      headers,
    });
    if (!res.ok) return null;
    return (await res.json()) as {
      summary: string;
      status: SokAutomationStatus;
      dueReminders: SokReminder[];
      repoCommit?: SokRepoCommitResult;
    };
  } catch {
    return null;
  }
}

export async function triggerSokServerBackup(): Promise<{
  ok: boolean;
  backup: { fileName: string; totalBackups: number };
  status: SokAutomationStatus;
} | null> {
  try {
    const res = await fetch('/api/sok/automation/backup', { method: 'POST' });
    if (!res.ok) return null;
    return (await res.json()) as {
      ok: boolean;
      backup: { fileName: string; totalBackups: number };
      status: SokAutomationStatus;
    };
  } catch {
    return null;
  }
}

export async function saveSokServerReminder(input: {
  id?: string;
  title: string;
  dueAt: number;
  completed?: boolean;
}): Promise<{ reminder: SokReminder; status: SokAutomationStatus } | null> {
  try {
    const res = await fetch('/api/sok/automation/reminders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    });
    if (!res.ok) return null;
    return (await res.json()) as { reminder: SokReminder; status: SokAutomationStatus };
  } catch {
    return null;
  }
}

export async function deleteSokServerReminder(id: string): Promise<SokAutomationStatus | null> {
  try {
    const res = await fetch(`/api/sok/automation/reminders/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { status?: SokAutomationStatus };
    return data.status || null;
  } catch {
    return null;
  }
}

export async function getSokConnectors(): Promise<{
  connectors: SokConnectorState[];
  serverSecretsConfigured: Record<string, boolean>;
} | null> {
  try {
    const res = await fetch('/api/sok/connectors');
    if (!res.ok) return null;
    return (await res.json()) as {
      connectors: SokConnectorState[];
      serverSecretsConfigured: Record<string, boolean>;
    };
  } catch {
    return null;
  }
}

export async function toggleSokConnector(
  id: SokConnectorId,
  connected: boolean,
  accountLabel?: string
): Promise<SokConnectorState[] | null> {
  try {
    const res = await fetch('/api/sok/connectors/toggle', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, connected, accountLabel }),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { connectors?: SokConnectorState[] };
    return data.connectors || null;
  } catch {
    return null;
  }
}

export async function getSokReleaseStatus(): Promise<{
  status: SokReleaseStatus;
  bridgeFiles: SokManualCodeFile[];
} | null> {
  try {
    const res = await fetch('/api/sok/release/status');
    if (!res.ok) return null;
    return (await res.json()) as {
      status: SokReleaseStatus;
      bridgeFiles: SokManualCodeFile[];
    };
  } catch {
    return null;
  }
}

export async function updateSokAppSnapshot(payload: {
  summary?: string;
  creationsCount: number;
  conversationsCount: number;
  foldersCount?: number;
}): Promise<{
  ok: boolean;
  status: SokReleaseStatus;
  versionEntry?: SokVersionEntry;
  bridgeFiles: SokManualCodeFile[];
  message: string;
} | null> {
  try {
    const res = await fetch('/api/sok/release/update', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (!res.ok) return null;
    return (await res.json()) as {
      ok: boolean;
      status: SokReleaseStatus;
      versionEntry?: SokVersionEntry;
      bridgeFiles: SokManualCodeFile[];
      message: string;
    };
  } catch {
    return null;
  }
}

export async function publishSokDualRepos(
  creatorToken: string | null,
  payload: {
    connectedConnectors: SokConnectorId[];
    sokRepoSlug?: string;
    kaiRepoSlug?: string;
  }
): Promise<SokReleasePublishResult> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (creatorToken) {
    headers.Authorization = `Bearer ${creatorToken}`;
  }
  const res = await fetch('/api/sok/release/publish', {
    method: 'POST',
    headers,
    body: JSON.stringify(payload),
  });
  const data = (await res.json().catch(() => null)) as SokReleasePublishResult | null;
  if (!data) {
    return {
      ok: false,
      reports: [],
      message: 'Servidor Node S.O.K inacessível no momento para realizar Commit e Push real.',
    };
  }
  return data;
}

export async function getSokPrePublishPreview(
  connectedConnectors: SokConnectorId[]
): Promise<SokPrePublishDiff | null> {
  try {
    const res = await fetch('/api/sok/release/preview', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ connectedConnectors }),
    });
    if (!res.ok) return null;
    return (await res.json()) as SokPrePublishDiff;
  } catch {
    return null;
  }
}

export async function getSokVersionHistory(): Promise<SokVersionEntry[]> {
  try {
    const res = await fetch('/api/sok/versions');
    if (!res.ok) return [];
    const data = (await res.json()) as { versions?: SokVersionEntry[] };
    return Array.isArray(data.versions) ? data.versions : [];
  } catch {
    return [];
  }
}

export async function restoreSokVersion(versionId: string): Promise<{
  ok: boolean;
  restored: SokVersionEntry;
  backupVersion: SokVersionEntry;
  restoredFilesCount: number;
  versions: SokVersionEntry[];
  message: string;
}> {
  const res = await fetch('/api/sok/versions/restore', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ versionId }),
  });
  const data = (await res.json().catch(() => ({}))) as {
    ok?: boolean;
    error?: string;
    restored?: SokVersionEntry;
    backupVersion?: SokVersionEntry;
    restoredFilesCount?: number;
    versions?: SokVersionEntry[];
    message?: string;
  };
  if (!res.ok || !data.ok || !data.restored || !data.backupVersion) {
    throw new Error(data.error || 'Erro ao restaurar versão no servidor S.O.K.');
  }
  return {
    ok: true,
    restored: data.restored,
    backupVersion: data.backupVersion,
    restoredFilesCount: data.restoredFilesCount || 0,
    versions: data.versions || [],
    message: data.message || `${data.restored.label} restaurada.`,
  };
}

export async function getSokServerMemory(): Promise<SokMemoryItem[]> {
  try {
    const res = await fetch('/api/sok/memory');
    if (!res.ok) return [];
    const data = (await res.json()) as { items?: SokMemoryItem[] };
    return Array.isArray(data.items) ? data.items : [];
  } catch {
    return [];
  }
}

export async function saveSokServerMemory(
  kind: SokMemoryItem['kind'],
  content: string
): Promise<SokMemoryItem[] | null> {
  try {
    const res = await fetch('/api/sok/memory', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ kind, content }),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { items?: SokMemoryItem[] };
    return data.items || null;
  } catch {
    return null;
  }
}

export async function getSokAgentModules(): Promise<SokAgentModule[]> {
  try {
    const res = await fetch('/api/sok/agent/modules');
    if (!res.ok) return DEFAULT_SOK_AGENT_MODULES;
    const data = (await res.json()) as { modules?: SokAgentModule[] };
    return Array.isArray(data.modules) && data.modules.length > 0
      ? data.modules
      : DEFAULT_SOK_AGENT_MODULES;
  } catch {
    return DEFAULT_SOK_AGENT_MODULES;
  }
}

export async function saveSokAgentModule(
  payload: Partial<SokAgentModule>
): Promise<SokAgentModule[] | null> {
  try {
    const res = await fetch('/api/sok/agent/modules', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { modules?: SokAgentModule[] };
    return data.modules || null;
  } catch {
    return null;
  }
}

export async function toggleSokAgentModuleServer(
  id: string,
  enabled: boolean
): Promise<SokAgentModule[] | null> {
  try {
    const res = await fetch('/api/sok/agent/modules/toggle', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, enabled }),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { modules?: SokAgentModule[] };
    return data.modules || null;
  } catch {
    return null;
  }
}

export async function listAgentWorkspaceFiles(
  dir: 'sok' | 'sok-app' | 'creations'
): Promise<Array<{ filePath: string; bytes: number; updatedAt: number }>> {
  const res = await fetch('/api/sok/agent/tools/files', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action: 'list', dir }),
  });
  if (!res.ok) return [];
  const data = (await res.json()) as {
    files?: Array<{ filePath: string; bytes: number; updatedAt: number }>;
  };
  return data.files || [];
}

export async function readAgentWorkspaceFile(
  filePath: string
): Promise<{ filePath: string; content: string; bytes: number }> {
  const res = await fetch('/api/sok/agent/tools/files', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action: 'read', filePath }),
  });
  const data = (await res.json()) as {
    ok?: boolean;
    error?: string;
    filePath?: string;
    content?: string;
    bytes?: number;
  };
  if (!res.ok || !data.ok) {
    throw new Error(data.error || 'Erro ao ler arquivo.');
  }
  return {
    filePath: data.filePath || filePath,
    content: data.content || '',
    bytes: data.bytes || 0,
  };
}

export async function writeAgentWorkspaceFile(
  filePath: string,
  content: string,
  reason?: string
): Promise<{ savedPath: string; backupVersionLabel: string }> {
  const res = await fetch('/api/sok/agent/tools/files', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action: 'write', filePath, content, reason }),
  });
  const data = (await res.json()) as {
    ok?: boolean;
    error?: string;
    savedPath?: string;
    backupVersionLabel?: string;
  };
  if (!res.ok || !data.ok) {
    throw new Error(data.error || 'Erro ao salvar arquivo.');
  }
  return {
    savedPath: data.savedPath || filePath,
    backupVersionLabel: data.backupVersionLabel || 'Auto-Backup',
  };
}

export async function runAgentVerificationCommand(
  commandId: 'typecheck' | 'build' | 'lint' | 'health'
): Promise<{ ok: boolean; command: string; exitCode: number; output: string }> {
  const res = await fetch('/api/sok/agent/tools/command', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ commandId }),
  });
  const data = (await res.json()) as {
    ok?: boolean;
    error?: string;
    command?: string;
    exitCode?: number;
    output?: string;
  };
  if (!res.ok && data.error) {
    throw new Error(data.error);
  }
  return {
    ok: Boolean(data.ok),
    command: data.command || commandId,
    exitCode: typeof data.exitCode === 'number' ? data.exitCode : 1,
    output: data.output || '',
  };
}

export async function executeSokAgentLoop(payload: {
  patternId: SokAgentPatternId;
  goal: string;
  moduleIds?: string[];
  targetFile?: string;
  requestedContent?: string;
  commandId?: 'typecheck' | 'build' | 'lint' | 'health';
}): Promise<SokAgentLoopResult> {
  const res = await fetch('/api/sok/agent/execute-loop', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = (await res.json().catch(() => null)) as
    | (SokAgentLoopResult & { error?: string })
    | null;
  if (!res.ok || !data) {
    throw new Error(data?.error || 'Erro ao executar loop do Agente S.O.K.');
  }
  return data;
}

export async function analyzeSokScannerFrames(payload: {
  inputKind: SokScannerInputKind;
  frames: Array<{ mimeType: string; dataBase64: string }>;
  userNote?: string;
  config?: Partial<SokScannerConfig>;
  memoryContext?: string[];
}): Promise<SokScannerAnalysisResult> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    throw new Error('Scanner precisa de conexão com a internet para enxergar com o Pollinations.');
  }

  try {
    const res = await fetch('/api/sok/scanner/analyze', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (res.ok) {
      const data = (await res.json()) as { ok?: boolean; result?: SokScannerAnalysisResult };
      if (data.result) {
        return data.result;
      }
    } else if (res.status !== 404) {
      const errData = (await res.json().catch(() => ({}))) as { error?: string };
      if (errData.error) {
        throw new Error(errData.error);
      }
    }
  } catch (err) {
    if (err instanceof Error && !/fetch|404|Failed to fetch/i.test(err.message)) {
      throw err;
    }
  }

  // Static / GitHub Pages fallback directly via Pollinations Vision priority #1
  const scannerPrompt = buildScannerVisionPrompt({
    inputKind: payload.inputKind,
    userNote: payload.userNote,
    config: payload.config,
    memoryContext: payload.memoryContext,
  });
  const polyRes = await queryPollinationsVision(payload.frames, scannerPrompt);
  return parseScannerVisionResponse({
    rawText: polyRes.text,
    inputKind: payload.inputKind,
    engine: `S.O.K Scanner · Pollinations (${polyRes.endpoint})`,
    usedPollinationsPriority: true,
  });
}

export interface SokGradleAndroidSpec {
  namespace: string;
  applicationId: string;
  minSdk: number;
  targetSdk: number;
  compileSdk: number;
  versionCode: number;
  versionName: string;
  apkFileName: string;
  sourceBundleFileName: string;
  hasCustomAssembleRelease: boolean;
}

export interface SokAndroidApkStatus {
  apkAvailable: boolean;
  localApkBuilt?: boolean;
  apkUrl: string | null;
  apkName: string | null;
  sourceBundleFileName?: string;
  sourceArtifactUrl?: string;
  version: string | null;
  directApkEndpoint?: string;
  zipUrl: string;
  installPageUrl?: string;
  publishedPagesInstallUrl?: string;
  androidPackageId: string;
  gradleSpec?: SokGradleAndroidSpec;
  actionsUrl: string;
  releasesUrl: string;
}

export interface SokGeneratedApkLinkResult {
  ok: boolean;
  apkReady: boolean;
  localApkBuilt: boolean;
  buildExecuted: boolean;
  apkFileName: string;
  sourceBundleFileName: string;
  downloadUrl: string;
  sourceArtifactUrl: string;
  serverApkEndpoint: string;
  zipDownloadUrl: string;
  installPageUrl: string;
  publishedPagesInstallUrl: string;
  releasesUrl: string;
  actionsUrl: string;
  workflowDispatched: boolean;
  gradleSpec: SokGradleAndroidSpec;
  message: string;
}

export interface SokApkBlobDownloadResult {
  blobUrl: string;
  fileName: string;
  contentType: string;
  sizeBytes: number;
  isRealApk: boolean;
}

const DEFAULT_GRADLE_SPEC: SokGradleAndroidSpec = {
  namespace: 'app.korvil.kai',
  applicationId: 'app.korvil.kai',
  minSdk: 24,
  targetSdk: 35,
  compileSdk: 35,
  versionCode: 1,
  versionName: '1.0.0',
  apkFileName: 'kai-app-v1.0.0-release.apk',
  sourceBundleFileName: 'kai-app-v1.0.0-sok-artifact.zip',
  hasCustomAssembleRelease: true,
};

export async function getSokAndroidApkStatus(): Promise<SokAndroidApkStatus> {
  const origin =
    typeof window !== 'undefined' ? window.location.origin : 'https://korvil-app.github.io/kai-app';
  const fallback: SokAndroidApkStatus = {
    apkAvailable: false,
    localApkBuilt: false,
    apkUrl: null,
    apkName: DEFAULT_GRADLE_SPEC.apkFileName,
    sourceBundleFileName: DEFAULT_GRADLE_SPEC.sourceBundleFileName,
    sourceArtifactUrl: `${origin}/api/sok/android/source-artifact`,
    version: DEFAULT_GRADLE_SPEC.versionName,
    zipUrl: '/api/sok/android/project.zip',
    installPageUrl: `${origin}/?autoinstall=1`,
    publishedPagesInstallUrl: 'https://korvil-app.github.io/kai-app/?autoinstall=1',
    androidPackageId: DEFAULT_GRADLE_SPEC.applicationId,
    gradleSpec: DEFAULT_GRADLE_SPEC,
    actionsUrl: 'https://github.com/korvil-app/kai-app/actions',
    releasesUrl: 'https://github.com/korvil-app/kai-app/releases',
  };
  try {
    const res = await fetch('/api/sok/android/apk-status');
    if (!res.ok) return fallback;
    const data = (await res.json()) as Partial<SokAndroidApkStatus>;
    return { ...fallback, ...data };
  } catch {
    return fallback;
  }
}

export async function generateSokApkDownloadLink(): Promise<SokGeneratedApkLinkResult> {
  const origin =
    typeof window !== 'undefined' ? window.location.origin : 'https://korvil-app.github.io/kai-app';
  const fallback: SokGeneratedApkLinkResult = {
    ok: true,
    apkReady: false,
    localApkBuilt: false,
    buildExecuted: false,
    apkFileName: DEFAULT_GRADLE_SPEC.apkFileName,
    sourceBundleFileName: DEFAULT_GRADLE_SPEC.sourceBundleFileName,
    downloadUrl: `https://github.com/korvil-app/kai-app/releases/download/kai-app-latest-apk/${DEFAULT_GRADLE_SPEC.apkFileName}`,
    sourceArtifactUrl: `${origin}/api/sok/android/source-artifact`,
    serverApkEndpoint: `${origin}/api/sok/android/apk`,
    zipDownloadUrl: `${origin}/api/sok/android/project.zip`,
    installPageUrl: `${origin}/?autoinstall=1`,
    publishedPagesInstallUrl: 'https://korvil-app.github.io/kai-app/?autoinstall=1',
    releasesUrl: 'https://github.com/korvil-app/kai-app/releases/tag/kai-app-latest-apk',
    actionsUrl: 'https://github.com/korvil-app/kai-app/actions',
    workflowDispatched: false,
    gradleSpec: DEFAULT_GRADLE_SPEC,
    message: `Link configurado conforme android/app/build.gradle (${DEFAULT_GRADLE_SPEC.applicationId} v${DEFAULT_GRADLE_SPEC.versionName}).`,
  };

  try {
    const res = await fetch('/api/sok/android/generate-apk-link', { method: 'POST' });
    if (!res.ok) return fallback;
    const data = (await res.json()) as Partial<SokGeneratedApkLinkResult>;
    return { ...fallback, ...data };
  } catch {
    return fallback;
  }
}

export async function fetchApkOrArtifactBlobUrl(
  linkInfo: SokGeneratedApkLinkResult
): Promise<SokApkBlobDownloadResult | null> {
  // 1) If a real compiled local APK exists on the server, fetch it directly as a temporary blob URL
  if (linkInfo.localApkBuilt && linkInfo.serverApkEndpoint) {
    try {
      const res = await fetch(linkInfo.serverApkEndpoint);
      if (res.ok) {
        const blob = await res.blob();
        return {
          blobUrl: URL.createObjectURL(blob),
          fileName: linkInfo.apkFileName || DEFAULT_GRADLE_SPEC.apkFileName,
          contentType: blob.type || 'application/vnd.android.package-archive',
          sizeBytes: blob.size,
          isRealApk: true,
        };
      }
    } catch {
      // Fall through to assembleRelease artifact bundle
    }
  }

  // 2) Otherwise fetch the custom assembleRelease K-AI source artifact bundle from the server
  const candidates = [
    { url: linkInfo.sourceArtifactUrl, name: linkInfo.sourceBundleFileName || DEFAULT_GRADLE_SPEC.sourceBundleFileName },
    { url: '/api/sok/android/source-artifact', name: DEFAULT_GRADLE_SPEC.sourceBundleFileName },
    { url: '/api/sok/android/project.zip', name: 'kai-app-android.zip' },
  ];

  for (const cand of candidates) {
    if (!cand.url) continue;
    try {
      const res = await fetch(cand.url);
      if (res.ok) {
        const blob = await res.blob();
        return {
          blobUrl: URL.createObjectURL(blob),
          fileName: cand.name,
          contentType: blob.type || 'application/zip',
          sizeBytes: blob.size,
          isRealApk: false,
        };
      }
    } catch {
      // Try next candidate
    }
  }

  // 3) Offline / static client-side fallback generating temporary blob URL locally
  const files = getAndroidNativeProjectFiles('https://korvil-app.github.io/kai-app/');
  const zipBytes = createZipArchiveUint8(files);
  const blob = new Blob([zipBytes.buffer as ArrayBuffer], { type: 'application/zip' });
  return {
    blobUrl: URL.createObjectURL(blob),
    fileName: 'kai-app-android.zip',
    contentType: 'application/zip',
    sizeBytes: blob.size,
    isRealApk: false,
  };
}

export async function downloadSokAndroidZipBundle(): Promise<void> {
  try {
    const res = await fetch('/api/sok/android/project.zip');
    if (res.ok && res.headers.get('content-type')?.includes('zip')) {
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'kai-app-android.zip';
      a.click();
      URL.revokeObjectURL(url);
      return;
    }
  } catch {
    // Fall through to pure-TS client ZIP generator
  }

  const files = getAndroidNativeProjectFiles('https://korvil-app.github.io/kai-app/');
  const zipBytes = createZipArchiveUint8(files);
  const blob = new Blob([zipBytes.buffer as ArrayBuffer], { type: 'application/zip' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'kai-app-android.zip';
  a.click();
  URL.revokeObjectURL(url);
}

export async function autonomousWebResearchAndImport(
  queryOrUrl: string
): Promise<SokWebResearchBlueprint> {
  const clean = queryOrUrl.trim();
  if (!clean) {
    throw new Error('Informe um tema, interface ou URL para pesquisar.');
  }

  try {
    const res = await fetch('/api/sok/research-import', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ queryOrUrl: clean }),
    });
    if (res.ok) {
      const data = (await res.json()) as { ok?: boolean; blueprint?: SokWebResearchBlueprint };
      if (data.blueprint) {
        return data.blueprint;
      }
    }
  } catch {
    // Fallback to static Pollinations autonomous synthesis below
  }

  // Static / GitHub Pages zero-key fallback
  const safeTitle = summarizeTitle(clean, 'Experiência TV K-AI');
  let aiSummary = `Pesquisa autônoma "${clean}" mapeada e pronta para replicação direta na memória do S.O.K.`;
  try {
    const polyText = await queryPollinationsText(
      `Sem precisar de print, liste em português em 3 linhas curtas os menus laterais, botões e ferramentas principais para replicar "${clean}" com visual de Smart TV no K-AI.`,
      'site',
      []
    );
    if (polyText.trim()) aiSummary = polyText.trim().slice(0, 320);
  } catch {
    // Keep default summary
  }

  const sidebarItems = ['Início TV K-AI', 'Voz Contínua', 'Pesquisa Autônoma', 'Ferramentas K-O.R', 'Memória S.O.K'];
  const buttons = ['Ativar Voz TV', 'Pesquisar Web', 'Executar Ciclo', 'Salvar no S.O.K'];
  const toolsToReplicate = ['Menu Lateral Inteligente', 'Painel TV Interativo', 'Busca Web sem Print', 'Sincronizador K-O.R'];

  return {
    id: `wb_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    query: clean,
    sources: [],
    layoutFeatures: [
      'Experiência ampla estilo Smart TV com navegação direta',
      'Menu lateral com ferramentas integradas ao ciclo S.O.K',
      'Resposta fluida por voz contínua em tempo real',
    ],
    sidebarItems,
    buttons,
    toolsToReplicate,
    replicatedCode: `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/><title>${safeTitle.replace(/</g, '&lt;')}</title><style>body{margin:0;font-family:system-ui,sans-serif;background:#060913;color:#f1f5f9;display:flex;min-height:100vh}aside{width:240px;background:#0c1324;border-right:1px solid #1e293b;padding:20px}main{flex:1;padding:28px}.card{padding:16px;border-radius:14px;background:#0f172a;border:1px solid #1e293b;margin-top:12px}</style></head><body><aside><h2>K-AI TV</h2>${sidebarItems.map((s) => `<div style="padding:8px 0;border-bottom:1px solid #1e293b">${s}</div>`).join('')}</aside><main><h1>${safeTitle.replace(/</g, '&lt;')}</h1><p>${aiSummary.replace(/</g, '&lt;')}</p><div class="card">${toolsToReplicate.join(' · ')}</div></main></body></html>`,
    memorySummary: aiSummary,
    createdAt: Date.now(),
  };
}

export async function persistCreationFilesToSokSource(
  files: Array<{ path: string; content: string }>,
  reason = 'Ciclo Completo S.O.K (K-AI -> K-B.D -> K-O.R -> K-AI)'
): Promise<number> {
  let savedCount = 0;
  for (const file of files) {
    try {
      await writeAgentWorkspaceFile(file.path, file.content, reason);
      savedCount += 1;
    } catch {
      // Ignore gracefully when running without Node backend (e.g. static Pages mode)
    }
  }
  return savedCount;
}

export interface SokMaleVoiceDiscoveredTool {
  id: string;
  name: string;
  role: string;
  sourceUrl: string;
}

export interface SokMaleVoiceInstallResult {
  ok: boolean;
  filePath: string;
  code: string;
  sources: SokSource[];
  discoveredTools: SokMaleVoiceDiscoveredTool[];
  installedProfile: Partial<SokKaiVoiceProfile> & {
    voiceGender: 'male';
    ttsVoiceName: string;
    voicePitch: number;
    voiceRate: number;
    installedMaleVoicePackage: NonNullable<SokKaiVoiceProfile['installedMaleVoicePackage']>;
  };
}

export async function discoverAndInstallMaleVoice(): Promise<SokMaleVoiceInstallResult> {
  try {
    const res = await fetch('/api/sok/voice/discover-and-install', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
    });
    if (res.ok) {
      const data = (await res.json()) as SokMaleVoiceInstallResult;
      if (data.ok && data.installedProfile) {
        return data;
      }
    }
  } catch {
    // Fallback below if running static / offline
  }

  const installedAt = Date.now();
  const sources: SokSource[] = [
    {
      title: 'Gemini Speech Generation — Orus & Charon (Vozes Masculinas)',
      uri: 'https://ai.google.dev/gemini-api/docs/speech-generation',
    },
    {
      title: 'MDN Web Speech API — SpeechSynthesis',
      uri: 'https://developer.mozilla.org/en-US/docs/Web/API/SpeechSynthesis',
    },
  ];
  const code = `// Ferramenta de Voz Masculina instalada pelo S.O.K
export const KAI_MALE_VOICE_CONFIG = {
  voiceGender: 'male' as const,
  ttsVoiceName: 'Orus',
  fallbackTtsVoices: ['Orus', 'Charon', 'Fenrir', 'Puck'] as const,
  voicePitch: 0.86,
  voiceRate: 1.03,
  installedAt: ${installedAt},
} as const;
`;

  return {
    ok: true,
    filePath: 'sok/tools/voz_masculina_kai.ts',
    code,
    sources,
    discoveredTools: [
      {
        id: 'gemini_orus_male',
        name: 'Orus · Voz Neural Masculina (Gemini TTS)',
        role: 'Voz masculina padrão do Kai no chat e na voz ao vivo',
        sourceUrl: sources[0].uri,
      },
      {
        id: 'webspeech_male_ptbr',
        name: 'Filtro Masculino PT-BR + Calibração de Timbre',
        role: 'Substitui vozes femininas (Kore/Maria/Francisca) por perfil masculino calibrado',
        sourceUrl: sources[1].uri,
      },
    ],
    installedProfile: {
      voiceGender: 'male',
      ttsVoiceName: 'Orus',
      voiceName: '',
      voicePitch: 0.86,
      voiceRate: 1.03,
      installedMaleVoicePackage: {
        id: 'kai_male_voice_orus',
        label: 'Orus + Filtro Masculino PT-BR (S.O.K)',
        sourceUrl: sources[0].uri,
        engine: 'S.O.K Neural Masculina (Orus) + Web Speech Calibration',
        installedAt,
      },
    },
  };
}

export interface SokWebNavigateAndCodeResult {
  text: string;
  engine: string;
  mode: 'browse';
  browsePage?: SokBrowsePage;
  visitedPages?: SokBrowsePage[];
  sources: SokSource[];
  creation?: {
    type: SokCreation['type'];
    title: string;
    code?: string;
    language?: string;
  };
}

export async function navigateWebAndCreateCode(
  prompt: string
): Promise<SokWebNavigateAndCodeResult> {
  const clean = prompt.trim();
  try {
    const res = await fetch('/api/sok/web-navigate-and-code', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ prompt: clean }),
    });
    if (res.ok) {
      const data = (await res.json()) as SokWebNavigateAndCodeResult;
      if (data.text || data.creation) {
        return data;
      }
    }
  } catch {
    // Fallback to Pollinations autonomous code generation below
  }

  const text = await queryPollinationsText(
    `Navegue pelo tema "${clean}", explique objetivamente o que encontrou e gere um bloco único \`\`\`html ... \`\`\` funcional para mostrar na tela.`,
    'site',
    []
  );
  const extracted = extractArtifactFromResponse(text, 'site', clean);
  return {
    text,
    engine: 'S.O.K · Navegador Web + Pollinations',
    mode: 'browse',
    sources: [],
    creation: extracted || {
      type: 'site',
      title: summarizeTitle(clean, 'Código Web S.O.K'),
      code: `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"/><title>${summarizeTitle(clean, 'S.O.K Web')}</title><style>body{margin:0;font-family:system-ui,sans-serif;background:#090d16;color:#f1f5f9;padding:24px}</style></head><body><h1>${summarizeTitle(clean, 'S.O.K Web')}</h1><pre style="white-space:pre-wrap;font-family:inherit;line-height:1.6">${text.replace(/</g, '&lt;')}</pre></body></html>`,
      language: 'html',
    },
  };
}





