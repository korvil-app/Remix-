import type {
  SokScannerAnalysisResult,
  SokScannerConfig,
  SokScannerInputKind,
} from './types.ts';

const SCANNER_CONFIG_KEY = 'sok_scanner_config_v1';

export const DEFAULT_SCANNER_CONFIG: SokScannerConfig = {
  focusMode: 'auto',
  customInstructions: '',
  preferredCamera: 'environment',
  autoSpeakResult: true,
  updatedAt: 1,
};

export function loadScannerConfig(): SokScannerConfig {
  try {
    const raw = localStorage.getItem(SCANNER_CONFIG_KEY);
    if (!raw) return DEFAULT_SCANNER_CONFIG;
    const parsed = JSON.parse(raw) as Partial<SokScannerConfig>;
    return {
      ...DEFAULT_SCANNER_CONFIG,
      ...parsed,
    };
  } catch {
    return DEFAULT_SCANNER_CONFIG;
  }
}

export function saveScannerConfig(config: SokScannerConfig): SokScannerConfig {
  const normalized: SokScannerConfig = {
    ...DEFAULT_SCANNER_CONFIG,
    ...config,
    updatedAt: Date.now(),
  };
  try {
    localStorage.setItem(SCANNER_CONFIG_KEY, JSON.stringify(normalized));
  } catch {
    // Ignore storage errors
  }
  return normalized;
}

const FOCUS_PROMPTS: Record<SokScannerConfig['focusMode'], string> = {
  auto: 'Identifique exatamente o que está na imagem/vídeo (produto, aparelho, tela, circuito, código ou cena) e explique em linguagem humana clara.',
  hardware_automation:
    'Foque em conexões elétricas, USB (apenas energia vs dados), botões físicos, sensores e como automatizar com ESP32, relé Wi-Fi ou tomada inteligente.',
  app_idea:
    'Foque em como transformar o que foi mostrado em um app, loja, painel ou automação completa dentro do K-AI APP e S.O.K.',
  diagnostics:
    'Foque em diagnóstico técnico, peças visíveis, possíveis defeitos, segurança e solução prática passo a passo.',
};

export function buildScannerVisionPrompt(params: {
  inputKind: SokScannerInputKind;
  userNote?: string;
  config?: Partial<SokScannerConfig>;
  memoryContext?: string[];
}): string {
  const focusMode = params.config?.focusMode || 'auto';
  const custom = params.config?.customInstructions?.trim();
  const originLabel =
    params.inputKind === 'camera'
      ? 'captura feita pela câmera do usuário'
      : params.inputKind === 'video'
      ? 'quadros-chave extraídos de um vídeo enviado pelo usuário (o vídeo não será salvo para manter leve)'
      : 'imagem enviada pelo usuário';

  const memoryLines =
    params.memoryContext && params.memoryContext.length > 0
      ? `\nContexto já lembrado pelo S.O.K:\n${params.memoryContext.slice(0, 8).join('\n')}\n`
      : '';

  return `Você é a K-AI (assistente inteligente do S.O.K) realizando uma leitura visual pelo SCANNER (${originLabel}).
${FOCUS_PROMPTS[focusMode]}
${custom ? `Personalização pedida pelo usuário para o Scanner: "${custom}".\n` : ''}${memoryLines}
${params.userNote?.trim() ? `Pergunta/observação do usuário sobre este item: "${params.userNote.trim()}".\n` : ''}
Responda em Português do Brasil usando EXATAMENTE estas 4 seções claras (sem jargões confusos e sem inventar coisas que não estão visíveis):

[TITULO]
Um título curto do que foi identificado (ex: Ring Light USB com controle no cabo).

[DESCRICAO]
Descreva o objeto/cena com precisão: o que é, como funciona, cabos/botões/conexões reais (por exemplo, se for USB só de energia sem chip de dados, explique claramente que ligar direto no notebook não controla liga/desliga ou brilho via software).

[DENTRO_KAI]
O que dá para fazer usando o K-AI por dentro dele (ex: criar painel de controle, rotina por voz "Cai", lembretes, receitas de automação, catálogo, site ou interface pronta dentro do K-AI APP).

[FORA_KAI]
O que dá para fazer por fora dele, no sistema ou hardware externo (ex: usar tomada inteligente Wi-Fi, módulo relé ou ESP32 com API HTTP/MQTT para o K-AI controlar ligar, desligar, brilho e cenas automaticamente).`;
}

function extractTaggedBlock(raw: string, tag: string, nextTags: string[]): string {
  const startRegex = new RegExp(`\\[${tag}\\]`, 'i');
  const startMatch = startRegex.exec(raw);
  if (!startMatch) return '';
  const startIdx = startMatch.index + startMatch[0].length;
  let endIdx = raw.length;
  for (const nextTag of nextTags) {
    const nextMatch = new RegExp(`\\[${nextTag}\\]`, 'i').exec(raw.slice(startIdx));
    if (nextMatch) {
      endIdx = Math.min(endIdx, startIdx + nextMatch.index);
    }
  }
  return raw.slice(startIdx, endIdx).trim();
}

export function parseScannerVisionResponse(params: {
  rawText: string;
  inputKind: SokScannerInputKind;
  engine: string;
  usedPollinationsPriority: boolean;
}): SokScannerAnalysisResult {
  const raw = params.rawText.trim();
  const title =
    extractTaggedBlock(raw, 'TITULO', ['DESCRICAO', 'DENTRO_KAI', 'FORA_KAI'])
      .replace(/^#+\s*/, '')
      .split('\n')[0]
      .trim() || 'Leitura do Scanner K-AI';

  const description =
    extractTaggedBlock(raw, 'DESCRICAO', ['DENTRO_KAI', 'FORA_KAI']) || raw;
  const insideKaiCapabilities =
    extractTaggedBlock(raw, 'DENTRO_KAI', ['FORA_KAI']) ||
    'Você pode conversar comigo agora para gerar um painel, rotina ou automação personalizada no K-AI para este item.';
  const outsideSystemCapabilities =
    extractTaggedBlock(raw, 'FORA_KAI', []) ||
    'Quando precisar controlar hardware físico externo (como energia USB ou lâmpadas), conecte um módulo externo compatível como tomada inteligente, relé Wi-Fi ou ESP32.';

  const memorySummary = `Scanner (${params.inputKind}): ${title}. Descrição: ${description.slice(0, 260)} | No K-AI: ${insideKaiCapabilities.slice(0, 140)} | Por fora: ${outsideSystemCapabilities.slice(0, 140)}`;

  return {
    id: `scan_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    inputKind: params.inputKind,
    title: title.slice(0, 120),
    description,
    insideKaiCapabilities,
    outsideSystemCapabilities,
    rawText: raw,
    memorySummary,
    engine: params.engine,
    usedPollinationsPriority: params.usedPollinationsPriority,
    createdAt: Date.now(),
  };
}
