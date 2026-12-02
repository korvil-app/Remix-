import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import {
  buildKaiAppDeployWorkflowYml,
  buildKaiAppBridgeManifestJson,
  buildKaiAppSokClientBridgeTs,
  buildSokBridgeManifestJson,
  SOK_REPOS_CONFIG,
} from './repoBridge.ts';
import { SOK_CONNECTORS } from './connectors.ts';
import type {
  SokConnectorId,
  SokConnectorState,
  SokManualCodeFile,
  SokPendingUpdateSnapshot,
  SokPrePublishChangeItem,
  SokPrePublishDiff,
  SokReleaseStatus,
  SokRepoCommitResult,
  SokRepoPushReport,
  SokVaultCategory,
  SokVaultKeyMeta,
  SokVersionEntry,
} from './types.ts';

interface StoredVaultEntry extends SokVaultKeyMeta {
  encryptedValue: string;
  iv: string;
  tag: string;
}

interface EncryptedVaultDisk {
  creatorEmail: string;
  passcodeHash?: string;
  passcodeSalt?: string;
  entries: StoredVaultEntry[];
}

const WORKSPACE_ROOT = path.resolve(process.cwd());
const VAULT_FILE = path.resolve(WORKSPACE_ROOT, '.sok-vault.enc.json');
const VAULT_KEY_FILE = path.resolve(WORKSPACE_ROOT, '.sok-vault.key');
const CONNECTORS_FILE = path.resolve(WORKSPACE_ROOT, '.sok-connectors.json');
const RELEASE_FILE = path.resolve(WORKSPACE_ROOT, '.sok-release.json');
const VERSIONS_FILE = path.resolve(WORKSPACE_ROOT, '.sok-versions.json');
const VERSION_SNAPSHOTS_DIR = path.resolve(WORKSPACE_ROOT, '.sok-backups', 'versions');
const PUBLISHED_HASHES_FILE = path.resolve(WORKSPACE_ROOT, '.sok-published-hashes.json');
const SESSION_SECRET =
  process.env.SOK_SESSION_SECRET?.trim() || crypto.randomBytes(32).toString('hex');

const DEFAULT_CREATOR_EMAIL = (
  process.env.SOK_CREATOR_EMAIL?.trim() || 'sistemak.srv@gmail.com'
).toLowerCase();

function getMasterKey(): Buffer {
  const envMaster = process.env.SOK_VAULT_MASTER_KEY?.trim();
  if (envMaster) {
    return crypto.createHash('sha256').update(envMaster).digest();
  }
  if (fs.existsSync(VAULT_KEY_FILE)) {
    const hex = fs.readFileSync(VAULT_KEY_FILE, 'utf8').trim();
    if (/^[a-f0-9]{64}$/i.test(hex)) {
      return Buffer.from(hex, 'hex');
    }
  }
  const generated = crypto.randomBytes(32);
  fs.writeFileSync(VAULT_KEY_FILE, generated.toString('hex'), { mode: 0o600 });
  return generated;
}

function readVaultDisk(): EncryptedVaultDisk {
  if (!fs.existsSync(VAULT_FILE)) {
    return { creatorEmail: DEFAULT_CREATOR_EMAIL, entries: [] };
  }
  try {
    const raw = fs.readFileSync(VAULT_FILE, 'utf8');
    const parsed = JSON.parse(raw) as EncryptedVaultDisk;
    return {
      creatorEmail: parsed.creatorEmail || DEFAULT_CREATOR_EMAIL,
      passcodeHash: parsed.passcodeHash,
      passcodeSalt: parsed.passcodeSalt,
      entries: Array.isArray(parsed.entries) ? parsed.entries : [],
    };
  } catch {
    return { creatorEmail: DEFAULT_CREATOR_EMAIL, entries: [] };
  }
}

function writeVaultDisk(data: EncryptedVaultDisk): void {
  fs.writeFileSync(VAULT_FILE, JSON.stringify(data, null, 2), { mode: 0o600 });
}

function encryptSecret(plaintext: string): { encryptedValue: string; iv: string; tag: string } {
  const key = getMasterKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return {
    encryptedValue: encrypted.toString('base64'),
    iv: iv.toString('base64'),
    tag: tag.toString('base64'),
  };
}

function decryptSecret(entry: StoredVaultEntry): string | null {
  try {
    const key = getMasterKey();
    const decipher = crypto.createDecipheriv(
      'aes-256-gcm',
      key,
      Buffer.from(entry.iv, 'base64')
    );
    decipher.setAuthTag(Buffer.from(entry.tag, 'base64'));
    const decrypted = Buffer.concat([
      decipher.update(Buffer.from(entry.encryptedValue, 'base64')),
      decipher.final(),
    ]);
    return decrypted.toString('utf8');
  } catch {
    return null;
  }
}

function safeTimingEqual(a: string, b: string): boolean {
  const ha = crypto.createHash('sha256').update(a).digest();
  const hb = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(ha, hb);
}

export function getVaultStatus(authHeader?: string) {
  const disk = readVaultDisk();
  const hasEnvPasscode = Boolean(process.env.SOK_CREATOR_PASSCODE?.trim());
  const hasPasscodeClaimed = Boolean(disk.passcodeHash && disk.passcodeSalt);
  const unlocked = verifyCreatorBearer(authHeader);
  const hasRepoToken = Boolean(getVaultSecret('SOK_REPO_TOKEN'));

  return {
    unlocked,
    hasEnvPasscode,
    hasPasscodeClaimed,
    creatorEmail: disk.creatorEmail,
    hasRepoToken,
    totalKeys: disk.entries.length,
  };
}

