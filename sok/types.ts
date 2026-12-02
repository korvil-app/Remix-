export type SokMode =
  | 'auto'
  | 'search'
  | 'browse'
  | 'image'
  | 'video'
  | 'music'
  | 'code'
  | 'site'
  | 'app'
  | 'game3d'
  | 'slides'
  | 'sheet'
  | 'doc';

export type SokCreationType =
  | 'code'
  | 'site'
  | 'app'
  | 'game3d'
  | 'image'
  | 'video'
  | 'music'
  | 'slides'
  | 'sheet'
  | 'doc';

export type KorvilAppId = 'k-ai-app' | 'k-onversa' | 'k-tp' | 'korvil-loja';

export interface SokSource {
  title: string;
  uri: string;
}

export interface SokBrowsePage {
  url: string;
  title: string;
  description: string;
  excerpt: string;
  links: Array<{ text: string; url: string }>;
}

export interface SokAttachment {
  name: string;
  mimeType: string;
  dataBase64?: string;
  textContent?: string;
}

export interface SokFolder {
  id: string;
  ownerId: string;
  name: string;
  color: string;
  order: number;
  createdAt: number;
  updatedAt: number;
}

export interface SokConversation {
  id: string;
  ownerId: string;
  folderId: string;
  title: string;
  preview: string;
  mode: SokMode;
  pinned: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface SokMessage {
  id: string;
  ownerId: string;
  conversationId: string;
  role: 'user' | 'assistant';
  text: string;
  mode: SokMode;
  engine?: string;
  creationId?: string;
  attachmentName?: string;
  sources?: SokSource[];
  browsePage?: SokBrowsePage;
  korvilAction?: {
    app: KorvilAppId;
    command: string;
    status: string;
  };
  mediaUrl?: string;
  mediaType?: 'image' | 'video' | 'audio';
  code?: string;
  codeLanguage?: string;
  creationType?: SokCreationType;
  creationTitle?: string;
  createdAt: number;
}

export interface SokCreation {
  id: string;
  ownerId: string;
  conversationId: string;
  folderId: string;
  type: SokCreationType;
  title: string;
  prompt: string;
  code?: string;
  language?: string;
  mediaUrl?: string;
  published?: boolean;
  repoPath?: string;
  repoCommitUrl?: string;
  createdAt: number;
  updatedAt: number;
}

export interface SokKaiVoiceProfile {
  creatorCallName: string;
  recognizedNames: string[];
  voiceName: string;
  ttsVoiceName?: string;
  voiceGender?: 'male' | 'female' | 'auto';
  voiceRate: number;
  voicePitch: number;
  personalityStyle: 'playful_tv' | 'direct' | 'jarvis';
  liveAutonomousAnnouncements: boolean;
  installedMaleVoicePackage?: {
    id: string;
    label: string;
    sourceUrl: string;
    engine: string;
    installedAt: number;
  };
}

export interface SokPayPalConfig {
  enabled: boolean;
  paypalMeHandle: string;
  clientId: string;
  currency: 'BRL' | 'USD' | 'EUR';
  defaultItemTitle: string;
  defaultAmount: string;
}

export interface SokUserSettings {
  theme: 'light' | 'dark';
  largeText: boolean;
  tutorialDone: boolean;
  autoSpeak: boolean;
  wakeWordEnabled: boolean;
  gcmEnabled: boolean;
  enginePreference: 'hybrid' | 'pollinations' | 'gemini' | 'groq' | 'chatgpt' | 'kimi' | 'meta';
  voiceProfile?: SokKaiVoiceProfile;
  paypalConfig?: SokPayPalConfig;
}

export type SokVaultCategory = 'token' | 'secret' | 'ai_api';

export interface SokVaultKeyMeta {
  id: string;
  name: string;
  category: SokVaultCategory;
  siteUrl: string;
  repoSlug: string;
  activePath: string;
  maskedPreview: string;
  active: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface SokRepoCommitResult {
  ok: boolean;
  repoSlug: string;
  path: string;
  commitSha?: string;
  commitUrl?: string;
  pagesUrl?: string;
  message: string;
  repaired?: boolean;
}

export interface SokMemoryItem {
  id: string;
  kind: 'preference' | 'project' | 'lesson' | 'error_avoid';
  content: string;
  updatedAt: number;
}

export interface SokAgentTask {
  id: string;
  prompt: string;
  mode: SokMode;
  conversationId: string;
  status: 'running' | 'paused' | 'completed' | 'error';
  stage: string;
  progress: number;
  partialResult?: string;
  error?: string;
  createdAt: number;
  updatedAt: number;
}

export interface SokChatRequest {
  prompt: string;
  mode: SokMode;
  history: Array<{ role: 'user' | 'assistant'; text: string }>;
  attachment?: SokAttachment | null;
  enginePreference?: SokUserSettings['enginePreference'];
  memoryContext?: string[];
  resumeContext?: string;
  creatorCallName?: string;
  recognizedNames?: string[];
  paypalMeHandle?: string;
}

export interface SokChatResponse {
  text: string;
  engine: string;
  mode: SokMode;
  sources?: SokSource[];
  browsePage?: SokBrowsePage;
  korvilAction?: {
    app: KorvilAppId;
    command: string;
    status: string;
  };
  creation?: {
    type: SokCreationType;
    title: string;
    code?: string;
    language?: string;
    mediaUrl?: string;
    repoPath?: string;
  };
  repoCommit?: SokRepoCommitResult;
  learnedLesson?: string;
}

export interface SokReminder {
  id: string;
  title: string;
  dueAt: number;
  completed: boolean;
  notified?: boolean;
  createdAt: number;
}

export interface SokAutomationStatus {
  daemonActive: boolean;
  lastRunAt: number | null;
  lastBackupAt: number | null;
  backupsCount: number;
  creationsIndexed: number;
  healthChecks: Array<{ name: string; ok: boolean; detail: string }>;
  reminders: SokReminder[];
  logs: Array<{ id: string; at: number; action: string; detail: string }>;
}

export interface SokUndoEntry {
  id: string;
  label: string;
  createdAt: number;
  conversations: SokConversation[];
  folders: SokFolder[];
  creations: SokCreation[];
  activeConversationId: string | null;
}

export type SokConnectorId =
  | 'github'
  | 'google'
  | 'google_drive'
  | 'firebase'
  | 'supabase'
  | 'openai'
  | 'whatsapp'
  | 'instagram'
  | 'youtube'
  | 'notion'
  | 'vercel'
  | 'paypal';

export interface SokConnectorDefinition {
  id: SokConnectorId;
  name: string;
  description: string;
  savesTarget: string;
  officialAuthUrl: string;
  requiresVaultSecret?: string;
}

export interface SokConnectorState {
  id: SokConnectorId;
  connected: boolean;
  connectedAt?: number;
  accountLabel?: string;
}

export interface SokPendingUpdateSnapshot {
  version: string;
  updatedAt: number;
  summary: string;
  creationsCount: number;
  conversationsCount: number;
  connectedConnectors: SokConnectorId[];
  targetRepos: {
    sok: string;
    kaiApp: string;
  };
  filesPrepared: number;
}

export interface SokRepoPushReport {
  repoSlug: string;
  pagesUrl: string;
  ok: boolean;
  branch: string;
  commitSha?: string;
  commitUrl?: string;
  filesCommitted: number;
  error?: string;
}

export interface SokManualCodeFile {
  repoSlug: string;
  filePath: string;
  content: string;
}

export interface SokReleasePublishResult {
  ok: boolean;
  publishedAt?: number;
  reports: SokRepoPushReport[];
  message: string;
  needsConnector?: SokConnectorId;
  needsVaultToken?: boolean;
  needsVaultUnlock?: boolean;
  manualFallbackFiles?: SokManualCodeFile[];
}

export interface SokReleaseStatus {
  hasPendingUpdate: boolean;
  pendingUpdate: SokPendingUpdateSnapshot | null;
  lastPublishedAt: number | null;
  lastPublishReports: SokRepoPushReport[];
  targetRepos: {
    sok: string;
    sokPages: string;
    kaiApp: string;
    kaiAppPages: string;
  };
}

export interface SokVersionEntry {
  id: string;
  versionNumber: number;
  label: string;
  createdAt: number;
  summary: string;
  target: 'sok' | 'kai-app' | 'both';
  source: 'update' | 'publish' | 'auto-backup' | 'restore' | 'agent';
  filesCount: number;
  clientState?: {
    conversationsCount: number;
    creationsCount: number;
    foldersCount: number;
    modulesCount: number;
  };
}

export interface SokPrePublishChangeItem {
  filePath: string;
  status: 'added' | 'modified' | 'unchanged';
  bytes: number;
}

export interface SokPrePublishDiff {
  nextVersionLabel: string;
  summary: string;
  backupWillRun: boolean;
  sokRepoSlug: string;
  kaiRepoSlug: string;
  sokFilesCount: number;
  kaiAppFilesCount: number;
  sokChanges: SokPrePublishChangeItem[];
  kaiAppChanges: SokPrePublishChangeItem[];
}

export type SokAgentModuleCategory =
  | 'tools'
  | 'mcp'
  | 'hooks'
  | 'plugins'
  | 'systems'
  | 'programs'
  | 'extensions';

export type SokAgentPatternId =
  | 'single_agent'
  | 'orchestrator'
  | 'subagents'
  | 'swarm'
  | 'dynamic_workflows'
  | 'boost'
  | 'teamwork';

export interface SokAgentModule {
  id: string;
  category: SokAgentModuleCategory;
  name: string;
  description: string;
  enabled: boolean;
  triggerCommand: string;
  targetScope: 'sok' | 'kai-app' | 'both';
  actionType: 'chat_skill' | 'automation_hook' | 'file_builder' | 'verifier' | 'connector_bridge';
  configJson: string;
  executionsCount: number;
  lastRunAt?: number;
  createdAt: number;
  updatedAt: number;
}

export interface SokAgentPatternSpec {
  id: SokAgentPatternId;
  name: string;
  subtitle: string;
  description: string;
  howItWorks: string;
  steps: string[];
  codeExample: string;
  bestFor: string;
}

export interface SokAgentExecutionStep {
  step: number;
  phase: 'backup' | 'read' | 'plan' | 'edit' | 'command' | 'verify' | 'fix' | 'done';
  title: string;
  detail: string;
  status: 'ok' | 'warn' | 'error';
  timestamp: number;
}

export interface SokAgentLoopResult {
  ok: boolean;
  patternId: SokAgentPatternId;
  goal: string;
  iterations: number;
  passed: boolean;
  steps: SokAgentExecutionStep[];
  editedFiles: string[];
  commandOutputs: Array<{ command: string; exitCode: number; output: string }>;
  backupVersion?: string;
  learnedLesson?: string;
  summary: string;
}

export interface SokUserProfileData {
  displayName: string;
  email?: string;
  bio: string;
  blogTitle: string;
  roleLabel: string;
  websiteUrl: string;
}

export interface SokBlogPost {
  id: string;
  ownerId: string;
  title: string;
  summary: string;
  content: string;
  category: string;
  published: boolean;
  createdAt: number;
  updatedAt: number;
}

export type SokScannerInputKind = 'camera' | 'video' | 'image';

export interface SokScannerConfig {
  focusMode: 'auto' | 'hardware_automation' | 'app_idea' | 'diagnostics';
  customInstructions: string;
  preferredCamera: 'environment' | 'user';
  autoSpeakResult: boolean;
  updatedAt: number;
}

export interface SokScannerAnalysisResult {
  id: string;
  inputKind: SokScannerInputKind;
  title: string;
  description: string;
  insideKaiCapabilities: string;
  outsideSystemCapabilities: string;
  rawText: string;
  memorySummary: string;
  engine: string;
  usedPollinationsPriority: boolean;
  createdAt: number;
}

export type SokVoiceCommandKind =
  | 'open_scanner'
  | 'customize_scanner'
  | 'open_sok_page'
  | 'open_agents'
  | 'install_app'
  | 'install_male_voice'
  | 'web_navigate_code'
  | 'gcm'
  | 'chat';

export interface SokVoiceCommandIntent {
  kind: SokVoiceCommandKind;
  payload?: string;
  rawTranscript: string;
}

export type SokTrinityRole = 'kai' | 'kbd' | 'kor';

export type SokToolPosition = 'tools_tab' | 'topbar' | 'composer' | 'sidebar';

export interface SokSubIntelligence {
  id: string;
  name: string;
  focus: string;
  instruction: string;
  createdAt: number;
}

export interface SokKaiPromptItem {
  id: string;
  rawIdea: string;
  structuredPrompt: string;
  intelligenceId: string;
  intelligenceName: string;
  status: 'saved' | 'sent_chat' | 'sent_kbd' | 'done_kor';
  createdAt: number;
}

export interface SokKbdRecord {
  id: string;
  folder: 'pasta_kai' | 'pasta_kbd' | 'pasta_kor';
  title: string;
  content: string;
  logicSummary?: string;
  confirmed?: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface SokKbdHierarchyService {
  id: string;
  name: string;
  detail: string;
}

export interface SokKbdHierarchyItem {
  id: string;
  name: string;
  services: SokKbdHierarchyService[];
}

export interface SokKbdHierarchySector {
  id: string;
  name: string;
  items: SokKbdHierarchyItem[];
}

export interface SokKbdHierarchyRoot {
  rootName: string;
  sectors: SokKbdHierarchySector[];
  updatedAt: number;
}

export type SokKorFormatTemplateId =
  | 'site'
  | 'app'
  | 'program'
  | 'visual_css'
  | 'kai_tool';

export interface SokKorDraft {
  id: string;
  title: string;
  templateId: SokKorFormatTemplateId;
  summary: string;
  logicSteps: string[];
  code: string;
  targetPosition: SokToolPosition;
  applied: boolean;
  createdAt: number;
}

export interface SokMemoryBox {
  id: string;
  number: number;
  title: string;
  sector: string;
  prompt: string;
  code: string;
  validated: boolean;
  chronologicalAt: number;
}

export interface SokDraftFileNode {
  path: string;
  language: string;
  content: string;
  updatedAt: number;
  updatedBy: 'kor' | 'manual' | 'system';
}

export interface SokDynamicTool {
  id: string;
  name: string;
  description: string;
  prompt: string;
  code: string;
  position: SokToolPosition;
  buttonLabel: string;
  version: number;
  enabled: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface SokTrinityUndoSnapshot {
  id: string;
  label: string;
  createdAt: number;
  dynamicTools: SokDynamicTool[];
  draftFiles: SokDraftFileNode[];
  hierarchy: SokKbdHierarchyRoot;
  kbdRecords: SokKbdRecord[];
}

export interface SokFinalProduct {
  id: string;
  name: string;
  categoryLabel: string;
  version: number;
  summary: string;
  sourceExecution: string;
  intelligenceIds: string[];
  actionKind: 'voice_standby' | 'dictionary_builder' | 'evolution_core' | 'custom_tool';
  code?: string;
  updatedAt: number;
}

export interface SokBrainEntry {
  id: string;
  kind: 'memory' | 'learning';
  title: string;
  detail: string;
  linkedIntelligences: string[];
  createdAt: number;
}

export interface SokBrainExecutionLog {
  id: string;
  title: string;
  summary: string;
  resultProductId?: string;
  createdAt: number;
}

export interface SokKaiMemoryPoint {
  number: number;
  title: string;
  detail: string;
  keywords: string[];
}

export interface SokKaiInfoRecord {
  id: string;
  category: 'nome' | 'documento' | 'preferencia' | 'credencial' | 'criacao';
  label: string;
  value: string;
  createdAt: number;
}

export interface SokMasterPromptTripleItem {
  id: string;
  order: 1 | 2 | 3;
  title: string;
  role: string;
  prompt: string;
  active: boolean;
}

export type SokCyclePromptStage =
  | 'kai_reconhecimento'
  | 'kai_organizacao'
  | 'kai_ideias'
  | 'kbd_logica'
  | 'kor_execucao'
  | 'kai_memoria'
  | 'forge_gerador'
  | 'sok_fonte_evolucao'
  | 'jarvis_cerebro'
  | 'auto_evolucao';

export interface SokCyclePromptItem {
  id: string;
  order: number;
  title: string;
  stage: SokCyclePromptStage;
  roleFlow: string;
  prompt: string;
  subItems?: string[];
  autoGenerated?: boolean;
  executionsCount: number;
  lastExecutedAt?: number;
}

export interface SokForgeSemanticAnalysis {
  normalizedText: string;
  hasCreateCommand: boolean;
  highlightedSegments: Array<{ text: string; isCreateKeyword: boolean }>;
  grammaticalPerson: '1ª pessoa' | '2ª pessoa (imperativo)' | '3ª pessoa' | 'mista/neutra';
  actionVerbs: string[];
  stateOrThemeTerms: string[];
  recipientTarget: 'sistema/app' | 'criador (KORVIL)' | 'entidade externa';
  disambiguationNote: string;
  nameConfirmations: Array<{ rawTerm: string; suggestion: string; isKnownOfficial: boolean }>;
  multiInfoClauses: string[];
}

export interface SokJarvisGuidanceItem {
  id: string;
  front: 'automacao' | 'autonomia' | 'orientacao' | 'conversa' | 'ensino';
  title: string;
  message: string;
  suggestedActionPrompt?: string;
  gapDetected?: string;
  createdAt: number;
}

export interface SokWebResearchBlueprint {
  id: string;
  query: string;
  sourceUrl?: string;
  sources: SokSource[];
  layoutFeatures: string[];
  sidebarItems: string[];
  buttons: string[];
  toolsToReplicate: string[];
  replicatedCode: string;
  memorySummary: string;
  createdAt: number;
}

export type SokLabProjectKind = 'holographic' | 'structural_text';

export interface SokLabHoloPart {
  id: string;
  name: string;
  label: string;
  color: string;
  metalness: number;
  roughness: number;
  visible: boolean;
  offset: [number, number, number];
  scale: number;
  rotationY: number;
}

export interface SokLabTextSection {
  id: string;
  heading: string;
  roleTag?: string;
  items: Array<{
    id: string;
    label: string;
    detail: string;
    done?: boolean;
  }>;
}

export interface SokLabProject {
  id: string;
  title: string;
  kind: SokLabProjectKind;
  presetArchetype?: 'armor' | 'drone' | 'turbine' | 'custom_3d';
  summary: string;
  sourceOrigin: 'chat' | 'voice_live' | 'lab' | 'reused';
  reusedLabProjectIds?: string[];
  holoConfig?: {
    explodeFactor: number;
    scaleFactor: number;
    rotationX: number;
    rotationY: number;
    wireframeOverlay: boolean;
    autoSpin: boolean;
    selectedPartId: string;
    parts: SokLabHoloPart[];
  };
  textSections?: SokLabTextSection[];
  liveTranscriptChunks?: string[];
  tasks: Array<{
    id: string;
    title: string;
    status: 'pending' | 'in_progress' | 'done';
  }>;
  codeFolderPath?: string;
  executionsCount: number;
  createdAt: number;
  updatedAt: number;
}

export interface SokTrinityState {
  activeMasterPrompt: string;
  masterPromptsTriple: SokMasterPromptTripleItem[];
  cyclePrompts: SokCyclePromptItem[];
  cycleRunCount: number;
  lastCycleRunAt?: number;
  lastCycleSummary?: string;
  jarvisGuidance: SokJarvisGuidanceItem[];
  pendingNameConfirmations?: Array<{ id: string; term: string; suggestedCorrection?: string }>;
  researchBlueprints?: SokWebResearchBlueprint[];
  labProjects?: SokLabProject[];
  activeLabProjectId?: string;
  tvVoiceHudEnabled?: boolean;
  kaiMemory18Points: SokKaiMemoryPoint[];
  kaiInfoDatabase: SokKaiInfoRecord[];
  subIntelligences: SokSubIntelligence[];
  selectedIntelligenceId: string;
  kaiPrompts: SokKaiPromptItem[];
  kbdRecords: SokKbdRecord[];
  hierarchy: SokKbdHierarchyRoot;
  korDrafts: SokKorDraft[];
  memoryBoxes: SokMemoryBox[];
  draftFiles: SokDraftFileNode[];
  dynamicTools: SokDynamicTool[];
  undoSnapshots: SokTrinityUndoSnapshot[];
  finalProducts: SokFinalProduct[];
  selectedFinalProductId: string;
  brainMemoryEntries: SokBrainEntry[];
  brainLearningEntries: SokBrainEntry[];
  brainExecutionLogs: SokBrainExecutionLog[];
  evolutionVersion: number;
  lastLogicDraft?: {
    id: string;
    promptTitle: string;
    structuredPrompt: string;
    logicSummary: string;
    steps: string[];
    confirmed: boolean;
  } | null;
}

export interface SokVerbActionStep {
  verb: string;
  action: 'create' | 'open' | 'position' | 'save' | 'evolve' | 'send' | 'run' | 'undo';
  target?: string;
  location?: SokToolPosition;
}

export interface SokSentenceIntentAnalysis {
  normalizedText: string;
  isImperativeCommand: boolean;
  isNarrativeReport: boolean;
  actionSteps: SokVerbActionStep[];
  intentKind:
    | 'direct_tool_create'
    | 'direct_tool_evolve'
    | 'direct_button_place'
    | 'direct_app_change'
    | 'trinity_undo'
    | 'external_creation_draft'
    | 'general';
  targetName: string;
  targetPosition: SokToolPosition;
}
