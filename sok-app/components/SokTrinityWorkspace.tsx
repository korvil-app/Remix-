import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Boxes,
  Brain,
  Check,
  CheckCircle2,
  Code2,
  Copy,
  Cpu,
  Database,
  Edit3,
  FileCode2,
  FlaskConical,
  FolderOpen,
  Globe,
  Layers,
  Lock,
  Mic,
  Play,
  Plus,
  RefreshCw,
  RotateCcw,
  Save,
  Send,
  Sparkles,
  Terminal,
  Trash2,
  Undo2,
  Volume2,
  Wrench,
  Zap,
} from 'lucide-react';
import {
  KOR_FORMAT_TEMPLATES,
  ORIGINAL_MASTER_PROMPT,
  PROGRAMMING_LANGUAGES_DICTIONARY,
  TRINITY_CHECKLIST_1_TO_27,
  TRINITY_PROMPTS_1_TO_19,
  analyzeForgeSemanticCommand,
  applyDynamicToolFromTrinity,
  buildDraftInKor,
  buildLogicInKbd,
  createTrinityUndoSnapshot,
  executeFullCyclePrompts,
  executeMasterPromptChain,
  normalizeKorvilNames,
  queryProgrammingDictionary,
  registerResearchBlueprintInTrinity,
  runMasterOrchestratorSweep,
  runUnifiedEvolutionCycle,
  structureIdeaInKai,
  syncActiveMasterPromptSurgicalLinks,
  syncCreationBackToTrinity,
  synthesizeCodeFromDictionary,
  updateCyclePromptInTrinity,
} from '../../sok/index';
import {
  autonomousWebResearchAndImport,
  persistCreationFilesToSokSource,
} from '../services/sokApiClient';
import { KaiLaboratoryPanel } from './KaiLaboratoryPanel';
import type {
  SokDynamicTool,
  SokFinalProduct,
  SokKaiInfoRecord,
  SokKaiPromptItem,
  SokKbdRecord,
  SokKorDraft,
  SokKorFormatTemplateId,
  SokMemoryBox,
  SokSubIntelligence,
  SokToolPosition,
  SokTrinityState,
} from '../../sok/types';

type TrinityViewTab = 'trinity' | 'brain' | 'draft_source' | 'prompts_19';
type TrinitySubModule = 'kai' | 'kbd' | 'kor';
export type KaiInnerSection =
  | 'laboratorio'
  | 'cerebro_memoria_prompts'
  | 'prompt_mestre'
  | 'info_18'
  | 'dicionario';

interface SokTrinityWorkspaceProps {
  state: SokTrinityState;
  recognizedNames?: string[];
  requestedKaiSection?: KaiInnerSection | null;
  onClearRequestedKaiSection?: () => void;
  onChangeState: (next: SokTrinityState) => void;
  onSendToChat: (promptText: string) => void;
  onSpeak: (text: string) => void;
  onActivateVoiceStandby?: () => void;
  onOpenTool: (tool: SokDynamicTool) => void;
  onScrollToVault: () => void;
  onNotify: (msg: string) => void;
}

