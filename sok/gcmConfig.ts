export type GcmGestureId =
  | 'single_close_open'
  | 'double_close_open'
  | 'fist_hold'
  | 'flap_rotate'
  | 'open_palm'
  | 'pinch'
  | 'peace';

export type GcmCommandId =
  | 'click'
  | 'double_click_rename'
  | 'drag'
  | 'right_click'
  | 'scroll'
  | 'speak_help'
  | 'toggle_voice'
  | 'pointer_only'
  | 'none';

export interface GcmConfig {
  hapticEnabled: boolean;
  mappings: Record<GcmGestureId, GcmCommandId>;
}

export interface GcmGestureDefinition {
  id: GcmGestureId;
  title: string;
  shortName: string;
  howTo: string;
  palmNote: string;
  defaultCommand: GcmCommandId;
}

export const GCM_COMMAND_META: Record<
  GcmCommandId,
  { label: string; description: string }
> = {
  click: {
    label: 'Clicar no item',
    description: 'Executa clique real na posição atual do ponteiro.',
  },
  double_click_rename: {
    label: 'Clique duplo / Editar nome',
    description: 'Abre editor de nome com foco automático e salva ao clicar fora.',
  },
  drag: {
    label: 'Arrastar e soltar',
    description: 'Segura conversas ou itens, move com a mão e solta ao abrir.',
  },
  right_click: {
    label: 'Menu do botão direito',
    description: 'Abre mini tela com Abrir, Editar, Compartilhar, Excluir e Mais.',
  },
  scroll: {
    label: 'Rolar página',
    description: 'Desliza verticalmente o painel sob o ponteiro.',
  },
  speak_help: {
    label: 'K-AI falar guia GCM',
    description: 'A K-AI narra em voz alta os comandos disponíveis.',
  },
  toggle_voice: {
    label: 'Ativar voz da K-AI',
    description: 'Liga o microfone para ditar um comando diretamente.',
  },
  pointer_only: {
    label: 'Mover ponteiro (padrão)',
    description: 'Apenas guia o cursor flutuante sem disparar clique automático.',
  },
  none: {
    label: 'Desativado',
    description: 'Ignora este gesto enquanto estiver ligado.',
  },
};

export const GCM_GESTURE_DEFINITIONS: GcmGestureDefinition[] = [
  {
    id: 'single_close_open',
    title: 'Fechar e abrir 1x',
    shortName: '1x Fechar/Abrir',
    howTo: 'Com a palma virada para baixo, feche a mão e abra uma única vez.',
    palmNote: 'Palma para baixo · pulso rápido',
    defaultCommand: 'click',
  },
  {
    id: 'double_close_open',
    title: 'Clique duplo (2x fechar e abrir)',
    shortName: 'Clique Duplo',
    howTo: 'Com a palma para baixo, feche e abra a mão duas vezes seguidas.',
    palmNote: 'Palma para baixo · dois pulsos rápidos',
    defaultCommand: 'double_click_rename',
  },
  {
    id: 'fist_hold',
    title: 'Fechar e manter fechada',
    shortName: 'Segurar Fechada',
    howTo: 'Feche a mão e mantenha fechada para segurar, mova e abra para soltar.',
    palmNote: 'Palma para baixo · segurar e soltar',
    defaultCommand: 'drag',
  },
  {
    id: 'flap_rotate',
    title: 'Girar palma aberta (Flap 1x)',
    shortName: 'Flap na Palma',
    howTo: 'Mantenha a palma aberta para baixo e faça um giro rápido tipo flap.',
    palmNote: 'Palma aberta · rotação lateral 1x',
    defaultCommand: 'right_click',
  },
  {
    id: 'open_palm',
    title: 'Palma aberta estável',
    shortName: 'Palma Aberta',
    howTo: 'Deixe a palma aberta apontando na tela. Por padrão move o ponteiro; se personalizar, segure 1s parado sobre o item.',
    palmNote: 'Palma aberta · cursor ou ação fixa',
    defaultCommand: 'pointer_only',
  },
  {
    id: 'pinch',
    title: 'Pinça (polegar + indicador)',
    shortName: 'Pinça Vertical',
    howTo: 'Encoste o polegar no indicador e suba ou desça a mão para rolar.',
    palmNote: 'Pinça fechada · movimento vertical',
    defaultCommand: 'scroll',
  },
  {
    id: 'peace',
    title: 'Sinal de dois dedos (V)',
    shortName: 'Dois Dedos',
    howTo: 'Levante apenas o indicador e o dedo médio por meio segundo.',
    palmNote: 'Dois dedos erguidos · ajuda rápida',
    defaultCommand: 'speak_help',
  },
];

export const DEFAULT_GCM_CONFIG: GcmConfig = {
  hapticEnabled: true,
  mappings: {
    single_close_open: 'click',
    double_close_open: 'double_click_rename',
    fist_hold: 'drag',
    flap_rotate: 'right_click',
    open_palm: 'pointer_only',
    pinch: 'scroll',
    peace: 'speak_help',
  },
};

const GCM_CONFIG_STORAGE_KEY = 'sok_gcm_config_v1';

export function loadGcmConfig(): GcmConfig {
  if (typeof window === 'undefined') return DEFAULT_GCM_CONFIG;
  try {
    const raw = window.localStorage.getItem(GCM_CONFIG_STORAGE_KEY);
    if (!raw) return DEFAULT_GCM_CONFIG;
    const parsed = JSON.parse(raw) as Partial<GcmConfig>;
    return {
      hapticEnabled:
        typeof parsed.hapticEnabled === 'boolean'
          ? parsed.hapticEnabled
          : DEFAULT_GCM_CONFIG.hapticEnabled,
      mappings: {
        ...DEFAULT_GCM_CONFIG.mappings,
        ...(parsed.mappings || {}),
      },
    };
  } catch {
    return DEFAULT_GCM_CONFIG;
  }
}

export function saveGcmConfig(config: GcmConfig): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(GCM_CONFIG_STORAGE_KEY, JSON.stringify(config));
  } catch {
    // Ignore storage quota errors
  }
}

export type GcmHapticKind =
  | 'activate'
  | 'click'
  | 'double_click_rename'
  | 'drag_start'
  | 'drag_end'
  | 'right_click'
  | 'scroll'
  | 'open_palm'
  | 'speak_help'
  | 'toggle_voice';

const HAPTIC_PATTERNS: Record<GcmHapticKind, number | number[]> = {
  activate: [30, 40, 55],
  click: 28,
  double_click_rename: [22, 45, 32],
  drag_start: [35, 30, 20],
  drag_end: 42,
  right_click: [20, 35, 48],
  scroll: 12,
  open_palm: [22, 35, 22],
  speak_help: [25, 45, 25],
  toggle_voice: [30, 35, 30],
};

export function isHapticSupported(): boolean {
  return typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function';
}

export function triggerGcmHaptic(kind: GcmHapticKind, enabled = true): boolean {
  if (!enabled || !isHapticSupported()) return false;
  try {
    return navigator.vibrate(HAPTIC_PATTERNS[kind]);
  } catch {
    return false;
  }
}