export function issueCreatorSessionToken(email = DEFAULT_CREATOR_EMAIL): {
  token: string;
  expiresAt: number;
} {
  const expiresAt = Date.now() + 12 * 60 * 60 * 1000;
  const payload = Buffer.from(
    JSON.stringify({ role: 'creator', email, exp: expiresAt }),
    'utf8'
  ).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  return { token: `${payload}.${sig}`, expiresAt };
}

export function verifyCreatorBearer(authHeader?: string): boolean {
  if (!authHeader || !authHeader.startsWith('Bearer ')) return false;
  const token = authHeader.slice(7).trim();
  const dot = token.indexOf('.');
  if (dot <= 0) return false;
  const payload = token.slice(0, dot);
  const sig = token.slice(dot + 1);
  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(payload)
    .digest('base64url');
  if (!safeTimingEqual(sig, expectedSig)) return false;
  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
      role?: string;
      exp?: number;
    };
    return parsed.role === 'creator' && typeof parsed.exp === 'number' && parsed.exp > Date.now();
  } catch {
    return false;
  }
}

export function claimCreatorPasscode(passcode: string): { token: string; expiresAt: number } {
  const clean = passcode.trim();
  if (clean.length < 6 || clean.length > 128) {
    throw new Error('A senha do criador deve ter entre 6 e 128 caracteres.');
  }
  if (process.env.SOK_CREATOR_PASSCODE?.trim()) {
    throw new Error('Uma senha do criador já está definida nas variáveis do servidor.');
  }
  const disk = readVaultDisk();
  if (disk.passcodeHash && disk.passcodeSalt) {
    throw new Error('O cofre do criador já foi reivindicado. Use a senha salva para desbloquear.');
  }
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(clean, salt, 64).toString('hex');
  disk.passcodeSalt = salt;
  disk.passcodeHash = hash;
  writeVaultDisk(disk);
  return issueCreatorSessionToken(disk.creatorEmail);
}

export function unlockCreatorVault(
  passcode: string,
  creatorEmail?: string
): { token: string; expiresAt: number } {
  const clean = passcode.trim();
  if (!clean) {
    throw new Error('Informe a senha do criador.');
  }
  const disk = readVaultDisk();
  if (creatorEmail && creatorEmail.trim().toLowerCase() !== disk.creatorEmail.toLowerCase()) {
    throw new Error('Acesso restrito exclusivamente ao criador autorizado do S.O.K.');
  }

  const envPass = process.env.SOK_CREATOR_PASSCODE?.trim();
  if (envPass) {
    if (!safeTimingEqual(clean, envPass)) {
      throw new Error('Senha do criador incorreta.');
    }
    return issueCreatorSessionToken(disk.creatorEmail);
  }

  if (!disk.passcodeHash || !disk.passcodeSalt) {
    throw new Error('Defina primeiro a senha do criador para ativar o cofre.');
  }
  const candidate = crypto.scryptSync(clean, disk.passcodeSalt, 64).toString('hex');
  if (!safeTimingEqual(candidate, disk.passcodeHash)) {
    throw new Error('Senha do criador incorreta.');
  }
  return issueCreatorSessionToken(disk.creatorEmail);
}

export function listVaultKeysMeta(): SokVaultKeyMeta[] {
  const disk = readVaultDisk();
  return disk.entries.map(({ encryptedValue: _ev, iv: _iv, tag: _tag, ...meta }) => meta);
}

export function saveVaultKey(input: {
  id?: string;
  name: string;
  value?: string;
  category: SokVaultCategory;
  siteUrl: string;
  repoSlug: string;
  activePath: string;
}): SokVaultKeyMeta {
  const cleanName = input.name.trim().toUpperCase();
  if (!/^[A-Z0-9_]{2,64}$/.test(cleanName)) {
    throw new Error('Nome da chave inválido. Use letras, números e underline (ex: SOK_REPO_TOKEN).');
  }
  const category: SokVaultCategory =
    input.category === 'token' || input.category === 'secret' || input.category === 'ai_api'
      ? input.category
      : 'secret';

  const cleanSite = input.siteUrl.trim().slice(0, 300);
  if (cleanSite && !/^https?:\/\//i.test(cleanSite)) {
    throw new Error('Link do site deve começar com http:// ou https://.');
  }

  const cleanRepo = (input.repoSlug.trim() || 'korvil-app/sok').slice(0, 140);
  if (!/^[a-zA-Z0-9_.-]+\/[a-zA-Z0-9_.-]+$/.test(cleanRepo)) {
    throw new Error('Repositório GitHub deve seguir o formato dono/repositorio (ex: korvil-app/sok).');
  }

  const cleanPath = (input.activePath.trim() || 'server.ts · /api/sok').slice(0, 180);
  const disk = readVaultDisk();
  const existingIdx = disk.entries.findIndex(
    (e) => (input.id && e.id === input.id) || e.name === cleanName
  );
  const now = Date.now();
  const rawValue = input.value?.trim() || '';

  if (existingIdx === -1 && !rawValue) {
    throw new Error('Digite o valor da chave para salvar no cofre.');
  }

  const existing = existingIdx >= 0 ? disk.entries[existingIdx] : null;
  const encrypted = rawValue
    ? encryptSecret(rawValue)
    : {
        encryptedValue: existing!.encryptedValue,
        iv: existing!.iv,
        tag: existing!.tag,
      };

  const entry: StoredVaultEntry = {
    id: existing?.id || `key_${now}_${crypto.randomBytes(3).toString('hex')}`,
    name: cleanName,
    category,
    siteUrl: cleanSite,
    repoSlug: cleanRepo,
    activePath: cleanPath,
    maskedPreview: 'Protegida e ativa (oculta)',
    active: true,
    createdAt: existing?.createdAt || now,
    updatedAt: now,
    ...encrypted,
  };

  if (existingIdx >= 0) {
    disk.entries[existingIdx] = entry;
  } else {
    disk.entries.unshift(entry);
  }
  writeVaultDisk(disk);

  const { encryptedValue: _ev, iv: _iv, tag: _tag, ...meta } = entry;
  return meta;
}

