import { detectGcmVoiceCommand } from './studioEngine.ts';
import type { SokVoiceCommandIntent } from './types.ts';

const FALSE_POSITIVE_CAI_FOLLOWERS =
  /^(?:bem|mal|muito|pouco|logo|sempre|nunca|demais|bastante|agora|depois|ced[oa]|tarde|no|na|nos|nas|do|da|dos|das|de|em|por|pra|para|com|junto|fora|dentro|cima|baixo|atrás|frente)\b/i;

const FALSE_POSITIVE_CAI_PRECEDERS =
  /\b(?:ele|ela|isso|isto|tudo|nada|algo|algu[eé]m|pre[çc]o|valor|chuva|[áa]gua|folha|cabelo|dente|internet|sinal|rede|sistema|energia|luz|for[çc]a|bateria|conex[ãa]o|velocidade|nota|venda|lucro|mercado|bolsa|ouro|d[óo]lar|n[ií]vel|temperatura|press[ãa]o|peso|qualidade|audi[êe]ncia|que|quando|onde|como|se|n[ãa]o|j[áa]|sempre|nunca|quase|só|quase)$/i;

const VALID_KAI_COMMAND_VERBS =
  /^(?:abre|abrir|abra|fecha|fechar|feche|muda|mude|mudar|altera|altere|alterar|configura|configure|instala|instale|instalar|baixa|baixe|baixar|cria|crie|criar|faz|fa[çc]a|fazer|mostra|mostre|ativa|ative|ativar|desativa|desative|desativar|escaneia|escanear|analisa|analise|olh[ae]|v[êe]|veja|explica|explique|ajuda|ajude|cuida|cuide|procura|procure|pesquisa|pesquise|salva|salve|publica|publique|atualiza|atualize|desfaz|desfa[çc]a|volta|volte|l[êe]|leia|toca|toque|para|pare|aqui|por\s+favor|scanner|sok|s\.?o\.?k)/i;

const KAI_WAKE_PHONETIC_GROUP = '(?:kai|cai|ca[íi]|k[áa][íi]|ka[íi]|kye|khai|kaie|cae|k[êe]i|c[áa]i|k[\\s.-]?a[\\s.-]?i)';

/**
 * Strictly checks if the user explicitly called the assistant exclusively by "Kai"
 * (and natural Brazilian Portuguese Web Speech phonetic variants like "Cai", "Caí", "Khai", "Kye").
 * Rejects "OK Google", "Google", "Kael", ordinary uses of the verb "cair" ("o preço cai", "cai bem"),
 * and unrelated words ("caiu", "cair", "caixa", "caipira").
 */
