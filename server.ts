import 'dotenv/config';
import { execFile } from 'node:child_process';
import dns from 'dns/promises';
import express from 'express';
import fs from 'fs';
import http from 'http';
import net from 'net';
import path from 'path';
import { fileURLToPath } from 'url';
import { promisify } from 'node:util';
import { WebSocketServer } from 'ws';
const execFileAsync = promisify(execFile);
import { GoogleGenAI, LiveServerMessage, Modality } from '@google/genai';
import {
  buildPollinationsImageUrl,
  buildScannerVisionPrompt,
  buildSokSystemInstruction,
  createZipArchiveUint8,
  detectKorvilEcosystemCommand,
  extractArtifactFromResponse,
  formatActiveModulesForPrompt,
  getAndroidNativeProjectFiles,
  parseAndroidBuildGradle,
  parseScannerVisionResponse,
  planHiddenSokExecution,
  queryPollinationsText,
  queryPollinationsVision,
  summarizeTitle,
} from './sok/index.ts';
import {
  detectRepoPublishIntent,
} from './sok/studioEngine.ts';
import {
  addOrUpdateServerReminder,
  deleteServerReminder,
  getSokAutomationStatus,
  runAutoBackupSnapshot,
  runAutonomousTodayCycle,
  startSokAutomationDaemon,
} from './sok/autonomousServer.ts';
import {
  addServerMemory,
  deleteServerMemory,
  editSokWorkspaceFile,
  executeRealAgentLoop,
  listSokWorkspaceFiles,
  readServerAgentModules,
  readServerMemory,
  readSokWorkspaceFile,
  runSafeVerificationCommand,
  toggleServerAgentModule,
  upsertServerAgentModule,
  type SafeVerificationCommandId,
} from './sok/agentRunnerServer.ts';
import {
  buildDualRepoPublishBundles,
  buildPrePublishPreview,
  claimCreatorPasscode,
  commitBundleToGitHub,
  commitFileToGitHub,
  createVersionSnapshot,
  deleteVaultKey,
  getVaultSecret,
  getVaultStatus,
  listVaultKeysMeta,
  listVersionHistory,
  readReleaseStatus,
  readServerConnectors,
  recordPublishedFileHashes,
  restoreVersionSnapshot,
  savePendingReleaseSnapshot,
  saveVaultKey,
  setServerConnectorState,
  unlockCreatorVault,
  verifyCreatorBearer,
  writeReleaseStatus,
  writeWorkspaceFileSafe,
} from './sok/vaultServer.ts';
import { SOK_CONNECTORS, SOK_REPOS_CONFIG } from './sok/index.ts';
import type {
  SokAgentModule,
  SokAgentModuleCategory,
  SokAgentPatternId,
  SokBrowsePage,
  SokChatRequest,
  SokChatResponse,
  SokConnectorId,
  SokMemoryItem,
  SokReleasePublishResult,
  SokRepoCommitResult,
  SokScannerConfig,
  SokScannerInputKind,
  SokSource,
  SokVaultCategory,
  SokWebResearchBlueprint,
} from './sok/types.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = getVaultSecret('GEMINI_API_KEY');
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function isPrivateOrBlockedIp(ip: string): boolean {
  if (!net.isIP(ip)) return true;
  if (ip === '127.0.0.1' || ip === '::1' || ip === '0.0.0.0') return true;
  if (ip.startsWith('10.') || ip.startsWith('127.') || ip.startsWith('169.254.') || ip.startsWith('192.168.')) {
    return true;
  }
  if (ip.startsWith('172.')) {
    const second = Number(ip.split('.')[1]);
    if (second >= 16 && second <= 31) return true;
  }
  const lower = ip.toLowerCase();
  if (lower.startsWith('fc') || lower.startsWith('fd') || lower.startsWith('fe80:')) {
    return true;
  }
  return false;
}