export function deleteVaultKey(id: string): boolean {
  const disk = readVaultDisk();
  const next = disk.entries.filter((e) => e.id !== id);
  if (next.length === disk.entries.length) {
    return false;
  }
  disk.entries = next;
  writeVaultDisk(disk);
  return true;
}

export function getVaultSecret(keyName: string): string | null {
  const disk = readVaultDisk();
  const entry = disk.entries.find((e) => e.name === keyName.toUpperCase() && e.active);
  if (entry) {
    const val = decryptSecret(entry);
    if (val) return val;
  }
  const envVal = process.env[keyName]?.trim();
  if (envVal && envVal !== 'MY_GEMINI_API_KEY') {
    return envVal;
  }
  return null;
}

export function getConfiguredRepoSlug(): string {
  const disk = readVaultDisk();
  const repoEntry = disk.entries.find((e) => e.name === 'SOK_REPO_TOKEN' && e.active);
  return repoEntry?.repoSlug || 'korvil-app/sok';
}

function sanitizeRepoFilePath(rawPath: string): string {
  const normalized = rawPath.replace(/\\/g, '/').replace(/^\/+/, '').trim();
  if (!normalized || normalized.includes('..') || normalized.length > 220) {
    throw new Error('Caminho de arquivo inválido para publicação no repositório.');
  }
  const lower = normalized.toLowerCase();
  if (
    lower.startsWith('.git') ||
    lower.startsWith('node_modules') ||
    lower.includes('.env') ||
    lower.includes('.sok-vault')
  ) {
    throw new Error('Caminho protegido não pode ser sobrescrito automaticamente.');
  }
  return normalized;
}

export function writeWorkspaceFileSafe(relPath: string, content: string): string {
  const cleanRel = sanitizeRepoFilePath(relPath);
  const topSegment = cleanRel.split('/')[0];
  if (!['creations', 'sok', 'sok-app'].includes(topSegment)) {
    throw new Error('Criação automática permitida apenas dentro de /creations, /sok ou /sok-app.');
  }
  if (cleanRel === 'sok/vaultServer.ts' || cleanRel === 'sok/agentRunnerServer.ts') {
    throw new Error('Arquivo de segurança protegido contra alteração automática.');
  }
  const target = path.resolve(WORKSPACE_ROOT, cleanRel);
  const allowedBase = path.resolve(WORKSPACE_ROOT, topSegment);
  if (!target.startsWith(allowedBase + path.sep)) {
    throw new Error('Caminho fora da pasta autorizada.');
  }
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.writeFileSync(target, content, 'utf8');
  return cleanRel;
}

async function fetchGitHubFileSha(
  repoSlug: string,
  filePath: string,
  token: string
): Promise<string | undefined> {
  const encodedPath = filePath.split('/').map(encodeURIComponent).join('/');
  const res = await fetch(`https://api.github.com/repos/${repoSlug}/contents/${encodedPath}`, {
    headers: {
      Accept: 'application/vnd.github+json',
      Authorization: `Bearer ${token}`,
      'User-Agent': 'SOK-Korvil-Publisher',
    },
  });
  if (!res.ok) return undefined;
  const data = (await res.json()) as { sha?: string };
  return data.sha;
}

export async function commitFileToGitHub(params: {
  repoSlug?: string;
  filePath: string;
  content: string;
  commitMessage?: string;
}): Promise<SokRepoCommitResult> {
  const token = getVaultSecret('SOK_REPO_TOKEN');
  const repoSlug = (params.repoSlug?.trim() || getConfiguredRepoSlug()).replace(/\.git$/i, '');
  if (!/^[a-zA-Z0-9_.-]+\/[a-zA-Z0-9_.-]+$/.test(repoSlug)) {
    throw new Error('Repositório inválido. Use o formato korvil-app/sok.');
  }

  const cleanPath = sanitizeRepoFilePath(params.filePath);
  if (!token) {
    throw new Error(
      'Chave SOK_REPO_TOKEN não encontrada no Cofre do Criador. Cadastre SOK_REPO_TOKEN para commitar automaticamente no GitHub.'
    );
  }

  const encodedPath = cleanPath.split('/').map(encodeURIComponent).join('/');
  const endpoint = `https://api.github.com/repos/${repoSlug}/contents/${encodedPath}`;
  const commitMessage =
    params.commitMessage?.trim().slice(0, 160) || `feat(sok): publicar ${cleanPath} via K-AI`;
  const encodedContent = Buffer.from(params.content, 'utf8').toString('base64');

  const putFile = async (sha?: string) =>
    fetch(endpoint, {
      method: 'PUT',
      headers: {
        Accept: 'application/vnd.github+json',
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
        'User-Agent': 'SOK-Korvil-Publisher',
      },
      body: JSON.stringify({
        message: commitMessage,
        content: encodedContent,
        ...(sha ? { sha } : {}),
      }),
    });

  let sha = await fetchGitHubFileSha(repoSlug, cleanPath, token);
  let res = await putFile(sha);
  let repaired = false;

  // Self-heal on 409 SHA conflict ("Se der erro, avisa e conserta")
  if (res.status === 409) {
    sha = await fetchGitHubFileSha(repoSlug, cleanPath, token);
    res = await putFile(sha);
    repaired = res.ok;
  }

  if (!res.ok) {
    const errBody = (await res.json().catch(() => ({}))) as { message?: string };
    throw new Error(
      `GitHub recusou o commit (${res.status}): ${errBody.message || 'verifique as permissões de escrita do SOK_REPO_TOKEN'}.`
    );
  }

  const payload = (await res.json()) as {
    commit?: { sha?: string; html_url?: string };
  };

  const [owner, repo] = repoSlug.split('/');
  const pagesUrl =
    owner && repo ? `https://${owner}.github.io/${repo}/${cleanPath}` : undefined;

  return {
    ok: true,
    repoSlug,
    path: cleanPath,
    commitSha: payload.commit?.sha,
    commitUrl: payload.commit?.html_url,
    pagesUrl,
    repaired,
    message: repaired
      ? `Conflito corrigido automaticamente e commit publicado em ${repoSlug}/${cleanPath}.`
      : `Commit publicado com sucesso em ${repoSlug}/${cleanPath}.`,
  };
}