export function extractStrictWakeInvocation(transcript: string): {
  isWakeCall: boolean;
  wakeTrigger: 'kai' | null;
  inlineCommand: string;
} {
  const clean = transcript.replace(/\s+/g, ' ').trim();
  if (!clean) {
    return { isWakeCall: false, wakeTrigger: null, inlineCommand: '' };
  }

  // Case 1: Explicit start with optional greeting ("Oi Kai", "Ei Kai", "Kai", "Kai, ...")
  const startRegex = new RegExp(
    `^(?:(?:ok|ei|oi|ol[áa]|hey|e\\s+a[ií]|fala)[\s,]+)?(${KAI_WAKE_PHONETIC_GROUP})(?:[\\s,!.:;-]+(.*))?$`,
    'i'
  );
  const startMatch = clean.match(startRegex);

  if (startMatch) {
    const hasGreetingPrefix = /^(?:ok|ei|oi|ol[áa]|hey|e\s+a[ií]|fala)\b/i.test(clean);
    const pauseRegex = new RegExp(
      `^(?:ok|ei|oi|ol[áa]|hey|e\\s+a[ií]|fala)?[\\s,]*${KAI_WAKE_PHONETIC_GROUP}[\\s]*[,!:;.]`,
      'i'
    );
    const hasPunctuationPause = pauseRegex.test(clean);
    const rest = (startMatch[2] || '').trim();

    if (!rest) {
      // User only called "Kai" -> valid wake call, plays 3 beeps, speaks varied greeting, and listens
      return { isWakeCall: true, wakeTrigger: 'kai', inlineCommand: '' };
    }

    if (
      hasGreetingPrefix ||
      hasPunctuationPause ||
      VALID_KAI_COMMAND_VERBS.test(rest) ||
      !FALSE_POSITIVE_CAI_FOLLOWERS.test(rest)
    ) {
      if (!hasGreetingPrefix && !hasPunctuationPause && FALSE_POSITIVE_CAI_FOLLOWERS.test(rest)) {
        return { isWakeCall: false, wakeTrigger: null, inlineCommand: '' };
      }
      return { isWakeCall: true, wakeTrigger: 'kai', inlineCommand: rest };
    }

    return { isWakeCall: false, wakeTrigger: null, inlineCommand: '' };
  }

  // Case 2: Vocative at end of phrase ("..., Kai")
  const tailRegex = new RegExp(
    `^(.*?),\\s*(?:ok\\s+|ei\\s+|oi\\s+)?(${KAI_WAKE_PHONETIC_GROUP})[!?\\s.]*$`,
    'i'
  );
  const tailVocativeMatch = clean.match(tailRegex);
  if (tailVocativeMatch) {
    const prefix = tailVocativeMatch[1].trim();
    if (prefix && !FALSE_POSITIVE_CAI_PRECEDERS.test(prefix)) {
      return { isWakeCall: true, wakeTrigger: 'kai', inlineCommand: '' };
    }
  }

  // Case 3: Mid-sentence explicit call ("ei kai ..." / "oi kai ..." / "ok kai ...")
  const explicitPrefixRegex = new RegExp(
    `\\b(?:ok|ei|oi|fala)\\s+(${KAI_WAKE_PHONETIC_GROUP})(?:[\\s,!.:;-]+(.*))?$`,
    'i'
  );
  const explicitPrefixMatch = clean.match(explicitPrefixRegex);
  if (explicitPrefixMatch) {
    return {
      isWakeCall: true,
      wakeTrigger: 'kai',
      inlineCommand: (explicitPrefixMatch[2] || '').trim(),
    };
  }

  return { isWakeCall: false, wakeTrigger: null, inlineCommand: '' };
}

let lastGreetingIndex = -1;

/**
 * Generates varied, playful or direct Kai wake greetings incorporating the user's configured call name.
 */
export function pickVariedKaiGreeting(
  creatorCallName?: string,
  personalityStyle: 'playful_tv' | 'direct' | 'jarvis' = 'playful_tv'
): string {
  const cleanCreator = (creatorCallName || 'Criador').trim() || 'Criador';

  const pool =
    personalityStyle === 'direct'
      ? [
          cleanCreator,
          'Pois aí, estou te ouvindo',
          'Oi',
          `Pronto, ${cleanCreator}. Pode falar`,
        ]
      : personalityStyle === 'jarvis'
        ? [
            `Pois aí, ${cleanCreator}, estou te ouvindo`,
            cleanCreator,
            'Oi, sou o Tio Vinho. Manda o comando',
            'Oi',
            `Online e pronto, ${cleanCreator}`,
          ]
        : [
            'Pois aí, estou te ouvindo',
            'Oi, sou o Tio Vinho',
            cleanCreator,
            'Sai',
            'Oi',
          ];

  let idx = Math.floor(Math.random() * pool.length);
  if (pool.length > 1 && idx === lastGreetingIndex) {
    idx = (idx + 1) % pool.length;
  }
  lastGreetingIndex = idx;
  return pool[idx];
}

/**
 * Parses a command spoken after calling "Cai" into deterministic in-app actions or S.O.K chat.
 */
