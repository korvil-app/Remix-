import type {
  SokLabHoloPart,
  SokLabProject,
  SokLabProjectKind,
  SokLabTextSection,
} from './types.ts';

export function buildDefaultHoloParts(
  preset: 'armor' | 'drone' | 'turbine' | 'custom_3d' = 'armor'
): SokLabHoloPart[] {
  if (preset === 'drone') {
    return [
      {
        id: 'part_chassis',
        name: 'chassis',
        label: 'Chassi Central',
        color: '#1e293b',
        metalness: 0.85,
        roughness: 0.24,
        visible: true,
        offset: [0, 0, 0],
        scale: 1,
        rotationY: 0,
      },
      {
        id: 'part_core',
        name: 'gimbal',
        label: 'Sensor Óptico & Gimbal',
        color: '#06b6d4',
        metalness: 0.7,
        roughness: 0.16,
        visible: true,
        offset: [0, -0.35, 0.35],
        scale: 1,
        rotationY: 0,
      },
      {
        id: 'part_arms',
        name: 'arms',
        label: 'Braços de Carbono (4x)',
        color: '#334155',
        metalness: 0.78,
        roughness: 0.3,
        visible: true,
        offset: [0.55, 0.12, 0.55],
        scale: 1,
        rotationY: 0,
      },
      {
        id: 'part_rotors',
        name: 'rotors',
        label: 'Rotores & Carenagens',
        color: '#38bdf8',
        metalness: 0.88,
        roughness: 0.18,
        visible: true,
        offset: [0.65, 0.32, 0.65],
        scale: 1,
        rotationY: 0,
      },
      {
        id: 'part_battery',
        name: 'battery',
        label: 'Módulo de Energia K-AI',
        color: '#f59e0b',
        metalness: 0.9,
        roughness: 0.2,
        visible: true,
        offset: [0, 0.42, -0.18],
        scale: 1,
        rotationY: 0,
      },
    ];
  }

  if (preset === 'turbine' || preset === 'custom_3d') {
    return [
      {
        id: 'part_housing',
        name: 'housing',
        label: 'Carcaça Titânio',
        color: '#475569',
        metalness: 0.9,
        roughness: 0.22,
        visible: true,
        offset: [0, 0, 0.5],
        scale: 1,
        rotationY: 0,
      },
      {
        id: 'part_shaft',
        name: 'shaft',
        label: 'Eixo & Rotor Principal',
        color: '#e2e8f0',
        metalness: 0.95,
        roughness: 0.15,
        visible: true,
        offset: [0, 0.25, 0],
        scale: 1,
        rotationY: 0,
      },
      {
        id: 'part_blades',
        name: 'blades',
        label: 'Pás de Compressão',
        color: '#0ea5e9',
        metalness: 0.86,
        roughness: 0.2,
        visible: true,
        offset: [0.5, 0, 0],
        scale: 1,
        rotationY: 0,
      },
      {
        id: 'part_manifold',
        name: 'manifold',
        label: 'Anel de Plasma & Bico',
        color: '#f59e0b',
        metalness: 0.92,
        roughness: 0.18,
        visible: true,
        offset: [0, 0, -0.65],
        scale: 1,
        rotationY: 0,
      },
    ];
  }

  // Default: Armor ('armor')
  return [
    {
      id: 'part_helmet',
      name: 'helmet',
      label: 'Capacete & Visor Tático',
      color: '#dc2626',
      metalness: 0.9,
      roughness: 0.18,
      visible: true,
      offset: [0, 0.58, 0.12],
      scale: 1,
      rotationY: 0,
    },
    {
      id: 'part_chest',
      name: 'chest',
      label: 'Peitoral & Blindagem Frontal',
      color: '#b91c1c',
      metalness: 0.88,
      roughness: 0.22,
      visible: true,
      offset: [0, 0.05, 0.48],
      scale: 1,
      rotationY: 0,
    },
    {
      id: 'part_reactor',
      name: 'reactor',
      label: 'Reator Arc K-AI',
      color: '#38bdf8',
      metalness: 0.6,
      roughness: 0.12,
      visible: true,
      offset: [0, 0.08, 0.82],
      scale: 1,
      rotationY: 0,
    },
    {
      id: 'part_shoulders',
      name: 'shoulders',
      label: 'Ombreiras Articuladas',
      color: '#eab308',
      metalness: 0.94,
      roughness: 0.16,
      visible: true,
      offset: [0.72, 0.28, 0],
      scale: 1,
      rotationY: 0,
    },
    {
      id: 'part_arms',
      name: 'arms',
      label: 'Braços & Manoplas Repulsoras',
      color: '#dc2626',
      metalness: 0.86,
      roughness: 0.22,
      visible: true,
      offset: [0.92, -0.12, 0.18],
      scale: 1,
      rotationY: 0,
    },
    {
      id: 'part_legs',
      name: 'legs',
      label: 'Grevas & Propulsores Inferiores',
      color: '#991b1b',
      metalness: 0.85,
      roughness: 0.26,
      visible: true,
      offset: [0.35, -0.58, 0],
      scale: 1,
      rotationY: 0,
    },
  ];
}

