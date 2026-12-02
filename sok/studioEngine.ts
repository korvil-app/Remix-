import type { SokMode } from './types.ts';

export interface HiddenStudioPlan {
  detectedMode: SokMode;
  targetUrl?: string;
  steps: string[];
  needsWebSearch: boolean;
}

export function extractFirstUrl(text: string): string | undefined {
  const match = text.match(/https?:\/\/[^\s<>"')]+/i);
  if (match?.[0]) return match[0];
  const domainMatch = text.match(/\b([a-z0-9-]+(?:\.[a-z0-9-]+)*\.(?:com\.br|com|org|net|io|dev|ai|gov|edu)(?:\/[^\s<>"')]*)?)/i);
  if (domainMatch?.[1]) return `https://${domainMatch[1]}`;
  return undefined;
}

export function planHiddenSokExecution(prompt: string, explicitMode: SokMode): HiddenStudioPlan {
  const lower = prompt.toLowerCase();
  const url = extractFirstUrl(prompt);

  if (explicitMode !== 'auto') {
    return {
      detectedMode: explicitMode,
      targetUrl: url,
      steps: [
        'Analisando intenção no núcleo S.O.K',
        'Consultando base neural unificada',
        'Montando entrega pronta para renderização',
      ],
      needsWebSearch: explicitMode === 'search' || explicitMode === 'browse',
    };
  }

  if (
    url ||
    /\b(abrir site|clonar site|importar site|navegar|navega|navegue|ler página|copiar site|pesquisar na internet|procurar na internet|buscar na internet|vai na internet)\b/i.test(
      lower
    )
  ) {
    return {
      detectedMode: 'browse',
      targetUrl: url,
      steps: ['Navegando na internet pelo S.O.K', 'Lendo páginas reais encontradas', 'Gerando código e prévia na tela'],
      needsWebSearch: true,
    };
  }

  if (/\b(jogo 3d|modelo 3d|personagem 3d|fase 3d|three\.?js|cenário 3d|3d)\b/i.test(lower)) {
    return {
      detectedMode: 'game3d',
      steps: ['Projetando geometria 3D', 'Configurando iluminação e física', 'Compilando cena Three.js'],
      needsWebSearch: false,
    };
  }

  if (/\b(música|musica|batida|melodia|beat|trilha sonora|áudio|audio|som)\b/i.test(lower)) {
    return {
      detectedMode: 'music',
      steps: ['Compondo arranjo musical', 'Sintetizando canais Web Audio', 'Gerando exportação WAV'],
      needsWebSearch: false,
    };
  }

  if (/\b(slide|apresentação|apresentacao|powerpoint|deck)\b/i.test(lower)) {
    return {
      detectedMode: 'slides',
      steps: ['Estruturando tópicos', 'Diagramando slides interativos', 'Habilitando PDF'],
      needsWebSearch: false,
    };
  }

  if (/\b(planilha|excel|tabela financeira|orçamento|orcamento|gastos|estoque)\b/i.test(lower)) {
    return {
      detectedMode: 'sheet',
      steps: ['Definindo colunas e fórmulas', 'Construindo grade editável', 'Ativando CSV e PDF'],
      needsWebSearch: false,
    };
  }

  if (/\b(documento|pdf|contrato|relatório|relatorio|currículo|curriculo|artigo)\b/i.test(lower)) {
    return {
      detectedMode: 'doc',
      steps: ['Redigindo conteúdo formal', 'Formatando páginas A4', 'Ativando impressão PDF'],
      needsWebSearch: false,
    };
  }

  if (/\b(cria|criar|faz|fazer|gera|gerar|monta|montar).*(app|aplicativo|loja|sistema|dashboard|painel|pdv|calculadora|agenda)\b/i.test(lower)) {
    return {
      detectedMode: 'app',
      steps: ['Estúdio S.O.K planejando arquitetura', 'Escrevendo estado e interface', 'Renderizando app ao vivo'],
      needsWebSearch: false,
    };
  }

  if (/\b(cria|criar|faz|fazer|gera|gerar|monta|montar).*(site|página|pagina|landing|portfólio|portfolio)\b/i.test(lower)) {
    return {
      detectedMode: 'site',
      steps: ['Estúdio S.O.K desenhando layout', 'Gerando HTML5 responsivo', 'Renderizando site ao vivo'],
      needsWebSearch: false,
    };
  }

  if (/\b(cria|criar|faz|fazer|gera|gerar).*(imagem|foto|capa|logo|desenho|ilustração|ilustracao|avatar)\b/i.test(lower)) {
    return {
      detectedMode: 'image',
      steps: ['Refinando prompt visual', 'Renderizando imagem em alta definição'],
      needsWebSearch: false,
    };
  }

  if (/\b(cria|criar|faz|fazer|gera|gerar).*(vídeo|video|animação|animacao|propaganda|vinheta)\b/i.test(lower)) {
    return {
      detectedMode: 'video',
      steps: ['Montando roteiro visual', 'Gerando estúdio Canvas 60fps', 'Ativando gravação WebM'],
      needsWebSearch: false,
    };
  }

  if (/\b(código|codigo|função|funcao|script|api|python|typescript|javascript|sql|html)\b/i.test(lower)) {
    return {
      detectedMode: 'code',
      steps: ['Analisando requisitos técnicos', 'Gerando código validado'],
      needsWebSearch: false,
    };
  }

  const needsWebSearch = /\b(hoje|agora|atual|not[ií]cia|pre[cç]o|cota[cç][aã]o|tempo|clima|quem ganhou|resultado|pesquis|buscar|internet|2025|2026)\b/i.test(lower);
  return {
    detectedMode: needsWebSearch ? 'search' : 'auto',
    steps: needsWebSearch
      ? ['Pesquisando na web em tempo real', 'Verificando fontes', 'Sintetizando resposta']
      : ['Processando no cérebro S.O.K'],
    needsWebSearch,
  };
}

export type GcmCommandIntent = 'activate' | 'deactivate' | 'help' | null;

export function detectGcmVoiceCommand(text: string): GcmCommandIntent {
  const lower = text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  if (/\b(desativa|desativar|desliga|desligar|para|parar|fecha|fechar)\b.*\b(gcm|gesto|gestos)\b/.test(lower)) {
    return 'deactivate';
  }
  if (/\b(ativa|ativar|liga|ligar|inicia|iniciar|habilita|habilitar)\b.*\b(gcm|gesto|gestos)\b/.test(lower)) {
    return 'activate';
  }
  if (/\b(gcm|gesto|gestos de mao)\b/.test(lower) && /\b(como|quais|ajuda|funciona|explica|comandos)\b/.test(lower)) {
    return 'help';
  }
  return null;
}

export function detectRepoPublishIntent(text: string): boolean {
  const lower = text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  return /\b(publica|publicar|commit|commitar|envia pro github|subir pro github|salva no repositorio|korvil-app\/sok)\b/.test(lower);
}

export function detectAutonomousDayCommand(text: string): boolean {
  const lower = text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  return (
    /\b(cuida de tudo hoje|cuidar de tudo hoje|modo autonomo total|trabalha sozinho|trabalhar sozinho|executa a rotina de hoje)\b/.test(
      lower
    )
  );
}

export function detectReminderIntent(text: string): { title: string; dueAt: number } | null {
  const lower = text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  if (!/\b(lembra|lembrete|agenda|agendar|avisa|avisar)\b/.test(lower)) {
    return null;
  }
  const now = Date.now();
  let dueAt = now + 60 * 60 * 1000;
  const minMatch = lower.match(/\bem\s+(\d{1,3})\s*(min|minuto|minutos)\b/);
  const hrMatch = lower.match(/\bem\s+(\d{1,2})\s*(h|hora|horas)\b/);
  const atHourMatch = lower.match(/\b(?:as|às)\s*(\d{1,2})(?::(\d{2}))?\s*h?\b/);

  if (minMatch) {
    dueAt = now + Number(minMatch[1]) * 60 * 1000;
  } else if (hrMatch) {
    dueAt = now + Number(hrMatch[1]) * 60 * 60 * 1000;
  } else if (atHourMatch) {
    const dt = new Date();
    const targetH = Math.min(23, Number(atHourMatch[1]));
    const targetM = atHourMatch[2] ? Math.min(59, Number(atHourMatch[2])) : 0;
    dt.setHours(targetH, targetM, 0, 0);
    if (dt.getTime() <= now) {
      dt.setDate(dt.getDate() + 1);
    }
    dueAt = dt.getTime();
  } else if (/\bamanha\b/.test(lower)) {
    dueAt = now + 24 * 60 * 60 * 1000;
  }

  const title = text
    .replace(/^(kai|ok kai|ei kai)[,:\s]*/i, '')
    .trim()
    .slice(0, 120);
  return { title: title || 'Lembrete S.O.K', dueAt };
}

export const GCM_GESTURES_SPEECH_SUMMARY =
  'Gestos de Controle por Mão GCM ativos com câmera frontal oculta. Mova a mão para guiar o ponteiro. Com a palma para baixo: feche e abra uma vez para clicar; feche e abra duas vezes para editar o nome e salvar automático ao clicar fora; feche e mantenha fechada para arrastar e abra para soltar; com a palma aberta para baixo gire tipo flap uma vez para abrir o menu do botão direito com Abrir, Editar, Compartilhar, Excluir e Mais. Você também pode fazer pinça para rolar a página e sinal de dois dedos para eu falar os comandos.';

