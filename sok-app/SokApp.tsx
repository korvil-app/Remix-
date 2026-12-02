import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import { Pause, Play, X } from 'lucide-react';
import {
  DEFAULT_GCM_CONFIG,
  SOK_CONNECTORS,
  SOK_REPOS_CONFIG,
  analyzeForgeSemanticCommand,
  analyzeTrinityIntent,
  appendNextMemoryBox,
  applyDynamicToolFromTrinity,
  buildDraftInKor,
  buildKaiAppBridgeFiles,
  buildLogicInKbd,
  createLabProjectFromInput,
  createTrinityUndoSnapshot,
  deleteSokMemory,
  detectAutonomousDayCommand,
  detectGcmVoiceCommand,
  detectLabProjectKind,
  detectMaleVoiceSearchInstallIntent,
  detectReminderIntent,
  detectWebNavigateAndCreateIntent,
  executeFullCyclePrompts,
  findReusableLabProjects,
  formatActiveModulesForPrompt,
  formatMemoryForPrompt,
  GCM_GESTURES_SPEECH_SUMMARY,
  generateCompleteCreationPackageAndPropagate,
  getConnectorDefinition,
  isConnectorConnected,
  isVoiceLikelyFemale,
  loadClientVersionHistory,
  loadConnectorStates,
  loadGcmConfig,
  loadLocalBlogPosts,
  loadLocalProfileData,
  loadScannerConfig,
  loadSokAgentModules,
  loadSokMemory,
  loadTrinityState,
  normalizeKorvilNames,
  parseCaiVoiceIntent,
  registerResearchBlueprintInTrinity,
  rememberInSok,
  runMasterOrchestratorSweep,
  saveClientVersionHistory,
  saveConnectorStates,
  saveGcmConfig,
  saveLocalBlogPosts,
  saveLocalProfileData,
  saveScannerConfig,
  saveSokAgentModules,
  saveTrinityState,
  structureIdeaInKai,
  type GcmCommandId,
  type GcmConfig,
  type GcmGestureId,
} from '../sok/index';
import type {
  SokAgentModule,
  SokAgentTask,
  SokAttachment,
  SokAutomationStatus,
  SokBlogPost,
  SokConnectorId,
  SokConnectorState,
  SokConversation,
  SokCreation,
  SokDynamicTool,
  SokFolder,
  SokKaiVoiceProfile,
  SokLabProject,
  SokManualCodeFile,
  SokMemoryItem,
  SokMessage,
  SokMode,
  SokPayPalConfig,
  SokPrePublishDiff,
  SokReleasePublishResult,
  SokReleaseStatus,
  SokReminder,
  SokScannerAnalysisResult,
  SokScannerConfig,
  SokToolPosition,
  SokTrinityState,
  SokUndoEntry,
  SokUserProfileData,
  SokUserSettings,
  SokVersionEntry,
} from '../sok/types';
import {
  deleteBlogPostFromCloud,
  deleteConversationFromCloud,
  deleteCreationFromCloud,
  ensureUserProfile,
  loadUserProfileData,
  publishCreationInCloud,
  renameCreationInCloud,
  renameFolderInCloud,
  sanitizeFirestoreId,
  saveBlogPostToCloud,
  saveConversationToCloud,
  saveCreationToCloud,
  saveFolderToCloud,
  saveMessageToCloud,
  saveUserProfileToCloud,
  saveUserSettingsToCloud,
  signInWithGoogle,
  signOutFirebase,
  subscribeAuth,
  subscribeConversationMessages,
  subscribeUserBlogPosts,
  subscribeUserConversations,
  subscribeUserCreations,
  subscribeUserFolders,
} from './services/firebaseClient';
import {
  autonomousWebResearchAndImport,
  commitCreationToRepo,
  deleteSokServerReminder,
  discoverAndInstallMaleVoice,
  fetchApkOrArtifactBlobUrl,
  generateSokApkDownloadLink,
  getSokAgentModules,
  getSokAutomationStatus,
  getSokConnectors,
  getSokPrePublishPreview,
  getSokReleaseStatus,
  getSokServerMemory,
  getSokVersionHistory,
  navigateWebAndCreateCode,
  persistCreationFilesToSokSource,
  publishSokDualRepos,
  restoreSokVersion,
  runSokAutonomousToday,
  saveSokAgentModule,
  saveSokServerMemory,
  saveSokServerReminder,
  sendSokChat,
  toggleSokAgentModuleServer,
  toggleSokConnector,
  triggerSokServerBackup,
  updateSokAppSnapshot,
} from './services/sokApiClient';
import {
  buildSyncPackageJson,
  exportToGoogleDrivePackage,
  parseSyncPackageJson,
  sendSokNotification,
  shareToWhatsApp,
} from './utils/notifications';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import { playAcousticBeeps, useSpeechAndVoice } from './hooks/useSpeechAndVoice';
import { useHandGestures } from './hooks/useHandGestures';
import { Sidebar } from './components/Sidebar';
import { TopBar, type SokMainTab } from './components/TopBar';
import { MessageFeed } from './components/MessageFeed';
import { Composer } from './components/Composer';
import { ArtifactStage } from './components/ArtifactStage';
import { CreationsGallery } from './components/CreationsGallery';
import { SokDashboardView } from './components/SokDashboardView';
import { SystemSourceView } from './components/SystemSourceView';
import type { KaiInnerSection } from './components/SokTrinityWorkspace';
import { AgentsHubView } from './components/AgentsHubView';
import { BlogProfilePanel } from './components/BlogProfileModal';
import { PrePublishModal } from './components/PrePublishModal';
import { VersionHistoryModal } from './components/VersionHistoryModal';
import { TutorialOverlay } from './components/TutorialOverlay';
import { ConnectorsModal } from './components/ConnectorsPanel';
import { ReleaseResultModal } from './components/ReleaseResultModal';
import { ScannerModal } from './components/ScannerModal';
import { PublishChatModal } from './components/PublishChatModal';
import { ActiveKaiOrb } from './components/ActiveKaiOrb';
import { KaiCustomizationModal } from './components/KaiCustomizationModal';
import {
  GcmOverlay,
  type GcmContextTarget,
  type GcmOverlayPanelMode,
  type GcmRenameTarget,
} from './components/GcmOverlay';

const STORAGE_KEYS = {
  settings: 'sok_settings_v1',
  folders: 'sok_folders_v1',
  conversations: 'sok_conversations_v1',
  messages: 'sok_messages_v1',
  creations: 'sok_creations_v1',
  tasks: 'sok_tasks_v1',
  reminders: 'sok_reminders_v1',
  undo: 'sok_undo_v1',
};

const DEFAULT_FOLDERS: SokFolder[] = [
  { id: 'geral', ownerId: 'local', name: 'Geral', color: '#2563EB', order: 0, createdAt: 1, updatedAt: 1 },
  { id: 'sites_apps', ownerId: 'local', name: 'Sites e Apps', color: '#0EA5E9', order: 1, createdAt: 1, updatedAt: 1 },
  { id: 'midia', ownerId: 'local', name: 'Imagens, Vídeos e Áudio', color: '#10B981', order: 2, createdAt: 1, updatedAt: 1 },
  { id: 'docs', ownerId: 'local', name: 'Slides, Planilhas e PDF', color: '#8B5CF6', order: 3, createdAt: 1, updatedAt: 1 },
  { id: 'codigos', ownerId: 'local', name: 'Códigos e 3D', color: '#F59E0B', order: 4, createdAt: 1, updatedAt: 1 },
];

const DEFAULT_VOICE_PROFILE: SokKaiVoiceProfile = {
  creatorCallName: 'Criador',
  recognizedNames: ['KORVIL', 'Kai', 'K-AI', 'K-B.D', 'K-O.R', 'S.O.K', 'KAI APP', 'PayPal'],
  voiceName: '',
  ttsVoiceName: 'Orus',
  voiceGender: 'male',
  voiceRate: 1.03,
  voicePitch: 0.86,
  personalityStyle: 'playful_tv',
  liveAutonomousAnnouncements: true,
};

const DEFAULT_PAYPAL_CONFIG: SokPayPalConfig = {
  enabled: false,
  paypalMeHandle: '',
  clientId: '',
  currency: 'BRL',
  defaultItemTitle: 'Produto S.O.K / KORVIL',
  defaultAmount: '49.90',
};

const DEFAULT_SETTINGS: SokUserSettings = {
  theme: 'dark',
  largeText: false,
  tutorialDone: false,
  autoSpeak: false,
  wakeWordEnabled: true,
  gcmEnabled: false,
  enginePreference: 'hybrid',
  voiceProfile: DEFAULT_VOICE_PROFILE,
  paypalConfig: DEFAULT_PAYPAL_CONFIG,
};

function readLocal<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function makeId(prefix: string): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

function computeOrchestratorFingerprint(state: SokTrinityState): string {
  const promptsFp = [...(state.cyclePrompts || [])]
    .sort((a, b) => a.order - b.order)
    .map((p) => `${p.id}:${p.order}:${p.title}:${p.prompt}:${(p.subItems || []).join('|')}`)
    .join('||');
  const labFp = [...(state.labProjects || [])]
    .sort((a, b) => a.id.localeCompare(b.id))
    .map((lp) => {
      const tasksFp = (lp.tasks || []).map((t) => `${t.id}:${t.status}:${t.title}`).join(',');
      const secFp = (lp.textSections || [])
        .map((s) => `${s.id}:${s.heading}:${s.items.map((it) => `${it.id}:${it.label}:${it.done ? 1 : 0}`).join(';')}`)
        .join(',');
      const holoFp = lp.holoConfig
        ? `${lp.holoConfig.explodeFactor}:${lp.holoConfig.scaleFactor}:${lp.holoConfig.wireframeOverlay}:${lp.holoConfig.parts
            .map((pt) => `${pt.id}:${pt.color}:${pt.visible}:${pt.scale}:${pt.offset.join('/')}`)
            .join(';')}`
        : '';
      return `${lp.id}:${lp.title}:${lp.kind}:${lp.presetArchetype || ''}:${lp.summary}:${tasksFp}:${secFp}:${holoFp}`;
    })
    .join('||');
  return `${promptsFp}###LAB###${labFp}`;
}