export const DEFAULT_LAB_PROJECTS: SokLabProject[] = [
  {
    id: 'lab_armadura_mark_k1',
    title: 'Armadura Modular KORVIL Mark K-1',
    kind: 'holographic',
    presetArchetype: 'armor',
    summary:
      'Mesa holográfica interativa por voz e gestos de mão pela câmera para inspeção, explosão de módulos e ajuste de materiais da armadura.',
    sourceOrigin: 'lab',
    holoConfig: {
      explodeFactor: 0.15,
      scaleFactor: 1,
      rotationX: 0.1,
      rotationY: 0.4,
      wireframeOverlay: false,
      autoSpin: true,
      selectedPartId: 'part_chest',
      parts: buildDefaultHoloParts('armor'),
    },
    tasks: [
      { id: 'task_armor_1', title: 'Calibrar visor e sensores ópticos do capacete', status: 'done' },
      { id: 'task_armor_2', title: 'Acoplar Reator Arc K-AI no peitoral com fluxo térmico', status: 'in_progress' },
      { id: 'task_armor_3', title: 'Testar explosão de módulos via gestos de mão e voz', status: 'pending' },
    ],
    codeFolderPath: 'sok/criacoes/armadura_korvil_mark_k1',
    executionsCount: 1,
    createdAt: 1730000001000,
    updatedAt: 1730000001000,
  },
  {
    id: 'lab_fluxo_comercial_korvil',
    title: 'Operação Comercial, Cargos & Etapas de Serviço KORVIL',
    kind: 'structural_text',
    summary:
      'Estrutura operacional viva organizada automaticamente por fala e texto em estratégias de vendas, cargos de representante, funcionários e etapas de serviço.',
    sourceOrigin: 'lab',
    textSections: [
      {
        id: 'sec_vendas',
        heading: 'Estratégias de Vendas & Conversão',
        roleTag: 'Comercial',
        items: [
          {
            id: 'item_v1',
            label: 'Funil Direto + Checkout PayPal',
            detail: 'Apresentar demonstração viva no K-AI APP e finalizar venda imediata via link PayPal integrado.',
            done: false,
          },
          {
            id: 'item_v2',
            label: 'Reaproveitamento de Protótipos S.O.K',
            detail: 'Usar modelos já salvos no Laboratório para fechar propostas em minutos.',
            done: true,
          },
        ],
      },
      {
        id: 'sec_cargos',
        heading: 'Cargos de Representante & Funcionários',
        roleTag: 'Equipe',
        items: [
          {
            id: 'item_c1',
            label: 'Representante Comercial KORVIL',
            detail: 'Captação de clientes, demonstração de soluções e envio do link de pagamento.',
            done: false,
          },
          {
            id: 'item_c2',
            label: 'Especialista Técnico K-O.R',
            detail: 'Configuração de automações, entrega do app e validação do sistema final.',
            done: false,
          },
        ],
      },
      {
        id: 'sec_etapas',
        heading: 'Etapas de Serviço',
        roleTag: 'Execução',
        items: [
          {
            id: 'item_e1',
            label: '1. Diagnóstico & Briefing por Voz',
            detail: 'Ouvir o cliente, estruturar demanda no Laboratório e confirmar escopo.',
            done: true,
          },
          {
            id: 'item_e2',
            label: '2. Geração no Ciclo Completo + Entrega',
            detail: 'Gerar código no S.O.K, publicar para uso imediato e acompanhar pós-venda.',
            done: false,
          },
        ],
      },
    ],
    tasks: [
      { id: 'task_com_1', title: 'Definir metas semanais dos representantes', status: 'in_progress' },
      { id: 'task_com_2', title: 'Conectar link PayPal ao funil de atendimento', status: 'pending' },
    ],
    codeFolderPath: 'sok/criacoes/operacao_comercial_korvil',
    executionsCount: 1,
    createdAt: 1730000002000,
    updatedAt: 1730000002000,
  },
];

