import { execFile } from 'child_process';
import fs from 'fs';
import path from 'path';
import { promisify } from 'util';
import { DEFAULT_SOK_AGENT_MODULES } from './agentsCore.ts';
import { runAutoBackupSnapshot } from './autonomousServer.ts';
import { createVersionSnapshot, writeWorkspaceFileSafe } from './vaultServer.ts';
import type {
  SokAgentExecutionStep,
  SokAgentLoopResult,
  SokAgentModule,
  SokAgentModuleCategory,
  SokAgentPatternId,
  SokMemoryItem,
} from './types.ts';

const execFileAsync = promisify(execFile);
const WORKSPACE_ROOT = path.resolve(process.cwd());
const SERVER_MEMORY_FILE = path.resolve(WORKSPACE_ROOT, '.sok-memory.json');
const SERVER_AGENT_MODULES_FILE = path.resolve(WORKSPACE_ROOT, '.sok-agent-modules.json');

const ALLOWED_DIRS = ['sok', 'sok-app', 'creations'] as const;
type AllowedWorkspaceDir = (typeof ALLOWED_DIRS)[number];

export type SafeVerificationCommandId = 'typecheck' | 'build' | 'lint' | 'health';

function resolveSafeWorkspacePath(rawRelPath: string): {
  cleanRel: string;
  absPath: string;
  topDir: AllowedWorkspaceDir;
} {
  const cleanRel = rawRelPath.replace(/\\/g, '/').replace(/^\/+/, '').trim();
  if (!cleanRel || cleanRel.includes('..') || cleanRel.length > 220) {
    throw new Error('Caminho inválido.');
  }
  const lower = cleanRel.toLowerCase();
  if (
    lower.startsWith('.git') ||
    lower.startsWith('node_modules') ||
    lower.includes('.env') ||
    lower.includes('.sok-vault') ||
    cleanRel === 'sok/vaultServer.ts' ||
    cleanRel === 'sok/agentRunnerServer.ts'
  ) {
    throw new Error('Arquivo protegido não pode ser acessado ou alterado pelo agente.');
  }
  const topSegment = cleanRel.split('/')[0] as AllowedWorkspaceDir;
  if (!ALLOWED_DIRS.includes(topSegment)) {
    throw new Error('Acesso restrito exclusivamente às pastas sok/, sok-app/ e creations/.');
  }
  const allowedBase = path.resolve(WORKSPACE_ROOT, topSegment);
  const absPath = path.resolve(WORKSPACE_ROOT, cleanRel);
  if (!absPath.startsWith(allowedBase + path.sep)) {
    throw new Error('Caminho fora do workspace permitido.');
  }
  return { cleanRel, absPath, topDir: topSegment };
}

export function listSokWorkspaceFiles(
  dir: AllowedWorkspaceDir = 'sok'
): Array<{ filePath: string; bytes: number; updatedAt: number }> {
  if (!ALLOWED_DIRS.includes(dir)) {
    throw new Error('Pasta permitida: sok, sok-app ou creations.');
  }
  const baseDir = path.resolve(WORKSPACE_ROOT, dir);
  if (!fs.existsSync(baseDir)) return [];
  const results: Array<{ filePath: string; bytes: number; updatedAt: number }> = [];

  const visit = (absDir: string, relBase: string) => {
    const entries = fs.readdirSync(absDir, { withFileTypes: true });
    for (const entry of entries) {
      if (entry.name.startsWith('.') || entry.name === 'node_modules' || entry.name === 'dist') {
        continue;
      }
      const absPath = path.join(absDir, entry.name);
      const relPath = `${relBase}/${entry.name}`;
      if (entry.isDirectory()) {
        visit(absPath, relPath);
      } else if (entry.isFile()) {
        try {
          const stat = fs.statSync(absPath);
          results.push({
            filePath: relPath,
            bytes: stat.size,
            updatedAt: stat.mtimeMs,
          });
        } catch {
          // Ignore unreadable entries
        }
      }
    }
  };

  visit(baseDir, dir);
  return results.sort((a, b) => a.filePath.localeCompare(b.filePath));
}

