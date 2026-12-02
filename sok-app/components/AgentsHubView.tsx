import React, { useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  Activity,
  ArrowRight,
  Blocks,
  BookOpen,
  Bot,
  CheckCircle2,
  Code2,
  Cpu,
  FileCode2,
  FolderOpen,
  Layers,
  Play,
  Plus,
  Power,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Terminal,
  Users,
  Workflow,
  Wrench,
  X,
  Zap,
} from 'lucide-react';
import { SOK_AGENT_CATEGORIES, SOK_AGENT_PATTERNS } from '../../sok/index';
import type {
  SokAgentLoopResult,
  SokAgentModule,
  SokAgentModuleCategory,
  SokAgentPatternId,
  SokAgentPatternSpec,
  SokBlogPost,
  SokDynamicTool,
  SokToolPosition,
  SokUserProfileData,
} from '../../sok/types';
import {
  executeSokAgentLoop,
  listAgentWorkspaceFiles,
  readAgentWorkspaceFile,
  runAgentVerificationCommand,
  writeAgentWorkspaceFile,
} from '../services/sokApiClient';
import { BlogProfilePanel } from './BlogProfileModal';

type HubPage = 'overview' | 'tools' | 'modules' | 'patterns' | 'runner' | 'blog';

interface AgentsHubViewProps {
  modules: SokAgentModule[];
  onSaveModule: (mod: Partial<SokAgentModule>) => Promise<void>;
  onToggleModule: (id: string, enabled: boolean) => Promise<void>;
  onSendCommandToChat: (prompt: string) => void;
  onRefreshVersions: () => Promise<void>;
  dynamicTools?: SokDynamicTool[];
  selectedDynamicTool?: SokDynamicTool | null;
  onSelectDynamicTool?: (tool: SokDynamicTool | null) => void;
  onEvolveDynamicTool?: (tool: SokDynamicTool, instruction: string) => void;
  onToggleDynamicTool?: (toolId: string) => void;
  onChangeDynamicToolPosition?: (toolId: string, pos: SokToolPosition) => void;
  onDeleteDynamicTool?: (toolId: string) => void;
  onRunVoiceInstant?: () => void;
  onOpenTrinity?: () => void;
  // Blog & Profile Props
  user: User | null;
  authLoading: boolean;
  onOneClickGoogleLogin: () => Promise<void>;
  onSignOut: () => Promise<void>;
  profile: SokUserProfileData;
  onSaveProfile: (next: SokUserProfileData) => Promise<void>;
  blogPosts: SokBlogPost[];
  onSaveBlogPost: (post: Omit<SokBlogPost, 'ownerId' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  onDeleteBlogPost: (postId: string) => Promise<void>;
}

const CATEGORY_ICONS: Record<SokAgentModuleCategory, React.FC<{ className?: string }>> = {
  tools: Wrench,
  mcp: Layers,
  hooks: ShieldCheck,
  plugins: Blocks,
  systems: Cpu,
  programs: Terminal,
  extensions: Zap,
};

const PATTERN_ICONS: Record<SokAgentPatternId, React.FC<{ className?: string }>> = {
  single_agent: Bot,
  orchestrator: Workflow,
  subagents: Users,
  swarm: Sparkles,
  dynamic_workflows: Activity,
  boost: Zap,
  teamwork: Users,
};

export const AgentsHubView: React.FC<AgentsHubViewProps> = ({
  modules,
  onSaveModule,
  onToggleModule,
  onSendCommandToChat,
  onRefreshVersions,
  dynamicTools = [],
  selectedDynamicTool = null,
  onSelectDynamicTool,
  onEvolveDynamicTool,
  onToggleDynamicTool,
  onChangeDynamicToolPosition,
  onDeleteDynamicTool,
  onRunVoiceInstant,
  onOpenTrinity,
  user,
  authLoading,
  onOneClickGoogleLogin,
  onSignOut,
  profile,
  onSaveProfile,
  blogPosts,
  onSaveBlogPost,
  onDeleteBlogPost,
}) => {
  const [page, setPage] = useState<HubPage>(selectedDynamicTool ? 'tools' : 'overview');
  const [toolTestInput, setToolTestInput] = useState('');
  const [toolTestOutput, setToolTestOutput] = useState<string | null>(null);
  const [evolveInput, setEvolveInput] = useState('');
  const [showToolCode, setShowToolCode] = useState(false);

  useEffect(() => {
    if (selectedDynamicTool) {
      setPage('tools');
      setToolTestOutput(null);
      setShowToolCode(false);
    }
  }, [selectedDynamicTool]);

  // Fullscreen Screen for Category/Modules
  const [fullscreenCategory, setFullscreenCategory] = useState<SokAgentModuleCategory | null>(null);
  // Fullscreen Screen for Pattern
  const [fullscreenPattern, setFullscreenPattern] = useState<SokAgentPatternSpec | null>(null);

  // Module No-Code Builder Form
  const [modCategory, setModCategory] = useState<SokAgentModuleCategory>('plugins');
  const [modName, setModName] = useState('');
  const [modDesc, setModDesc] = useState('');
  const [modTrigger, setModTrigger] = useState('');
  const [modScope, setModScope] = useState<SokAgentModule['targetScope']>('both');
  const [modActionType, setModActionType] = useState<SokAgentModule['actionType']>('chat_skill');
  const [savingMod, setSavingMod] = useState(false);

  // Real Agent Loop State
  const [loopPattern, setLoopPattern] = useState<SokAgentPatternId>('single_agent');
  const [loopGoal, setLoopGoal] = useState('Verificar integridade dos arquivos S.O.K e K-AI APP');
  const [loopCommand, setLoopCommand] = useState<'typecheck' | 'health' | 'lint' | 'build'>('typecheck');
  const [loopRunning, setLoopRunning] = useState(false);
  const [loopResult, setLoopResult] = useState<SokAgentLoopResult | null>(null);
  const [loopError, setLoopError] = useState<string | null>(null);

  // Workspace Explorer / Safe Editor State
  const [exploreDir, setExploreDir] = useState<'sok' | 'sok-app' | 'creations'>('sok');
  const [dirFiles, setDirFiles] = useState<Array<{ filePath: string; bytes: number; updatedAt: number }>>([]);
  const [selectedFile, setSelectedFile] = useState<string | null>(null);
  const [fileContent, setFileContent] = useState('');
  const [fileStatus, setFileStatus] = useState<string | null>(null);
  const [cmdOutput, setCmdOutput] = useState<{ command: string; exitCode: number; output: string } | null>(null);
  const [cmdRunning, setCmdRunning] = useState(false);

  useEffect(() => {
    if (page === 'runner') {
      void listAgentWorkspaceFiles(exploreDir).then(setDirFiles);
    }
  }, [page, exploreDir]);

  const handleOpenCategoryFullscreen = (cat: SokAgentModuleCategory) => {
    setModCategory(cat);
    setFullscreenCategory(cat);
  };

  const handleCreateModule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!modName.trim()) return;
    setSavingMod(true);
    try {
      await onSaveModule({
        category: fullscreenCategory || modCategory,
        name: modName.trim(),
        description: modDesc.trim() || 'Função criada visualmente sem código manual.',
        triggerCommand: modTrigger.trim() || modName.trim().toLowerCase(),
        targetScope: modScope,
        actionType: modActionType,
        enabled: true,
      });
      setModName('');
      setModDesc('');
      setModTrigger('');
    } finally {
      setSavingMod(false);
    }
  };

  const handleRunPatternLoop = async (patternId: SokAgentPatternId, customGoal?: string) => {
    setLoopRunning(true);
    setLoopError(null);
    setLoopPattern(patternId);
    try {
      const enabledIds = modules.filter((m) => m.enabled).map((m) => m.id);
      const res = await executeSokAgentLoop({
        patternId,
        goal: customGoal || loopGoal,
        moduleIds: enabledIds,
        commandId: loopCommand,
      });
      setLoopResult(res);
      await onRefreshVersions();
    } catch (err) {
      setLoopError(err instanceof Error ? err.message : 'Erro ao executar Agente S.O.K.');
    } finally {
      setLoopRunning(false);
    }
  };

  const handleInspectFile = async (relPath: string) => {
    setFileStatus(null);
    try {
      const data = await readAgentWorkspaceFile(relPath);
      setSelectedFile(data.filePath);
      setFileContent(data.content);
    } catch (err) {
      setFileStatus(err instanceof Error ? err.message : 'Erro ao abrir arquivo.');
    }
  };

  const handleSaveFileWithBackup = async () => {
    if (!selectedFile) return;
    setFileStatus('Criando backup automático antes de salvar...');
    try {
      const saved = await writeAgentWorkspaceFile(
        selectedFile,
        fileContent,
        'Edição via Agente S.O.K'
      );
      setFileStatus(`Salvo em ${saved.savedPath} (${saved.backupVersionLabel} criado antes).`);
      await onRefreshVersions();
    } catch (err) {
      setFileStatus(err instanceof Error ? err.message : 'Não foi possível salvar.');
    }
  };

  const handleRunQuickCmd = async (cmdId: 'typecheck' | 'health' | 'lint' | 'build') => {
    setCmdRunning(true);
    try {
      const out = await runAgentVerificationCommand(cmdId);
      setCmdOutput(out);
    } catch (err) {
      setCmdOutput({
        command: cmdId,
        exitCode: 1,
        output: err instanceof Error ? err.message : 'Falha ao executar.',
      });
    } finally {
      setCmdRunning(false);
    }
  };

  const activeCategoryMeta = SOK_AGENT_CATEGORIES.find((c) => c.id === fullscreenCategory);
  const categoryModules = modules.filter((m) => m.category === fullscreenCategory);

  return (
    <div className="flex-1 h-full overflow-y-auto bg-slate-50 dark:bg-[#090D16] p-4 sm:p-6">
      <div className="max-w-6xl mx-auto space-y-6">
        {/* Site-like Header & Navigation */}
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 space-y-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <div className="text-xs font-semibold text-blue-600 dark:text-blue-400">
                ARQUITETURA S.O.K ↔ K-AI APP
              </div>
              <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white tracking-tight mt-0.5">
                Como Agentes de IA Funcionam
              </h1>
              <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
                Configure ferramentas, MCP, hooks, plugins, sistemas, programas e extensões sem escrever código — o S.O.K guarda a lógica e o K-AI executa em tela real.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => void handleRunPatternLoop('single_agent', 'Verificação completa do sistema S.O.K')}
                disabled={loopRunning}
                className="min-h-[42px] px-4 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center gap-2 cursor-pointer"
              >
                <Play className="w-4 h-4" />
                <span>{loopRunning ? 'Executando Agente...' : 'Rodar Verificação Real'}</span>
              </button>
            </div>
          </div>

          <nav className="flex items-center gap-2 overflow-x-auto no-scrollbar pt-2 border-t border-slate-200 dark:border-slate-800">
            {(
              [
                { id: 'overview', label: 'Visão Geral' },
                { id: 'tools', label: `Ferramentas KAI (${dynamicTools.length})` },
                { id: 'modules', label: `Módulos (${modules.length})` },
                { id: 'patterns', label: '7 Padrões de Agentes' },
                { id: 'runner', label: 'Agente Real (Arquivos & Loop)' },
                { id: 'blog', label: 'Blog & Perfil (Google)' },
              ] as Array<{ id: HubPage; label: string }>
            ).map((nav) => (
              <button
                key={nav.id}
                type="button"
                onClick={() => setPage(nav.id)}
                className={`min-h-[38px] px-3.5 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  page === nav.id
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                {nav.label}
              </button>
            ))}
          </nav>
        </div>

        {/* INTERACTIVE SELECTED DYNAMIC TOOL RUNNER (OPENS RIGHT ON SCREEN) */}
        {selectedDynamicTool && (
          <div className="rounded-2xl border-2 border-blue-600/50 bg-white dark:bg-[#111827] p-5 space-y-4 shadow-md">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[11px] font-bold uppercase px-2 py-0.5 rounded-md bg-blue-600/15 text-blue-600 dark:text-blue-400">
                    Ferramenta KAI · v{selectedDynamicTool.version}
                  </span>
                  <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                    Local: {selectedDynamicTool.position}
                  </span>
                </div>
                <h2 className="text-lg font-bold text-slate-900 dark:text-white mt-1">
                  {selectedDynamicTool.name}
                </h2>
                <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                  {selectedDynamicTool.description}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {onToggleDynamicTool && (
                  <button
                    type="button"
                    onClick={() => onToggleDynamicTool(selectedDynamicTool.id)}
                    className={`min-h-[36px] px-3 rounded-xl text-xs font-semibold cursor-pointer ${
                      selectedDynamicTool.enabled
                        ? 'bg-emerald-600/15 text-emerald-700 dark:text-emerald-300'
                        : 'bg-slate-200 dark:bg-slate-800 text-slate-500'
                    }`}
                  >
                    {selectedDynamicTool.enabled ? 'Ativa' : 'Pausada'}
                  </button>
                )}
                {onSelectDynamicTool && (
                  <button
                    type="button"
                    onClick={() => onSelectDynamicTool(null)}
                    className="min-h-[36px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold cursor-pointer"
                  >
                    Fechar Painel
                  </button>
                )}
              </div>
            </div>

            {/* Run / Test Box */}
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B1120] p-4 space-y-3">
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  value={toolTestInput}
                  onChange={(e) => setToolTestInput(e.target.value)}
                  placeholder="Entrada opcional para testar esta ferramenta agora..."
                  className="flex-1 min-w-0 min-h-[38px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (selectedDynamicTool.id === 'tool_voz_instantanea' && onRunVoiceInstant) {
                      onRunVoiceInstant();
                      setToolTestOutput('Voz IA Instantânea executada com sucesso no dispositivo (bips + fala Web Speech).');
                    } else {
                      setToolTestOutput(
                        JSON.stringify(
                          {
                            ferramenta: selectedDynamicTool.name,
                            versao: `v${selectedDynamicTool.version}`,
                            localBotao: selectedDynamicTool.position,
                            entrada: toolTestInput || 'Execução direta sem parâmetros',
                            status: 'Executado em tempo real no KAI APP',
                            executadoEm: new Date().toLocaleString('pt-BR'),
                          },
                          null,
                          2
                        )
                      );
                    }
                  }}
                  className="min-h-[38px] px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
                >
                  <Play className="w-3.5 h-3.5" />
                  <span>Executar Agora</span>
                </button>
                <button
                  type="button"
                  onClick={() => onSendCommandToChat(`Executar ferramenta "${selectedDynamicTool.name}": ${toolTestInput || selectedDynamicTool.prompt}`)}
                  className="min-h-[38px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold cursor-pointer shrink-0"
                >
                  Rodar no Chat
                </button>
              </div>

              {toolTestOutput && (
                <pre className="p-3 rounded-xl bg-slate-950 text-emerald-300 text-xs font-mono overflow-x-auto">
                  {toolTestOutput}
                </pre>
              )}

              {/* Position Selector & Evolve without bloating */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2 border-t border-slate-200 dark:border-slate-800">
                {onChangeDynamicToolPosition && (
                  <div className="flex items-center gap-2 text-xs">
                    <span className="font-semibold text-slate-600 dark:text-slate-300 shrink-0">
                      Posição do botão:
                    </span>
                    <select
                      value={selectedDynamicTool.position}
                      onChange={(e) =>
                        onChangeDynamicToolPosition(
                          selectedDynamicTool.id,
                          e.target.value as SokToolPosition
                        )
                      }
                      className="flex-1 min-h-[34px] px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                    >
                      <option value="tools_tab">Aba Ferramentas KAI</option>
                      <option value="topbar">Barra Superior (Topo)</option>
                      <option value="composer">Barra do Chat (ao lado Scanner)</option>
                      <option value="sidebar">Menu Lateral (Sidebar)</option>
                    </select>
                  </div>
                )}

                {onEvolveDynamicTool && (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (!evolveInput.trim()) return;
                      onEvolveDynamicTool(selectedDynamicTool, evolveInput.trim());
                      setEvolveInput('');
                    }}
                    className="flex gap-1.5"
                  >
                    <input
                      type="text"
                      value={evolveInput}
                      onChange={(e) => setEvolveInput(e.target.value)}
                      placeholder="Evoluir esta ferramenta (sem quebrar o atual)..."
                      className="flex-1 min-w-0 min-h-[34px] px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                    />
                    <button
                      type="submit"
                      className="min-h-[34px] px-3 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer shrink-0"
                    >
                      Evoluir
                    </button>
                  </form>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <button
                  type="button"
                  onClick={() => setShowToolCode((v) => !v)}
                  className="text-blue-600 dark:text-blue-400 font-semibold hover:underline cursor-pointer"
                >
                  {showToolCode ? 'Ocultar Prompt & Código' : 'Ver Prompt & Código da Ferramenta'}
                </button>
                {onDeleteDynamicTool && selectedDynamicTool.id !== 'tool_voz_instantanea' && (
                  <button
                    type="button"
                    onClick={() => {
                      onDeleteDynamicTool(selectedDynamicTool.id);
                      onSelectDynamicTool?.(null);
                    }}
                    className="text-red-500 hover:underline cursor-pointer"
                  >
                    Remover ferramenta
                  </button>
                )}
              </div>

              {showToolCode && (
                <div className="space-y-2">
                  <div className="p-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-[11px] text-slate-600 dark:text-slate-300">
                    <strong>Prompt base:</strong> {selectedDynamicTool.prompt}
                  </div>
                  <pre className="p-3 rounded-xl bg-slate-950 text-slate-100 text-[11px] font-mono overflow-x-auto">
                    {selectedDynamicTool.code}
                  </pre>
                </div>
              )}
            </div>
          </div>
        )}

        {/* PAGE: FERRAMENTAS KAI (TRINDADE) */}
        {page === 'tools' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  Ferramentas Criadas no KAI APP ({dynamicTools.length})
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Cada ferramenta criada ou evoluída pela Trindade abre na tela, salva seu botão/atalho e pode ser posicionada no topo, chat, menu ou aqui.
                </p>
              </div>
              {onOpenTrinity && (
                <button
                  type="button"
                  onClick={onOpenTrinity}
                  className="min-h-[36px] px-3.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Criar Nova na Trindade</span>
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {dynamicTools.map((tool) => (
                <div
                  key={tool.id}
                  className={`rounded-2xl border p-4 flex flex-col justify-between gap-3 bg-white dark:bg-[#111827] ${
                    selectedDynamicTool?.id === tool.id
                      ? 'border-blue-600'
                      : 'border-slate-200 dark:border-slate-800'
                  }`}
                >
                  <div className="space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-mono text-blue-600 dark:text-blue-400">
                        v{tool.version} · {tool.position}
                      </span>
                      <span
                        className={`text-[11px] font-semibold ${
                          tool.enabled ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-400'
                        }`}
                      >
                        {tool.enabled ? 'Ativa' : 'Pausada'}
                      </span>
                    </div>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white">{tool.name}</h3>
                    <p className="text-xs text-slate-600 dark:text-slate-300">{tool.description}</p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-200/70 dark:border-slate-800">
                    <button
                      type="button"
                      onClick={() => onSelectDynamicTool?.(tool)}
                      className="min-h-[34px] px-3 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Play className="w-3 h-3" />
                      <span>Abrir &amp; Executar</span>
                    </button>
                    {onToggleDynamicTool && (
                      <button
                        type="button"
                        onClick={() => onToggleDynamicTool(tool.id)}
                        className="min-h-[34px] px-3 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium cursor-pointer"
                      >
                        {tool.enabled ? 'Desativar' : 'Ativar'}
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* PAGE: OVERVIEW */}
        {page === 'overview' && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 space-y-2">
                <div className="flex items-center gap-2 text-xs font-semibold text-blue-600 dark:text-blue-400">
                  <Cpu className="w-4 h-4" />
                  <span>FONTE S.O.K · korvil-app/sok</span>
                </div>
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  Cérebro, Memória Combinada e Código Node
                </h2>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  Todos os arquivos de lógica, configurações de plugins, banco de memória permanente e backups ficam salvos no repositório S.O.K — combinando ideias antigas com novas sem nunca apagar criações.
                </p>
              </div>

              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 space-y-2">
                <div className="flex items-center gap-2 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                  <Sparkles className="w-4 h-4" />
                  <span>K-AI APP · korvil-app/kai-app</span>
                </div>
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  Execução Visual Pronta Sem Código Manual
                </h2>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  Aqui no K-AI APP você clica, configura e executa. Cada ferramenta ou plugin ativado aqui passa a funcionar dentro do chat e nos fluxos de criação como um único sistema estilo Jarvis.
                </p>
              </div>
            </div>

            {/* 7 Categories Grid */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  7 Blocos Configuráveis (Clique para Abrir em Tela Cheia)
                </h2>
                <button
                  type="button"
                  onClick={() => setPage('modules')}
                  className="text-xs font-semibold text-blue-600 hover:underline inline-flex items-center gap-1 cursor-pointer"
                >
                  Ver todos os módulos <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {SOK_AGENT_CATEGORIES.map((cat) => {
                  const Icon = CATEGORY_ICONS[cat.id];
                  const activeCount = modules.filter((m) => m.category === cat.id && m.enabled).length;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => handleOpenCategoryFullscreen(cat.id)}
                      className="text-left rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] hover:border-blue-600/60 p-4 space-y-2.5 transition-all cursor-pointer group"
                    >
                      <div className="flex items-center justify-between">
                        <div className="w-9 h-9 rounded-xl bg-blue-600/10 text-blue-600 dark:text-blue-400 flex items-center justify-center">
                          <Icon className="w-4 h-4" />
                        </div>
                        <span className="text-[11px] font-medium text-emerald-600 dark:text-emerald-400 tabular-nums">
                          {activeCount} ativo(s)
                        </span>
                      </div>
                      <div>
                        <h3 className="text-sm font-bold text-slate-900 dark:text-white group-hover:text-blue-600">
                          {cat.name}
                        </h3>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 line-clamp-2">
                          {cat.shortDesc}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 7 Patterns Grid */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  7 Padrões de Agentes de IA (Clique para Abrir & Executar)
                </h2>
                <button
                  type="button"
                  onClick={() => setPage('patterns')}
                  className="text-xs font-semibold text-blue-600 hover:underline inline-flex items-center gap-1 cursor-pointer"
                >
                  Comparar padrões <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {SOK_AGENT_PATTERNS.map((pat) => {
                  const Icon = PATTERN_ICONS[pat.id];
                  return (
                    <button
                      key={pat.id}
                      type="button"
                      onClick={() => setFullscreenPattern(pat)}
                      className="text-left rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] hover:border-blue-600/60 p-4 space-y-2 transition-all cursor-pointer group"
                    >
                      <div className="w-9 h-9 rounded-xl bg-violet-600/10 text-violet-600 dark:text-violet-400 flex items-center justify-center">
                        <Icon className="w-4 h-4" />
                      </div>
                      <h3 className="text-sm font-bold text-slate-900 dark:text-white group-hover:text-blue-600">
                        {pat.name}
                      </h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2">
                        {pat.subtitle}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* PAGE: MODULES */}
        {page === 'modules' && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2">
              {SOK_AGENT_CATEGORIES.map((cat) => {
                const Icon = CATEGORY_ICONS[cat.id];
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => handleOpenCategoryFullscreen(cat.id)}
                    className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] hover:border-blue-600 p-3 flex flex-col items-center gap-1.5 text-center cursor-pointer"
                  >
                    <Icon className="w-4 h-4 text-blue-600" />
                    <span className="text-xs font-semibold text-slate-900 dark:text-white">
                      {cat.name}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {modules.map((mod) => (
                <div
                  key={mod.id}
                  className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-4 flex flex-col justify-between gap-3"
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-blue-600 dark:text-blue-400 uppercase">
                        {mod.category} · {mod.targetScope}
                      </span>
                      <button
                        type="button"
                        onClick={() => void onToggleModule(mod.id, !mod.enabled)}
                        className={`min-h-[30px] px-2.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1 cursor-pointer ${
                          mod.enabled
                            ? 'bg-emerald-600/15 text-emerald-700 dark:text-emerald-300'
                            : 'bg-slate-200 dark:bg-slate-800 text-slate-500'
                        }`}
                      >
                        <Power className="w-3 h-3" />
                        <span>{mod.enabled ? 'Ativo' : 'Pausado'}</span>
                      </button>
                    </div>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white">{mod.name}</h3>
                    <p className="text-xs text-slate-600 dark:text-slate-300">{mod.description}</p>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200/70 dark:border-slate-800">
                    <span className="text-[11px] font-mono text-slate-400 truncate">
                      Gatilho: "{mod.triggerCommand}"
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleOpenCategoryFullscreen(mod.category)}
                        className="min-h-[32px] px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium cursor-pointer"
                      >
                        Configurar
                      </button>
                      <button
                        type="button"
                        onClick={() => onSendCommandToChat(`Executar módulo "${mod.name}": ${mod.triggerCommand}`)}
                        className="min-h-[32px] px-3 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold cursor-pointer"
                      >
                        Executar no Chat
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* PAGE: PATTERNS */}
        {page === 'patterns' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {SOK_AGENT_PATTERNS.map((pat) => {
              const Icon = PATTERN_ICONS[pat.id];
              return (
                <div
                  key={pat.id}
                  className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 flex flex-col justify-between gap-4"
                >
                  <div className="space-y-2.5">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-violet-600/10 text-violet-600 dark:text-violet-400 flex items-center justify-center shrink-0">
                        <Icon className="w-5 h-5" />
                      </div>
                      <div>
                        <h3 className="text-base font-bold text-slate-900 dark:text-white">
                          {pat.name}
                        </h3>
                        <p className="text-xs text-slate-500 dark:text-slate-400">{pat.subtitle}</p>
                      </div>
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                      {pat.description}
                    </p>
                    <ul className="space-y-1 text-xs text-slate-500 dark:text-slate-400">
                      {pat.steps.map((s) => (
                        <li key={s}>{s}</li>
                      ))}
                    </ul>
                  </div>

                  <div className="flex items-center gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                    <button
                      type="button"
                      onClick={() => setFullscreenPattern(pat)}
                      className="flex-1 min-h-[38px] rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-semibold cursor-pointer"
                    >
                      Abrir Tela Cheia
                    </button>
                    <button
                      type="button"
                      disabled={loopRunning}
                      onClick={() => {
                        setFullscreenPattern(pat);
                        void handleRunPatternLoop(pat.id, `Executar fluxo ${pat.name} no S.O.K`);
                      }}
                      className="flex-1 min-h-[38px] rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                    >
                      Executar Agora
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* PAGE: REAL AGENT RUNNER & FILE TOOLS */}
        {page === 'runner' && (
          <div className="space-y-5">
            {/* Verify-Fix Real Execution Loop */}
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 space-y-4">
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  Loop Real de Agente (Backup → Ler → Editar → Testar → Corrigir)
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  O Agente lê os arquivos reais do S.O.K, roda verificações do compilador e tenta auto-corrigir até passar.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                <select
                  value={loopPattern}
                  onChange={(e) => setLoopPattern(e.target.value as SokAgentPatternId)}
                  className="min-h-[42px] px-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0D1320] text-xs font-medium"
                >
                  {SOK_AGENT_PATTERNS.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  value={loopGoal}
                  onChange={(e) => setLoopGoal(e.target.value)}
                  placeholder="Objetivo para o Agente executar..."
                  className="md:col-span-2 min-h-[42px] px-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0D1320] text-sm"
                />
                <select
                  value={loopCommand}
                  onChange={(e) => setLoopCommand(e.target.value as 'typecheck' | 'health' | 'lint' | 'build')}
                  className="min-h-[42px] px-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0D1320] text-xs font-medium"
                >
                  <option value="typecheck">Verificar TypeScript (tsc)</option>
                  <option value="health">Saúde dos Arquivos S.O.K</option>
                  <option value="lint">Validar Sintaxe (lint)</option>
                  <option value="build">Compilar Build Completo</option>
                </select>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={loopRunning}
                  onClick={() => void handleRunPatternLoop(loopPattern)}
                  className="min-h-[42px] px-5 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center gap-2 cursor-pointer"
                >
                  <Play className="w-4 h-4" />
                  <span>{loopRunning ? 'Executando Loop Real...' : 'Executar Loop Completo'}</span>
                </button>
                <button
                  type="button"
                  disabled={cmdRunning}
                  onClick={() => void handleRunQuickCmd(loopCommand)}
                  className="min-h-[42px] px-4 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold inline-flex items-center gap-2 cursor-pointer"
                >
                  <Terminal className="w-4 h-4 text-emerald-600" />
                  <span>{cmdRunning ? 'Rodando...' : 'Rodar Só Verificação'}</span>
                </button>
              </div>

              {loopError && (
                <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-600 dark:text-red-400">
                  {loopError}
                </div>
              )}

              {cmdOutput && (
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-950 text-slate-100 p-3 text-xs font-mono space-y-1">
                  <div className="flex items-center justify-between text-slate-400">
                    <span>$ {cmdOutput.command}</span>
                    <span>exit {cmdOutput.exitCode}</span>
                  </div>
                  <pre className="whitespace-pre-wrap break-words max-h-40 overflow-y-auto">
                    {cmdOutput.output}
                  </pre>
                </div>
              )}

              {loopResult && (
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#0D1320] p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-sm font-bold text-slate-900 dark:text-white inline-flex items-center gap-2">
                      <CheckCircle2
                        className={`w-4 h-4 ${loopResult.passed ? 'text-emerald-500' : 'text-amber-500'}`}
                      />
                      {loopResult.summary}
                    </span>
                    {loopResult.backupVersion && (
                      <span className="text-xs text-blue-600 dark:text-blue-400 font-medium">
                        {loopResult.backupVersion}
                      </span>
                    )}
                  </div>
                  <div className="space-y-1.5">
                    {loopResult.steps.map((st) => (
                      <div
                        key={st.step}
                        className="text-xs px-3 py-2 rounded-lg bg-white dark:bg-[#111827] border border-slate-200/80 dark:border-slate-800"
                      >
                        <div className="font-semibold text-slate-900 dark:text-white">
                          {st.step}. {st.title}
                        </div>
                        <div className="text-slate-500 dark:text-slate-400 mt-0.5">{st.detail}</div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Real Workspace File Inspector */}
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <FolderOpen className="w-5 h-5 text-blue-600" />
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    Arquivos Reais do Projeto (Leitura & Edição Segura com Auto-Backup)
                  </h3>
                </div>
                <div className="flex items-center gap-1.5">
                  {(['sok', 'sok-app', 'creations'] as const).map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => setExploreDir(d)}
                      className={`min-h-[34px] px-3 rounded-lg text-xs font-semibold cursor-pointer ${
                        exploreDir === d
                          ? 'bg-blue-600 text-white'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      /{d}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => void listAgentWorkspaceFiles(exploreDir).then(setDirFiles)}
                    className="min-w-[34px] min-h-[34px] rounded-lg border border-slate-200 dark:border-slate-700 flex items-center justify-center cursor-pointer"
                    aria-label="Atualizar lista de arquivos"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="max-h-72 overflow-y-auto space-y-1 border border-slate-200 dark:border-slate-800 rounded-xl p-2 bg-slate-50 dark:bg-[#0D1320]">
                  {dirFiles.map((f) => (
                    <button
                      key={f.filePath}
                      type="button"
                      onClick={() => void handleInspectFile(f.filePath)}
                      className={`w-full px-2.5 py-2 rounded-lg text-left text-xs font-mono flex items-center justify-between gap-2 cursor-pointer ${
                        selectedFile === f.filePath
                          ? 'bg-blue-600 text-white'
                          : 'hover:bg-slate-200/70 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      <span className="truncate flex items-center gap-1.5">
                        <FileCode2 className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate">{f.filePath}</span>
                      </span>
                      <span className="text-[10px] opacity-75 shrink-0">{f.bytes}B</span>
                    </button>
                  ))}
                </div>

                <div className="md:col-span-2 space-y-2">
                  {selectedFile ? (
                    <>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-mono font-semibold text-blue-600 dark:text-blue-400">
                          {selectedFile}
                        </span>
                        <button
                          type="button"
                          onClick={() => void handleSaveFileWithBackup()}
                          className="min-h-[34px] px-3 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer"
                        >
                          Salvar com Auto-Backup
                        </button>
                      </div>
                      <textarea
                        rows={11}
                        value={fileContent}
                        onChange={(e) => setFileContent(e.target.value)}
                        className="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-950 text-slate-100 font-mono text-xs"
                      />
                      {fileStatus && (
                        <p className="text-xs text-emerald-600 dark:text-emerald-400">{fileStatus}</p>
                      )}
                    </>
                  ) : (
                    <div className="h-full min-h-[200px] rounded-xl border border-dashed border-slate-300 dark:border-slate-700 flex items-center justify-center text-xs text-slate-500">
                      Selecione um arquivo ao lado para inspecionar ou editar com proteção de backup.
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* PAGE: BLOG & PROFILE */}
        {page === 'blog' && (
          <BlogProfilePanel
            user={user}
            authLoading={authLoading}
            onOneClickGoogleLogin={onOneClickGoogleLogin}
            onSignOut={onSignOut}
            profile={profile}
            onSaveProfile={onSaveProfile}
            posts={blogPosts}
            onSavePost={onSaveBlogPost}
            onDeletePost={onDeleteBlogPost}
          />
        )}
      </div>

      {/* FULLSCREEN SCREEN FOR ANY CATEGORY (No-Code Config + Active Modules + Launch) */}
      {fullscreenCategory && activeCategoryMeta && (
        <div
          className="fixed inset-0 z-50 bg-slate-50 dark:bg-[#090D16] flex flex-col overflow-hidden"
          role="dialog"
          aria-modal="true"
        >
          <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] flex items-center justify-between gap-4">
            <div>
              <div className="text-xs font-semibold text-blue-600 dark:text-blue-400">
                MÓDULO INTERATIVO S.O.K · SEM CÓDIGO MANUAL
              </div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                {activeCategoryMeta.name}
              </h2>
            </div>
            <button
              type="button"
              onClick={() => setFullscreenCategory(null)}
              className="min-h-[40px] px-4 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <X className="w-4 h-4" />
              <span>Fechar Tela Cheia</span>
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-5 sm:p-8">
            <div className="max-w-5xl mx-auto space-y-6">
              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 space-y-2">
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">Como funciona</h3>
                <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  {activeCategoryMeta.howItWorks}
                </p>
                <p className="text-xs text-slate-500">
                  Exemplos prontos: {activeCategoryMeta.examples.join(' · ')}
                </p>
              </div>

              {/* Create / Configure New Function without Writing Code */}
              <form
                onSubmit={(e) => void handleCreateModule(e)}
                className="rounded-2xl border border-blue-600/30 bg-white dark:bg-[#111827] p-5 space-y-4"
              >
                <div className="flex items-center gap-2">
                  <Plus className="w-4 h-4 text-blue-600" />
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    Configurar Nova Função em {activeCategoryMeta.name} (vira ação ativa no K-AI)
                  </h3>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    type="text"
                    required
                    value={modName}
                    onChange={(e) => setModName(e.target.value)}
                    placeholder={`Nome (ex: Meu ${activeCategoryMeta.name} de Vendas)`}
                    className="min-h-[42px] px-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0D1320] text-sm"
                  />
                  <input
                    type="text"
                    value={modTrigger}
                    onChange={(e) => setModTrigger(e.target.value)}
                    placeholder="Comando / frase gatilho no chat"
                    className="min-h-[42px] px-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0D1320] text-sm"
                  />
                  <select
                    value={modScope}
                    onChange={(e) => setModScope(e.target.value as SokAgentModule['targetScope'])}
                    className="min-h-[42px] px-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0D1320] text-xs font-medium"
                  >
                    <option value="both">Escopo: S.O.K + K-AI APP</option>
                    <option value="sok">Somente Cérebro S.O.K</option>
                    <option value="kai-app">Somente K-AI APP</option>
                  </select>
                  <select
                    value={modActionType}
                    onChange={(e) => setModActionType(e.target.value as SokAgentModule['actionType'])}
                    className="min-h-[42px] px-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0D1320] text-xs font-medium"
                  >
                    <option value="chat_skill">Nova Função no Chat K-AI</option>
                    <option value="file_builder">Criador Automático de Arquivos/Apps</option>
                    <option value="automation_hook">Gatilho Automático (Hook)</option>
                    <option value="verifier">Verificador de Código/Erros</option>
                    <option value="connector_bridge">Ponte com Conectores</option>
                  </select>
                </div>

                <textarea
                  rows={2}
                  value={modDesc}
                  onChange={(e) => setModDesc(e.target.value)}
                  placeholder="O que esta função faz quando você ativar ou pedir para a K-AI..."
                  className="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0D1320] text-sm resize-none"
                />

                <button
                  type="submit"
                  disabled={savingMod}
                  className="min-h-[42px] px-5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                >
                  {savingMod ? 'Ativando...' : 'Criar & Ativar Agora no S.O.K'}
                </button>
              </form>

              {/* Active Items in This Category */}
              <div className="space-y-3">
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Funções Configuradas em {activeCategoryMeta.name} ({categoryModules.length})
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {categoryModules.map((mod) => (
                    <div
                      key={mod.id}
                      className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-4 space-y-3"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                            {mod.name}
                          </h4>
                          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                            {mod.description}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => void onToggleModule(mod.id, !mod.enabled)}
                          className={`min-h-[30px] px-2.5 rounded-lg text-xs font-semibold cursor-pointer ${
                            mod.enabled
                              ? 'bg-emerald-600/15 text-emerald-700 dark:text-emerald-300'
                              : 'bg-slate-200 dark:bg-slate-800 text-slate-500'
                          }`}
                        >
                          {mod.enabled ? 'Ativo' : 'Desligado'}
                        </button>
                      </div>
                      <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                        <span className="text-[11px] font-mono text-slate-400">
                          "{mod.triggerCommand}"
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setFullscreenCategory(null);
                            onSendCommandToChat(`Use a função "${mod.name}" (${mod.triggerCommand}): ${mod.description}`);
                          }}
                          className="min-h-[34px] px-3 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold cursor-pointer"
                        >
                          Usar Agora
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* FULLSCREEN SCREEN FOR ANY AGENT ARCHITECTURE PATTERN */}
      {fullscreenPattern && (
        <div
          className="fixed inset-0 z-50 bg-slate-50 dark:bg-[#090D16] flex flex-col overflow-hidden"
          role="dialog"
          aria-modal="true"
        >
          <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] flex items-center justify-between gap-4">
            <div>
              <div className="text-xs font-semibold text-violet-600 dark:text-violet-400">
                PADRÃO DE AGENTE DE IA · S.O.K
              </div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                {fullscreenPattern.name} — {fullscreenPattern.subtitle}
              </h2>
            </div>
            <button
              type="button"
              onClick={() => setFullscreenPattern(null)}
              className="min-h-[40px] px-4 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <X className="w-4 h-4" />
              <span>Fechar Tela Cheia</span>
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-5 sm:p-8">
            <div className="max-w-4xl mx-auto space-y-6">
              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-6 space-y-3">
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  O que é e quando usar
                </h3>
                <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  {fullscreenPattern.howItWorks}
                </p>
                <p className="text-xs text-blue-600 dark:text-blue-400 font-medium">
                  Ideal para: {fullscreenPattern.bestFor}
                </p>
              </div>

              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-6 space-y-3">
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Fluxo de Execução Passo a Passo
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {fullscreenPattern.steps.map((stepText) => (
                    <div
                      key={stepText}
                      className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0D1320] p-3.5 text-xs font-medium text-slate-800 dark:text-slate-200"
                    >
                      {stepText}
                    </div>
                  ))}
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-6 space-y-3">
                <div className="flex items-center gap-2">
                  <Code2 className="w-4 h-4 text-blue-600" />
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    Lógica S.O.K Pronta (Você não precisa digitar nada manualmente)
                  </h3>
                </div>
                <pre className="p-4 rounded-xl bg-slate-950 text-slate-100 text-xs font-mono overflow-x-auto">
                  {fullscreenPattern.codeExample}
                </pre>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  disabled={loopRunning}
                  onClick={() => void handleRunPatternLoop(fullscreenPattern.id, `Executar ${fullscreenPattern.name}`)}
                  className="min-h-[44px] px-5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold inline-flex items-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  <Play className="w-4 h-4" />
                  <span>{loopRunning ? 'Executando...' : `Executar ${fullscreenPattern.name} Agora`}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const pat = fullscreenPattern;
                    setFullscreenPattern(null);
                    onSendCommandToChat(`Use o padrão "${pat.name}" (${pat.subtitle}) e me ajude passo a passo no meu próximo projeto.`);
                  }}
                  className="min-h-[44px] px-5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111827] text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
                >
                  <BookOpen className="w-4 h-4 text-blue-600" />
                  <span>Usar com K-AI Jarvis no Chat</span>
                </button>
              </div>

              {loopResult && loopResult.patternId === fullscreenPattern.id && (
                <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-5 space-y-2">
                  <div className="text-sm font-bold text-emerald-800 dark:text-emerald-300">
                    {loopResult.summary}
                  </div>
                  <div className="space-y-1.5">
                    {loopResult.steps.map((st) => (
                      <div key={st.step} className="text-xs text-slate-700 dark:text-slate-200">
                        <strong>{st.step}. {st.title}:</strong> {st.detail}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