export function parseCaiVoiceIntent(commandText: string): SokVoiceCommandIntent {
  const raw = commandText.trim();
  const normalized = raw
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ')
    .trim();

  // 1. Install / Download real mobile app ("instale o app", "instale o app aqui", "só instale o app", "baixe o app", "baixe o app aqui")
  if (
    /^(?:so\s+)?(?:instale|instala|instalar|baixe|baixa|baixar|faca\s+o\s+download\s+d|download\s+d)(?:o|a)?\s*(?:o\s+|a\s+)?(?:app|aplicativo|apk)(?:\s+aqui|\s+no\s+celular|\s+agora|\s+real)?[!?.]*$/i.test(
      normalized
    ) ||
    /\b(?:instale|instalar|baixe|baixar)\s+(?:o\s+)?(?:app|aplicativo|apk)(?:\s+aqui|\s+no\s+celular)?\b/i.test(
      normalized
    )
  ) {
    return {
      kind: 'install_app',
      rawTranscript: raw,
    };
  }

  // 2. Customize Scanner ("mude o scanner...", "altere o scanner...", "configure o scanner...")
  const customizeMatch = raw.match(
    /^(?:por\s+favor\s+)?(?:mude|muda|mudar|altere|altera|alterar|configure|configura|configurar|ajuste|ajusta|ajustar)\s+(?:o\s+)?scanner(?:\s+(?:para|pra|pra\s+que|deixando|com))?[\s,:-]*(.*)$/i
  );
  if (customizeMatch) {
    return {
      kind: 'customize_scanner',
      payload: (customizeMatch[1] || '').trim() || raw,
      rawTranscript: raw,
    };
  }

  // 3. Open Scanner ("abre o scanner", "scanner", "abrir scanner")
  if (
    /^(?:abre|abra|abrir|liga|ligue|ativa|ative|usa|use|mostra|mostre|quero\s+usar|inicia|iniciar)?\s*(?:o\s+)?scanner[!?.]*$/i.test(
      normalized
    ) ||
    /\b(?:abre|abra|abrir)\s+(?:o\s+)?scanner\b/i.test(normalized)
  ) {
    return {
      kind: 'open_scanner',
      rawTranscript: raw,
    };
  }

  // 4. Open S.O.K page inside app ("abre a página do S.O.K", "abre o S.O.K", "fonte S.O.K")
  if (
    /\b(?:abre|abra|abrir|vai\s+para|ir\s+para|mostra|mostre)\s+(?:a\s+pagina\s+do\s+|a\s+aba\s+do\s+|o\s+sistema\s+|a\s+fonte\s+|o\s+)?(?:sok|s\s*o\s*k|s\.o\.k)\b/i.test(
      normalized
    ) ||
    /^(?:pagina\s+do\s+|fonte\s+)?(?:sok|s\s*o\s*k|s\.o\.k)[!?.]*$/i.test(normalized)
  ) {
    return {
      kind: 'open_sok_page',
      rawTranscript: raw,
    };
  }

  // 5. Open Agentes IA page
  if (/\b(?:abre|abra|abrir|mostra|mostre)\s+(?:os\s+|a\s+aba\s+de\s+)?agentes(?:\s+ia)?\b/i.test(normalized)) {
    return {
      kind: 'open_agents',
      rawTranscript: raw,
    };
  }

  // 6. Masculine voice search / self-install ("voz masculina", "trocar voz feminina para masculina")
  if (detectMaleVoiceSearchInstallIntent(raw)) {
    return {
      kind: 'install_male_voice',
      payload: raw,
      rawTranscript: raw,
    };
  }

  // 7. Web navigate + create code ("navegar na internet", "pesquisa na internet e cria")
  if (detectWebNavigateAndCreateIntent(raw)) {
    return {
      kind: 'web_navigate_code',
      payload: raw,
      rawTranscript: raw,
    };
  }

  // 8. GCM hand gestures toggle
  if (detectGcmVoiceCommand(raw)) {
    return {
      kind: 'gcm',
      payload: raw,
      rawTranscript: raw,
    };
  }

  // 9. Everything else goes straight to K-AI chat as a voice request
  return {
    kind: 'chat',
    payload: raw,
    rawTranscript: raw,
  };
}

const MALE_VOICE_HINTS =
  /\b(daniel|ricardo|felipe|antonio|ant[ôo]nio|fabio|f[áa]bio|julio|j[úu]lio|nicolau|humberto|donato|valerio|val[ée]rio|paulo|tiago|gabriel|rafael|lucas|mateus|bruno|carlos|marcos|gustavo|eddy|reed|rocko|aaron|arthur|alex|fred|ralph|jorge|diego|male|masculin[oa]|homem)\b/i;

const FEMALE_VOICE_HINTS =
  /\b(maria|francisca|luciana|joana|helena|thalita|leila|raquel|vitoria|vit[óo]ria|brenda|elvira|yara|manuela|camila|fernanda|samantha|victoria|karen|kathy|shelley|sandy|flo|grandma|kore|aoede|leda|zephyr|female|feminin[oa]|mulher)\b/i;

export function isVoiceLikelyFemale(name: string): boolean {
  return FEMALE_VOICE_HINTS.test(name);
}

export function isVoiceLikelyMale(name: string): boolean {
  return MALE_VOICE_HINTS.test(name) && !FEMALE_VOICE_HINTS.test(name);
}