async function fetchSafeWebPage(rawUrl: string): Promise<SokBrowsePage> {
  const parsed = new URL(rawUrl);
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('Apenas URLs http:// ou https:// são permitidas.');
  }
  const host = parsed.hostname.toLowerCase();
  if (
    host === 'localhost' ||
    host.endsWith('.local') ||
    host.endsWith('.internal') ||
    net.isIP(host) !== 0 && isPrivateOrBlockedIp(host)
  ) {
    throw new Error('Endereço de rede local ou privado bloqueado por segurança.');
  }

  const resolved = await dns.lookup(host);
  if (isPrivateOrBlockedIp(resolved.address)) {
    throw new Error('Destino resolve para endereço interno bloqueado.');
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10000);
  try {
    const res = await fetch(parsed.toString(), {
      signal: controller.signal,
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; SOK-Navigator/1.0)',
        Accept: 'text/html,application/xhtml+xml,text/plain;q=0.9',
      },
    });
    if (!res.ok) {
      throw new Error(`Site retornou status ${res.status}`);
    }
    const html = (await res.text()).slice(0, 220000);
    const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
    const descMatch = html.match(/<meta[^>]*name=["']description["'][^>]*content=["']([\s\S]*?)["']/i);
    const title = (titleMatch?.[1] || host).replace(/\s+/g, ' ').trim().slice(0, 140);
    const description = (descMatch?.[1] || '').replace(/\s+/g, ' ').trim().slice(0, 300);

    const links: Array<{ text: string; url: string }> = [];
    const linkRegex = /<a[^>]*href=["'](https?:\/\/[^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi;
    let m: RegExpExecArray | null;
    while ((m = linkRegex.exec(html)) !== null && links.length < 10) {
      const linkText = m[2].replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
      if (linkText) {
        links.push({ text: linkText.slice(0, 70), url: m[1].slice(0, 400) });
      }
    }

    const stripped = html
      .replace(/<script[\s\S]*?<\/script>/gi, ' ')
      .replace(/<style[\s\S]*?<\/style>/gi, ' ')
      .replace(/<[^>]+>/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 6000);

    return {
      url: parsed.toString(),
      title,
      description,
      excerpt: stripped,
      links,
    };
  } finally {
    clearTimeout(timer);
  }
}

async function performAutonomousWebSearch(rawQuery: string): Promise<{
  sources: SokSource[];
  snippets: string[];
  visitedPages: SokBrowsePage[];
}> {
  const cleanQuery = rawQuery
    .replace(/^(kai|ok kai|ei kai)[,:\s]*/i, '')
    .replace(/\b(naveg[ae]r?\s+na\s+internet|pesquis[ae]r?\s+na\s+internet|procur[ae]r?\s+na\s+internet|busc[ae]r?\s+na\s+internet|e\s+cri[ae]\s+o?\s*c[oó]digo|mostr[ae]r?\s+na\s+tela)\b/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim() || rawQuery.trim();

  const sources: SokSource[] = [];
  const snippets: string[] = [];
  const candidateUrls: string[] = [];

  const addSource = (title: string, uri: string) => {
    if (!/^https?:\/\//i.test(uri)) return;
    if (!sources.some((s) => s.uri === uri)) {
      sources.push({ title: title || uri, uri });
    }
    if (!candidateUrls.includes(uri)) {
      candidateUrls.push(uri);
    }
  };

  await Promise.allSettled([
    // 1. DuckDuckGo Instant Answer
    (async () => {
      const ctrl = new AbortController();
      const t = setTimeout(() => ctrl.abort(), 4500);
      try {
        const res = await fetch(
          `https://api.duckduckgo.com/?q=${encodeURIComponent(cleanQuery)}&format=json&no_html=1&skip_disambig=1`,
          { signal: ctrl.signal, headers: { 'User-Agent': 'SOK-Navigator/1.0' } }
        );
        if (!res.ok) return;
        const ddg = (await res.json()) as {
          AbstractText?: string;
          AbstractURL?: string;
          Heading?: string;
          RelatedTopics?: Array<{ Text?: string; FirstURL?: string }>;
        };
        if (ddg.AbstractText) snippets.push(`${ddg.Heading || cleanQuery}: ${ddg.AbstractText}`);
        if (ddg.AbstractURL) addSource(ddg.Heading || cleanQuery, ddg.AbstractURL);
        for (const tp of (ddg.RelatedTopics || []).slice(0, 4)) {
          if (tp.Text) snippets.push(tp.Text);
          if (tp.FirstURL) addSource(tp.Text?.slice(0, 64) || 'DuckDuckGo', tp.FirstURL);
        }
      } finally {
        clearTimeout(t);
      }
    })(),
    // 2. Wikipedia PT Live API search
    (async () => {
      const ctrl = new AbortController();
      const t = setTimeout(() => ctrl.abort(), 4500);
      try {
        const res = await fetch(
          `https://pt.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(cleanQuery)}&utf8=&format=json&srlimit=3`,
          { signal: ctrl.signal, headers: { 'User-Agent': 'SOK-Navigator/1.0' } }
        );
        if (!res.ok) return;
        const data = (await res.json()) as {
          query?: { search?: Array<{ title: string; snippet?: string }> };
        };
        for (const item of data.query?.search || []) {
          const cleanSnip = (item.snippet || '').replace(/<[^>]+>/g, '').trim();
          if (cleanSnip) snippets.push(`Wikipedia (${item.title}): ${cleanSnip}`);
          const wikiUrl = `https://pt.wikipedia.org/wiki/${encodeURIComponent(item.title.replace(/\s+/g, '_'))}`;
          addSource(`${item.title} — Wikipedia`, wikiUrl);
        }
      } finally {
        clearTimeout(t);
      }
    })(),
    // 3. DuckDuckGo HTML lightweight results
    (async () => {
      const ctrl = new AbortController();
      const t = setTimeout(() => ctrl.abort(), 4500);
      try {
        const res = await fetch(
          `https://html.duckduckgo.com/html/?q=${encodeURIComponent(cleanQuery)}`,
          { signal: ctrl.signal, headers: { 'User-Agent': 'Mozilla/5.0 (compatible; SOK-Navigator/1.0)' } }
        );
        if (!res.ok) return;
        const html = await res.text();
        const regex = /<a[^>]*class="result__a"[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/gi;
        let match: RegExpExecArray | null;
        let count = 0;
        while ((match = regex.exec(html)) !== null && count < 5) {
          let href = match[1];
          const uddgMatch = href.match(/[?&]uddg=([^&]+)/);
          if (uddgMatch) {
            href = decodeURIComponent(uddgMatch[1]);
          }
          const title = match[2].replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
          if (/^https?:\/\//i.test(href)) {
            addSource(title || href, href);
            count += 1;
          }
        }
      } finally {
        clearTimeout(t);
      }
    })(),
  ]);

  const visitedPages: SokBrowsePage[] = [];
  for (const url of candidateUrls.slice(0, 2)) {
    try {
      const page = await fetchSafeWebPage(url);
      visitedPages.push(page);
    } catch {
      // Skip pages that block automated fetching
    }
  }

  return {
    sources: sources.slice(0, 8),
    snippets: snippets.slice(0, 8),
    visitedPages,
  };
}

async function queryGroqFree(
  prompt: string,
  systemInstruction: string,
  history: Array<{ role: 'user' | 'assistant'; text: string }>
): Promise<string | null> {
  const groqKey = getVaultSecret('GROQ_API_KEY');
  if (!groqKey) return null;
  const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${groqKey}`,
    },
    body: JSON.stringify({
      model: 'llama-3.3-70b-versatile',
      messages: [
        { role: 'system', content: systemInstruction },
        ...history.slice(-8).map((m) => ({ role: m.role, content: m.text })),
        { role: 'user', content: prompt },
      ],
    }),
  });
  if (!res.ok) return null;
  const data = (await res.json()) as { choices?: Array<{ message?: { content?: string } }> };
  return data.choices?.[0]?.message?.content?.trim() || null;
}

async function queryOpenAiCompatible(
  prompt: string,
  systemInstruction: string,
  history: Array<{ role: 'user' | 'assistant'; text: string }>
): Promise<string | null> {
  const apiKey = getVaultSecret('OPENAI_API_KEY');
  if (!apiKey) return null;
  const res = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: 'gpt-4o-mini',
      messages: [
        { role: 'system', content: systemInstruction },
        ...history.slice(-8).map((m) => ({ role: m.role, content: m.text })),
        { role: 'user', content: prompt },
      ],
    }),
  });
  if (!res.ok) return null;
  const data = (await res.json()) as { choices?: Array<{ message?: { content?: string } }> };
  return data.choices?.[0]?.message?.content?.trim() || null;
}

async function queryKimiMoonshot(
  prompt: string,
  systemInstruction: string,
  history: Array<{ role: 'user' | 'assistant'; text: string }>
): Promise<string | null> {
  const apiKey = getVaultSecret('MOONSHOT_API_KEY');
  if (!apiKey) return null;
  const res = await fetch('https://api.moonshot.cn/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: 'moonshot-v1-8k',
      messages: [
        { role: 'system', content: systemInstruction },
        ...history.slice(-8).map((m) => ({ role: m.role, content: m.text })),
        { role: 'user', content: prompt },
      ],
    }),
  });
  if (!res.ok) return null;
  const data = (await res.json()) as { choices?: Array<{ message?: { content?: string } }> };
  return data.choices?.[0]?.message?.content?.trim() || null;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '12mb' }));

  // Bridge CORS allowing korvil-app.github.io (sok + kai-app) and AI Studio preview origins
  app.use('/api/sok', (req, res, next) => {
    const origin = req.headers.origin;
    if (
      origin &&
      (origin === 'https://korvil-app.github.io' ||
        origin.endsWith('.run.app') ||
        origin.startsWith('http://localhost:'))
    ) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Access-Control-Allow-Methods', 'GET,POST,DELETE,OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type,Authorization');
    }
    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }
    next();
  });

  startSokAutomationDaemon();

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      system: 'S.O.K',
      assistant: 'K-AI',
      engines: {
        pollinations: true,
        metaLlama: true,
        chatGptFree: true,
        gemini: Boolean(getGeminiClient()),
        groq: Boolean(getVaultSecret('GROQ_API_KEY')),
        kimi: Boolean(getVaultSecret('MOONSHOT_API_KEY')),
        openai: Boolean(getVaultSecret('OPENAI_API_KEY')),
        repoToken: Boolean(getVaultSecret('SOK_REPO_TOKEN')),
      },
    });
  });

  // Node Background Automation & Auto-Agenda Routes
  app.get('/api/sok/automation/status', (_req, res) => {
    res.json(getSokAutomationStatus());
  });

  app.post('/api/sok/automation/run-today', async (req, res) => {
    try {
      const cycle = runAutonomousTodayCycle();
      let repoCommit: SokRepoCommitResult | undefined;
      if (verifyCreatorBearer(req.headers.authorization) && getVaultSecret('SOK_REPO_TOKEN')) {
        try {
          const fs = await import('fs');
          const manifestPath = path.resolve(process.cwd(), 'creations/manifest.json');
          if (fs.existsSync(manifestPath)) {
            const content = fs.readFileSync(manifestPath, 'utf8');
            repoCommit = await commitFileToGitHub({
              filePath: 'creations/manifest.json',
              content,
              commitMessage: 'chore(sok): atualização autônoma diária via K-AI',
            });
          }
        } catch {
          // Non-fatal auto-commit during daily routine
        }
      }
      res.json({ ...cycle, repoCommit });
    } catch (error) {
      res.status(500).json({
        error: error instanceof Error ? error.message : 'Erro na rotina autônoma.',
      });
    }
  });

  app.post('/api/sok/automation/backup', (_req, res) => {
    try {
      const backup = runAutoBackupSnapshot();
      res.json({ ok: true, backup, status: getSokAutomationStatus() });
    } catch (error) {
      res.status(500).json({
        error: error instanceof Error ? error.message : 'Falha no auto-backup.',
      });
    }
  });

  app.post('/api/sok/automation/reminders', (req, res) => {
    try {
      const title = typeof req.body?.title === 'string' ? req.body.title : '';
      const dueAt = Number(req.body?.dueAt);
      if (!title.trim()) {
        res.status(400).json({ error: 'Informe o título do lembrete.' });
        return;
      }
      const reminder = addOrUpdateServerReminder({
        id: typeof req.body?.id === 'string' ? req.body.id : undefined,
        title,
        dueAt: Number.isFinite(dueAt) ? dueAt : Date.now() + 3600000,
        completed: req.body?.completed === true,
      });
      res.json({ reminder, status: getSokAutomationStatus() });
    } catch (error) {
      res.status(400).json({
        error: error instanceof Error ? error.message : 'Erro ao salvar lembrete.',
      });
    }
  });

  app.delete('/api/sok/automation/reminders/:id', (req, res) => {
    const ok = deleteServerReminder(req.params.id);
    if (!ok) {
      res.status(404).json({ error: 'Lembrete não encontrado.' });
      return;
    }
    res.json({ ok: true, status: getSokAutomationStatus() });
  });

  // Creator Secret Vault Routes (Keys never returned in clear text)
  app.get('/api/sok/vault/status', (req, res) => {
    res.json(getVaultStatus(req.headers.authorization));
  });

  app.post('/api/sok/vault/claim', (req, res) => {
    try {
      const passcode = typeof req.body?.passcode === 'string' ? req.body.passcode : '';
      const session = claimCreatorPasscode(passcode);
      res.json(session);
    } catch (error) {
      res.status(409).json({
        error: error instanceof Error ? error.message : 'Não foi possível configurar o cofre.',
      });
    }
  });

  app.post('/api/sok/vault/unlock', (req, res) => {
    try {
      const passcode = typeof req.body?.passcode === 'string' ? req.body.passcode : '';
      const creatorEmail =
        typeof req.body?.creatorEmail === 'string' ? req.body.creatorEmail : undefined;
      const session = unlockCreatorVault(passcode, creatorEmail);
      res.json(session);
    } catch (error) {
      res.status(401).json({
        error: error instanceof Error ? error.message : 'Acesso negado ao cofre do criador.',
      });
    }
  });

  app.get('/api/sok/vault/keys', (req, res) => {
    if (!verifyCreatorBearer(req.headers.authorization)) {
      res.status(401).json({ error: 'Desbloqueie o Cofre do Criador para visualizar os metadados das chaves.' });
      return;
    }
    res.json({ keys: listVaultKeysMeta() });
  });

  app.post('/api/sok/vault/keys', (req, res) => {
    if (!verifyCreatorBearer(req.headers.authorization)) {
      res.status(401).json({ error: 'Somente o criador autenticado pode salvar ou editar chaves.' });
      return;
    }
    try {
      const saved = saveVaultKey({
        id: typeof req.body?.id === 'string' ? req.body.id : undefined,
        name: typeof req.body?.name === 'string' ? req.body.name : '',
        value: typeof req.body?.value === 'string' ? req.body.value : undefined,
        category: (req.body?.category as SokVaultCategory) || 'secret',
        siteUrl: typeof req.body?.siteUrl === 'string' ? req.body.siteUrl : '',
        repoSlug: typeof req.body?.repoSlug === 'string' ? req.body.repoSlug : 'korvil-app/sok',
        activePath: typeof req.body?.activePath === 'string' ? req.body.activePath : 'server.ts',
      });
      res.json({ key: saved });
    } catch (error) {
      res.status(400).json({
        error: error instanceof Error ? error.message : 'Erro ao salvar chave no cofre.',
      });
    }
  });

  app.delete('/api/sok/vault/keys/:id', (req, res) => {
    if (!verifyCreatorBearer(req.headers.authorization)) {
      res.status(401).json({ error: 'Somente o criador autenticado pode excluir chaves.' });
      return;
    }
    if (req.body?.confirmDelete !== true) {
      res.status(400).json({ error: 'Confirmação explícita necessária para remover uma chave.' });
      return;
    }
    const deleted = deleteVaultKey(req.params.id);
    if (!deleted) {
      res.status(404).json({ error: 'Chave não encontrada.' });
      return;
    }
    res.json({ ok: true });
  });

  // Real GitHub Auto-Commit via SOK_REPO_TOKEN (never exposed to browser)
  app.post('/api/sok/repo/commit', async (req, res) => {
    if (!verifyCreatorBearer(req.headers.authorization)) {
      res.status(401).json({
        error: 'Desbloqueie o Cofre do Criador na aba S.O.K Sistema para publicar diretamente no repositório.',
      });
      return;
    }
    try {
      const filePath = typeof req.body?.filePath === 'string' ? req.body.filePath : '';
      const content = typeof req.body?.content === 'string' ? req.body.content : '';
      const repoSlug = typeof req.body?.repoSlug === 'string' ? req.body.repoSlug : undefined;
      const commitMessage =
        typeof req.body?.commitMessage === 'string' ? req.body.commitMessage : undefined;
      if (!filePath || !content) {
        res.status(400).json({ error: 'Caminho e conteúdo do arquivo são obrigatórios.' });
        return;
      }
      if (req.body?.saveLocalCopy === true) {
        writeWorkspaceFileSafe(filePath, content);
      }
      const result = await commitFileToGitHub({ repoSlug, filePath, content, commitMessage });
      res.json(result);
    } catch (error) {
      res.status(400).json({
        error: error instanceof Error ? error.message : 'Falha ao publicar no GitHub.',
      });
    }
  });

  // Autonomous Safe File Creation inside korvil-app/sok workspace (+ optional auto-commit)
  app.post('/api/sok/workspace/write', async (req, res) => {
    if (!verifyCreatorBearer(req.headers.authorization)) {
      res.status(401).json({ error: 'Desbloqueie o Cofre do Criador para gravar arquivos no projeto.' });
      return;
    }
    try {
      const filePath = typeof req.body?.filePath === 'string' ? req.body.filePath : '';
      const content = typeof req.body?.content === 'string' ? req.body.content : '';
      if (!filePath || !content) {
        res.status(400).json({ error: 'Informe filePath e content.' });
        return;
      }
      const savedPath = writeWorkspaceFileSafe(filePath, content);
      let repoCommit: SokRepoCommitResult | undefined;
      if (req.body?.autoCommit === true && getVaultSecret('SOK_REPO_TOKEN')) {
        repoCommit = await commitFileToGitHub({
          filePath: savedPath,
          content,
          commitMessage: `feat(sok): criar ${savedPath} via K-AI`,
        });
      }
      res.json({ ok: true, savedPath, repoCommit });
    } catch (error) {
      res.status(400).json({
        error: error instanceof Error ? error.message : 'Falha ao salvar arquivo no S.O.K.',
      });
    }
  });

  // Connectors Status Routes (Never accepts or persists passwords)
  app.get('/api/sok/connectors', (_req, res) => {
    const states = readServerConnectors();
    res.json({
      connectors: states,
      serverSecretsConfigured: {
        github: Boolean(getVaultSecret('SOK_REPO_TOKEN')),
        openai: Boolean(getVaultSecret('OPENAI_API_KEY')),
        supabase: Boolean(getVaultSecret('SUPABASE_URL')),
        whatsapp: Boolean(getVaultSecret('META_APP_TOKEN')),
      },
    });
  });

  app.post('/api/sok/connectors/toggle', (req, res) => {
    const id = typeof req.body?.id === 'string' ? (req.body.id as SokConnectorId) : undefined;
    const connected = Boolean(req.body?.connected);
    const accountLabel =
      typeof req.body?.accountLabel === 'string' ? req.body.accountLabel.trim() : undefined;

    if (!id || !SOK_CONNECTORS.some((c) => c.id === id)) {
      res.status(400).json({ error: 'Conector inválido.' });
      return;
    }

    const updated = setServerConnectorState(id, connected, accountLabel);
    res.json({ connectors: updated });
  });

  // Release Pipeline: Atualizar (save pending update locally + backup) & Publicar (real Commit + Push to both repos)
  app.get('/api/sok/release/status', (_req, res) => {
    const status = readReleaseStatus();
    const connectors = readServerConnectors();
    const connectedIds = connectors.filter((c) => c.connected).map((c) => c.id);
    const bundles = buildDualRepoPublishBundles(connectedIds);
    res.json({
      status,
      bridgeFiles: bundles.manualFallbackFiles,
    });
  });

  app.post('/api/sok/release/update', (req, res) => {
    try {
      const creationsCount = Number(req.body?.creationsCount) || 0;
      const conversationsCount = Number(req.body?.conversationsCount) || 0;
      const summary =
        typeof req.body?.summary === 'string' && req.body.summary.trim()
          ? req.body.summary.trim()
          : 'Atualização do K-AI APP e S.O.K salva localmente, pronta para publicar quando desejar.';

      // Always take safety backup & numbered version snapshot before saving release state
      const backup = runAutoBackupSnapshot();
      const connectors = readServerConnectors();
      const connectedIds = connectors.filter((c) => c.connected).map((c) => c.id);
      const bundles = buildDualRepoPublishBundles(connectedIds);
      const modulesCount = readServerAgentModules().length;

      const versionEntry = createVersionSnapshot({
        source: 'update',
        target: 'both',
        summary,
        clientState: {
          conversationsCount,
          creationsCount,
          foldersCount: Number(req.body?.foldersCount) || 5,
          modulesCount,
        },
      });

      const status = savePendingReleaseSnapshot({
        summary,
        creationsCount,
        conversationsCount,
        connectedConnectors: connectedIds,
        filesPrepared: bundles.sokFiles.length + bundles.kaiAppFiles.length,
      });

      res.json({
        ok: true,
        backup,
        versionEntry,
        status,
        bridgeFiles: bundles.manualFallbackFiles,
        message: `${versionEntry.label} salva no APP com backup (${backup.fileName}), ainda sem publicar.`,
      });
    } catch (error) {
      res.status(500).json({
        error: error instanceof Error ? error.message : 'Erro ao atualizar o APP.',
      });
    }
  });

  app.post('/api/sok/release/preview', (req, res) => {
    try {
      const serverConnectors = readServerConnectors();
      const clientConnectedIds = Array.isArray(req.body?.connectedConnectors)
        ? (req.body.connectedConnectors as SokConnectorId[])
        : serverConnectors.filter((c) => c.connected).map((c) => c.id);
      const diff = buildPrePublishPreview(clientConnectedIds);
      res.json(diff);
    } catch (error) {
      res.status(500).json({
        error: error instanceof Error ? error.message : 'Erro ao gerar prévia da publicação.',
      });
    }
  });

  app.post('/api/sok/release/publish', async (req, res) => {
    const serverConnectors = readServerConnectors();
    const clientConnectedIds = Array.isArray(req.body?.connectedConnectors)
      ? (req.body.connectedConnectors as SokConnectorId[])
      : serverConnectors.filter((c) => c.connected).map((c) => c.id);

    const bundles = buildDualRepoPublishBundles(clientConnectedIds);
    const isGithubConnected = clientConnectedIds.includes('github');

    if (!isGithubConnected) {
      const result: SokReleasePublishResult = {
        ok: false,
        reports: [],
        needsConnector: 'github',
        manualFallbackFiles: bundles.manualFallbackFiles,
        message:
          'O conector GitHub não está conectado. Conecte o GitHub primeiro antes de publicar.',
      };
      res.status(400).json(result);
      return;
    }

    const vaultStatus = getVaultStatus(req.headers.authorization);
    const hasEnvRepoToken = Boolean(process.env.SOK_REPO_TOKEN?.trim());
    if (!vaultStatus.hasRepoToken) {
      const result: SokReleasePublishResult = {
        ok: false,
        reports: [],
        needsVaultToken: true,
        manualFallbackFiles: bundles.manualFallbackFiles,
        message:
          'Token SOK_REPO_TOKEN não configurado no servidor/Cofre. Não foi possível fazer Commit e Push real; use o código pronto abaixo ou cadastre o token na aba Fonte S.O.K.',
      };
      res.status(400).json(result);
      return;
    }

    if (!hasEnvRepoToken && !vaultStatus.unlocked) {
      const result: SokReleasePublishResult = {
        ok: false,
        reports: [],
        needsVaultUnlock: true,
        manualFallbackFiles: bundles.manualFallbackFiles,
        message:
          'Desbloqueie o Cofre do Criador na aba Fonte S.O.K para autorizar o Commit e Push real com o SOK_REPO_TOKEN.',
      };
      res.status(401).json(result);
      return;
    }

    // Always backup & snapshot before publishing
    try {
      runAutoBackupSnapshot();
      createVersionSnapshot({
        source: 'auto-backup',
        target: 'both',
        summary: 'Backup automático antes da publicação dupla no GitHub.',
      });
    } catch {
      // Non-fatal backup guard
    }

    const currentRelease = readReleaseStatus();
    const versionTag = currentRelease.pendingUpdate?.version || new Date().toISOString().slice(0, 19);
    const sokSlug =
      typeof req.body?.sokRepoSlug === 'string' && req.body.sokRepoSlug.trim()
        ? req.body.sokRepoSlug.trim()
        : SOK_REPOS_CONFIG.sok.slug;
    const kaiSlug =
      typeof req.body?.kaiRepoSlug === 'string' && req.body.kaiRepoSlug.trim()
        ? req.body.kaiRepoSlug.trim()
        : SOK_REPOS_CONFIG.kaiApp.slug;

    const sokReport = await commitBundleToGitHub({
      repoSlug: sokSlug,
      pagesUrl: SOK_REPOS_CONFIG.sok.pagesUrl,
      files: bundles.sokFiles,
      commitMessage: `feat(sok): publica atualização ${versionTag} via K-AI`,
    });

    const kaiReport = await commitBundleToGitHub({
      repoSlug: kaiSlug,
      pagesUrl: SOK_REPOS_CONFIG.kaiApp.pagesUrl,
      files: bundles.kaiAppFiles,
      commitMessage: `feat(kai-app): publica atualização ${versionTag} conectada ao S.O.K`,
    });

    const reports = [sokReport, kaiReport];
    const allSucceeded = sokReport.ok && kaiReport.ok;

    if (allSucceeded) {
      const publishedAt = Date.now();
      recordPublishedFileHashes(clientConnectedIds);
      createVersionSnapshot({
        source: 'publish',
        target: 'both',
        summary: `Publicado em ${sokReport.repoSlug} e ${kaiReport.repoSlug}`,
      });
      writeReleaseStatus({
        ...currentRelease,
        hasPendingUpdate: false,
        pendingUpdate: null,
        lastPublishedAt: publishedAt,
        lastPublishReports: reports,
      });

      // Trigger APK workflow on kai-app so the published app also publishes its APK artifact
      let apkWorkflowDispatched = false;
      const dispatchToken = getVaultSecret('SOK_REPO_TOKEN');
      if (dispatchToken) {
        try {
          const dispatchRes = await fetch(
            `https://api.github.com/repos/${kaiSlug}/actions/workflows/build-apk.yml/dispatches`,
            {
              method: 'POST',
              headers: {
                Accept: 'application/vnd.github+json',
                Authorization: `Bearer ${dispatchToken}`,
                'Content-Type': 'application/json',
                'User-Agent': 'SOK-Korvil-Android-Builder',
              },
              body: JSON.stringify({ ref: 'main' }),
            }
          );
          apkWorkflowDispatched = dispatchRes.ok;
        } catch {
          apkWorkflowDispatched = false;
        }
      }

      const result: SokReleasePublishResult = {
        ok: true,
        publishedAt,
        reports,
        message: apkWorkflowDispatched
          ? `Publicado com Commit e Push real em ${sokReport.repoSlug} e ${kaiReport.repoSlug}! Build oficial do APK iniciado em seguida.`
          : `Publicado com Commit e Push real em ${sokReport.repoSlug} e ${kaiReport.repoSlug}!`,
      };
      res.json(result);
      return;
    }

    // Partial or full failure — NEVER pretend it published!
    writeReleaseStatus({
      ...currentRelease,
      lastPublishReports: reports,
    });

    const failedNames = reports
      .filter((r) => !r.ok)
      .map((r) => `${r.repoSlug}: ${r.error || 'erro desconhecido'}`)
      .join(' | ');

    const result: SokReleasePublishResult = {
      ok: false,
      reports,
      manualFallbackFiles: bundles.manualFallbackFiles,
      message: `Commit/Push não concluído completamente (${failedNames}). Veja os detalhes e o código pronto para enviar manualmente.`,
    };
    res.status(502).json(result);
  });

  // Version History (Versão 1, 2, 3...) & Safe Rollback
  app.get('/api/sok/versions', (_req, res) => {
    res.json({ versions: listVersionHistory() });
  });

  app.post('/api/sok/versions/restore', (req, res) => {
    try {
      const versionId = typeof req.body?.versionId === 'string' ? req.body.versionId.trim() : '';
      if (!versionId) {
        res.status(400).json({ error: 'Informe o ID da versão para restaurar.' });
        return;
      }
      const outcome = restoreVersionSnapshot(versionId);
      res.json({
        ok: true,
        ...outcome,
        versions: listVersionHistory(),
        message: `${outcome.restored.label} restaurada com sucesso (${outcome.restoredFilesCount} arquivo(s)). Backup pré-restauração salvo como ${outcome.backupVersion.label}.`,
      });
    } catch (error) {
      res.status(400).json({
        error: error instanceof Error ? error.message : 'Não foi possível restaurar esta versão.',
      });
    }
  });

  // Permanent S.O.K Memory Bank
  app.get('/api/sok/memory', (_req, res) => {
    res.json({ items: readServerMemory() });
  });

  app.post('/api/sok/memory', (req, res) => {
    const kind = (req.body?.kind as SokMemoryItem['kind']) || 'lesson';
    const content = typeof req.body?.content === 'string' ? req.body.content : '';
    if (!content.trim()) {
      res.status(400).json({ error: 'Conteúdo da memória é obrigatório.' });
      return;
    }
    res.json({ items: addServerMemory(kind, content) });
  });

  app.delete('/api/sok/memory/:id', (req, res) => {
    res.json({ items: deleteServerMemory(req.params.id) });
  });

  // Modular Agents Hub (Ferramentas, MCP, Hooks, Plugins, Sistemas, Programas, Extensões)
  app.get('/api/sok/agent/modules', (_req, res) => {
    res.json({ modules: readServerAgentModules() });
  });

  app.post('/api/sok/agent/modules', (req, res) => {
    try {
      const body = req.body as Partial<SokAgentModule>;
      const modules = upsertServerAgentModule({
        id: typeof body.id === 'string' ? body.id : undefined,
        category: (body.category as SokAgentModuleCategory) || 'plugins',
        name: typeof body.name === 'string' ? body.name : '',
        description: typeof body.description === 'string' ? body.description : '',
        triggerCommand: typeof body.triggerCommand === 'string' ? body.triggerCommand : '',
        targetScope: body.targetScope || 'both',
        actionType: body.actionType || 'chat_skill',
        configJson: typeof body.configJson === 'string' ? body.configJson : undefined,
        enabled: typeof body.enabled === 'boolean' ? body.enabled : true,
      });
      res.json({ ok: true, modules });
    } catch (error) {
      res.status(400).json({
        error: error instanceof Error ? error.message : 'Erro ao salvar módulo do agente.',
      });
    }
  });

  app.post('/api/sok/agent/modules/toggle', (req, res) => {
    const id = typeof req.body?.id === 'string' ? req.body.id : '';
    if (!id) {
      res.status(400).json({ error: 'ID do módulo obrigatório.' });
      return;
    }
    const enabled = Boolean(req.body?.enabled);
    res.json({ ok: true, modules: toggleServerAgentModule(id, enabled) });
  });

  // Real AI Agent Workspace File Tools & Safe Verification Commands
  app.post('/api/sok/agent/tools/files', (req, res) => {
    try {
      const action = req.body?.action;
      if (action === 'list') {
        const dir =
          req.body?.dir === 'sok-app' || req.body?.dir === 'creations' ? req.body.dir : 'sok';
        res.json({ ok: true, dir, files: listSokWorkspaceFiles(dir) });
        return;
      }
      if (action === 'read') {
        const filePath = typeof req.body?.filePath === 'string' ? req.body.filePath : '';
        res.json({ ok: true, ...readSokWorkspaceFile(filePath) });
        return;
      }
      if (action === 'write') {
        const filePath = typeof req.body?.filePath === 'string' ? req.body.filePath : '';
        const content = typeof req.body?.content === 'string' ? req.body.content : '';
        const reason = typeof req.body?.reason === 'string' ? req.body.reason : undefined;
        if (!filePath || typeof content !== 'string') {
          res.status(400).json({ error: 'Informe filePath e content.' });
          return;
        }
        const saved = editSokWorkspaceFile(filePath, content, reason);
        res.json({ ok: true, ...saved });
        return;
      }
      res.status(400).json({ error: 'Ação de arquivo inválida (use list, read ou write).' });
    } catch (error) {
      res.status(400).json({
        error: error instanceof Error ? error.message : 'Erro na ferramenta de arquivos S.O.K.',
      });
    }
  });

  app.post('/api/sok/agent/tools/command', async (req, res) => {
    try {
      const commandId = (req.body?.commandId || 'typecheck') as SafeVerificationCommandId;
      if (!['typecheck', 'build', 'lint', 'health'].includes(commandId)) {
        res.status(400).json({ error: 'Comando não permitido. Use typecheck, lint, build ou health.' });
        return;
      }
      const result = await runSafeVerificationCommand(commandId);
      res.json({ ok: result.exitCode === 0, ...result });
    } catch (error) {
      res.status(400).json({
        error: error instanceof Error ? error.message : 'Erro ao executar comando de verificação.',
      });
    }
  });

  app.post('/api/sok/agent/execute-loop', async (req, res) => {
    try {
      const patternId = (req.body?.patternId || 'single_agent') as SokAgentPatternId;
      const goal = typeof req.body?.goal === 'string' ? req.body.goal.trim() : '';
      if (!goal) {
        res.status(400).json({ error: 'Descreva o objetivo para o Agente executar.' });
        return;
      }
      const moduleIds = Array.isArray(req.body?.moduleIds)
        ? (req.body.moduleIds as string[])
        : undefined;
      const targetFile =
        typeof req.body?.targetFile === 'string' && req.body.targetFile.trim()
          ? req.body.targetFile.trim()
          : undefined;
      const requestedContent =
        typeof req.body?.requestedContent === 'string' ? req.body.requestedContent : undefined;
      const commandId = (
        ['typecheck', 'build', 'lint', 'health'].includes(req.body?.commandId)
          ? req.body.commandId
          : 'typecheck'
      ) as SafeVerificationCommandId;

      const ai = getGeminiClient();
      const aiFixHelper = async (
        brokenCode: string,
        errorLog: string,
        userGoal: string
      ): Promise<string | null> => {
        const prompt = `Você é o Agente Corretor do S.O.K. Corrija o código abaixo considerando o objetivo "${userGoal}" e este erro real de compilação:\n\nERRO:\n${errorLog.slice(0, 2000)}\n\nCÓDIGO ATUAL:\n${brokenCode.slice(0, 14000)}\n\nRetorne APENAS o código completo corrigido sem markdown.`;
        if (ai) {
          try {
            const fixed = await ai.models.generateContent({
              model: 'gemini-3.1-flash-lite',
              contents: prompt,
            });
            const txt = fixed.text?.replace(/^```[a-z]*\n?/i, '').replace(/\n?```$/i, '').trim();
            if (txt) return txt;
          } catch {
            // Fall through to Pollinations
          }
        }
        try {
          const poly = await queryPollinationsText(prompt, 'code', []);
          const txt = poly.replace(/^```[a-z]*\n?/i, '').replace(/\n?```$/i, '').trim();
          return txt || null;
        } catch {
          return null;
        }
      };

      const result = await executeRealAgentLoop({
        patternId,
        goal,
        moduleIds,
        targetFile,
        requestedContent,
        commandId,
        aiFixHelper,
      });
      res.json(result);
    } catch (error) {
      res.status(500).json({
        error: error instanceof Error ? error.message : 'Erro no loop de execução do Agente.',
      });
    }
  });

  app.post('/api/sok/browse', async (req, res) => {
    try {
      const rawUrl = typeof req.body?.url === 'string' ? req.body.url.trim() : '';
      if (!rawUrl) {
        res.status(400).json({ error: 'Informe uma URL para navegar.' });
        return;
      }
      const page = await fetchSafeWebPage(rawUrl);
      res.json(page);
    } catch (error) {
      res.status(400).json({
        error: error instanceof Error ? error.message : 'Não foi possível abrir o site.',
      });
    }
  });

  app.post('/api/sok/research-import', async (req, res) => {
    try {
      const queryOrUrl =
        typeof req.body?.queryOrUrl === 'string' ? req.body.queryOrUrl.trim() : '';
      if (!queryOrUrl) {
        res.status(400).json({ error: 'Informe um tema, aplicativo, layout ou URL para pesquisar.' });
        return;
      }

      const sources: SokSource[] = [];
      let fetchedPage: SokBrowsePage | null = null;
      const urlMatch = queryOrUrl.match(/https?:\/\/[^\s"'<>]+/i);
      if (urlMatch) {
        try {
          fetchedPage = await fetchSafeWebPage(urlMatch[0]);
          sources.push({ title: fetchedPage.title || urlMatch[0], uri: fetchedPage.url });
        } catch {
          // Keep going with autonomous search synthesis
        }
      }

      // Autonomous light web search via DuckDuckGo Instant Answer API + HTML titles (no screenshot needed)
      let webSnippets: string[] = [];
      if (!urlMatch) {
        try {
          const ddgUrl = `https://api.duckduckgo.com/?q=${encodeURIComponent(queryOrUrl)}&format=json&no_html=1&skip_disambig=1`;
          const ddgController = new AbortController();
          const ddgTimer = setTimeout(() => ddgController.abort(), 5000);
          const ddgRes = await fetch(ddgUrl, {
            headers: { 'User-Agent': 'SOK-Korvil-ResearchBot/1.0' },
            signal: ddgController.signal,
          }).finally(() => clearTimeout(ddgTimer));
          if (ddgRes.ok) {
            const ddg = (await ddgRes.json()) as {
              AbstractText?: string;
              AbstractURL?: string;
              Heading?: string;
              RelatedTopics?: Array<{ Text?: string; FirstURL?: string }>;
            };
            if (ddg.AbstractText) {
              webSnippets.push(`${ddg.Heading || queryOrUrl}: ${ddg.AbstractText}`);
            }
            if (ddg.AbstractURL) {
              sources.push({ title: ddg.Heading || queryOrUrl, uri: ddg.AbstractURL });
            }
            for (const topic of (ddg.RelatedTopics || []).slice(0, 4)) {
              if (topic.Text) webSnippets.push(topic.Text);
              if (topic.FirstURL) {
                sources.push({ title: topic.Text?.slice(0, 60) || 'Referência Web', uri: topic.FirstURL });
              }
            }
          }
        } catch {
          // Fallback to Gemini Google Search / Pollinations synthesis
        }
      }

      const researchPrompt =
        `Você é o módulo de Pesquisa Autônoma e Engenharia Reversa Visual/Funcional do S.O.K (K-AI).\n` +
        `Sem precisar de nenhum print/screenshot, pesquise/analise "${queryOrUrl}" e mapeie um projeto estilo Smart TV / App completo pronto para replicar dentro do K-AI APP.\n` +
        (fetchedPage
          ? `Dados reais extraídos da URL (${fetchedPage.url}):\nTítulo: ${fetchedPage.title}\nDescrição: ${fetchedPage.description}\nTrecho: ${fetchedPage.excerpt.slice(0, 1800)}\nLinks/Menus: ${fetchedPage.links.map((l) => l.text).join(', ')}\n\n`
          : '') +
        (webSnippets.length > 0
          ? `Referências web coletadas:\n${webSnippets.join('\n')}\n\n`
          : '') +
        `Responda ESTRITAMENTE em JSON válido (sem markdown em volta se possível, ou dentro de \`\`\`json) com estas chaves:\n` +
        `{\n` +
        `  "layoutFeatures": ["lista de 4 a 6 características visuais e nível TV"],\n` +
        `  "sidebarItems": ["4 a 6 itens de menu lateral para replicar"],\n` +
        `  "buttons": ["4 a 6 botões principais e atalhos"],\n` +
        `  "toolsToReplicate": ["4 a 6 ferramentas/funcionalidades internas"],\n` +
        `  "memorySummary": "resumo curto para salvar na memória do S.O.K",\n` +
        `  "replicatedHtml": "HTML5 completo autocontido com CSS escuro elegante estilo Smart TV replicando menus laterais, botões, cards e ações interativas de ${queryOrUrl.replace(/"/g, '')}"\n` +
        `}`;

      let rawJsonText = '';
      const ai = getGeminiClient();
      if (ai) {
        try {
          const gemRes = await ai.models.generateContent({
            model: 'gemini-3.1-flash-lite',
            contents: researchPrompt,
            config: {
              tools: [{ googleSearch: {} }],
              temperature: 0.35,
            },
          });
          rawJsonText = gemRes.text || '';
          const groundingChunks = gemRes.candidates?.[0]?.groundingMetadata?.groundingChunks;
          if (Array.isArray(groundingChunks)) {
            for (const c of groundingChunks) {
              const web = (c as { web?: { title?: string; uri?: string } }).web;
              if (web?.uri) {
                sources.push({ title: web.title || web.uri, uri: web.uri });
              }
            }
          }
        } catch {
          rawJsonText = '';
        }
      }

      if (!rawJsonText) {
        try {
          rawJsonText = await queryPollinationsText(researchPrompt, 'site', []);
        } catch {
          rawJsonText = '';
        }
      }

      const stripped = rawJsonText
        .replace(/^```json\s*/i, '')
        .replace(/^```\s*/i, '')
        .replace(/\s*```$/i, '')
        .trim();

      interface ParsedResearchPayload {
        layoutFeatures?: string[];
        sidebarItems?: string[];
        buttons?: string[];
        toolsToReplicate?: string[];
        memorySummary?: string;
        replicatedHtml?: string;
      }
      let parsed: ParsedResearchPayload | null = null;

      try {
        const jsonMatch = stripped.match(/\{[\s\S]*\}/);
        if (jsonMatch) {
          parsed = JSON.parse(jsonMatch[0]) as ParsedResearchPayload;
        }
      } catch {
        parsed = null;
      }

      const safeTitle = summarizeTitle(queryOrUrl, 'Experiência TV & Web S.O.K')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');
      const sidebarItems: string[] =
        Array.isArray(parsed?.sidebarItems) && parsed.sidebarItems.length > 0
          ? parsed.sidebarItems.slice(0, 8)
          : fetchedPage?.links.slice(0, 6).map((l) => l.text) || [
              'Início TV K-AI',
              'Voz Contínua',
              'Pesquisa Autônoma',
              'Ferramentas & Core',
              'Memória S.O.K',
            ];
      const buttons: string[] =
        Array.isArray(parsed?.buttons) && parsed.buttons.length > 0
          ? parsed.buttons.slice(0, 8)
          : ['Ativar Voz TV', 'Pesquisar Web', 'Executar Ciclo', 'Salvar no K-AI', 'Propagar K-O.R'];
      const toolsToReplicate: string[] =
        Array.isArray(parsed?.toolsToReplicate) && parsed.toolsToReplicate.length > 0
          ? parsed.toolsToReplicate.slice(0, 8)
          : ['Menu Lateral Inteligente', 'Player / Painel TV', 'Busca sem Print', 'Sincronizador K-O.R'];
      const layoutFeatures: string[] =
        Array.isArray(parsed?.layoutFeatures) && parsed.layoutFeatures.length > 0
          ? parsed.layoutFeatures.slice(0, 6)
          : [
              'Grade ampla estilo Smart TV com foco por teclado/controle e voz',
              'Menu lateral persistente com acesso rápido a ferramentas',
              'Rodapé de legenda contínua em tempo real',
            ];
      const memorySummary =
        parsed?.memorySummary?.trim() ||
        `Pesquisa autônoma "${queryOrUrl}": replicados ${sidebarItems.length} itens de menu, ${buttons.length} botões e ${toolsToReplicate.length} ferramentas diretamente na memória do S.O.K.`;

      const fallbackHtml = `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/><title>${safeTitle} · K-AI TV</title><style>*{box-sizing:border-box}body{margin:0;font-family:system-ui,-apple-system,sans-serif;background:#060913;color:#f1f5f9;display:flex;min-height:100vh}aside{width:250px;background:#0c1324;border-right:1px solid #1e293b;padding:20px;display:flex;flex-direction:column;gap:10px}aside h2{font-size:14px;letter-spacing:.08em;text-transform:uppercase;color:#38bdf8;margin:0 0 8px}nav button{width:100%;text-align:left;padding:10px 12px;border-radius:10px;border:1px solid #1e293b;background:#111b33;color:#e2e8f0;cursor:pointer;font-weight:600}nav button:hover,nav button.active{background:#2563eb;border-color:#60a5fa;color:#fff}main{flex:1;padding:28px;display:flex;flex-direction:column;gap:20px}.hero{padding:24px;border-radius:18px;background:linear-gradient(135deg,#0f172a,#1e3a8a);border:1px solid #334155}.actions{display:flex;flex-wrap:wrap;gap:10px}.btn{padding:10px 16px;border-radius:12px;border:1px solid #334155;background:#0f172a;color:#fff;font-weight:600;cursor:pointer}.btn.primary{background:#2563eb;border-color:#3b82f6}.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:14px}.card{padding:16px;border-radius:14px;background:#0f172a;border:1px solid #1e293b}.status{margin-top:auto;padding:12px 16px;border-radius:12px;background:#0c1324;border:1px solid #1d4ed8;font-size:13px;color:#93c5fd}</style></head><body><aside><h2>K-AI TV · S.O.K</h2><nav>${sidebarItems
        .map((it: string, idx: number) => `<button class="${idx === 0 ? 'active' : ''}" onclick="selectItem(this,'${it.replace(/'/g, '')}')">${it}</button>`)
        .join('')}</nav></aside><main><div class="hero"><h1>${safeTitle}</h1><p>${memorySummary}</p><div class="actions">${buttons
        .map((b: string, idx: number) => `<button class="btn ${idx === 0 ? 'primary' : ''}" onclick="triggerAction('${b.replace(/'/g, '')}')">${b}</button>`)
        .join('')}</div></div><div class="grid">${toolsToReplicate
        .map((t: string) => `<div class="card"><h3>${t}</h3><p>Módulo replicado automaticamente para o K-AI APP e propagado pelo K-O.R.</p></div>`)
        .join('')}</div><div id="hud" class="status">TV K-AI pronta · Pesquisa autônoma carregada sem necessidade de print.</div></main><script>function selectItem(el,name){document.querySelectorAll('nav button').forEach(b=>b.classList.remove('active'));el.classList.add('active');document.getElementById('hud').textContent='Menu selecionado: '+name;}function triggerAction(act){document.getElementById('hud').textContent='Ação TV executada no S.O.K: '+act;}</script></body></html>`;

      const replicatedCode =
        parsed?.replicatedHtml && /<html|<body|<!doctype/i.test(parsed.replicatedHtml)
          ? parsed.replicatedHtml
          : fallbackHtml;

      const blueprint: SokWebResearchBlueprint = {
        id: `wb_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        query: queryOrUrl,
        sourceUrl: fetchedPage?.url || urlMatch?.[0],
        sources: sources.slice(0, 6),
        layoutFeatures,
        sidebarItems,
        buttons,
        toolsToReplicate,
        replicatedCode,
        memorySummary,
        createdAt: Date.now(),
      };

      addServerMemory('lesson', `[Pesquisa Web Autônoma] ${memorySummary}`);
      res.json({ ok: true, blueprint });
    } catch (error) {
      res.status(500).json({
        error:
          error instanceof Error
            ? error.message
            : 'Erro ao pesquisar e importar layout automaticamente.',
      });
    }
  });

  // Autonomous Search & Self-Installation of Masculine Voice Tool in S.O.K
  app.post('/api/sok/voice/discover-and-install', async (_req, res) => {
    try {
      const webSearch = await performAutonomousWebSearch(
        'text to speech pt-BR voz masculina neural Orus Charon AntonioNeural edge-tts speechSynthesis'
      );

      let npmHits: Array<{ name: string; description: string; url: string }> = [];
      try {
        const ctrl = new AbortController();
        const timer = setTimeout(() => ctrl.abort(), 4500);
        const npmRes = await fetch(
          'https://registry.npmjs.org/-/v1/search?text=tts+speech+pt-br+voice+edge&size=5',
          { signal: ctrl.signal }
        ).finally(() => clearTimeout(timer));
        if (npmRes.ok) {
          const npmData = (await npmRes.json()) as {
            objects?: Array<{ package?: { name?: string; description?: string; links?: { npm?: string } } }>;
          };
          npmHits = (npmData.objects || [])
            .map((o) => ({
              name: o.package?.name || '',
              description: o.package?.description || '',
              url: o.package?.links?.npm || `https://www.npmjs.com/package/${o.package?.name}`,
            }))
            .filter((x) => x.name);
        }
      } catch {
        // Non-blocking npm search
      }

      const sources: SokSource[] = [
        ...webSearch.sources,
        ...npmHits.map((n) => ({ title: `npm: ${n.name}`, uri: n.url })),
      ].slice(0, 8);

      const discoveredTools = [
        {
          id: 'gemini_orus_male',
          name: 'Orus · Voz Neural Masculina (Gemini TTS)',
          role: 'Voz masculina principal no servidor S.O.K (/api/sok/tts)',
          sourceUrl: 'https://ai.google.dev/gemini-api/docs/speech-generation',
        },
        {
          id: 'gemini_charon_male',
          name: 'Charon · Voz Masculina Grave (Gemini TTS)',
          role: 'Alternativa neural masculina grave para o Kai',
          sourceUrl: 'https://ai.google.dev/gemini-api/docs/speech-generation',
        },
        {
          id: 'webspeech_male_ptbr',
          name: 'Filtro Masculino PT-BR + Calibração de Timbre (Web Speech API)',
          role: 'Rejeita vozes femininas (Maria/Francisca/Kore) e seleciona/calibra timbre masculino local (Daniel/Ricardo/Antonio + pitch 0.86)',
          sourceUrl: 'https://developer.mozilla.org/en-US/docs/Web/API/SpeechSynthesis',
        },
        ...npmHits.slice(0, 3).map((n) => ({
          id: `npm_${n.name.replace(/[^a-z0-9]/gi, '_')}`,
          name: n.name,
          role: n.description.slice(0, 120) || 'Pacote TTS encontrado na pesquisa web',
          sourceUrl: n.url,
        })),
      ];

      const installedAt = Date.now();
      const moduleCode = `// Ferramenta instalada automaticamente pelo S.O.K após pesquisa na internet
// Substitui a voz feminina padrão ("Kore" / "Maria") por voz masculina firme em todo o chat e Live API.
// Instalado em: ${new Date(installedAt).toISOString()}

export const KAI_MALE_VOICE_CONFIG = {
  voiceGender: 'male' as const,
  ttsVoiceName: 'Orus',
  fallbackTtsVoices: ['Orus', 'Charon', 'Fenrir', 'Puck'] as const,
  browserPreferredKeywords: [
    'Daniel',
    'Ricardo',
    'Felipe',
    'Antonio',
    'Fabio',
    'Paulo',
    'Tiago',
    'Eddy',
    'Reed',
    'Male',
    'Masculino',
  ],
  blockedFemaleVoices: ['Kore', 'Aoede', 'Leda', 'Zephyr', 'Maria', 'Francisca', 'Luciana', 'Joana', 'Helena'],
  voicePitch: 0.86,
  voiceRate: 1.03,
  discoveredFromWeb: ${JSON.stringify(
    sources.map((s) => ({ title: s.title, uri: s.uri })),
    null,
    2
  )},
} as const;
`;

      try {
        writeWorkspaceFileSafe('sok/tools/voz_masculina_kai.ts', moduleCode);
      } catch {
        // Ignore write error in read-only runtimes
      }

      addServerMemory(
        'preference',
        `Voz masculina "Orus" instalada automaticamente no S.O.K (substituindo a voz feminina anterior; módulo sok/tools/voz_masculina_kai.ts).`
      );

      res.json({
        ok: true,
        filePath: 'sok/tools/voz_masculina_kai.ts',
        code: moduleCode,
        sources,
        discoveredTools,
        installedProfile: {
          voiceGender: 'male' as const,
          ttsVoiceName: 'Orus',
          voicePitch: 0.86,
          voiceRate: 1.03,
          installedMaleVoicePackage: {
            id: 'kai_male_voice_orus',
            label: 'Orus + Filtro Masculino PT-BR (S.O.K)',
            sourceUrl: sources[0]?.uri || 'https://ai.google.dev/gemini-api/docs/speech-generation',
            engine: 'S.O.K Neural Masculina (Orus) + Web Speech Calibration',
            installedAt,
          },
        },
      });
    } catch (error) {
      res.status(500).json({
        error: error instanceof Error ? error.message : 'Falha ao buscar e instalar voz masculina.',
      });
    }
  });

  // Real Web Navigation + Code Builder Rendered On Screen
  app.post('/api/sok/web-navigate-and-code', async (req, res) => {
    try {
      const prompt = typeof req.body?.prompt === 'string' ? req.body.prompt.trim() : '';
      if (!prompt) {
        res.status(400).json({ error: 'Informe o endereço ou o que pesquisar na internet.' });
        return;
      }

      const explicitUrl = extractFirstUrl(prompt);
      let browsePage: SokBrowsePage | undefined;
      let visitedPages: SokBrowsePage[] = [];
      let sources: SokSource[] = [];
      let snippets: string[] = [];

      if (explicitUrl) {
        try {
          browsePage = await fetchSafeWebPage(explicitUrl);
          visitedPages.push(browsePage);
          sources.push({ title: browsePage.title || explicitUrl, uri: browsePage.url });
        } catch {
          // Fall through to autonomous search too
        }
      }

      const searchData = await performAutonomousWebSearch(prompt);
      for (const s of searchData.sources) {
        if (!sources.some((ex) => ex.uri === s.uri)) sources.push(s);
      }
      snippets = searchData.snippets;
      for (const vp of searchData.visitedPages) {
        if (!visitedPages.some((ex) => ex.url === vp.url)) visitedPages.push(vp);
      }
      if (!browsePage && visitedPages.length > 0) {
        browsePage = visitedPages[0];
      }

      const visitedSummary = visitedPages
        .map(
          (p, i) =>
            `[Página ${i + 1}: ${p.url}]\nTítulo: ${p.title}\nDescrição: ${p.description}\nConteúdo: ${p.excerpt.slice(0, 1800)}\nLinks: ${p.links
              .slice(0, 6)
              .map((l) => `${l.text} (${l.url})`)
              .join(' | ')}`
        )
        .join('\n\n');

      const navPrompt =
        `Você é o Navegador Autônomo + Gerador de Código do S.O.K (K-AI).\n` +
        `Pedido do usuário: "${prompt}"\n\n` +
        (visitedSummary ? `PÁGINAS REAIS VISITADAS NA INTERNET:\n${visitedSummary}\n\n` : '') +
        (snippets.length > 0 ? `TRECHOS ENCONTRADOS NA PESQUISA WEB:\n${snippets.join('\n')}\n\n` : '') +
        `TAREFA DIRETA (sem sermão, sem rodeios):\n` +
        `1) Resuma objetivamente o que foi encontrado navegando na internet (citando os endereços reais visitados).\n` +
        `2) Gere o código completo, funcional e bonito do que foi pedido em UM único bloco \`\`\`html ... \`\`\` (HTML5 + CSS + JS autocontido) pronto para abrir e executar ao vivo na tela do chat.`;

      let replyText = '';
      let engine = 'S.O.K · Navegador Web + Gerador de Código';
      const ai = getGeminiClient();

      if (ai) {
        try {
          const gem = await ai.models.generateContent({
            model: 'gemini-4-hydrogen',
            contents: navPrompt,
            config: {
              tools: [{ googleSearch: {} }],
              systemInstruction: buildSokSystemInstruction('site'),
            },
          });
          replyText = gem.text?.trim() || '';
          const rawChunks = gem.candidates?.[0]?.groundingMetadata?.groundingChunks ?? [];
          for (const c of rawChunks) {
            const w = (c as { web?: { uri?: string; title?: string } }).web;
            if (w?.uri && /^https?:\/\//i.test(w.uri) && !sources.some((s) => s.uri === w.uri)) {
              sources.push({ title: w.title || w.uri, uri: w.uri });
            }
          }
          engine = 'S.O.K · Navegador Real + Gemini Search';
        } catch {
          replyText = '';
        }
      }

      if (!replyText) {
        replyText = await queryPollinationsText(navPrompt, 'site', []);
        engine = 'S.O.K · Navegador Web + Pollinations';
      }

      let creation = extractArtifactFromResponse(replyText, 'site', prompt);
      if (!creation) {
        const safeTitle = summarizeTitle(prompt, 'Resultado da Navegação Web');
        const fallbackCode = `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/><title>${safeTitle.replace(/</g, '&lt;')}</title><style>*{box-sizing:border-box}body{margin:0;font-family:system-ui,sans-serif;background:#090d16;color:#f1f5f9;padding:24px}main{max-width:960px;margin:0 auto;display:grid;gap:16px}.card{background:#111827;border:1px solid #1e293b;border-radius:16px;padding:18px}a{color:#38bdf8;text-decoration:none}a:hover{text-decoration:underline}</style></head><body><main><div class="card"><h1>${safeTitle.replace(/</g, '&lt;')}</h1><p>Resultado gerado após navegação na internet pelo S.O.K.</p></div>${visitedPages
          .map(
            (p) =>
              `<div class="card"><h3>${p.title.replace(/</g, '&lt;')}</h3><p>${p.description.replace(/</g, '&lt;') || p.excerpt.slice(0, 280).replace(/</g, '&lt;')}</p><a href="${p.url}" target="_blank" rel="noopener">${p.url}</a></div>`
          )
          .join('')}</main></body></html>`;
        creation = {
          type: 'site',
          title: safeTitle,
          code: fallbackCode,
          language: 'html',
        };
      }

      res.json({
        text: replyText,
        engine,
        mode: 'browse',
        browsePage,
        visitedPages,
        sources: sources.slice(0, 10),
        creation,
      });
    } catch (error) {
      res.status(500).json({
        error: error instanceof Error ? error.message : 'Erro ao navegar na internet e gerar código.',
      });
    }
  });

  // Android Native Project ZIP Download, Gradle Spec Reader, assembleRelease & Direct APK Link Endpoints
  const readGradleSpec = () => {
    const gradlePath = path.resolve(process.cwd(), 'android/app/build.gradle');
    const content = fs.existsSync(gradlePath) ? fs.readFileSync(gradlePath, 'utf8') : '';
    return parseAndroidBuildGradle(content);
  };

  const runBuildApkScript = async (): Promise<{ ok: boolean; output: string }> => {
    try {
      const { stdout, stderr } = await execFileAsync(
        process.execPath,
        [path.resolve(process.cwd(), 'node_modules/tsx/dist/cli.mjs'), 'scripts/build-apk.mjs'],
        { cwd: process.cwd(), timeout: 30000 }
      );
      return { ok: true, output: `${stdout || ''}${stderr ? `\n${stderr}` : ''}`.trim() };
    } catch {
      try {
        const { stdout, stderr } = await execFileAsync('npm', ['run', 'build:apk'], {
          cwd: process.cwd(),
          timeout: 30000,
        });
        return { ok: true, output: `${stdout || ''}${stderr ? `\n${stderr}` : ''}`.trim() };
      } catch (err) {
        return {
          ok: false,
          output: err instanceof Error ? err.message : 'Falha ao executar scripts/build-apk.mjs',
        };
      }
    }
  };

  const findLocalBuiltApkPath = (): string | null => {
    const candidateDirs = [
      path.resolve(process.cwd(), 'android/app/build/outputs/apk/release'),
      path.resolve(process.cwd(), 'android/app/build/outputs/apk/debug'),
      path.resolve(process.cwd(), 'public/downloads'),
    ];
    for (const dir of candidateDirs) {
      if (!fs.existsSync(dir)) continue;
      const apkFile = fs.readdirSync(dir).find((f) => f.toLowerCase().endsWith('.apk'));
      if (apkFile) return path.join(dir, apkFile);
    }
    return null;
  };

  const findLocalSourceArtifactPath = (bundleFileName: string): string | null => {
    const candidates = [
      path.resolve(process.cwd(), 'android/app/build/outputs/apk/release', bundleFileName),
      path.resolve(process.cwd(), 'public/downloads', bundleFileName),
    ];
    for (const candidate of candidates) {
      if (fs.existsSync(candidate)) return candidate;
    }
    return null;
  };

  const fetchGitHubReleaseApk = async (repoSlug: string) => {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 5000);
      const headers: Record<string, string> = {
        Accept: 'application/vnd.github+json',
        'User-Agent': 'SOK-Korvil-Android-Checker',
      };
      const token = getVaultSecret('SOK_REPO_TOKEN');
      if (token) {
        headers.Authorization = `Bearer ${token}`;
      }
      const ghRes = await fetch(
        `https://api.github.com/repos/${repoSlug}/releases/tags/kai-app-latest-apk`,
        { headers, signal: controller.signal }
      ).finally(() => clearTimeout(timer));

      if (!ghRes.ok) return null;
      const rel = (await ghRes.json()) as {
        tag_name?: string;
        name?: string;
        assets?: Array<{ name?: string; browser_download_url?: string }>;
      };
      const apkAsset = rel.assets?.find(
        (a) => a.name?.toLowerCase().endsWith('.apk') && a.browser_download_url
      );
      if (!apkAsset?.browser_download_url) return null;
      return {
        apkUrl: apkAsset.browser_download_url,
        apkName: apkAsset.name || 'kai-app-v1.0.0-release.apk',
        version: rel.tag_name || rel.name || 'latest',
      };
    } catch {
      return null;
    }
  };

  app.get('/api/sok/android/project.zip', (_req, res) => {
    try {
      const files = getAndroidNativeProjectFiles(SOK_REPOS_CONFIG.kaiApp.pagesUrl);
      const zipBytes = createZipArchiveUint8(files);
      res.setHeader('Content-Type', 'application/zip');
      res.setHeader('Content-Disposition', 'attachment; filename="kai-app-android.zip"');
      res.setHeader('Content-Length', String(zipBytes.byteLength));
      res.send(Buffer.from(zipBytes));
    } catch (error) {
      res.status(500).json({
        error: error instanceof Error ? error.message : 'Erro ao gerar pacote Android ZIP.',
      });
    }
  });

  app.get('/api/sok/android/source-artifact', async (_req, res) => {
    const gradleSpec = readGradleSpec();
    let artifactPath = findLocalSourceArtifactPath(gradleSpec.sourceBundleFileName);
    if (!artifactPath) {
      await runBuildApkScript();
      artifactPath = findLocalSourceArtifactPath(gradleSpec.sourceBundleFileName);
    }
    if (!artifactPath || !fs.existsSync(artifactPath)) {
      res.status(404).json({
        error: 'Artefato assembleRelease ainda não gerado. Execute npm run build:apk.',
      });
      return;
    }
    res.setHeader('Content-Type', 'application/zip');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${gradleSpec.sourceBundleFileName}"`
    );
    res.sendFile(artifactPath);
  });

  app.get('/api/sok/android/apk-status', async (req, res) => {
    const repoSlug = SOK_REPOS_CONFIG.kaiApp.slug;
    const gradleSpec = readGradleSpec();
    const localApk = findLocalBuiltApkPath();
    const origin = `${req.protocol}://${req.get('host')}`;

    const basePayload = {
      apkAvailable: Boolean(localApk),
      localApkBuilt: Boolean(localApk),
      apkUrl: localApk ? `${origin}/api/sok/android/apk` : null,
      apkName: localApk ? path.basename(localApk) : gradleSpec.apkFileName,
      sourceBundleFileName: gradleSpec.sourceBundleFileName,
      sourceArtifactUrl: `${origin}/api/sok/android/source-artifact`,
      version: gradleSpec.versionName,
      directApkEndpoint: `${origin}/api/sok/android/apk`,
      zipUrl: '/api/sok/android/project.zip',
      installPageUrl: `${origin}/?autoinstall=1`,
      publishedPagesInstallUrl: `${SOK_REPOS_CONFIG.kaiApp.pagesUrl}?autoinstall=1`,
      androidPackageId: gradleSpec.applicationId,
      gradleSpec,
      actionsUrl: `https://github.com/${repoSlug}/actions`,
      releasesUrl: `https://github.com/${repoSlug}/releases`,
    };

    if (localApk) {
      res.json(basePayload);
      return;
    }

    const ghApk = await fetchGitHubReleaseApk(repoSlug);
    if (ghApk) {
      res.json({
        ...basePayload,
        apkAvailable: true,
        apkUrl: ghApk.apkUrl,
        apkName: ghApk.apkName,
        version: ghApk.version,
      });
      return;
    }
    res.json(basePayload);
  });

  app.get('/api/sok/android/apk', async (_req, res) => {
    const gradleSpec = readGradleSpec();
    const localApk = findLocalBuiltApkPath();
    if (localApk && fs.existsSync(localApk)) {
      res.setHeader('Content-Type', 'application/vnd.android.package-archive');
      res.setHeader('Content-Disposition', `attachment; filename="${gradleSpec.apkFileName}"`);
      res.sendFile(localApk);
      return;
    }

    const ghApk = await fetchGitHubReleaseApk(SOK_REPOS_CONFIG.kaiApp.slug);
    if (ghApk?.apkUrl) {
      res.redirect(302, ghApk.apkUrl);
      return;
    }

    res.status(404).json({
      ok: false,
      error:
        'O arquivo .apk compilado ainda não existe neste servidor (sem Android SDK local) e ainda não foi publicado na Release do GitHub. Baixe o artefato assembleRelease (.zip) ou use o link de instalação no navegador.',
      sourceArtifactUrl: '/api/sok/android/source-artifact',
      zipUrl: '/api/sok/android/project.zip',
      gradleSpec,
    });
  });

  const handleGenerateApkAndBuild = async (req: express.Request, res: express.Response) => {
    const repoSlug = SOK_REPOS_CONFIG.kaiApp.slug;
    const origin = `${req.protocol}://${req.get('host')}`;
    const buildRun = await runBuildApkScript();
    const gradleSpec = readGradleSpec();
    const localApk = findLocalBuiltApkPath();
    const ghApk = localApk ? null : await fetchGitHubReleaseApk(repoSlug);

    let workflowDispatched = false;
    const token = getVaultSecret('SOK_REPO_TOKEN');
    if (!localApk && !ghApk && token) {
      try {
        const dispatchRes = await fetch(
          `https://api.github.com/repos/${repoSlug}/actions/workflows/build-apk.yml/dispatches`,
          {
            method: 'POST',
            headers: {
              Accept: 'application/vnd.github+json',
              Authorization: `Bearer ${token}`,
              'Content-Type': 'application/json',
              'User-Agent': 'SOK-Korvil-Android-Builder',
            },
            body: JSON.stringify({ ref: 'main' }),
          }
        );
        workflowDispatched = dispatchRes.ok;
      } catch {
        workflowDispatched = false;
      }
    }

    const apkReady = Boolean(localApk || ghApk?.apkUrl);
    const directApkUrl = localApk
      ? `${origin}/api/sok/android/apk`
      : ghApk?.apkUrl || `${origin}/api/sok/android/apk`;
    const expectedReleaseApkUrl = `https://github.com/${repoSlug}/releases/download/kai-app-latest-apk/${gradleSpec.apkFileName}`;
    const sourceArtifactUrl = `${origin}/api/sok/android/source-artifact`;
    const zipDownloadUrl = `${origin}/api/sok/android/project.zip`;

    res.json({
      ok: true,
      apkReady,
      localApkBuilt: Boolean(localApk),
      buildExecuted: buildRun.ok,
      apkFileName: ghApk?.apkName || gradleSpec.apkFileName,
      sourceBundleFileName: gradleSpec.sourceBundleFileName,
      downloadUrl: apkReady ? directApkUrl : expectedReleaseApkUrl,
      sourceArtifactUrl,
      serverApkEndpoint: `${origin}/api/sok/android/apk`,
      zipDownloadUrl,
      installPageUrl: `${origin}/?autoinstall=1`,
      publishedPagesInstallUrl: `${SOK_REPOS_CONFIG.kaiApp.pagesUrl}?autoinstall=1`,
      releasesUrl: `https://github.com/${repoSlug}/releases/tag/kai-app-latest-apk`,
      actionsUrl: `https://github.com/${repoSlug}/actions`,
      workflowDispatched,
      gradleSpec,
      message: localApk
        ? `APK real compilado por npm run build:apk (${gradleSpec.applicationId} v${gradleSpec.versionName}) e pronto para download direto.`
        : ghApk?.apkUrl
        ? `npm run build:apk empacotou o artefato local e o APK oficial está pronto na Release do GitHub.`
        : workflowDispatched
        ? `npm run build:apk empacotou o artefato S.O.K (${gradleSpec.sourceBundleFileName}) direto no servidor e disparou a compilação do .apk no GitHub Actions.`
        : `npm run build:apk executou a tarefa assembleRelease empacotando o código do K-AI em ${gradleSpec.sourceBundleFileName} para download direto sem passar pelo GitHub. Para instalar agora no celular sem compilação Android local, abra o link de instalação 1-toque.`,
    });
  };

  app.post('/api/sok/android/generate-apk-link', handleGenerateApkAndBuild);
  app.post('/api/sok/android/build-apk', handleGenerateApkAndBuild);

  // S.O.K Multimodal Scanner (Pollinations Fixed Priority #1 + Lightweight Text-Only Memory)
  app.post('/api/sok/scanner/analyze', async (req, res) => {
    try {
      const rawFrames = Array.isArray(req.body?.frames) ? req.body.frames : [];
      const frames = rawFrames
        .slice(0, 4)
        .map((f: unknown) => {
          const item = f as { mimeType?: unknown; dataBase64?: unknown };
          return {
            mimeType: typeof item?.mimeType === 'string' && item.mimeType ? item.mimeType : 'image/jpeg',
            dataBase64: typeof item?.dataBase64 === 'string' ? item.dataBase64.trim() : '',
          };
        })
        .filter((f: { mimeType: string; dataBase64: string }) => f.dataBase64.length > 0 && f.dataBase64.length <= 2_500_000);

      if (frames.length === 0) {
        res.status(400).json({ error: 'Envie pelo menos 1 imagem ou quadro da câmera/vídeo para o Scanner.' });
        return;
      }

      const rawKind = typeof req.body?.inputKind === 'string' ? req.body.inputKind : 'image';
      const inputKind: SokScannerInputKind =
        rawKind === 'camera' || rawKind === 'video' ? rawKind : 'image';
      const userNote = typeof req.body?.userNote === 'string' ? req.body.userNote.trim().slice(0, 800) : '';
      const scannerConfig = (req.body?.config && typeof req.body.config === 'object'
        ? req.body.config
        : {}) as Partial<SokScannerConfig>;
      const clientMemory = Array.isArray(req.body?.memoryContext)
        ? (req.body.memoryContext as unknown[]).filter((x): x is string => typeof x === 'string')
        : [];
      const serverMemoryLines = readServerMemory()
        .slice(0, 8)
        .map((m) => `[${m.kind}] ${m.content}`);

      const scannerPrompt = buildScannerVisionPrompt({
        inputKind,
        userNote,
        config: scannerConfig,
        memoryContext: Array.from(new Set([...clientMemory, ...serverMemoryLines])).slice(0, 10),
      });

      let rawAnalysis = '';
      let engineLabel = 'S.O.K Scanner · Pollinations Visão (Prioritário)';
      let usedPollinationsPriority = false;

      // Priority #1 (Fixed): Pollinations Vision
      try {
        const polyRes = await queryPollinationsVision(frames, scannerPrompt, {
          apiKey: getVaultSecret('POLLINATIONS_API_KEY') || undefined,
        });
        rawAnalysis = polyRes.text;
        engineLabel = `S.O.K Scanner · Pollinations (${polyRes.endpoint})`;
        usedPollinationsPriority = true;
      } catch {
        // Fallback chain inside S.O.K unified hybrid brain if Pollinations limits anonymous IP
      }

      // Priority #2 Fallback: Groq Vision (Llama 4 Scout)
      if (!rawAnalysis) {
        const groqKey = getVaultSecret('GROQ_API_KEY');
        if (groqKey) {
          try {
            const contentParts = [
              { type: 'text', text: scannerPrompt },
              ...frames.map((f: { mimeType: string; dataBase64: string }) => ({
                type: 'image_url',
                image_url: { url: `data:${f.mimeType};base64,${f.dataBase64}` },
              })),
            ];
            const groqRes = await fetch('https://api.groq.com/openai/v1/chat/completions', {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${groqKey}`,
              },
              body: JSON.stringify({
                model: 'meta-llama/llama-4-scout-17b-16e-instruct',
                messages: [{ role: 'user', content: contentParts }],
              }),
            });
            if (groqRes.ok) {
              const gData = (await groqRes.json()) as {
                choices?: Array<{ message?: { content?: string } }>;
              };
              const text = gData.choices?.[0]?.message?.content?.trim() || '';
              if (text) {
                rawAnalysis = text;
                engineLabel = 'S.O.K Scanner · Groq Vision (Fallback Híbrido)';
              }
            }
          } catch {
            // Try OpenAI / Gemini fallback
          }
        }
      }

      // Priority #3 Fallback: OpenAI Vision
      if (!rawAnalysis) {
        const openaiKey = getVaultSecret('OPENAI_API_KEY');
        if (openaiKey) {
          try {
            const contentParts = [
              { type: 'text', text: scannerPrompt },
              ...frames.map((f: { mimeType: string; dataBase64: string }) => ({
                type: 'image_url',
                image_url: { url: `data:${f.mimeType};base64,${f.dataBase64}` },
              })),
            ];
            const oaiRes = await fetch('https://api.openai.com/v1/chat/completions', {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${openaiKey}`,
              },
              body: JSON.stringify({
                model: 'gpt-4o-mini',
                messages: [{ role: 'user', content: contentParts }],
              }),
            });
            if (oaiRes.ok) {
              const oData = (await oaiRes.json()) as {
                choices?: Array<{ message?: { content?: string } }>;
              };
              const text = oData.choices?.[0]?.message?.content?.trim() || '';
              if (text) {
                rawAnalysis = text;
                engineLabel = 'S.O.K Scanner · OpenAI Vision (Fallback Híbrido)';
              }
            }
          } catch {
            // Try Gemini fallback
          }
        }
      }

      // Priority #4 Fallback: Gemini Multimodal
      if (!rawAnalysis) {
        const ai = getGeminiClient();
        if (ai) {
          const parts: Array<{ text?: string; inlineData?: { mimeType: string; data: string } }> = [
            ...frames.map((f: { mimeType: string; dataBase64: string }) => ({
              inlineData: { mimeType: f.mimeType, data: f.dataBase64 },
            })),
            { text: scannerPrompt },
          ];
          const gemRes = await ai.models.generateContent({
            model: 'gemini-3.1-flash-lite',
            contents: [{ role: 'user', parts }],
          });
          const text = gemRes.text?.trim() || '';
          if (text) {
            rawAnalysis = text;
            engineLabel = 'S.O.K Scanner · Gemini Vision (Fallback Híbrido)';
          }
        }
      }

      if (!rawAnalysis) {
        res.status(503).json({
          error:
            'Pollinations Visão atingiu o limite temporário agora e não há chave alternativa configurada no Cofre. Tente novamente em instantes ou informe uma observação.',
        });
        return;
      }

      const parsed = parseScannerVisionResponse({
        rawText: rawAnalysis,
        inputKind,
        engine: engineLabel,
        usedPollinationsPriority,
      });

      // Lightweight persistence: save ONLY text summary in S.O.K memory (never heavy video/images)
      addServerMemory('project', parsed.memorySummary);

      res.json({ ok: true, result: parsed });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Erro interno no Scanner S.O.K.';
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/sok/chat', async (req, res) => {
    try {
      const body = req.body as Partial<SokChatRequest>;
      const prompt = typeof body.prompt === 'string' ? body.prompt.trim() : '';
      const explicitMode = body.mode || 'auto';
      const history = Array.isArray(body.history) ? body.history.slice(-12) : [];
      const attachment = body.attachment ?? null;
      const enginePreference = body.enginePreference || 'hybrid';
      const memoryContext = Array.isArray(body.memoryContext) ? body.memoryContext : [];
      const resumeContext = typeof body.resumeContext === 'string' ? body.resumeContext : undefined;

      if (!prompt && !attachment) {
        res.status(400).json({ error: 'Envie uma mensagem ou anexo para a K-AI.' });
        return;
      }

      // Hidden AI Studio Planner inside S.O.K
      const plan = planHiddenSokExecution(prompt, explicitMode);
      const effectiveMode = plan.detectedMode;
      const korvilAction = detectKorvilEcosystemCommand(prompt) ?? undefined;
      const ai = getGeminiClient();

      // Image Generation (Pollinations Flux direct + smart prompt refinement)
      if (effectiveMode === 'image') {
        let visualPrompt = prompt;
        if (ai && enginePreference !== 'pollinations') {
          try {
            const refined = await ai.models.generateContent({
              model: 'gemini-3.1-flash-lite',
              contents: `Translate and refine into a vivid English image prompt (max 45 words, no quotes): "${prompt}"`,
            });
            if (refined.text?.trim()) visualPrompt = refined.text.trim();
          } catch {
            // Fall through to Pollinations translation
          }
        }
        if (visualPrompt === prompt) {
          try {
            visualPrompt = await queryPollinationsText(
              `Translate into a concise English image prompt (max 35 words, only the prompt): ${prompt}`,
              'image',
              []
            );
          } catch {
            visualPrompt = prompt;
          }
        }

        const imageUrl = buildPollinationsImageUrl(visualPrompt);
        res.json({
          text: `Imagem gerada pelo S.O.K para: **${prompt}**`,
          engine: 'S.O.K Fusão (Pollinations Flux)',
          mode: 'image',
          korvilAction,
          creation: {
            type: 'image',
            title: summarizeTitle(prompt, 'Imagem'),
            mediaUrl: imageUrl,
          },
        } satisfies SokChatResponse);
        return;
      }

      // Optional Real Web Browsing (explicit URL OR autonomous internet search/navigation)
      let browsePage: SokBrowsePage | undefined;
      let autoWebSources: SokSource[] = [];
      let webContextNote = '';
      if (plan.targetUrl) {
        try {
          browsePage = await fetchSafeWebPage(plan.targetUrl);
          autoWebSources.push({ title: browsePage.title || plan.targetUrl, uri: browsePage.url });
          webContextNote = `\n\n[Conteúdo real lido do site ${browsePage.url}]:\nTítulo: ${browsePage.title}\nDescrição: ${browsePage.description}\nResumo do texto: ${browsePage.excerpt.slice(0, 3500)}\nLinks encontrados: ${browsePage.links.slice(0, 6).map((l) => `${l.text} (${l.url})`).join(' | ')}`;
        } catch (browseErr) {
          webContextNote = `\n\n[Aviso do Navegador S.O.K ao tentar abrir ${plan.targetUrl}: ${browseErr instanceof Error ? browseErr.message : 'erro de acesso'}]`;
        }
      }

      if (!browsePage && (plan.needsWebSearch || effectiveMode === 'browse' || effectiveMode === 'search')) {
        try {
          const searched = await performAutonomousWebSearch(prompt);
          autoWebSources = searched.sources;
          if (searched.visitedPages.length > 0) {
            browsePage = searched.visitedPages[0];
          }
          if (searched.visitedPages.length > 0 || searched.snippets.length > 0) {
            webContextNote +=
              `\n\n[Navegação Autônoma na Internet pelo S.O.K]:\n` +
              (searched.visitedPages.length > 0
                ? searched.visitedPages
                    .map(
                      (p) =>
                        `URL Visitada: ${p.url}\nTítulo: ${p.title}\nResumo: ${p.excerpt.slice(0, 1600)}`
                    )
                    .join('\n---\n')
                : '') +
              (searched.snippets.length > 0
                ? `\nResultados encontrados:\n${searched.snippets.join('\n')}`
                : '') +
              `\nSe o usuário pediu para criar algo/código com base nisso, gere o código completo funcional em um bloco \`\`\`html ... \`\`\` para abrir na tela.`;
          }
        } catch {
          // Proceed cleanly with model search grounding
        }
      }

      const attachmentNote = attachment?.textContent
        ? `\n\n[Arquivo anexado (${attachment.name})]:\n${attachment.textContent.slice(0, 18000)}`
        : '';

      const enrichedPrompt = `${prompt || 'Analise este arquivo.'}${webContextNote}${attachmentNote}`;
      const serverMemoryLines = readServerMemory()
        .slice(0, 12)
        .map((m) => `[${m.kind}] ${m.content}`);
      const mergedMemoryContext = Array.from(new Set([...memoryContext, ...serverMemoryLines])).slice(0, 20);
      const activeModulesContext = formatActiveModulesForPrompt(readServerAgentModules());
      const creatorCallName =
        typeof body.creatorCallName === 'string' ? body.creatorCallName.trim() : undefined;
      const recognizedNames = Array.isArray(body.recognizedNames)
        ? body.recognizedNames.filter((x): x is string => typeof x === 'string' && x.trim().length > 0).slice(0, 40)
        : undefined;
      const paypalMeHandle =
        typeof body.paypalMeHandle === 'string' ? body.paypalMeHandle.trim() : undefined;

      const systemInstruction = buildSokSystemInstruction(
        effectiveMode,
        mergedMemoryContext,
        resumeContext,
        activeModulesContext,
        { creatorCallName, recognizedNames, paypalMeHandle }
      );

      const finalizeResponse = async (
        payload: Omit<SokChatResponse, 'repoCommit'>
      ): Promise<SokChatResponse> => {
        if (payload.creation?.title) {
          addServerMemory(
            'project',
            `Criação gerada (${payload.creation.type}): ${payload.creation.title}`
          );
        }
        if (
          payload.creation?.code &&
          detectRepoPublishIntent(prompt) &&
          verifyCreatorBearer(req.headers.authorization)
        ) {
          const slug =
            payload.creation.title
              .toLowerCase()
              .replace(/[^a-z0-9]+/g, '-')
              .replace(/^-|-$/g, '')
              .slice(0, 48) || `projeto-${Date.now()}`;
          const isHtml =
            payload.creation.type !== 'code' && payload.creation.type !== 'image';
          const ext = isHtml ? 'html' : payload.creation.language || 'txt';
          const filePath = `creations/${slug}.${ext}`;

          try {
            writeWorkspaceFileSafe(filePath, payload.creation.code);
            payload.creation.repoPath = filePath;
            if (getVaultSecret('SOK_REPO_TOKEN')) {
              const repoCommit = await commitFileToGitHub({
                filePath,
                content: payload.creation.code,
                commitMessage: `feat(sok): criar e publicar ${payload.creation.title} via K-AI`,
              });
              return { ...payload, repoCommit };
            }
            return {
              ...payload,
              repoCommit: {
                ok: true,
                repoSlug: 'korvil-app/sok',
                path: filePath,
                message: `Arquivo salvo em ${filePath}. Cadastre SOK_REPO_TOKEN no Cofre do Criador para commitar no GitHub automaticamente.`,
              },
            };
          } catch (commitErr) {
            return {
              ...payload,
              repoCommit: {
                ok: false,
                repoSlug: 'korvil-app/sok',
                path: filePath,
                message:
                  commitErr instanceof Error
                    ? commitErr.message
                    : 'Não foi possível commitar automaticamente.',
              },
            };
          }
        }
        return payload;
      };

      // Direct Groq / OpenAI / Meta / Pollinations explicit selections
      if (enginePreference === 'groq') {
        const groqReply = await queryGroqFree(enrichedPrompt, systemInstruction, history);
        if (groqReply) {
          res.json(
            await finalizeResponse({
              text: groqReply,
              engine: 'S.O.K · Groq Llama 3.3',
              mode: effectiveMode,
              browsePage,
              korvilAction,
              creation: extractArtifactFromResponse(groqReply, effectiveMode, prompt),
            })
          );
          return;
        }
      }

      if (enginePreference === 'chatgpt') {
        const openaiReply =
          (await queryOpenAiCompatible(enrichedPrompt, systemInstruction, history)) ||
          (await queryPollinationsText(enrichedPrompt, effectiveMode, history, {
            modelAlias: 'openai',
            memoryContext,
            resumeContext,
            preference: 'chatgpt',
          }));
        res.json(
          await finalizeResponse({
            text: openaiReply,
            engine: 'S.O.K · ChatGPT Fusion',
            mode: effectiveMode,
            browsePage,
            korvilAction,
            creation: extractArtifactFromResponse(openaiReply, effectiveMode, prompt),
          })
        );
        return;
      }

      if (enginePreference === 'kimi') {
        const kimiReply =
          (await queryKimiMoonshot(enrichedPrompt, systemInstruction, history).catch(() => null)) ||
          (await queryPollinationsText(enrichedPrompt, effectiveMode, history, {
            modelAlias: 'mistral',
            memoryContext,
            resumeContext,
            preference: 'kimi',
          }));
        res.json(
          await finalizeResponse({
            text: kimiReply,
            engine: 'S.O.K · Kimi Fusion',
            mode: effectiveMode,
            browsePage,
            korvilAction,
            creation: extractArtifactFromResponse(kimiReply, effectiveMode, prompt),
          })
        );
        return;
      }

      if (enginePreference === 'meta' || enginePreference === 'pollinations') {
        const alias = enginePreference === 'meta' ? 'llama' : undefined;
        const polyReply = await queryPollinationsText(enrichedPrompt, effectiveMode, history, {
          modelAlias: alias,
          memoryContext,
          resumeContext,
          preference: enginePreference,
        });
        res.json(
          await finalizeResponse({
            text: polyReply,
            engine: enginePreference === 'meta' ? 'S.O.K · Meta AI (Llama)' : 'S.O.K · Pollinations Base',
            mode: effectiveMode,
            browsePage,
            korvilAction,
            creation: extractArtifactFromResponse(polyReply, effectiveMode, prompt),
          })
        );
        return;
      }

      // Unified Hybrid Fusion: Gemini (with Search/Multimodal) + Groq + OpenAI + Pollinations Base
      if (ai) {
        const useSearch = plan.needsWebSearch;
        const modelName =
          effectiveMode === 'auto' && !useSearch && !attachment && prompt.length < 180
            ? 'gemini-3.1-flash-lite'
            : 'gemini-4-hydrogen';

        const parts: Array<{ text?: string; inlineData?: { mimeType: string; data: string } }> = [];
        if (attachment?.dataBase64 && attachment.mimeType) {
          parts.push({
            inlineData: {
              mimeType: attachment.mimeType,
              data: attachment.dataBase64,
            },
          });
        }
        parts.push({ text: enrichedPrompt });

        const contents = [
          ...history.map((m) => ({
            role: m.role === 'assistant' ? 'model' : 'user',
            parts: [{ text: m.text }],
          })),
          { role: 'user', parts },
        ];

        try {
          const response = await ai.models.generateContent({
            model: modelName,
            contents,
            config: {
              systemInstruction,
              ...(useSearch ? { tools: [{ googleSearch: {} }] } : {}),
            },
          });

          const text = response.text?.trim() || 'Não recebi conteúdo textual na resposta.';
          const rawChunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks ?? [];
          const sources: SokSource[] = [];
          for (const chunk of rawChunks) {
            const web = (chunk as { web?: { uri?: string; title?: string } }).web;
            if (web?.uri && /^https?:\/\//i.test(web.uri)) {
              sources.push({ title: web.title || web.uri, uri: web.uri });
            }
          }

          const mergedSources = [...autoWebSources];
          for (const s of sources) {
            if (!mergedSources.some((m) => m.uri === s.uri)) {
              mergedSources.push(s);
            }
          }

          const creation = extractArtifactFromResponse(text, effectiveMode, prompt);
          res.json(
            await finalizeResponse({
              text,
              engine: useSearch
                ? 'S.O.K Fusão (Gemini + Navegação Web)'
                : `S.O.K Fusão (Gemini + Pollinations)`,
              mode: effectiveMode,
              sources: mergedSources.slice(0, 12),
              browsePage,
              korvilAction,
              creation,
            })
          );
          return;
        } catch (geminiErr) {
          if (enginePreference === 'gemini') {
            throw geminiErr;
          }
          // Fall through in hybrid mode to Groq -> OpenAI -> Pollinations Base
        }
      } else if (enginePreference === 'gemini') {
        res.status(503).json({
          error: 'Chave Gemini não configurada. Use o motor Híbrido para combinar todos os modelos grátis automaticamente.',
        });
        return;
      }

      // Hybrid Extra Brains Fallback Chain: Groq -> Kimi -> OpenAI -> Pollinations Base (always on)
      const groqAttempt = await queryGroqFree(enrichedPrompt, systemInstruction, history).catch(() => null);
      if (groqAttempt) {
        res.json(
          await finalizeResponse({
            text: groqAttempt,
            engine: 'S.O.K Fusão (Groq Llama 3.3)',
            mode: effectiveMode,
            browsePage,
            korvilAction,
            creation: extractArtifactFromResponse(groqAttempt, effectiveMode, prompt),
          })
        );
        return;
      }

      const kimiAttempt = await queryKimiMoonshot(enrichedPrompt, systemInstruction, history).catch(() => null);
      if (kimiAttempt) {
        res.json(
          await finalizeResponse({
            text: kimiAttempt,
            engine: 'S.O.K Fusão (Kimi Moonshot)',
            mode: effectiveMode,
            browsePage,
            korvilAction,
            creation: extractArtifactFromResponse(kimiAttempt, effectiveMode, prompt),
          })
        );
        return;
      }

      const openaiAttempt = await queryOpenAiCompatible(enrichedPrompt, systemInstruction, history).catch(() => null);
      if (openaiAttempt) {
        res.json(
          await finalizeResponse({
            text: openaiAttempt,
            engine: 'S.O.K Fusão (OpenAI)',
            mode: effectiveMode,
            browsePage,
            korvilAction,
            creation: extractArtifactFromResponse(openaiAttempt, effectiveMode, prompt),
          })
        );
        return;
      }

      const baseReply = await queryPollinationsText(enrichedPrompt, effectiveMode, history, {
        memoryContext,
        resumeContext,
        preference: 'hybrid',
      });
      res.json(
        await finalizeResponse({
          text: baseReply,
          engine: 'S.O.K Fusão (Pollinations Base)',
          mode: effectiveMode,
          browsePage,
          korvilAction,
          creation: extractArtifactFromResponse(baseReply, effectiveMode, prompt),
        })
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Erro interno no S.O.K.';
      res.status(500).json({ error: message });
    }
  });

  // Text-to-Speech (Voz masculina padrão "Orus" tipo Jarvis em pt-BR)
  app.post('/api/sok/tts', async (req, res) => {
    try {
      const text = typeof req.body?.text === 'string' ? req.body.text.trim().slice(0, 2000) : '';
      const requestedGender = req.body?.gender === 'female' ? 'female' : 'male';
      const rawVoice = typeof req.body?.voice === 'string' ? req.body.voice.trim() : '';
      const FEMALE_TTS_VOICES = new Set(['kore', 'aoede', 'leda', 'zephyr']);
      const voiceName =
        rawVoice && (requestedGender !== 'male' || !FEMALE_TTS_VOICES.has(rawVoice.toLowerCase()))
          ? rawVoice
          : requestedGender === 'female'
            ? 'Kore'
            : 'Orus';
      if (!text) {
        res.status(400).json({ error: 'Texto vazio para síntese de voz.' });
        return;
      }
      const ai = getGeminiClient();
      if (!ai) {
        res.status(503).json({ error: 'TTS Gemini indisponível sem chave configurada.' });
        return;
      }
      const response = await ai.models.generateContent({
        model: 'gemini-3.8-flash-lite-tts',
        contents: [
          {
            role: 'user',
            parts: [
              {
                text,
                speechMetadata: {
                  style:
                    requestedGender === 'female'
                      ? 'Assistente brasileira clara, natural e expressiva'
                      : 'Assistente masculino brasileiro firme, claro, natural e direto',
                },
              },
            ],
          },
        ],
        config: {
          responseModalities: ['AUDIO'],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName },
            },
          },
        },
      });
      const inlineData = response.candidates?.[0]?.content?.parts?.[0]?.inlineData;
      if (!inlineData?.data) {
        res.status(502).json({ error: 'Áudio não retornado pelo modelo TTS.' });
        return;
      }
      res.json({
        audioBase64: inlineData.data,
        mimeType: inlineData.mimeType || 'audio/wav',
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Falha na síntese de voz.';
      res.status(500).json({ error: message });
    }
  });

  // Strict Verbatim Audio Transcription
  app.post('/api/sok/transcribe', async (req, res) => {
    try {
      const data = typeof req.body?.dataBase64 === 'string' ? req.body.dataBase64 : '';
      const mimeType = typeof req.body?.mimeType === 'string' ? req.body.mimeType : 'audio/webm';
      if (!data) {
        res.status(400).json({ error: 'Áudio não enviado.' });
        return;
      }
      const ai = getGeminiClient();
      if (!ai) {
        res.status(503).json({ error: 'Transcrição Gemini indisponível sem chave configurada.' });
        return;
      }
      const response = await ai.models.generateContent({
        model: 'gemini-3.5-transcribe',
        contents: {
          parts: [
            { inlineData: { mimeType, data } },
            {
              text: 'Transcreva palavra por palavra EXATAMENTE o que foi falado neste áudio em Português do Brasil, sem inventar, completar ou alterar nenhuma palavra. Retorne apenas o texto falado.',
            },
          ],
        },
      });
      res.json({ text: response.text?.trim() || '' });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Falha ao transcrever áudio.';
      res.status(500).json({ error: message });
    }
  });

  // Serve Vite or production dist
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const httpServer = http.createServer(app);

  // Real-time Gemini Live Voice WebSocket Bridge (/live)
  const wss = new WebSocketServer({ server: httpServer, path: '/live' });

  wss.on('connection', async (clientWs) => {
    const ai = getGeminiClient();
    if (!ai) {
      clientWs.send(JSON.stringify({ error: 'Chave Gemini indisponível para Live API.' }));
      clientWs.close();
      return;
    }

    let session: Awaited<ReturnType<typeof ai.live.connect>> | null = null;
    try {
      session = await ai.live.connect({
        model: 'gemini-3.8-live',
        config: {
          responseModalities: [Modality.AUDIO],
          speechConfig: {
            voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Orus' } },
          },
          inputAudioTranscription: {},
          outputAudioTranscription: {},
          systemInstruction:
            'Você é o Kai, assistente de voz masculino em tempo real do S.O.K (Sistema Operacional Korvil), estilo Jarvis. Fale sempre em Português do Brasil de forma natural, rápida, sem rodeios nem sermões e pare imediatamente de falar se o usuário interromper.',
        },
        callbacks: {
          onmessage: (message: LiveServerMessage) => {
            if (clientWs.readyState !== 1) return;
            const content = message.serverContent;
            if (content?.inputTranscription?.text) {
              clientWs.send(JSON.stringify({ inputTranscript: content.inputTranscription.text }));
            }
            if (content?.outputTranscription?.text) {
              clientWs.send(JSON.stringify({ outputTranscript: content.outputTranscription.text }));
            }
            for (const part of content?.modelTurn?.parts ?? []) {
              if (part.inlineData?.data) {
                clientWs.send(JSON.stringify({ audio: part.inlineData.data }));
              }
            }
            if (content?.interrupted) {
              clientWs.send(JSON.stringify({ interrupted: true }));
            }
          },
          onerror: (err) => {
            if (clientWs.readyState === 1) {
              clientWs.send(JSON.stringify({ error: String(err) }));
            }
          },
        },
      });
      if (clientWs.readyState === 1) {
        clientWs.send(JSON.stringify({ ready: true }));
      }
    } catch (err) {
      if (clientWs.readyState === 1) {
        clientWs.send(JSON.stringify({ error: err instanceof Error ? err.message : 'Erro ao conectar Live API.' }));
        clientWs.close();
      }
      return;
    }

    clientWs.on('message', (raw) => {
      try {
        const parsed = JSON.parse(raw.toString()) as { audio?: string; text?: string };
        if (parsed.audio && session) {
          session.sendRealtimeInput({
            audio: { data: parsed.audio, mimeType: 'audio/pcm;rate=16000' },
          });
        } else if (parsed.text && session) {
          session.sendRealtimeInput({ text: parsed.text });
        }
      } catch {
        // Ignore malformed frame
      }
    });

    clientWs.on('close', () => {
      try {
        session?.close();
      } catch {
        // Ignore close error
      }
    });
  });

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`S.O.K Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start S.O.K server:', err);
  process.exit(1);
});