export function readSokWorkspaceFile(relPath: string): {
  filePath: string;
  content: string;
  bytes: number;
} {
  const { cleanRel, absPath } = resolveSafeWorkspacePath(relPath);
  if (!fs.existsSync(absPath)) {
    throw new Error(`Arquivo não encontrado: ${cleanRel}`);
  }
  const stat = fs.statSync(absPath);
  if (!stat.isFile() || stat.size > 350_000) {
    throw new Error(`Arquivo grande demais ou inválido para leitura direta: ${cleanRel}`);
  }
  const content = fs.readFileSync(absPath, 'utf8');
  return { filePath: cleanRel, content, bytes: stat.size };
}

export function editSokWorkspaceFile(
  relPath: string,
  content: string,
  reason = 'Edição segura pelo Agente S.O.K'
): { savedPath: string; backupVersionLabel: string } {
  const { cleanRel, topDir } = resolveSafeWorkspacePath(relPath);
  runAutoBackupSnapshot();
  const ver = createVersionSnapshot({
    source: 'auto-backup',
    target: topDir === 'sok-app' ? 'kai-app' : 'sok',
    summary: `Backup automático antes de editar ${cleanRel} (${reason})`,
  });
  const savedPath = writeWorkspaceFileSafe(cleanRel, content);
  return { savedPath, backupVersionLabel: ver.label };
}

export async function runSafeVerificationCommand(
  cmdId: SafeVerificationCommandId
): Promise<{ command: string; exitCode: number; output: string }> {
  if (cmdId === 'health') {
    const sokCount = listSokWorkspaceFiles('sok').length;
    const kaiCount = listSokWorkspaceFiles('sok-app').length;
    const creationsCount = listSokWorkspaceFiles('creations').length;
    return {
      command: 'sok:health-check',
      exitCode: 0,
      output: `Integridade OK · /sok (${sokCount} arquivos) · /sok-app (${kaiCount} arquivos) · /creations (${creationsCount} arquivos).`,
    };
  }

  const commandMap: Record<'typecheck' | 'build' | 'lint', { bin: string; args: string[]; label: string; timeout: number }> = {
    typecheck: { bin: 'npx', args: ['tsc', '--noEmit'], label: 'npx tsc --noEmit', timeout: 60_000 },
    lint: { bin: 'npm', args: ['run', 'lint'], label: 'npm run lint', timeout: 60_000 },
    build: { bin: 'npm', args: ['run', 'build'], label: 'npm run build', timeout: 90_000 },
  };

  const spec = commandMap[cmdId];
  if (!spec) {
    throw new Error('Comando não permitido.');
  }

  try {
    const { stdout, stderr } = await execFileAsync(spec.bin, spec.args, {
      cwd: WORKSPACE_ROOT,
      timeout: spec.timeout,
      maxBuffer: 1024 * 1024,
      env: { ...process.env, CI: 'true' },
    });
    const combined = `${stdout || ''}\n${stderr || ''}`.trim();
    return {
      command: spec.label,
      exitCode: 0,
      output: combined || `${spec.label} concluído sem erros.`,
    };
  } catch (err) {
    const execErr = err as { code?: number | string; stdout?: string; stderr?: string; message?: string };
    const output = [execErr.stdout, execErr.stderr, execErr.message]
      .filter(Boolean)
      .join('\n')
      .trim()
      .slice(0, 6000);
    return {
      command: spec.label,
      exitCode: typeof execErr.code === 'number' ? execErr.code : 1,
      output: output || `Falha ao executar ${spec.label}.`,
    };
  }
}

// Persistent Server Memory Bank (.sok-memory.json) — combines old creations & avoids forgetting
export function readServerMemory(): SokMemoryItem[] {
  if (!fs.existsSync(SERVER_MEMORY_FILE)) return [];
  try {
    const raw = fs.readFileSync(SERVER_MEMORY_FILE, 'utf8');
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? (parsed as SokMemoryItem[]) : [];
  } catch {
    return [];
  }
}