export interface PickedVoiceResult<T extends { name: string; lang: string }> {
  voice: T | undefined;
  isNativeMale: boolean;
}

export function pickBestVoiceForGender<T extends { name: string; lang: string }>(
  voices: T[],
  gender: 'male' | 'female' | 'auto' = 'male',
  preferredName?: string
): PickedVoiceResult<T> {
  if (!voices || voices.length === 0) {
    return { voice: undefined, isNativeMale: false };
  }

  if (preferredName && preferredName.trim()) {
    const exact = voices.find((v) => v.name === preferredName.trim());
    if (exact) {
      if (gender !== 'male' || !isVoiceLikelyFemale(exact.name)) {
        return { voice: exact, isNativeMale: isVoiceLikelyMale(exact.name) };
      }
    }
  }

  const ptVoices = voices.filter((v) => v.lang.toLowerCase().startsWith('pt'));
  const pool = ptVoices.length > 0 ? ptVoices : voices;

  if (gender === 'male') {
    const ptBrMale = pool.find(
      (v) => v.lang.toLowerCase().includes('pt-br') && isVoiceLikelyMale(v.name)
    );
    if (ptBrMale) return { voice: ptBrMale, isNativeMale: true };

    const anyPtMale = pool.find((v) => isVoiceLikelyMale(v.name));
    if (anyPtMale) return { voice: anyPtMale, isNativeMale: true };

    const anyMale = voices.find((v) => isVoiceLikelyMale(v.name));
    if (anyMale && ptVoices.length === 0) {
      return { voice: anyMale, isNativeMale: true };
    }

    const neutralPtBr = pool.find(
      (v) => v.lang.toLowerCase().includes('pt-br') && !isVoiceLikelyFemale(v.name)
    );
    if (neutralPtBr) return { voice: neutralPtBr, isNativeMale: false };

    const neutralPt = pool.find((v) => !isVoiceLikelyFemale(v.name));
    if (neutralPt) return { voice: neutralPt, isNativeMale: false };
  }

  if (gender === 'female') {
    const ptFemale = pool.find((v) => isVoiceLikelyFemale(v.name));
    if (ptFemale) return { voice: ptFemale, isNativeMale: false };
  }

  const ptBrDefault = pool.find((v) => v.lang.toLowerCase().includes('pt-br')) || pool[0] || voices[0];
  return {
    voice: ptBrDefault,
    isNativeMale: ptBrDefault ? isVoiceLikelyMale(ptBrDefault.name) : false,
  };
}

export function detectMaleVoiceSearchInstallIntent(text: string): boolean {
  const norm = text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ')
    .trim();

  if (
    /\b(voz\s+masculina|troca\w*\s+(?:a\s+|essa\s+)?voz\s+feminin\w*|muda\w*\s+(?:a\s+|essa\s+)?voz|coloca\w*\s+voz\s+masculina|instala\w*\s+voz\s+masculina|ferramenta\s+de\s+voz\s+masculina|tirar?\s+(?:a\s+)?voz\s+feminin\w*)\b/.test(
      norm
    )
  ) {
    return true;
  }
  return /\bvoz\b/.test(norm) && /\bmasculin\w*\b/.test(norm) && /\b(mudar|muda|trocar|troca|instalar|instala|procurar|procura|buscar|busca|usar|usa|colocar|coloca)\b/.test(norm);
}

export function detectWebNavigateAndCreateIntent(text: string): boolean {
  const norm = text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ')
    .trim();

  if (detectMaleVoiceSearchInstallIntent(norm)) return false;

  const hasWebVerb =
    /\b(navega|navegar|navegue|pesquisa\s+na\s+internet|pesquisar\s+na\s+internet|pesquise\s+na\s+internet|busca\s+na\s+internet|buscar\s+na\s+internet|procura\s+na\s+internet|procurar\s+na\s+internet|abrir\s+site|entra\s+no\s+site|entrar\s+no\s+site|abre\s+a\s+internet|vai\s+na\s+internet)\b/.test(
      norm
    );
  const hasUrlOrDomain = /https?:\/\/[^\s]+|\b[a-z0-9-]+\.(com|com\.br|org|net|io|dev|ai|gov|edu)\b/i.test(norm);

  return hasWebVerb || (hasUrlOrDomain && /\b(abre|abrir|entra|entrar|navega|navegar|ler|leia|cria|criar|codigo|site|app|mostra|mostrar)\b/.test(norm));
}

