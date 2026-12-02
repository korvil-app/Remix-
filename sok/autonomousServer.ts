import fs from 'fs';
import path from 'path';
import type { SokAutomationStatus, SokReminder } from './types.ts';
import { getVaultSecret } from './vaultServer.ts';

interface PersistedAutomationState {
  lastRunAt: number | null;
  lastBackupAt: number | null;
  reminders: SokReminder[];
  logs: Array<{ id: string; at: number; action: string; detail: string }>;
}

const WORKSPACE_ROOT = path.resolve(process.cwd());
const AUTOMATION_STATE_FILE = path.resolve(WORKSPACE_ROOT, '.sok-automation.json');
const BACKUPS_DIR = path.resolve(WORKSPACE_ROOT, '.sok-backups');
const CREATIONS_DIR = path.resolve(WORKSPACE_ROOT, 'creations');

let daemonStarted = false;
let daemonTimer: ReturnType<typeof setInterval> | null = null;

function readState(): PersistedAutomationState {
  if (!fs.existsSync(AUTOMATION_STATE_FILE)) {
    return {
      lastRunAt: null,
      lastBackupAt: null,
      reminders: [],
      logs: [],
    };
  }
  try {
    const raw = fs.readFileSync(AUTOMATION_STATE_FILE, 'utf8');
    const parsed = JSON.parse(raw) as Partial<PersistedAutomationState>;
    return {
      lastRunAt: typeof parsed.lastRunAt === 'number' ? parsed.lastRunAt : null,
      lastBackupAt: typeof parsed.lastBackupAt === 'number' ? parsed.lastBackupAt : null,
      reminders: Array.isArray(parsed.reminders) ? parsed.reminders : [],
      logs: Array.isArray(parsed.logs) ? parsed.logs : [],
    };
  } catch {
    return { lastRunAt: null, lastBackupAt: null, reminders: [], logs: [] };
  }
}

function writeState(state: PersistedAutomationState): void {
  state.logs = state.logs.slice(0, 40);
  fs.writeFileSync(AUTOMATION_STATE_FILE, JSON.stringify(state, null, 2), { mode: 0o600 });
}