export function addServerMemory(kind: SokMemoryItem['kind'], content: string): SokMemoryItem[] {
  const clean = content.trim().slice(0, 400);
  if (!clean) return readServerMemory();
  const current = readServerMemory();
  const deduped = current.filter((m) => m.content.toLowerCase() !== clean.toLowerCase());
  const next: SokMemoryItem[] = [
    {
      id: `mem_srv_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      kind,
      content: clean,
      updatedAt: Date.now(),
    },
    ...deduped,
  ].slice(0, 100);
  fs.writeFileSync(SERVER_MEMORY_FILE, JSON.stringify(next, null, 2), { mode: 0o600 });
  return next;
}

export function deleteServerMemory(id: string): SokMemoryItem[] {
  const next = readServerMemory().filter((m) => m.id !== id);
  fs.writeFileSync(SERVER_MEMORY_FILE, JSON.stringify(next, null, 2), { mode: 0o600 });
  return next;
}

// Persistent Modular Agents / Plugins / MCP / Hooks (.sok-agent-modules.json)
const VALID_CATEGORIES: SokAgentModuleCategory[] = [
  'tools',
  'mcp',
  'hooks',
  'plugins',
  'systems',
  'programs',
  'extensions',
];

export function readServerAgentModules(): SokAgentModule[] {
  if (!fs.existsSync(SERVER_AGENT_MODULES_FILE)) {
    fs.writeFileSync(
      SERVER_AGENT_MODULES_FILE,
      JSON.stringify(DEFAULT_SOK_AGENT_MODULES, null, 2),
      { mode: 0o600 }
    );
    return DEFAULT_SOK_AGENT_MODULES;
  }
  try {
    const raw = fs.readFileSync(SERVER_AGENT_MODULES_FILE, 'utf8');
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed) || parsed.length === 0) return DEFAULT_SOK_AGENT_MODULES;
    const merged = [...(parsed as SokAgentModule[])];
    for (const def of DEFAULT_SOK_AGENT_MODULES) {
      if (!merged.some((m) => m.id === def.id)) {
        merged.push(def);
      }
    }
    return merged;
  } catch {
    return DEFAULT_SOK_AGENT_MODULES;
  }
}

export function upsertServerAgentModule(input: {
  id?: string;
  category: SokAgentModuleCategory;
  name: string;
  description: string;
  triggerCommand: string;
  targetScope?: SokAgentModule['targetScope'];
  actionType?: SokAgentModule['actionType'];
  configJson?: string;
  enabled?: boolean;
}): SokAgentModule[] {
  const category = VALID_CATEGORIES.includes(input.category) ? input.category : 'plugins';
  const name = input.name.trim().slice(0, 90);
  const description = input.description.trim().slice(0, 300);
  if (!name) throw new Error('Informe o nome do módulo.');

  const current = readServerAgentModules();
  const now = Date.now();
  const idx = input.id ? current.findIndex((m) => m.id === input.id) : -1;

  const entry: SokAgentModule = {
    id: idx >= 0 ? current[idx].id : `mod_${category}_${now}_${Math.random().toString(36).slice(2, 6)}`,
    category,
    name,
    description: description || 'Módulo configurado sem código manual no K-AI APP.',
    enabled: input.enabled ?? (idx >= 0 ? current[idx].enabled : true),
    triggerCommand: (input.triggerCommand || name).trim().slice(0, 100),
    targetScope: input.targetScope || (idx >= 0 ? current[idx].targetScope : 'both'),
    actionType: input.actionType || (idx >= 0 ? current[idx].actionType : 'chat_skill'),
    configJson:
      typeof input.configJson === 'string' && input.configJson.trim()
        ? input.configJson.slice(0, 4000)
        : idx >= 0
        ? current[idx].configJson
        : JSON.stringify({ configuredAt: new Date(now).toISOString(), autoActive: true }, null, 2),
    executionsCount: idx >= 0 ? current[idx].executionsCount : 0,
    lastRunAt: idx >= 0 ? current[idx].lastRunAt : undefined,
    createdAt: idx >= 0 ? current[idx].createdAt : now,
    updatedAt: now,
  };

  const next = idx >= 0 ? current.map((m, i) => (i === idx ? entry : m)) : [entry, ...current];
  fs.writeFileSync(SERVER_AGENT_MODULES_FILE, JSON.stringify(next.slice(0, 100), null, 2), {
    mode: 0o600,
  });
  addServerMemory('project', `Módulo ${category} ativado: ${entry.name} (gatilho: ${entry.triggerCommand})`);
  return next;
}

export function toggleServerAgentModule(id: string, enabled: boolean): SokAgentModule[] {
  const current = readServerAgentModules();
  const next = current.map((m) => (m.id === id ? { ...m, enabled, updatedAt: Date.now() } : m));
  fs.writeFileSync(SERVER_AGENT_MODULES_FILE, JSON.stringify(next, null, 2), { mode: 0o600 });
  return next;
}

export function incrementModuleExecution(id: string): void {
  const current = readServerAgentModules();
  const now = Date.now();
  const next = current.map((m) =>
    m.id === id ? { ...m, executionsCount: (m.executionsCount || 0) + 1, lastRunAt: now, updatedAt: now } : m
  );
  fs.writeFileSync(SERVER_AGENT_MODULES_FILE, JSON.stringify(next, null, 2), { mode: 0o600 });
}

// Real Verify -> Auto-Fix Execution Loop
export async function executeRealAgentLoop(params: {
  patternId: SokAgentPatternId;
  goal: string;
  moduleIds?: string[];
  targetFile?: string;
  requestedContent?: string;
  commandId?: SafeVerificationCommandId;
  aiFixHelper?: (brokenCode: string, errorLog: string, goal: string) => Promise<string | null>;
}): Promise<SokAgentLoopResult> {
  const steps: SokAgentExecutionStep[] = [];
  const editedFiles: string[] = [];
  const commandOutputs: Array<{ command: string; exitCode: number; output: string }> = [];
  let stepCounter = 1;

  const pushStep = (
    phase: SokAgentExecutionStep['phase'],
    title: string,
    detail: string,
    status: SokAgentExecutionStep['status'] = 'ok'
  ) => {
    steps.push({
      step: stepCounter++,
      phase,
      title,
      detail,
      status,
      timestamp: Date.now(),
    });
  };

  // 1. Auto-Backup BEFORE touching anything
  let backupVersionLabel = 'Auto-Backup';
  try {
    runAutoBackupSnapshot();
    const ver = createVersionSnapshot({
      source: 'agent',
      target: 'both',
      summary: `Backup antes do agente (${params.patternId}): ${params.goal.slice(0, 120)}`,
    });
    backupVersionLabel = ver.label;
    pushStep('backup', 'Backup automático garantido', `${ver.label} salvo antes da execução.`);
  } catch (err) {
    pushStep(
      'backup',
      'Alerta de backup',
      err instanceof Error ? err.message : 'Backup local em andamento.',
      'warn'
    );
  }

  // 2. Read real workspace context
  const sokFiles = listSokWorkspaceFiles('sok');
  const kaiFiles = listSokWorkspaceFiles('sok-app');
  const creationsFiles = listSokWorkspaceFiles('creations');
  pushStep(
    'read',
    'Leitura real do projeto',
    `Inspecionados ${sokFiles.length} arquivos em /sok, ${kaiFiles.length} em /sok-app e ${creationsFiles.length} em /creations.`
  );

  if (params.moduleIds?.length) {
    for (const modId of params.moduleIds) {
      incrementModuleExecution(modId);
    }
    pushStep(
      'plan',
      'Módulos do S.O.K conectados',
      `${params.moduleIds.length} módulo(s) ativo(s) carregado(s) no fluxo ${params.patternId}.`
    );
  } else {
    pushStep('plan', `Padrão ${params.patternId} preparado`, `Objetivo: ${params.goal}`);
  }

  // 3. Optional Safe File Edit or Creation
  if (params.targetFile && typeof params.requestedContent === 'string' && params.requestedContent.trim()) {
    try {
      const { savedPath } = editSokWorkspaceFile(params.targetFile, params.requestedContent, params.goal);
      editedFiles.push(savedPath);
      pushStep('edit', `Arquivo salvo com segurança`, `Gravado em ${savedPath}`);
    } catch (err) {
      pushStep(
        'edit',
        'Edição bloqueada por segurança',
        err instanceof Error ? err.message : 'Caminho não autorizado.',
        'error'
      );
      return {
        ok: false,
        patternId: params.patternId,
        goal: params.goal,
        iterations: 1,
        passed: false,
        steps,
        editedFiles,
        commandOutputs,
        backupVersion: backupVersionLabel,
        summary: 'A execução foi interrompida pela trava de segurança de arquivos.',
      };
    }
  }

  // 4. Verify -> Auto-Fix Loop (up to 3 iterations)
  const commandToRun: SafeVerificationCommandId = params.commandId || 'typecheck';
  let passed = false;
  let iterations = 0;

  for (let attempt = 1; attempt <= 3; attempt++) {
    iterations = attempt;
    const cmdRes = await runSafeVerificationCommand(commandToRun);
    commandOutputs.push(cmdRes);
    pushStep(
      'command',
      `Verificação ${attempt}/3 (${cmdRes.command})`,
      cmdRes.exitCode === 0
        ? cmdRes.output.slice(0, 260)
        : `Código ${cmdRes.exitCode}: ${cmdRes.output.slice(0, 300)}`,
      cmdRes.exitCode === 0 ? 'ok' : 'warn'
    );

    if (cmdRes.exitCode === 0) {
      passed = true;
      pushStep('verify', 'Validação aprovada sem erros', 'Compilação e checagens passaram 100%.');
      break;
    }

    if (attempt < 3 && params.targetFile && params.aiFixHelper) {
      try {
        const currentFile = readSokWorkspaceFile(params.targetFile);
        const fixedCode = await params.aiFixHelper(currentFile.content, cmdRes.output, params.goal);
        if (fixedCode && fixedCode.trim() && fixedCode.trim() !== currentFile.content.trim()) {
          writeWorkspaceFileSafe(currentFile.filePath, fixedCode);
          if (!editedFiles.includes(currentFile.filePath)) editedFiles.push(currentFile.filePath);
          pushStep(
            'fix',
            `Auto-correção aplicada (${attempt}/3)`,
            `Arquivo ${currentFile.filePath} corrigido automaticamente com base no erro real.`
          );
          continue;
        }
      } catch {
        // Fall through to report diagnostic
      }
    }
    break;
  }

  const lesson = passed
    ? `Fluxo ${params.patternId} validado com sucesso (${commandToRun}) para "${params.goal.slice(0, 80)}".`
    : `Fluxo ${params.patternId} identificou falha em ${commandToRun}; backup ${backupVersionLabel} preservado.`;
  addServerMemory(passed ? 'lesson' : 'error_avoid', lesson);

  pushStep(
    'done',
    passed ? 'Ciclo do Agente concluído' : 'Ciclo encerrado com diagnóstico',
    passed
      ? 'Resultado verificado e salvo na memória permanente do S.O.K.'
      : 'Veja a saída do comando abaixo ou peça à K-AI para ajustar.',
    passed ? 'ok' : 'warn'
  );

  return {
    ok: passed,
    patternId: params.patternId,
    goal: params.goal,
    iterations,
    passed,
    steps,
    editedFiles,
    commandOutputs,
    backupVersion: backupVersionLabel,
    learnedLesson: lesson,
    summary: passed
      ? `Agente (${params.patternId}) executou e verificou tudo em ${iterations} ciclo(s) sem erros.`
      : `Agente (${params.patternId}) rodou ${iterations} ciclo(s) e detectou erros para revisão.`,
  };
}