// Connectors Server State (NEVER stores passwords or secret tokens)
export function readServerConnectors(): SokConnectorState[] {
  const defaults: SokConnectorState[] = SOK_CONNECTORS.map((c) => ({
    id: c.id,
    connected: false,
  }));
  if (!fs.existsSync(CONNECTORS_FILE)) return defaults;
  try {
    const raw = fs.readFileSync(CONNECTORS_FILE, 'utf8');
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return defaults;
    const byId = new Map<SokConnectorId, SokConnectorState>();
    for (const item of parsed) {
      if (item && typeof item === 'object' && 'id' in item) {
        const rec = item as Partial<SokConnectorState>;
        if (typeof rec.id === 'string' && SOK_CONNECTORS.some((d) => d.id === rec.id)) {
          byId.set(rec.id as SokConnectorId, {
            id: rec.id as SokConnectorId,
            connected: Boolean(rec.connected),
            connectedAt: typeof rec.connectedAt === 'number' ? rec.connectedAt : undefined,
            accountLabel:
              typeof rec.accountLabel === 'string' ? rec.accountLabel.slice(0, 120) : undefined,
          });
        }
      }
    }
    return SOK_CONNECTORS.map((d) => byId.get(d.id) || { id: d.id, connected: false });
  } catch {
    return defaults;
  }
}

export function writeServerConnectors(states: SokConnectorState[]): SokConnectorState[] {
  const sanitized: SokConnectorState[] = SOK_CONNECTORS.map((d) => {
    const found = states.find((s) => s.id === d.id);
    return {
      id: d.id,
      connected: Boolean(found?.connected),
      ...(found?.connected && found?.connectedAt ? { connectedAt: found.connectedAt } : {}),
      ...(found?.connected && found?.accountLabel
        ? { accountLabel: found.accountLabel.slice(0, 120) }
        : {}),
    };
  });
  fs.writeFileSync(CONNECTORS_FILE, JSON.stringify(sanitized, null, 2), { mode: 0o600 });
  return sanitized;
}

export function setServerConnectorState(
  id: SokConnectorId,
  connected: boolean,
  accountLabel?: string
): SokConnectorState[] {
  const current = readServerConnectors();
  const next = current.map((item) =>
    item.id === id
      ? {
          id,
          connected,
          connectedAt: connected ? Date.now() : undefined,
          accountLabel: connected ? accountLabel?.slice(0, 120) : undefined,
        }
      : item
  );
  return writeServerConnectors(next);
}

// Release Update / Publish Snapshot State
export function readReleaseStatus(): SokReleaseStatus {
  const base: SokReleaseStatus = {
    hasPendingUpdate: false,
    pendingUpdate: null,
    lastPublishedAt: null,
    lastPublishReports: [],
    targetRepos: {
      sok: SOK_REPOS_CONFIG.sok.slug,
      sokPages: SOK_REPOS_CONFIG.sok.pagesUrl,
      kaiApp: SOK_REPOS_CONFIG.kaiApp.slug,
      kaiAppPages: SOK_REPOS_CONFIG.kaiApp.pagesUrl,
    },
  };
  if (!fs.existsSync(RELEASE_FILE)) return base;
  try {
    const raw = fs.readFileSync(RELEASE_FILE, 'utf8');
    const parsed = JSON.parse(raw) as Partial<SokReleaseStatus>;
    return {
      ...base,
      hasPendingUpdate: Boolean(parsed.hasPendingUpdate),
      pendingUpdate: parsed.pendingUpdate || null,
      lastPublishedAt: typeof parsed.lastPublishedAt === 'number' ? parsed.lastPublishedAt : null,
      lastPublishReports: Array.isArray(parsed.lastPublishReports)
        ? parsed.lastPublishReports
        : [],
    };
  } catch {
    return base;
  }
}

export function writeReleaseStatus(next: SokReleaseStatus): SokReleaseStatus {
  fs.writeFileSync(RELEASE_FILE, JSON.stringify(next, null, 2), { mode: 0o600 });
  return next;
}