export function detectLabProjectKind(text: string): {
  kind: SokLabProjectKind;
  presetArchetype: 'armor' | 'drone' | 'turbine' | 'custom_3d';
} {
  const lower = text.toLowerCase();
  if (/\b(armadura|capacete|traje|exoesqueleto|peitoral|manopla|escudo|iron)\b/i.test(lower)) {
    return { kind: 'holographic', presetArchetype: 'armor' };
  }
  if (/\b(drone|voador|quadricóptero|helicoptero|helicóptero|nave)\b/i.test(lower)) {
    return { kind: 'holographic', presetArchetype: 'drone' };
  }
  if (/\b(turbina|motor|reator|gerador|peça|hardware|máquina|robo|robô)\b/i.test(lower)) {
    return { kind: 'holographic', presetArchetype: 'turbine' };
  }
  if (/\b(3d|hologram|holográf|holograf|visualizador|maquete|protótipo físico|escultura)\b/i.test(lower)) {
    return { kind: 'holographic', presetArchetype: 'custom_3d' };
  }
  return { kind: 'structural_text', presetArchetype: 'custom_3d' };
}

export function structureRealTimeTextBlueprint(
  spokenText: string,
  existingSections: SokLabTextSection[] = []
): SokLabTextSection[] {
  const clean = spokenText.trim();
  if (!clean) return existingSections;

  const sections: SokLabTextSection[] =
    existingSections.length > 0
      ? existingSections.map((s) => ({ ...s, items: [...s.items] }))
      : [
          { id: 'sec_vendas', heading: 'Estratégias de Vendas', roleTag: 'Comercial', items: [] },
          { id: 'sec_cargos', heading: 'Cargos de Representante & Funcionários', roleTag: 'Equipe', items: [] },
          { id: 'sec_etapas', heading: 'Etapas de Serviço', roleTag: 'Operação', items: [] },
        ];

  const clauses = clean
    .split(/(?:[.;\n]+|\s+e\s+também\s+|\s+depois\s+)/i)
    .map((c) => c.trim())
    .filter((c) => c.length >= 3);

  const ensureSection = (id: string, heading: string, roleTag: string): SokLabTextSection => {
    let found = sections.find((s) => s.id === id);
    if (!found) {
      found = { id, heading, roleTag, items: [] };
      sections.push(found);
    }
    return found;
  };

  clauses.forEach((clause, idx) => {
    const lower = clause.toLowerCase();
    let targetSec: SokLabTextSection;
    if (/\b(venda|vender|cliente|preço|oferta|marketing|comissão|paypal|funil|loja|lucro|meta)\b/i.test(lower)) {
      targetSec = ensureSection('sec_vendas', 'Estratégias de Vendas', 'Comercial');
    } else if (/\b(cargo|representante|funcionário|funcionario|equipe|gerente|vendedor|atendente|técnico|tecnico|rh)\b/i.test(lower)) {
      targetSec = ensureSection('sec_cargos', 'Cargos de Representante & Funcionários', 'Equipe');
    } else if (/\b(etapa|passo|serviço|servico|processo|entrega|atendimento|instalação|suporte|fluxo)\b/i.test(lower)) {
      targetSec = ensureSection('sec_etapas', 'Etapas de Serviço', 'Operação');
    } else {
      targetSec = ensureSection('sec_diretrizes', 'Diretrizes & Escopo Estruturado', 'Projeto');
    }

    const exists = targetSec.items.some(
      (it) => it.detail.toLowerCase() === clause.toLowerCase() || it.label.toLowerCase() === clause.toLowerCase()
    );
    if (!exists) {
      const shortLabel =
        clause.length > 44 ? `${clause.slice(0, 41).trim()}...` : clause;
      targetSec.items.push({
        id: `txt_item_${Date.now()}_${idx}`,
        label: shortLabel.charAt(0).toUpperCase() + shortLabel.slice(1),
        detail: clause,
        done: false,
      });
    }
  });

  return sections.filter((s) => s.items.length > 0 || existingSections.some((e) => e.id === s.id));
}