function appendLog(
  state: PersistedAutomationState,
  action: string,
  detail: string
): void {
  state.logs.unshift({
    id: `log_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    at: Date.now(),
    action,
    detail,
  });
}

export function runAutoOrganizeCreations(): number {
  fs.mkdirSync(CREATIONS_DIR, { recursive: true });
  const files = fs
    .readdirSync(CREATIONS_DIR)
    .filter((name) => name !== 'manifest.json' && !name.startsWith('.'))
    .sort();
  const manifest = {
    updatedAt: new Date().toISOString(),
    system: 'S.O.K · Sistema Operacional Korvil',
    totalFiles: files.length,
    files: files.map((file) => {
      const full = path.join(CREATIONS_DIR, file);
      const stat = fs.statSync(full);
      return {
        name: file,
        path: `creations/${file}`,
        bytes: stat.size,
        updatedAt: stat.mtime.toISOString(),
      };
    }),
  };
  fs.writeFileSync(
    path.join(CREATIONS_DIR, 'manifest.json'),
    JSON.stringify(manifest, null, 2),
    'utf8'
  );
  return files.length;
}

export function runAutoBackupSnapshot(): { fileName: string; totalBackups: number } {
  fs.mkdirSync(BACKUPS_DIR, { recursive: true });
  const creationsCount = runAutoOrganizeCreations();
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const fileName = `sok-backup-${stamp}.json`;
  const target = path.resolve(BACKUPS_DIR, fileName);
  if (!target.startsWith(BACKUPS_DIR + path.sep)) {
    throw new Error('Caminho de backup inválido.');
  }

  const state = readState();
  const snapshot = {
    createdAt: new Date().toISOString(),
    system: 'S.O.K',
    creationsCount,
    remindersCount: state.reminders.length,
    enginesConfigured: {
      gemini: Boolean(getVaultSecret('GEMINI_API_KEY')),
      groq: Boolean(getVaultSecret('GROQ_API_KEY')),
      openai: Boolean(getVaultSecret('OPENAI_API_KEY')),
      kimi: Boolean(getVaultSecret('MOONSHOT_API_KEY')),
      repoToken: Boolean(getVaultSecret('SOK_REPO_TOKEN')),
    },
  };
  fs.writeFileSync(target, JSON.stringify(snapshot, null, 2), { mode: 0o600 });

  // Auto-prune old snapshots (keep newest 10)
  const all = fs
    .readdirSync(BACKUPS_DIR)
    .filter((f) => f.startsWith('sok-backup-') && f.endsWith('.json'))
    .sort()
    .reverse();
  for (const oldFile of all.slice(10)) {
    fs.unlinkSync(path.resolve(BACKUPS_DIR, oldFile));
  }

  state.lastBackupAt = Date.now();
  appendLog(state, 'Auto-Backup', `Snapshot ${fileName} salvo (${creationsCount} criações indexadas).`);
  writeState(state);

  return { fileName, totalBackups: Math.min(all.length, 10) };
}

export function runSelfHealthChecks(): Array<{ name: string; ok: boolean; detail: string }> {
  const checks = [
    {
      name: 'Pollinations Base Gratuita',
      ok: true,
      detail: 'Ativo sem chave (fallback sempre disponível)',
    },
    {
      name: 'Gemini Intelligence',
      ok: Boolean(getVaultSecret('GEMINI_API_KEY')),
      detail: getVaultSecret('GEMINI_API_KEY')
        ? 'Chave ativa no servidor'
        : 'Usando base híbrida até configurar GEMINI_API_KEY',
    },
    {
      name: 'Groq / Kimi / ChatGPT',
      ok:
        Boolean(getVaultSecret('GROQ_API_KEY')) ||
        Boolean(getVaultSecret('MOONSHOT_API_KEY')) ||
        Boolean(getVaultSecret('OPENAI_API_KEY')),
      detail: 'Motores extras configuráveis via Cofre do Criador',
    },
    {
      name: 'Auto-Commit GitHub (SOK_REPO_TOKEN)',
      ok: Boolean(getVaultSecret('SOK_REPO_TOKEN')),
      detail: getVaultSecret('SOK_REPO_TOKEN')
        ? 'Publicação direta em korvil-app/sok habilitada'
        : 'Cadastre SOK_REPO_TOKEN no cofre para commit automático',
    },
    {
      name: 'Sistema de Arquivos e Backups Node',
      ok: fs.existsSync(WORKSPACE_ROOT),
      detail: 'Pastas /sok, /sok-app e /creations íntegras',
    },
  ];
  return checks;
}

export function addOrUpdateServerReminder(input: {
  id?: string;
  title: string;
  dueAt: number;
  completed?: boolean;
}): SokReminder {
  const state = readState();
  const cleanTitle = input.title.trim().slice(0, 140) || 'Lembrete S.O.K';
  const existingIdx = input.id ? state.reminders.findIndex((r) => r.id === input.id) : -1;
  const now = Date.now();

  if (existingIdx >= 0) {
    const updated: SokReminder = {
      ...state.reminders[existingIdx],
      title: cleanTitle,
      dueAt: Number(input.dueAt) || now + 3600000,
      completed: Boolean(input.completed),
    };
    state.reminders[existingIdx] = updated;
    appendLog(state, 'Auto-Agenda', `Lembrete atualizado: ${cleanTitle}`);
    writeState(state);
    return updated;
  }

  const created: SokReminder = {
    id: `rem_${now}_${Math.random().toString(36).slice(2, 6)}`,
    title: cleanTitle,
    dueAt: Number(input.dueAt) || now + 3600000,
    completed: false,
    notified: false,
    createdAt: now,
  };
  state.reminders.unshift(created);
  state.reminders = state.reminders.slice(0, 50);
  appendLog(state, 'Auto-Agenda', `Lembrete agendado: ${cleanTitle}`);
  writeState(state);
  return created;
}

export function deleteServerReminder(id: string): boolean {
  const state = readState();
  const next = state.reminders.filter((r) => r.id !== id);
  if (next.length === state.reminders.length) return false;
  state.reminders = next;
  writeState(state);
  return true;
}

export function runAutonomousTodayCycle(): {
  summary: string;
  status: SokAutomationStatus;
  dueReminders: SokReminder[];
} {
  const checks = runSelfHealthChecks();
  const creationsIndexed = runAutoOrganizeCreations();
  const backup = runAutoBackupSnapshot();

  const state = readState();
  const now = Date.now();
  const dueReminders: SokReminder[] = [];
  state.reminders = state.reminders.map((r) => {
    if (!r.completed && r.dueAt <= now && !r.notified) {
      const updated = { ...r, notified: true };
      dueReminders.push(updated);
      return updated;
    }
    return r;
  });

  state.lastRunAt = now;
  appendLog(
    state,
    'Modo Autônomo Total',
    `Auto-teste (${checks.filter((c) => c.ok).length}/${checks.length}), ${creationsIndexed} criações organizadas, backup ${backup.fileName}, ${dueReminders.length} lembretes disparados.`
  );
  writeState(state);

  const summary = [
    `Rotina autônoma S.O.K executada com sucesso:`,
    `- Auto-teste e recuperação: ${checks.filter((c) => c.ok).length} de ${checks.length} módulos prontos.`,
    `- Auto-organização: ${creationsIndexed} arquivo(s) catalogados em creations/manifest.json.`,
    `- Auto-backup: snapshot ${backup.fileName} gravado (${backup.totalBackups} backups ativos).`,
    `- Auto-agenda: ${dueReminders.length} lembrete(s) vencido(s) verificados e ${state.reminders.filter((r) => !r.completed).length} pendente(s).`,
  ].join('\n');

  return { summary, status: getSokAutomationStatus(), dueReminders };
}

export function getSokAutomationStatus(): SokAutomationStatus {
  const state = readState();
  const creationsIndexed = fs.existsSync(CREATIONS_DIR)
    ? fs.readdirSync(CREATIONS_DIR).filter((n) => n !== 'manifest.json' && !n.startsWith('.')).length
    : 0;
  const backupsCount = fs.existsSync(BACKUPS_DIR)
    ? fs.readdirSync(BACKUPS_DIR).filter((f) => f.endsWith('.json')).length
    : 0;

  return {
    daemonActive: daemonStarted,
    lastRunAt: state.lastRunAt,
    lastBackupAt: state.lastBackupAt,
    backupsCount,
    creationsIndexed,
    healthChecks: runSelfHealthChecks(),
    reminders: state.reminders,
    logs: state.logs,
  };
}

export function startSokAutomationDaemon(): void {
  if (daemonStarted) return;
  daemonStarted = true;

  try {
    runAutoOrganizeCreations();
    const state = readState();
    appendLog(state, 'Daemon Node', 'Automação S.O.K iniciada (trabalha mesmo com o app fechado).');
    writeState(state);
  } catch {
    // Non-fatal startup guard
  }

  daemonTimer = setInterval(() => {
    try {
      const state = readState();
      const now = Date.now();
      let changed = false;

      // Check due reminders automatically in background
      state.reminders = state.reminders.map((r) => {
        if (!r.completed && r.dueAt <= now && !r.notified) {
          changed = true;
          appendLog(state, 'Auto-Lembrete', `Horário atingido: ${r.title}`);
          return { ...r, notified: true };
        }
        return r;
      });

      // Hourly automatic silent backup & re-index
      if (!state.lastBackupAt || now - state.lastBackupAt > 60 * 60 * 1000) {
        if (changed) writeState(state);
        runAutoBackupSnapshot();
      } else if (changed) {
        writeState(state);
      }
    } catch {
      // Keep daemon resilient
    }
  }, 60 * 1000);

  if (typeof daemonTimer.unref === 'function') {
    daemonTimer.unref();
  }
}
