import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Box,
  CheckCircle2,
  Circle,
  FileText,
  FlaskConical,
  Layers,
  Mic,
  MicOff,
  Plus,
  RefreshCw,
  Send,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  DEFAULT_LAB_PROJECTS,
  createLabProjectFromInput,
  findReusableLabProjects,
  normalizeKorvilNames,
  structureRealTimeTextBlueprint,
} from '../../sok/index';
import type {
  SokLabProject,
  SokLabProjectKind,
  SokTrinityState,
} from '../../sok/types';
import { HolographicLabWorkbench } from './HolographicLabWorkbench';

interface KaiLaboratoryPanelProps {
  state: SokTrinityState;
  recognizedNames?: string[];
  onChangeState: (next: SokTrinityState) => void;
  onSendToChat: (promptText: string) => void;
  onSpeak: (text: string) => void;
  onNotify: (msg: string) => void;
  onSyncOrchestrator: (reason: string) => void;
}

export const KaiLaboratoryPanel: React.FC<KaiLaboratoryPanelProps> = ({
  state,
  recognizedNames = [],
  onChangeState,
  onSendToChat,
  onSpeak,
  onNotify,
  onSyncOrchestrator,
}) => {
  const labProjects = useMemo(
    () =>
      Array.isArray(state.labProjects) && state.labProjects.length > 0
        ? state.labProjects
        : DEFAULT_LAB_PROJECTS,
    [state.labProjects]
  );

  const activeProject = useMemo(
    () =>
      labProjects.find((p) => p.id === state.activeLabProjectId) || labProjects[0],
    [labProjects, state.activeLabProjectId]
  );

  const [newTitle, setNewTitle] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [newKindOverride, setNewKindOverride] = useState<'auto' | SokLabProjectKind>('auto');
  const [newPreset, setNewPreset] = useState<'armor' | 'drone' | 'turbine' | 'custom_3d'>('armor');
  const [liveInputText, setLiveInputText] = useState('');
  const [isDictatingStructure, setIsDictatingStructure] = useState(false);
  const [newTaskText, setNewTaskText] = useState('');

  const dictationRecRef = useRef<{ stop: () => void } | null>(null);
  const activeProjectRef = useRef(activeProject);
  activeProjectRef.current = activeProject;
  const stateRef = useRef(state);
  stateRef.current = state;

  useEffect(() => {
    return () => {
      dictationRecRef.current?.stop();
    };
  }, []);

  const updateProject = useCallback(
    (updated: SokLabProject) => {
      const curState = stateRef.current;
      const list =
        Array.isArray(curState.labProjects) && curState.labProjects.length > 0
          ? curState.labProjects
          : DEFAULT_LAB_PROJECTS;
      onChangeState({
        ...curState,
        labProjects: list.map((p) => (p.id === updated.id ? updated : p)),
        activeLabProjectId: updated.id,
      });
    },
    [onChangeState]
  );

  const handleSelectProject = (projectId: string) => {
    onChangeState({
      ...state,
      activeLabProjectId: projectId,
    });
  };

  const handleCreateLabProject = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim() && !newDesc.trim()) return;
    const cleanTitle = normalizeKorvilNames(
      newTitle.trim() || newDesc.trim().slice(0, 46),
      recognizedNames
    );
    const cleanDesc = normalizeKorvilNames(newDesc.trim() || cleanTitle, recognizedNames);
    const reused = findReusableLabProjects(`${cleanTitle} ${cleanDesc}`, labProjects);

    const created = createLabProjectFromInput({
      title: cleanTitle,
      description: cleanDesc,
      forcedKind: newKindOverride === 'auto' ? undefined : newKindOverride,
      presetArchetype: newKindOverride === 'holographic' ? newPreset : undefined,
      sourceOrigin: 'lab',
      reusedLabProjectIds: reused.map((r) => r.id),
    });

    onChangeState({
      ...state,
      labProjects: [created, ...labProjects],
      activeLabProjectId: created.id,
    });
    setNewTitle('');
    setNewDesc('');
    onNotify(
      `Projeto "${created.title}" criado no Laboratório (${
        created.kind === 'holographic' ? 'Mesa Holográfica 3D' : 'Texto Estrutural'
      }) e conectado ao Orquestrador Mestre.`
    );
  };

  const appendLiveStructuredText = useCallback(
    (rawChunk: string) => {
      const curProj = activeProjectRef.current;
      if (!curProj) return;
      const normalized = normalizeKorvilNames(rawChunk.trim(), recognizedNames);
      if (!normalized) return;

      const nextSections = structureRealTimeTextBlueprint(
        normalized,
        curProj.textSections || []
      );
      const updated: SokLabProject = {
        ...curProj,
        textSections: nextSections,
        liveTranscriptChunks: [...(curProj.liveTranscriptChunks || []), normalized].slice(-30),
        updatedAt: Date.now(),
      };
      updateProject(updated);
    },
    [recognizedNames, updateProject]
  );

  const handleToggleLiveDictation = () => {
    if (isDictatingStructure) {
      dictationRecRef.current?.stop();
      dictationRecRef.current = null;
      setIsDictatingStructure(false);
      return;
    }

    const w = window as unknown as {
      SpeechRecognition?: new () => {
        lang: string;
        interimResults: boolean;
        continuous: boolean;
        start: () => void;
        stop: () => void;
        onresult: ((e: { results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }> }) => void) | null;
        onend: (() => void) | null;
      };
      webkitSpeechRecognition?: new () => {
        lang: string;
        interimResults: boolean;
        continuous: boolean;
        start: () => void;
        stop: () => void;
        onresult: ((e: { results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }> }) => void) | null;
        onend: (() => void) | null;
      };
    };
    const SpeechCtor = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!SpeechCtor) {
      onNotify('Ditado contínuo requer navegador compatível com SpeechRecognition.');
      return;
    }

    const rec = new SpeechCtor();
    rec.lang = 'pt-BR';
    rec.interimResults = true;
    rec.continuous = true;
    rec.onresult = (ev) => {
      const idx = ev.results.length - 1;
      if (idx < 0) return;
      const item = ev.results[idx];
      const text = item[0].transcript.trim();
      if (!text) return;
      setLiveInputText(normalizeKorvilNames(text, recognizedNames));
      if (item.isFinal) {
        appendLiveStructuredText(text);
        setLiveInputText('');
      }
    };
    rec.onend = () => {
      setIsDictatingStructure(false);
    };
    dictationRecRef.current = rec;
    setIsDictatingStructure(true);
    rec.start();
    onNotify('Ditado estrutural ativo: fale estratégias de vendas, cargos ou etapas que o K-AI organiza em tempo real.');
  };

  const handleAddTextFromInput = (e: React.FormEvent) => {
    e.preventDefault();
    if (!liveInputText.trim()) return;
    appendLiveStructuredText(liveInputText);
    setLiveInputText('');
    onNotify('Texto organizado automaticamente nas categorias estruturais.');
  };

  const handleAddTask = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeProject || !newTaskText.trim()) return;
    const updated: SokLabProject = {
      ...activeProject,
      tasks: [
        ...activeProject.tasks,
        {
          id: `task_${Date.now()}`,
          title: normalizeKorvilNames(newTaskText.trim(), recognizedNames),
          status: 'pending',
        },
      ],
      updatedAt: Date.now(),
    };
    updateProject(updated);
    setNewTaskText('');
  };

  const handleCycleTaskStatus = (taskId: string) => {
    if (!activeProject) return;
    const order: Array<'pending' | 'in_progress' | 'done'> = ['pending', 'in_progress', 'done'];
    const updated: SokLabProject = {
      ...activeProject,
      tasks: activeProject.tasks.map((t) =>
        t.id === taskId
          ? { ...t, status: order[(order.indexOf(t.status) + 1) % order.length] }
          : t
      ),
      updatedAt: Date.now(),
    };
    updateProject(updated);
  };

  const reusableSuggestions = useMemo(() => {
    if (!activeProject) return [];
    const others = labProjects.filter((p) => p.id !== activeProject.id);
    const matches = findReusableLabProjects(
      `${activeProject.title} ${activeProject.summary}`,
      others
    );
    return matches.length > 0 ? matches : others.slice(0, 2);
  }, [activeProject, labProjects]);

  const handleReuseFromLab = (donor: SokLabProject) => {
    if (!activeProject) return;
    const mergedReusedIds = Array.from(
      new Set([...(activeProject.reusedLabProjectIds || []), donor.id])
    );

    let nextSections = activeProject.textSections || [];
    if (activeProject.kind === 'structural_text' && donor.textSections?.length) {
      for (const sec of donor.textSections) {
        const snippet = sec.items.map((i) => `${i.label}: ${i.detail}`).join('. ');
        if (snippet) nextSections = structureRealTimeTextBlueprint(snippet, nextSections);
      }
    }

    const updated: SokLabProject = {
      ...activeProject,
      reusedLabProjectIds: mergedReusedIds,
      textSections: activeProject.kind === 'structural_text' ? nextSections : activeProject.textSections,
      tasks: [
        ...activeProject.tasks,
        {
          id: `reuse_${Date.now()}`,
          title: `Reaproveitar recursos de "${donor.title}"`,
          status: 'in_progress',
        },
      ],
      updatedAt: Date.now(),
    };
    updateProject(updated);
    onNotify(`Recursos de "${donor.title}" reaproveitados em "${activeProject.title}"!`);
  };

  const handleDeleteProject = (projId: string) => {
    if (labProjects.length <= 1) return;
    const remaining = labProjects.filter((p) => p.id !== projId);
    onChangeState({
      ...state,
      labProjects: remaining,
      activeLabProjectId:
        state.activeLabProjectId === projId ? remaining[0]?.id : state.activeLabProjectId,
    });
  };

  return (
    <div className="space-y-4">
      {/* Header & Hierarquia Estrita: S.O.K > K-AI > Laboratório (acima de Cérebro) */}
      <div className="p-4 rounded-xl border border-cyan-500/35 bg-gradient-to-r from-cyan-500/10 via-blue-600/5 to-emerald-500/10 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="text-xs font-bold text-cyan-700 dark:text-cyan-300 inline-flex items-center gap-1.5">
              <FlaskConical className="w-4 h-4" />
              <span>S.O.K &gt; K-AI &gt; Laboratório (Acima de Cérebro)</span>
            </div>
            <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5">
              Salva projetos, tarefas e protótipos sincronizados ao Orquestrador Mestre · Mesa Holográfica 3D (voz e gestos pela câmera) + Estrutura Operacional em Texto ao Vivo.
            </p>
          </div>
          <button
            type="button"
            onClick={() =>
              onSyncOrchestrator(`Sincronização manual do Laboratório (${labProjects.length} projetos)`)
            }
            className="min-h-[34px] px-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Orquestrar Laboratório</span>
          </button>
        </div>

        {/* Criar novo protótipo ou fluxo no Laboratório */}
        <form onSubmit={handleCreateLabProject} className="grid grid-cols-1 md:grid-cols-12 gap-2">
          <input
            type="text"
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            placeholder="Novo projeto (ex: Armadura Mark II ou Plano de Vendas)..."
            className="md:col-span-4 min-h-[36px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B1120] text-xs"
          />
          <input
            type="text"
            value={newDesc}
            onChange={(e) => setNewDesc(e.target.value)}
            placeholder="Detalhes, peças 3D ou cargos/etapas..."
            className="md:col-span-4 min-h-[36px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B1120] text-xs"
          />
          <select
            value={newKindOverride}
            onChange={(e) => setNewKindOverride(e.target.value as 'auto' | SokLabProjectKind)}
            className="md:col-span-2 min-h-[36px] px-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B1120] text-xs"
          >
            <option value="auto">Modo Auto</option>
            <option value="holographic">Holográfico 3D</option>
            <option value="structural_text">Texto Estrutural</option>
          </select>
          {newKindOverride === 'holographic' ? (
            <select
              value={newPreset}
              onChange={(e) =>
                setNewPreset(e.target.value as 'armor' | 'drone' | 'turbine' | 'custom_3d')
              }
              className="md:col-span-1 min-h-[36px] px-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B1120] text-xs"
            >
              <option value="armor">Armadura</option>
              <option value="drone">Drone</option>
              <option value="turbine">Turbina</option>
              <option value="custom_3d">3D</option>
            </select>
          ) : null}
          <button
            type="submit"
            className={`${
              newKindOverride === 'holographic' ? 'md:col-span-1' : 'md:col-span-2'
            } min-h-[36px] px-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold inline-flex items-center justify-center gap-1 cursor-pointer whitespace-nowrap shrink-0`}
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Criar</span>
          </button>
        </form>

        {/* Seletor de projetos salvos no Laboratório */}
        <div className="flex flex-wrap gap-1.5">
          {labProjects.map((proj) => {
            const selected = proj.id === activeProject?.id;
            return (
              <div key={proj.id} className="inline-flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => handleSelectProject(proj.id)}
                  className={`min-h-[32px] px-3 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
                    selected
                      ? proj.kind === 'holographic'
                        ? 'bg-cyan-600 text-white'
                        : 'bg-blue-600 text-white'
                      : 'bg-white dark:bg-[#0B1120] border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                  }`}
                >
                  {proj.kind === 'holographic' ? (
                    <Box className="w-3.5 h-3.5 shrink-0" />
                  ) : (
                    <FileText className="w-3.5 h-3.5 shrink-0" />
                  )}
                  <span className="max-w-[200px] truncate">{proj.title}</span>
                </button>
                {labProjects.length > 1 && selected && (
                  <button
                    type="button"
                    onClick={() => handleDeleteProject(proj.id)}
                    title="Remover projeto do Laboratório"
                    className="min-h-[32px] px-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B1120] text-slate-400 hover:text-red-500 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Área Ativa do Projeto no Laboratório */}
      {activeProject && (
        <div className="space-y-4">
          {activeProject.kind === 'holographic' ? (
            <HolographicLabWorkbench
              project={activeProject}
              onUpdateProject={updateProject}
              onSpeak={onSpeak}
              onSyncOrchestrator={(proj) => {
                updateProject(proj);
                onSyncOrchestrator(`Protótipo 3D "${proj.title}" sincronizado na mesa holográfica`);
              }}
            />
          ) : (
            /* MODO ESTRUTURAL EM TEXTO EM TEMPO REAL */
            <div className="p-4 rounded-2xl border border-blue-500/30 bg-slate-50 dark:bg-[#0B1120] space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="text-xs font-medium text-blue-600 dark:text-blue-400">
                    Modo Estrutural em Texto · Organização Automática por Fala e Texto
                  </div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white mt-0.5">
                    {activeProject.title}
                  </h3>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleToggleLiveDictation}
                    className={`min-h-[34px] px-3 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 ${
                      isDictatingStructure
                        ? 'bg-emerald-600 text-white'
                        : 'bg-white dark:bg-[#111827] border border-blue-500/40 text-blue-700 dark:text-blue-300'
                    }`}
                  >
                    {isDictatingStructure ? (
                      <Mic className="w-3.5 h-3.5" />
                    ) : (
                      <MicOff className="w-3.5 h-3.5" />
                    )}
                    <span>
                      {isDictatingStructure ? 'Ouvindo & Estruturando...' : 'Ditar ao Vivo'}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onSendToChat(
                        `Construa e propague no ciclo completo o sistema operacional para "${activeProject.title}" usando esta estrutura do Laboratório: ${(activeProject.textSections || [])
                          .map((s) => `${s.heading} (${s.items.map((i) => i.detail).join('; ')})`)
                          .join(' | ')}`
                      )
                    }
                    className="min-h-[34px] px-3.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>Gerar Sistema Completo no Chat</span>
                  </button>
                </div>
              </div>

              <form onSubmit={handleAddTextFromInput} className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  value={liveInputText}
                  onChange={(e) => setLiveInputText(e.target.value)}
                  placeholder="Fale ou digite estratégias de vendas, cargos de representante/funcionário, etapas de serviço..."
                  className="flex-1 min-h-[38px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111827] text-xs"
                />
                <button
                  type="submit"
                  className="min-h-[38px] px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Layers className="w-3.5 h-3.5" />
                  <span>Estruturar Agora</span>
                </button>
              </form>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                {(activeProject.textSections || []).map((section) => (
                  <div
                    key={section.id}
                    className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-slate-200 dark:border-slate-800">
                      <h4 className="text-xs font-bold text-slate-900 dark:text-white">
                        {section.heading}
                      </h4>
                      <span className="text-[11px] font-mono tabular-nums text-slate-500">
                        {section.items.length}
                      </span>
                    </div>
                    {section.items.length === 0 ? (
                      <p className="text-[11px] text-slate-400">
                        Fale ou digite itens para preencher esta seção.
                      </p>
                    ) : (
                      <div className="space-y-2">
                        {section.items.map((item) => (
                          <div key={item.id} className="text-[11px] space-y-0.5">
                            <div className="font-semibold text-slate-800 dark:text-slate-100">
                              {item.label}
                            </div>
                            <p className="text-slate-500 dark:text-slate-400 leading-snug">
                              {item.detail}
                            </p>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Tarefas do Projeto + Reaproveitamento Inteligente */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
            <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B1120] space-y-2.5">
              <div className="flex items-center justify-between text-xs font-bold text-slate-900 dark:text-white">
                <span>Tarefas do Protótipo</span>
                <span className="font-mono tabular-nums text-[11px] text-slate-500">
                  {activeProject.tasks.filter((t) => t.status === 'done').length}/
                  {activeProject.tasks.length}
                </span>
              </div>
              <form onSubmit={handleAddTask} className="flex gap-2">
                <input
                  type="text"
                  value={newTaskText}
                  onChange={(e) => setNewTaskText(e.target.value)}
                  placeholder="Adicionar nova tarefa ao projeto..."
                  className="flex-1 min-h-[34px] px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111827] text-xs"
                />
                <button
                  type="submit"
                  className="min-h-[34px] px-3 rounded-lg bg-blue-600 text-white text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0"
                >
                  Adicionar
                </button>
              </form>
              <div className="space-y-1.5 max-h-36 overflow-y-auto pr-1">
                {activeProject.tasks.map((task) => (
                  <button
                    key={task.id}
                    type="button"
                    onClick={() => handleCycleTaskStatus(task.id)}
                    className="w-full text-left px-2.5 py-1.5 rounded-lg bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 text-[11px] flex items-center justify-between gap-2 cursor-pointer"
                  >
                    <span className="inline-flex items-center gap-1.5 min-w-0">
                      {task.status === 'done' ? (
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                      ) : (
                        <Circle className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                      )}
                      <span
                        className={`truncate ${
                          task.status === 'done'
                            ? 'line-through text-slate-400'
                            : 'text-slate-800 dark:text-slate-100'
                        }`}
                      >
                        {task.title}
                      </span>
                    </span>
                    <span className="text-[10px] text-slate-500 shrink-0">
                      {task.status === 'done'
                        ? 'Concluída'
                        : task.status === 'in_progress'
                        ? 'Ativa'
                        : 'Pendente'}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            {/* Reaproveitamento Inteligente */}
            <div className="p-3.5 rounded-xl border border-emerald-500/30 bg-emerald-500/5 space-y-2.5">
              <div className="flex items-center justify-between text-xs font-bold text-emerald-700 dark:text-emerald-300">
                <span className="inline-flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Reaproveitamento Inteligente no Laboratório</span>
                </span>
                <span className="font-mono tabular-nums text-[11px]">
                  {reusableSuggestions.length} compatíveis
                </span>
              </div>
              <p className="text-[11px] text-slate-600 dark:text-slate-400">
                O Kai identifica e reaproveita criações e ferramentas já salvas no Laboratório durante a conversa ao vivo e na geração de novos projetos.
              </p>
              <div className="space-y-1.5 max-h-36 overflow-y-auto pr-1">
                {reusableSuggestions.map((sug) => {
                  const alreadyReused = activeProject.reusedLabProjectIds?.includes(sug.id);
                  return (
                    <div
                      key={sug.id}
                      className="px-2.5 py-2 rounded-lg bg-white dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 text-[11px]"
                    >
                      <div className="min-w-0">
                        <div className="font-semibold text-slate-900 dark:text-white truncate">
                          {sug.title}
                        </div>
                        <div className="text-[10px] text-slate-500 truncate">
                          {sug.kind === 'holographic' ? 'Mesa Holográfica 3D' : 'Texto Estrutural'} · {sug.tasks.length} tarefas
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleReuseFromLab(sug)}
                        className={`min-h-[28px] px-2.5 rounded-lg text-[10px] font-semibold cursor-pointer whitespace-nowrap shrink-0 ${
                          alreadyReused
                            ? 'bg-emerald-600/20 text-emerald-700 dark:text-emerald-300'
                            : 'bg-emerald-600 hover:bg-emerald-700 text-white'
                        }`}
                      >
                        {alreadyReused ? 'Reaproveitado' : 'Implementar Aqui'}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