export const SokTrinityWorkspace: React.FC<SokTrinityWorkspaceProps> = ({
  state,
  recognizedNames = [],
  requestedKaiSection,
  onClearRequestedKaiSection,
  onChangeState,
  onSendToChat,
  onSpeak,
  onActivateVoiceStandby,
  onOpenTool,
  onScrollToVault,
  onNotify,
}) => {
  const [mainTab, setMainTab] = useState<TrinityViewTab>('trinity');
  const [activeModule, setActiveModule] = useState<TrinitySubModule>('kai');
  const [kaiSection, setKaiSection] = useState<KaiInnerSection>('cerebro_memoria_prompts');

  useEffect(() => {
    if (requestedKaiSection) {
      setMainTab('trinity');
      setActiveModule('kai');
      setKaiSection(requestedKaiSection);
      onClearRequestedKaiSection?.();
    }
  }, [requestedKaiSection, onClearRequestedKaiSection]);

  // K-AI state
  const [ideaInput, setIdeaInput] = useState('');
  const [cycleTestInput, setCycleTestInput] = useState('Crie alguma coisa dormindo');
  const [cycleExecReport, setCycleExecReport] = useState<string | null>(null);
  const [editingCyclePromptId, setEditingCyclePromptId] = useState<string | null>(null);
  const [editingCyclePromptText, setEditingCyclePromptText] = useState('');
  const [webResearchQuery, setWebResearchQuery] = useState('');
  const [webResearchLoading, setWebResearchLoading] = useState(false);
  const [showNewIntelForm, setShowNewIntelForm] = useState(false);
  const [newIntelName, setNewIntelName] = useState('');
  const [newIntelFocus, setNewIntelFocus] = useState('');
  const [newIntelInst, setNewIntelInst] = useState('');

  // K-B.D state
  const [selectedKbdFolder, setSelectedKbdFolder] = useState<'all' | 'pasta_kai' | 'pasta_kbd' | 'pasta_kor'>('all');
  const [kbdSearch, setKbdSearch] = useState('');
  const [newKbdTitle, setNewKbdTitle] = useState('');
  const [newKbdContent, setNewKbdContent] = useState('');
  const [editedLogicText, setEditedLogicText] = useState(state.lastLogicDraft?.logicSummary || '');
  const [selectedSectorId, setSelectedSectorId] = useState<string>(
    state.hierarchy.sectors[0]?.id || ''
  );
  const [selectedItemId, setSelectedItemId] = useState<string>(
    state.hierarchy.sectors[0]?.items[0]?.id || ''
  );
  const [newHierarchyLabel, setNewHierarchyLabel] = useState('');
  const [newHierarchyLevel, setNewHierarchyLevel] = useState<'sector' | 'item' | 'service'>('service');
  const [renameTargetLabel, setRenameTargetLabel] = useState('');
  const [moveTargetSectorId, setMoveTargetSectorId] = useState('');

  // K-O.R state
  const [korCommandInput, setKorCommandInput] = useState('');
  const [korCustomCodeInput, setKorCustomCodeInput] = useState('');
  const [korTemplateId, setKorTemplateId] = useState<SokKorFormatTemplateId>('kai_tool');
  const [korTargetPos, setKorTargetPos] = useState<SokToolPosition>('tools_tab');
  const [activeKorDraft, setActiveKorDraft] = useState<SokKorDraft | null>(
    state.korDrafts[0] || null
  );

  // Brain, Offline Dictionary, Evolution & Final Products state
  const [activeMasterEdit, setActiveMasterEdit] = useState(state.activeMasterPrompt);
  const [expandedBoxCodes, setExpandedBoxCodes] = useState<Record<string, boolean>>({});
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [chainReport, setChainReport] = useState<string | null>(null);
  const [dictSearch, setDictSearch] = useState('');
  const [dictSelectedLangId, setDictSelectedLangId] = useState<string>(
    PROGRAMMING_LANGUAGES_DICTIONARY[0].id
  );
  const [dictBuildPrompt, setDictBuildPrompt] = useState('');
  const [dictOutput, setDictOutput] = useState<{
    languageName: string;
    code: string;
    explanation: string;
  } | null>(null);
  const [evolutionFocus, setEvolutionFocus] = useState('');
  const [infoCategory, setInfoCategory] = useState<SokKaiInfoRecord['category']>('nome');
  const [infoLabel, setInfoLabel] = useState('');
  const [infoValue, setInfoValue] = useState('');
  const [coreIntelReport, setCoreIntelReport] = useState<string | null>(null);

  // Draft source state
  const [selectedDraftPath, setSelectedDraftPath] = useState<string>(
    state.draftFiles[0]?.path || 'sok/trindade.ts'
  );
  const selectedDraftNode = useMemo(
    () => state.draftFiles.find((d) => d.path === selectedDraftPath) || state.draftFiles[0],
    [selectedDraftPath, state.draftFiles]
  );
  const [draftEditorValue, setDraftEditorValue] = useState(selectedDraftNode?.content || '');

  useEffect(() => {
    setActiveMasterEdit(state.activeMasterPrompt);
  }, [state.activeMasterPrompt]);

  useEffect(() => {
    if (selectedDraftNode) {
      setDraftEditorValue(selectedDraftNode.content);
    }
  }, [selectedDraftNode]);

  useEffect(() => {
    if (state.lastLogicDraft?.logicSummary) {
      setEditedLogicText(state.lastLogicDraft.logicSummary);
    }
  }, [state.lastLogicDraft?.logicSummary]);

  const copyText = (id: string, text: string) => {
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1600);
  };

  const selectedIntelligence = useMemo(
    () =>
      state.subIntelligences.find((s) => s.id === state.selectedIntelligenceId) ||
      state.subIntelligences[0],
    [state.selectedIntelligenceId, state.subIntelligences]
  );

  // --- K-AI Handlers (Strictly ideas/prompts only, NO final code/CSS) ---
  const handleSaveKaiPrompt = (e: React.FormEvent) => {
    e.preventDefault();
    if (!ideaInput.trim() || !selectedIntelligence) return;
    const item = structureIdeaInKai(ideaInput, selectedIntelligence);
    onChangeState({
      ...state,
      kaiPrompts: [item, ...state.kaiPrompts],
    });
    setIdeaInput('');
    onNotify('Prompt salvo na lista do K-AI.');
  };

  const handleCreateSubIntelligence = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newIntelName.trim()) return;
    const created = {
      id: `intel_${Date.now()}`,
      name: normalizeKorvilNames(newIntelName.trim()),
      focus: newIntelFocus.trim() || 'Especialidade dedicada',
      instruction:
        newIntelInst.trim() ||
        'Organizar a ideia do KORVIL mantendo separação estrita entre K-AI, K-B.D e K-O.R.',
      createdAt: Date.now(),
    };
    onChangeState({
      ...state,
      subIntelligences: [created, ...state.subIntelligences],
      selectedIntelligenceId: created.id,
    });
    setNewIntelName('');
    setNewIntelFocus('');
    setNewIntelInst('');
    setShowNewIntelForm(false);
    onNotify(`Sub-Inteligência "${created.name}" criada no K-AI.`);
  };

  const handlePassPromptToKbd = (item: SokKaiPromptItem) => {
    const built = buildLogicInKbd({
      title: item.rawIdea.slice(0, 48),
      structuredPrompt: item.structuredPrompt,
    });
    const nextPrompts = state.kaiPrompts.map((p) =>
      p.id === item.id ? { ...p, status: 'sent_kbd' as const } : p
    );
    const logicDraft = {
      id: built.kbdRecord.id,
      promptTitle: item.rawIdea.slice(0, 48),
      structuredPrompt: item.structuredPrompt,
      logicSummary: built.logicSummary,
      steps: built.steps,
      confirmed: false,
    };
    setEditedLogicText(built.logicSummary);
    onChangeState({
      ...state,
      kaiPrompts: nextPrompts,
      kbdRecords: [built.kbdRecord, built.kaiRecord, ...state.kbdRecords],
      lastLogicDraft: logicDraft,
    });
    setActiveModule('kbd');
    onNotify('Prompt salvo em pasta_kai e lógica montada no K-B.D para confirmação.');
  };

  const handleDirectPromptToKor = (item: SokKaiPromptItem) => {
    const built = buildLogicInKbd({
      title: item.rawIdea.slice(0, 48),
      structuredPrompt: item.structuredPrompt,
    });
    const draft = buildDraftInKor({
      title: item.rawIdea.slice(0, 48),
      templateId: korTemplateId,
      logicSteps: built.steps,
      targetPosition: korTargetPos,
    });
    setActiveKorDraft(draft);
    setKorCommandInput(item.rawIdea);
    onChangeState({
      ...state,
      kaiPrompts: state.kaiPrompts.map((p) =>
        p.id === item.id ? { ...p, status: 'done_kor' as const } : p
      ),
      kbdRecords: [built.kbdRecord, built.kaiRecord, ...state.kbdRecords],
      korDrafts: [draft, ...state.korDrafts],
    });
    setActiveModule('kor');
    onNotify('Rascunho gerado no K-O.R — revise e clique em Criar Definitivo para aplicar.');
  };

  // --- K-B.D Handlers ---
  const handleConfirmLogicAndSendToKor = () => {
    const draftLogic = state.lastLogicDraft;
    if (!draftLogic) return;
    const finalSummary = editedLogicText.trim() || draftLogic.logicSummary;
    const steps = [...draftLogic.steps];
    const korDraft = buildDraftInKor({
      title: draftLogic.promptTitle,
      templateId: korTemplateId,
      logicSteps: steps,
      targetPosition: korTargetPos,
    });
    setActiveKorDraft(korDraft);
    setKorCommandInput(draftLogic.promptTitle);
    onChangeState({
      ...state,
      lastLogicDraft: {
        ...draftLogic,
        logicSummary: finalSummary,
        confirmed: true,
      },
      kbdRecords: state.kbdRecords.map((r) =>
        r.id === draftLogic.id
          ? { ...r, logicSummary: finalSummary, confirmed: true, updatedAt: Date.now() }
          : r
      ),
      korDrafts: [korDraft, ...state.korDrafts],
    });
    setActiveModule('kor');
    onNotify('Lógica confirmada no K-B.D e enviada ao K-O.R!');
  };

  const handleAddKbdRecord = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newKbdTitle.trim() || !newKbdContent.trim()) return;
    const now = Date.now();
    const rec: SokKbdRecord = {
      id: `rec_${now}`,
      folder: selectedKbdFolder === 'all' ? 'pasta_kbd' : selectedKbdFolder,
      title: normalizeKorvilNames(newKbdTitle.trim()),
      content: newKbdContent.trim(),
      confirmed: true,
      createdAt: now,
      updatedAt: now,
    };
    onChangeState({
      ...state,
      kbdRecords: [rec, ...state.kbdRecords],
    });
    setNewKbdTitle('');
    setNewKbdContent('');
    onNotify(`Registro salvo em ${rec.folder}.`);
  };

  const currentSector = useMemo(
    () =>
      state.hierarchy.sectors.find((s) => s.id === selectedSectorId) || state.hierarchy.sectors[0],
    [selectedSectorId, state.hierarchy.sectors]
  );

  const currentItem = useMemo(
    () => currentSector?.items.find((i) => i.id === selectedItemId) || currentSector?.items[0],
    [currentSector, selectedItemId]
  );

  const handleAddHierarchyEntry = (e: React.FormEvent) => {
    e.preventDefault();
    const label = normalizeKorvilNames(newHierarchyLabel.trim());
    if (!label) return;
    const snap = createTrinityUndoSnapshot(state, `K-B.D adicionar ${newHierarchyLevel}: ${label}`);
    const now = Date.now();

    let nextHierarchy = { ...state.hierarchy, updatedAt: now };
    if (newHierarchyLevel === 'sector') {
      const secId = `sec_${now}`;
      nextHierarchy = {
        ...nextHierarchy,
        sectors: [...nextHierarchy.sectors, { id: secId, name: label, items: [] }],
      };
      setSelectedSectorId(secId);
    } else if (newHierarchyLevel === 'item' && currentSector) {
      const itemId = `item_${now}`;
      nextHierarchy = {
        ...nextHierarchy,
        sectors: nextHierarchy.sectors.map((s) =>
          s.id === currentSector.id
            ? { ...s, items: [...s.items, { id: itemId, name: label, services: [] }] }
            : s
        ),
      };
      setSelectedItemId(itemId);
    } else if (newHierarchyLevel === 'service' && currentSector && currentItem) {
      nextHierarchy = {
        ...nextHierarchy,
        sectors: nextHierarchy.sectors.map((s) =>
          s.id === currentSector.id
            ? {
                ...s,
                items: s.items.map((it) =>
                  it.id === currentItem.id
                    ? {
                        ...it,
                        services: [
                          ...it.services,
                          { id: `srv_${now}`, name: label, detail: 'Criado no K-B.D' },
                        ],
                      }
                    : it
                ),
              }
            : s
        ),
      };
    }

    onChangeState({
      ...state,
      hierarchy: nextHierarchy,
      undoSnapshots: [snap, ...state.undoSnapshots].slice(0, 12),
    });
    setNewHierarchyLabel('');
    onNotify(`Salvo na hierarquia K-B.D (${nextHierarchy.rootName}).`);
  };

  const handleRenameCurrentSectorOrItem = () => {
    const clean = normalizeKorvilNames(renameTargetLabel.trim());
    if (!clean || !currentSector) return;
    const snap = createTrinityUndoSnapshot(state, `Renomear em K-B.D para "${clean}"`);
    const nextHierarchy = {
      ...state.hierarchy,
      updatedAt: Date.now(),
      sectors: state.hierarchy.sectors.map((s) => {
        if (s.id !== currentSector.id) return s;
        if (currentItem) {
          return {
            ...s,
            items: s.items.map((it) => (it.id === currentItem.id ? { ...it, name: clean } : it)),
          };
        }
        return { ...s, name: clean };
      }),
    };
    onChangeState({
      ...state,
      hierarchy: nextHierarchy,
      undoSnapshots: [snap, ...state.undoSnapshots].slice(0, 12),
    });
    setRenameTargetLabel('');
    onNotify('Nome atualizado na hierarquia sem quebrar referências.');
  };

  const handleMoveItemToSector = () => {
    if (!currentSector || !currentItem || !moveTargetSectorId || moveTargetSectorId === currentSector.id) {
      return;
    }
    const snap = createTrinityUndoSnapshot(
      state,
      `Mover "${currentItem.name}" para outro setor no K-B.D`
    );
    const nextHierarchy = {
      ...state.hierarchy,
      updatedAt: Date.now(),
      sectors: state.hierarchy.sectors.map((s) => {
        if (s.id === currentSector.id) {
          return { ...s, items: s.items.filter((it) => it.id !== currentItem.id) };
        }
        if (s.id === moveTargetSectorId) {
          return { ...s, items: [...s.items, currentItem] };
        }
        return s;
      }),
    };
    onChangeState({
      ...state,
      hierarchy: nextHierarchy,
      undoSnapshots: [snap, ...state.undoSnapshots].slice(0, 12),
    });
    setSelectedSectorId(moveTargetSectorId);
    onNotify(`"${currentItem.name}" movido com referências sincronizadas.`);
  };

  // --- K-O.R Handlers ---
  const handleGenerateKorPreviewDraft = () => {
    const title = korCommandInput.trim() || state.lastLogicDraft?.promptTitle || 'Criação K-O.R';
    const steps = state.lastLogicDraft?.steps || [
      '1. Comando recebido no K-O.R',
      `2. Modelo selecionado: ${korTemplateId}`,
      '3. Rascunho editável pronto para criação definitiva.',
    ];
    const draft = buildDraftInKor({
      title,
      templateId: korTemplateId,
      logicSteps: steps,
      targetPosition: korTargetPos,
      customCode: korCustomCodeInput,
    });
    setActiveKorDraft(draft);
    onChangeState({
      ...state,
      korDrafts: [draft, ...state.korDrafts],
    });
    onNotify('Rascunho gerado no K-O.R. Só será criado definitivamente quando você clicar em Criar / Aplicar.');
  };

  const handleConfirmApplyKorDraft = () => {
    if (!activeKorDraft) return;
    const { nextState, tool, wasEvolved } = applyDynamicToolFromTrinity(state, {
      name: activeKorDraft.title,
      description: activeKorDraft.summary,
      prompt: activeKorDraft.logicSteps.join(' '),
      code: activeKorDraft.code,
      position: activeKorDraft.targetPosition,
      evolveExisting: false,
    });
    const finalized: SokKorDraft = { ...activeKorDraft, applied: true };
    setActiveKorDraft(finalized);
    onChangeState({
      ...nextState,
      korDrafts: nextState.korDrafts.map((d) => (d.id === finalized.id ? finalized : d)),
    });
    onNotify(
      wasEvolved
        ? `Ferramenta "${tool.name}" evoluída (v${tool.version}) e salva na Fonte Rascunho!`
        : `Ferramenta "${tool.name}" criada, registrada na posição "${tool.position}" e aberta na tela!`
    );
    onOpenTool(tool);
  };

  const handleTrinityUndo = () => {
    const [latest, ...rest] = state.undoSnapshots;
    if (!latest) return;
    onChangeState({
      ...state,
      dynamicTools: latest.dynamicTools,
      draftFiles: latest.draftFiles,
      hierarchy: latest.hierarchy,
      kbdRecords: latest.kbdRecords,
      undoSnapshots: rest,
    });
    onNotify(`Desfeito no K-O.R: ${latest.label}`);
  };

  // --- Brain, Master Prompt & Sequential Boxes Handlers ---
  const handleSaveActiveMasterPrompt = () => {
    onChangeState({
      ...state,
      activeMasterPrompt: activeMasterEdit.trim() || ORIGINAL_MASTER_PROMPT,
    });
    onNotify('Cópia Ativa do Prompt Mestre salva (Original intacto).');
  };

  const handleSurgicalSyncMasterLinks = () => {
    const synced = syncActiveMasterPromptSurgicalLinks(activeMasterEdit);
    setActiveMasterEdit(synced);
    onChangeState({
      ...state,
      activeMasterPrompt: synced,
    });
    onNotify('Links e repositórios sincronizados cirurgicamente na Cópia Ativa!');
  };

  const handleRunForgeChainLoop = () => {
    const ordered = [...state.memoryBoxes].sort((a, b) => a.number - b.number);
    const okCount = ordered.filter((b) => b.validated).length;
    setChainReport(
      `Forge Loop executado em sequência: ${okCount}/${ordered.length} caixinhas validadas (01 → ${String(ordered[ordered.length - 1]?.number || 1).padStart(2, '0')}). Realimentação fechada.`
    );
    onNotify('Cadeia do Prompt Mestre (Forge) executada em sequência!');
  };

  const handleApplyMemoryBox = (box: SokMemoryBox) => {
    if (box.number === 7) {
      onSpeak('Voz IA instantânea do S.O.K ativada a partir da caixinha sete.');
    }
    const { nextState, tool } = applyDynamicToolFromTrinity(state, {
      name: box.title,
      description: `Aplicado da Caixinha #${String(box.number).padStart(2, '0')} (${box.sector})`,
      prompt: box.prompt,
      code: box.code,
      position: 'tools_tab',
    });
    onChangeState(nextState);
    onNotify(`Caixinha #${String(box.number).padStart(2, '0')} aplicada no KAI APP.`);
    onOpenTool(tool);
  };

  // --- Offline Dictionary, Unified Evolution & Final Product Selector ---
  const filteredDictionaryEntries = useMemo(
    () => queryProgrammingDictionary(dictSearch),
    [dictSearch]
  );

  const selectedDictionaryEntry = useMemo(
    () =>
      PROGRAMMING_LANGUAGES_DICTIONARY.find((l) => l.id === dictSelectedLangId) ||
      filteredDictionaryEntries[0] ||
      PROGRAMMING_LANGUAGES_DICTIONARY[0],
    [dictSelectedLangId, filteredDictionaryEntries]
  );

  const selectedFinalProduct = useMemo(
    () =>
      state.finalProducts.find((p) => p.id === state.selectedFinalProductId) ||
      state.finalProducts[0] ||
      null,
    [state.finalProducts, state.selectedFinalProductId]
  );

  const handleSynthesizeInsideKai = (createAsFinalProduct: boolean) => {
    const reqText = dictBuildPrompt.trim() || `Criar rotina em ${selectedDictionaryEntry.name}`;
    const result = synthesizeCodeFromDictionary(reqText, selectedDictionaryEntry.id);
    setDictOutput({
      languageName: result.language.name,
      code: result.code,
      explanation: result.explanation,
    });

    if (createAsFinalProduct) {
      const { nextState, tool } = applyDynamicToolFromTrinity(state, {
        name: `${reqText.slice(0, 32)} (${result.language.name})`,
        description: result.explanation,
        prompt: reqText,
        code: result.code,
        position: 'tools_tab',
      });
      onChangeState(nextState);
      onNotify(
        `Criado dentro do K-AI via Dicionário Offline (${result.language.name}) e salvo em Produtos Finais!`
      );
      onOpenTool(tool);
    } else {
      onNotify(`Código sintetizado offline em ${result.language.name} sem internet.`);
    }
  };

  const handleRunEvolutionNow = () => {
    const evolved = runUnifiedEvolutionCycle(state, evolutionFocus);
    onChangeState(evolved);
    setEvolutionFocus('');
    setChainReport(
      `Inteligência de Evolução avançou a mesma versão para v${evolved.evolutionVersion}.0 unindo Voz + Dicionário (${PROGRAMMING_LANGUAGES_DICTIONARY.length} linguagens) + Evolução + ${evolved.subIntelligences.length} inteligências na Memória, Aprendizado e Execuções.`
    );
    onNotify(`Evolução Unificada v${evolved.evolutionVersion}.0 aplicada na mesma versão!`);
  };

  const handleExecuteMasterTriple = () => {
    const next = executeMasterPromptChain(state);
    onChangeState(next);
    if (onActivateVoiceStandby) {
      onActivateVoiceStandby();
    }
    setChainReport(
      'Prompt Mestre (1: Voz Kai 3 bipes · 2: Criador de Prompts · 3: Executor Core Offline) executado em sequência com sucesso!'
    );
    onNotify('Prompt Mestre (1 → 2 → 3) executado em todo o K-AI, K-B.D e Core (K-O.R)!');
  };

  const liveForgePreview = useMemo(
    () => analyzeForgeSemanticCommand(cycleTestInput || ideaInput, state),
    [cycleTestInput, ideaInput, state]
  );

  const orderedCyclePrompts = useMemo(
    () => [...(state.cyclePrompts || [])].sort((a, b) => a.order - b.order),
    [state.cyclePrompts]
  );

  const handleRunFullCycle = () => {
    const { nextState, report } = executeFullCyclePrompts(state, cycleTestInput);
    onChangeState(nextState);
    setCycleExecReport(report);
    onNotify(report);
  };

  const handleRunOrchestratorNow = (customReason?: string) => {
    const swept = runMasterOrchestratorSweep(state, {
      recognizedNames,
      reason: customReason || 'Varredura manual do Prompt Orquestrador Mestre (1 → Último)',
    });
    onChangeState(swept.nextState);
    void persistCreationFilesToSokSource(swept.generatedFiles, 'Prompt Orquestrador Mestre S.O.K');
    setCycleExecReport(swept.announcementText);
    onNotify(swept.announcementText);
  };

  const handleSaveEditedCyclePrompt = (promptId: string) => {
    if (!editingCyclePromptText.trim()) return;
    const withUpdatedPrompt = updateCyclePromptInTrinity(
      state,
      promptId,
      { prompt: editingCyclePromptText },
      recognizedNames
    );
    const swept = runMasterOrchestratorSweep(withUpdatedPrompt, {
      changedPromptId: promptId,
      recognizedNames,
      reason: 'Prompt editado em S.O.K > K-AI > Cérebro > Memória > Prompts',
    });
    onChangeState(swept.nextState);
    void persistCreationFilesToSokSource(swept.generatedFiles, 'Orquestrador Mestre (edição de prompt)');
    setEditingCyclePromptId(null);
    setEditingCyclePromptText('');
    setCycleExecReport(swept.announcementText);
    onNotify(swept.announcementText);
  };

  const handleRunAutonomousWebImport = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = webResearchQuery.trim();
    if (!q || webResearchLoading) return;
    setWebResearchLoading(true);
    try {
      const blueprint = await autonomousWebResearchAndImport(q);
      const { nextState, generatedFiles, propagationSummary } =
        registerResearchBlueprintInTrinity(state, blueprint);
      onChangeState(nextState);
      void persistCreationFilesToSokSource(generatedFiles, `Pesquisa Autônoma: ${q}`);
      setWebResearchQuery('');
      setCycleExecReport(propagationSummary);
      onNotify(`Pesquisa autônoma concluída para "${q}" e salva na memória do S.O.K!`);
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'Erro ao pesquisar e importar layout.'
      );
    } finally {
      setWebResearchLoading(false);
    }
  };

  const handleAcceptNameIntoMemory = (rawTerm: string) => {
    const rec: SokKaiInfoRecord = {
      id: `info_nome_${Date.now()}`,
      category: 'nome',
      label: `Nome Confirmado (${rawTerm})`,
      value: `${rawTerm} aceito como nome oficial na Memória do K-AI / KORVIL`,
      createdAt: Date.now(),
    };
    onChangeState({
      ...state,
      kaiInfoDatabase: [rec, ...state.kaiInfoDatabase],
    });
    onNotify(`Nome "${rawTerm}" confirmado e salvo na Memória do K-AI.`);
  };

  const handleAddKaiInfoRecord = (e: React.FormEvent) => {
    e.preventDefault();
    if (!infoLabel.trim() || !infoValue.trim()) return;
    const rec: SokKaiInfoRecord = {
      id: `info_${Date.now()}`,
      category: infoCategory,
      label: normalizeKorvilNames(infoLabel.trim()),
      value: infoValue.trim(),
      createdAt: Date.now(),
    };
    onChangeState({
      ...state,
      kaiInfoDatabase: [rec, ...state.kaiInfoDatabase],
    });
    setInfoLabel('');
    setInfoValue('');
    onNotify(`Informação "${rec.label}" salva no Banco de Informações do K-AI.`);
  };

  const handleRunCoreIntelligence = (intel: SokSubIntelligence) => {
    onChangeState({ ...state, selectedIntelligenceId: intel.id });
    if (intel.id === 'intel_voz_kai') {
      if (onActivateVoiceStandby) {
        onActivateVoiceStandby();
      } else {
        onSpeak('Inteligência de Voz do Kai ativada no Core.');
      }
      setCoreIntelReport(
        `Core executou "${intel.name}": leu palavras-chave dos 18 pontos do K-AI ("Kai") + regras do K-B.D e ativou standby contínuo com 3 bipes e digitação direta no chat.`
      );
      return;
    }
    if (intel.id === 'intel_dicionario_linguagens') {
      handleSynthesizeInsideKai(false);
      setCoreIntelReport(
        `Core leu o Dicionário de Linguagens sincronizado do K-AI/K-B.D (${PROGRAMMING_LANGUAGES_DICTIONARY.length} linguagens) e sintetizou resultado offline.`
      );
      return;
    }
    if (intel.id === 'intel_evolucao_unificada') {
      handleRunEvolutionNow();
      setCoreIntelReport(
        `Core executou Evolução Unificada conectando Memória, Aprendizado e todas as ${state.subIntelligences.length} inteligências na mesma versão.`
      );
      return;
    }
    const synced = syncCreationBackToTrinity(state, {
      title: `Execução Core · ${intel.name}`,
      prompt: intel.instruction,
      creationType: 'core_intel',
    });
    onChangeState({ ...synced, selectedIntelligenceId: intel.id });
    setCoreIntelReport(
      `Core executou "${intel.name}" com lógica do K-B.D e devolveu o registro à Memória/Prompts do K-AI.`
    );
    onNotify(`Inteligência "${intel.name}" executada no Core (K-O.R)!`);
  };

  const handleExecuteSelectedFinalProduct = (product: SokFinalProduct) => {
    if (product.actionKind === 'voice_standby') {
      if (onActivateVoiceStandby) {
        onActivateVoiceStandby();
      } else {
        onSpeak('Voz do Kai em standby contínuo ativada. Diga Kai.');
      }
      onNotify('Produto Final de Voz ativado em standby contínuo!');
      return;
    }
    if (product.actionKind === 'dictionary_builder') {
      handleSynthesizeInsideKai(false);
      return;
    }
    if (product.actionKind === 'evolution_core') {
      handleRunEvolutionNow();
      return;
    }
    const matchingTool = state.dynamicTools.find((t) => `prod_${t.id}` === product.id);
    if (matchingTool) {
      onOpenTool(matchingTool);
      onNotify(`Abrindo Produto Final "${product.name}".`);
    }
  };

  // --- Draft Source Editor ---
  const handleSelectDraftFile = (filePath: string) => {
    setSelectedDraftPath(filePath);
    const found = state.draftFiles.find((d) => d.path === filePath);
    setDraftEditorValue(found?.content || '');
  };

  const handleSaveDraftFile = () => {
    if (!selectedDraftNode) return;
    const snap = createTrinityUndoSnapshot(state, `Editar rascunho ${selectedDraftNode.path}`);
    onChangeState({
      ...state,
      draftFiles: state.draftFiles.map((df) =>
        df.path === selectedDraftNode.path
          ? { ...df, content: draftEditorValue, updatedAt: Date.now(), updatedBy: 'manual' }
          : df
      ),
      undoSnapshots: [snap, ...state.undoSnapshots].slice(0, 12),
    });
    onNotify(`Arquivo de rascunho "${selectedDraftNode.path}" atualizado (backup externo preservado).`);
  };

  const filteredKbdRecords = useMemo(() => {
    const q = kbdSearch.trim().toLowerCase();
    return state.kbdRecords.filter((r) => {
      const folderOk = selectedKbdFolder === 'all' || r.folder === selectedKbdFolder;
      const searchOk =
        !q || r.title.toLowerCase().includes(q) || r.content.toLowerCase().includes(q);
      return folderOk && searchOk;
    });
  }, [kbdSearch, selectedKbdFolder, state.kbdRecords]);

  return (
    <section className="rounded-2xl border border-blue-500/30 bg-white dark:bg-[#111827] overflow-hidden shadow-sm">
      {/* Título Trindade + Navegação Principal */}
      <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 bg-gradient-to-r from-blue-600/10 via-indigo-600/5 to-emerald-600/10 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Trindade S.O.K</span>
            </div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white mt-0.5">
              Trindade &amp; Ideias — K-AI → K-B.D → K-O.R
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              K-AI recebe e organiza ideias; K-B.D guarda em pastas e monta a lógica; K-O.R executa visual, CSS e ferramentas em tempo real.
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {state.undoSnapshots.length > 0 && (
              <button
                type="button"
                onClick={handleTrinityUndo}
                className="min-h-[36px] px-3 rounded-xl border border-amber-500/40 bg-amber-500/10 hover:bg-amber-500/20 text-amber-700 dark:text-amber-300 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Undo2 className="w-3.5 h-3.5" />
                <span>Desfazer K-O.R ({state.undoSnapshots.length})</span>
              </button>
            )}
          </div>
        </div>

        {/* Navigation Strip */}
        <div className="flex flex-wrap gap-1.5">
          {[
            { id: 'trinity' as const, label: 'Trindade (K-AI · K-B.D · K-O.R)', icon: Layers },
            { id: 'brain' as const, label: `Cérebro & Caixinhas (${state.memoryBoxes.length})`, icon: Brain },
            { id: 'draft_source' as const, label: 'Fonte Rascunho S.O.K', icon: FolderOpen },
            { id: 'prompts_19' as const, label: 'Prompts 1–19 & Lista 1–27', icon: BookOpen },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = mainTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setMainTab(tab.id)}
                className={`min-h-[36px] px-3 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                  active
                    ? 'bg-blue-600 text-white'
                    : 'bg-white/80 dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:border-blue-500/50'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* TAB 1: TRINDADE ATIVA (K-AI -> K-B.D -> K-O.R) */}
      {mainTab === 'trinity' && (
        <div className="p-4 sm:p-5 space-y-5">
          {/* 3 Clickable Trinity Module Cards (Strict Role Selector) */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <button
              type="button"
              onClick={() => setActiveModule('kai')}
              className={`p-3.5 rounded-xl border text-left transition-all cursor-pointer ${
                activeModule === 'kai'
                  ? 'border-blue-500 bg-blue-500/10 ring-1 ring-blue-500/40'
                  : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B1120] hover:border-blue-500/50'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-bold text-slate-900 dark:text-white">
                  1. K-AI (Memória · Prompts · Info · Dicionário)
                </span>
                <span className="text-[11px] font-mono text-blue-600 dark:text-blue-400">
                  {state.kaiMemory18Points.length} pts · {state.kaiPrompts.length} prompts
                </span>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                18 pontos, Prompt Mestre (1·2·3) + Prompts, Banco de Informações e Dicionário sincronizado para o K-B.D.
              </p>
            </button>

            <button
              type="button"
              onClick={() => setActiveModule('kbd')}
              className={`p-3.5 rounded-xl border text-left transition-all cursor-pointer ${
                activeModule === 'kbd'
                  ? 'border-amber-500 bg-amber-500/10 ring-1 ring-amber-500/40'
                  : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B1120] hover:border-amber-500/50'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-bold text-slate-900 dark:text-white">
                  2. K-B.D (Memória · Aprendizado · Senhas · Lógica)
                </span>
                <span className="text-[11px] font-mono text-amber-600 dark:text-amber-400">
                  {state.kbdRecords.length} reg · {state.brainLearningEntries.length} aprend.
                </span>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                Cuida da memória e aprendizado do cérebro, guarda senhas/criações e repassa lógica + dicionário ao Core.
              </p>
            </button>

            <button
              type="button"
              onClick={() => setActiveModule('kor')}
              className={`p-3.5 rounded-xl border text-left transition-all cursor-pointer ${
                activeModule === 'kor'
                  ? 'border-emerald-500 bg-emerald-500/10 ring-1 ring-emerald-500/40'
                  : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B1120] hover:border-emerald-500/50'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-bold text-slate-900 dark:text-white">
                  3. Core / K-O.R (Inteligências &amp; Execução)
                </span>
                <span className="text-[11px] font-mono text-emerald-600 dark:text-emerald-400">
                  {state.subIntelligences.length} intelig. · {state.dynamicTools.length} ferram.
                </span>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                Lista de Inteligências prontas, leitura do Dicionário, execução final no app e ciclo de retorno ao K-AI.
              </p>
            </button>
          </div>

          {/* K-AI PANEL — HIERARQUIA ESTRITA: S.O.K > K-AI > LABORATÓRIO (acima de) > CÉREBRO > MEMÓRIA > PROMPTS */}
          {activeModule === 'kai' && (
            <div className="space-y-4">
              {/* Hierarquia & Sub-Abas do K-AI (Laboratório posicionado primeiro/acima de Cérebro) */}
              <div className="p-3 rounded-xl border border-blue-500/30 bg-slate-50 dark:bg-[#0B1120] space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                  <span className="font-mono font-bold text-blue-600 dark:text-blue-400">
                    Caminho: S.O.K &gt; K-AI &gt; Laboratório &gt; Cérebro &gt; Memória &gt; Prompts
                  </span>
                  <span className="text-slate-500 dark:text-slate-400">
                    {(state.labProjects || []).length} protótipos no Laboratório · Ciclo #{state.cycleRunCount || 1} ({orderedCyclePrompts.length} prompts)
                  </span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {[
                    {
                      id: 'laboratorio' as const,
                      label: `Laboratório · Mesa 3D & Texto (${(state.labProjects || []).length})`,
                    },
                    {
                      id: 'cerebro_memoria_prompts' as const,
                      label: `Cérebro › Memória › Prompts (1 → ${orderedCyclePrompts.length})`,
                    },
                    { id: 'prompt_mestre' as const, label: 'Prompt Mestre (1·2·3) & Ideias' },
                    { id: 'info_18' as const, label: `Banco de Info & 18 Pontos (${state.kaiMemory18Points.length})` },
                    { id: 'dicionario' as const, label: `Dicionário (${PROGRAMMING_LANGUAGES_DICTIONARY.length} ling.)` },
                  ].map((sub) => (
                    <button
                      key={sub.id}
                      type="button"
                      onClick={() => setKaiSection(sub.id)}
                      className={`min-h-[32px] px-3 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                        kaiSection === sub.id
                          ? sub.id === 'laboratorio'
                            ? 'bg-cyan-600 text-white'
                            : 'bg-blue-600 text-white'
                          : 'bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      {sub.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Faixa do Laboratório sempre ancorada ACIMA do Cérebro quando o usuário está em Cérebro */}
              {kaiSection !== 'laboratorio' && (
                <div className="p-3.5 rounded-xl border border-cyan-500/35 bg-cyan-500/5 flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-cyan-700 dark:text-cyan-300 inline-flex items-center gap-1.5">
                      <FlaskConical className="w-4 h-4 shrink-0" />
                      <span>S.O.K &gt; K-AI &gt; Laboratório (Acima de Cérebro)</span>
                    </div>
                    <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5 truncate">
                      {(state.labProjects || []).length} projetos salvos · Mesa Holográfica 3D por câmera/voz + Estrutura Operacional em Texto ao Vivo.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setKaiSection('laboratorio')}
                    className="min-h-[34px] px-3.5 rounded-xl bg-cyan-600 hover:bg-cyan-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <FlaskConical className="w-3.5 h-3.5" />
                    <span>Abrir Mesa do Laboratório</span>
                  </button>
                </div>
              )}

              {/* SUB-ABA 0 (ACIMA DO CÉREBRO): S.O.K > K-AI > LABORATÓRIO */}
              {kaiSection === 'laboratorio' && (
                <KaiLaboratoryPanel
                  state={state}
                  recognizedNames={recognizedNames}
                  onChangeState={onChangeState}
                  onSendToChat={onSendToChat}
                  onSpeak={onSpeak}
                  onNotify={onNotify}
                  onSyncOrchestrator={(reason) => handleRunOrchestratorNow(reason)}
                />
              )}

              {/* SUB-ABA 1: S.O.K > K-AI > CÉREBRO > MEMÓRIA > PROMPTS (1 A 9 + AUTO-EVOLUÇÃO) */}
              {kaiSection === 'cerebro_memoria_prompts' && (
                <div className="space-y-4">
                  {/* Executor do Ciclo Completo (1 -> Último -> Reinicia ao 1) + Análise Forge */}
                  <div className="p-4 rounded-xl border border-blue-500/40 bg-blue-500/5 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <div className="text-xs font-bold text-blue-700 dark:text-blue-300 inline-flex items-center gap-1.5">
                          <RefreshCw className="w-4 h-4" />
                          <span>
                            Execução em Ciclo Contínuo (S.O.K &gt; K-AI &gt; Cérebro &gt; Memória &gt; Prompts)
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5">
                          Executa do Prompt 1 até o último da sequência (K-AI → K-B.D → K-O.R → K-AI), lê a Fonte S.O.K, ativa Forge &amp; Jarvis e registra novos prompts em ordem automática.
                        </p>
                      </div>
                      <div className="flex flex-wrap gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleRunOrchestratorNow()}
                          className="min-h-[36px] px-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
                          title="Prompt Orquestrador Mestre: relê do 1 ao último prompt e sincroniza K-AI, K-B.D e K-O.R"
                        >
                          <Zap className="w-3.5 h-3.5" />
                          <span>Orquestrar Tudo (1 → {orderedCyclePrompts.length})</span>
                        </button>
                        <button
                          type="button"
                          onClick={handleRunFullCycle}
                          className="min-h-[36px] px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
                        >
                          <Play className="w-3.5 h-3.5" />
                          <span>Executar Ciclo (1 → {orderedCyclePrompts.length} → 1)</span>
                        </button>
                      </div>
                    </div>

                    {/* Forge Test & Semantic Highlighting ("criar" highlighted in bold + verb/state disambiguation) */}
                    <div className="space-y-2">
                      <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                        Testar Reconhecimento, Normalização (Prompt 1–2) &amp; Forge (Prompt 7 — Destaque **criar**):
                      </label>
                      <input
                        type="text"
                        value={cycleTestInput}
                        onChange={(e) => setCycleTestInput(e.target.value)}
                        placeholder='Ex: "Crie alguma coisa dormindo para o criador KORVIL"'
                        className="w-full min-h-[38px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B1120] text-xs"
                      />

                      <div className="p-3 rounded-xl bg-white dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800 space-y-2 text-[11px]">
                        <div className="flex flex-wrap items-center gap-1.5 leading-relaxed">
                          <span className="font-mono text-[10px] uppercase text-indigo-600 dark:text-indigo-400 font-bold mr-1">
                            Forge Leitura:
                          </span>
                          {liveForgePreview.highlightedSegments.map((seg, idx) =>
                            seg.isCreateKeyword ? (
                              <strong
                                key={idx}
                                className="px-1.5 py-0.5 rounded bg-amber-400/25 border border-amber-500/50 text-amber-800 dark:text-amber-200 font-extrabold"
                              >
                                {seg.text}
                              </strong>
                            ) : (
                              <span key={idx} className="text-slate-800 dark:text-slate-200">
                                {seg.text}
                              </span>
                            )
                          )}
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-[11px] pt-1">
                          <div className="px-2.5 py-1.5 rounded-lg bg-slate-50 dark:bg-[#111827]">
                            <strong>Pessoa:</strong> {liveForgePreview.grammaticalPerson}
                          </div>
                          <div className="px-2.5 py-1.5 rounded-lg bg-slate-50 dark:bg-[#111827]">
                            <strong>Verbos Ação:</strong>{' '}
                            {liveForgePreview.actionVerbs.join(', ') || 'nenhum'}
                          </div>
                          <div className="px-2.5 py-1.5 rounded-lg bg-slate-50 dark:bg-[#111827]">
                            <strong>Estado/Tema vs Destino:</strong>{' '}
                            {liveForgePreview.stateOrThemeTerms.join(', ') || 'padrão'} → {liveForgePreview.recipientTarget}
                          </div>
                        </div>

                        <div className="text-slate-600 dark:text-slate-300">
                          {liveForgePreview.disambiguationNote}
                        </div>

                        {liveForgePreview.nameConfirmations.length > 0 && (
                          <div className="p-2 rounded-lg border border-amber-500/40 bg-amber-500/10 flex flex-wrap items-center justify-between gap-2">
                            <span className="text-amber-800 dark:text-amber-200 font-medium">
                              Prompt 1 (Nome não reconhecido): {liveForgePreview.nameConfirmations.map((n) => `${n.rawTerm} (${n.suggestion})`).join(' · ')}
                            </span>
                            <div className="flex flex-wrap gap-1">
                              {liveForgePreview.nameConfirmations.map((nc) => (
                                <button
                                  key={nc.rawTerm}
                                  type="button"
                                  onClick={() => handleAcceptNameIntoMemory(nc.rawTerm)}
                                  className="px-2 py-1 rounded bg-amber-600 text-white text-[10px] font-semibold cursor-pointer"
                                >
                                  Aceitar &ldquo;{nc.rawTerm}&rdquo; como novo nome
                                </button>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    </div>

                    {cycleExecReport && (
                      <div className="px-3 py-2 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-xs text-emerald-700 dark:text-emerald-300">
                        {cycleExecReport}
                      </div>
                    )}
                  </div>

                  {/* LISTA RIGOROSA EM ORDEM SEQUENCIAL (1 ATÉ O ÚLTIMO) */}
                  <div className="space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900 dark:text-white">
                        Prompts Salvos em Ordem Sequencial (1 até {orderedCyclePrompts.length})
                      </h3>
                      <span className="text-[11px] text-slate-500 dark:text-slate-400">
                        1–9 Núcleo do Ciclo · 10+ Auto-gerados pela Evolução
                      </span>
                    </div>

                    <div className="space-y-2.5 max-h-[540px] overflow-y-auto pr-1">
                      {orderedCyclePrompts.map((cp) => (
                        <div
                          key={cp.id}
                          className={`p-3.5 rounded-xl border space-y-2 ${
                            cp.autoGenerated
                              ? 'border-emerald-500/40 bg-emerald-500/5'
                              : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B1120]'
                          }`}
                        >
                          <div className="flex flex-wrap items-start justify-between gap-2">
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="px-2 py-0.5 rounded-md bg-blue-600 text-white font-mono text-[10px] font-bold">
                                  #{String(cp.order).padStart(2, '0')}
                                </span>
                                <span className="text-[10px] font-mono text-emerald-600 dark:text-emerald-400">
                                  {cp.roleFlow}
                                </span>
                                {cp.autoGenerated && (
                                  <span className="text-[10px] font-semibold text-emerald-700 dark:text-emerald-300">
                                    [Auto-Evolução]
                                  </span>
                                )}
                              </div>
                              <h4 className="text-xs font-bold text-slate-900 dark:text-white mt-1">
                                {cp.title}
                              </h4>
                            </div>

                            <div className="flex items-center gap-1.5 shrink-0">
                              <span className="text-[10px] font-mono text-slate-400">
                                {cp.executionsCount}x
                              </span>
                              <button
                                type="button"
                                onClick={() => {
                                  if (editingCyclePromptId === cp.id) {
                                    setEditingCyclePromptId(null);
                                    setEditingCyclePromptText('');
                                  } else {
                                    setEditingCyclePromptId(cp.id);
                                    setEditingCyclePromptText(cp.prompt);
                                  }
                                }}
                                className="min-h-[28px] px-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111827] text-[10px] font-medium inline-flex items-center gap-1 cursor-pointer"
                              >
                                <Edit3 className="w-3 h-3" />
                                <span>{editingCyclePromptId === cp.id ? 'Cancelar' : 'Editar'}</span>
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  copyText(
                                    cp.id,
                                    cp.subItems ? `${cp.prompt}\n${cp.subItems.join('\n')}` : cp.prompt
                                  )
                                }
                                className="min-h-[28px] px-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111827] text-[10px] font-medium cursor-pointer"
                              >
                                {copiedId === cp.id ? 'Copiado' : 'Copiar'}
                              </button>
                              <button
                                type="button"
                                onClick={() => onSendToChat(cp.prompt)}
                                className="min-h-[28px] px-2.5 rounded-lg bg-blue-600 text-white text-[10px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                              >
                                <Send className="w-3 h-3" />
                                <span>Executar no Chat</span>
                              </button>
                            </div>
                          </div>

                          {editingCyclePromptId === cp.id ? (
                            <div className="space-y-2 pt-1">
                              <textarea
                                rows={3}
                                value={editingCyclePromptText}
                                onChange={(e) => setEditingCyclePromptText(e.target.value)}
                                className="w-full p-2.5 rounded-xl border border-blue-500/50 bg-white dark:bg-[#111827] text-[11px] text-slate-900 dark:text-slate-100"
                              />
                              <div className="flex justify-end">
                                <button
                                  type="button"
                                  onClick={() => handleSaveEditedCyclePrompt(cp.id)}
                                  className="min-h-[30px] px-3 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                                >
                                  <Save className="w-3 h-3" />
                                  <span>Salvar &amp; Reconstruir via Orquestrador</span>
                                </button>
                              </div>
                            </div>
                          ) : (
                            <p className="text-[11px] text-slate-700 dark:text-slate-300 leading-relaxed">
                              {cp.prompt}
                            </p>
                          )}

                          {cp.subItems && cp.subItems.length > 0 && (
                            <ul className="space-y-1 pl-3 border-l-2 border-blue-500/40 text-[11px] text-slate-600 dark:text-slate-300">
                              {cp.subItems.map((sub, i) => (
                                <li key={i}>{sub}</li>
                              ))}
                            </ul>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* AUTONOMIA WEB — PESQUISA & IMPORTAÇÃO DE LAYOUTS SEM PRINT */}
                  <div className="p-4 rounded-xl border border-cyan-500/35 bg-cyan-500/5 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <div className="text-xs font-bold text-cyan-700 dark:text-cyan-300 inline-flex items-center gap-1.5">
                          <Globe className="w-4 h-4" />
                          <span>Pesquisa Autônoma &amp; Importação de Layouts na Internet (Sem Print)</span>
                        </div>
                        <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5">
                          Pesquisa sozinho na internet (tema ou URL), mapeia menus laterais, botões e ferramentas estilo Smart TV e salva direto na Fonte S.O.K e na Memória.
                        </p>
                      </div>
                    </div>

                    <form onSubmit={(e) => void handleRunAutonomousWebImport(e)} className="flex flex-col sm:flex-row gap-2">
                      <input
                        type="text"
                        value={webResearchQuery}
                        onChange={(e) => setWebResearchQuery(e.target.value)}
                        placeholder='Ex: "interface smart tv assistente", "https://..." ou "dashboard streaming"'
                        className="flex-1 min-h-[38px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B1120] text-xs"
                      />
                      <button
                        type="submit"
                        disabled={webResearchLoading}
                        className="min-h-[38px] px-4 rounded-xl bg-cyan-600 hover:bg-cyan-700 disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
                      >
                        <Globe className="w-3.5 h-3.5" />
                        <span>{webResearchLoading ? 'Pesquisando...' : 'Pesquisar & Propagar'}</span>
                      </button>
                    </form>

                    {(state.researchBlueprints || []).length > 0 && (
                      <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                        {(state.researchBlueprints || []).map((bp) => (
                          <div
                            key={bp.id}
                            className="p-3 rounded-xl bg-white dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800 text-[11px] space-y-1.5"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <strong className="text-slate-900 dark:text-white">{bp.query}</strong>
                              <button
                                type="button"
                                onClick={() =>
                                  onSendToChat(
                                    `Replique e evolua o sistema completo estilo TV baseado em "${bp.query}" com menus (${bp.sidebarItems.join(', ')}), botões (${bp.buttons.join(', ')}) e ferramentas (${bp.toolsToReplicate.join(', ')}).`
                                  )
                                }
                                className="px-2.5 py-1 rounded-lg bg-cyan-600 text-white text-[10px] font-semibold cursor-pointer"
                              >
                                Replicar no Chat
                              </button>
                            </div>
                            <p className="text-slate-600 dark:text-slate-300">{bp.memorySummary}</p>
                            <div className="flex flex-wrap gap-1.5 text-[10px] text-cyan-700 dark:text-cyan-300">
                              <span>Menus: {bp.sidebarItems.join(' · ')}</span>
                              <span>| Ferramentas: {bp.toolsToReplicate.join(' · ')}</span>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* JARVIS — INTELIGÊNCIA EVOLUTIVA DO CÉREBRO (PROMPT 9) */}
                  <div className="p-4 rounded-xl border border-indigo-500/35 bg-indigo-500/5 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-indigo-700 dark:text-indigo-300 inline-flex items-center gap-1.5">
                        <Brain className="w-4 h-4" />
                        <span>Jarvis · Inteligência Evolutiva do Cérebro ({(state.jarvisGuidance || []).length} frentes)</span>
                      </span>
                      <span className="text-[10px] font-mono text-indigo-600 dark:text-indigo-400">
                        Automação · Autonomia · Orientação · Conversa · Ensino
                      </span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-60 overflow-y-auto pr-1">
                      {(state.jarvisGuidance || []).map((jg) => (
                        <div
                          key={jg.id}
                          className="p-2.5 rounded-lg bg-white dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800 text-[11px] space-y-1"
                        >
                          <div className="font-bold text-slate-900 dark:text-white flex items-center justify-between gap-1">
                            <span>{jg.title}</span>
                            <span className="text-[10px] font-mono uppercase text-indigo-500">{jg.front}</span>
                          </div>
                          <p className="text-slate-600 dark:text-slate-300 leading-snug">{jg.message}</p>
                          {jg.gapDetected && (
                            <div className="text-[10px] text-amber-600 dark:text-amber-400">
                              Diagnóstico: {jg.gapDetected}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* SUB-ABA 2: PROMPT MESTRE (1, 2, 3) & IDEIAS */}
              {kaiSection === 'prompt_mestre' && (
                <div className="space-y-4">
                  {/* PROMPTS: PROMPT MESTRE (1, 2, 3) + EXECUTAR TODOS + LISTA DE PROMPTS */}
                  <div className="p-4 rounded-xl border border-blue-500/40 bg-blue-500/5 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <div className="text-xs font-bold text-blue-700 dark:text-blue-300 inline-flex items-center gap-1.5">
                          <Sparkles className="w-4 h-4" />
                          <span>Prompts · Prompt Mestre (1: Voz Kai · 2: Criador · 3: Executor Real)</span>
                        </div>
                        <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5">
                          Ao executar o Prompt Mestre, ele roda os 3 prompts em sequência (K-AI → K-B.D → Core) e salva automaticamente cada criação na lista Prompts abaixo.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={handleExecuteMasterTriple}
                        className="min-h-[34px] px-3.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Play className="w-3.5 h-3.5" />
                        <span>Executar Prompt Mestre (1 → 2 → 3)</span>
                      </button>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
                      {(state.masterPromptsTriple || []).map((mp) => (
                        <div
                          key={mp.id}
                          className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1120] space-y-1.5 text-xs"
                        >
                          <div className="text-[10px] font-mono font-bold text-blue-600 dark:text-blue-400">
                            PROMPT MESTRE #{mp.order}
                          </div>
                          <div className="font-bold text-slate-900 dark:text-white leading-snug">
                            {mp.title}
                          </div>
                          <div className="text-[10px] font-medium text-emerald-600 dark:text-emerald-400">
                            {mp.role}
                          </div>
                          <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-snug">
                            {mp.prompt}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Registrar Ideia & Salvar Prompt */}
                  <form onSubmit={handleSaveKaiPrompt} className="space-y-2">
                    <label className="block text-xs font-semibold text-slate-800 dark:text-slate-200">
                      Captar Ideia no K-AI e Salvar em Prompts (passa ao K-B.D → Core):
                    </label>
                    <div className="flex flex-col sm:flex-row gap-2">
                      <input
                        type="text"
                        value={ideaInput}
                        onChange={(e) => setIdeaInput(e.target.value)}
                        placeholder="Descreva sua ideia ou criação (ex: editor de vídeos, ferramenta)..."
                        className="flex-1 min-w-0 min-h-[42px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B1120] text-sm"
                      />
                      <button
                        type="submit"
                        className="min-h-[42px] px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
                      >
                        <Save className="w-4 h-4" />
                        <span>Salvar em Prompts</span>
                      </button>
                    </div>
                  </form>

                  {/* Lista de Prompts Salvos no K-AI */}
                  <div className="space-y-2">
                    <div className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                      Prompts — Lista de Ideias &amp; Criações ({state.kaiPrompts.length})
                    </div>
                    <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                      {state.kaiPrompts.map((p) => (
                        <div
                          key={p.id}
                          className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B1120] space-y-2"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <div className="text-xs font-semibold text-slate-900 dark:text-white">
                                {p.rawIdea}
                              </div>
                              <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                                {p.structuredPrompt}
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() =>
                                onChangeState({
                                  ...state,
                                  kaiPrompts: state.kaiPrompts.filter((x) => x.id !== p.id),
                                })
                              }
                              className="text-slate-400 hover:text-red-500 p-1 cursor-pointer shrink-0"
                              title="Excluir prompt"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                          <div className="flex flex-wrap gap-1.5">
                            <button
                              type="button"
                              onClick={() => onSendToChat(p.structuredPrompt)}
                              className="min-h-[32px] px-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Send className="w-3 h-3" />
                              <span>Enviar Direto</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handlePassPromptToKbd(p)}
                              className="min-h-[32px] px-2.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Database className="w-3 h-3" />
                              <span>Passar p/ K-B.D</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDirectPromptToKor(p)}
                              className="min-h-[32px] px-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Play className="w-3 h-3" />
                              <span>Gerar no Core</span>
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* SUB-ABA 3: BANCO DE DADOS DE INFORMAÇÕES + 18 PONTOS */}
              {kaiSection === 'info_18' && (
                <div className="space-y-4">
                  <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B1120] space-y-3">
                    <div className="text-xs font-bold text-slate-900 dark:text-white inline-flex items-center gap-1.5">
                      <Database className="w-4 h-4 text-blue-600" />
                      <span>Banco de Dados de Informações K-AI ({state.kaiInfoDatabase.length} registros)</span>
                    </div>
                    <form onSubmit={handleAddKaiInfoRecord} className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                      <select
                        value={infoCategory}
                        onChange={(e) => setInfoCategory(e.target.value as SokKaiInfoRecord['category'])}
                        className="min-h-[34px] px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111827] text-xs"
                      >
                        <option value="nome">Nome</option>
                        <option value="documento">Documento</option>
                        <option value="preferencia">Preferência</option>
                        <option value="credencial">Credencial/Ref</option>
                        <option value="criacao">Criação</option>
                      </select>
                      <input
                        type="text"
                        value={infoLabel}
                        onChange={(e) => setInfoLabel(e.target.value)}
                        placeholder="Título / Nome do dado..."
                        className="min-h-[34px] px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111827] text-xs"
                      />
                      <input
                        type="text"
                        value={infoValue}
                        onChange={(e) => setInfoValue(e.target.value)}
                        placeholder="Informação / Documento / Valor..."
                        className="min-h-[34px] px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111827] text-xs"
                      />
                      <button
                        type="submit"
                        className="min-h-[34px] px-3 rounded-lg bg-blue-600 text-white text-xs font-semibold cursor-pointer"
                      >
                        Salvar Informação
                      </button>
                    </form>
                    <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
                      {state.kaiInfoDatabase.map((info) => (
                        <div
                          key={info.id}
                          className="px-3 py-2 rounded-lg bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 text-xs flex items-start justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <span className="font-mono text-[10px] uppercase text-blue-600 dark:text-blue-400 mr-2">
                              [{info.category}]
                            </span>
                            <span className="font-semibold text-slate-900 dark:text-white">{info.label}:</span>{' '}
                            <span className="text-slate-600 dark:text-slate-300">{info.value}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B1120] space-y-2">
                    <div className="text-xs font-bold text-slate-900 dark:text-white">
                      Memória do K-AI — 18 Pontos Estruturados ({state.kaiMemory18Points.length})
                    </div>
                    <div className="space-y-1.5 max-h-60 overflow-y-auto pr-1">
                      {state.kaiMemory18Points.map((pt) => (
                        <div
                          key={pt.number}
                          className="p-2 rounded-lg bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 text-[11px]"
                        >
                          <div className="font-semibold text-slate-900 dark:text-white">
                            {String(pt.number).padStart(2, '0')}. {pt.title}
                          </div>
                          <div className="text-slate-500 dark:text-slate-400 mt-0.5">{pt.detail}</div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* SUB-ABA 4: DICIONÁRIO TEMPO ZERO SINCRONIZADO */}
              {kaiSection === 'dicionario' && (
                <div className="p-4 rounded-xl border border-amber-500/30 bg-amber-500/5 space-y-2">
                  <div className="text-xs font-bold text-amber-700 dark:text-amber-300">
                    Tempo Zero · Dicionário de Linguagens no K-AI ({PROGRAMMING_LANGUAGES_DICTIONARY.length} linguagens → K-B.D → Core)
                  </div>
                  <p className="text-[11px] text-slate-600 dark:text-slate-300">
                    Sincronizado em tempo zero do K-AI para o K-B.D e lido prioritariamente pelo Core (K-O.R) para criar e se automatizar offline.
                  </p>
                  <div className="flex flex-wrap gap-1.5 max-h-60 overflow-y-auto">
                    {PROGRAMMING_LANGUAGES_DICTIONARY.map((lang) => (
                      <span
                        key={lang.id}
                        className="px-2 py-1 rounded-lg bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-700 text-[11px] font-medium text-slate-800 dark:text-slate-200"
                      >
                        {lang.name} (.{lang.fileExt})
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* K-B.D PANEL */}
          {activeModule === 'kbd' && (
            <div className="space-y-5">
              {/* Resumo Curto da Lógica para Confirmação antes do K-O.R */}
              {state.lastLogicDraft && (
                <div className="p-4 rounded-xl border border-amber-500/40 bg-amber-500/10 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-amber-800 dark:text-amber-200">
                      Resumo Curto da Lógica K-B.D (Confirmar &amp; Ajustar antes do K-O.R)
                    </span>
                    <span className="text-[11px] font-mono text-amber-700 dark:text-amber-300">
                      {state.lastLogicDraft.confirmed ? 'Confirmada' : 'Aguardando confirmação'}
                    </span>
                  </div>
                  <textarea
                    rows={3}
                    value={editedLogicText}
                    onChange={(e) => setEditedLogicText(e.target.value)}
                    className="w-full rounded-xl border border-amber-500/30 bg-white dark:bg-[#0B1120] p-2.5 text-xs text-slate-900 dark:text-slate-100"
                  />
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[11px] text-slate-600 dark:text-slate-400">
                      Você pode ajustar a lógica acima antes de liberar para execução no K-O.R.
                    </span>
                    <button
                      type="button"
                      onClick={handleConfirmLogicAndSendToKor}
                      className="min-h-[36px] px-3.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <ArrowRight className="w-3.5 h-3.5" />
                      <span>Confirmar Lógica e Avançar ao K-O.R</span>
                    </button>
                  </div>
                </div>
              )}

              {/* Pastas Isoladas do K-B.D + Botão Chaves de API */}
              <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B1120] space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-xs font-semibold text-slate-900 dark:text-white inline-flex items-center gap-1.5">
                    <Database className="w-4 h-4 text-amber-500" />
                    <span>Banco de Dados em Pastas Separadas + Consulta</span>
                  </div>
                  <button
                    type="button"
                    onClick={onScrollToVault}
                    className="min-h-[30px] px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111827] text-[11px] font-medium text-blue-600 dark:text-blue-400 cursor-pointer"
                  >
                    Configurar Chaves &amp; APIs no Cofre →
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  {[
                    { id: 'all' as const, label: 'Todas Pastas' },
                    { id: 'pasta_kai' as const, label: 'Pasta K-AI' },
                    { id: 'pasta_kbd' as const, label: 'Pasta K-B.D' },
                    { id: 'pasta_kor' as const, label: 'Pasta K-O.R' },
                  ].map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setSelectedKbdFolder(f.id)}
                      className={`min-h-[32px] px-2.5 rounded-lg text-xs font-medium cursor-pointer ${
                        selectedKbdFolder === f.id
                          ? 'bg-amber-600 text-white'
                          : 'bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                  <input
                    type="search"
                    value={kbdSearch}
                    onChange={(e) => setKbdSearch(e.target.value)}
                    placeholder="Consultar no K-B.D..."
                    className="flex-1 min-w-[140px] min-h-[32px] px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111827] text-xs"
                  />
                </div>

                <form onSubmit={handleAddKbdRecord} className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <input
                    type="text"
                    value={newKbdTitle}
                    onChange={(e) => setNewKbdTitle(e.target.value)}
                    placeholder="Título do registro / dado"
                    className="min-h-[36px] px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111827] text-xs"
                  />
                  <input
                    type="text"
                    value={newKbdContent}
                    onChange={(e) => setNewKbdContent(e.target.value)}
                    placeholder="Lógica, informação ou regra para salvar"
                    className="min-h-[36px] px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111827] text-xs"
                  />
                  <button
                    type="submit"
                    className="min-h-[36px] px-3 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold cursor-pointer"
                  >
                    Salvar no K-B.D
                  </button>
                </form>

                <div className="divide-y divide-slate-200 dark:divide-slate-800 max-h-48 overflow-y-auto rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827]">
                  {filteredKbdRecords.map((rec) => (
                    <div key={rec.id} className="px-3 py-2 text-xs flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-amber-600 dark:text-amber-400 mr-2">
                          {rec.folder}
                        </span>
                        <span className="font-semibold text-slate-900 dark:text-white">{rec.title}</span>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 break-words">
                          {rec.content}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Estrutura Hierárquica Editável (Coreview -> Setores -> Itens -> Serviços) */}
              <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B1120] space-y-3">
                <div className="text-xs font-semibold text-slate-900 dark:text-white">
                  Hierarquia Editável K-B.D: {state.hierarchy.rootName} → Setores → Itens → Serviços
                </div>

                {/* Botões de Setores */}
                <div className="flex flex-wrap gap-1.5">
                  {state.hierarchy.sectors.map((sec) => (
                    <button
                      key={sec.id}
                      type="button"
                      onClick={() => {
                        setSelectedSectorId(sec.id);
                        setSelectedItemId(sec.items[0]?.id || '');
                      }}
                      className={`min-h-[32px] px-3 rounded-lg text-xs font-semibold cursor-pointer ${
                        currentSector?.id === sec.id
                          ? 'bg-blue-600 text-white'
                          : 'bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                      }`}
                    >
                      {sec.name} ({sec.items.length})
                    </button>
                  ))}
                </div>

                {/* Formulários e Seletores em Níveis */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <label className="text-[11px] font-medium text-slate-500">
                      Itens do setor &ldquo;{currentSector?.name}&rdquo;
                    </label>
                    <select
                      value={currentItem?.id || ''}
                      onChange={(e) => setSelectedItemId(e.target.value)}
                      className="w-full min-h-[36px] px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111827] text-xs"
                    >
                      {(currentSector?.items || []).map((it) => (
                        <option key={it.id} value={it.id}>
                          {it.name} ({it.services.length} serviços)
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-[11px] font-medium text-slate-500">
                      Serviços de &ldquo;{currentItem?.name || 'Selecione um item'}&rdquo;
                    </label>
                    <div className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111827] p-2 space-y-1 max-h-28 overflow-y-auto text-xs">
                      {(currentItem?.services || []).length === 0 ? (
                        <span className="text-slate-400">Nenhum serviço neste item.</span>
                      ) : (
                        currentItem!.services.map((srv) => (
                          <div key={srv.id} className="flex items-center justify-between gap-2">
                            <span className="font-medium text-slate-800 dark:text-slate-100">
                              {srv.name}
                            </span>
                            <span className="text-[11px] text-slate-500 truncate">{srv.detail}</span>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                </div>

                {/* Adicionar / Renomear / Mover */}
                <form onSubmit={handleAddHierarchyEntry} className="flex flex-wrap gap-2">
                  <select
                    value={newHierarchyLevel}
                    onChange={(e) =>
                      setNewHierarchyLevel(e.target.value as 'sector' | 'item' | 'service')
                    }
                    className="min-h-[36px] px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111827] text-xs"
                  >
                    <option value="sector">Novo Setor</option>
                    <option value="item">Novo Item no Setor</option>
                    <option value="service">Novo Serviço no Item</option>
                  </select>
                  <input
                    type="text"
                    value={newHierarchyLabel}
                    onChange={(e) => setNewHierarchyLabel(e.target.value)}
                    placeholder="Nome do novo elemento..."
                    className="flex-1 min-w-[160px] min-h-[36px] px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111827] text-xs"
                  />
                  <button
                    type="submit"
                    className="min-h-[36px] px-3 rounded-lg bg-blue-600 text-white text-xs font-semibold cursor-pointer"
                  >
                    Adicionar &amp; Salvar
                  </button>
                </form>

                <div className="flex flex-wrap gap-2 pt-1">
                  <input
                    type="text"
                    value={renameTargetLabel}
                    onChange={(e) => setRenameTargetLabel(e.target.value)}
                    placeholder={`Renomear "${currentItem?.name || currentSector?.name || ''}"`}
                    className="flex-1 min-w-[160px] min-h-[34px] px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111827] text-xs"
                  />
                  <button
                    type="button"
                    onClick={handleRenameCurrentSectorOrItem}
                    className="min-h-[34px] px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111827] text-xs font-medium cursor-pointer"
                  >
                    Renomear
                  </button>
                  {state.hierarchy.sectors.length > 1 && currentItem && (
                    <>
                      <select
                        value={moveTargetSectorId}
                        onChange={(e) => setMoveTargetSectorId(e.target.value)}
                        className="min-h-[34px] px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111827] text-xs"
                      >
                        <option value="">Mover item para...</option>
                        {state.hierarchy.sectors
                          .filter((s) => s.id !== currentSector?.id)
                          .map((s) => (
                            <option key={s.id} value={s.id}>
                              {s.name}
                            </option>
                          ))}
                      </select>
                      <button
                        type="button"
                        onClick={handleMoveItemToSector}
                        className="min-h-[34px] px-3 rounded-lg bg-slate-800 text-white text-xs font-medium cursor-pointer"
                      >
                        Mover
                      </button>
                    </>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* K-O.R / CORE PANEL — INTELIGÊNCIAS EM LISTA + DICIONÁRIO EXECUTÁVEL + RESULTADO FINAL */}
          {activeModule === 'kor' && (
            <div className="space-y-4">
              {/* Lista de Inteligências no Core (tiradas do K-AI e prontas no Core com lógica do K-B.D + Memória do K-AI) */}
              <div className="p-4 rounded-xl border border-emerald-500/40 bg-emerald-500/5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-xs font-bold text-emerald-700 dark:text-emerald-300 inline-flex items-center gap-1.5">
                      <Cpu className="w-4 h-4" />
                      <span>Inteligências Prontas no Core / K-O.R ({state.subIntelligences.length})</span>
                    </div>
                    <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5">
                      Lê as palavras-chave da Memória do K-AI + dados/lógica do K-B.D + Dicionário ({PROGRAMMING_LANGUAGES_DICTIONARY.length} linguagens) e executa direto no Core, devolvendo ao K-AI.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowNewIntelForm((v) => !v)}
                    className="min-h-[32px] px-2.5 rounded-lg border border-emerald-500/40 bg-white dark:bg-[#111827] text-xs font-medium inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5 text-emerald-600" />
                    <span>Nova Inteligência no Core</span>
                  </button>
                </div>

                {showNewIntelForm && (
                  <form onSubmit={handleCreateSubIntelligence} className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1">
                    <input
                      type="text"
                      value={newIntelName}
                      onChange={(e) => setNewIntelName(e.target.value)}
                      placeholder="Nome (ex: Inteligência de Vídeo)"
                      className="min-h-[36px] px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111827] text-xs"
                    />
                    <input
                      type="text"
                      value={newIntelFocus}
                      onChange={(e) => setNewIntelFocus(e.target.value)}
                      placeholder="Escopo de execução no Core"
                      className="min-h-[36px] px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111827] text-xs"
                    />
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={newIntelInst}
                        onChange={(e) => setNewIntelInst(e.target.value)}
                        placeholder="Lógica do K-B.D / instrução"
                        className="flex-1 min-w-0 min-h-[36px] px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111827] text-xs"
                      />
                      <button
                        type="submit"
                        className="min-h-[36px] px-3 rounded-lg bg-emerald-600 text-white text-xs font-semibold cursor-pointer shrink-0"
                      >
                        Salvar no Core
                      </button>
                    </div>
                  </form>
                )}

                <div className="divide-y divide-slate-200 dark:divide-slate-800 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1120]">
                  {state.subIntelligences.map((intel) => {
                    const active = intel.id === state.selectedIntelligenceId;
                    return (
                      <div
                        key={intel.id}
                        className="px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                      >
                        <div className="min-w-0">
                          <div className="font-bold text-slate-900 dark:text-white inline-flex items-center gap-1.5">
                            <span>{intel.name}</span>
                            {active && (
                              <span className="text-[10px] font-mono text-emerald-600 dark:text-emerald-400">
                                [Ativa no Core]
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                            {intel.focus}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleRunCoreIntelligence(intel)}
                          className="min-h-[32px] px-3 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer shrink-0"
                        >
                          <Play className="w-3 h-3" />
                          <span>Executar no Core</span>
                        </button>
                      </div>
                    );
                  })}
                </div>

                {coreIntelReport && (
                  <div className="px-3 py-2 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-[11px] text-emerald-700 dark:text-emerald-300">
                    {coreIntelReport}
                  </div>
                )}
              </div>

              {/* Templates de Formato & Posição */}
              <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B1120] space-y-3">
                <div className="text-xs font-semibold text-slate-900 dark:text-white inline-flex items-center gap-1.5">
                  <Wrench className="w-4 h-4 text-emerald-500" />
                  <span>Modelos de Formato, CSS &amp; Destino no KAI APP (Core / K-O.R)</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-5 gap-2">
                  {KOR_FORMAT_TEMPLATES.map((tpl) => {
                    const active = korTemplateId === tpl.id;
                    return (
                      <button
                        key={tpl.id}
                        type="button"
                        onClick={() => setKorTemplateId(tpl.id)}
                        className={`p-2.5 rounded-xl border text-left text-xs transition-colors cursor-pointer ${
                          active
                            ? 'border-emerald-500 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                            : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111827] text-slate-700 dark:text-slate-300'
                        }`}
                      >
                        <div className="font-semibold">{tpl.label}</div>
                        <div className="text-[10px] opacity-80 mt-0.5 line-clamp-2">
                          {tpl.description}
                        </div>
                      </button>
                    );
                  })}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={korCommandInput}
                    onChange={(e) => setKorCommandInput(e.target.value)}
                    placeholder="Comando direto, nome da ferramenta ou título..."
                    className="min-h-[38px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111827] text-xs"
                  />
                  <select
                    value={korTargetPos}
                    onChange={(e) => setKorTargetPos(e.target.value as SokToolPosition)}
                    className="min-h-[38px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111827] text-xs"
                  >
                    <option value="tools_tab">Destino Padrão: Aba Ferramentas KAI</option>
                    <option value="topbar">Posicionar Botão no Topo (TopBar)</option>
                    <option value="composer">Posicionar Botão na Barra do Chat</option>
                    <option value="sidebar">Posicionar Botão no Menu Lateral</option>
                  </select>
                </div>

                <textarea
                  rows={3}
                  value={korCustomCodeInput}
                  onChange={(e) => setKorCustomCodeInput(e.target.value)}
                  placeholder="Cole código pronto, regras CSS ou deixe em branco para o K-O.R usar o modelo selecionado..."
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111827] p-2.5 text-xs font-mono"
                />

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={handleGenerateKorPreviewDraft}
                    className="min-h-[38px] px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Code2 className="w-4 h-4" />
                    <span>Gerar Resumo &amp; Rascunho Editável</span>
                  </button>
                </div>
              </div>

              {/* Rascunho Editável do K-O.R — só cria definitivamente ao aprovar */}
              {activeKorDraft && (
                <div className="p-4 rounded-xl border border-emerald-500/40 bg-emerald-500/5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="text-xs font-bold text-emerald-700 dark:text-emerald-300">
                        Rascunho K-O.R — {activeKorDraft.title}
                      </div>
                      <p className="text-[11px] text-slate-600 dark:text-slate-400">
                        {activeKorDraft.summary}
                      </p>
                    </div>
                    <span className="text-[11px] font-mono text-emerald-600 dark:text-emerald-400">
                      {activeKorDraft.applied ? 'Aplicado em tempo real' : 'Rascunho editável'}
                    </span>
                  </div>

                  <textarea
                    rows={6}
                    value={activeKorDraft.code}
                    onChange={(e) =>
                      setActiveKorDraft((prev) =>
                        prev ? { ...prev, code: e.target.value, applied: false } : prev
                      )
                    }
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-[#090D16] text-slate-100 p-3 text-xs font-mono"
                  />

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={handleConfirmApplyKorDraft}
                      className="min-h-[40px] px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      <span>Criar / Aplicar Definitivo no KAI APP &amp; Rascunho S.O.K</span>
                    </button>
                    {state.undoSnapshots.length > 0 && (
                      <button
                        type="button"
                        onClick={handleTrinityUndo}
                        className="min-h-[40px] px-3.5 rounded-xl border border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>Voltar / Desfazer</span>
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: CÉREBRO (MEMÓRIA · APRENDIZADO · EXECUÇÕES · PRODUTOS FINAIS · DICIONÁRIO · EVOLUÇÃO) */}
      {mainTab === 'brain' && (
        <div className="p-4 sm:p-5 space-y-6">
          {/* Loop Contínuo Principal + Evolução Unificada */}
          <div className="p-4 rounded-xl border border-blue-500/30 bg-gradient-to-r from-blue-600/10 via-indigo-600/5 to-emerald-600/10 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-bold text-slate-900 dark:text-white inline-flex items-center gap-1.5">
                <Zap className="w-4 h-4 text-blue-600" />
                <span>
                  Cérebro S.O.K · Versão Única Evolutiva v{state.evolutionVersion || 1}.0 ({state.subIntelligences.length} inteligências unidas)
                </span>
              </span>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleRunEvolutionNow}
                  className="min-h-[34px] px-3 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Unir &amp; Evoluir Versão</span>
                </button>
                <button
                  type="button"
                  onClick={handleRunForgeChainLoop}
                  className="min-h-[34px] px-3 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Play className="w-3.5 h-3.5" />
                  <span>Cadeia Forge (01 → {String(state.memoryBoxes.length).padStart(2, '0')})</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-[11px]">
              <div className="p-2.5 rounded-lg bg-white/80 dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800">
                <div className="font-bold text-blue-600 dark:text-blue-400">1. Inteligência de Voz</div>
                <div className="text-slate-600 dark:text-slate-300 mt-0.5">
                  Standby contínuo · &ldquo;Kai&rdquo; toca 3 bipes, responde e executa ao pausar.
                </div>
              </div>
              <div className="p-2.5 rounded-lg bg-white/80 dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800">
                <div className="font-bold text-amber-600 dark:text-amber-400">2. Dicionário de Linguagens</div>
                <div className="text-slate-600 dark:text-slate-300 mt-0.5">
                  {PROGRAMMING_LANGUAGES_DICTIONARY.length} linguagens offline lidas dentro do K-AI sem internet.
                </div>
              </div>
              <div className="p-2.5 rounded-lg bg-white/80 dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800">
                <div className="font-bold text-emerald-600 dark:text-emerald-400">3. Inteligência de Evolução</div>
                <div className="text-slate-600 dark:text-slate-300 mt-0.5">
                  Une Voz + Dicionário + novas inteligências com Memória, Aprendizado e Execuções.
                </div>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                value={evolutionFocus}
                onChange={(e) => setEvolutionFocus(e.target.value)}
                placeholder="Foco opcional da próxima evolução (ex: unir voz + scanner + dicionário Python)..."
                className="flex-1 min-w-0 min-h-[34px] px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B1120] text-xs"
              />
            </div>
          </div>

          {chainReport && (
            <div className="px-3.5 py-2.5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 text-xs text-emerald-700 dark:text-emerald-300">
              {chainReport}
            </div>
          )}

          {/* 3 PILARES DO CÉREBRO: MEMÓRIA · APRENDIZADO · EXECUÇÕES */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
            {/* MEMÓRIA */}
            <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B1120] space-y-2">
              <div className="text-xs font-bold text-slate-900 dark:text-white flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5">
                  <Brain className="w-3.5 h-3.5 text-blue-600" />
                  <span>Memória</span>
                </span>
                <span className="font-mono text-[10px] text-blue-600 dark:text-blue-400">
                  {state.brainMemoryEntries.length}
                </span>
              </div>
              <div className="space-y-1.5 max-h-44 overflow-y-auto pr-1">
                {state.brainMemoryEntries.map((m) => (
                  <div
                    key={m.id}
                    className="p-2 rounded-lg bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 text-[11px]"
                  >
                    <div className="font-semibold text-slate-900 dark:text-slate-100">{m.title}</div>
                    <p className="text-slate-500 dark:text-slate-400 mt-0.5 leading-snug">{m.detail}</p>
                  </div>
                ))}
              </div>
            </div>

            {/* APRENDIZADO */}
            <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B1120] space-y-2">
              <div className="text-xs font-bold text-slate-900 dark:text-white flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5">
                  <BookOpen className="w-3.5 h-3.5 text-amber-500" />
                  <span>Aprendizado</span>
                </span>
                <span className="font-mono text-[10px] text-amber-600 dark:text-amber-400">
                  {state.brainLearningEntries.length}
                </span>
              </div>
              <div className="space-y-1.5 max-h-44 overflow-y-auto pr-1">
                {state.brainLearningEntries.map((l) => (
                  <div
                    key={l.id}
                    className="p-2 rounded-lg bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 text-[11px]"
                  >
                    <div className="font-semibold text-slate-900 dark:text-slate-100">{l.title}</div>
                    <p className="text-slate-500 dark:text-slate-400 mt-0.5 leading-snug">{l.detail}</p>
                  </div>
                ))}
              </div>
            </div>

            {/* EXECUÇÕES */}
            <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B1120] space-y-2">
              <div className="text-xs font-bold text-slate-900 dark:text-white flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5">
                  <Terminal className="w-3.5 h-3.5 text-emerald-500" />
                  <span>Execuções</span>
                </span>
                <span className="font-mono text-[10px] text-emerald-600 dark:text-emerald-400">
                  {state.brainExecutionLogs.length}
                </span>
              </div>
              <div className="space-y-1.5 max-h-44 overflow-y-auto pr-1">
                {state.brainExecutionLogs.map((ex) => (
                  <div
                    key={ex.id}
                    className="p-2 rounded-lg bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 text-[11px]"
                  >
                    <div className="font-semibold text-slate-900 dark:text-slate-100">{ex.title}</div>
                    <p className="text-slate-500 dark:text-slate-400 mt-0.5 leading-snug">{ex.summary}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* ABAIXO DAS EXECUÇÕES: PRODUTOS FINAIS (SELETOR ÚNICO ESTILO MODELOS DO GEMINI — ESCOLHE SÓ UM) */}
          <div className="p-4 rounded-xl border border-emerald-500/40 bg-emerald-500/5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="text-xs font-bold text-emerald-700 dark:text-emerald-300 inline-flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4" />
                  <span>Produto Final Ativo (Criado na Execução — Seleção Única estilo Gemini)</span>
                </div>
                <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5">
                  Escolha apenas 1 Produto Final por vez para rodar como núcleo ativo — sem misturar ou sobrecarregar.
                </p>
              </div>
              <select
                value={selectedFinalProduct?.id || ''}
                onChange={(e) =>
                  onChangeState({ ...state, selectedFinalProductId: e.target.value })
                }
                className="min-h-[34px] px-3 rounded-xl border border-emerald-500/40 bg-white dark:bg-[#0B1120] text-xs font-semibold text-slate-900 dark:text-white"
                aria-label="Selecionar Produto Final único"
              >
                {state.finalProducts.map((prod) => (
                  <option key={prod.id} value={prod.id}>
                    {prod.name} (v{prod.version}.0)
                  </option>
                ))}
              </select>
            </div>

            {/* Tabs de seleção única (escolhe só 1 produto final) */}
            <div className="flex flex-wrap gap-1.5">
              {state.finalProducts.map((prod) => {
                const isSelected = prod.id === selectedFinalProduct?.id;
                return (
                  <button
                    key={prod.id}
                    type="button"
                    onClick={() =>
                      onChangeState({ ...state, selectedFinalProductId: prod.id })
                    }
                    className={`min-h-[32px] px-3 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-emerald-600 text-white'
                        : 'bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:border-emerald-500/60'
                    }`}
                  >
                    {prod.actionKind === 'voice_standby' && <Mic className="w-3.5 h-3.5 shrink-0" />}
                    {prod.actionKind === 'dictionary_builder' && <Code2 className="w-3.5 h-3.5 shrink-0" />}
                    {prod.actionKind === 'evolution_core' && <Zap className="w-3.5 h-3.5 shrink-0" />}
                    {prod.actionKind === 'custom_tool' && <Wrench className="w-3.5 h-3.5 shrink-0" />}
                    <span>{prod.name}</span>
                    <span className="text-[10px] opacity-80 font-mono">v{prod.version}.0</span>
                  </button>
                );
              })}
            </div>

            {/* Cartão do único Produto Final escolhido */}
            {selectedFinalProduct && (
              <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1120] space-y-2.5">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="text-[10px] font-mono uppercase text-emerald-600 dark:text-emerald-400">
                      {selectedFinalProduct.categoryLabel} · {selectedFinalProduct.sourceExecution}
                    </div>
                    <h4 className="text-sm font-bold text-slate-900 dark:text-white mt-0.5">
                      {selectedFinalProduct.name} (v{selectedFinalProduct.version}.0)
                    </h4>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleExecuteSelectedFinalProduct(selectedFinalProduct)}
                    className="min-h-[34px] px-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Play className="w-3.5 h-3.5" />
                    <span>Ativar / Executar Produto Final</span>
                  </button>
                </div>

                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  {selectedFinalProduct.summary}
                </p>

                <pre className="p-2.5 rounded-lg bg-[#090D16] text-slate-100 text-[10px] font-mono overflow-x-auto max-h-32">
                  <code>{selectedFinalProduct.code}</code>
                </pre>
              </div>
            )}
          </div>

          {/* INTELIGÊNCIA DE DICIONÁRIO DE LINGUAGENS DE PROGRAMAÇÃO (100% OFFLINE DENTRO DO K-AI) */}
          <div className="p-4 rounded-xl border border-amber-500/30 bg-amber-500/5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="text-xs font-bold text-amber-700 dark:text-amber-300 inline-flex items-center gap-1.5">
                  <Code2 className="w-4 h-4" />
                  <span>
                    Inteligência de Dicionário Offline de Linguagens ({PROGRAMMING_LANGUAGES_DICTIONARY.length} Linguagens)
                  </span>
                </div>
                <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5">
                  O K-AI lê o próprio dicionário interno e cria códigos e ferramentas dentro dele mesmo, sem internet e sem colar código fora.
                </p>
              </div>
              <input
                type="search"
                value={dictSearch}
                onChange={(e) => setDictSearch(e.target.value)}
                placeholder="Buscar linguagem (Python, Kotlin, TS, SQL, Rust...)"
                className="min-w-[210px] min-h-[34px] px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B1120] text-xs"
              />
            </div>

            <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto">
              {filteredDictionaryEntries.map((lang) => {
                const active = lang.id === selectedDictionaryEntry.id;
                return (
                  <button
                    key={lang.id}
                    type="button"
                    onClick={() => setDictSelectedLangId(lang.id)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold cursor-pointer ${
                      active
                        ? 'bg-amber-600 text-white'
                        : 'bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    {lang.name}
                  </button>
                );
              })}
            </div>

            <div className="p-3 rounded-xl bg-white dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800 space-y-1.5 text-[11px]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-bold text-slate-900 dark:text-white">
                  {selectedDictionaryEntry.name} (.{selectedDictionaryEntry.fileExt}) — {selectedDictionaryEntry.category}
                </span>
                <span className="font-mono text-[10px] text-amber-600 dark:text-amber-400">
                  {selectedDictionaryEntry.paradigm}
                </span>
              </div>
              <div className="text-slate-600 dark:text-slate-300">
                <strong>Variáveis:</strong> <code className="font-mono">{selectedDictionaryEntry.variablesSyntax}</code>
              </div>
              <div className="text-slate-600 dark:text-slate-300">
                <strong>Função:</strong> <code className="font-mono">{selectedDictionaryEntry.functionSyntax}</code>
              </div>
              <div className="text-slate-500 dark:text-slate-400">
                <strong>Usos:</strong> {selectedDictionaryEntry.useCases}
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                value={dictBuildPrompt}
                onChange={(e) => setDictBuildPrompt(e.target.value)}
                placeholder={`O que criar em ${selectedDictionaryEntry.name} direto dentro do K-AI?`}
                className="flex-1 min-w-0 min-h-[38px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B1120] text-xs"
              />
              <button
                type="button"
                onClick={() => handleSynthesizeInsideKai(false)}
                className="min-h-[38px] px-3.5 rounded-xl border border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300 text-xs font-semibold cursor-pointer shrink-0"
              >
                Ler Dicionário &amp; Gerar
              </button>
              <button
                type="button"
                onClick={() => handleSynthesizeInsideKai(true)}
                className="min-h-[38px] px-3.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold cursor-pointer shrink-0"
              >
                Criar Ferramenta Offline Aqui
              </button>
            </div>

            {dictOutput && (
              <div className="p-3 rounded-xl bg-[#090D16] text-slate-100 space-y-2 border border-slate-800">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-emerald-400 font-semibold">{dictOutput.explanation}</span>
                  <button
                    type="button"
                    onClick={() => copyText('dict_out', dictOutput.code)}
                    className="px-2 py-1 rounded bg-slate-800 text-slate-200 text-[10px] cursor-pointer"
                  >
                    {copiedId === 'dict_out' ? 'Copiado' : 'Copiar'}
                  </button>
                </div>
                <pre className="text-[11px] font-mono overflow-x-auto max-h-40">
                  <code>{dictOutput.code}</code>
                </pre>
              </div>
            )}
          </div>

          {/* Prompt Mestre Original (Intocável) & Cópia Ativa Logo Abaixo */}
          <div className="space-y-4">
            <div className="p-4 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-100/80 dark:bg-[#0B1120] space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-slate-900 dark:text-white inline-flex items-center gap-1.5">
                  <Lock className="w-3.5 h-3.5 text-amber-500" />
                  <span>Prompt Mestre Original (Intocável — Não Alterar)</span>
                </span>
                <button
                  type="button"
                  onClick={() => copyText('orig_master', ORIGINAL_MASTER_PROMPT)}
                  className="min-h-[28px] px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#111827] text-[11px] font-medium inline-flex items-center gap-1 cursor-pointer"
                >
                  {copiedId === 'orig_master' ? <Check className="w-3 h-3 text-emerald-500" /> : <Copy className="w-3 h-3" />}
                  <span>{copiedId === 'orig_master' ? 'Copiado' : 'Copiar'}</span>
                </button>
              </div>
              <pre className="whitespace-pre-wrap text-[11px] font-mono text-slate-700 dark:text-slate-300 leading-relaxed">
                {ORIGINAL_MASTER_PROMPT}
              </pre>
            </div>

            <div className="p-4 rounded-xl border border-blue-500/40 bg-white dark:bg-[#0D1320] space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold text-blue-700 dark:text-blue-300">
                  Cópia Ativa do Prompt Mestre (Atualizável no KAI APP)
                </span>
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={handleSurgicalSyncMasterLinks}
                    className="min-h-[30px] px-2.5 rounded-lg border border-blue-500/40 bg-blue-500/10 text-[11px] font-semibold text-blue-700 dark:text-blue-300 cursor-pointer"
                  >
                    Sincronizar Links/Repos Cirurgicamente
                  </button>
                  <button
                    type="button"
                    onClick={handleSaveActiveMasterPrompt}
                    className="min-h-[30px] px-2.5 rounded-lg bg-blue-600 text-white text-[11px] font-semibold cursor-pointer"
                  >
                    Salvar Cópia Ativa
                  </button>
                </div>
              </div>
              <textarea
                rows={7}
                value={activeMasterEdit}
                onChange={(e) => setActiveMasterEdit(e.target.value)}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#090D16] p-3 text-[11px] font-mono text-slate-800 dark:text-slate-100"
              />
            </div>
          </div>

          {/* Caixinhas Numeradas Leves (Carregamento sob demanda + Voz IA Instantânea + Loop) */}
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="text-xs font-bold text-slate-900 dark:text-white inline-flex items-center gap-1.5">
                <Boxes className="w-4 h-4 text-emerald-500" />
                <span>Caixinhas Numeradas de Memória Interna ({state.memoryBoxes.length})</span>
              </div>
              <span className="text-[11px] text-slate-500 dark:text-slate-400">
                Leves · Validadas · Código sob demanda
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {state.memoryBoxes.map((box) => {
                const isCodeOpen = Boolean(expandedBoxCodes[box.id]);
                return (
                  <div
                    key={box.id}
                    className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B1120] space-y-2"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="text-[10px] font-mono font-bold text-blue-600 dark:text-blue-400">
                          CAIXINHA #{String(box.number).padStart(2, '0')} · {box.sector}
                        </span>
                        <h4 className="text-xs font-bold text-slate-900 dark:text-white mt-0.5">
                          {box.title}
                        </h4>
                      </div>
                      {box.number === 7 && (
                        <button
                          type="button"
                          onClick={() => onSpeak('Voz IA instantânea do S.O.K pronta e funcionando.')}
                          className="p-1.5 rounded-lg bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 cursor-pointer shrink-0"
                          title="Testar Voz IA Instantânea"
                        >
                          <Volume2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>

                    <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-snug">
                      {box.prompt}
                    </p>

                    {isCodeOpen && (
                      <pre className="p-2.5 rounded-lg bg-[#090D16] text-slate-100 text-[10px] font-mono overflow-x-auto max-h-36">
                        <code>{box.code}</code>
                      </pre>
                    )}

                    <div className="flex flex-wrap gap-1.5 pt-1">
                      <button
                        type="button"
                        onClick={() => copyText(`p_${box.id}`, box.prompt)}
                        className="min-h-[28px] px-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111827] text-[10px] font-medium inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Copy className="w-3 h-3" />
                        <span>{copiedId === `p_${box.id}` ? 'Prompt Copiado' : 'Copiar Prompt'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => copyText(`c_${box.id}`, box.code)}
                        className="min-h-[28px] px-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111827] text-[10px] font-medium inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Code2 className="w-3 h-3" />
                        <span>{copiedId === `c_${box.id}` ? 'Código Copiado' : 'Copiar Código'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedBoxCodes((prev) => ({ ...prev, [box.id]: !prev[box.id] }))
                        }
                        className="min-h-[28px] px-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111827] text-[10px] font-medium cursor-pointer"
                      >
                        {isCodeOpen ? 'Ocultar Código' : 'Ver Código'}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleApplyMemoryBox(box)}
                        className="min-h-[28px] px-2.5 rounded-lg bg-emerald-600 text-white text-[10px] font-semibold cursor-pointer"
                      >
                        Aplicar
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: FONTE DE RASCUNHO DO S.O.K (PASTAS + EDIÇÃO MANUAL + K-O.R) */}
      {mainTab === 'draft_source' && (
        <div className="p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-semibold text-slate-900 dark:text-white inline-flex items-center gap-1.5">
              <FileCode2 className="w-4 h-4 text-blue-600" />
              <span>Fonte de Rascunho do S.O.K (Isolada do Backup Original)</span>
            </span>
            <span className="text-[11px] text-slate-500 dark:text-slate-400">
              Editável manualmente ou atualizada pelo K-O.R
            </span>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {state.draftFiles.map((df) => (
              <button
                key={df.path}
                type="button"
                onClick={() => handleSelectDraftFile(df.path)}
                className={`min-h-[34px] px-3 rounded-xl text-xs font-mono cursor-pointer ${
                  selectedDraftNode?.path === df.path
                    ? 'bg-blue-600 text-white'
                    : 'bg-slate-100 dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300'
                }`}
              >
                {df.path}
              </button>
            ))}
          </div>

          {selectedDraftNode && (
            <div className="space-y-2">
              <textarea
                rows={10}
                value={draftEditorValue}
                onChange={(e) => setDraftEditorValue(e.target.value)}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-[#090D16] text-slate-100 p-3 text-xs font-mono"
              />
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] text-slate-500">
                  Última edição: {selectedDraftNode.updatedBy}
                </span>
                <button
                  type="button"
                  onClick={handleSaveDraftFile}
                  className="min-h-[36px] px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>Salvar na Fonte de Rascunho</span>
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 4: SEQUÊNCIA 1 A 19 & LISTA NUMERADA 1 A 27 */}
      {mainTab === 'prompts_19' && (
        <div className="p-4 sm:p-5 space-y-6">
          <div className="space-y-2.5">
            <h3 className="text-xs font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400">
              Sequência Completa de Prompts (1 a 19)
            </h3>
            <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
              {TRINITY_PROMPTS_1_TO_19.map((item) => (
                <div
                  key={item.number}
                  className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B1120] space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-slate-900 dark:text-white">
                      Prompt {item.number} — {item.title}
                    </span>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => copyText(`pr19_${item.number}`, item.prompt)}
                        className="min-h-[26px] px-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111827] text-[10px] font-medium cursor-pointer"
                      >
                        {copiedId === `pr19_${item.number}` ? 'Copiado' : 'Copiar'}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setIdeaInput(item.prompt);
                          setMainTab('trinity');
                          setActiveModule('kai');
                        }}
                        className="min-h-[26px] px-2 rounded-lg bg-blue-600 text-white text-[10px] font-semibold cursor-pointer"
                      >
                        Carregar no K-AI
                      </button>
                    </div>
                  </div>
                  <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
                    {item.prompt}
                  </p>
                </div>
              ))}
            </div>
          </div>

          <div className="space-y-2.5">
            <h3 className="text-xs font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
              Lista Numerada Completa (1 a 27) — Implementada no S.O.K / KAI APP
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-64 overflow-y-auto pr-1">
              {TRINITY_CHECKLIST_1_TO_27.map((chk) => (
                <div
                  key={chk.number}
                  className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B1120] flex items-start gap-2 text-[11px]"
                >
                  <Terminal className="w-3.5 h-3.5 text-emerald-500 shrink-0 mt-0.5" />
                  <span className="text-slate-700 dark:text-slate-200">
                    <strong>{chk.number}.</strong> {chk.text}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