export const SokApp: React.FC = () => {
  const isOnline = useOnlineStatus();
  const [settings, setSettings] = useState<SokUserSettings>(() => {
    const saved = readLocal<Partial<SokUserSettings>>(STORAGE_KEYS.settings, {});
    const savedVp = saved.voiceProfile;
    const migratedGender: 'male' | 'female' | 'auto' = savedVp?.voiceGender || 'male';
    const migratedTts =
      !savedVp?.ttsVoiceName || (migratedGender === 'male' && savedVp.ttsVoiceName === 'Kore')
        ? 'Orus'
        : savedVp.ttsVoiceName;
    const migratedBrowserVoice =
      migratedGender === 'male' && savedVp?.voiceName && isVoiceLikelyFemale(savedVp.voiceName)
        ? ''
        : savedVp?.voiceName || '';
    const migratedPitch =
      !savedVp?.voiceGender && (savedVp?.voicePitch === undefined || savedVp.voicePitch === 1.0)
        ? 0.86
        : savedVp?.voicePitch ?? 0.86;

    return {
      ...DEFAULT_SETTINGS,
      ...saved,
      voiceProfile: {
        ...DEFAULT_VOICE_PROFILE,
        ...(savedVp || {}),
        voiceGender: migratedGender,
        ttsVoiceName: migratedTts,
        voiceName: migratedBrowserVoice,
        voicePitch: migratedPitch,
      },
      paypalConfig: {
        ...DEFAULT_PAYPAL_CONFIG,
        ...(saved.paypalConfig || {}),
      },
    };
  });
  const [folders, setFolders] = useState<SokFolder[]>(() =>
    readLocal(STORAGE_KEYS.folders, DEFAULT_FOLDERS)
  );
  const [conversations, setConversations] = useState<SokConversation[]>(() =>
    readLocal(STORAGE_KEYS.conversations, [])
  );
  const [messagesByConv, setMessagesByConv] = useState<Record<string, SokMessage[]>>(() =>
    readLocal(STORAGE_KEYS.messages, {})
  );
  const [creations, setCreations] = useState<SokCreation[]>(() =>
    readLocal(STORAGE_KEYS.creations, [])
  );
  const [memoryItems, setMemoryItems] = useState<SokMemoryItem[]>(() => loadSokMemory());
  const [tasks, setTasks] = useState<SokAgentTask[]>(() =>
    readLocal<SokAgentTask[]>(STORAGE_KEYS.tasks, []).map((t) =>
      t.status === 'running' ? { ...t, status: 'paused', stage: 'Interrompido — pronto para continuar' } : t
    )
  );

  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(false);

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<SokMainTab>('chat');
  const [activeFolderId, setActiveFolderId] = useState<string>('all');
  const [activeConversationId, setActiveConversationId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');

  const [input, setInput] = useState('');
  const [mode, setMode] = useState<SokMode>('auto');
  const [attachment, setAttachment] = useState<SokAttachment | null>(null);
  const [activeArtifact, setActiveArtifact] = useState<SokCreation | null>(null);
  const [tutorialOpen, setTutorialOpen] = useState(() => !settings.tutorialDone);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [noticeBanner, setNoticeBanner] = useState<string | null>(null);
  // Session token stays strictly in component memory (never localStorage/sessionStorage)
  const [creatorToken, setCreatorToken] = useState<string | null>(null);
  const [gcmContextMenu, setGcmContextMenu] = useState<GcmContextTarget | null>(null);
  const [gcmRenameTarget, setGcmRenameTarget] = useState<GcmRenameTarget | null>(null);
  const [gcmConfig, setGcmConfig] = useState<GcmConfig>(() => loadGcmConfig());
  const [gcmPanelMode, setGcmPanelMode] = useState<GcmOverlayPanelMode>('closed');
  const [reminders, setReminders] = useState<SokReminder[]>(() =>
    readLocal<SokReminder[]>(STORAGE_KEYS.reminders, [])
  );
  const [undoStack, setUndoStack] = useState<SokUndoEntry[]>(() =>
    readLocal<SokUndoEntry[]>(STORAGE_KEYS.undo, [])
  );
  const [automationStatus, setAutomationStatus] = useState<SokAutomationStatus | null>(null);
  const [connectors, setConnectors] = useState<SokConnectorState[]>(() => loadConnectorStates());
  const [connectorsModalOpen, setConnectorsModalOpen] = useState(false);
  const [connectorHighlightId, setConnectorHighlightId] = useState<SokConnectorId | null>(null);
  const [connectorRequiredReason, setConnectorRequiredReason] = useState<string | null>(null);
  const [releaseStatus, setReleaseStatus] = useState<SokReleaseStatus | null>(null);
  const [bridgeFiles, setBridgeFiles] = useState<SokManualCodeFile[]>(() =>
    buildKaiAppBridgeFiles([])
  );
  const [isPublishing, setIsPublishing] = useState(false);
  const [releaseResultModalOpen, setReleaseResultModalOpen] = useState(false);
  const [lastReleaseResult, setLastReleaseResult] = useState<SokReleasePublishResult | null>(null);
  const [agentModules, setAgentModules] = useState<SokAgentModule[]>(() => loadSokAgentModules());
  const [versionHistory, setVersionHistory] = useState<SokVersionEntry[]>(() =>
    loadClientVersionHistory()
  );
  const [versionHistoryOpen, setVersionHistoryOpen] = useState(false);
  const [prePublishOpen, setPrePublishOpen] = useState(false);
  const [prePublishLoading, setPrePublishLoading] = useState(false);
  const [prePublishDiff, setPrePublishDiff] = useState<SokPrePublishDiff | null>(null);
  const [profileData, setProfileData] = useState<SokUserProfileData>(() =>
    loadLocalProfileData()
  );
  const [blogPosts, setBlogPosts] = useState<SokBlogPost[]>(() => loadLocalBlogPosts());
  const [blogProfileModalOpen, setBlogProfileModalOpen] = useState(false);
  const [scannerOpen, setScannerOpen] = useState(false);
  const [scannerConfig, setScannerConfig] = useState<SokScannerConfig>(() => loadScannerConfig());
  const [lastScannerContext, setLastScannerContext] = useState<string>('');
  const [publishModalOpen, setPublishModalOpen] = useState(false);
  const [kaiSettingsOpen, setKaiSettingsOpen] = useState(false);
  const [installingMaleVoice, setInstallingMaleVoice] = useState(false);
  const [isOrchestrating, setIsOrchestrating] = useState(false);
  const [autonomousAnnouncement, setAutonomousAnnouncement] = useState<string | null>(null);
  const [trinityState, setTrinityState] = useState<SokTrinityState>(() => loadTrinityState());
  const [selectedDynamicToolId, setSelectedDynamicToolId] = useState<string | null>(null);
  const [requestedKaiSection, setRequestedKaiSection] = useState<KaiInnerSection | null>(null);

  const activeVoiceProfile: SokKaiVoiceProfile = useMemo(
    () => ({
      ...DEFAULT_VOICE_PROFILE,
      ...(settings.voiceProfile || {}),
    }),
    [settings.voiceProfile]
  );

  const activePayPalConfig: SokPayPalConfig = useMemo(
    () => ({
      ...DEFAULT_PAYPAL_CONFIG,
      ...(settings.paypalConfig || {}),
    }),
    [settings.paypalConfig]
  );

  const draggedConvIdRef = useRef<string | null>(null);
  const taskControllersRef = useRef<Map<string, AbortController>>(new Map());
  const sendPromptRef = useRef<
    ((customPrompt?: string, customMode?: SokMode, opts?: { fromVoice?: boolean; resumeContext?: string; reuseTaskId?: string }) => Promise<void>) | null
  >(null);
  const voiceIntentHandlerRef = useRef<((exactCommand: string) => void) | null>(null);
  const lastCycleContentFingerprintRef = useRef<string | null>(null);
  const lastAnnouncementTimerRef = useRef<number | null>(null);

  const {
    isListening,
    isSpeaking,
    isLiveActive,
    liveTranscript,
    voiceError,
    wakeState,
    wakeTranscript,
    tvReplySubtitle,
    activeKaiGreeting,
    availableVoices,
    aiVoiceStatus,
    clearTvSubtitle,
    speakText,
    stopSpeaking,
    startListening,
    startLiveVoice,
    startWakeWordMode,
    ensureWakeWordStandby,
    stopWakeWordMode,
    triggerWakeActivation,
  } = useSpeechAndVoice(
    (exactCommand) => {
      voiceIntentHandlerRef.current?.(exactCommand);
    },
    (liveText) => {
      setInput(liveText);
    },
    activeVoiceProfile
  );

  // Always-on standby mode: keeps Kai ready without requiring mic clicks;
  // also re-arms automatically on first user gesture if browser blocks initial AudioContext/SpeechRecognition.
  useEffect(() => {
    if (!settings.wakeWordEnabled) return;
    ensureWakeWordStandby();
    const resumeOnFirstGesture = () => {
      ensureWakeWordStandby();
    };
    window.addEventListener('pointerdown', resumeOnFirstGesture, { once: true, passive: true });
    window.addEventListener('keydown', resumeOnFirstGesture, { once: true, passive: true });
    return () => {
      window.removeEventListener('pointerdown', resumeOnFirstGesture);
      window.removeEventListener('keydown', resumeOnFirstGesture);
    };
  }, [ensureWakeWordStandby, settings.wakeWordEnabled]);

  const findScrollableAt = useCallback((x: number, y: number): HTMLElement | null => {
    let node = document.elementFromPoint(x, y) as HTMLElement | null;
    while (node && node !== document.body) {
      const style = window.getComputedStyle(node);
      if (
        (style.overflowY === 'auto' || style.overflowY === 'scroll') &&
        node.scrollHeight > node.clientHeight
      ) {
        return node;
      }
      node = node.parentElement;
    }
    return null;
  }, []);

  const inspectTargetAt = useCallback(
    (x: number, y: number): GcmContextTarget => {
      const el = document.elementFromPoint(x, y) as HTMLElement | null;
      const creationEl = el?.closest('[data-sok-creation-id]') as HTMLElement | null;
      if (creationEl) {
        const id = creationEl.getAttribute('data-sok-creation-id') || undefined;
        const label = creationEl.getAttribute('data-sok-name') || 'Criação S.O.K';
        return { x, y, label, kind: 'creation', id };
      }
      const convEl = el?.closest('[data-sok-conv-id]') as HTMLElement | null;
      if (convEl) {
        const id = convEl.getAttribute('data-sok-conv-id') || undefined;
        const label = convEl.getAttribute('data-sok-name') || 'Conversa';
        return { x, y, label, kind: 'conversation', id };
      }
      const folderEl = el?.closest('[data-sok-folder-id]') as HTMLElement | null;
      if (folderEl) {
        const id = folderEl.getAttribute('data-sok-folder-id') || undefined;
        const label = folderEl.getAttribute('data-sok-name') || 'Pasta';
        return { x, y, label, kind: 'folder', id };
      }
      const articleEl = el?.closest('article') as HTMLElement | null;
      const textContent = articleEl?.innerText?.trim();
      return {
        x,
        y,
        label: textContent ? 'Mensagem K-AI' : 'Ações Rápidas S.O.K',
        kind: textContent ? 'message' : 'general',
        textContent,
      };
    },
    []
  );

  const {
    isActive: gcmActive,
    gestureMode: gcmGestureMode,
    statusMessage: gcmStatusMessage,
    pointer: gcmPointer,
    startGcm,
    stopGcm,
  } = useHandGestures({
    onClickAt: (x, y) => {
      const el = document.elementFromPoint(x, y) as HTMLElement | null;
      if (!el) return;
      const target = el.closest(
        'button, a, input, textarea, select, [role="button"], [data-sok-conv-id], [data-sok-folder-id]'
      ) as HTMLElement | null;
      const clickable = target || el;
      clickable.focus?.();
      clickable.click?.();
    },
    onDoubleClickRenameAt: (x, y) => {
      const el = document.elementFromPoint(x, y) as HTMLElement | null;
      if (!el) return;
      const editable = el.closest('[data-sok-editable]') as HTMLElement | null;
      if (editable) {
        const kind = editable.getAttribute('data-sok-editable') as
          | 'conversation'
          | 'folder'
          | 'creation'
          | null;
        const id =
          editable.getAttribute('data-sok-conv-id') ||
          editable.getAttribute('data-sok-folder-id') ||
          editable.getAttribute('data-sok-creation-id') ||
          '';
        const currentName = editable.getAttribute('data-sok-name') || 'Item';
        if (kind && id) {
          setGcmContextMenu(null);
          setGcmRenameTarget({ x, y, kind, id, currentName });
          return;
        }
      }
      const inputEl = el.closest('input, textarea') as HTMLInputElement | HTMLTextAreaElement | null;
      if (inputEl) {
        inputEl.focus();
        inputEl.click();
      }
    },
    onDragStartAt: (x, y) => {
      const el = document.elementFromPoint(x, y) as HTMLElement | null;
      const convEl = el?.closest('[data-sok-conv-id]') as HTMLElement | null;
      draggedConvIdRef.current = convEl?.getAttribute('data-sok-conv-id') || null;
    },
    onDragMoveAt: (x, y, dy) => {
      if (!draggedConvIdRef.current && Math.abs(dy) > 1) {
        const scrollable = findScrollableAt(x, y);
        scrollable?.scrollBy({ top: -dy * 1.5 });
      }
    },
    onDragEndAt: (x, y) => {
      const convId = draggedConvIdRef.current;
      draggedConvIdRef.current = null;
      if (!convId) return;
      const el = document.elementFromPoint(x, y) as HTMLElement | null;
      const folderEl = el?.closest('[data-sok-folder-id]') as HTMLElement | null;
      const targetFolderId = folderEl?.getAttribute('data-sok-folder-id');
      if (!targetFolderId || targetFolderId === 'all') return;
      const existing = conversations.find((c) => c.id === convId);
      if (!existing || existing.folderId === targetFolderId) return;
      setUndoStack((prev) => [
        {
          id: makeId('undo'),
          label: `Mover "${existing.title}"`,
          createdAt: Date.now(),
          conversations,
          folders,
          creations,
          activeConversationId,
        },
        ...prev,
      ].slice(0, 15));
      const updatedConv: SokConversation = {
        ...existing,
        folderId: targetFolderId,
        updatedAt: Date.now(),
      };
      setConversations((prev) => prev.map((c) => (c.id === convId ? updatedConv : c)));
      if (user) {
        void saveConversationToCloud(user.uid, updatedConv, false);
      }
    },
    onRightClickAt: (x, y) => {
      setGcmRenameTarget(null);
      setGcmContextMenu(inspectTargetAt(x, y));
    },
    onPeaceHelp: () => {
      void speakText(GCM_GESTURES_SPEECH_SUMMARY);
    },
    onToggleVoice: () => {
      void startListening((transcript) => {
        setInput(transcript);
      });
    },
    onScrollDelta: (x, y, dy) => {
      const scrollable = findScrollableAt(x, y);
      scrollable?.scrollBy({ top: dy });
    },
  }, gcmConfig);

  const handleUpdateGestureMapping = useCallback(
    (gestureId: GcmGestureId, commandId: GcmCommandId) => {
      setGcmConfig((prev) => {
        const next: GcmConfig = {
          ...prev,
          mappings: {
            ...prev.mappings,
            [gestureId]: commandId,
          },
        };
        saveGcmConfig(next);
        return next;
      });
    },
    []
  );

  const handleToggleGcmHaptic = useCallback(() => {
    setGcmConfig((prev) => {
      const next: GcmConfig = { ...prev, hapticEnabled: !prev.hapticEnabled };
      saveGcmConfig(next);
      return next;
    });
  }, []);

  const handleResetGcmConfig = useCallback(() => {
    saveGcmConfig(DEFAULT_GCM_CONFIG);
    setGcmConfig(DEFAULT_GCM_CONFIG);
  }, []);

  // Apply theme & large text classes immediately
  useEffect(() => {
    const root = document.documentElement;
    if (settings.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    if (settings.largeText) {
      root.classList.add('sok-large-text');
    } else {
      root.classList.remove('sok-large-text');
    }
    try {
      localStorage.setItem(STORAGE_KEYS.settings, JSON.stringify(settings));
    } catch {
      // Ignore quota errors
    }
  }, [settings]);

  // Persist tasks locally for pause/resume continuity and Dashboard analytics
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.tasks, JSON.stringify(tasks.slice(0, 200)));
    } catch {
      // Ignore storage limits
    }
  }, [tasks]);

  // Persist local cache for offline & instant startup
  useEffect(() => {
    if (user) return;
    try {
      localStorage.setItem(STORAGE_KEYS.folders, JSON.stringify(folders));
      localStorage.setItem(STORAGE_KEYS.conversations, JSON.stringify(conversations));
      localStorage.setItem(STORAGE_KEYS.messages, JSON.stringify(messagesByConv));
      localStorage.setItem(STORAGE_KEYS.creations, JSON.stringify(creations));
    } catch {
      // Ignore storage limits
    }
  }, [user, folders, conversations, messagesByConv, creations]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.reminders, JSON.stringify(reminders.slice(0, 50)));
    } catch {
      // Ignore storage limits
    }
  }, [reminders]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.undo, JSON.stringify(undoStack.slice(0, 15)));
    } catch {
      // Ignore storage limits
    }
  }, [undoStack]);

  const pushAutonomousAnnouncement = useCallback(
    (msg: string, shouldSpeak = false) => {
      setAutonomousAnnouncement(msg);
      if (lastAnnouncementTimerRef.current) {
        window.clearTimeout(lastAnnouncementTimerRef.current);
      }
      lastAnnouncementTimerRef.current = window.setTimeout(() => {
        setAutonomousAnnouncement((cur) => (cur === msg ? null : cur));
      }, 6500);
      if (shouldSpeak && activeVoiceProfile.liveAutonomousAnnouncements) {
        void speakText(msg);
      }
    },
    [activeVoiceProfile.liveAutonomousAnnouncements, speakText]
  );

  useEffect(() => {
    saveTrinityState(trinityState);
  }, [trinityState]);

  // Prompt Orquestrador Mestre Watcher:
  // Continuously inspects S.O.K > K-AI > Cérebro > Memória > Prompts (1..N) AND S.O.K > K-AI > Laboratório
  // and replicates any addition/edit through S.O.K -> K-AI -> K-B.D -> K-O.R
  useEffect(() => {
    const fingerprint = computeOrchestratorFingerprint(trinityState);

    if (lastCycleContentFingerprintRef.current === null) {
      lastCycleContentFingerprintRef.current = fingerprint;
      return;
    }

    if (lastCycleContentFingerprintRef.current === fingerprint) {
      return;
    }

    lastCycleContentFingerprintRef.current = fingerprint;
    setIsOrchestrating(true);
    const swept = runMasterOrchestratorSweep(trinityState, {
      recognizedNames: activeVoiceProfile.recognizedNames,
      reason: 'Alteração ou novo projeto/prompt detectado em K-AI (Laboratório / Memória > Prompts)',
    });

    // Update next fingerprint synchronously with normalized prompts + lab projects so sweep doesn't re-trigger
    lastCycleContentFingerprintRef.current = computeOrchestratorFingerprint(swept.nextState);

    setTrinityState(swept.nextState);
    if (isOnline) {
      void persistCreationFilesToSokSource(
        swept.generatedFiles,
        'Prompt Orquestrador Mestre · Ciclo Automático S.O.K (Prompts & Laboratório)'
      );
    }
    pushAutonomousAnnouncement(swept.announcementText, true);
    const doneTimer = window.setTimeout(() => setIsOrchestrating(false), 1200);
    return () => window.clearTimeout(doneTimer);
  }, [trinityState, activeVoiceProfile.recognizedNames, isOnline, pushAutonomousAnnouncement]);

  // Sync Node background daemon status, reminders, connectors & release status when online
  useEffect(() => {
    if (!isOnline) return;
    let active = true;
    void getSokAutomationStatus().then((st) => {
      if (!active || !st) return;
      setAutomationStatus(st);
      if (st.reminders.length > 0) {
        setReminders((prev) => {
          const map = new Map<string, SokReminder>();
          for (const r of prev) map.set(r.id, r);
          for (const r of st.reminders) map.set(r.id, r);
          return Array.from(map.values()).sort((a, b) => a.dueAt - b.dueAt);
        });
      }
    });
    void getSokConnectors().then((res) => {
      if (!active || !res) return;
      setConnectors((prev) => {
        const merged = SOK_CONNECTORS.map((def) => {
          const localItem = prev.find((c) => c.id === def.id);
          const srvItem = res.connectors.find((c) => c.id === def.id);
          const connected = Boolean(localItem?.connected || srvItem?.connected);
          return {
            id: def.id,
            connected,
            connectedAt: localItem?.connectedAt || srvItem?.connectedAt,
            accountLabel: localItem?.accountLabel || srvItem?.accountLabel,
          };
        });
        saveConnectorStates(merged);
        return merged;
      });
    });
    void getSokReleaseStatus().then((rel) => {
      if (!active || !rel) return;
      setReleaseStatus(rel.status);
      if (rel.bridgeFiles.length > 0) {
        setBridgeFiles(rel.bridgeFiles);
      }
    });
    void getSokAgentModules().then((mods) => {
      if (!active || mods.length === 0) return;
      setAgentModules(mods);
      saveSokAgentModules(mods);
    });
    void getSokVersionHistory().then((vers) => {
      if (!active || vers.length === 0) return;
      setVersionHistory(vers);
      saveClientVersionHistory(vers);
    });
    void getSokServerMemory().then((srvMem) => {
      if (!active || srvMem.length === 0) return;
      setMemoryItems((prev) => {
        const seen = new Set(prev.map((m) => `${m.kind}:${m.content.toLowerCase()}`));
        const additions = srvMem.filter((m) => !seen.has(`${m.kind}:${m.content.toLowerCase()}`));
        if (additions.length === 0) return prev;
        return [...additions, ...prev].slice(0, 80);
      });
    });
    return () => {
      active = false;
    };
  }, [isOnline]);

  // Persist connector state locally (strictly zero passwords) and keep bridge manifest updated
  useEffect(() => {
    saveConnectorStates(connectors);
    const activeIds = connectors.filter((c) => c.connected).map((c) => c.id);
    setBridgeFiles(buildKaiAppBridgeFiles(activeIds));
  }, [connectors]);

  // Check due reminders every 30s and notify user
  useEffect(() => {
    const checkDue = () => {
      const now = Date.now();
      let triggeredTitle: string | null = null;
      setReminders((prev) => {
        let changed = false;
        const next = prev.map((r) => {
          if (!r.completed && !r.notified && r.dueAt <= now) {
            changed = true;
            triggeredTitle = r.title;
            return { ...r, notified: true };
          }
          return r;
        });
        return changed ? next : prev;
      });
      if (triggeredTitle) {
        setNoticeBanner(`Lembrete S.O.K: ${triggeredTitle}`);
        sendSokNotification('Lembrete S.O.K · K-AI', triggeredTitle);
        playAcousticBeeps(2, 880);
      }
    };
    checkDue();
    const timer = window.setInterval(checkDue, 30000);
    return () => window.clearInterval(timer);
  }, []);

  // Optional Firebase Auth & Cloud Sync (never blocks startup)
  useEffect(() => {
    const unsubAuth = subscribeAuth(async (firebaseUser) => {
      setUser(firebaseUser);
      if (!firebaseUser) return;

      const label = firebaseUser.email || firebaseUser.displayName || 'Conta Google';
      setConnectors((prev) =>
        prev.map((c) =>
          c.id === 'google' || c.id === 'firebase'
            ? { ...c, connected: true, connectedAt: c.connectedAt || Date.now(), accountLabel: label }
            : c
        )
      );

      try {
        const cloudSettings = await ensureUserProfile(firebaseUser, settings);
        if (cloudSettings) {
          setSettings((prev) => ({
            ...prev,
            theme: cloudSettings.theme,
            largeText: cloudSettings.largeText,
            tutorialDone: cloudSettings.tutorialDone,
          }));
        }
        const loadedProfile = await loadUserProfileData(firebaseUser.uid);
        if (loadedProfile) {
          setProfileData((prev) => {
            const merged: SokUserProfileData = {
              ...prev,
              ...loadedProfile,
              displayName:
                loadedProfile.displayName || firebaseUser.displayName || prev.displayName,
              email: loadedProfile.email || firebaseUser.email || prev.email,
            };
            saveLocalProfileData(merged);
            return merged;
          });
        } else {
          setProfileData((prev) => {
            const next: SokUserProfileData = {
              ...prev,
              displayName: firebaseUser.displayName || prev.displayName,
              email: firebaseUser.email || prev.email,
            };
            saveLocalProfileData(next);
            return next;
          });
        }
      } catch (err) {
        setErrorBanner(err instanceof Error ? err.message : 'Erro ao sincronizar perfil.');
      }
    });
    return () => unsubAuth();
  }, []);

  useEffect(() => {
    if (!user) return;
    const unsubFolders = subscribeUserFolders(user.uid, (cloudFolders) => {
      if (cloudFolders.length === 0) {
        DEFAULT_FOLDERS.forEach((f) => {
          void saveFolderToCloud(user.uid, { ...f, ownerId: sanitizeFirestoreId(user.uid) });
        });
      } else {
        setFolders(cloudFolders);
      }
    });
    const unsubConvs = subscribeUserConversations(user.uid, (cloudConvs) => {
      setConversations(cloudConvs);
    });
    const unsubCreations = subscribeUserCreations(user.uid, (cloudCreations) => {
      setCreations(cloudCreations);
    });
    const unsubPosts = subscribeUserBlogPosts(user.uid, (cloudPosts) => {
      setBlogPosts(cloudPosts);
      saveLocalBlogPosts(cloudPosts);
    });

    return () => {
      unsubFolders();
      unsubConvs();
      unsubCreations();
      unsubPosts();
    };
  }, [user]);

  useEffect(() => {
    if (!user || !activeConversationId) return;
    const unsubMsgs = subscribeConversationMessages(user.uid, activeConversationId, (msgs) => {
      setMessagesByConv((prev) => ({ ...prev, [activeConversationId]: msgs }));
    });
    return () => unsubMsgs();
  }, [user, activeConversationId]);

  const activeMessages = useMemo(
    () => (activeConversationId ? messagesByConv[activeConversationId] || [] : []),
    [activeConversationId, messagesByConv]
  );

  const creationsMap = useMemo(() => {
    const map: Record<string, SokCreation> = {};
    for (const c of creations) map[c.id] = c;
    return map;
  }, [creations]);

  const runningTasks = useMemo(
    () => tasks.filter((t) => t.status === 'running'),
    [tasks]
  );
  const visibleTasks = useMemo(
    () => tasks.filter((t) => t.status === 'running' || t.status === 'paused').slice(0, 4),
    [tasks]
  );

  const dynamicTopbarTools = useMemo(
    () => trinityState.dynamicTools.filter((t) => t.enabled && t.position === 'topbar'),
    [trinityState.dynamicTools]
  );
  const dynamicComposerTools = useMemo(
    () => trinityState.dynamicTools.filter((t) => t.enabled && t.position === 'composer'),
    [trinityState.dynamicTools]
  );
  const dynamicSidebarTools = useMemo(
    () => trinityState.dynamicTools.filter((t) => t.enabled && t.position === 'sidebar'),
    [trinityState.dynamicTools]
  );
  const selectedDynamicTool = useMemo(
    () => trinityState.dynamicTools.find((t) => t.id === selectedDynamicToolId) || null,
    [selectedDynamicToolId, trinityState.dynamicTools]
  );

  const handleOpenDynamicTool = useCallback((tool: SokDynamicTool) => {
    setSelectedDynamicToolId(tool.id);
    setActiveTab('agents');
  }, []);

  const handleToggleDynamicTool = useCallback((toolId: string) => {
    setTrinityState((prev) => {
      const snap = createTrinityUndoSnapshot(prev, 'Alternar status de ferramenta KAI');
      return {
        ...prev,
        dynamicTools: prev.dynamicTools.map((t) =>
          t.id === toolId ? { ...t, enabled: !t.enabled, updatedAt: Date.now() } : t
        ),
        undoSnapshots: [snap, ...prev.undoSnapshots].slice(0, 12),
      };
    });
  }, []);

  const handleChangeDynamicToolPosition = useCallback((toolId: string, pos: SokToolPosition) => {
    setTrinityState((prev) => {
      const snap = createTrinityUndoSnapshot(prev, 'Reposicionar botão da ferramenta KAI');
      return {
        ...prev,
        dynamicTools: prev.dynamicTools.map((t) =>
          t.id === toolId ? { ...t, position: pos, updatedAt: Date.now() } : t
        ),
        undoSnapshots: [snap, ...prev.undoSnapshots].slice(0, 12),
      };
    });
    setNoticeBanner('Posição do botão atualizada em tempo real no KAI APP.');
  }, []);

  const handleEvolveDynamicTool = useCallback(
    (tool: SokDynamicTool, instruction: string) => {
      const clean = normalizeKorvilNames(instruction, activeVoiceProfile.recognizedNames);
      setTrinityState((prev) => {
        const { nextState } = applyDynamicToolFromTrinity(prev, {
          name: tool.name,
          description: clean,
          prompt: clean,
          position: tool.position,
          evolveExisting: true,
        });
        return nextState;
      });
      pushAutonomousAnnouncement(`Ferramenta "${tool.name}" evoluída mantendo o que já funcionava.`);
    },
    [activeVoiceProfile.recognizedNames, pushAutonomousAnnouncement]
  );

  const handleDeleteDynamicTool = useCallback((toolId: string) => {
    setTrinityState((prev) => {
      const target = prev.dynamicTools.find((t) => t.id === toolId);
      const snap = createTrinityUndoSnapshot(prev, `Remover "${target?.name || toolId}"`);
      return {
        ...prev,
        dynamicTools: prev.dynamicTools.filter((t) => t.id !== toolId),
        undoSnapshots: [snap, ...prev.undoSnapshots].slice(0, 12),
      };
    });
  }, []);

  const updateSettings = useCallback(
    (patch: Partial<SokUserSettings>) => {
      setSettings((prev) => {
        const next = { ...prev, ...patch };
        if (user) {
          void saveUserSettingsToCloud(user.uid, next);
        }
        return next;
      });
    },
    [user]
  );

  const handleDiscoverAndInstallMaleVoice = useCallback(async () => {
    setInstallingMaleVoice(true);
    try {
      const res = await discoverAndInstallMaleVoice();
      const nextVoiceProfile: SokKaiVoiceProfile = {
        ...activeVoiceProfile,
        voiceGender: 'male',
        ttsVoiceName: res.installedProfile.ttsVoiceName,
        voiceName: '',
        voicePitch: res.installedProfile.voicePitch,
        voiceRate: res.installedProfile.voiceRate,
        installedMaleVoicePackage: res.installedProfile.installedMaleVoicePackage,
      };
      updateSettings({ voiceProfile: nextVoiceProfile });
      setTrinityState((prev) => {
        const filtered = prev.draftFiles.filter((f) => f.path !== res.filePath);
        const nextState: SokTrinityState = {
          ...prev,
          draftFiles: [
            { path: res.filePath, content: res.code, updatedAt: Date.now() },
            ...filtered,
          ],
        };
        saveTrinityState(nextState);
        return nextState;
      });
      setMemoryItems(
        rememberInSok(
          'preference',
          `Voz masculina "${res.installedProfile.ttsVoiceName}" instalada da web (${res.filePath}).`
        )
      );
      setNoticeBanner('Voz masculina buscada na internet e instalada no Kai!');
      void speakText(
        'Voz masculina instalada com sucesso! A partir de agora estou falando com voz masculina em todo o chat.'
      );
    } catch (err) {
      setErrorBanner(
        err instanceof Error ? err.message : 'Erro ao buscar e instalar voz masculina.'
      );
    } finally {
      setInstallingMaleVoice(false);
    }
  }, [activeVoiceProfile, speakText, updateSettings]);

  const handleToggleWakeWord = useCallback(() => {
    if (wakeState !== 'off') {
      stopWakeWordMode();
      updateSettings({ wakeWordEnabled: false });
    } else {
      startWakeWordMode();
      updateSettings({ wakeWordEnabled: true });
    }
  }, [wakeState, stopWakeWordMode, startWakeWordMode, updateSettings]);

  const handleToggleGcm = useCallback(async () => {
    if (gcmActive) {
      stopGcm();
      updateSettings({ gcmEnabled: false });
      void speakText('Gestos de mão GCM desativados.');
      return;
    }
    const started = await startGcm();
    if (started) {
      updateSettings({ gcmEnabled: true });
      void speakText(GCM_GESTURES_SPEECH_SUMMARY);
    } else {
      updateSettings({ gcmEnabled: false });
    }
  }, [gcmActive, startGcm, stopGcm, updateSettings, speakText]);

  const handleAddMemory = useCallback(
    (kind: SokMemoryItem['kind'], content: string) => {
      setMemoryItems(rememberInSok(kind, content));
      if (isOnline) {
        void saveSokServerMemory(kind, content);
      }
    },
    [isOnline]
  );

  const handleDeleteMemory = useCallback((id: string) => {
    setMemoryItems(deleteSokMemory(id));
  }, []);

  const pushUndoSnapshot = useCallback(
    (label: string) => {
      const entry: SokUndoEntry = {
        id: makeId('undo'),
        label,
        createdAt: Date.now(),
        conversations,
        folders,
        creations,
        activeConversationId,
      };
      setUndoStack((prev) => [entry, ...prev].slice(0, 15));
    },
    [activeConversationId, conversations, creations, folders]
  );

  const handleUndo = useCallback(() => {
    const latestTrinity = trinityState.undoSnapshots[0];
    const latestApp = undoStack[0];

    if (latestTrinity && (!latestApp || latestTrinity.createdAt >= latestApp.createdAt)) {
      setTrinityState((prev) => {
        const [snap, ...rest] = prev.undoSnapshots;
        if (!snap) return prev;
        setNoticeBanner(`Desfeito na Trindade (K-O.R): ${snap.label}`);
        return {
          ...prev,
          dynamicTools: snap.dynamicTools,
          draftFiles: snap.draftFiles,
          hierarchy: snap.hierarchy,
          kbdRecords: snap.kbdRecords,
          undoSnapshots: rest,
        };
      });
      return;
    }

    setUndoStack((prev) => {
      const [latest, ...rest] = prev;
      if (!latest) return prev;
      setConversations(latest.conversations);
      setFolders(latest.folders);
      setCreations(latest.creations);
      setActiveConversationId(latest.activeConversationId);
      setNoticeBanner(`Desfeito: ${latest.label}`);
      return rest;
    });
  }, [trinityState.undoSnapshots, undoStack]);

  const handleCreateFolder = async (name: string) => {
    const folder: SokFolder = {
      id: makeId('fld'),
      ownerId: user ? sanitizeFirestoreId(user.uid) : 'local',
      name,
      color: '#2563EB',
      order: folders.length,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    setFolders((prev) => [...prev, folder]);
    if (user) {
      await saveFolderToCloud(user.uid, folder);
    }
  };

  const handleDeleteConversation = async (id: string) => {
    const target = conversations.find((c) => c.id === id);
    if (target) {
      pushUndoSnapshot(`Excluir "${target.title}"`);
    }
    setConversations((prev) => prev.filter((c) => c.id !== id));
    if (activeConversationId === id) {
      setActiveConversationId(null);
    }
    if (user) {
      await deleteConversationFromCloud(user.uid, id);
    }
  };

  const handleDeleteCreation = async (creationId: string) => {
    const target = creations.find((c) => c.id === creationId);
    if (target) {
      pushUndoSnapshot(`Excluir "${target.title}"`);
    }
    setCreations((prev) => prev.filter((c) => c.id !== creationId));
    if (activeArtifact?.id === creationId) {
      setActiveArtifact(null);
    }
    if (user) {
      await deleteCreationFromCloud(user.uid, creationId);
    }
  };

  const connectedConnectorsCount = useMemo(
    () => connectors.filter((c) => c.connected).length,
    [connectors]
  );

  const openConnectorsModal = useCallback(
    (highlightId?: SokConnectorId, reason?: string) => {
      setConnectorHighlightId(highlightId || null);
      setConnectorRequiredReason(reason || null);
      setConnectorsModalOpen(true);
    },
    []
  );

  const openConnectorsWithWarning = useCallback(
    (connectorId: SokConnectorId, reason: string) => {
      setErrorBanner(reason);
      openConnectorsModal(connectorId, reason);
    },
    [openConnectorsModal]
  );

  const handleConnectOfficial = useCallback((id: SokConnectorId) => {
    const def = getConnectorDefinition(id);
    const a = document.createElement('a');
    a.href = def.officialAuthUrl;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setNoticeBanner(
      `Site oficial do conector ${def.name} aberto. Após confirmar lá, clique em "Confirmar" aqui no K-AI APP.`
    );
  }, []);

  const handleConfirmConnected = useCallback(
    (id: SokConnectorId) => {
      const def = getConnectorDefinition(id);
      const label =
        (id === 'google' || id === 'firebase') && user
          ? user.email || user.displayName || 'Conta Google'
          : 'Autorizado no site oficial';
      const now = Date.now();
      setConnectors((prev) =>
        prev.map((c) =>
          c.id === id ? { ...c, connected: true, connectedAt: now, accountLabel: label } : c
        )
      );
      if (connectorHighlightId === id) {
        setConnectorHighlightId(null);
        setConnectorRequiredReason(null);
      }
      setErrorBanner(null);
      setNoticeBanner(`Conector ${def.name} ativado (${def.savesTarget}).`);
      void toggleSokConnector(id, true, label);
    },
    [connectorHighlightId, user]
  );

  const handleDisconnectConnector = useCallback((id: SokConnectorId) => {
    const def = getConnectorDefinition(id);
    setConnectors((prev) =>
      prev.map((c) =>
        c.id === id ? { ...c, connected: false, connectedAt: undefined, accountLabel: undefined } : c
      )
    );
    setNoticeBanner(`Conector ${def.name} desconectado.`);
    void toggleSokConnector(id, false);
  }, []);

  const handleGuardedShareWhatsApp = useCallback(
    (title: string, content: string) => {
      if (!isConnectorConnected(connectors, 'whatsapp')) {
        openConnectorsWithWarning(
          'whatsapp',
          'Conecte o WhatsApp primeiro nos Conectores antes de enviar criações para o WhatsApp.'
        );
        return;
      }
      shareToWhatsApp(title, content);
    },
    [connectors, openConnectorsWithWarning]
  );

  const handleGuardedSaveDrive = useCallback(
    (title: string, content: string, filename: string) => {
      if (!isConnectorConnected(connectors, 'google_drive')) {
        openConnectorsWithWarning(
          'google_drive',
          'Conecte o Google Drive primeiro nos Conectores antes de salvar arquivos no Drive.'
        );
        return;
      }
      exportToGoogleDrivePackage(title, content, filename);
    },
    [connectors, openConnectorsWithWarning]
  );

  const handlePublishCreation = useCallback(
    async (creation: SokCreation) => {
      const nextPublished = !creation.published;
      if (nextPublished && !isConnectorConnected(connectors, 'github')) {
        openConnectorsWithWarning(
          'github',
          'Conecte o GitHub primeiro nos Conectores antes de publicar esta criação no repositório.'
        );
        return;
      }

      let repoPath = creation.repoPath;
      let repoCommitUrl = creation.repoCommitUrl;

      if (nextPublished && creation.code && creatorToken) {
        const isHtml = creation.type !== 'code';
        const ext = isHtml ? 'html' : creation.language || 'txt';
        const slug =
          creation.title
            .toLowerCase()
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .replace(/[^a-z0-9]+/g, '-')
            .replace(/^-+|-+$/g, '')
            .slice(0, 48) || 'criacao';
        const targetPath = repoPath || `creations/${slug}.${ext}`;

        try {
          const committed = await commitCreationToRepo(creatorToken, {
            filePath: targetPath,
            content: creation.code,
            commitMessage: `feat(sok): publica ${creation.title}`,
            saveLocalCopy: true,
          });
          repoPath = committed.path;
          repoCommitUrl = committed.commitUrl;
        } catch (err) {
          setErrorBanner(
            err instanceof Error
              ? err.message
              : 'Erro ao commitar no GitHub. Verifique o SOK_REPO_TOKEN no cofre.'
          );
        }
      }

      setCreations((prev) =>
        prev.map((c) =>
          c.id === creation.id
            ? { ...c, published: nextPublished, repoPath, repoCommitUrl, updatedAt: Date.now() }
            : c
        )
      );
      if (activeArtifact?.id === creation.id) {
        setActiveArtifact((prev) =>
          prev ? { ...prev, published: nextPublished, repoPath, repoCommitUrl } : prev
        );
      }
      if (user) {
        await publishCreationInCloud(user.uid, creation.id, nextPublished, repoPath, repoCommitUrl);
      }
      if (nextPublished && creation.code && creation.type !== 'code' && !repoCommitUrl) {
        const blob = new Blob([creation.code], { type: 'text/html;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${creation.title.replace(/[^a-z0-9]/gi, '_').toLowerCase()}_publicado.html`;
        a.click();
        URL.revokeObjectURL(url);
      }
    },
    [activeArtifact?.id, connectors, creatorToken, openConnectorsWithWarning, user]
  );

  const handleSaveRename = useCallback(
    (target: GcmRenameTarget, newName: string) => {
      setGcmRenameTarget(null);
      pushUndoSnapshot(`Renomear "${target.currentName}"`);
      if (target.kind === 'conversation') {
        const conv = conversations.find((c) => c.id === target.id);
        if (!conv) return;
        const updated: SokConversation = { ...conv, title: newName, updatedAt: Date.now() };
        setConversations((prev) => prev.map((c) => (c.id === target.id ? updated : c)));
        if (user) {
          void saveConversationToCloud(user.uid, updated, false);
        }
      } else if (target.kind === 'folder') {
        setFolders((prev) =>
          prev.map((f) => (f.id === target.id ? { ...f, name: newName, updatedAt: Date.now() } : f))
        );
        if (user) {
          void renameFolderInCloud(user.uid, target.id, newName);
        }
      } else if (target.kind === 'creation') {
        setCreations((prev) =>
          prev.map((c) =>
            c.id === target.id ? { ...c, title: newName, updatedAt: Date.now() } : c
          )
        );
        if (activeArtifact?.id === target.id) {
          setActiveArtifact((prev) => (prev ? { ...prev, title: newName } : prev));
        }
        if (user) {
          void renameCreationInCloud(user.uid, target.id, newName);
        }
      }
    },
    [activeArtifact?.id, conversations, pushUndoSnapshot, user]
  );

  const handleGcmContextAction = useCallback(
    async (
      action:
        | 'open'
        | 'edit'
        | 'share'
        | 'delete'
        | 'duplicate'
        | 'print'
        | 'publish'
        | 'speak'
        | 'move',
      target: GcmContextTarget
    ) => {
      setGcmContextMenu(null);

      if (action === 'open') {
        if (target.kind === 'creation' && target.id && creationsMap[target.id]) {
          setActiveArtifact(creationsMap[target.id]);
          setActiveTab('chat');
        } else if (target.kind === 'conversation' && target.id) {
          setActiveConversationId(target.id);
          setActiveTab('chat');
        } else if (target.kind === 'folder' && target.id) {
          setActiveFolderId(target.id);
        }
        return;
      }

      if (action === 'edit') {
        if (target.kind === 'creation' && target.id && creationsMap[target.id]) {
          handleEditCreation(creationsMap[target.id]);
        } else if (target.id && (target.kind === 'conversation' || target.kind === 'folder')) {
          setGcmRenameTarget({
            x: target.x,
            y: target.y,
            kind: target.kind,
            id: target.id,
            currentName: target.label,
          });
        }
        return;
      }

      if (action === 'share') {
        const shareText =
          target.kind === 'creation' && target.id && creationsMap[target.id]
            ? creationsMap[target.id].repoCommitUrl ||
              creationsMap[target.id].code ||
              creationsMap[target.id].title
            : target.textContent || target.label;
        try {
          if (navigator.share) {
            await navigator.share({ title: target.label, text: shareText.slice(0, 1000) });
          } else {
            await navigator.clipboard.writeText(shareText);
          }
        } catch {
          // Ignore share cancel
        }
        return;
      }

      if (action === 'delete') {
        if (target.kind === 'creation' && target.id) {
          await handleDeleteCreation(target.id);
        } else if (target.kind === 'conversation' && target.id) {
          await handleDeleteConversation(target.id);
        }
        return;
      }

      if (action === 'duplicate') {
        if (target.kind === 'creation' && target.id && creationsMap[target.id]) {
          const original = creationsMap[target.id];
          const copy: SokCreation = {
            ...original,
            id: makeId('crt'),
            title: `${original.title} (Cópia)`,
            published: false,
            repoCommitUrl: undefined,
            createdAt: Date.now(),
            updatedAt: Date.now(),
          };
          setCreations((prev) => [copy, ...prev]);
          if (user) {
            void saveCreationToCloud(user.uid, copy);
          }
        }
        return;
      }

      if (action === 'print') {
        if (target.kind === 'creation' && target.id && creationsMap[target.id]) {
          setActiveArtifact(creationsMap[target.id]);
          setTimeout(() => window.print(), 260);
        } else {
          window.print();
        }
        return;
      }

      if (action === 'publish') {
        if (target.kind === 'creation' && target.id && creationsMap[target.id]) {
          await handlePublishCreation(creationsMap[target.id]);
        } else {
          setActiveTab('system');
        }
        return;
      }

      if (action === 'speak') {
        const text =
          target.textContent ||
          (target.kind === 'creation' && target.id && creationsMap[target.id]
            ? `${creationsMap[target.id].title}. ${creationsMap[target.id].prompt}`
            : target.label);
        void speakText(text);
        return;
      }

      if (action === 'move' && target.kind === 'conversation' && target.id && folders.length > 1) {
        const conv = conversations.find((c) => c.id === target.id);
        if (!conv) return;
        pushUndoSnapshot(`Mover "${conv.title}"`);
        const idx = folders.findIndex((f) => f.id === conv.folderId);
        const nextFolder = folders[(idx + 1) % folders.length];
        if (!nextFolder) return;
        const updatedConv: SokConversation = {
          ...conv,
          folderId: nextFolder.id,
          updatedAt: Date.now(),
        };
        setConversations((prev) => prev.map((c) => (c.id === conv.id ? updatedConv : c)));
        if (user) {
          void saveConversationToCloud(user.uid, updatedConv, false);
        }
      }
    },
    [conversations, creationsMap, folders, handlePublishCreation, pushUndoSnapshot, speakText, user]
  );

  const handleEditCreation = (creation: SokCreation) => {
    const modeMap: Record<SokCreation['type'], SokMode> = {
      code: 'code',
      site: 'site',
      app: 'app',
      game3d: 'game3d',
      image: 'image',
      video: 'video',
      music: 'music',
      slides: 'slides',
      sheet: 'sheet',
      doc: 'doc',
    };
    setMode(modeMap[creation.type] || 'auto');
    setInput(`Editar "${creation.title}": `);
    setActiveTab('chat');
  };

  const resolveTargetFolder = useCallback(
    (usedMode: SokMode): string => {
      if (activeFolderId !== 'all') return activeFolderId;
      if (usedMode === 'site' || usedMode === 'app') return 'sites_apps';
      if (usedMode === 'image' || usedMode === 'video' || usedMode === 'music') return 'midia';
      if (usedMode === 'slides' || usedMode === 'sheet' || usedMode === 'doc') return 'docs';
      if (usedMode === 'code' || usedMode === 'game3d') return 'codigos';
      return folders[0]?.id || 'geral';
    },
    [activeFolderId, folders]
  );

  const handlePauseTask = (taskId: string) => {
    const ctrl = taskControllersRef.current.get(taskId);
    ctrl?.abort();
    taskControllersRef.current.delete(taskId);
    setTasks((prev) =>
      prev.map((t) =>
        t.id === taskId
          ? { ...t, status: 'paused', stage: 'Pausado — pronto para continuar', updatedAt: Date.now() }
          : t
      )
    );
  };

  const handleDismissTask = (taskId: string) => {
    const ctrl = taskControllersRef.current.get(taskId);
    ctrl?.abort();
    taskControllersRef.current.delete(taskId);
    setTasks((prev) => prev.filter((t) => t.id !== taskId));
  };

  const handleSendPrompt = useCallback(
    async (
      customPrompt?: string,
      customMode?: SokMode,
      opts?: { fromVoice?: boolean; resumeContext?: string; reuseTaskId?: string }
    ) => {
      const rawPrompt = (customPrompt ?? input).trim();
      const promptText = rawPrompt
        ? normalizeKorvilNames(rawPrompt, activeVoiceProfile.recognizedNames)
        : '';
      const usedMode = customMode ?? mode;
      if (!promptText && !attachment) return;

      if (!opts?.fromVoice && /^kai[\s,!]/i.test(promptText)) {
        playAcousticBeeps(1, 980);
      }

      setErrorBanner(null);
      setActiveTab('chat');
      if (!customPrompt) {
        setInput('');
      }

      const currentAttachment = attachment;
      setAttachment(null);

      const now = Date.now();
      const ownerId = user ? sanitizeFirestoreId(user.uid) : 'local';
      let convId = activeConversationId;
      let isNewConv = false;

      if (!convId) {
        convId = makeId('conv');
        isNewConv = true;
        const folderId = resolveTargetFolder(usedMode);
        const newConv: SokConversation = {
          id: convId,
          ownerId,
          folderId,
          title: promptText.slice(0, 48) || currentAttachment?.name || 'Nova conversa',
          preview: promptText.slice(0, 120),
          mode: usedMode,
          pinned: false,
          createdAt: now,
          updatedAt: now,
        };
        setConversations((prev) => [newConv, ...prev]);
        setActiveConversationId(convId);
        if (user) {
          await saveConversationToCloud(user.uid, newConv, true);
        }
      }

      const userMsg: SokMessage = {
        id: makeId('msg'),
        ownerId,
        conversationId: convId,
        role: 'user',
        text: promptText || `Analise o anexo: ${currentAttachment?.name}`,
        mode: usedMode,
        attachmentName: currentAttachment?.name,
        createdAt: now,
      };

      const prevHistory = (messagesByConv[convId] || []).map((m) => ({
        role: m.role,
        text: m.text,
      }));

      setMessagesByConv((prev) => ({
        ...prev,
        [convId!]: [...(prev[convId!] || []), userMsg],
      }));

      if (user) {
        await saveMessageToCloud(user.uid, userMsg);
      }

      const taskId = opts?.reuseTaskId || makeId('tsk');
      const controller = new AbortController();
      taskControllersRef.current.set(taskId, controller);

      const initialTask: SokAgentTask = {
        id: taskId,
        prompt: promptText || currentAttachment?.name || 'Tarefa S.O.K',
        mode: usedMode,
        conversationId: convId,
        status: 'running',
        stage: 'Agente S.O.K planejando e executando...',
        progress: 35,
        createdAt: now,
        updatedAt: now,
      };

      setTasks((prev) => {
        const exists = prev.some((t) => t.id === taskId);
        if (exists) {
          return prev.map((t) => (t.id === taskId ? initialTask : t));
        }
        return [initialTask, ...prev].slice(0, 200);
      });

      const gcmIntent = !currentAttachment ? detectGcmVoiceCommand(promptText) : null;
      if (gcmIntent) {
        let replyText = GCM_GESTURES_SPEECH_SUMMARY;
        let gcmEngine = 'S.O.K GCM · Controle por Mão';
        if (gcmIntent === 'activate') {
          const started = await startGcm();
          if (started) {
            updateSettings({ gcmEnabled: true });
            replyText = GCM_GESTURES_SPEECH_SUMMARY;
          } else {
            updateSettings({ gcmEnabled: false });
            replyText =
              'Não consegui acessar a câmera frontal agora, mas o S.O.K e a K-AI continuam funcionando normalmente sem gestos.';
          }
        } else if (gcmIntent === 'deactivate') {
          stopGcm();
          updateSettings({ gcmEnabled: false });
          replyText = 'Gestos de mão GCM desativados. Você pode reativar quando quiser dizendo "ativa o GCM".';
        }

        const gcmMsg: SokMessage = {
          id: makeId('msg'),
          ownerId,
          conversationId: convId,
          role: 'assistant',
          text: replyText,
          mode: usedMode,
          engine: gcmEngine,
          createdAt: Date.now(),
        };

        setMessagesByConv((prev) => ({
          ...prev,
          [convId!]: [...(prev[convId!] || []), gcmMsg],
        }));

        if (user) {
          await saveMessageToCloud(user.uid, gcmMsg);
        }

        setTasks((prev) =>
          prev.map((t) =>
            t.id === taskId
              ? { ...t, status: 'completed', stage: 'GCM atualizado', progress: 100, updatedAt: Date.now() }
              : t
          )
        );
        taskControllersRef.current.delete(taskId);
        void speakText(replyText);
        return;
      }

      // Autonomous Full-Day Mode ("Kai, cuida de tudo hoje")
      if (!currentAttachment && detectAutonomousDayCommand(promptText)) {
        const serverCycle = isOnline ? await runSokAutonomousToday(creatorToken) : null;
        if (serverCycle) {
          setAutomationStatus(serverCycle.status);
        }
        const summaryText = serverCycle
          ? `${serverCycle.summary}${serverCycle.repoCommit?.commitUrl ? `\n- Auto-commit GitHub: ${serverCycle.repoCommit.commitUrl}` : ''}`
          : `Rotina autônoma local S.O.K concluída:\n- ${conversations.length} conversa(s) e ${creations.length} criação(ões) organizadas e protegidas em cache local.\n- ${memoryItems.length} item(ns) de auto-aprendizado ativos.\n- ${reminders.filter((r) => !r.completed).length} lembrete(s) monitorados na agenda.`;

        setMemoryItems(
          rememberInSok(
            'lesson',
            `Rotina autônoma executada em ${new Date().toLocaleDateString('pt-BR')} (${creations.length} criações).`
          )
        );

        const autoMsg: SokMessage = {
          id: makeId('msg'),
          ownerId,
          conversationId: convId,
          role: 'assistant',
          text: summaryText,
          mode: usedMode,
          engine: 'S.O.K · Modo Autônomo Total',
          createdAt: Date.now(),
        };

        setMessagesByConv((prev) => ({
          ...prev,
          [convId!]: [...(prev[convId!] || []), autoMsg],
        }));

        if (user) {
          await saveMessageToCloud(user.uid, autoMsg);
        }

        setTasks((prev) =>
          prev.map((t) =>
            t.id === taskId
              ? { ...t, status: 'completed', stage: 'Rotina autônoma concluída', progress: 100, updatedAt: Date.now() }
              : t
          )
        );
        taskControllersRef.current.delete(taskId);
        setNoticeBanner('S.O.K concluiu a rotina autônoma de hoje!');
        sendSokNotification('S.O.K · Modo Autônomo Concluído', summaryText);
        playAcousticBeeps(2, 1040);
        void speakText('Pronto! Cuidei de tudo hoje: fiz auto-teste, auto-organização, auto-backup e conferi sua agenda.');
        return;
      }

      // Natural Auto-Reminder & Agenda Command
      const reminderIntent = !currentAttachment ? detectReminderIntent(promptText) : null;
      if (reminderIntent) {
        const localRem: SokReminder = {
          id: makeId('rem'),
          title: reminderIntent.title,
          dueAt: reminderIntent.dueAt,
          completed: false,
          notified: false,
          createdAt: Date.now(),
        };
        const serverSaved = isOnline ? await saveSokServerReminder(reminderIntent) : null;
        if (serverSaved) {
          setAutomationStatus(serverSaved.status);
        }
        const finalRem = serverSaved?.reminder || localRem;
        setReminders((prev) => [finalRem, ...prev]);

        const whenStr = new Date(finalRem.dueAt).toLocaleString('pt-BR');
        const remReply = `Lembrete agendado no S.O.K para **${whenStr}**: "${finalRem.title}". Vou notificar você automaticamente quando chegar a hora.`;
        const remMsg: SokMessage = {
          id: makeId('msg'),
          ownerId,
          conversationId: convId,
          role: 'assistant',
          text: remReply,
          mode: usedMode,
          engine: 'S.O.K · Auto-Agenda',
          createdAt: Date.now(),
        };
        setMessagesByConv((prev) => ({
          ...prev,
          [convId!]: [...(prev[convId!] || []), remMsg],
        }));
        if (user) {
          await saveMessageToCloud(user.uid, remMsg);
        }
        setTasks((prev) =>
          prev.map((t) =>
            t.id === taskId
              ? { ...t, status: 'completed', stage: 'Agendado', progress: 100, updatedAt: Date.now() }
              : t
          )
        );
        taskControllersRef.current.delete(taskId);
        sendSokNotification('S.O.K · Agenda Atualizada', `${finalRem.title} (${whenStr})`);
        void speakText(`Combinado, agendei para ${whenStr}.`);
        return;
      }

      // APK Download & App Install Intent ("baixe o app", "instale o app")
      if (!currentAttachment && parseCaiVoiceIntent(promptText).kind === 'install_app') {
        const linkInfo = await generateSokApkDownloadLink();
        const wantDirectDownload = /baixe|baixar|apk|download/i.test(promptText);
        const blobData = await fetchApkOrArtifactBlobUrl(linkInfo);

        if (wantDirectDownload && blobData) {
          const a = document.createElement('a');
          a.href = blobData.blobUrl;
          a.download = blobData.fileName;
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
        }

        const apkReply =
          `### Download Direto & Instalação do App Real (Android \`assembleRelease\`)\n` +
          `${linkInfo.message}\n\n` +
          `- **Instalar no Celular agora (1 Toque pelo navegador):** ${linkInfo.installPageUrl}\n` +
          (blobData
            ? `- **Link Temporário \`blob:\` gerado (${blobData.fileName} · ${Math.max(1, Math.round(blobData.sizeBytes / 1024))} KB):** ${blobData.blobUrl}\n`
            : '') +
          `- **Artefato empacotado por \`assembleRelease\` (\`${linkInfo.sourceBundleFileName}\`):** ${linkInfo.sourceArtifactUrl}\n` +
          `- **Endpoint direto do APK (\`${linkInfo.gradleSpec.applicationId} v${linkInfo.gradleSpec.versionName}\`):** ${linkInfo.serverApkEndpoint}\n` +
          `- **Script executado:** \`npm run build:apk\` · GitHub Releases: ${linkInfo.releasesUrl}`;

        const apkMsg: SokMessage = {
          id: makeId('msg'),
          ownerId,
          conversationId: convId,
          role: 'assistant',
          text: apkReply,
          mode: usedMode,
          engine: 'S.O.K · Gerador Android APK (build:apk)',
          createdAt: Date.now(),
        };

        setMessagesByConv((prev) => ({
          ...prev,
          [convId!]: [...(prev[convId!] || []), apkMsg],
        }));

        if (user) {
          await saveMessageToCloud(user.uid, apkMsg);
        }

        setTasks((prev) =>
          prev.map((t) =>
            t.id === taskId
              ? { ...t, status: 'completed', stage: 'Build & link blob gerados', progress: 100, updatedAt: Date.now() }
              : t
          )
        );
        taskControllersRef.current.delete(taskId);
        window.dispatchEvent(
          new CustomEvent('sok:open-app-installer', {
            detail: {
              autoDownload: wantDirectDownload,
              generatedLink: linkInfo,
              blobResult: blobData,
            },
          })
        );
        if (opts?.fromVoice) {
          void speakText(
            blobData
              ? `Compilei e gerei o link direto de download para ${blobData.fileName}, pacote ${linkInfo.gradleSpec.applicationId}.`
              : `Link de instalação e APK gerado para o pacote ${linkInfo.gradleSpec.applicationId}.`
          );
        }
        return;
      }

      // Prompt 1 & 7: Semantic recognition, **criar** highlighting & name confirmation check
      const forgeSemantic = !currentAttachment
        ? analyzeForgeSemanticCommand(promptText, trinityState)
        : null;
      if (forgeSemantic && forgeSemantic.nameConfirmations.length > 0) {
        setTrinityState((prev) => ({
          ...prev,
          pendingNameConfirmations: forgeSemantic.nameConfirmations.map((nc, idx) => ({
            id: `nc_${Date.now()}_${idx}`,
            term: nc.rawTerm,
            suggestedCorrection: nc.suggestion,
          })),
        }));
      }

      // Prompt 8 & 9: Full Cycle Execution (Prompts 1 -> last -> back to 1) from chat
      if (
        !currentAttachment &&
        /\b(executar?\s+(o\s+)?ciclo(\s+completo)?|rodar?\s+(o\s+)?ciclo|ciclo\s+1\s*(a|ate|até|->)\s*9)\b/i.test(
          promptText
        )
      ) {
        const { nextState, report, newAutoPrompt } = executeFullCyclePrompts(trinityState, promptText);
        setTrinityState(nextState);
        saveTrinityState(nextState);
        const cycleMsg: SokMessage = {
          id: makeId('msg'),
          ownerId,
          conversationId: convId,
          role: 'assistant',
          text:
            `### Ciclo S.O.K Executado (K-AI › Cérebro › Memória › Prompts)\n` +
            `- **Resultado:** ${report}\n` +
            `- **Novo Prompt Registrado na Sequência:** \`${newAutoPrompt.title}\`\n` +
            `- **Fluxo:** S.O.K → K-AI → K-B.D → K-O.R → K-AI (reiniciado para o Prompt 1).`,
          mode: usedMode,
          engine: 'S.O.K · Ciclo Contínuo 1 → N (Jarvis)',
          createdAt: Date.now(),
        };
        setMessagesByConv((prev) => ({
          ...prev,
          [convId!]: [...(prev[convId!] || []), cycleMsg],
        }));
        if (user) {
          await saveMessageToCloud(user.uid, cycleMsg);
        }
        setTasks((prev) =>
          prev.map((t) =>
            t.id === taskId
              ? { ...t, status: 'completed', stage: 'Ciclo 1→N concluído', progress: 100, updatedAt: Date.now() }
              : t
          )
        );
        taskControllersRef.current.delete(taskId);
        return;
      }

      // Autonomous Web Search & Self-Install of Masculine Voice ("procure na internet ferramenta de voz masculina e instale")
      if (!currentAttachment && detectMaleVoiceSearchInstallIntent(promptText)) {
        try {
          setInstallingMaleVoice(true);
          const res = await discoverAndInstallMaleVoice();
          const nextVoiceProfile: SokKaiVoiceProfile = {
            ...activeVoiceProfile,
            voiceGender: 'male',
            ttsVoiceName: res.installedProfile.ttsVoiceName,
            voiceName: '',
            voicePitch: res.installedProfile.voicePitch,
            voiceRate: res.installedProfile.voiceRate,
            installedMaleVoicePackage: res.installedProfile.installedMaleVoicePackage,
          };
          updateSettings({ voiceProfile: nextVoiceProfile });

          const creationObj: SokCreation = {
            id: makeId('crt'),
            ownerId,
            conversationId: convId,
            folderId: resolveTargetFolder('code'),
            type: 'code',
            title: 'Voz Masculina Kai · S.O.K',
            prompt: promptText,
            code: res.code,
            language: 'typescript',
            createdAt: Date.now(),
            updatedAt: Date.now(),
          };
          setCreations((prev) => [creationObj, ...prev]);
          setActiveArtifact(creationObj);
          if (user) {
            void saveCreationToCloud(user.uid, creationObj);
          }

          const packaged = generateCompleteCreationPackageAndPropagate(
            {
              ...trinityState,
              draftFiles: [
                { path: res.filePath, content: res.code, updatedAt: Date.now() },
                ...trinityState.draftFiles.filter((f) => f.path !== res.filePath),
              ],
            },
            {
              title: 'Voz Masculina Kai (Orus)',
              prompt: promptText,
              creationType: 'ferramenta',
              code: res.code,
            }
          );
          setTrinityState(packaged.nextState);
          saveTrinityState(packaged.nextState);
          if (isOnline) {
            void persistCreationFilesToSokSource(
              [{ path: res.filePath, content: res.code }, ...packaged.generatedFiles],
              'Instalação autônoma de voz masculina no Kai'
            );
            void saveSokServerMemory(
              'preference',
              `Voz masculina "${res.installedProfile.ttsVoiceName}" instalada automaticamente no chat e voz ao vivo.`
            );
          }
          setMemoryItems(
            rememberInSok(
              'preference',
              `Voz masculina "${res.installedProfile.ttsVoiceName}" instalada no K-AI (${res.filePath}).`
            )
          );

          const toolsList = res.discoveredTools
            .map((t) => `- **${t.name}:** ${t.role}`)
            .join('\n');
          const voiceReply =
            `### Voz Masculina Encontrada na Internet e Instalada no Kai\n` +
            `Substituí a voz feminina anterior pela voz masculina **${res.installedProfile.ttsVoiceName}** no chat e na voz ao vivo.\n\n` +
            `**Ferramentas encontradas e aplicadas:**\n${toolsList}\n\n` +
            `- **Módulo instalado:** \`${res.filePath}\` (código aberto ao lado na tela)\n` +
            `- **Calibração:** Gênero Masculino · Timbre ${res.installedProfile.voicePitch.toFixed(2)} · Fluxo S.O.K sincronizado.`;

          const voiceMsg: SokMessage = {
            id: makeId('msg'),
            ownerId,
            conversationId: convId,
            role: 'assistant',
            text: voiceReply,
            mode: 'code',
            engine: 'S.O.K · Busca Web + Instalador de Voz Masculina',
            sources: res.sources,
            creationId: creationObj.id,
            code: creationObj.code,
            codeLanguage: 'typescript',
            creationType: 'code',
            creationTitle: creationObj.title,
            createdAt: Date.now(),
          };
          setMessagesByConv((prev) => ({
            ...prev,
            [convId!]: [...(prev[convId!] || []), voiceMsg],
          }));
          if (user) {
            await saveMessageToCloud(user.uid, voiceMsg);
          }
          setTasks((prev) =>
            prev.map((t) =>
              t.id === taskId
                ? { ...t, status: 'completed', stage: 'Voz masculina instalada', progress: 100, updatedAt: Date.now() }
                : t
            )
          );
          taskControllersRef.current.delete(taskId);
          setNoticeBanner('Voz masculina instalada e ativada em todo o chat!');
          // Temporarily override ref via state update cycle; delay slightly so next speakText picks up Orus/male
          window.setTimeout(() => {
            void speakText(
              'Pronto! Pesquisei na internet, instalei a ferramenta de voz masculina e já troquei a voz feminina pela masculina agora.'
            );
          }, 120);
          return;
        } catch (err) {
          setErrorBanner(
            err instanceof Error ? err.message : 'Erro ao instalar voz masculina.'
          );
        } finally {
          setInstallingMaleVoice(false);
        }
      }

      // Autonomous Web Navigation + Live Code Generation Rendered on Screen
      const isExplicitLayoutReplication =
        /\b(import[ae]r?\s+(o\s+)?(layout|menu|sistema|interface)|replique\s+(o\s+)?(layout|menu|site|interface)|replicar\s+(o\s+)?(layout|menu|site|interface)|mapei[ae]\s+(sites?|layout|interface)|sem\s+print)\b/i.test(
          promptText
        );

      if (
        !currentAttachment &&
        !isExplicitLayoutReplication &&
        detectWebNavigateAndCreateIntent(promptText)
      ) {
        try {
          setTasks((prev) =>
            prev.map((t) =>
              t.id === taskId
                ? { ...t, stage: 'Navegando na internet e gerando código...', progress: 65, updatedAt: Date.now() }
                : t
            )
          );
          const navResult = await navigateWebAndCreateCode(promptText);
          if (controller.signal.aborted) return;

          let creationObj: SokCreation | undefined;
          let cycleNote = '';
          if (navResult.creation?.code) {
            creationObj = {
              id: makeId('crt'),
              ownerId,
              conversationId: convId,
              folderId: resolveTargetFolder(navResult.creation.type || 'site'),
              type: navResult.creation.type || 'site',
              title: navResult.creation.title,
              prompt: promptText,
              code: navResult.creation.code,
              language: navResult.creation.language || 'html',
              createdAt: Date.now(),
              updatedAt: Date.now(),
            };
            setCreations((prev) => [creationObj!, ...prev]);
            setActiveArtifact(creationObj);
            if (user) {
              void saveCreationToCloud(user.uid, creationObj);
            }
            const packaged = generateCompleteCreationPackageAndPropagate(trinityState, {
              title: creationObj.title,
              prompt: promptText,
              creationType: creationObj.type,
              code: creationObj.code || '',
            });
            setTrinityState(packaged.nextState);
            saveTrinityState(packaged.nextState);
            if (isOnline) {
              void persistCreationFilesToSokSource(
                packaged.generatedFiles,
                `Navegação Web + Código: ${creationObj.title}`
              );
            }
            cycleNote = `\n\n---\n**Código aberto na tela e salvo em:** \`${packaged.folderPath}/\``;
          }

          const navMsg: SokMessage = {
            id: makeId('msg'),
            ownerId,
            conversationId: convId,
            role: 'assistant',
            text: `${navResult.text}${cycleNote}`,
            mode: 'browse',
            engine: navResult.engine,
            sources: navResult.sources,
            browsePage: navResult.browsePage,
            creationId: creationObj?.id,
            code: creationObj?.code,
            codeLanguage: creationObj?.language,
            creationType: creationObj?.type,
            creationTitle: creationObj?.title,
            createdAt: Date.now(),
          };
          setMessagesByConv((prev) => ({
            ...prev,
            [convId!]: [...(prev[convId!] || []), navMsg],
          }));
          if (user) {
            await saveMessageToCloud(user.uid, navMsg);
          }
          setTasks((prev) =>
            prev.map((t) =>
              t.id === taskId
                ? { ...t, status: 'completed', stage: 'Navegação web e código prontos', progress: 100, updatedAt: Date.now() }
                : t
            )
          );
          taskControllersRef.current.delete(taskId);
          setNoticeBanner(
            creationObj
              ? `Navegação concluída e "${creationObj.title}" aberto na tela!`
              : 'Navegação na internet concluída!'
          );
          if (opts?.fromVoice || settings.autoSpeak || (settings.wakeWordEnabled && wakeState !== 'off')) {
            void speakText(
              creationObj
                ? `Naveguei na internet, criei o código de ${creationObj.title} e já mostrei funcionando na tela.`
                : navResult.text.slice(0, 360)
            );
          }
          return;
        } catch (err) {
          setErrorBanner(
            err instanceof Error ? err.message : 'Erro ao navegar na internet e gerar código.'
          );
        }
      }

      // Autonomous Web Research & Layout Replication (no screenshot needed)
      if (!currentAttachment && isExplicitLayoutReplication) {
        try {
          const blueprint = await autonomousWebResearchAndImport(promptText);
          const { nextState, folderPath, generatedFiles, propagationSummary } =
            registerResearchBlueprintInTrinity(trinityState, blueprint);
          setTrinityState(nextState);
          saveTrinityState(nextState);
          if (isOnline) {
            void persistCreationFilesToSokSource(
              generatedFiles,
              `Pesquisa Autônoma Web: ${blueprint.query}`
            );
            void saveSokServerMemory('lesson', `[Pesquisa Autônoma] ${blueprint.memorySummary}`);
          }
          setMemoryItems(rememberInSok('lesson', `[Pesquisa Autônoma] ${blueprint.memorySummary}`));

          const creationObj: SokCreation = {
            id: makeId('crt'),
            ownerId,
            conversationId: convId,
            folderId: resolveTargetFolder('site'),
            type: 'site',
            title: `TV & Web · ${blueprint.query.slice(0, 42)}`,
            prompt: promptText,
            code: blueprint.replicatedCode,
            language: 'html',
            createdAt: Date.now(),
            updatedAt: Date.now(),
          };
          setCreations((prev) => [creationObj, ...prev]);
          setActiveArtifact(creationObj);
          if (user) {
            void saveCreationToCloud(user.uid, creationObj);
          }

          const webMsgText =
            `### Pesquisa Autônoma & Replicação Concluída (Sem Print)\n` +
            `- **Tema/Origem:** ${blueprint.query}${blueprint.sourceUrl ? ` (${blueprint.sourceUrl})` : ''}\n` +
            `- **Menus Laterais Mapeados:** ${blueprint.sidebarItems.join(', ')}\n` +
            `- **Botões & Atalhos:** ${blueprint.buttons.join(', ')}\n` +
            `- **Ferramentas Replicadas:** ${blueprint.toolsToReplicate.join(', ')}\n` +
            `- **Fonte S.O.K:** \`${folderPath}/\` · ${propagationSummary}\n\n` +
            `Abri a prévia interativa estilo TV aqui ao lado e salvei tudo na memória do S.O.K.`;

          const webMsg: SokMessage = {
            id: makeId('msg'),
            ownerId,
            conversationId: convId,
            role: 'assistant',
            text: webMsgText,
            mode: 'site',
            engine: 'S.O.K · Pesquisa Autônoma & Replicação Web',
            creationId: creationObj.id,
            code: creationObj.code,
            codeLanguage: 'html',
            creationType: 'site',
            creationTitle: creationObj.title,
            createdAt: Date.now(),
          };
          setMessagesByConv((prev) => ({
            ...prev,
            [convId!]: [...(prev[convId!] || []), webMsg],
          }));
          if (user) {
            await saveMessageToCloud(user.uid, webMsg);
          }
          setTasks((prev) =>
            prev.map((t) =>
              t.id === taskId
                ? { ...t, status: 'completed', stage: 'Pesquisa & réplica propagadas', progress: 100, updatedAt: Date.now() }
                : t
            )
          );
          taskControllersRef.current.delete(taskId);
          setNoticeBanner(`Layout replicado e propagado em ${folderPath}!`);
          if (opts?.fromVoice || settings.autoSpeak || (settings.wakeWordEnabled && wakeState !== 'off')) {
            void speakText(
              `Pesquisei e repliquei ${blueprint.query} sem precisar de print. Salvei os menus, ferramentas e código completo na fonte do S.O.K.`
            );
          }
          return;
        } catch (err) {
          setErrorBanner(
            err instanceof Error ? err.message : 'Erro na pesquisa autônoma da web.'
          );
        }
      }

      // S.O.K Trindade (K-AI -> K-B.D -> K-O.R) Direct App Updates, Positioned Buttons & Rollback
      const trinityIntent = !currentAttachment ? analyzeTrinityIntent(promptText) : null;
      if (
        trinityIntent &&
        (trinityIntent.intentKind === 'trinity_undo' ||
          trinityIntent.intentKind === 'direct_tool_create' ||
          trinityIntent.intentKind === 'direct_tool_evolve' ||
          trinityIntent.intentKind === 'direct_button_place')
      ) {
        let replyText = '';
        let engineLabel = 'S.O.K Trindade (K-AI → K-B.D → K-O.R)';

        if (trinityIntent.intentKind === 'trinity_undo') {
          const snap = trinityState.undoSnapshots[0];
          handleUndo();
          replyText = snap
            ? `**K-O.R · Desfazer concluído:** restaurei o estado anterior ("${snap.label}").`
            : `**K-O.R · Desfazer:** executei a reversão para o último ponto seguro disponível.`;
          engineLabel = 'K-O.R · Desfazer em Tempo Real';
        } else {
          const selectedIntel =
            trinityState.subIntelligences.find(
              (s) => s.id === trinityState.selectedIntelligenceId
            ) || trinityState.subIntelligences[0];
          const kaiItem = structureIdeaInKai(promptText, selectedIntel);
          const kbdBuilt = buildLogicInKbd({
            title: trinityIntent.targetName,
            structuredPrompt: kaiItem.structuredPrompt,
          });
          const { nextState, tool, wasEvolved } = applyDynamicToolFromTrinity(trinityState, {
            name: trinityIntent.targetName,
            description: promptText,
            prompt: kaiItem.structuredPrompt,
            position: trinityIntent.targetPosition,
            evolveExisting: trinityIntent.intentKind === 'direct_tool_evolve',
          });

          const baseUpdatedState: SokTrinityState = {
            ...nextState,
            kaiPrompts: [kaiItem, ...nextState.kaiPrompts],
            kbdRecords: [kbdBuilt.kaiRecord, kbdBuilt.kbdRecord, ...nextState.kbdRecords],
            lastLogicDraft: {
              id: kbdBuilt.kbdRecord.id,
              promptTitle: trinityIntent.targetName,
              structuredPrompt: kaiItem.structuredPrompt,
              logicSummary: kbdBuilt.logicSummary,
              steps: kbdBuilt.steps,
              confirmed: true,
            },
          };
          const {
            nextState: fullUpdatedState,
            folderPath,
            generatedFiles,
            sequentialPrompt,
          } = generateCompleteCreationPackageAndPropagate(baseUpdatedState, {
            title: tool.name,
            prompt: promptText,
            creationType: 'ferramenta',
            code: tool.code,
            targetPosition: tool.position,
          });
          setTrinityState(fullUpdatedState);
          saveTrinityState(fullUpdatedState);

          if (isOnline) {
            void persistCreationFilesToSokSource(
              generatedFiles,
              `Ciclo Completo Trindade: ${tool.name}`
            );
            void saveSokAgentModule({
              category: 'tools',
              name: tool.name,
              description: `${tool.description} (${folderPath})`,
              triggerCommand: tool.name.toLowerCase(),
              targetScope: 'both',
              actionType: 'chat_skill',
              enabled: true,
            }).then((mods) => {
              if (mods) {
                setAgentModules(mods);
                saveSokAgentModules(mods);
              }
            });
          }

          const posLabel =
            tool.position === 'topbar'
              ? 'Barra Superior (Topo)'
              : tool.position === 'composer'
              ? 'Barra do Chat (ao lado do SCANNER)'
              : tool.position === 'sidebar'
              ? 'Menu Lateral (Pastas)'
              : 'Aba Ferramentas KAI';

          const verbsSummary =
            trinityIntent.actionSteps.length > 0
              ? trinityIntent.actionSteps.map((s) => s.verb).join(' → ')
              : 'criar e aplicar';
          const boxNumber = fullUpdatedState.memoryBoxes.length;

          replyText =
            `### Ciclo Completo Concluído na Trindade S.O.K\n` +
            `1. **K-AI (${selectedIntel.name}):** ideia filtrada e Prompt **#${sequentialPrompt.order}** salvo em \`S.O.K > K-AI > Cérebro > Memória > Prompts\` → enviado ao **K-B.D**.\n` +
            `2. **K-B.D (Banco & Lógica):** verbos mapeados (${verbsSummary}), pasta \`${folderPath}\` indexada na hierarquia e salva em \`pasta_kai\` / \`pasta_kbd\` → enviado ao **K-O.R**.\n` +
            `3. **K-O.R (Operacional Realista):** ${
              wasEvolved ? `ferramenta **${tool.name} v${tool.version}** evoluída sem quebrar nada` : `**${tool.name} v${tool.version}** aplicada em tempo real`
            } em **${posLabel}**, propagada com 4 arquivos fonte (\`config.ts\`, \`logica.ts\`, \`tela.tsx\`, \`index.ts\`) e gravada na caixinha **#${String(boxNumber).padStart(2, '0')}**.\n\n` +
            `_Alteração direta no KAI APP concluída! Você pode usar o botão **Desfazer** a qualquer momento._`;

          setNoticeBanner(`${tool.name} salva em ${folderPath} e aplicada em ${posLabel}!`);
          if (trinityIntent.intentKind === 'direct_tool_create') {
            setSelectedDynamicToolId(tool.id);
            setActiveTab('agents');
          }
        }

        const trMsg: SokMessage = {
          id: makeId('msg'),
          ownerId,
          conversationId: convId,
          role: 'assistant',
          text: replyText,
          mode: usedMode,
          engine: engineLabel,
          createdAt: Date.now(),
        };

        setMessagesByConv((prev) => ({
          ...prev,
          [convId!]: [...(prev[convId!] || []), trMsg],
        }));

        if (user) {
          await saveMessageToCloud(user.uid, trMsg);
        }

        setTasks((prev) =>
          prev.map((t) =>
            t.id === taskId
              ? { ...t, status: 'completed', stage: 'Trindade concluída', progress: 100, updatedAt: Date.now() }
              : t
          )
        );
        taskControllersRef.current.delete(taskId);
        if (opts?.fromVoice || settings.autoSpeak || (settings.wakeWordEnabled && wakeState !== 'off')) {
          void speakText(`Pronto, criei ${trinityIntent.targetName} no ciclo completo do S.O.K e já propaguei para todas as camadas.`);
        }
        return;
      }

      // K-AI > Laboratório (Acima de Cérebro): Mesa Holográfica 3D (Voz/Gestos) & Estruturação de Texto em Tempo Real
      if (
        !currentAttachment &&
        /\b(abr[aei]r?\s+(o\s+)?laborat[oó]rio|mesa\s+hologr[aá]fica|ir\s+(para\s+o|pro)\s+laborat[oó]rio|estrutur[ae]r?\s+no\s+laborat[oó]rio|salvar?\s+no\s+laborat[oó]rio|prot[oó]tipo\s+3d|armadura\s+(hologr[aá]fica|3d|mark)|capacete\s+3d|drone\s+3d)\b/i.test(
          promptText
        )
      ) {
        const existingLabs = trinityState.labProjects || [];
        const matchedExisting = findReusableLabProjects(promptText, existingLabs)[0];
        const wantsCreateNew = /\b(cri[ae]r?|ger[ae]r?|nov[oa]|estrutur[ae]r?|mont[ae]r?|projet[ae]r?)\b/i.test(
          promptText
        );
        const detectedKind = detectLabProjectKind(promptText);
        let activeLab: SokLabProject;
        let labActionNote = '';

        if (matchedExisting && !wantsCreateNew) {
          activeLab = {
            ...matchedExisting,
            updatedAt: Date.now(),
          };
          setTrinityState((prev) => ({
            ...prev,
            activeLabProjectId: activeLab.id,
          }));
          labActionNote = `Abri o projeto salvo **"${activeLab.title}"** diretamente na Bancada do Laboratório.`;
        } else {
          const cleanLabTitle = promptText
            .replace(/^(kai|abrir|abre|ir para|mostrar|criar|crie|estruturar|estrutura|salvar)\s+(o|a|no|na|para|um|uma)?\s*(laborat[oó]rio)?\s*/i, '')
            .trim()
            .slice(0, 56) || 'Protótipo S.O.K Laboratório';
          const reusedIds = findReusableLabProjects(promptText, existingLabs).map((r) => r.id);
          activeLab = createLabProjectFromInput({
            title: cleanLabTitle,
            description: promptText,
            forcedKind: detectedKind.kind,
            sourceOrigin: 'chat',
            reusedLabProjectIds: reusedIds,
          });
          const nextState: SokTrinityState = {
            ...trinityState,
            labProjects: [activeLab, ...existingLabs].slice(0, 40),
            activeLabProjectId: activeLab.id,
          };
          setTrinityState(nextState);
          saveTrinityState(nextState);
          labActionNote =
            activeLab.kind === 'holographic'
              ? `Criei e abri o protótipo holográfico **"${activeLab.title}"** com manipulação 3D por **voz** e **gestos da câmera**.`
              : `Estruturei automaticamente **"${activeLab.title}"** em seções operacionais e tarefas no Laboratório.`;
        }

        setRequestedKaiSection('laboratorio');
        setActiveTab('system');

        const sectionsPreview =
          activeLab.textSections && activeLab.textSections.length > 0
            ? `\n- **Seções Estruturadas:** ${activeLab.textSections.map((s) => `${s.heading} (${s.items.length})`).join(' · ')}`
            : `\n- **Peças 3D na Mesa Holográfica:** ${activeLab.holoConfig?.parts.length || 0} peças manipuláveis por voz e gestos de mão.`;

        const labMsg: SokMessage = {
          id: makeId('msg'),
          ownerId,
          conversationId: convId,
          role: 'assistant',
          text:
            `### S.O.K › K-AI › Laboratório (Acima do Cérebro)\n` +
            `${labActionNote}${sectionsPreview}\n` +
            `- **Sincronização:** Conectado ao Prompt Orquestrador Mestre para replicação contínua no ciclo S.O.K.`,
          mode: usedMode,
          engine: 'S.O.K · K-AI Laboratório (Holograma 3D & Texto)',
          createdAt: Date.now(),
        };
        setMessagesByConv((prev) => ({
          ...prev,
          [convId!]: [...(prev[convId!] || []), labMsg],
        }));
        if (user) {
          await saveMessageToCloud(user.uid, labMsg);
        }
        setTasks((prev) =>
          prev.map((t) =>
            t.id === taskId
              ? { ...t, status: 'completed', stage: 'Laboratório K-AI aberto', progress: 100, updatedAt: Date.now() }
              : t
          )
        );
        taskControllersRef.current.delete(taskId);
        setNoticeBanner(`S.O.K > K-AI > Laboratório aberto com "${activeLab.title}".`);
        if (opts?.fromVoice || settings.autoSpeak || (settings.wakeWordEnabled && wakeState !== 'off')) {
          void speakText(
            activeLab.kind === 'holographic'
              ? `Abrindo o Laboratório acima do Cérebro com a mesa holográfica de ${activeLab.title}. Você pode manipular por voz ou gestos da mão.`
              : `Estruturei ${activeLab.title} em tempo real no Laboratório do K-AI.`
          );
        }
        return;
      }

      const reusableLabProjects = findReusableLabProjects(
        promptText,
        trinityState.labProjects || []
      );
      const labCatalogSummary = (trinityState.labProjects || [])
        .slice(0, 6)
        .map((lp) => `${lp.title} (${lp.kind === 'holographic' ? '3D Holográfico' : 'Texto Operacional'})`)
        .join(', ');

      try {
        const combinedMemory = [
          ...(lastScannerContext ? [`[Última leitura do Scanner] ${lastScannerContext}`] : []),
          ...(reusableLabProjects.length > 0
            ? [
                `[Laboratório S.O.K · Protótipos/Ferramentas Reaproveitáveis Agora] ${reusableLabProjects
                  .map((lp) => `${lp.title} (${lp.kind}): ${lp.summary}`)
                  .join(' | ')}`,
              ]
            : []),
          ...(labCatalogSummary
            ? [`[Projetos Salvos no Laboratório K-AI (Acima de Cérebro)] ${labCatalogSummary}`]
            : []),
          ...formatMemoryForPrompt(memoryItems),
          ...formatActiveModulesForPrompt(agentModules),
        ];
        const result = await sendSokChat(
          {
            prompt: promptText,
            mode: usedMode,
            history: prevHistory,
            attachment: currentAttachment,
            enginePreference: settings.enginePreference,
            memoryContext: combinedMemory,
            resumeContext: opts?.resumeContext,
            creatorCallName: activeVoiceProfile.creatorCallName,
            recognizedNames: activeVoiceProfile.recognizedNames,
            paypalMeHandle: activePayPalConfig.paypalMeHandle,
          },
          creatorToken
        );

        if (controller.signal.aborted) {
          return;
        }

        let creationObj: SokCreation | undefined;
        let cycleNoticeNote = '';
        if (result.creation) {
          const targetFolder = resolveTargetFolder(result.mode);
          creationObj = {
            id: makeId('crt'),
            ownerId,
            conversationId: convId,
            folderId: targetFolder,
            type: result.creation.type,
            title: result.creation.title,
            prompt: promptText,
            code: result.creation.code,
            language: result.creation.language,
            mediaUrl: result.creation.mediaUrl,
            repoPath: result.creation.repoPath || result.repoCommit?.path,
            repoCommitUrl: result.repoCommit?.commitUrl,
            published: Boolean(result.repoCommit?.ok),
            createdAt: Date.now(),
            updatedAt: Date.now(),
          };
          setCreations((prev) => [creationObj!, ...prev]);
          if (
            creationObj.type === 'site' ||
            creationObj.type === 'app' ||
            creationObj.type === 'game3d' ||
            creationObj.type === 'video' ||
            creationObj.type === 'music' ||
            creationObj.type === 'slides' ||
            creationObj.type === 'sheet' ||
            creationObj.type === 'doc' ||
            creationObj.type === 'code'
          ) {
            setActiveArtifact(creationObj);
          }
          if (user) {
            await saveCreationToCloud(user.uid, creationObj);
          }
          const projSummary = `${creationObj.type.toUpperCase()}: ${creationObj.title}`;
          setMemoryItems(rememberInSok('project', projSummary));
          if (isOnline) {
            void saveSokServerMemory('project', projSummary);
          }

          // Execute complete S.O.K cycle in one pass: source folder files + ordered sequential prompt + full K-O.R propagation
          const boxCode = creationObj.code || creationObj.mediaUrl || `// ${creationObj.title}`;
          const korDraft = buildDraftInKor({
            title: creationObj.title,
            templateId:
              creationObj.type === 'site'
                ? 'site'
                : creationObj.type === 'app'
                ? 'app'
                : 'program',
            logicSteps: [
              `1. Origem: pedido no chat (${creationObj.type})`,
              '2. Ciclo completo S.O.K / K-AI -> K-B.D -> K-O.R -> K-AI propagado em todas as camadas.',
            ],
            customCode: boxCode,
          });
          const packaged = generateCompleteCreationPackageAndPropagate(
            {
              ...trinityState,
              korDrafts: [korDraft, ...trinityState.korDrafts].slice(0, 20),
            },
            {
              title: creationObj.title,
              prompt: promptText,
              creationType: creationObj.type,
              code: boxCode,
            }
          );
          setTrinityState(packaged.nextState);
          saveTrinityState(packaged.nextState);
          pushAutonomousAnnouncement(
            `Ciclo completo S.O.K: "${creationObj.title}" criado e sincronizado em todas as camadas.`,
            false
          );
          const reusedNote =
            reusableLabProjects.length > 0
              ? ` Reaproveitou do Laboratório: **${reusableLabProjects.map((r) => r.title).join(', ')}**.`
              : '';
          cycleNoticeNote = `\n\n---\n**Ciclo Completo S.O.K:** código salvo em \`${packaged.folderPath}/\` (\`config.ts\`, \`logica.ts\`, \`tela.tsx\`, \`index.ts\`), projeto sincronizado em \`S.O.K > K-AI > Laboratório\`, Prompt **#${packaged.sequentialPrompt.order}** registrado em \`S.O.K > K-AI > Cérebro > Memória > Prompts\` e propagado pelo **K-O.R** em todas as camadas.${reusedNote}`;

          if (isOnline) {
            void persistCreationFilesToSokSource(
              packaged.generatedFiles,
              `Ciclo Completo Chat: ${creationObj.title}`
            );
            if (
              creationObj.type === 'app' ||
              creationObj.type === 'site' ||
              creationObj.type === 'code'
            ) {
              void saveSokAgentModule({
                category: creationObj.type === 'code' ? 'programs' : 'systems',
                name: creationObj.title.slice(0, 48),
                description: `Criado no ciclo completo em ${packaged.folderPath}`,
                triggerCommand: creationObj.title.toLowerCase().slice(0, 32),
                targetScope: 'both',
                actionType: 'file_builder',
                enabled: true,
              }).then((mods) => {
                if (mods) {
                  setAgentModules(mods);
                  saveSokAgentModules(mods);
                }
              });
            }
          }

          setReleaseStatus((prev) => ({
            hasPendingUpdate: true,
            pendingUpdate: {
              version: new Date().toISOString(),
              updatedAt: Date.now(),
              summary: `Criação propagada no K-AI APP e S.O.K: ${creationObj!.title} (${packaged.folderPath})`,
              creationsCount: creations.length + 1,
              conversationsCount: conversations.length,
              connectedConnectors: connectors.filter((c) => c.connected).map((c) => c.id),
              targetRepos: {
                sok: SOK_REPOS_CONFIG.sok.slug,
                kaiApp: SOK_REPOS_CONFIG.kaiApp.slug,
              },
              filesPrepared: bridgeFiles.length,
            },
            lastPublishedAt: prev?.lastPublishedAt ?? null,
            lastPublishReports: prev?.lastPublishReports || [],
            targetRepos: prev?.targetRepos || {
              sok: SOK_REPOS_CONFIG.sok.slug,
              sokPages: SOK_REPOS_CONFIG.sok.pagesUrl,
              kaiApp: SOK_REPOS_CONFIG.kaiApp.slug,
              kaiAppPages: SOK_REPOS_CONFIG.kaiApp.pagesUrl,
            },
          }));
        }

        if (result.learnedLesson) {
          setMemoryItems(rememberInSok('lesson', result.learnedLesson));
          if (isOnline) {
            void saveSokServerMemory('lesson', result.learnedLesson);
          }
        }

        const assistantMsg: SokMessage = {
          id: makeId('msg'),
          ownerId,
          conversationId: convId,
          role: 'assistant',
          text: `${result.text}${cycleNoticeNote}`,
          mode: result.mode,
          engine: result.engine,
          sources: result.sources,
          browsePage: result.browsePage,
          korvilAction: result.korvilAction,
          creationId: creationObj?.id,
          mediaUrl: creationObj?.mediaUrl,
          code: creationObj?.code,
          codeLanguage: creationObj?.language,
          creationType: creationObj?.type,
          creationTitle: creationObj?.title,
          createdAt: Date.now(),
        };

        setMessagesByConv((prev) => ({
          ...prev,
          [convId!]: [...(prev[convId!] || []), assistantMsg],
        }));

        if (!isNewConv) {
          const existingConv = conversations.find((c) => c.id === convId);
          if (existingConv) {
            const updatedConv: SokConversation = {
              ...existingConv,
              preview: result.text.slice(0, 140),
              mode: result.mode,
              updatedAt: Date.now(),
            };
            setConversations((prev) =>
              prev.map((c) => (c.id === convId ? updatedConv : c))
            );
            if (user) {
              await saveConversationToCloud(user.uid, updatedConv, false);
            }
          }
        }

        if (user) {
          await saveMessageToCloud(user.uid, assistantMsg);
        }

        setTasks((prev) =>
          prev.map((t) =>
            t.id === taskId
              ? { ...t, status: 'completed', stage: 'Concluído', progress: 100, updatedAt: Date.now() }
              : t
          )
        );

        sendSokNotification(
          'S.O.K · K-AI concluiu',
          creationObj ? `Pronto: ${creationObj.title}` : result.text.slice(0, 100)
        );

        if (opts?.fromVoice || settings.autoSpeak || (settings.wakeWordEnabled && wakeState !== 'off')) {
          void speakText(
            creationObj
              ? `Pronto, criei ${creationObj.title} e propaguei tudo pelo ciclo completo do S.O.K.`
              : result.text.slice(0, 380)
          );
        }
      } catch (err) {
        if (controller.signal.aborted) return;
        const msg = err instanceof Error ? err.message : 'Erro ao consultar a K-AI.';
        setErrorBanner(msg);
        setMemoryItems(rememberInSok('error_avoid', `Evitar falha ao processar: ${msg.slice(0, 100)}`));
        setTasks((prev) =>
          prev.map((t) =>
            t.id === taskId
              ? { ...t, status: 'paused', stage: 'Pausado por erro — toque em Continuar', error: msg, updatedAt: Date.now() }
              : t
          )
        );
      } finally {
        taskControllersRef.current.delete(taskId);
      }
    },
    [
      input,
      mode,
      attachment,
      user,
      activeConversationId,
      messagesByConv,
      settings.enginePreference,
      settings.autoSpeak,
      settings.wakeWordEnabled,
      wakeState,
      creatorToken,
      memoryItems,
      lastScannerContext,
      agentModules,
      isOnline,
      conversations,
      creations.length,
      connectors,
      bridgeFiles.length,
      resolveTargetFolder,
      speakText,
      startGcm,
      stopGcm,
      updateSettings,
      trinityState,
      handleUndo,
    ]
  );

  sendPromptRef.current = handleSendPrompt;

  const handleUpdateScannerConfig = useCallback((next: SokScannerConfig) => {
    const saved = saveScannerConfig(next);
    setScannerConfig(saved);
  }, []);

  const handleScannerAnalysisComplete = useCallback(
    async (result: SokScannerAnalysisResult, userNote?: string) => {
      const ownerId = user ? sanitizeFirestoreId(user.uid) : 'local';
      let convId = activeConversationId;
      const now = Date.now();

      if (!convId) {
        convId = makeId('conv');
        const newConv: SokConversation = {
          id: convId,
          ownerId,
          folderId: folders[0]?.id || 'geral',
          title: `Scanner: ${result.title.slice(0, 38)}`,
          preview: result.description.slice(0, 120),
          mode: 'auto',
          pinned: false,
          createdAt: now,
          updatedAt: now,
        };
        setConversations((prev) => [newConv, ...prev]);
        setActiveConversationId(convId);
        if (user) {
          void saveConversationToCloud(user.uid, newConv, true);
        }
      }

      const kindLabel =
        result.inputKind === 'camera'
          ? 'Câmera'
          : result.inputKind === 'video'
          ? 'Vídeo (quadros leves)'
          : 'Imagem';

      const userMsg: SokMessage = {
        id: makeId('msg'),
        ownerId,
        conversationId: convId,
        role: 'user',
        text: userNote
          ? `[Scanner ${kindLabel}] ${userNote}`
          : `[Scanner ${kindLabel}] Analisar item mostrado`,
        mode: 'auto',
        createdAt: now,
      };

      const formattedAssistant =
        `**${result.title}**\n\n` +
        `### Descrição e funcionamento real\n${result.description}\n\n` +
        `### O que dá para fazer por dentro do K-AI\n${result.insideKaiCapabilities}\n\n` +
        `### O que dá para fazer por fora (sistema / hardware externo)\n${result.outsideSystemCapabilities}\n\n` +
        `_Memória leve salva: você pode continuar conversando comigo sobre isso agora._`;

      const assistantMsg: SokMessage = {
        id: makeId('msg'),
        ownerId,
        conversationId: convId,
        role: 'assistant',
        text: formattedAssistant,
        mode: 'auto',
        engine: result.engine,
        createdAt: Date.now(),
      };

      setMessagesByConv((prev) => ({
        ...prev,
        [convId!]: [...(prev[convId!] || []), userMsg, assistantMsg],
      }));

      if (user) {
        void saveMessageToCloud(user.uid, userMsg);
        void saveMessageToCloud(user.uid, assistantMsg);
      }

      // Lightweight memory: ONLY compact text summary (zero video/image persistence)
      setLastScannerContext(result.memorySummary);
      setMemoryItems(rememberInSok('project', result.memorySummary));
      if (isOnline) {
        void saveSokServerMemory('project', result.memorySummary);
      }

      setActiveTab('chat');
      setNoticeBanner(`Scanner salvou "${result.title}" na memória leve do K-AI.`);

      if (scannerConfig.autoSpeakResult) {
        void speakText(`${result.title}. ${result.description.slice(0, 320)}`);
      }
    },
    [
      activeConversationId,
      folders,
      isOnline,
      scannerConfig.autoSpeakResult,
      speakText,
      user,
    ]
  );

  voiceIntentHandlerRef.current = (exactCommand: string) => {
    const intent = parseCaiVoiceIntent(exactCommand);
    switch (intent.kind) {
      case 'open_scanner':
        setScannerOpen(true);
        void speakText('Abrindo o Scanner dentro do K-AI.');
        return;

      case 'customize_scanner': {
        const nextConfig = saveScannerConfig({
          ...scannerConfig,
          customInstructions: intent.payload || exactCommand,
        });
        setScannerConfig(nextConfig);
        handleAddMemory('preference', `Personalização do Scanner: ${nextConfig.customInstructions}`);
        setNoticeBanner(`Scanner personalizado por voz: "${nextConfig.customInstructions}"`);
        void speakText(`Scanner atualizado: ${nextConfig.customInstructions}`);
        return;
      }

      case 'open_sok_page':
        if (/\b(laborat[oó]rio|mesa\s+hologr[aá]fica|bancada)\b/i.test(exactCommand)) {
          setRequestedKaiSection('laboratorio');
          setActiveTab('system');
          void speakText('Abrindo o Laboratório do K-AI logo acima do Cérebro.');
          return;
        }
        setActiveTab('system');
        void speakText('Abrindo a página do S.O.K aqui dentro.');
        return;

      case 'open_agents':
        setActiveTab('agents');
        void speakText('Abrindo os Agentes do S.O.K.');
        return;

      case 'install_app':
      case 'install_male_voice': {
        void sendPromptRef.current?.(intent.rawTranscript, 'auto', { fromVoice: true });
        return;
      }

      case 'web_navigate_code': {
        void sendPromptRef.current?.(intent.rawTranscript, 'browse', { fromVoice: true });
        return;
      }

      case 'gcm':
      case 'chat':
      default:
        void sendPromptRef.current?.(intent.payload || exactCommand, undefined, { fromVoice: true });
    }
  };

  const handleResumeTask = (task: SokAgentTask) => {
    setActiveConversationId(task.conversationId);
    void handleSendPrompt(task.prompt, task.mode, {
      reuseTaskId: task.id,
      resumeContext: `Continue exatamente de onde parou a tarefa "${task.prompt}" no estágio anterior (${task.stage}).`,
    });
  };

  const handleCloneUrl = (url: string, title: string) => {
    void handleSendPrompt(
      `Clone, importe os elementos principais e crie uma versão moderna completa e responsiva inspirada no site ${url} (${title}).`,
      'site'
    );
  };

  const handleSignIn = async () => {
    setAuthLoading(true);
    setErrorBanner(null);
    try {
      await signInWithGoogle();
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Não foi possível entrar com o Google.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleSignOut = async () => {
    await signOutFirebase();
  };

  const handleRunAutonomousTodayManual = useCallback(async () => {
    await handleSendPrompt('Kai, cuida de tudo hoje', 'auto');
  }, [handleSendPrompt]);

  const handleTriggerBackupManual = useCallback(async () => {
    const res = await triggerSokServerBackup();
    if (res) {
      setAutomationStatus(res.status);
      setNoticeBanner(`Auto-backup salvo: ${res.backup.fileName}`);
      sendSokNotification('S.O.K · Auto-Backup Concluído', res.backup.fileName);
    } else {
      setNoticeBanner('Backup local em cache está atualizado no navegador.');
    }
  }, []);

  const handleAddReminderManual = useCallback(async (title: string, dueAt: number) => {
    const saved = await saveSokServerReminder({ title, dueAt });
    const rem: SokReminder = saved?.reminder || {
      id: makeId('rem'),
      title,
      dueAt,
      completed: false,
      notified: false,
      createdAt: Date.now(),
    };
    if (saved) setAutomationStatus(saved.status);
    setReminders((prev) => [rem, ...prev]);
    setNoticeBanner(`Lembrete agendado: ${rem.title}`);
  }, []);

  const handleToggleReminderDone = useCallback(async (rem: SokReminder) => {
    const nextDone = !rem.completed;
    setReminders((prev) => prev.map((r) => (r.id === rem.id ? { ...r, completed: nextDone } : r)));
    const saved = await saveSokServerReminder({
      id: rem.id,
      title: rem.title,
      dueAt: rem.dueAt,
      completed: nextDone,
    });
    if (saved) setAutomationStatus(saved.status);
  }, []);

  const handleDeleteReminderManual = useCallback(async (id: string) => {
    setReminders((prev) => prev.filter((r) => r.id !== id));
    const st = await deleteSokServerReminder(id);
    if (st) setAutomationStatus(st);
  }, []);

  const handleExportSyncPackage = useCallback(() => {
    const json = buildSyncPackageJson({
      folders,
      conversations,
      messagesByConv,
      creations,
      memoryItems,
      reminders,
    });
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `sok_sync_${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setNoticeBanner('Pacote de sincronização exportado para celular/computador.');
  }, [conversations, creations, folders, memoryItems, messagesByConv, reminders]);

  const handleImportSyncPackage = useCallback(async (file: File) => {
    try {
      const text = await file.text();
      const pkg = parseSyncPackageJson(text);
      pushUndoSnapshot('Importar pacote Sync');
      if (pkg.folders.length > 0) setFolders(pkg.folders);
      setConversations(pkg.conversations);
      setMessagesByConv(pkg.messagesByConv);
      setCreations(pkg.creations);
      if (pkg.reminders.length > 0) setReminders(pkg.reminders);
      setNoticeBanner(
        `Sincronização concluída: ${pkg.conversations.length} conversas e ${pkg.creations.length} criações importadas.`
      );
      sendSokNotification('S.O.K · Sincronização Concluída', 'Dados do outro aparelho carregados.');
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Erro ao importar arquivo Sync.');
    }
  }, [pushUndoSnapshot]);

  const handleUpdateApp = useCallback(async () => {
    setErrorBanner(null);
    const activeIds = connectors.filter((c) => c.connected).map((c) => c.id);
    const summary = `Atualização salva diretamente no K-AI APP (${conversations.length} conversas, ${creations.length} criações, ${trinityState.kaiPrompts.length} prompts, sem depender do GitHub).`;

    try {
      saveTrinityState(trinityState);
      localStorage.setItem(STORAGE_KEYS.folders, JSON.stringify(folders));
      localStorage.setItem(STORAGE_KEYS.conversations, JSON.stringify(conversations));
      localStorage.setItem(STORAGE_KEYS.messages, JSON.stringify(messagesByConv));
      localStorage.setItem(STORAGE_KEYS.creations, JSON.stringify(creations));
      localStorage.setItem(STORAGE_KEYS.reminders, JSON.stringify(reminders.slice(0, 50)));
    } catch {
      // Ignore storage quota issues
    }

    const res = isOnline
      ? await updateSokAppSnapshot({
          summary,
          creationsCount: creations.length,
          conversationsCount: conversations.length,
          foldersCount: folders.length,
        })
      : null;

    if (res) {
      setReleaseStatus(res.status);
      if (res.bridgeFiles.length > 0) {
        setBridgeFiles(res.bridgeFiles);
      }
      if (res.versionEntry) {
        setVersionHistory((prev) => {
          const next = [res.versionEntry!, ...prev.filter((v) => v.id !== res.versionEntry!.id)].slice(0, 40);
          saveClientVersionHistory(next);
          return next;
        });
      }
      setNoticeBanner(res.message);
    } else {
      const now = Date.now();
      const nextNum = (versionHistory[0]?.versionNumber || versionHistory.length) + 1;
      const localVersion: SokVersionEntry = {
        id: makeId('ver'),
        versionNumber: nextNum,
        label: `Versão ${nextNum}`,
        summary,
        createdAt: now,
        source: 'update',
        target: 'both',
        filesCount: bridgeFiles.length,
        clientState: {
          conversationsCount: conversations.length,
          creationsCount: creations.length,
          foldersCount: folders.length,
          modulesCount: agentModules.length,
        },
      };
      setVersionHistory((prev) => {
        const next = [localVersion, ...prev].slice(0, 40);
        saveClientVersionHistory(next);
        return next;
      });
      setReleaseStatus((prev) => ({
        hasPendingUpdate: true,
        pendingUpdate: {
          version: new Date(now).toISOString(),
          updatedAt: now,
          summary,
          creationsCount: creations.length,
          conversationsCount: conversations.length,
          connectedConnectors: activeIds,
          targetRepos: {
            sok: SOK_REPOS_CONFIG.sok.slug,
            kaiApp: SOK_REPOS_CONFIG.kaiApp.slug,
          },
          filesPrepared: bridgeFiles.length,
        },
        lastPublishedAt: prev?.lastPublishedAt ?? null,
        lastPublishReports: prev?.lastPublishReports || [],
        targetRepos: prev?.targetRepos || {
          sok: SOK_REPOS_CONFIG.sok.slug,
          sokPages: SOK_REPOS_CONFIG.sok.pagesUrl,
          kaiApp: SOK_REPOS_CONFIG.kaiApp.slug,
          kaiAppPages: SOK_REPOS_CONFIG.kaiApp.pagesUrl,
        },
      }));
      setNoticeBanner(
        `${localVersion.label} salva diretamente no K-AI APP (sem precisar do GitHub)! Quando quiser enviar ao repositório, clique em Publicar.`
      );
    }
    sendSokNotification('K-AI APP · Atualização Salva', 'Tudo salvo no APP. Pronto para publicar quando quiser.');
  }, [agentModules.length, bridgeFiles.length, connectors, conversations, creations, folders, isOnline, messagesByConv, reminders, trinityState, versionHistory]);

  const handlePublishApp = useCallback(async () => {
    setErrorBanner(null);
    if (!isConnectorConnected(connectors, 'github')) {
      openConnectorsWithWarning(
        'github',
        'Conecte o GitHub nos Conectores quando quiser publicar no repositório. Para apenas salvar e atualizar no APP, use o botão amarelo "Salvar / Atualizar APP".'
      );
      return;
    }

    setIsPublishing(true);
    try {
      await handleUpdateApp();
      const connectedIds = connectors.filter((c) => c.connected).map((c) => c.id);
      const res = await publishSokDualRepos(creatorToken, {
        connectedConnectors: connectedIds,
        sokRepoSlug: SOK_REPOS_CONFIG.sok.slug,
        kaiRepoSlug: SOK_REPOS_CONFIG.kaiApp.slug,
      });

      setLastReleaseResult(res);
      setReleaseResultModalOpen(true);

      if (res.ok) {
        const refreshed = await getSokReleaseStatus();
        if (refreshed) {
          setReleaseStatus(refreshed.status);
          if (refreshed.bridgeFiles.length > 0) {
            setBridgeFiles(refreshed.bridgeFiles);
          }
        } else {
          setReleaseStatus((prev) => ({
            hasPendingUpdate: false,
            pendingUpdate: null,
            lastPublishedAt: Date.now(),
            lastPublishReports: res.reports,
            targetRepos: prev?.targetRepos || {
              sok: SOK_REPOS_CONFIG.sok.slug,
              sokPages: SOK_REPOS_CONFIG.sok.pagesUrl,
              kaiApp: SOK_REPOS_CONFIG.kaiApp.slug,
              kaiAppPages: SOK_REPOS_CONFIG.kaiApp.pagesUrl,
            },
          }));
        }
        const vers = await getSokVersionHistory();
        if (vers.length > 0) {
          setVersionHistory(vers);
          saveClientVersionHistory(vers);
        }
        setNoticeBanner(res.message);
        sendSokNotification(
          'S.O.K & K-AI APP · Publicado no GitHub',
          'Commit e Push reais concluídos nos dois repositórios.'
        );
      } else {
        setErrorBanner(res.message);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Erro ao tentar publicar nos repositórios.';
      setErrorBanner(msg);
      setLastReleaseResult({
        ok: false,
        reports: [],
        message: msg,
        manualFallbackFiles: bridgeFiles,
      });
      setReleaseResultModalOpen(true);
    } finally {
      setIsPublishing(false);
    }
  }, [bridgeFiles, connectors, creatorToken, handleUpdateApp, openConnectorsWithWarning]);

  const handleRequestPublishPreview = useCallback(async () => {
    setErrorBanner(null);
    if (!isConnectorConnected(connectors, 'github')) {
      openConnectorsWithWarning(
        'github',
        'Conecte o GitHub primeiro nos Conectores antes de abrir a Prévia e Publicar no S.O.K e no K-AI APP.'
      );
      return;
    }

    setPrePublishOpen(true);
    setPrePublishLoading(true);
    try {
      const connectedIds = connectors.filter((c) => c.connected).map((c) => c.id);
      const diff = isOnline ? await getSokPrePublishPreview(connectedIds) : null;
      if (diff) {
        setPrePublishDiff(diff);
      } else {
        const sokChanges = bridgeFiles
          .filter((f) => f.repoSlug === SOK_REPOS_CONFIG.sok.slug)
          .map((f) => ({
            filePath: f.filePath,
            status: 'modified' as const,
            bytes: f.content.length,
          }));
        const kaiChanges = bridgeFiles
          .filter((f) => f.repoSlug === SOK_REPOS_CONFIG.kaiApp.slug)
          .map((f) => ({
            filePath: f.filePath,
            status: 'modified' as const,
            bytes: f.content.length,
          }));
        const nextNum = (versionHistory[0]?.versionNumber || versionHistory.length) + 1;
        setPrePublishDiff({
          nextVersionLabel: `Versão ${nextNum}`,
          summary: 'Prévia local gerada a partir da ponte S.O.K ↔ K-AI APP.',
          backupWillRun: true,
          sokRepoSlug: SOK_REPOS_CONFIG.sok.slug,
          kaiRepoSlug: SOK_REPOS_CONFIG.kaiApp.slug,
          sokFilesCount: sokChanges.length,
          kaiAppFilesCount: kaiChanges.length,
          sokChanges,
          kaiAppChanges: kaiChanges,
        });
      }
    } finally {
      setPrePublishLoading(false);
    }
  }, [bridgeFiles, connectors, isOnline, openConnectorsWithWarning, versionHistory]);

  const handleConfirmPublishFromPreview = useCallback(async () => {
    setPrePublishOpen(false);
    await handlePublishApp();
  }, [handlePublishApp]);

  const handleRefreshVersions = useCallback(async () => {
    if (!isOnline) return;
    const vers = await getSokVersionHistory();
    if (vers.length > 0) {
      setVersionHistory(vers);
      saveClientVersionHistory(vers);
    }
  }, [isOnline]);

  const handleSaveVersionSnapshotNow = useCallback(async () => {
    await handleUpdateApp();
  }, [handleUpdateApp]);

  const handleRestoreVersion = useCallback(
    async (version: SokVersionEntry) => {
      pushUndoSnapshot(`Restaurar ${version.label}`);
      if (isOnline) {
        try {
          const result = await restoreSokVersion(version.id);
          setVersionHistory(result.versions);
          saveClientVersionHistory(result.versions);
          setNoticeBanner(result.message);
        } catch {
          setNoticeBanner(
            `${version.label} marcada como ponto de restauração local (backup salvo em Desfazer).`
          );
        }
      } else {
        setNoticeBanner(
          `${version.label} marcada como ponto de restauração (backup salvo em Desfazer).`
        );
      }
      setVersionHistoryOpen(false);
      sendSokNotification('S.O.K · Versão Restaurada', version.label);
    },
    [isOnline, pushUndoSnapshot]
  );

  const handleSaveAgentModule = useCallback(
    async (mod: Partial<SokAgentModule>) => {
      const now = Date.now();
      const targetId = mod.id || makeId('mod');
      const localModule: SokAgentModule = {
        id: targetId,
        category: mod.category || 'plugins',
        name: mod.name?.trim() || 'Novo Módulo S.O.K',
        description: mod.description?.trim() || 'Módulo criado sem código manual no K-AI APP.',
        enabled: mod.enabled !== false,
        triggerCommand: mod.triggerCommand?.trim() || 'executar modulo',
        targetScope: mod.targetScope || 'both',
        actionType: mod.actionType || 'chat_skill',
        configJson: mod.configJson || '{}',
        executionsCount: mod.executionsCount || 0,
        createdAt: mod.createdAt || now,
        updatedAt: now,
      };
      setAgentModules((prev) => {
        const exists = prev.some((m) => m.id === targetId);
        const next = exists
          ? prev.map((m) => (m.id === targetId ? { ...m, ...localModule } : m))
          : [localModule, ...prev];
        saveSokAgentModules(next);
        return next;
      });
      if (isOnline) {
        const synced = await saveSokAgentModule(localModule);
        if (synced && synced.length > 0) {
          setAgentModules(synced);
          saveSokAgentModules(synced);
        }
      }
      setNoticeBanner(`Módulo "${localModule.name}" salvo e ativo no S.O.K!`);
    },
    [isOnline]
  );

  const handleToggleAgentModule = useCallback(
    async (id: string, enabled: boolean) => {
      setAgentModules((prev) => {
        const next = prev.map((m) => (m.id === id ? { ...m, enabled, updatedAt: Date.now() } : m));
        saveSokAgentModules(next);
        return next;
      });
      if (isOnline) {
        const synced = await toggleSokAgentModuleServer(id, enabled);
        if (synced && synced.length > 0) {
          setAgentModules(synced);
          saveSokAgentModules(synced);
        }
      }
    },
    [isOnline]
  );

  const handleSaveProfile = useCallback(
    async (nextProfile: SokUserProfileData) => {
      setProfileData(nextProfile);
      saveLocalProfileData(nextProfile);
      if (user) {
        await saveUserProfileToCloud(user.uid, nextProfile);
      }
      setNoticeBanner('Perfil atualizado e salvo com sucesso!');
    },
    [user]
  );

  const handleSaveBlogPost = useCallback(
    async (postInput: Omit<SokBlogPost, 'ownerId' | 'createdAt' | 'updatedAt'>) => {
      const now = Date.now();
      const existing = blogPosts.find((p) => p.id === postInput.id);
      const fullPost: SokBlogPost = {
        ...postInput,
        ownerId: user ? sanitizeFirestoreId(user.uid) : 'local',
        createdAt: existing?.createdAt || now,
        updatedAt: now,
      };
      setBlogPosts((prev) => {
        const next = existing
          ? prev.map((p) => (p.id === fullPost.id ? fullPost : p))
          : [fullPost, ...prev];
        saveLocalBlogPosts(next);
        return next;
      });
      if (user) {
        await saveBlogPostToCloud(user.uid, fullPost, !existing);
      }
      setNoticeBanner(`Publicação "${fullPost.title}" salva no Blog!`);
    },
    [blogPosts, user]
  );

  const handleDeleteBlogPost = useCallback(
    async (postId: string) => {
      setBlogPosts((prev) => {
        const next = prev.filter((p) => p.id !== postId);
        saveLocalBlogPosts(next);
        return next;
      });
      if (user) {
        await deleteBlogPostFromCloud(user.uid, postId);
      }
      setNoticeBanner('Publicação removida do Blog.');
    },
    [user]
  );

  return (
    <div className="h-dvh w-full flex overflow-hidden bg-slate-50 dark:bg-[#090D16] text-slate-900 dark:text-slate-100">
      <Sidebar
        open={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        folders={folders}
        activeFolderId={activeFolderId}
        onSelectFolder={setActiveFolderId}
        onCreateFolder={handleCreateFolder}
        conversations={conversations}
        activeConversationId={activeConversationId}
        onSelectConversation={(id) => {
          setActiveConversationId(id);
          setActiveTab('chat');
        }}
        onNewConversation={() => {
          setActiveConversationId(null);
          setActiveArtifact(null);
          setActiveTab('chat');
        }}
        onDeleteConversation={handleDeleteConversation}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        settings={settings}
        onToggleTheme={() =>
          updateSettings({ theme: settings.theme === 'dark' ? 'light' : 'dark' })
        }
        onToggleLargeText={() => updateSettings({ largeText: !settings.largeText })}
        onToggleWakeWord={handleToggleWakeWord}
        gcmActive={gcmActive}
        onToggleGcm={() => void handleToggleGcm()}
        onOpenGcmGuide={() => setGcmPanelMode('guide')}
        onOpenGcmConfig={() => setGcmPanelMode('config')}
        onContextTarget={(info) => {
          setGcmRenameTarget(null);
          setGcmContextMenu(info);
        }}
        onChangeEngine={(enginePreference) => updateSettings({ enginePreference })}
        onOpenTutorial={() => setTutorialOpen(true)}
        onOpenConnectors={() => openConnectorsModal()}
        connectedConnectorsCount={connectedConnectorsCount}
        canUndo={undoStack.length > 0 || trinityState.undoSnapshots.length > 0}
        undoLabel={
          trinityState.undoSnapshots[0]?.label || undoStack[0]?.label
        }
        onUndo={handleUndo}
        versionsCount={versionHistory.length}
        onOpenVersions={() => setVersionHistoryOpen(true)}
        onOpenBlogProfile={() => setBlogProfileModalOpen(true)}
        onOpenTrinity={() => setActiveTab('system')}
        onOpenLaboratory={() => {
          setRequestedKaiSection('laboratorio');
          setActiveTab('system');
        }}
        onOpenKaiSettings={() => setKaiSettingsOpen(true)}
        dynamicSidebarTools={dynamicSidebarTools}
        onOpenDynamicTool={handleOpenDynamicTool}
        user={user}
        onSignIn={handleSignIn}
        onSignOut={handleSignOut}
        authLoading={authLoading}
      />

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col h-full">
        <TopBar
          activeTab={activeTab}
          onChangeTab={setActiveTab}
          onOpenSidebar={() => setSidebarOpen(true)}
          onOpenConnectors={() => openConnectorsModal()}
          connectedConnectorsCount={connectedConnectorsCount}
          creationsCount={creations.length}
          canUndo={undoStack.length > 0 || trinityState.undoSnapshots.length > 0}
          onUndo={handleUndo}
          versionsCount={versionHistory.length}
          onOpenVersions={() => setVersionHistoryOpen(true)}
          dynamicTopbarTools={dynamicTopbarTools}
          onOpenDynamicTool={handleOpenDynamicTool}
        />

        {!isOnline && (
          <div className="px-4 py-1.5 bg-amber-500/15 border-b border-amber-500/30 text-xs text-amber-700 dark:text-amber-300 text-center">
            Modo offline ativo — conversas salvas, PDF, Desfazer e rascunhos locais continuam funcionando.
          </div>
        )}

        {noticeBanner && (
          <div className="px-4 py-2 bg-emerald-500/10 border-b border-emerald-500/30 text-xs text-emerald-700 dark:text-emerald-300 flex items-center justify-between gap-3">
            <span className="truncate">{noticeBanner}</span>
            <button
              type="button"
              onClick={() => setNoticeBanner(null)}
              className="font-medium underline shrink-0 cursor-pointer"
            >
              OK
            </button>
          </div>
        )}

        {errorBanner && (
          <div className="px-4 py-2 bg-red-500/10 border-b border-red-500/30 text-xs text-red-600 dark:text-red-400 flex items-center justify-between gap-3">
            <span className="truncate">{errorBanner}</span>
            <button
              type="button"
              onClick={() => setErrorBanner(null)}
              className="font-medium underline shrink-0 cursor-pointer"
            >
              Fechar
            </button>
          </div>
        )}

        {(trinityState.pendingNameConfirmations || []).length > 0 && (
          <div className="px-4 py-2 bg-amber-500/10 border-b border-amber-500/30 text-xs text-amber-800 dark:text-amber-200 flex flex-wrap items-center justify-between gap-2">
            <span>
              <strong>Prompt 1 (Confirmação de Nome na Memória K-AI):</strong>{' '}
              {(trinityState.pendingNameConfirmations || [])
                .map((n) => `"${n.term}" → ${n.suggestedCorrection || 'novo nome'}`)
                .join(' · ')}
            </span>
            <div className="flex flex-wrap items-center gap-1.5">
              {(trinityState.pendingNameConfirmations || []).map((n) => (
                <button
                  key={n.id}
                  type="button"
                  onClick={() => {
                    setTrinityState((prev) => ({
                      ...prev,
                      kaiInfoDatabase: [
                        {
                          id: `info_nome_${Date.now()}`,
                          category: 'nome',
                          label: `Nome Confirmado (${n.term})`,
                          value: `${n.term} aceito pelo criador KORVIL como nome válido na memória`,
                          createdAt: Date.now(),
                        },
                        ...prev.kaiInfoDatabase,
                      ],
                      pendingNameConfirmations: (prev.pendingNameConfirmations || []).filter(
                        (x) => x.id !== n.id
                      ),
                    }));
                    setNoticeBanner(`Nome "${n.term}" salvo como nome confirmado na Memória do K-AI.`);
                  }}
                  className="px-2.5 py-1 rounded-lg bg-amber-600 text-white text-[11px] font-semibold cursor-pointer"
                >
                  Aceitar &ldquo;{n.term}&rdquo; como novo nome
                </button>
              ))}
              <button
                type="button"
                onClick={() =>
                  setTrinityState((prev) => ({ ...prev, pendingNameConfirmations: [] }))
                }
                className="px-2.5 py-1 rounded-lg border border-amber-500/40 text-[11px] font-medium cursor-pointer"
              >
                Dispensar
              </button>
            </div>
          </div>
        )}

        <main className="flex-1 min-h-0 flex">
          {activeTab === 'chat' && (
            <>
              <div className="flex-1 min-w-0 flex flex-col h-full">
                <MessageFeed
                  messages={activeMessages}
                  isGenerating={runningTasks.length > 0}
                  onQuickPrompt={(p, m) => {
                    setMode(m);
                    void handleSendPrompt(p, m);
                  }}
                  onOpenArtifact={(c) => setActiveArtifact(c)}
                  onEditCreation={handleEditCreation}
                  onPublishCreation={(c) => void handlePublishCreation(c)}
                  onDeleteCreation={(id) => void handleDeleteCreation(id)}
                  onContextTarget={(info) => {
                    setGcmRenameTarget(null);
                    setGcmContextMenu(info);
                  }}
                  onCloneUrl={handleCloneUrl}
                  onSpeak={(text) => void speakText(text)}
                  onStopSpeaking={stopSpeaking}
                  isSpeaking={isSpeaking}
                  creationsMap={creationsMap}
                  onShareWhatsApp={handleGuardedShareWhatsApp}
                  onSaveDrive={handleGuardedSaveDrive}
                  onOpenScanner={() => setScannerOpen(true)}
                />

                {/* Concurrent Multi-Agent Task Queue (Pause / Resume where stopped) */}
                {visibleTasks.length > 0 && (
                  <div className="px-3 sm:px-6 pb-1">
                    <div className="max-w-3xl mx-auto flex flex-col gap-1.5">
                      {visibleTasks.map((task) => (
                        <div
                          key={task.id}
                          className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] px-3 py-2 flex items-center justify-between gap-3 text-xs"
                        >
                          <div className="min-w-0">
                            <div className="font-medium text-slate-900 dark:text-slate-100 truncate">
                              Agente · {task.prompt}
                            </div>
                            <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                              {task.stage}
                            </div>
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            {task.status === 'running' ? (
                              <button
                                type="button"
                                onClick={() => handlePauseTask(task.id)}
                                className="min-h-[30px] px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center gap-1 cursor-pointer"
                              >
                                <Pause className="w-3 h-3" />
                                <span>Pausar</span>
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => handleResumeTask(task)}
                                className="min-h-[30px] px-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white inline-flex items-center gap-1 cursor-pointer"
                              >
                                <Play className="w-3 h-3" />
                                <span>Continuar</span>
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => handleDismissTask(task.id)}
                              className="min-w-[28px] min-h-[28px] rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                              aria-label="Fechar tarefa"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <Composer
                  input={input}
                  onChangeInput={setInput}
                  mode={mode}
                  onChangeMode={setMode}
                  attachment={attachment}
                  onAttach={setAttachment}
                  onSend={() => void handleSendPrompt()}
                  isGenerating={false}
                  isListening={isListening}
                  onToggleListen={() =>
                    void startListening((transcript) => {
                      setInput(transcript);
                    })
                  }
                  isLiveActive={isLiveActive}
                  onToggleLive={() => void startLiveVoice()}
                  liveTranscript={liveTranscript}
                  voiceError={voiceError}
                  wakeState={wakeState}
                  wakeTranscript={wakeTranscript}
                  onTriggerWake={() => triggerWakeActivation('kai')}
                  onOpenConnectors={() => openConnectorsModal()}
                  onOpenScanner={() => setScannerOpen(true)}
                  onOpenPublishLink={() => setPublishModalOpen(true)}
                  connectedConnectorsCount={connectedConnectorsCount}
                  onUpdateApp={() => void handleUpdateApp()}
                  onPublishApp={() => void handleRequestPublishPreview()}
                  onPreviewPublish={() => void handleRequestPublishPreview()}
                  canUndo={undoStack.length > 0 || trinityState.undoSnapshots.length > 0}
                  onUndo={handleUndo}
                  versionsCount={versionHistory.length}
                  onOpenVersions={() => setVersionHistoryOpen(true)}
                  hasPendingUpdate={Boolean(releaseStatus?.hasPendingUpdate)}
                  isPublishing={isPublishing}
                  dynamicComposerTools={dynamicComposerTools}
                  onOpenDynamicTool={handleOpenDynamicTool}
                />
              </div>

              {/* Desktop Split Live Artifact Renderer */}
              {activeArtifact && (
                <div className="hidden md:block w-[48%] lg:w-[46%] max-w-2xl h-full shrink-0">
                  <ArtifactStage
                    creation={activeArtifact}
                    onClose={() => setActiveArtifact(null)}
                    onEditCreation={handleEditCreation}
                    onPublishCreation={(c) => void handlePublishCreation(c)}
                    onDeleteCreation={(id) => void handleDeleteCreation(id)}
                    onShareWhatsApp={handleGuardedShareWhatsApp}
                    onSaveDrive={handleGuardedSaveDrive}
                  />
                </div>
              )}
            </>
          )}

          {activeTab === 'agents' && (
            <AgentsHubView
              modules={agentModules}
              onSaveModule={handleSaveAgentModule}
              onToggleModule={handleToggleAgentModule}
              onSendCommandToChat={(prompt) => {
                setActiveTab('chat');
                void handleSendPrompt(prompt, 'auto');
              }}
              onRefreshVersions={handleRefreshVersions}
              dynamicTools={trinityState.dynamicTools}
              selectedDynamicTool={selectedDynamicTool}
              onSelectDynamicTool={(t) => setSelectedDynamicToolId(t ? t.id : null)}
              onEvolveDynamicTool={handleEvolveDynamicTool}
              onToggleDynamicTool={handleToggleDynamicTool}
              onChangeDynamicToolPosition={handleChangeDynamicToolPosition}
              onDeleteDynamicTool={handleDeleteDynamicTool}
              onRunVoiceInstant={() => {
                playAcousticBeeps(1, 960);
                void speakText('Voz IA Instantânea do KAI APP ativa e funcionando em tempo real.');
              }}
              onOpenTrinity={() => setActiveTab('system')}
              user={user}
              authLoading={authLoading}
              onOneClickGoogleLogin={handleSignIn}
              onSignOut={handleSignOut}
              profile={profileData}
              onSaveProfile={handleSaveProfile}
              blogPosts={blogPosts}
              onSaveBlogPost={handleSaveBlogPost}
              onDeleteBlogPost={handleDeleteBlogPost}
            />
          )}

          {activeTab === 'dashboard' && (
            <SokDashboardView
              theme={settings.theme}
              tasks={tasks}
              conversations={conversations}
              messagesByConv={messagesByConv}
              creations={creations}
              reminders={reminders}
              memoryItems={memoryItems}
              automationStatus={automationStatus}
              onGoToChat={() => setActiveTab('chat')}
              onGoToCreations={() => setActiveTab('creations')}
            />
          )}

          {activeTab === 'creations' && (
            <CreationsGallery
              creations={creations}
              folders={folders}
              onOpenCreation={(c) => {
                setActiveArtifact(c);
                setActiveTab('chat');
              }}
              onDeleteCreation={(id) => void handleDeleteCreation(id)}
              onContextTarget={(info) => {
                setGcmRenameTarget(null);
                setGcmContextMenu(info);
              }}
            />
          )}

          {activeTab === 'system' && (
            <SystemSourceView
              memoryItems={memoryItems}
              onAddMemory={handleAddMemory}
              onDeleteMemory={handleDeleteMemory}
              creatorToken={creatorToken}
              onCreatorTokenChange={setCreatorToken}
              creatorUserEmail={user?.email}
              gcmConfig={gcmConfig}
              onOpenGcmConfig={() => setGcmPanelMode('config')}
              onSpeak={(text) => void speakText(text)}
              automationStatus={automationStatus}
              reminders={reminders}
              onRunAutonomousToday={handleRunAutonomousTodayManual}
              onTriggerBackup={handleTriggerBackupManual}
              onAddReminder={handleAddReminderManual}
              onToggleReminderDone={handleToggleReminderDone}
              onDeleteReminder={handleDeleteReminderManual}
              onExportSyncPackage={handleExportSyncPackage}
              onImportSyncPackage={handleImportSyncPackage}
              connectors={connectors}
              onConnectOfficial={handleConnectOfficial}
              onConfirmConnected={handleConfirmConnected}
              onDisconnectConnector={handleDisconnectConnector}
              releaseStatus={releaseStatus}
              bridgeFiles={bridgeFiles}
              onUpdateApp={() => void handleUpdateApp()}
              onPublishApp={() => void handleRequestPublishPreview()}
              isPublishing={isPublishing}
              trinityState={trinityState}
              recognizedNames={activeVoiceProfile.recognizedNames}
              requestedKaiSection={requestedKaiSection}
              onClearRequestedKaiSection={() => setRequestedKaiSection(null)}
              onChangeTrinityState={setTrinityState}
              onSendTrinityPromptToChat={(prompt) => {
                setActiveTab('chat');
                void handleSendPrompt(prompt, 'auto');
              }}
              onOpenDynamicTool={handleOpenDynamicTool}
              onActivateVoiceStandby={() => {
                updateSettings({ wakeWordEnabled: true });
                ensureWakeWordStandby();
                void triggerWakeActivation('kai');
                setNoticeBanner('Voz exclusiva "Kai" em standby contínuo ativada (diga "Kai").');
              }}
              onNotify={(msg) => setNoticeBanner(msg)}
            />
          )}
        </main>
      </div>

      {/* Mobile Fullscreen Artifact Modal */}
      {activeArtifact && (
        <div className="fixed inset-0 z-40 md:hidden bg-white dark:bg-[#0D1320]">
          <ArtifactStage
            creation={activeArtifact}
            onClose={() => setActiveArtifact(null)}
            onEditCreation={handleEditCreation}
            onPublishCreation={(c) => void handlePublishCreation(c)}
            onDeleteCreation={(id) => void handleDeleteCreation(id)}
            onShareWhatsApp={handleGuardedShareWhatsApp}
            onSaveDrive={handleGuardedSaveDrive}
          />
        </div>
      )}

      {/* GCM Hand Gestures Pointer, Config Panel, Visual Guide & Context Menu */}
      <GcmOverlay
        isActive={gcmActive}
        gestureMode={gcmGestureMode}
        statusMessage={gcmStatusMessage}
        pointer={gcmPointer}
        contextMenu={gcmContextMenu}
        onCloseContextMenu={() => setGcmContextMenu(null)}
        onContextAction={(action, target) => void handleGcmContextAction(action, target)}
        renameTarget={gcmRenameTarget}
        onSaveRename={handleSaveRename}
        onCancelRename={() => setGcmRenameTarget(null)}
        onStopGcm={() => {
          stopGcm();
          updateSettings({ gcmEnabled: false });
        }}
        gcmConfig={gcmConfig}
        onUpdateGestureMapping={handleUpdateGestureMapping}
        onToggleHaptic={handleToggleGcmHaptic}
        onResetGcmConfig={handleResetGcmConfig}
        panelMode={gcmPanelMode}
        onPanelModeChange={setGcmPanelMode}
        onSpeak={(text) => void speakText(text)}
        onSimulateCommand={(cmd) => {
          if (cmd === 'speak_help') {
            void speakText(GCM_GESTURES_SPEECH_SUMMARY);
          } else if (cmd === 'toggle_voice') {
            void startListening((transcript) => setInput(transcript));
          }
        }}
      />

      {/* Official Connectors Modal */}
      <ConnectorsModal
        open={connectorsModalOpen}
        onClose={() => {
          setConnectorsModalOpen(false);
          setConnectorHighlightId(null);
          setConnectorRequiredReason(null);
        }}
        connectors={connectors}
        highlightConnectorId={connectorHighlightId}
        requiredReason={connectorRequiredReason}
        onConnectOfficial={handleConnectOfficial}
        onConfirmConnected={handleConfirmConnected}
        onDisconnect={handleDisconnectConnector}
      />

      {/* Pre-Publish Diff Preview Modal */}
      <PrePublishModal
        open={prePublishOpen}
        diff={prePublishDiff}
        loading={prePublishLoading}
        isPublishing={isPublishing}
        onApproveAndPublish={() => void handleConfirmPublishFromPreview()}
        onCancel={() => setPrePublishOpen(false)}
      />

      {/* Version History & Restore Modal */}
      <VersionHistoryModal
        open={versionHistoryOpen}
        versions={versionHistory}
        canQuickUndo={undoStack.length > 0}
        quickUndoLabel={undoStack[0]?.label}
        onQuickUndo={() => {
          handleUndo();
          setVersionHistoryOpen(false);
        }}
        onRestoreVersion={handleRestoreVersion}
        onSaveSnapshotNow={handleSaveVersionSnapshotNow}
        onClose={() => setVersionHistoryOpen(false)}
      />

      {/* Blog & Profile 1-Click Google Auth Modal */}
      {blogProfileModalOpen && (
        <BlogProfilePanel
          asModal
          user={user}
          authLoading={authLoading}
          onOneClickGoogleLogin={handleSignIn}
          onSignOut={handleSignOut}
          profile={profileData}
          onSaveProfile={handleSaveProfile}
          posts={blogPosts}
          onSavePost={handleSaveBlogPost}
          onDeletePost={handleDeleteBlogPost}
          onClose={() => setBlogProfileModalOpen(false)}
        />
      )}

      {/* Dual-Repo Commit & Push Result / Ready-Code Fallback Modal */}
      <ReleaseResultModal
        open={releaseResultModalOpen}
        result={lastReleaseResult}
        onClose={() => setReleaseResultModalOpen(false)}
        onOpenConnectors={(id) => openConnectorsModal(id)}
        onOpenSystemVault={() => setActiveTab('system')}
      />

      {/* First-Run Spoken Tutorial */}
      <TutorialOverlay
        open={tutorialOpen}
        onClose={() => {
          setTutorialOpen(false);
          if (!settings.tutorialDone) {
            updateSettings({ tutorialDone: true });
          }
        }}
        onSpeak={(text) => void speakText(text)}
        onStopSpeaking={stopSpeaking}
      />

      {/* In-App K-AI Scanner (Camera / Video Keyframes / Image -> Pollinations Priority) */}
      <ScannerModal
        open={scannerOpen}
        config={scannerConfig}
        memoryContext={[
          ...(lastScannerContext ? [`[Scanner anterior] ${lastScannerContext}`] : []),
          ...formatMemoryForPrompt(memoryItems),
        ]}
        onUpdateConfig={handleUpdateScannerConfig}
        onAnalysisComplete={(res, note) => void handleScannerAnalysisComplete(res, note)}
        onClose={() => setScannerOpen(false)}
      />

      {/* Chat Publicar Modal (Install Link + Direct Blob APK Download + Dual-Repo Publish) */}
      <PublishChatModal
        open={publishModalOpen}
        onClose={() => setPublishModalOpen(false)}
        onPreviewPublish={() => void handleRequestPublishPreview()}
        onUpdateApp={() => void handleUpdateApp()}
        isPublishing={isPublishing}
        hasPendingUpdate={Boolean(releaseStatus?.hasPendingUpdate)}
      />

      {/* Clean Animated Active Kai Icon + Compact Live Speech Card */}
      <ActiveKaiOrb
        status={aiVoiceStatus}
        isEvolving={isOrchestrating}
        activeGreeting={activeKaiGreeting}
        wakeTranscript={wakeTranscript}
        replySubtitle={tvReplySubtitle}
        autonomousUpdateText={autonomousAnnouncement}
        onActivateKai={() => {
          updateSettings({ wakeWordEnabled: true });
          ensureWakeWordStandby();
          void triggerWakeActivation('kai');
        }}
        onStopSpeaking={stopSpeaking}
        onDismissSubtitle={() => {
          clearTvSubtitle();
          setAutonomousAnnouncement(null);
        }}
        onOpenVoiceSettings={() => setKaiSettingsOpen(true)}
      />

      {/* Kai Voice, Identity / Recognized Names & PayPal Customization Modal */}
      <KaiCustomizationModal
        open={kaiSettingsOpen}
        onClose={() => setKaiSettingsOpen(false)}
        voiceProfile={activeVoiceProfile}
        paypalConfig={activePayPalConfig}
        availableVoices={availableVoices}
        onSaveVoiceProfile={(nextProfile) => {
          updateSettings({ voiceProfile: nextProfile });
        }}
        onSavePayPalConfig={(nextPayPal) => {
          updateSettings({ paypalConfig: nextPayPal });
          if (nextPayPal.paypalMeHandle || nextPayPal.clientId) {
            setConnectors((prev) =>
              prev.map((c) =>
                c.id === 'paypal'
                  ? {
                      ...c,
                      connected: true,
                      connectedAt: c.connectedAt || Date.now(),
                      accountLabel: nextPayPal.paypalMeHandle || 'PayPal SDK',
                    }
                  : c
              )
            );
          }
        }}
        onTestKaiGreeting={() => {
          void triggerWakeActivation('kai');
        }}
        onSendPayPalToChat={(checkoutHtml, summaryPrompt) => {
          setActiveTab('chat');
          void handleSendPrompt(
            `${summaryPrompt}\n\nBase PayPal pronta para acoplar na interface:\n\`\`\`html\n${checkoutHtml}\n\`\`\``,
            'app'
          );
        }}
        onSearchInstallMaleVoice={handleDiscoverAndInstallMaleVoice}
        installingMaleVoice={installingMaleVoice}
      />
    </div>
  );
};