function walkTextFilesInDir(dirName: string, prefix = dirName): Array<{ filePath: string; content: string }> {
  const rootDir = path.resolve(WORKSPACE_ROOT, dirName);
  if (!fs.existsSync(rootDir)) return [];
  const results: Array<{ filePath: string; content: string }> = [];

  const visit = (absDir: string, relBase: string) => {
    const entries = fs.readdirSync(absDir, { withFileTypes: true });
    for (const entry of entries) {
      if (
        entry.name.startsWith('.') ||
        entry.name === 'node_modules' ||
        entry.name === 'dist' ||
        entry.name === 'build'
      ) {
        continue;
      }
      const absPath = path.join(absDir, entry.name);
      const relPath = `${relBase}/${entry.name}`;
      if (entry.isDirectory()) {
        visit(absPath, relPath);
      } else if (entry.isFile()) {
        const ext = path.extname(entry.name).toLowerCase();
        if (
          [
            '.ts',
            '.tsx',
            '.js',
            '.jsx',
            '.json',
            '.html',
            '.css',
            '.md',
            '.yml',
            '.yaml',
            '.svg',
            '.gradle',
            '.properties',
            '.xml',
            '.kt',
            '.txt',
          ].includes(ext)
        ) {
          try {
            const stat = fs.statSync(absPath);
            if (stat.size <= 350_000) {
              results.push({
                filePath: relPath,
                content: fs.readFileSync(absPath, 'utf8'),
              });
            }
          } catch {
            // Skip unreadable file
          }
        }
      }
    }
  };

  visit(rootDir, prefix);
  return results;
}

export function buildDualRepoPublishBundles(
  connectedConnectors: SokConnectorId[]
): {
  sokFiles: Array<{ filePath: string; content: string }>;
  kaiAppFiles: Array<{ filePath: string; content: string }>;
  manualFallbackFiles: SokManualCodeFile[];
} {
  // 1. S.O.K Repository (korvil-app/sok) — S.O.K core + memory + agent modules + creations + bridge manifest
  const sokFiles: Array<{ filePath: string; content: string }> = [
    ...walkTextFilesInDir('sok', 'sok'),
    ...walkTextFilesInDir('creations', 'creations'),
    {
      filePath: 'public/sok-bridge.json',
      content: buildSokBridgeManifestJson(connectedConnectors),
    },
  ];

  const serverMemoryPath = path.resolve(WORKSPACE_ROOT, '.sok-memory.json');
  if (fs.existsSync(serverMemoryPath)) {
    sokFiles.push({
      filePath: 'sok/memory-bank.json',
      content: fs.readFileSync(serverMemoryPath, 'utf8'),
    });
  }
  const serverAgentModulesPath = path.resolve(WORKSPACE_ROOT, '.sok-agent-modules.json');
  if (fs.existsSync(serverAgentModulesPath)) {
    sokFiles.push({
      filePath: 'sok/agent-modules.json',
      content: fs.readFileSync(serverAgentModulesPath, 'utf8'),
    });
  }

  const sokWorkflowPath = path.resolve(WORKSPACE_ROOT, '.github/workflows/deploy.yml');
  if (fs.existsSync(sokWorkflowPath)) {
    sokFiles.push({
      filePath: '.github/workflows/deploy.yml',
      content: fs.readFileSync(sokWorkflowPath, 'utf8'),
    });
  }

  // 2. K-AI APP Repository (korvil-app/kai-app) — K-AI APP interface + Android APK + S.O.K Bridge client + workflow
  const kaiAppFiles: Array<{ filePath: string; content: string }> = [
    ...walkTextFilesInDir('sok-app', 'sok-app'),
    ...walkTextFilesInDir('src', 'src'),
    ...walkTextFilesInDir('android', 'android'),
    {
      filePath: 'src/sok-bridge/sokBridgeClient.ts',
      content: buildKaiAppSokClientBridgeTs(),
    },
    {
      filePath: 'public/kai-app-bridge.json',
      content: buildKaiAppBridgeManifestJson(connectedConnectors),
    },
    {
      filePath: '.github/workflows/deploy.yml',
      content: buildKaiAppDeployWorkflowYml(),
    },
  ];
  for (const extraRel of [
    'index.html',
    'vite.config.ts',
    'package.json',
    'metadata.json',
    'capacitor.config.json',
    'public/.well-known/assetlinks.json',
    'public/icon.svg',
    '.github/workflows/build-apk.yml',
    'scripts/build-apk.mjs',
    'public/downloads/apk-manifest.json',
  ]) {
    const abs = path.resolve(WORKSPACE_ROOT, extraRel);
    if (fs.existsSync(abs)) {
      kaiAppFiles.push({
        filePath: extraRel,
        content: fs.readFileSync(abs, 'utf8'),
      });
    }
  }

  const manualFallbackFiles: SokManualCodeFile[] = [
    {
      repoSlug: SOK_REPOS_CONFIG.sok.slug,
      filePath: 'public/sok-bridge.json',
      content: buildSokBridgeManifestJson(connectedConnectors),
    },
    {
      repoSlug: SOK_REPOS_CONFIG.kaiApp.slug,
      filePath: 'src/sok-bridge/sokBridgeClient.ts',
      content: buildKaiAppSokClientBridgeTs(),
    },
    {
      repoSlug: SOK_REPOS_CONFIG.kaiApp.slug,
      filePath: 'public/kai-app-bridge.json',
      content: buildKaiAppBridgeManifestJson(connectedConnectors),
    },
    {
      repoSlug: SOK_REPOS_CONFIG.kaiApp.slug,
      filePath: '.github/workflows/deploy.yml',
      content: buildKaiAppDeployWorkflowYml(),
    },
  ];

  return { sokFiles, kaiAppFiles, manualFallbackFiles };
}