export function createLabProjectFromInput(params: {
  title: string;
  description: string;
  forcedKind?: SokLabProjectKind;
  presetArchetype?: 'armor' | 'drone' | 'turbine' | 'custom_3d';
  sourceOrigin?: SokLabProject['sourceOrigin'];
  reusedLabProjectIds?: string[];
  codeFolderPath?: string;
}): SokLabProject {
  const now = Date.now();
  const detected = detectLabProjectKind(`${params.title} ${params.description}`);
  const kind = params.forcedKind || detected.kind;
  const preset = params.presetArchetype || detected.presetArchetype;

  const base: SokLabProject = {
    id: `lab_${now}_${Math.random().toString(36).slice(2, 6)}`,
    title: params.title.trim() || 'Projeto Laboratório K-AI',
    kind,
    presetArchetype: kind === 'holographic' ? preset : undefined,
    summary: params.description.trim() || params.title.trim(),
    sourceOrigin: params.sourceOrigin || 'lab',
    reusedLabProjectIds: params.reusedLabProjectIds,
    tasks: [
      {
        id: `lab_t1_${now}`,
        title:
          kind === 'holographic'
            ? 'Validar módulos 3D na mesa holográfica e sincronizar peças'
            : 'Revisar estrutura em texto e confirmar etapas de operação',
        status: 'in_progress',
      },
    ],
    codeFolderPath: params.codeFolderPath,
    executionsCount: 1,
    createdAt: now,
    updatedAt: now,
  };

  if (kind === 'holographic') {
    const parts = buildDefaultHoloParts(preset);
    base.holoConfig = {
      explodeFactor: 0,
      scaleFactor: 1,
      rotationX: 0.08,
      rotationY: 0.35,
      wireframeOverlay: false,
      autoSpin: true,
      selectedPartId: parts[0]?.id || '',
      parts,
    };
  } else {
    base.textSections = structureRealTimeTextBlueprint(
      params.description || params.title
    );
    base.liveTranscriptChunks = params.description ? [params.description] : [];
  }

  return base;
}

export function findReusableLabProjects(
  queryText: string,
  labProjects: SokLabProject[] = []
): SokLabProject[] {
  if (!queryText.trim() || labProjects.length === 0) return [];
  const tokens = queryText
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length >= 3);

  const detected = detectLabProjectKind(queryText);

  const scored = labProjects.map((proj) => {
    const haystack = `${proj.title} ${proj.summary} ${(proj.textSections || [])
      .map((s) => `${s.heading} ${s.items.map((i) => `${i.label} ${i.detail}`).join(' ')}`)
      .join(' ')} ${(proj.holoConfig?.parts || []).map((p) => p.label).join(' ')}`
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');

    let score = proj.kind === detected.kind ? 2 : 0;
    for (const tok of tokens) {
      if (haystack.includes(tok)) score += 3;
    }
    return { proj, score };
  });

  return scored
    .filter((item) => item.score >= 3)
    .sort((a, b) => b.score - a.score)
    .slice(0, 3)
    .map((item) => item.proj);
}

const HOLO_COLOR_MAP: Array<{ pattern: RegExp; color: string; label: string }> = [
  { pattern: /\b(dourad[oa]|ouro|gold)\b/i, color: '#eab308', label: 'Dourado' },
  { pattern: /\b(azul|ciano|cyan)\b/i, color: '#0ea5e9', label: 'Azul Ciano' },
  { pattern: /\b(vermelh[oa]|rubi)\b/i, color: '#dc2626', label: 'Vermelho' },
  { pattern: /\b(preto|grafite|escuro|obsidian)\b/i, color: '#1e293b', label: 'Grafite Escuro' },
  { pattern: /\b(prata|tit[aâ]nio|cromad[oa]|branco)\b/i, color: '#e2e8f0', label: 'Titânio Prata' },
  { pattern: /\b(verde|esmeralda)\b/i, color: '#10b981', label: 'Esmeralda' },
];

export interface HoloVoiceActionResult {
  handled: boolean;
  feedbackText: string;
  nextExplode?: number;
  nextScale?: number;
  nextRotYDelta?: number;
  nextAutoSpin?: boolean;
  nextWireframe?: boolean;
  selectPartId?: string;
  partColor?: string;
  partVisible?: boolean;
}

export function parseHolographicVoiceCommand(
  spokenText: string,
  parts: SokLabHoloPart[],
  current: {
    explodeFactor: number;
    scaleFactor: number;
    autoSpin: boolean;
    wireframeOverlay: boolean;
    selectedPartId: string;
  }
): HoloVoiceActionResult {
  const lower = spokenText.toLowerCase().trim();
  if (!lower) return { handled: false, feedbackText: '' };

  let matchedPart = parts.find(
    (p) =>
      lower.includes(p.name.toLowerCase()) ||
      p.label
        .toLowerCase()
        .split(/[\s&]+/)
        .some((w) => w.length >= 4 && lower.includes(w))
  );
  if (!matchedPart) {
    if (/\b(capacete|visor|cabe[çc]a)\b/i.test(lower)) matchedPart = parts.find((p) => p.id.includes('helmet'));
    else if (/\b(peito|peitoral|tronco|torax|tórax)\b/i.test(lower)) matchedPart = parts.find((p) => p.id.includes('chest'));
    else if (/\b(reator|n[úu]cleo|cora[çc][ãa]o|energia)\b/i.test(lower)) matchedPart = parts.find((p) => p.id.includes('reactor') || p.id.includes('core'));
    else if (/\b(ombro|ombreira)\b/i.test(lower)) matchedPart = parts.find((p) => p.id.includes('shoulder'));
    else if (/\b(bra[çc]o|manopla|m[ãa]o)\b/i.test(lower)) matchedPart = parts.find((p) => p.id.includes('arm'));
    else if (/\b(perna|greva|bota|propulsor)\b/i.test(lower)) matchedPart = parts.find((p) => p.id.includes('leg'));
  }

  const res: HoloVoiceActionResult = {
    handled: false,
    feedbackText: '',
  };

  if (matchedPart) {
    res.selectPartId = matchedPart.id;
    res.handled = true;
  }

  if (/\b(explodir|separar|abrir\s+(as\s+)?pe[çc]as|desmontar)\b/i.test(lower)) {
    res.handled = true;
    res.nextExplode = 0.85;
    res.feedbackText = 'Separando os módulos na vista explodida do holograma.';
  } else if (/\b(montar|juntar|fechar|unir\s+(as\s+)?pe[çc]as)\b/i.test(lower)) {
    res.handled = true;
    res.nextExplode = 0;
    res.feedbackText = 'Montando todos os módulos de volta no núcleo.';
  }

  if (/\b(aumentar|crescer|ampliar|maior|aproximar)\b/i.test(lower)) {
    res.handled = true;
    res.nextScale = Math.min(1.85, Number((current.scaleFactor + 0.25).toFixed(2)));
    res.feedbackText = 'Aumentando a escala do protótipo holográfico.';
  } else if (/\b(diminuir|reduzir|menor|afastar)\b/i.test(lower)) {
    res.handled = true;
    res.nextScale = Math.max(0.55, Number((current.scaleFactor - 0.25).toFixed(2)));
    res.feedbackText = 'Reduzindo a escala do protótipo na mesa holográfica.';
  }

  if (/\b(girar|rodar|rotacionar)\b/i.test(lower)) {
    res.handled = true;
    if (/\b(esquerda)\b/i.test(lower)) {
      res.nextRotYDelta = -Math.PI / 3;
      res.feedbackText = 'Girando o holograma para a esquerda.';
    } else if (/\b(direita)\b/i.test(lower)) {
      res.nextRotYDelta = Math.PI / 3;
      res.feedbackText = 'Girando o holograma para a direita.';
    } else {
      res.nextAutoSpin = true;
      res.feedbackText = 'Rotação contínua da mesa holográfica ativada.';
    }
  } else if (/\b(parar|travar|congelar|pausar)\b/i.test(lower)) {
    res.handled = true;
    res.nextAutoSpin = false;
    res.feedbackText = 'Rotação pausada para inspeção precisa.';
  }

  if (/\b(wireframe|malha|grade|raio\s*x|holograma)\b/i.test(lower)) {
    res.handled = true;
    res.nextWireframe = !current.wireframeOverlay;
    res.feedbackText = res.nextWireframe
      ? 'Malha estrutural holográfica ativada.'
      : 'Acabamento metálico sólido restaurado.';
  }

  const colorMatch = HOLO_COLOR_MAP.find((c) => c.pattern.test(lower));
  if (colorMatch) {
    res.handled = true;
    res.partColor = colorMatch.color;
    const targetName = matchedPart?.label || 'peça selecionada';
    res.feedbackText = `Aplicada cor ${colorMatch.label} em ${targetName}.`;
  }

  if (/\b(ocultar|esconder|tirar|remover)\b/i.test(lower) && matchedPart) {
    res.handled = true;
    res.partVisible = false;
    res.feedbackText = `Módulo ${matchedPart.label} ocultado para inspeção interna.`;
  } else if (/\b(mostrar|exibir|recolocar|voltar)\b/i.test(lower) && matchedPart) {
    res.handled = true;
    res.partVisible = true;
    res.feedbackText = `Módulo ${matchedPart.label} exibido novamente.`;
  }

  if (res.handled && !res.feedbackText && matchedPart) {
    res.feedbackText = `Módulo ${matchedPart.label} selecionado no holograma.`;
  }

  return res;
}