export async function commitBundleToGitHub(params: {
  repoSlug: string;
  pagesUrl: string;
  files: Array<{ filePath: string; content: string }>;
  commitMessage: string;
}): Promise<SokRepoPushReport> {
  const token = getVaultSecret('SOK_REPO_TOKEN');
  const repoSlug = params.repoSlug.trim().replace(/\.git$/i, '');

  if (!token) {
    return {
      repoSlug,
      pagesUrl: params.pagesUrl,
      ok: false,
      branch: 'main',
      filesCommitted: 0,
      error: 'SOK_REPO_TOKEN não configurado no Cofre do Criador ou variáveis do servidor.',
    };
  }

  const ghHeaders = {
    Accept: 'application/vnd.github+json',
    Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json',
    'User-Agent': 'SOK-Korvil-Publisher',
  };

  try {
    const repoRes = await fetch(`https://api.github.com/repos/${repoSlug}`, { headers: ghHeaders });
    if (!repoRes.ok) {
      const err = (await repoRes.json().catch(() => ({}))) as { message?: string };
      return {
        repoSlug,
        pagesUrl: params.pagesUrl,
        ok: false,
        branch: 'main',
        filesCommitted: 0,
        error: `Repositório ${repoSlug} inacessível (${repoRes.status}): ${err.message || 'verifique se o repositório existe e se o token tem permissão repo'}.`,
      };
    }

    const repoMeta = (await repoRes.json()) as { default_branch?: string };
    const branch = repoMeta.default_branch || 'main';

    const sanitizedFiles = params.files.map((f) => ({
      filePath: sanitizeRepoFilePath(f.filePath),
      content: f.content,
    }));

    const refRes = await fetch(
      `https://api.github.com/repos/${repoSlug}/git/ref/heads/${encodeURIComponent(branch)}`,
      { headers: ghHeaders }
    );

    // Empty repository (no initial commit yet) -> bootstrap via Contents API
    if (refRes.status === 404 || refRes.status === 409) {
      let count = 0;
      let lastSha: string | undefined;
      let lastUrl: string | undefined;
      for (const file of sanitizedFiles) {
        const res = await commitFileToGitHub({
          repoSlug,
          filePath: file.filePath,
          content: file.content,
          commitMessage: params.commitMessage,
        });
        count += 1;
        lastSha = res.commitSha;
        lastUrl = res.commitUrl;
      }
      return {
        repoSlug,
        pagesUrl: params.pagesUrl,
        ok: true,
        branch,
        commitSha: lastSha,
        commitUrl: lastUrl,
        filesCommitted: count,
      };
    }

    if (!refRes.ok) {
      const err = (await refRes.json().catch(() => ({}))) as { message?: string };
      return {
        repoSlug,
        pagesUrl: params.pagesUrl,
        ok: false,
        branch,
        filesCommitted: 0,
        error: `Falha ao ler branch ${branch} em ${repoSlug}: ${err.message || refRes.statusText}`,
      };
    }

    const refData = (await refRes.json()) as { object?: { sha?: string } };
    const headCommitSha = refData.object?.sha;
    if (!headCommitSha) {
      return {
        repoSlug,
        pagesUrl: params.pagesUrl,
        ok: false,
        branch,
        filesCommitted: 0,
        error: `SHA do commit atual não encontrado em ${repoSlug}.`,
      };
    }

    const headCommitRes = await fetch(
      `https://api.github.com/repos/${repoSlug}/git/commits/${headCommitSha}`,
      { headers: ghHeaders }
    );
    const headCommitData = (await headCommitRes.json()) as { tree?: { sha?: string } };
    const baseTreeSha = headCommitData.tree?.sha;

    // Create blobs in bounded parallel chunks
    const treeEntries: Array<{ path: string; mode: '100644'; type: 'blob'; sha: string }> = [];
    for (let i = 0; i < sanitizedFiles.length; i += 6) {
      const chunk = sanitizedFiles.slice(i, i + 6);
      const created = await Promise.all(
        chunk.map(async (f) => {
          const blobRes = await fetch(`https://api.github.com/repos/${repoSlug}/git/blobs`, {
            method: 'POST',
            headers: ghHeaders,
            body: JSON.stringify({
              content: Buffer.from(f.content, 'utf8').toString('base64'),
              encoding: 'base64',
            }),
          });
          if (!blobRes.ok) {
            const err = (await blobRes.json().catch(() => ({}))) as { message?: string };
            throw new Error(`Erro ao enviar ${f.filePath}: ${err.message || blobRes.status}`);
          }
          const blob = (await blobRes.json()) as { sha: string };
          return {
            path: f.filePath,
            mode: '100644' as const,
            type: 'blob' as const,
            sha: blob.sha,
          };
        })
      );
      treeEntries.push(...created);
    }

    const treeRes = await fetch(`https://api.github.com/repos/${repoSlug}/git/trees`, {
      method: 'POST',
      headers: ghHeaders,
      body: JSON.stringify({
        ...(baseTreeSha ? { base_tree: baseTreeSha } : {}),
        tree: treeEntries,
      }),
    });
    if (!treeRes.ok) {
      const err = (await treeRes.json().catch(() => ({}))) as { message?: string };
      throw new Error(`Falha ao montar árvore Git em ${repoSlug}: ${err.message || treeRes.status}`);
    }
    const newTree = (await treeRes.json()) as { sha: string };

    const commitRes = await fetch(`https://api.github.com/repos/${repoSlug}/git/commits`, {
      method: 'POST',
      headers: ghHeaders,
      body: JSON.stringify({
        message: params.commitMessage,
        tree: newTree.sha,
        parents: [headCommitSha],
      }),
    });
    if (!commitRes.ok) {
      const err = (await commitRes.json().catch(() => ({}))) as { message?: string };
      throw new Error(`Falha ao criar commit em ${repoSlug}: ${err.message || commitRes.status}`);
    }
    const newCommit = (await commitRes.json()) as { sha: string; html_url?: string };

    const updateRefRes = await fetch(
      `https://api.github.com/repos/${repoSlug}/git/refs/heads/${encodeURIComponent(branch)}`,
      {
        method: 'PATCH',
        headers: ghHeaders,
        body: JSON.stringify({ sha: newCommit.sha, force: false }),
      }
    );
    if (!updateRefRes.ok) {
      const err = (await updateRefRes.json().catch(() => ({}))) as { message?: string };
      throw new Error(`Falha ao dar Push em ${repoSlug}: ${err.message || updateRefRes.status}`);
    }

    return {
      repoSlug,
      pagesUrl: params.pagesUrl,
      ok: true,
      branch,
      commitSha: newCommit.sha,
      commitUrl: `https://github.com/${repoSlug}/commit/${newCommit.sha}`,
      filesCommitted: treeEntries.length,
    };
  } catch (err) {
    return {
      repoSlug,
      pagesUrl: params.pagesUrl,
      ok: false,
      branch: 'main',
      filesCommitted: 0,
      error: err instanceof Error ? err.message : `Erro ao commitar/enviar para ${repoSlug}.`,
    };
  }
}

export function savePendingReleaseSnapshot(input: {
  summary: string;
  creationsCount: number;
  conversationsCount: number;
  connectedConnectors: SokConnectorId[];
  filesPrepared: number;
}): SokReleaseStatus {
  const current = readReleaseStatus();
  const pendingUpdate: SokPendingUpdateSnapshot = {
    version: `v${new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19)}`,
    updatedAt: Date.now(),
    summary: input.summary.slice(0, 400),
    creationsCount: input.creationsCount,
    conversationsCount: input.conversationsCount,
    connectedConnectors: input.connectedConnectors,
    targetRepos: {
      sok: SOK_REPOS_CONFIG.sok.slug,
      kaiApp: SOK_REPOS_CONFIG.kaiApp.slug,
    },
    filesPrepared: input.filesPrepared,
  };
  return writeReleaseStatus({
    ...current,
    hasPendingUpdate: true,
    pendingUpdate,
  });
}

// Version History (Versão 1, 2, 3 with date/time) & Automatic Pre-Change Backups
export function listVersionHistory(): SokVersionEntry[] {
  if (!fs.existsSync(VERSIONS_FILE)) return [];
  try {
    const raw = fs.readFileSync(VERSIONS_FILE, 'utf8');
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? (parsed as SokVersionEntry[]) : [];
  } catch {
    return [];
  }
}

function writeVersionHistory(entries: SokVersionEntry[]): void {
  fs.writeFileSync(VERSIONS_FILE, JSON.stringify(entries.slice(0, 30), null, 2), { mode: 0o600 });
}

export function createVersionSnapshot(input: {
  source: SokVersionEntry['source'];
  summary: string;
  target?: SokVersionEntry['target'];
  clientState?: SokVersionEntry['clientState'];
}): SokVersionEntry {
  fs.mkdirSync(VERSION_SNAPSHOTS_DIR, { recursive: true });
  const existing = listVersionHistory();
  const maxNum = existing.reduce((acc, v) => Math.max(acc, v.versionNumber || 0), 0);
  const versionNumber = maxNum + 1;
  const now = Date.now();
  const id = `ver_${versionNumber}_${now}_${crypto.randomBytes(2).toString('hex')}`;
  const snapshotDir = path.resolve(VERSION_SNAPSHOTS_DIR, id);

  if (!snapshotDir.startsWith(VERSION_SNAPSHOTS_DIR + path.sep)) {
    throw new Error('Diretório de snapshot inválido.');
  }
  fs.mkdirSync(snapshotDir, { recursive: true });

  const filesToSave = [
    ...walkTextFilesInDir('sok', 'sok'),
    ...walkTextFilesInDir('sok-app', 'sok-app'),
    ...walkTextFilesInDir('creations', 'creations'),
  ];

  const savedManifest: Array<{ filePath: string; bytes: number }> = [];
  for (const file of filesToSave) {
    const outPath = path.resolve(snapshotDir, file.filePath);
    if (!outPath.startsWith(snapshotDir + path.sep)) continue;
    fs.mkdirSync(path.dirname(outPath), { recursive: true });
    fs.writeFileSync(outPath, file.content, 'utf8');
    savedManifest.push({ filePath: file.filePath, bytes: Buffer.byteLength(file.content, 'utf8') });
  }

  const entry: SokVersionEntry = {
    id,
    versionNumber,
    label: `Versão ${versionNumber}`,
    createdAt: now,
    summary: input.summary.trim().slice(0, 300) || `Ponto salvo (${input.source})`,
    target: input.target || 'both',
    source: input.source,
    filesCount: savedManifest.length,
    ...(input.clientState ? { clientState: input.clientState } : {}),
  };

  const next = [entry, ...existing];
  // Prune snapshots older than 25 entries from disk
  for (const stale of next.slice(25)) {
    const staleDir = path.resolve(VERSION_SNAPSHOTS_DIR, stale.id);
    if (staleDir.startsWith(VERSION_SNAPSHOTS_DIR + path.sep) && fs.existsSync(staleDir)) {
      fs.rmSync(staleDir, { recursive: true, force: true });
    }
  }
  writeVersionHistory(next.slice(0, 25));
  return entry;
}

export function restoreVersionSnapshot(versionId: string): {
  restored: SokVersionEntry;
  backupVersion: SokVersionEntry;
  restoredFilesCount: number;
} {
  const existing = listVersionHistory();
  const targetVersion = existing.find((v) => v.id === versionId);
  if (!targetVersion) {
    throw new Error('Versão solicitada não foi encontrada no histórico.');
  }
  const snapshotDir = path.resolve(VERSION_SNAPSHOTS_DIR, targetVersion.id);
  if (!snapshotDir.startsWith(VERSION_SNAPSHOTS_DIR + path.sep) || !fs.existsSync(snapshotDir)) {
    throw new Error('Os arquivos desta versão não estão mais disponíveis em disco.');
  }

  // Always take a protective backup BEFORE rolling back (never loses recent work)
  const backupVersion = createVersionSnapshot({
    source: 'auto-backup',
    target: 'both',
    summary: `Backup automático antes de voltar para ${targetVersion.label}`,
  });

  const savedFiles = [
    ...walkTextFilesInDir(path.relative(WORKSPACE_ROOT, path.join(snapshotDir, 'sok')), 'sok'),
    ...walkTextFilesInDir(path.relative(WORKSPACE_ROOT, path.join(snapshotDir, 'sok-app')), 'sok-app'),
    ...walkTextFilesInDir(path.relative(WORKSPACE_ROOT, path.join(snapshotDir, 'creations')), 'creations'),
  ];

  let restoredFilesCount = 0;
  for (const file of savedFiles) {
    // Protect security core files against accidental downgrade
    if (file.filePath === 'sok/vaultServer.ts' || file.filePath === 'sok/agentRunnerServer.ts') {
      continue;
    }
    try {
      writeWorkspaceFileSafe(file.filePath, file.content);
      restoredFilesCount += 1;
    } catch {
      // Skip non-writable protected files
    }
  }

  return {
    restored: targetVersion,
    backupVersion,
    restoredFilesCount,
  };
}

// Pre-Publish Preview Diff (Shows exact changes for K-AI APP & S.O.K before user approves push)
function hashText(text: string): string {
  return crypto.createHash('sha256').update(text, 'utf8').digest('hex').slice(0, 16);
}

function readPublishedHashes(): { sok: Record<string, string>; kaiApp: Record<string, string> } {
  if (!fs.existsSync(PUBLISHED_HASHES_FILE)) {
    return { sok: {}, kaiApp: {} };
  }
  try {
    const raw = fs.readFileSync(PUBLISHED_HASHES_FILE, 'utf8');
    const parsed = JSON.parse(raw) as Partial<{
      sok: Record<string, string>;
      kaiApp: Record<string, string>;
    }>;
    return {
      sok: parsed.sok && typeof parsed.sok === 'object' ? parsed.sok : {},
      kaiApp: parsed.kaiApp && typeof parsed.kaiApp === 'object' ? parsed.kaiApp : {},
    };
  } catch {
    return { sok: {}, kaiApp: {} };
  }
}

export function recordPublishedFileHashes(connectedConnectors: SokConnectorId[]): void {
  const bundles = buildDualRepoPublishBundles(connectedConnectors);
  const sok: Record<string, string> = {};
  const kaiApp: Record<string, string> = {};
  for (const f of bundles.sokFiles) sok[f.filePath] = hashText(f.content);
  for (const f of bundles.kaiAppFiles) kaiApp[f.filePath] = hashText(f.content);
  fs.writeFileSync(PUBLISHED_HASHES_FILE, JSON.stringify({ sok, kaiApp }, null, 2), { mode: 0o600 });
}

export function buildPrePublishPreview(connectedConnectors: SokConnectorId[]): SokPrePublishDiff {
  const bundles = buildDualRepoPublishBundles(connectedConnectors);
  const prev = readPublishedHashes();
  const versions = listVersionHistory();
  const nextNum = versions.reduce((acc, v) => Math.max(acc, v.versionNumber || 0), 0) + 1;
  const release = readReleaseStatus();

  const diffFiles = (
    files: Array<{ filePath: string; content: string }>,
    prevHashes: Record<string, string>
  ): SokPrePublishChangeItem[] => {
    const items: SokPrePublishChangeItem[] = files.map((f) => {
      const currentHash = hashText(f.content);
      const oldHash = prevHashes[f.filePath];
      const status: SokPrePublishChangeItem['status'] = !oldHash
        ? 'added'
        : oldHash !== currentHash
        ? 'modified'
        : 'unchanged';
      return {
        filePath: f.filePath,
        status,
        bytes: Buffer.byteLength(f.content, 'utf8'),
      };
    });
    const priority = { added: 0, modified: 1, unchanged: 2 } as const;
    return items.sort((a, b) => priority[a.status] - priority[b.status] || a.filePath.localeCompare(b.filePath));
  };

  const sokChanges = diffFiles(bundles.sokFiles, prev.sok);
  const kaiAppChanges = diffFiles(bundles.kaiAppFiles, prev.kaiApp);

  const sokModified = sokChanges.filter((c) => c.status !== 'unchanged').length;
  const kaiModified = kaiAppChanges.filter((c) => c.status !== 'unchanged').length;

  return {
    nextVersionLabel: `Versão ${nextNum}`,
    summary:
      release.pendingUpdate?.summary ||
      `${sokModified} arquivo(s) novos/alterados no S.O.K e ${kaiModified} arquivo(s) novos/alterados no K-AI APP prontos para aprovação.`,
    backupWillRun: true,
    sokRepoSlug: SOK_REPOS_CONFIG.sok.slug,
    kaiRepoSlug: SOK_REPOS_CONFIG.kaiApp.slug,
    sokFilesCount: bundles.sokFiles.length,
    kaiAppFilesCount: bundles.kaiAppFiles.length,
    sokChanges,
    kaiAppChanges,
  };
}


