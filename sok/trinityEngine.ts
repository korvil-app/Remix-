import { SOK_CORE_METADATA } from './systemPrompt.ts';
import { PROGRAMMING_LANGUAGES_DICTIONARY } from './programmingDictionary.ts';
import {
  DEFAULT_LAB_PROJECTS,
  createLabProjectFromInput,
  findReusableLabProjects,
} from './labEngine.ts';
import type {
  SokBrainEntry,
  SokBrainExecutionLog,
  SokCyclePromptItem,
  SokDraftFileNode,
  SokDynamicTool,
  SokFinalProduct,
  SokForgeSemanticAnalysis,
  SokJarvisGuidanceItem,
  SokKaiInfoRecord,
  SokKaiMemoryPoint,
  SokKaiPromptItem,
  SokKbdHierarchyRoot,
  SokKbdRecord,
  SokKorDraft,
  SokKorFormatTemplateId,
  SokLabProject,
  SokMasterPromptTripleItem,
  SokMemoryBox,
  SokSentenceIntentAnalysis,
  SokSubIntelligence,
  SokToolPosition,
  SokTrinityState,
  SokTrinityUndoSnapshot,
  SokVerbActionStep,
  SokWebResearchBlueprint,
} from './types.ts';

const TRINITY_STORAGE_KEY = 'sok_trinity_state_v1';

export const ORIGINAL_MASTER_PROMPT = `Você é o núcleo do KAI dentro do S.O.K. Siga esta lista numerada em ordem, de forma simples e funcional, mantendo os nomes oficiais (KORVIL, KAI, K-AI, K-B.D, K-O.R, S.O.K, KAI APP, Sistema K, K-TP, K-Afortunado, K-Alma, K-RIADOR, Forge):

1. CRIE O ARQUIVO QUE CRIA E SALVA PROMPTS: Crie o código/estrutura de um arquivo onde o KAI possa gerar novos prompts e salvar cada prompt armazenado.
2. ABRA E POPULE O ARQUIVO: Abra o arquivo criado no passo 1, cole os prompts necessários e salve cada um deles lá dentro.
3. CRIE O LEITOR DE PROMPTS: Crie um código simples que consiga ler os prompts salvos dentro desse arquivo.
4. CRIE O EXECUTOR / FORGE BÁSICO: Crie um código básico que pegue o prompt lido no passo 3 e execute ou gere o resultado pedido, salvando o que for criado.
5. FECHE O LOOP: Faça com que cada novo prompt salvo no arquivo possa ser lido e executado na sequência, seguindo a ordem da lista até o último item.`;

export const DEFAULT_ACTIVE_MASTER_PROMPT = `${ORIGINAL_MASTER_PROMPT}

[Sincronia Cirúrgica Ativa no KAI APP]
- S.O.K Fonte: ${SOK_CORE_METADATA.repoUrl} (${SOK_CORE_METADATA.pagesUrl})
- KAI APP: ${SOK_CORE_METADATA.kAiRepoUrl} (${SOK_CORE_METADATA.kAiPagesUrl})`;

export function syncActiveMasterPromptSurgicalLinks(
  currentActive: string,
  links: {
    sokRepo?: string;
    sokPages?: string;
    kaiRepo?: string;
    kaiPages?: string;
  } = {}
): string {
  const sokRepo = links.sokRepo?.trim() || SOK_CORE_METADATA.repoUrl;
  const sokPages = links.sokPages?.trim() || SOK_CORE_METADATA.pagesUrl;
  const kaiRepo = links.kaiRepo?.trim() || SOK_CORE_METADATA.kAiRepoUrl;
  const kaiPages = links.kaiPages?.trim() || SOK_CORE_METADATA.kAiPagesUrl;

  const block = `[Sincronia Cirúrgica Ativa no KAI APP]\n- S.O.K Fonte: ${sokRepo} (${sokPages})\n- KAI APP: ${kaiRepo} (${kaiPages})`;

  if (/\[Sincronia Cir[uú]rgica Ativa no KAI APP\][\s\S]*$/i.test(currentActive)) {
    return currentActive.replace(/\[Sincronia Cir[uú]rgica Ativa no KAI APP\][\s\S]*$/i, block);
  }
  return `${currentActive.trimEnd()}\n\n${block}`;
}

export const TRINITY_CHECKLIST_1_TO_27: ReadonlyArray<{ number: number; text: string }> = [
  { number: 1, text: 'Aplicar mudanças diretas no próprio KAI APP na hora, sem virar rascunho de arquivo externo.' },
  { number: 2, text: 'Mostrar criações novas maiores (como sites ou projetos) em formato de rascunho ou bloco editável.' },
  { number: 3, text: 'Ler a frase inteira e o contexto dos verbos para diferenciar comando/ação de relato, tempo verbal ou pessoa.' },
  { number: 4, text: 'Mapear vários verbos na mesma frase para funções/comandos mantendo o sentido global.' },
  { number: 5, text: 'Reconhecer palavras-chave, comandos de criação e o destino padrão quando o local não for informado.' },
  { number: 6, text: 'Criar ferramentas na aba de ferramentas do KAI, já abrindo na tela, registrando o botão/atalho e salvando.' },
  { number: 7, text: 'Posicionar botões ou elementos em locais específicos quando o local for pedido.' },
  { number: 8, text: 'Evoluir e aprimorar ferramentas já criadas quando pedido, mantendo o que funciona e sem sobrecarregar.' },
  { number: 9, text: 'Exibir dentro do botão/espaço do S.O.K o título Trindade e, abaixo, a Trindade e as ideias.' },
  { number: 10, text: 'Estruturar e executar o fluxo da Trindade do S.O.K com K-AI (ideias e prompts), K-B.D (banco, dados, lógica) e K-O.R (execução, criação final e visual).' },
  { number: 11, text: 'Normalizar transcrições de voz para os nomes oficiais do sistema.' },
  { number: 12, text: 'Permitir configurar e salvar diretamente ao clicar em cada módulo (prompts no K-AI; lógicas/dados/API no K-B.D; visual/CSS/templates/execução no K-O.R).' },
  { number: 13, text: 'Salvar prompts em lista no K-AI com opções de enviar direto, passar para o K-B.D ou gerar no K-O.R.' },
  { number: 14, text: 'Fazer o K-B.D apresentar resumo curto da lógica para confirmação e ajuste antes de avançar ao K-O.R.' },
  { number: 15, text: 'Fazer o K-O.R mostrar resumo, oferecer modelos de formato, gerar rascunho para formato pedido e só criar definitivamente ao mandar criar/gerar.' },
  { number: 16, text: 'Separar mudanças aplicadas diretamente no KAI APP da criação de novos apps, sites ou programas externos.' },
  { number: 17, text: 'Estruturar as funções principais em loop contínuo (cérebro, memória, aprendizado, execução e loop de realimentação).' },
  { number: 18, text: 'Criar aba de funções principais e memória no cérebro com funções salvas (como voz IA instantânea) para ver prompt e código ou ativar/recriar de forma leve.' },
  { number: 19, text: 'Manter na memória do cérebro do S.O.K o modelo de memória interna setorizado e cronológico desde o início.' },
  { number: 20, text: 'Exibir no K-B.D os próprios bancos de dados, salvamento/consulta e botões de setores com formulários e seletores em níveis.' },
  { number: 21, text: 'Incluir no K-O.R ferramentas de criação e templates para sites, apps, programas e estruturas visuais.' },
  { number: 22, text: 'Organizar a memória interna em caixinhas numeradas, curtas e sequenciais que geram novas caixinhas automaticamente.' },
  { number: 23, text: 'Manter as caixinhas leves com prompt puro e validado, carregamento sob demanda e ações de copiar prompt, copiar código e aplicar.' },
  { number: 24, text: 'Criar o prompt mestre de criação de IA no topo da lista para gerar prompts, construir o Forge e ler/executar automaticamente as caixinhas em cadeia.' },
  { number: 25, text: 'Criar a versão básica do prompt mestre em lista numerada (arquivo de prompts, popular, leitor, executor/Forge básico e fechamento do loop).' },
  { number: 26, text: 'Manter um prompt mestre original intocável e, logo abaixo dele na mesma área, uma cópia ativa atualizável no KAI APP.' },
  { number: 27, text: 'Atualizar cirurgicamente links, rotas e repositórios nos prompts apenas quando mudarem no KAI APP ou por instrução, mantendo o restante intacto.' },
];

export const TRINITY_PROMPTS_1_TO_19: ReadonlyArray<{
  number: number;
  title: string;
  roleFocus: 'all' | 'kai' | 'kbd' | 'kor';
  prompt: string;
}> = [
  {
    number: 1,
    title: 'Estrutura Base do S.O.K e Separação Estrita de Papéis',
    roleFocus: 'all',
    prompt:
      'Construa a base do sistema S.O.K mantendo os nomes oficiais (KORVIL, KAI, K-AI, K-B.D, K-O.R, S.O.K). K-AI atua exclusivamente como assistente de ideias; K-B.D atua como banco de dados em pastas e motor de lógica; K-O.R atua exclusivamente na criação, visual/CSS e execução.',
  },
  {
    number: 2,
    title: 'Módulo K-AI (Apenas Receber Ideias e Repassar)',
    roleFocus: 'kai',
    prompt:
      'Crie o módulo K-AI focado apenas em recepção, filtro, organização clara e repasse de ideias do KORVIL diretamente para o K-B.D, sem gerar código final nem CSS.',
  },
  {
    number: 3,
    title: 'Módulo K-B.D (Banco de Dados em Pastas + Lógica)',
    roleFocus: 'kbd',
    prompt:
      'Crie o módulo K-B.D com pastas separadas (pasta_kai, pasta_kbd, pasta_kor), salvando os prompts recebidos, transformando a ideia em lógica passo a passo e encaminhando ao K-O.R.',
  },
  {
    number: 4,
    title: 'Módulo K-O.R (Criação de Código, Visual, CSS e Atualização)',
    roleFocus: 'kor',
    prompt:
      'Crie o módulo K-O.R como motor de criação e execução: recebe a lógica do K-B.D, gera código, monta visual/CSS, aplica atualizações e adiciona botões/funções quando instruído.',
  },
  {
    number: 5,
    title: 'Integração e Atualização Contínua do Fluxo (K-AI → K-B.D → K-O.R)',
    roleFocus: 'all',
    prompt:
      'Conecte K-AI → K-B.D → K-O.R em sequência estrita sem que um módulo invada o papel do outro.',
  },
  {
    number: 6,
    title: 'Fonte de Rascunho do S.O.K (Pastas, Arquivos e Edição Manual)',
    roleFocus: 'kor',
    prompt:
      'Estruture a fonte de rascunho do S.O.K separada do backup original para navegar pelas pastas, abrir arquivos e editar manualmente quando o KORVIL quiser.',
  },
  {
    number: 7,
    title: 'K-O.R Atualizando a Fonte de Rascunho Automaticamente',
    roleFocus: 'kor',
    prompt:
      'Configure o K-O.R para sobrescrever/atualizar automaticamente os arquivos correspondentes da fonte de rascunho do S.O.K após aprovação, sem alterar o backup original.',
  },
  {
    number: 8,
    title: 'Aba do K-O.R com Entrada Direta de Código, Lógica e Comando',
    roleFocus: 'kor',
    prompt:
      'Permita ao KORVIL colar códigos prontos, usar lógica vinda do K-B.D ou dar comandos diretos no K-O.R para aplicar nos arquivos de rascunho e na tela.',
  },
  {
    number: 9,
    title: 'Operação Conjunta ou Individual com Sincronia Cirúrgica',
    roleFocus: 'all',
    prompt:
      'Permita rodar K-AI, K-B.D e K-O.R em cadeia ou individualmente com sincronia cirúrgica apenas de referências/rotas necessárias, mantendo o restante intacto.',
  },
  {
    number: 10,
    title: 'K-B.D com Estrutura Hierárquica Editável (Formulários e Seletores)',
    roleFocus: 'kbd',
    prompt:
      'No K-B.D, crie visualização hierárquica editável em níveis (Coreview → Setores → Itens → Serviços) para editar nomes, adicionar e mover elementos sem quebrar referências.',
  },
  {
    number: 11,
    title: 'K-AI com Área de Sub-Inteligências Especializadas',
    roleFocus: 'kai',
    prompt:
      'No K-AI, crie seção para cadastrar, listar e selecionar Sub-Inteligências focadas em escopos específicos ao estruturar ideias para o K-B.D.',
  },
  {
    number: 12,
    title: 'Precisão e Não-Alteração Desnecessária no K-O.R',
    roleFocus: 'kor',
    prompt:
      'Execute apenas as instruções obrigatórias da lógica do K-B.D ou comando direto, evitando refazer partes do sistema que não precisam de mudança.',
  },
  {
    number: 13,
    title: 'Abas da Trindade no S.O.K e Progresso Conversacional no Chat Inicial',
    roleFocus: 'all',
    prompt:
      'Crie as abas K-AI, K-B.D e K-O.R dentro do S.O.K normalizando transcrições para nomes oficiais e mostrando mensagens curtas de progresso no chat inicial em ordem.',
  },
  {
    number: 14,
    title: 'Aplicação em Tempo Real, Desfazer/Voltar e Exibição Final',
    roleFocus: 'kor',
    prompt:
      'Aplique mudanças do K-O.R em tempo real com suporte imediato a Desfazer/Voltar e aviso de concluído diferenciando alteração direta no app vs rascunho de novo projeto.',
  },
  {
    number: 15,
    title: 'Integração Completa do Chat Inicial com as Abas da Trindade',
    roleFocus: 'all',
    prompt:
      'Conecte o chat inicial às abas K-AI, K-B.D e K-O.R mantendo os três comunicando progresso em tempo real e concluindo o ciclo.',
  },
  {
    number: 16,
    title: 'Parte do K-AI (Cérebro, Memória, Leitura, Aprendizado e Execução Replicável)',
    roleFocus: 'kai',
    prompt:
      'Estruture o cérebro, memória, leitura, aprendizado e execução do K-AI evoluindo continuamente e enviando dados ao K-B.D e execuções ao K-O.R.',
  },
  {
    number: 17,
    title: 'Parte do K-B.D (Salvar no Banco de Dados e Organizar Dados)',
    roleFocus: 'kbd',
    prompt:
      'Foque o K-B.D em salvar e organizar todos os dados sem perda, mantendo pastas e registros sincronizados.',
  },
  {
    number: 18,
    title: 'Parte do K-O.R (Execução na Prática)',
    roleFocus: 'kor',
    prompt:
      'Foque o K-O.R na execução prática das criações, alterações visuais, ferramentas e ações definidas.',
  },
  {
    number: 19,
    title: 'Integração Contínua Entre K-AI, K-B.D e K-O.R',
    roleFocus: 'all',
    prompt:
      'Conecte K-AI, K-B.D e K-O.R em loop contínuo: K-AI lê, pensa e evolui; K-B.D salva no banco e organiza a lógica; K-O.R executa na prática.',
  },
];

export const DEFAULT_SUB_INTELLIGENCES: SokSubIntelligence[] = [
  {
    id: 'intel_voz_kai',
    name: 'Inteligência de Voz Exclusiva ("Kai" · 3 Bipes)',
    focus: 'Standby contínuo sem botão manual, ativação exclusiva por "Kai" com 3 bipes e fala natural PT-BR',
    instruction:
      'Mantenha a escuta em standby contínuo sem exigir clique no microfone. Ao ouvir exclusivamente "Kai", toque 3 bipes, responda com saudação variada e execute o comando imediatamente quando o criador parar de falar.',
    createdAt: 1,
  },
  {
    id: 'intel_dicionario_linguagens',
    name: 'Inteligência de Dicionário de Linguagens de Programação',
    focus: `Dicionário interno offline de ${PROGRAMMING_LANGUAGES_DICTIONARY.length} linguagens (TS, JS, Python, Kotlin, Swift, C++, Rust, Go, SQL, etc.)`,
    instruction:
      'Antes de depender de internet ou pedir para colar código externo, consulte o dicionário offline de linguagens dentro do próprio K-AI e sintetize o código/ferramenta pedido.',
    createdAt: 2,
  },
  {
    id: 'intel_evolucao_unificada',
    name: 'Inteligência de Evolução Unificada (Mesma Versão)',
    focus: 'Liga Memória + Aprendizado + Execuções e une Voz + Dicionário + todas as inteligências criadas',
    instruction:
      'Evolua continuamente a mesma versão do S.O.K / KAI APP ligando Memória, Aprendizado e Execuções, unindo Voz, Dicionário e novas inteligências sem recriar do zero.',
    createdAt: 3,
  },
  {
    id: 'intel_polyglot',
    name: 'Inteligência Poliglota de Programação',
    focus: 'Qualquer linguagem (TS, Python, Kotlin, SQL, HTML/CSS)',
    instruction:
      'Filtre a ideia focando em arquitetura limpa, tipagem e compatibilidade multi-linguagem para que o K-B.D monte a lógica e o K-O.R execute sem quebras.',
    createdAt: 4,
  },
  {
    id: 'intel_evolution',
    name: 'Inteligência de Evolução Contínua',
    focus: 'Auto-aprimoramento, ferramentas incrementais e não-sobrecarga',
    instruction:
      'Preserve o que já funciona no KAI APP e proponha evoluções cirúrgicas incrementais com rollback seguro.',
    createdAt: 5,
  },
  {
    id: 'intel_korvil_visual',
    name: 'Inteligência Visual KORVIL',
    focus: 'UI/CSS responsivo, atalhos posicionados e templates claros',
    instruction:
      'Organize o pedido definindo exatamente onde o botão ou tela deve aparecer no KAI APP antes da execução visual do K-O.R.',
    createdAt: 6,
  },
];

export const DEFAULT_KBD_HIERARCHY: SokKbdHierarchyRoot = {
  rootName: 'Coreview',
  updatedAt: 1,
  sectors: [
    {
      id: 'sec_trindade',
      name: 'Trindade S.O.K',
      items: [
        {
          id: 'item_kai',
          name: 'K-AI (Ideias e Prompts)',
          services: [
            { id: 'srv_subintel', name: 'Sub-Inteligências', detail: 'Seleção e filtragem de ideias' },
            { id: 'srv_promptlist', name: 'Lista de Prompts', detail: 'Enviar direto, K-B.D ou K-O.R' },
          ],
        },
        {
          id: 'item_kbd',
          name: 'K-B.D (Banco & Lógica)',
          services: [
            { id: 'srv_pastas', name: 'Pastas Separadas', detail: 'pasta_kai · pasta_kbd · pasta_kor' },
            { id: 'srv_logica', name: 'Confirmador de Lógica', detail: 'Resumo curto editável antes do K-O.R' },
          ],
        },
        {
          id: 'item_kor',
          name: 'K-O.R (Operacional Realista)',
          services: [
            { id: 'srv_templates', name: 'Templates & Rascunho', detail: 'Cria definitivo só ao aprovar' },
            { id: 'srv_tools', name: 'Injetor de Ferramentas KAI', detail: 'Registra botão e abre na hora' },
          ],
        },
      ],
    },
    {
      id: 'sec_cerebro',
      name: 'Cérebro & Memória Forge',
      items: [
        {
          id: 'item_voz',
          name: 'Voz & Voz IA Instantânea',
          services: [
            { id: 'srv_tts', name: 'Voz Instantânea K-AI', detail: 'Ativação leve por prompt e código' },
          ],
        },
      ],
    },
  ],
};

export const KOR_FORMAT_TEMPLATES: ReadonlyArray<{
  id: SokKorFormatTemplateId;
  label: string;
  description: string;
  sampleCode: string;
}> = [
  {
    id: 'kai_tool',
    label: 'Ferramenta Interna KAI',
    description: 'Registra ferramenta direto na aba Ferramentas + abre na tela + posiciona botão.',
    sampleCode: `// Ferramenta Interna KAI (K-O.R)
export function executarFerramentaKai(entrada: string) {
  return { status: 'ativo', entrada, timestamp: Date.now() };
}`,
  },
  {
    id: 'site',
    label: 'Site Editorial Responsivo',
    description: 'Estrutura HTML5 + CSS responsiva apresentada em rascunho editável antes de finalizar.',
    sampleCode: `<!DOCTYPE html>
<html lang="pt-BR">
<head><meta charset="UTF-8"><title>Projeto KORVIL</title></head>
<body style="font-family:sans-serif;background:#090D16;color:#F8FAFC;padding:2rem;">
  <h1>Site Rascunho K-O.R</h1>
  <p>Estrutura editável pronta para criação definitiva.</p>
</body>
</html>`,
  },
  {
    id: 'app',
    label: 'App Web Interativo',
    description: 'Aplicação com estado local, ações interativas e painel responsivo.',
    sampleCode: `<div id="kor-app" style="padding:24px;border-radius:16px;background:#111827;color:#fff;">
  <h2>Aplicativo Rascunho S.O.K</h2>
  <button onclick="alert('Executado pelo K-O.R')">Executar Ação</button>
</div>`,
  },
  {
    id: 'program',
    label: 'Programa / Script / Automação',
    description: 'Lógica executável modular para automações, leitores de prompt e Forge.',
    sampleCode: `// Script Executor K-O.R
export async function runLoopSequence(prompts: string[]) {
  for (let i = 0; i < prompts.length; i++) {
    console.log(\`Executando item \${i + 1}: \${prompts[i]}\`);
  }
}`,
  },
  {
    id: 'visual_css',
    label: 'Estrutura Visual / CSS / Animação',
    description: 'Estilos visuais KORVIL e micro-animações aplicáveis direto no app.',
    sampleCode: `.korvil-card {
  background: linear-gradient(145deg, rgba(17,24,39,0.95), rgba(9,13,22,0.98));
  border: 1px solid rgba(59,130,246,0.35);
  border-radius: 16px;
  transition: transform 0.2s ease, border-color 0.2s ease;
}
.korvil-card:hover { transform: translateY(-2px); border-color: rgba(16,185,129,0.6); }`,
  },
];

export const DEFAULT_MEMORY_BOXES: SokMemoryBox[] = [
  {
    id: 'box_01',
    number: 1,
    title: 'Prompt Mestre de Criação de IA & Forge (Topo)',
    sector: 'Cérebro · Loop Mestre',
    prompt:
      'Atue como o Prompt Mestre no topo da memória: gere prompts limpos, construa o executor Forge e leia/execute em cadeia todas as caixinhas numeradas abaixo até o último item.',
    code: `export async function executarCadeiaForge(caixinhas) {
  const ordenadas = [...caixinhas].sort((a, b) => a.number - b.number);
  return ordenadas.map((c) => ({ box: c.number, title: c.title, ok: c.validated }));
}`,
    validated: true,
    chronologicalAt: 1,
  },
  {
    id: 'box_02',
    number: 2,
    title: 'Passo 1 — Arquivo que Cria e Salva Prompts',
    sector: 'Memória · Armazenamento',
    prompt:
      'Crie a estrutura de arquivo leve que recebe cada novo prompt validado do K-AI e salva sequencialmente sem duplicar nem apagar os anteriores.',
    code: `const PROMPT_STORE_KEY = 'sok_prompts_archive_v1';
export function salvarPromptNoArquivo(promptText) {
  const lista = JSON.parse(localStorage.getItem(PROMPT_STORE_KEY) || '[]');
  lista.push({ id: Date.now(), prompt: promptText.trim() });
  localStorage.setItem(PROMPT_STORE_KEY, JSON.stringify(lista));
  return lista;
}`,
    validated: true,
    chronologicalAt: 2,
  },
  {
    id: 'box_03',
    number: 3,
    title: 'Passo 2 — Abrir e Popular o Arquivo de Prompts',
    sector: 'Memória · Ingestão',
    prompt:
      'Abra o arquivo de prompts criado no passo 1, insira os prompts iniciais essenciais do S.O.K e garanta persistência imediata.',
    code: `export function popularArquivoPrompts(iniciais) {
  return iniciais.map((p, idx) => ({ ordem: idx + 1, texto: p, pronto: true }));
}`,
    validated: true,
    chronologicalAt: 3,
  },
  {
    id: 'box_04',
    number: 4,
    title: 'Passo 3 — Leitor de Prompts',
    sector: 'Leitura · Contexto',
    prompt:
      'Leia todos os prompts armazenados no arquivo em ordem cronológica, validando sintaxe e entregando o próximo item pronto ao executor.',
    code: `export function lerPromptsDoArquivo() {
  const raw = localStorage.getItem('sok_prompts_archive_v1') || '[]';
  return JSON.parse(raw).filter((item) => Boolean(item?.prompt));
}`,
    validated: true,
    chronologicalAt: 4,
  },
  {
    id: 'box_05',
    number: 5,
    title: 'Passo 4 — Executor / Forge Básico',
    sector: 'Execução · Forge',
    prompt:
      'Receba cada prompt lido pelo leitor, passe pela verificação de lógica do K-B.D e execute/gere o resultado no K-O.R salvando o produto.',
    code: `export function executarForgeBasico(item) {
  return { executado: true, prompt: item.prompt, saida: 'Gerado pelo Forge K-O.R' };
}`,
    validated: true,
    chronologicalAt: 5,
  },
  {
    id: 'box_06',
    number: 6,
    title: 'Passo 5 — Fechar o Loop Contínuo',
    sector: 'Loop · Realimentação',
    prompt:
      'Conecte Cérebro → Memória → Aprendizado → Execução → Realimentação para que todo novo prompt salvo entre automaticamente na fila sequencial até o último item.',
    code: `export function fecharLoopContinuo(fila) {
  return fila.map((item, i) => ({ ciclo: i + 1, status: 'realimentado', item }));
}`,
    validated: true,
    chronologicalAt: 6,
  },
  {
    id: 'box_07',
    number: 7,
    title: 'Função Salva — Voz & Voz IA Instantânea',
    sector: 'Funções Principais · Voz',
    prompt:
      'Ative voz instantânea em Português do Brasil no K-AI usando TTS neural com fallback imediato Web Speech API sem travar a interface.',
    code: `export function falarVozInstantanea(texto) {
  if (!('speechSynthesis' in window)) return false;
  window.speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(texto);
  u.lang = 'pt-BR';
  u.rate = 1.03;
  window.speechSynthesis.speak(u);
  return true;
}`,
    validated: true,
    chronologicalAt: 7,
  },
  {
    id: 'box_08',
    number: 8,
    title: 'Modelo de Memória Interna Setorizada & Cronológica',
    sector: 'Cérebro · Reconstrução',
    prompt:
      'Preserve desde o início os setores cronológicos do S.O.K (K-AI, K-B.D, K-O.R, Voz, GCM, Scanner, Forge) para consulta, adição de modelos e reconstrução futura leve.',
    code: `export const SOK_MEMORY_INDEX_MODEL = ['K-AI', 'K-B.D', 'K-O.R', 'Voz', 'GCM', 'Scanner', 'Forge'];`,
    validated: true,
    chronologicalAt: 8,
  },
];

export const DEFAULT_SOK_DRAFT_FILES: SokDraftFileNode[] = [
  {
    path: 'sok/trindade.ts',
    language: 'typescript',
    updatedAt: 1,
    updatedBy: 'system',
    content: `// Fonte de Rascunho do S.O.K — Trindade (K-AI → K-B.D → K-O.R)
export const SOK_TRINDADE_ROLES = {
  KAI: 'Receber, filtrar e estruturar ideias/prompts para o K-B.D',
  KBD: 'Salvar em pastas separadas, gerenciar dados/API e estruturar lógica',
  KOR: 'Criar código, aplicar visual/CSS, templates e executar em tempo real',
};`,
  },
  {
    path: 'sok/kai_mod.ts',
    language: 'typescript',
    updatedAt: 1,
    updatedBy: 'system',
    content: `// Módulo K-AI (Apenas Ideias e Repasse ao K-B.D)
export function estruturarIdeiaParaKbd(ideia: string, inteligencia = 'Geral') {
  return { origem: 'KORVIL', inteligencia, ideia: ideia.trim(), destino: 'K-B.D' };
}`,
  },
  {
    path: 'sok/kbd_mod.ts',
    language: 'typescript',
    updatedAt: 1,
    updatedBy: 'system',
    content: `// Módulo K-B.D (Pastas Separadas + Lógica)
export const KBD_PASTAS = ['pasta_kai', 'pasta_kbd', 'pasta_kor'] as const;
export function montarLogica(promptEstruturado: string) {
  return ['1. Validar entrada no K-B.D', '2. Aplicar regras e dados', '3. Enviar pacote ao K-O.R'];
}`,
  },
  {
    path: 'sok/kor_mod.ts',
    language: 'typescript',
    updatedAt: 1,
    updatedBy: 'system',
    content: `// Módulo K-O.R (Korvil Operacional Realista — Execução e Visual)
export function aplicarNoKaiApp(alvo: string, codigoCssOuJs: string) {
  return { status: 'aplicado', alvo, bytes: codigoCssOuJs.length };
}`,
  },
];

export const DEFAULT_DYNAMIC_TOOLS: SokDynamicTool[] = [
  {
    id: 'tool_voz_instantanea',
    name: 'Voz IA Instantânea',
    description: 'Fala imediata em PT-BR sem atraso (TTS neural + SpeechSynthesis leve).',
    prompt: DEFAULT_MEMORY_BOXES[6].prompt,
    code: DEFAULT_MEMORY_BOXES[6].code,
    position: 'tools_tab',
    buttonLabel: 'Voz IA Instantânea',
    version: 1,
    enabled: true,
    createdAt: 1,
    updatedAt: 1,
  },
];

export const DEFAULT_FINAL_PRODUCTS: SokFinalProduct[] = [
  {
    id: 'prod_voz_kai',
    name: 'Voz do Kai · Standby & 3 Bipes',
    categoryLabel: 'Produto Final · Voz',
    version: 1,
    summary:
      'Produto final pronto da execução de voz: standby contínuo sem clicar no microfone; falar exclusivamente "Kai" toca 3 bipes, responde com personalidade e executa ao pausar.',
    sourceExecution: 'Execução #01 — Sistema de Voz Standby S.O.K',
    intelligenceIds: ['intel_voz_kai'],
    actionKind: 'voice_standby',
    code: DEFAULT_MEMORY_BOXES[6].code,
    updatedAt: 1,
  },
  {
    id: 'prod_dicionario_dev',
    name: 'Criador Offline Multi-Linguagem',
    categoryLabel: 'Produto Final · Dicionário',
    version: 1,
    summary: `Lê o Dicionário interno de ${PROGRAMMING_LANGUAGES_DICTIONARY.length} linguagens dentro do próprio KAI APP para gerar códigos e ferramentas sem depender de internet.`,
    sourceExecution: 'Execução #02 — Dicionário Offline de Linguagens',
    intelligenceIds: ['intel_dicionario_linguagens'],
    actionKind: 'dictionary_builder',
    code: PROGRAMMING_LANGUAGES_DICTIONARY[0].offlineTemplate,
    updatedAt: 2,
  },
  {
    id: 'prod_evolucao_kai',
    name: 'Núcleo de Evolução Unificada',
    categoryLabel: 'Produto Final · Evolução',
    version: 1,
    summary:
      'Liga Memória + Aprendizado + Execuções e une Voz + Dicionário + Evolução evoluindo continuamente a mesma versão do KAI APP.',
    sourceExecution: 'Execução #03 — União das Inteligências',
    intelligenceIds: ['intel_voz_kai', 'intel_dicionario_linguagens', 'intel_evolucao_unificada'],
    actionKind: 'evolution_core',
    code: '// Evolução Contínua S.O.K: Voz + Dicionário + Memória + Aprendizado + Execuções',
    updatedAt: 3,
  },
];

export const DEFAULT_BRAIN_MEMORY_ENTRIES: SokBrainEntry[] = [
  {
    id: 'bmem_voz',
    kind: 'memory',
    title: 'Standby de Voz Exclusivo "Kai" (3 Bipes)',
    detail: 'Reconhecimento contínuo sem clique no microfone; falar "Kai" toca 3 bipes, responde na hora e escuta o comando até você pausar.',
    linkedIntelligences: ['intel_voz_kai', 'intel_evolucao_unificada'],
    createdAt: 1,
  },
  {
    id: 'bmem_dict',
    kind: 'memory',
    title: `Dicionário Offline (${PROGRAMMING_LANGUAGES_DICTIONARY.length} Linguagens)`,
    detail: 'Referência interna completa de sintaxe e templates (TS, JS, Python, Kotlin, Swift, Rust, Go, C++, SQL, HTML/CSS, etc.) para criação local dentro do Kai.',
    linkedIntelligences: ['intel_dicionario_linguagens', 'intel_evolucao_unificada'],
    createdAt: 2,
  },
];

export const DEFAULT_BRAIN_LEARNING_ENTRIES: SokBrainEntry[] = [
  {
    id: 'blearn_1',
    kind: 'learning',
    title: 'União Voz + Dicionário + Evolução',
    detail: 'Quando você fala um comando de criação por voz, a Inteligência de Evolução conecta o pedido ao Dicionário Offline e salva o Produto Final sem alterar o que já funciona.',
    linkedIntelligences: ['intel_voz_kai', 'intel_dicionario_linguagens', 'intel_evolucao_unificada'],
    createdAt: 1,
  },
];

export const DEFAULT_BRAIN_EXECUTION_LOGS: SokBrainExecutionLog[] = [
  {
    id: 'bexec_1',
    title: 'Execução #01 — Produto Final de Voz do Kai',
    summary: 'Ativador contínuo exclusivo por "Kai" com 3 bipes, saudação variada e fala PT-BR instantânea pronto como produto final.',
    resultProductId: 'prod_voz_kai',
    createdAt: 1,
  },
  {
    id: 'bexec_2',
    title: 'Execução #02 — Dicionário Offline de Linguagens',
    summary: `Base interna com ${PROGRAMMING_LANGUAGES_DICTIONARY.length} linguagens indexadas para geração local sem internet.`,
    resultProductId: 'prod_dicionario_dev',
    createdAt: 2,
  },
];

export const DEFAULT_MASTER_PROMPTS_TRIPLE: SokMasterPromptTripleItem[] = [
  {
    id: 'mp_1_voz',
    order: 1,
    title: 'Prompt 1 — Acionamento de Voz Contínuo ("Kai" · 3 Bipes)',
    role: 'Voz Standby → Saudação Kai → Executa ao Parar de Falar',
    prompt:
      'Mantenha a voz em standby contínuo sem precisar clicar no microfone. Reconheça exclusivamente quando eu falar "Kai" (sem traço na fala, mesmo escrito K-AI), toque 3 bipes imediatamente, responda com personalidade viva, vá digitando no chat o que eu falar depois e execute assim que eu parar de falar, passando as palavras-chave da memória para o K-B.D e executando no Core (K-O.R).',
    active: true,
  },
  {
    id: 'mp_2_criador_prompts',
    order: 2,
    title: 'Prompt 2 — Criador de Outros Prompts (Auto-Registro de Criações)',
    role: 'K-AI → Salva Prompt de Tudo Criado → Passa ao K-B.D',
    prompt:
      'Sempre que algo for pedido no chat (como ferramenta, editor de vídeos, site ou função) e criado pelo Core (K-O.R), gere automaticamente o prompt estruturado daquela criação e salve na lista de Prompts junto com este criador, pronto para passar as ideias ao K-B.D montar a lógica e encaminhar ao Core.',
    active: true,
  },
  {
    id: 'mp_3_executor_sistema',
    order: 3,
    title: 'Prompt 3 — Executor & Sistema Real (Códigos, Funções, Inversões, Evolução)',
    role: 'Core (K-O.R) → Dicionário Offline → Atualiza APP na Hora',
    prompt:
      'Leia o Dicionário de Linguagens de Programação sincronizado do K-AI/K-B.D no Core (K-O.R), gere códigos reais e ações funcionais (funções de criar, funções de funções, ações, inversões, aprendizagem, evolução, execução, análises e verificações), atualize o próprio KAI APP em tempo real permitindo clicar e usar imediatamente onde a criação estiver, salvando tudo no app automaticamente.',
    active: true,
  },
];

export const DEFAULT_KAI_MEMORY_18_POINTS: SokKaiMemoryPoint[] = [
  { number: 1, title: 'Identidade Oficial KORVIL', detail: 'Manter nomes oficiais: KORVIL, K-AI, K-B.D, K-O.R, S.O.K, KAI APP, Sistema K.', keywords: ['korvil', 'kai', 'sok'] },
  { number: 2, title: 'Voz Standby Contínuo ("Kai")', detail: 'Escuta contínua sem clique no microfone; falar "Kai" toca 3 bipes, responde e ativa.', keywords: ['kai', 'cai', '3 bipes'] },
  { number: 3, title: 'Ditado Direto no Chat ao Ativar', detail: 'Após ativar por voz, digita exatamente no campo do chat e executa ao pausar a fala.', keywords: ['digitar', 'chat', 'executar'] },
  { number: 4, title: 'Prompt 1 · Prompt de Voz', detail: 'Primeiro item do Prompt Mestre controla ativação, palavras-chave e leitura de voz.', keywords: ['prompt 1', 'voz'] },
  { number: 5, title: 'Prompt 2 · Criador de Prompts', detail: 'Segundo item do Prompt Mestre cria prompts de tudo que já foi feito e salva na lista.', keywords: ['prompt 2', 'prompts'] },
  { number: 6, title: 'Prompt 3 · Executor & Sistema Real', detail: 'Terceiro item cria funções, funções de funções, ações, inversões, análises e verificações.', keywords: ['prompt 3', 'executor', 'sistema'] },
  { number: 7, title: 'Lista "Prompts" com Prompt Mestre + Prompts', detail: 'Memória organizada com Prompt Mestre no topo e prompts de criações logo abaixo.', keywords: ['lista prompts', 'mestre'] },
  { number: 8, title: 'Banco de Dados de Informações K-AI', detail: 'Abaixo do Prompt Mestre ficam nomes, documentos, preferências e registros gerais.', keywords: ['informacoes', 'nomes', 'documentos'] },
  { number: 9, title: 'Dicionário Tempo Zero de Linguagens', detail: `${PROGRAMMING_LANGUAGES_DICTIONARY.length} linguagens de programação salvas no K-AI para uso offline.`, keywords: ['dicionario', 'linguagens', 'offline'] },
  { number: 10, title: 'Repasse K-AI → K-B.D', detail: 'K-AI passa ideias, prompts, palavras-chave, info DB e dicionário ao K-B.D.', keywords: ['kbd', 'repasse'] },
  { number: 11, title: 'K-B.D Cuida da Memória & Aprendizado', detail: 'K-B.D armazena todo aprendizado vindo da memória do K-AI e do chat.', keywords: ['memoria', 'aprendizado'] },
  { number: 12, title: 'K-B.D Banco de Senhas, Criações & Lógica', detail: 'Separa pastas, protege senhas/criações e monta lógica passo a passo para o Core.', keywords: ['senhas', 'criacoes', 'logica'] },
  { number: 13, title: 'Core (K-O.R) Lê Dicionário & Executa', detail: 'Core lê o dicionário vindo do K-AI/K-B.D e executa usando todas as linguagens.', keywords: ['core', 'kor', 'execucao'] },
  { number: 14, title: 'Inteligências em Lista no Core (K-O.R)', detail: 'As inteligências ficam listadas no Core prontas com lógica do K-B.D e memória do K-AI.', keywords: ['inteligencias', 'core'] },
  { number: 15, title: 'Ciclo de Retorno Core → K-AI', detail: 'Tudo criado no Core volta ao K-AI salvando na memória e na lista de Prompts.', keywords: ['ciclo', 'retorno'] },
  { number: 16, title: 'Aplicação Direta na Página Inicial', detail: 'Criações e botão amarelo de salvar/atualizar direto na tela inicial com uso por 1 clique.', keywords: ['pagina inicial', 'botao amarelo'] },
  { number: 17, title: 'Salvamento Livre Sem Exigir GitHub', detail: 'Atualizar e salvar funcionam direto no KAI APP mesmo sem estar conectado ao GitHub.', keywords: ['salvar', 'atualizar', 'local'] },
  { number: 18, title: 'Publicação GitHub Opcional Quando Conectado', detail: 'Ao conectar GitHub e clicar Publicar, confirma e envia commits reais ao repositório.', keywords: ['publicar', 'github'] },
];

export const DEFAULT_KAI_INFO_DATABASE: SokKaiInfoRecord[] = [
  {
    id: 'info_sistema',
    category: 'nome',
    label: 'Nomes Oficiais do Ecossistema',
    value: 'KORVIL · Kai (voz) · K-AI (ideias) · K-B.D (dados/aprendizado) · K-O.R / Core (execução)',
    createdAt: 1,
  },
  {
    id: 'info_doc_sync',
    category: 'documento',
    label: 'Repositórios Conectados',
    value: 'S.O.K (korvil-app/sok) ↔ K-AI APP (korvil-app/kai-app) · Salvamento local direto ativo',
    createdAt: 2,
  },
  {
    id: 'info_cred_ref',
    category: 'credencial',
    label: 'Chaves, Senhas e Tokens',
    value: 'Gerenciados no K-B.D e no Cofre seguro em memória sem expor segredos no código.',
    createdAt: 3,
  },
];

export const DEFAULT_CYCLE_PROMPTS_1_TO_9: SokCyclePromptItem[] = [
  {
    id: 'cycle_p_01',
    order: 1,
    title: '1. Prompt de Reconhecimento e Escrita/Nomeação (Normalização e Confirmação)',
    stage: 'kai_reconhecimento',
    roleFlow: 'S.O.K / K-AI (Entrada & Normalização)',
    prompt:
      'Leia o que o criador (dono da marca KORVIL) falar ou digitar mesmo com erros de escrita, transcrição de voz ou grafia, reconheça os nomes e termos oficiais (criador, marca KORVIL, KAI, K-AI, K-B.D, K-O.R, S.O.K), confirme com a memória e com as criações já feitas se o nome está certo ou pergunte na hora se deve corrigir ou aceitar como um novo nome.',
    executionsCount: 1,
    lastExecutedAt: 1,
  },
  {
    id: 'cycle_p_02',
    order: 2,
    title: '2. Prompt de Reconhecimento de Informações, Organização e Correção',
    stage: 'kai_organizacao',
    roleFlow: 'K-AI ↔ K-B.D ↔ K-O.R',
    prompt:
      'Reconheça e separe múltiplas informações em um mesmo comando, organize e corrija inconsistências ou falhas de entendimento com base no que for salvo na memória, e repasse o direcionamento atualizado entre K-B.D, K-O.R e K-AI mantendo o alinhamento com o criador e a marca KORVIL.',
    executionsCount: 1,
    lastExecutedAt: 1,
  },
  {
    id: 'cycle_p_03',
    order: 3,
    title: '3. Prompt de Ideias e Repasse do K-AI',
    stage: 'kai_ideias',
    roleFlow: 'K-AI → K-B.D',
    prompt:
      'Receba as ideias do criador da marca KORVIL, filtre o que faz sentido e encaminhe o prompt estruturado para o K-B.D montar a lógica.',
    executionsCount: 1,
    lastExecutedAt: 1,
  },
  {
    id: 'cycle_p_04',
    order: 4,
    title: '4. Prompt de Lógica do K-B.D',
    stage: 'kbd_logica',
    roleFlow: 'K-B.D → K-O.R',
    prompt:
      'Receba o prompt do K-AI, monte a lógica passo a passo e encaminhe para o K-O.R executar.',
    executionsCount: 1,
    lastExecutedAt: 1,
  },
  {
    id: 'cycle_p_05',
    order: 5,
    title: '5. Prompt de Execução e Criação do K-O.R',
    stage: 'kor_execucao',
    roleFlow: 'K-O.R → K-AI',
    prompt:
      'Receba a lógica do K-B.D, crie e execute na prática o que foi pedido e devolva o resultado criado para o K-AI.',
    executionsCount: 1,
    lastExecutedAt: 1,
  },
  {
    id: 'cycle_p_06',
    order: 6,
    title: '6. Prompt de Memória e Salvamento do K-AI',
    stage: 'kai_memoria',
    roleFlow: 'K-AI (Memória & Histórico)',
    prompt:
      'Receba o que o K-O.R criou e salve na memória do K-AI junto com as ideias, informações organizadas/corrigidas e o histórico, fechando o ciclo para o próximo prompt da lista.',
    executionsCount: 1,
    lastExecutedAt: 1,
  },
  {
    id: 'cycle_p_07',
    order: 7,
    title: '7. Prompt de Forge (Máquina Geradora de Coisas)',
    stage: 'forge_gerador',
    roleFlow: 'Forge → K-B.D → K-O.R → K-AI',
    prompt:
      'Ative a Forge como o motor gerador responsável por fabricar e estruturar os itens solicitados pelo criador da marca KORVIL, enviando ao K-B.D para montar a lógica, ao K-O.R para criar na prática e ao K-AI para salvar na memória.',
    subItems: [
      'a) Foque em gerar criação de coisas, criação de funções, execuções, análises e verificações, além de sentidos correlatos de construção e validação.',
      'b) Reconheça palavras-chave, pessoas gramaticais (primeira pessoa, segunda pessoa, etc.) e o contexto completo dos verbos na frase.',
      'c) Quando o criador falar ou digitar "criar" (ou variações de criação), destaque a palavra em **criar**, marque visualmente como comando de criação e ative a função correspondente.',
      'd) Analise todos os verbos e termos da frase (como "criar", "crie" e "dormindo" no exemplo "crie alguma coisa dormindo") para identificar exatamente a quem ou ao que a ação se refere — evitando confundir comando com estado ou destinatário.',
    ],
    executionsCount: 1,
    lastExecutedAt: 1,
  },
  {
    id: 'cycle_p_08',
    order: 8,
    title: '8. Prompt de Evolução Automática a partir da Fonte do S.O.K',
    stage: 'sok_fonte_evolucao',
    roleFlow: 'Fonte S.O.K → K-AI → K-B.D → K-O.R → K-AI',
    prompt:
      'Leia e extraia informações, estruturas e padrões diretamente dos códigos da fonte do S.O.K e leve ao K-AI; o K-AI repassa ideias/contexto ao K-B.D, o K-B.D monta a lógica e repassa ao K-O.R, e o K-O.R executa e devolve para o K-AI registrar na memória. Após cada execução, releia os prompts já criados e atualize automaticamente o fluxo em ciclo contínuo.',
    executionsCount: 1,
    lastExecutedAt: 1,
  },
  {
    id: 'cycle_p_09',
    order: 9,
    title: '9. Prompt de Inteligência Evolutiva do Cérebro (Estilo Jarvis)',
    stage: 'jarvis_cerebro',
    roleFlow: 'Cérebro K-AI (Jarvis) ↔ S.O.K → Reinício do Ciclo (9 → 1)',
    prompt:
      'Atue junto à evolução automática para tornar o K-AI cada vez mais inteligente a cada ciclo com base no foco de fazer tudo o que for possível em qualquer frente, com postura assistiva e evolutiva no estilo do Jarvis em sintonia com a IA do criador.',
    subItems: [
      'a) Reúna e aplique múltiplas frentes de inteligência — incluindo inteligência de automação, autonomia, orientação, conversa, interação, ensino e explicação de conceitos inteligentes.',
      'b) Gere novos prompts sozinho automaticamente quando for útil, ajuste melhorias e mensagens que agreguem ao criador mesmo sem pedido explícito, e mantenha um sistema de orientações ativas para guiar e ensinar o criador sempre que precisar.',
      'c) Identifique continuamente o que vale a pena criar ou fazer, o que está faltando, o que está errado ou o que não funciona, explicando as melhorias em diálogo constante e natural com o criador.',
      'd) Garanta que tudo o que for criado ou recriado seja salvo e organizado dentro do S.O.K e alimente o ciclo contínuo (do S.O.K ao K-AI, K-B.D e K-O.R), reiniciando sempre do final do último prompt de volta para o início do ciclo.',
    ],
    executionsCount: 1,
    lastExecutedAt: 1,
  },
];

export const DEFAULT_JARVIS_GUIDANCE: SokJarvisGuidanceItem[] = [
  {
    id: 'jrv_automacao',
    front: 'automacao',
    title: 'Automação & Ciclo S.O.K',
    message:
      'Todos os 9 prompts do ciclo estão encadeados em K-AI > Cérebro > Memória > Prompts. Toda nova criação gera automaticamente o próximo prompt sequencial.',
    suggestedActionPrompt: 'Executar ciclo completo do Prompt 1 ao 9',
    createdAt: 1,
  },
  {
    id: 'jrv_autonomia',
    front: 'autonomia',
    title: 'Autonomia & Leitura da Fonte',
    message:
      'O Prompt 8 monitora os módulos da fonte S.O.K (trindade.ts, kai_mod.ts, kbd_mod.ts, kor_mod.ts) e sincroniza melhorias sem sobrescrever o que já funciona.',
    gapDetected: 'Pronto para ler novos arquivos ou ferramentas adicionadas na Fonte Rascunho.',
    createdAt: 2,
  },
  {
    id: 'jrv_orientacao',
    front: 'orientacao',
    title: 'Orientação Ativa ao Criador (KORVIL)',
    message:
      'Diga "Kai" (3 bipes) para falar direto ao chat sem clicar em nada, ou digite qualquer comando com **criar** que a Forge destaca e separa ação vs estado/tema.',
    suggestedActionPrompt: 'Crie alguma coisa dormindo para testar a Forge',
    createdAt: 3,
  },
  {
    id: 'jrv_conversa',
    front: 'conversa',
    title: 'Diálogo Natural & Confirmação de Nomes',
    message:
      'Nomes novos ou com variação de grafia são comparados à Memória do K-AI para confirmar na hora se deseja corrigir ou salvar como nome oficial.',
    createdAt: 4,
  },
  {
    id: 'jrv_ensino',
    front: 'ensino',
    title: 'Ensino & Explicação Inteligente',
    message:
      'Cada alteração realizada no Core (K-O.R) retorna explicando o que mudou no código, na lógica do K-B.D e no aprendizado do Cérebro.',
    createdAt: 5,
  },
];

export function createInitialTrinityState(): SokTrinityState {
  return {
    activeMasterPrompt: DEFAULT_ACTIVE_MASTER_PROMPT,
    masterPromptsTriple: [...DEFAULT_MASTER_PROMPTS_TRIPLE],
    cyclePrompts: [...DEFAULT_CYCLE_PROMPTS_1_TO_9],
    cycleRunCount: 1,
    lastCycleRunAt: 1,
    lastCycleSummary: 'Ciclo inicial 1 → 9 armazenado em S.O.K > K-AI > Cérebro > Memória > Prompts.',
    jarvisGuidance: [...DEFAULT_JARVIS_GUIDANCE],
    pendingNameConfirmations: [],
    researchBlueprints: [],
    labProjects: [...DEFAULT_LAB_PROJECTS],
    activeLabProjectId: DEFAULT_LAB_PROJECTS[0].id,
    tvVoiceHudEnabled: true,
    kaiMemory18Points: [...DEFAULT_KAI_MEMORY_18_POINTS],
    kaiInfoDatabase: [...DEFAULT_KAI_INFO_DATABASE],
    subIntelligences: [...DEFAULT_SUB_INTELLIGENCES],
    selectedIntelligenceId: DEFAULT_SUB_INTELLIGENCES[0].id,
    kaiPrompts: [
      {
        id: 'kai_seed_1',
        rawIdea: 'Organizar o loop completo da Trindade com caixinhas leves e atalhos rápidos',
        structuredPrompt:
          '[K-AI · Evolução Contínua] Estruture a criação de ferramentas leves no KAI APP registrando em K-B.D e aplicando em tempo real via K-O.R.',
        intelligenceId: 'intel_evolution',
        intelligenceName: 'Inteligência de Evolução Contínua',
        status: 'saved',
        createdAt: 1,
      },
    ],
    kbdRecords: [
      {
        id: 'kbd_seed_1',
        folder: 'pasta_kai',
        title: 'Prompt Inicial Recebido do K-AI',
        content: 'Receber comandos por texto/voz ("Kai"), normalizar nomes oficiais/personalizados e estruturar prompts.',
        createdAt: 1,
        updatedAt: 1,
      },
      {
        id: 'kbd_seed_2',
        folder: 'pasta_kbd',
        title: 'Banco de Dados de Senhas, Criações & Aprendizado',
        content: 'Manter pasta_kai, pasta_kbd e pasta_kor separadas; salvar aprendizado da memória e enviar lógica + dicionário ao Core.',
        logicSummary: 'Separar dados por papel da Trindade, aprender com a memória e confirmar lógica antes do Core.',
        confirmed: true,
        createdAt: 1,
        updatedAt: 1,
      },
      {
        id: 'kbd_seed_3',
        folder: 'pasta_kor',
        title: 'Core Executor com Dicionário Sincronizado',
        content: 'Ler o dicionário de linguagens vindo do K-AI/K-B.D, executar códigos reais e atualizar o KAI APP.',
        confirmed: true,
        createdAt: 1,
        updatedAt: 1,
      },
    ],
    hierarchy: DEFAULT_KBD_HIERARCHY,
    korDrafts: [],
    memoryBoxes: [...DEFAULT_MEMORY_BOXES],
    draftFiles: [...DEFAULT_SOK_DRAFT_FILES],
    dynamicTools: [...DEFAULT_DYNAMIC_TOOLS],
    undoSnapshots: [],
    finalProducts: [...DEFAULT_FINAL_PRODUCTS],
    selectedFinalProductId: DEFAULT_FINAL_PRODUCTS[0].id,
    brainMemoryEntries: [...DEFAULT_BRAIN_MEMORY_ENTRIES],
    brainLearningEntries: [...DEFAULT_BRAIN_LEARNING_ENTRIES],
    brainExecutionLogs: [...DEFAULT_BRAIN_EXECUTION_LOGS],
    evolutionVersion: 1,
    lastLogicDraft: null,
  };
}

export function loadTrinityState(): SokTrinityState {
  const fallback = createInitialTrinityState();
  if (typeof localStorage === 'undefined') return fallback;
  try {
    const raw = localStorage.getItem(TRINITY_STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<SokTrinityState>;

    // Ensure core intelligences (Voz, Dicionario, Evolucao) always exist in existing installs
    const savedIntels = Array.isArray(parsed.subIntelligences) ? parsed.subIntelligences : [];
    const savedIds = new Set(savedIntels.map((s) => s.id));
    const missingCoreIntels = fallback.subIntelligences.filter((s) => !savedIds.has(s.id));
    const mergedIntels =
      savedIntels.length > 0 ? [...missingCoreIntels, ...savedIntels] : fallback.subIntelligences;

    const savedProducts = Array.isArray(parsed.finalProducts) ? parsed.finalProducts : [];
    const savedProdIds = new Set(savedProducts.map((p) => p.id));
    const missingCoreProducts = fallback.finalProducts.filter((p) => !savedProdIds.has(p.id));
    const mergedProducts =
      savedProducts.length > 0 ? [...missingCoreProducts, ...savedProducts] : fallback.finalProducts;

    // Ensure Prompts 1..9 are strictly preserved in order 1..9, plus any auto-generated >= 10 in sequence
    const savedCycle = Array.isArray(parsed.cyclePrompts) ? parsed.cyclePrompts : [];
    const savedById = new Map(savedCycle.map((c) => [c.id, c]));
    const core1to9 = DEFAULT_CYCLE_PROMPTS_1_TO_9.map((base) => {
      const existing = savedById.get(base.id);
      return existing
        ? {
            ...base,
            title: existing.title || base.title,
            prompt: existing.prompt || base.prompt,
            subItems: Array.isArray(existing.subItems) ? existing.subItems : base.subItems,
            executionsCount: existing.executionsCount || base.executionsCount,
            lastExecutedAt: existing.lastExecutedAt || base.lastExecutedAt,
          }
        : base;
    });
    const extraAutoPrompts = savedCycle
      .filter((c) => !DEFAULT_CYCLE_PROMPTS_1_TO_9.some((d) => d.id === c.id))
      .sort((a, b) => a.order - b.order)
      .map((c, idx) => ({ ...c, order: 10 + idx }));
    const mergedCyclePrompts = [...core1to9, ...extraAutoPrompts];

    const savedJarvis = Array.isArray(parsed.jarvisGuidance) ? parsed.jarvisGuidance : [];
    const savedJarvisIds = new Set(savedJarvis.map((j) => j.id));
    const mergedJarvis =
      savedJarvis.length > 0
        ? [...savedJarvis, ...DEFAULT_JARVIS_GUIDANCE.filter((j) => !savedJarvisIds.has(j.id))]
        : fallback.jarvisGuidance;

    return {
      ...fallback,
      ...parsed,
      masterPromptsTriple:
        Array.isArray(parsed.masterPromptsTriple) && parsed.masterPromptsTriple.length >= 3
          ? parsed.masterPromptsTriple
          : fallback.masterPromptsTriple,
      cyclePrompts: mergedCyclePrompts,
      cycleRunCount: typeof parsed.cycleRunCount === 'number' ? parsed.cycleRunCount : 1,
      jarvisGuidance: mergedJarvis,
      pendingNameConfirmations: Array.isArray(parsed.pendingNameConfirmations)
        ? parsed.pendingNameConfirmations
        : [],
      researchBlueprints: Array.isArray(parsed.researchBlueprints)
        ? parsed.researchBlueprints
        : [],
      labProjects:
        Array.isArray(parsed.labProjects) && parsed.labProjects.length > 0
          ? parsed.labProjects
          : fallback.labProjects,
      activeLabProjectId:
        parsed.activeLabProjectId ||
        (Array.isArray(parsed.labProjects) && parsed.labProjects[0]?.id) ||
        fallback.activeLabProjectId,
      tvVoiceHudEnabled:
        typeof parsed.tvVoiceHudEnabled === 'boolean' ? parsed.tvVoiceHudEnabled : true,
      kaiMemory18Points:
        Array.isArray(parsed.kaiMemory18Points) && parsed.kaiMemory18Points.length >= 18
          ? parsed.kaiMemory18Points
          : fallback.kaiMemory18Points,
      kaiInfoDatabase:
        Array.isArray(parsed.kaiInfoDatabase) && parsed.kaiInfoDatabase.length > 0
          ? parsed.kaiInfoDatabase
          : fallback.kaiInfoDatabase,
      subIntelligences: mergedIntels,
      hierarchy: parsed.hierarchy?.sectors ? parsed.hierarchy : fallback.hierarchy,
      memoryBoxes:
        Array.isArray(parsed.memoryBoxes) && parsed.memoryBoxes.length > 0
          ? parsed.memoryBoxes
          : fallback.memoryBoxes,
      draftFiles:
        Array.isArray(parsed.draftFiles) && parsed.draftFiles.length > 0
          ? parsed.draftFiles
          : fallback.draftFiles,
      dynamicTools:
        Array.isArray(parsed.dynamicTools) && parsed.dynamicTools.length > 0
          ? parsed.dynamicTools
          : fallback.dynamicTools,
      undoSnapshots: Array.isArray(parsed.undoSnapshots) ? parsed.undoSnapshots : [],
      finalProducts: mergedProducts,
      selectedFinalProductId: parsed.selectedFinalProductId || mergedProducts[0].id,
      brainMemoryEntries:
        Array.isArray(parsed.brainMemoryEntries) && parsed.brainMemoryEntries.length > 0
          ? parsed.brainMemoryEntries
          : fallback.brainMemoryEntries,
      brainLearningEntries:
        Array.isArray(parsed.brainLearningEntries) && parsed.brainLearningEntries.length > 0
          ? parsed.brainLearningEntries
          : fallback.brainLearningEntries,
      brainExecutionLogs:
        Array.isArray(parsed.brainExecutionLogs) && parsed.brainExecutionLogs.length > 0
          ? parsed.brainExecutionLogs
          : fallback.brainExecutionLogs,
      evolutionVersion: typeof parsed.evolutionVersion === 'number' ? parsed.evolutionVersion : 1,
    };
  } catch {
    return fallback;
  }
}

export function saveTrinityState(state: SokTrinityState): void {
  if (typeof localStorage === 'undefined') return;
  try {
    const trimmed: SokTrinityState = {
      ...state,
      kaiPrompts: state.kaiPrompts.slice(0, 40),
      kbdRecords: state.kbdRecords.slice(0, 80),
      korDrafts: state.korDrafts.slice(0, 25),
      memoryBoxes: state.memoryBoxes.slice(0, 60),
      dynamicTools: state.dynamicTools.slice(0, 40),
      undoSnapshots: state.undoSnapshots.slice(0, 12),
    };
    localStorage.setItem(TRINITY_STORAGE_KEY, JSON.stringify(trimmed));
  } catch {
    // Ignore storage quota errors
  }
}

/**
 * Item 11: Normaliza transcrições de voz e texto para os nomes oficiais do ecossistema KORVIL/S.O.K
 * e preserva a grafia exata dos nomes personalizados configurados pelo usuário.
 */
export function normalizeKorvilNames(
  input: string,
  customRecognizedNames: string[] = []
): string {
  let out = input
    .replace(/\b(?:corvil|corviu|korvil|covil)\b/gi, 'KORVIL')
    .replace(/\b(?:k[\s.-]?a[\s.-]?i|kai)\s+(?:app|aplicativo)\b/gi, 'KAI APP')
    .replace(/\b(?:s[\s.-]?o[\s.-]?k|soque|sók)\b/gi, 'S.O.K')
    .replace(/\b(?:k[\s.-]?b[\s.-]?d|kbd|capa\s+bd|que\s+bd)\b/gi, 'K-B.D')
    .replace(/\b(?:k[\s.-]?o[\s.-]?r|kor|korvil\s+operacional\s+realista)\b/gi, 'K-O.R')
    .replace(/\b(?:k[\s.-]?a[\s.-]?i)\b/gi, 'K-AI')
    .replace(/\b(?:sistema\s+k)\b/gi, 'Sistema K')
    .replace(/\b(?:k[\s.-]?t[\s.-]?p|ktp)\b/gi, 'K-TP')
    .replace(/\b(?:k[\s.-]?afortunado)\b/gi, 'K-Afortunado')
    .replace(/\b(?:k[\s.-]?alma)\b/gi, 'K-Alma')
    .replace(/\b(?:k[\s.-]?riador)\b/gi, 'K-RIADOR')
    .replace(/\b(?:for[gj]e)\b/gi, 'Forge');

  for (const rawCustom of customRecognizedNames) {
    const cleanName = rawCustom.trim();
    if (cleanName.length < 2) continue;
    const escaped = cleanName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    out = out.replace(new RegExp(`\\b${escaped}\\b`, 'gi'), cleanName);
  }
  return out;
}

function detectRequestedPosition(normLower: string): SokToolPosition {
  if (/\b(no\s+topo|barra\s+superior|topbar|cabecalho|cabeçalho|em\s+cima)\b/.test(normLower)) {
    return 'topbar';
  }
  if (/\b(na\s+barra\s+do\s+chat|no\s+chat|do\s+lado\s+do\s+scanner|no\s+compositor|perto\s+de\s+enviar)\b/.test(normLower)) {
    return 'composer';
  }
  if (/\b(no\s+menu|na\s+barra\s+lateral|sidebar|na\s+esquerda|nas\s+pastas)\b/.test(normLower)) {
    return 'sidebar';
  }
  return 'tools_tab';
}

function extractCleanTargetName(raw: string): string {
  const cleaned = raw
    .replace(
      /\b(?:por\s+favor|kai|k-ai|sok|s\.o\.k|no\s+topo|na\s+barra\s+do\s+chat|na\s+aba\s+de\s+ferramentas|na\s+aba\s+ferramentas|no\s+menu|aqui|agora|ja|já|e\s+abre|e\s+salva|salva)\b/gi,
      ' '
    )
    .replace(/^(?:cria|crie|criar|faz|faça|faca|gera|gere|adiciona|adicione|coloca|coloque|poe|põe|posiciona|posicione|evolui|evolua|melhora|melhore|aprimora|aprimore)\s+(?:uma?\s+|o\s+|a\s+)?(?:nova\s+|novo\s+)?(?:ferramenta|bot[aã]o|atalho|fun[çc][aã]o|m[óo]dulo)?\s*(?:de|para|chamado|chamada)?\s*/i, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned) return 'Nova Ferramenta KAI';
  return cleaned.slice(0, 48).replace(/^./, (ch) => ch.toUpperCase());
}

/**
 * Itens 1, 2, 3, 4, 5, 6, 7, 8, 16:
 * Lê a frase inteira + contexto dos verbos para separar relato/passado/terceira pessoa de comando real,
 * mapear múltiplos verbos na mesma frase e distinguir mudança direta no KAI APP vs criação externa (rascunho).
 */
export function analyzeTrinityIntent(rawText: string): SokSentenceIntentAnalysis {
  const normalizedText = normalizeKorvilNames(rawText.trim());
  const normLower = normalizedText
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ')
    .trim();

  // Check if phrase is a narrative report (past tense or 3rd person story) rather than a command
  const hasExplicitCommandStart = /^(?:kai|k-ai|k-o\.r|s\.o\.k)?[,:\s]*(?:crie|cria|faca|faz|adicione|adiciona|coloque|coloca|posicione|posiciona|abra|abre|salve|salva|evolua|evolui|melhore|melhora|aprimore|aprimora|mude|muda|altere|altera|desfaca|desfaz|volte|volta)\b/.test(
    normLower
  );
  const looksLikePastOrThirdPersonReport =
    !hasExplicitCommandStart &&
    (/\b(ontem|semana passada|mes passado|antes|antigamente|quando eu|ele criou|ela criou|eles criaram|eu tinha|eu criei|voce criou|já existia|ja existia|alguem fez|me contou que)\b/.test(
      normLower
    ) ||
      /^(?:eu|ele|ela|nós|nos|eles|elas)\s+(?:criei|criou|fiz|fez|coloquei|colocou|abri|abriu|mudei|mudou|apaguei|apagou)\b/.test(
        normLower
      ));

  const actionSteps: SokVerbActionStep[] = [];
  const targetPosition = detectRequestedPosition(normLower);

  const verbRules: Array<{ regex: RegExp; verb: string; action: SokVerbActionStep['action'] }> = [
    { regex: /\b(cria|crie|criar|gera|gere|gerar|monta|monte)\b/, verb: 'criar', action: 'create' },
    { regex: /\b(evolui|evolua|evoluir|melhora|melhore|melhorar|aprimora|aprimore|atualiza|atualize)\b/, verb: 'evoluir', action: 'evolve' },
    { regex: /\b(posiciona|posicione|coloca|coloque|adiciona|adicione|poe|põe|fixa|fixe)\b/, verb: 'posicionar', action: 'position' },
    { regex: /\b(abre|abra|abrir|mostra|mostre|exibe|exiba)\b/, verb: 'abrir', action: 'open' },
    { regex: /\b(salva|salve|salvar|guarda|guarde|registra|registre)\b/, verb: 'salvar', action: 'save' },
    { regex: /\b(passa|passe|envia|envie|manda|mande)\b/, verb: 'enviar', action: 'send' },
    { regex: /\b(executa|execute|roda|rode|aplica|aplique)\b/, verb: 'executar', action: 'run' },
    { regex: /\b(desfaz|desfaca|reverte|reverter|volta|volte)\b/, verb: 'desfazer', action: 'undo' },
  ];

  for (const rule of verbRules) {
    if (rule.regex.test(normLower)) {
      actionSteps.push({
        verb: rule.verb,
        action: rule.action,
        location: rule.action === 'position' || rule.action === 'create' ? targetPosition : undefined,
      });
    }
  }

  const isImperativeCommand = !looksLikePastOrThirdPersonReport && actionSteps.length > 0;
  const targetName = extractCleanTargetName(normalizedText);

  if (looksLikePastOrThirdPersonReport || !isImperativeCommand) {
    return {
      normalizedText,
      isImperativeCommand: false,
      isNarrativeReport: looksLikePastOrThirdPersonReport,
      actionSteps,
      intentKind: 'general',
      targetName,
      targetPosition,
    };
  }

  if (/\b(desfaz|desfaca|reverter|voltar a alteracao|desfazer no k-o\.r)\b/.test(normLower)) {
    return {
      normalizedText,
      isImperativeCommand: true,
      isNarrativeReport: false,
      actionSteps,
      intentKind: 'trinity_undo',
      targetName,
      targetPosition,
    };
  }

  // External creation -> Draft / Editable block first (Item 2 & Item 16)
  const mentionsExternalArtifact =
    /\b(site|landing page|loja virtual|e-commerce|portal|blog externo|aplicativo novo|app novo|jogo 3d|programa externo|projeto novo)\b/.test(
      normLower
    ) && !/\b(na aba de ferramentas|no kai app|nesse app|neste app|aqui no app)\b/.test(normLower);

  if (mentionsExternalArtifact) {
    return {
      normalizedText,
      isImperativeCommand: true,
      isNarrativeReport: false,
      actionSteps,
      intentKind: 'external_creation_draft',
      targetName,
      targetPosition,
    };
  }

  // Do NOT hijack web navigation, voice-package install, or conversational questions into dummy UI tool cards
  const isWebOrVoiceSelfTask =
    /\b(internet|site|naveg\w*|pesquis\w*|procur\w*|voz\s+masculin\w*|voz\s+feminin\w*|trocar?\s+a?\s*voz|mudar?\s+a?\s*voz)\b/.test(
      normLower
    ) || /\?$/.test(normalizedText.trim());

  if (isWebOrVoiceSelfTask) {
    return {
      normalizedText,
      isImperativeCommand: true,
      isNarrativeReport: false,
      actionSteps,
      intentKind: 'general',
      targetName,
      targetPosition,
    };
  }

  // Evolve existing tool (Item 8)
  if (
    /\b(evolui|evolua|evoluir|melhora|melhore|aprimora|aprimore)\b/.test(normLower) &&
    /\b(ferramenta|botao|atalho|funcao)\b/.test(normLower)
  ) {
    return {
      normalizedText,
      isImperativeCommand: true,
      isNarrativeReport: false,
      actionSteps,
      intentKind: 'direct_tool_evolve',
      targetName,
      targetPosition,
    };
  }

  // Create tool inside KAI Tools tab (Item 6) — only when explicitly adding a KAI UI tool/module
  if (
    /\b(cria|crie|criar|faz|faca|adiciona|adicione|gera|gere)\b/.test(normLower) &&
    /\b(ferramenta|utilitario|modulo)\b/.test(normLower)
  ) {
    return {
      normalizedText,
      isImperativeCommand: true,
      isNarrativeReport: false,
      actionSteps,
      intentKind: 'direct_tool_create',
      targetName,
      targetPosition,
    };
  }

  // Position a button / shortcut directly in KAI APP (Item 1 & Item 7)
  if (
    /\b(botao|atalho)\b/.test(normLower) &&
    /\b(cria|crie|coloca|coloque|posiciona|posicione|adiciona|adicione|poe|põe)\b/.test(normLower)
  ) {
    return {
      normalizedText,
      isImperativeCommand: true,
      isNarrativeReport: false,
      actionSteps,
      intentKind: 'direct_button_place',
      targetName,
      targetPosition,
    };
  }

  return {
    normalizedText,
    isImperativeCommand: true,
    isNarrativeReport: false,
    actionSteps,
    intentKind: 'general',
    targetName,
    targetPosition,
  };
}

export function structureIdeaInKai(
  rawIdea: string,
  intelligence: SokSubIntelligence
): SokKaiPromptItem {
  const normalized = normalizeKorvilNames(rawIdea.trim());
  const structuredPrompt = `[K-AI · ${intelligence.name}] Solicitação filtrada do KORVIL: "${normalized}". Escopo: ${intelligence.focus}. Instrução para o K-B.D: salvar na pasta_kai, estruturar lógica objetiva sem alterar funções estáveis e encaminhar pacote ao K-O.R.`;
  return {
    id: `kai_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    rawIdea: normalized,
    structuredPrompt,
    intelligenceId: intelligence.id,
    intelligenceName: intelligence.name,
    status: 'saved',
    createdAt: Date.now(),
  };
}

export function buildLogicInKbd(promptItem: {
  title: string;
  structuredPrompt: string;
}): {
  kaiRecord: SokKbdRecord;
  kbdRecord: SokKbdRecord;
  logicSummary: string;
  steps: string[];
} {
  const now = Date.now();
  const analysis = analyzeTrinityIntent(promptItem.structuredPrompt);
  const steps = [
    `1. Registrar entrada na pasta_kai do K-B.D (${promptItem.title}).`,
    analysis.actionSteps.length > 0
      ? `2. Mapear ações dos verbos: ${analysis.actionSteps.map((s) => s.verb).join(' → ')}.`
      : '2. Estruturar regras de negócio e dados necessários na pasta_kbd.',
    `3. Destino definido: ${
      analysis.targetPosition === 'topbar'
        ? 'Barra Superior (Topo)'
        : analysis.targetPosition === 'composer'
        ? 'Barra do Chat'
        : analysis.targetPosition === 'sidebar'
        ? 'Menu Lateral'
        : 'Aba de Ferramentas KAI'
    }.`,
    '4. Enviar pacote validado ao K-O.R mantendo código existente intacto.',
  ];

  const logicSummary = `Lógica K-B.D pronta para "${promptItem.title}": ${steps.join(' ')}`;

  const kaiRecord: SokKbdRecord = {
    id: `rec_kai_${now}`,
    folder: 'pasta_kai',
    title: promptItem.title,
    content: promptItem.structuredPrompt,
    createdAt: now,
    updatedAt: now,
  };

  const kbdRecord: SokKbdRecord = {
    id: `rec_kbd_${now}`,
    folder: 'pasta_kbd',
    title: `Lógica: ${promptItem.title}`,
    content: steps.join('\n'),
    logicSummary,
    confirmed: false,
    createdAt: now,
    updatedAt: now,
  };

  return { kaiRecord, kbdRecord, logicSummary, steps };
}

export function buildDraftInKor(params: {
  title: string;
  templateId: SokKorFormatTemplateId;
  logicSteps: string[];
  targetPosition?: SokToolPosition;
  customCode?: string;
}): SokKorDraft {
  const tmpl =
    KOR_FORMAT_TEMPLATES.find((t) => t.id === params.templateId) || KOR_FORMAT_TEMPLATES[0];
  const code = params.customCode?.trim() || tmpl.sampleCode;
  return {
    id: `kor_draft_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    title: params.title.trim() || tmpl.label,
    templateId: params.templateId,
    summary: `Rascunho K-O.R (${tmpl.label}) gerado a partir de ${params.logicSteps.length} passo(s) lógico(s). Revise e clique em Criar/Aplicar Definitivo para executar.`,
    logicSteps: params.logicSteps,
    code,
    targetPosition: params.targetPosition || 'tools_tab',
    applied: false,
    createdAt: Date.now(),
  };
}

export function createTrinityUndoSnapshot(
  state: SokTrinityState,
  label: string
): SokTrinityUndoSnapshot {
  return {
    id: `t_undo_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    label,
    createdAt: Date.now(),
    dynamicTools: state.dynamicTools,
    draftFiles: state.draftFiles,
    hierarchy: state.hierarchy,
    kbdRecords: state.kbdRecords,
  };
}

export function appendNextMemoryBox(
  boxes: SokMemoryBox[],
  title: string,
  sector: string,
  prompt: string,
  code: string
): SokMemoryBox[] {
  const maxNumber = boxes.reduce((acc, b) => Math.max(acc, b.number), 0);
  const newBox: SokMemoryBox = {
    id: `box_${String(maxNumber + 1).padStart(2, '0')}_${Date.now()}`,
    number: maxNumber + 1,
    title: title.slice(0, 72),
    sector,
    prompt: prompt.slice(0, 600),
    code,
    validated: true,
    chronologicalAt: Date.now(),
  };
  return [...boxes, newBox];
}

export function buildToolCodeFromPrompt(name: string, prompt: string): string {
  const safeName = name.replace(/[^a-zA-Z0-9À-ÿ\s]/g, '').trim() || 'Ferramenta KAI';
  return `// Ferramenta S.O.K / KAI APP: ${safeName}
// Gerada pela Trindade (K-AI → K-B.D → K-O.R)
export function executar_${safeName.toLowerCase().replace(/[^a-z0-9]+/g, '_')}(input = '') {
  const promptBase = ${JSON.stringify(prompt.slice(0, 240))};
  return {
    ferramenta: ${JSON.stringify(safeName)},
    status: 'Executado com sucesso no KAI APP',
    entrada: input || 'Execução padrão sem parâmetros extras',
    promptBase,
    executadoEm: new Date().toLocaleString('pt-BR'),
  };
}`;
}

export function applyDynamicToolFromTrinity(
  state: SokTrinityState,
  params: {
    name: string;
    description: string;
    prompt: string;
    code?: string;
    position: SokToolPosition;
    evolveExisting?: boolean;
  }
): {
  nextState: SokTrinityState;
  tool: SokDynamicTool;
  wasEvolved: boolean;
} {
  const undoSnap = createTrinityUndoSnapshot(
    state,
    `${params.evolveExisting ? 'Evoluir' : 'Criar'} ferramenta "${params.name}"`
  );
  const now = Date.now();
  const normalizedName = normalizeKorvilNames(params.name).trim() || 'Nova Ferramenta KAI';
  const existingIdx = state.dynamicTools.findIndex(
    (t) => t.name.toLowerCase() === normalizedName.toLowerCase()
  );

  let tool: SokDynamicTool;
  let nextTools: SokDynamicTool[];
  let wasEvolved = false;

  if (existingIdx >= 0) {
    const existing = state.dynamicTools[existingIdx];
    wasEvolved = true;
    const evolvedCode =
      params.code ||
      `${existing.code}\n\n// Evolução v${existing.version + 1} (${new Date().toLocaleTimeString('pt-BR')})\n// ${params.description}`;
    tool = {
      ...existing,
      description: `${existing.description} | Evolução v${existing.version + 1}: ${params.description}`.slice(0, 260),
      prompt: `${existing.prompt}\n[Evolução v${existing.version + 1}] ${params.prompt}`.slice(0, 800),
      code: evolvedCode,
      position: params.position || existing.position,
      version: existing.version + 1,
      updatedAt: now,
    };
    nextTools = state.dynamicTools.map((t, i) => (i === existingIdx ? tool : t));
  } else {
    tool = {
      id: `tool_${now}_${Math.random().toString(36).slice(2, 6)}`,
      name: normalizedName,
      description: params.description.slice(0, 220),
      prompt: params.prompt.slice(0, 600),
      code: params.code || buildToolCodeFromPrompt(normalizedName, params.prompt),
      position: params.position,
      buttonLabel: normalizedName.slice(0, 22),
      version: 1,
      enabled: true,
      createdAt: now,
      updatedAt: now,
    };
    nextTools = [tool, ...state.dynamicTools];
  }

  const korRecord: SokKbdRecord = {
    id: `rec_kor_${now}`,
    folder: 'pasta_kor',
    title: `${wasEvolved ? 'Evolução' : 'Criação'}: ${tool.name} (v${tool.version})`,
    content: tool.code,
    logicSummary: `Posição: ${tool.position}`,
    confirmed: true,
    createdAt: now,
    updatedAt: now,
  };

  // Auto-update draft file kor_mod.ts cleanly (Item 7)
  const nextDraftFiles = state.draftFiles.map((df) =>
    df.path === 'sok/kor_mod.ts'
      ? {
          ...df,
          updatedAt: now,
          updatedBy: 'kor' as const,
          content: `${df.content}\n\n// [${new Date().toLocaleTimeString('pt-BR')}] ${tool.name} v${tool.version} -> ${tool.position}`,
        }
      : df
  );

  // Auto-append sequential lightweight memory box (Item 22 & Item 23)
  const nextBoxes = appendNextMemoryBox(
    state.memoryBoxes,
    `${wasEvolved ? 'Evolução' : 'Ferramenta'} · ${tool.name}`,
    'K-O.R · Ferramentas KAI',
    tool.prompt,
    tool.code
  );

  // Register/update Final Product + Execution Log inside Brain
  const prodId = `prod_${tool.id}`;
  const existingProdIdx = state.finalProducts.findIndex((p) => p.id === prodId);
  const newProduct: SokFinalProduct = {
    id: prodId,
    name: tool.name,
    categoryLabel: 'Produto Final · Ferramenta',
    version: tool.version,
    summary: tool.description,
    sourceExecution: `Execução ${wasEvolved ? 'de evolução' : 'de criação'} · ${tool.position}`,
    intelligenceIds: [state.selectedIntelligenceId, 'intel_dicionario_linguagens', 'intel_evolucao_unificada'],
    actionKind: 'custom_tool',
    code: tool.code,
    updatedAt: now,
  };
  const nextFinalProducts =
    existingProdIdx >= 0
      ? state.finalProducts.map((p, idx) => (idx === existingProdIdx ? newProduct : p))
      : [newProduct, ...state.finalProducts];

  const execLog: SokBrainExecutionLog = {
    id: `bexec_${now}`,
    title: `${wasEvolved ? 'Evolução' : 'Criação'}: ${tool.name} v${tool.version}`,
    summary: `Aplicado em ${tool.position} e salvo em Produto Final.`,
    resultProductId: prodId,
    createdAt: now,
  };

  const nextState: SokTrinityState = {
    ...state,
    dynamicTools: nextTools,
    kbdRecords: [korRecord, ...state.kbdRecords],
    draftFiles: nextDraftFiles,
    memoryBoxes: nextBoxes,
    finalProducts: nextFinalProducts,
    selectedFinalProductId: prodId,
    brainExecutionLogs: [execLog, ...state.brainExecutionLogs].slice(0, 40),
    undoSnapshots: [undoSnap, ...state.undoSnapshots].slice(0, 12),
  };

  return { nextState, tool, wasEvolved };
}

/**
 * Inteligência de Evolução Unificada:
 * Evolui a mesma versão do S.O.K/KAI APP ligando Memória, Aprendizado e Execuções,
 * unindo Voz + Dicionário de Linguagens + Evolução + todas as novas inteligências criadas.
 */
export function runUnifiedEvolutionCycle(
  state: SokTrinityState,
  customFocus?: string
): SokTrinityState {
  const now = Date.now();
  const nextVersion = (state.evolutionVersion || 1) + 1;
  const allIntelIds = state.subIntelligences.map((s) => s.id);
  const allIntelNames = state.subIntelligences.map((s) => s.name.split('(')[0].trim());
  const focusNote =
    customFocus?.trim() ||
    `União de ${allIntelIds.length} inteligência(s) (${allIntelNames.slice(0, 4).join(' + ')}) com Memória + Aprendizado + Execuções.`;

  const learningEntry: SokBrainEntry = {
    id: `blearn_${now}`,
    kind: 'learning',
    title: `Ciclo Evolutivo v${nextVersion}.0`,
    detail: `${focusNote} Memória (${state.brainMemoryEntries.length} itens), Caixinhas (${state.memoryBoxes.length}) e ${PROGRAMMING_LANGUAGES_DICTIONARY.length} linguagens offline conectadas.`,
    linkedIntelligences: allIntelIds,
    createdAt: now,
  };

  const memoryEntry: SokBrainEntry = {
    id: `bmem_${now}`,
    kind: 'memory',
    title: `Estado Unificado v${nextVersion}.0`,
    detail: `Voz Standby + Dicionário Offline + ${state.finalProducts.length} Produto(s) Final(is) sincronizados na mesma versão.`,
    linkedIntelligences: allIntelIds,
    createdAt: now,
  };

  const execLog: SokBrainExecutionLog = {
    id: `bexec_${now}`,
    title: `Evolução Unificada v${nextVersion}.0 executada`,
    summary: focusNote,
    resultProductId: 'prod_evolucao_kai',
    createdAt: now,
  };

  const updatedFinalProducts = state.finalProducts.map((p) =>
    p.id === 'prod_evolucao_kai'
      ? {
          ...p,
          version: nextVersion,
          intelligenceIds: allIntelIds,
          summary: `Versão v${nextVersion}.0 unindo ${allIntelIds.length} inteligências (Voz + Dicionário Offline + Evolução) com Memória, Aprendizado e Execuções.`,
          sourceExecution: `Execução de Evolução v${nextVersion}.0`,
          updatedAt: now,
        }
      : p
  );

  const nextBoxes = appendNextMemoryBox(
    state.memoryBoxes,
    `Evolução Unificada v${nextVersion}.0`,
    'Inteligência de Evolução',
    focusNote,
    `// Ciclo v${nextVersion}.0\nexport const INTELIGENCIAS_UNIDAS = ${JSON.stringify(allIntelNames)};`
  );

  const nextCycleState = appendSequentialCyclePrompt(state, {
    title: `Ciclo Evolutivo v${nextVersion}.0`,
    prompt: `[Auto-Evolução v${nextVersion}.0] ${focusNote} Ler Fonte S.O.K → K-AI → K-B.D → K-O.R → Memória K-AI e reiniciar ciclo.`,
    stage: 'auto_evolucao',
    roleFlow: 'Cérebro Jarvis → S.O.K → K-AI → K-B.D → K-O.R',
  });

  return {
    ...nextCycleState,
    evolutionVersion: nextVersion,
    brainLearningEntries: [learningEntry, ...nextCycleState.brainLearningEntries].slice(0, 30),
    brainMemoryEntries: [memoryEntry, ...nextCycleState.brainMemoryEntries].slice(0, 30),
    brainExecutionLogs: [execLog, ...nextCycleState.brainExecutionLogs].slice(0, 40),
    finalProducts: updatedFinalProducts,
    memoryBoxes: nextBoxes,
  };
}

/**
 * Registra sequencialmente qualquer novo prompt gerado automaticamente em:
 * S.O.K > K-AI > Cérebro > Memória > Prompts (após os 9 prompts fixos: 10, 11, 12...)
 */
export function appendSequentialCyclePrompt(
  state: SokTrinityState,
  params: {
    title: string;
    prompt: string;
    stage?: SokCyclePromptItem['stage'];
    roleFlow?: string;
    subItems?: string[];
  }
): SokTrinityState {
  const now = Date.now();
  const current = Array.isArray(state.cyclePrompts) && state.cyclePrompts.length > 0
    ? state.cyclePrompts
    : [...DEFAULT_CYCLE_PROMPTS_1_TO_9];
  const cleanTitle = normalizeKorvilNames(params.title).trim();
  const duplicate = current.find(
    (c) =>
      c.autoGenerated &&
      c.title.replace(/^\d+\.\s*/, '').toLowerCase() === cleanTitle.toLowerCase()
  );
  if (duplicate) {
    return {
      ...state,
      cyclePrompts: current.map((c) =>
        c.id === duplicate.id
          ? { ...c, executionsCount: c.executionsCount + 1, lastExecutedAt: now, prompt: params.prompt }
          : c
      ),
    };
  }
  const maxOrder = current.reduce((acc, item) => Math.max(acc, item.order), 9);
  const nextOrder = maxOrder + 1;
  const newItem: SokCyclePromptItem = {
    id: `cycle_auto_${nextOrder}_${now}`,
    order: nextOrder,
    title: `${nextOrder}. ${cleanTitle}`,
    stage: params.stage || 'auto_evolucao',
    roleFlow: params.roleFlow || 'K-AI → K-B.D → K-O.R → K-AI',
    prompt: params.prompt,
    subItems: params.subItems,
    autoGenerated: true,
    executionsCount: 1,
    lastExecutedAt: now,
  };

  // Keep Prompts 1..9 locked first and up to 50 auto-generated sequential prompts after
  const fixedCore = current.filter((c) => c.order <= 9).sort((a, b) => a.order - b.order);
  const autos = [...current.filter((c) => c.order > 9), newItem]
    .slice(-50)
    .map((item, idx) => ({
      ...item,
      order: 10 + idx,
      title: `${10 + idx}. ${item.title.replace(/^\d+\.\s*/, '')}`,
    }));

  return {
    ...state,
    cyclePrompts: [...fixedCore, ...autos],
  };
}

/**
 * Prompts 1, 2 e 7 (Forge — Máquina Geradora de Coisas):
 * - Destaca "**criar**" e variações em negrito/badge
 * - Analisa verbos de comando vs termos de estado/tema (ex: "crie alguma coisa dormindo")
 * - Identifica pessoa gramatical, destinatário e múltiplas cláusulas de informação
 * - Detecta variações de nomes oficiais ou possíveis novos nomes para confirmação na Memória
 */
export function analyzeForgeSemanticCommand(
  rawText: string,
  state?: SokTrinityState,
  customRecognizedNames: string[] = []
): SokForgeSemanticAnalysis {
  const normalizedText = normalizeKorvilNames(rawText.trim(), customRecognizedNames);
  const createTokenRegex = /\b(cria(?:r|ndo|cao|ção)?|crie|criem|criar)\b/gi;
  const highlightedSegments: Array<{ text: string; isCreateKeyword: boolean }> = [];

  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let hasCreateCommand = false;
  while ((match = createTokenRegex.exec(normalizedText)) !== null) {
    if (match.index > lastIndex) {
      highlightedSegments.push({
        text: normalizedText.slice(lastIndex, match.index),
        isCreateKeyword: false,
      });
    }
    highlightedSegments.push({
      text: match[0],
      isCreateKeyword: true,
    });
    hasCreateCommand = true;
    lastIndex = match.index + match[0].length;
  }
  if (lastIndex < normalizedText.length) {
    highlightedSegments.push({
      text: normalizedText.slice(lastIndex),
      isCreateKeyword: false,
    });
  }
  if (highlightedSegments.length === 0) {
    highlightedSegments.push({ text: normalizedText, isCreateKeyword: false });
  }

  const lower = normalizedText
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

  // Grammatical person detection (Prompt 7b)
  let grammaticalPerson: SokForgeSemanticAnalysis['grammaticalPerson'] = 'mista/neutra';
  const has1st = /\b(eu|meu|minha|para mim|comigo|nos|nosso)\b/.test(lower);
  const has2ndImperative = /\b(crie|cria|faca|faz|gere|gera|analise|verifique|execute|monte|abra|salve)\b/.test(lower);
  const has3rd = /\b(ele|ela|eles|elas|sistema|usuario|cliente)\b/.test(lower);
  if (has2ndImperative && !has1st) grammaticalPerson = '2ª pessoa (imperativo)';
  else if (has1st && !has2ndImperative) grammaticalPerson = '1ª pessoa';
  else if (has3rd && !has2ndImperative) grammaticalPerson = '3ª pessoa';

  // Action verbs vs Gerund / State modifiers (Prompt 7a + 7d)
  const actionVerbMatches = lower.match(
    /\b(criar|cria|crie|fazer|faca|faz|gerar|gere|gera|executar|execute|analisar|analise|verificar|verifique|construir|validar|salvar|salve|abrir|abra|evoluir|evolua)\b/g
  );
  const actionVerbs = Array.from(new Set(actionVerbMatches || []));

  // Gerunds and state/theme descriptors (e.g. "dormindo", "voando", "correndo", "automático")
  const stateMatches = lower.match(
    /\b([a-z]+ndo|automatico|automatica|silencioso|escuro|claro|vivo|ativo|offline)\b/g
  );
  const stateOrThemeTerms = Array.from(
    new Set((stateMatches || []).filter((w) => w !== 'criando' && w !== 'quando'))
  );

  // Recipient disambiguation
  let recipientTarget: SokForgeSemanticAnalysis['recipientTarget'] = 'sistema/app';
  if (/\b(para mim|pro criador|para o criador|korvil|meu|minha)\b/.test(lower)) {
    recipientTarget = 'criador (KORVIL)';
  } else if (/\b(para ele|para ela|para o usuario|para cliente|site externo|externo)\b/.test(lower)) {
    recipientTarget = 'entidade externa';
  }

  let disambiguationNote = 'Comando analisado com contexto completo de verbos e memória.';
  if (hasCreateCommand && stateOrThemeTerms.length > 0) {
    disambiguationNote = `Ação principal: **criar** (${actionVerbs.join(', ')}) direcionada ao ${recipientTarget}; termo(s) "${stateOrThemeTerms.join(', ')}" identificado(s) como estado/tema do item a ser criado (não confundido com estado de quem executa).`;
  } else if (hasCreateCommand) {
    disambiguationNote = `Comando Forge ativo em **criar** (${actionVerbs.join(', ')}) direcionado a ${recipientTarget}.`;
  }

  // Prompt 2: Split multiple info clauses cleanly
  const multiInfoClauses = normalizedText
    .split(/(?:\s*[;.]\s+|\s+\be\b\s+(?=[a-zà-ÿ]{3,})|\s+depois\s+|\s+tamb[eé]m\s+)/i)
    .map((s) => s.trim())
    .filter((s) => s.length > 2);

  // Prompt 1: Check entity/proper names vs known KORVIL ecosystem, custom recognizedNames & K-AI Info DB
  const officialNames = [
    'KORVIL',
    'Kai',
    'KAI',
    'K-AI',
    'K-B.D',
    'K-O.R',
    'S.O.K',
    'KAI APP',
    'Forge',
    'Jarvis',
    'PayPal',
    ...customRecognizedNames.map((n) => n.trim()).filter(Boolean),
  ];
  const savedInfoTerms = (state?.kaiInfoDatabase || []).map((r) => r.label.toLowerCase());
  const savedToolNames = (state?.dynamicTools || []).map((t) => t.name.toLowerCase());
  const candidateProperTerms = Array.from(
    new Set(rawText.match(/\b[A-ZÀ-Ý][a-zA-ZÀ-ÿ0-9.-]{2,}\b/g) || [])
  );

  const nameConfirmations: SokForgeSemanticAnalysis['nameConfirmations'] = [];
  for (const term of candidateProperTerms.slice(0, 4)) {
    const tLow = term.toLowerCase();
    const isOfficial = officialNames.some((o) => o.toLowerCase() === tLow);
    const inMemory =
      savedInfoTerms.some((s) => s.includes(tLow)) ||
      savedToolNames.some((s) => s.includes(tLow));

    let suggestion = normalizeKorvilNames(term, customRecognizedNames);
    const known = isOfficial || inMemory;
    if (!known) {
      if (/^corv|^kov/i.test(tLow)) suggestion = 'KORVIL';
      else if (/^cai|^kail|^khai/i.test(tLow)) suggestion = 'Kai';
      else if (/^kbd/i.test(tLow)) suggestion = 'K-B.D';
      else if (/^kor/i.test(tLow)) suggestion = 'K-O.R';
      else if (/^sok/i.test(tLow)) suggestion = 'S.O.K';
      else suggestion = `Aceitar "${term}" como novo nome na memória do K-AI`;
      nameConfirmations.push({ rawTerm: term, suggestion, isKnownOfficial: false });
    }
  }

  return {
    normalizedText,
    hasCreateCommand,
    highlightedSegments,
    grammaticalPerson,
    actionVerbs,
    stateOrThemeTerms,
    recipientTarget,
    disambiguationNote,
    nameConfirmations,
    multiInfoClauses,
  };
}

/**
 * Executa o Ciclo Completo (Prompt 1 até o último da sequência → lê Fonte S.O.K → Jarvis Evolução → volta ao 1):
 * S.O.K > K-AI > Cérebro > Memória > Prompts
 */
export function executeFullCyclePrompts(
  state: SokTrinityState,
  commandInput?: string
): {
  nextState: SokTrinityState;
  report: string;
  newAutoPrompt: SokCyclePromptItem;
} {
  const now = Date.now();
  const sampleCmd =
    commandInput?.trim() ||
    'Crie uma função inteligente analisando a fonte do S.O.K e atualizando o ciclo completo';

  // Step 1 & 2 & 7: Semantic recognition, multi-info & Forge parsing
  const analysis = analyzeForgeSemanticCommand(sampleCmd, state);

  // Step 3: K-AI structures idea
  const selectedIntel =
    state.subIntelligences.find((s) => s.id === state.selectedIntelligenceId) ||
    state.subIntelligences[0];
  const kaiPrompt = structureIdeaInKai(analysis.normalizedText, selectedIntel);

  // Step 4: K-B.D builds step-by-step logic
  const kbdBuilt = buildLogicInKbd({
    title: `Ciclo #${(state.cycleRunCount || 1) + 1}: ${analysis.normalizedText.slice(0, 42)}`,
    structuredPrompt: kaiPrompt.structuredPrompt,
  });

  // Step 8: Read S.O.K Draft Source files to extract patterns
  const sourceStats = state.draftFiles.map((df) => `${df.path} (${df.content.length}b)`).join(', ');
  const sourceInsight = `Fonte S.O.K analisada (${state.draftFiles.length} arquivos: ${sourceStats})`;

  // Step 5 & 6 & 9: Increment executions on all cycle prompts 1..N, add auto-evolution sequential prompt & Jarvis diagnostics
  const currentCycle =
    Array.isArray(state.cyclePrompts) && state.cyclePrompts.length > 0
      ? state.cyclePrompts
      : [...DEFAULT_CYCLE_PROMPTS_1_TO_9];
  const updatedExistingCycle = currentCycle.map((p) => ({
    ...p,
    executionsCount: (p.executionsCount || 0) + 1,
    lastExecutedAt: now,
  }));

  const nextCycleRun = (state.cycleRunCount || 1) + 1;
  const nextAutoTitle = `Evolução Automática do Ciclo #${nextCycleRun} (${analysis.hasCreateCommand ? 'Forge **criar**' : 'Otimização S.O.K'})`;

  const withAutoPrompt = appendSequentialCyclePrompt(
    {
      ...state,
      cyclePrompts: updatedExistingCycle,
    },
    {
      title: nextAutoTitle,
      prompt: `[Auto-Gerado no Ciclo #${nextCycleRun}] Origem: ${sourceInsight}. Cláusulas organizadas (${analysis.multiInfoClauses.length}): ${analysis.multiInfoClauses.join(' | ')}. Fluxo fechado S.O.K → K-AI → K-B.D → K-O.R → K-AI.`,
      stage: 'auto_evolucao',
      roleFlow: 'Jarvis Cérebro → S.O.K → K-AI → K-B.D → K-O.R → Início (1)',
    }
  );

  const createdAutoPrompt =
    withAutoPrompt.cyclePrompts[withAutoPrompt.cyclePrompts.length - 1];

  const jarvisDiagnostic: SokJarvisGuidanceItem = {
    id: `jrv_cycle_${now}`,
    front: 'autonomia',
    title: `Jarvis · Diagnóstico do Ciclo #${nextCycleRun}`,
    message: `${sourceInsight}. Prompts executados em sequência (1 → ${createdAutoPrompt.order}) e reiniciados para o Prompt 1. ${analysis.disambiguationNote}`,
    gapDetected:
      analysis.nameConfirmations.length > 0
        ? `Nomes aguardando confirmação na Memória: ${analysis.nameConfirmations.map((n) => n.rawTerm).join(', ')}`
        : 'Nenhuma inconsistência crítica encontrada; fluxo K-AI ↔ K-B.D ↔ K-O.R sincronizado.',
    suggestedActionPrompt: 'Executar novo ciclo evolutivo a partir da Fonte S.O.K',
    createdAt: now,
  };

  const cycleExecLog: SokBrainExecutionLog = {
    id: `bexec_cycle_${now}`,
    title: `Ciclo 1 → ${createdAutoPrompt.order} executado (Volta ao 1)`,
    summary: `${analysis.disambiguationNote} | ${sourceInsight}`,
    createdAt: now,
  };

  const evolved = runUnifiedEvolutionCycle(
    {
      ...withAutoPrompt,
      kaiPrompts: [{ ...kaiPrompt, status: 'done_kor' as const }, ...withAutoPrompt.kaiPrompts].slice(0, 60),
      kbdRecords: [kbdBuilt.kbdRecord, kbdBuilt.kaiRecord, ...withAutoPrompt.kbdRecords].slice(0, 80),
      jarvisGuidance: [jarvisDiagnostic, ...(withAutoPrompt.jarvisGuidance || [])].slice(0, 20),
      brainExecutionLogs: [cycleExecLog, ...withAutoPrompt.brainExecutionLogs].slice(0, 40),
      cycleRunCount: nextCycleRun,
      lastCycleRunAt: now,
      lastCycleSummary: `Ciclo #${nextCycleRun} concluído (${updatedExistingCycle.length} + 1 novo prompt #${createdAutoPrompt.order}) e reiniciado ao Prompt 1.`,
    },
    `Ciclo completo #${nextCycleRun} (Prompts 1–${createdAutoPrompt.order})`
  );

  return {
    nextState: evolved,
    report: `Ciclo #${nextCycleRun} concluído: Prompts 1 → ${createdAutoPrompt.order} executados em S.O.K > K-AI > Cérebro > Memória > Prompts, Fonte S.O.K lida e ciclo reiniciado para o Prompt 1.`,
    newAutoPrompt: createdAutoPrompt,
  };
}

/**
 * Ciclo completo de retorno (Core → K-AI → K-B.D → Core):
 * Sempre que algo é criado no chat ou no Core (ex: editor de vídeos, ferramenta, app),
 * gera e salva o Prompt estruturado na lista "Prompts" do K-AI, registra no Banco de Informações,
 * grava o aprendizado no K-B.D, registra na sequência de Prompts em Ciclo e grava a execução no Core.
 */
export function syncCreationBackToTrinity(
  state: SokTrinityState,
  params: {
    title: string;
    prompt: string;
    creationType: string;
    code?: string;
  }
): SokTrinityState {
  const now = Date.now();
  const cleanTitle = normalizeKorvilNames(params.title).trim() || 'Nova Criação S.O.K';
  const cleanPromptText = normalizeKorvilNames(params.prompt).trim() || cleanTitle;

  const creatorIntel =
    state.subIntelligences.find((s) => s.id === 'intel_dicionario_linguagens') ||
    state.subIntelligences[0];

  const structuredText = `[Prompt Gerado · ${params.creationType.toUpperCase()}] Ideia no K-AI: "${cleanPromptText}" → Enviar lógica ao K-B.D (Memória + Aprendizado + Dicionário) → Executar no Core (K-O.R) criando "${cleanTitle}" com atualização direta no KAI APP.`;

  const promptItem: SokKaiPromptItem = {
    id: `kai_auto_${now}_${Math.random().toString(36).slice(2, 5)}`,
    rawIdea: `${cleanTitle} — ${cleanPromptText.slice(0, 120)}`,
    structuredPrompt: structuredText,
    intelligenceId: creatorIntel?.id || 'intel_dicionario_linguagens',
    intelligenceName: creatorIntel?.name || 'Prompt 2 · Criador de Prompts',
    status: 'done_kor',
    createdAt: now,
  };

  const alreadyHasPrompt = state.kaiPrompts.some(
    (p) => p.rawIdea.toLowerCase() === promptItem.rawIdea.toLowerCase()
  );

  const infoRec: SokKaiInfoRecord = {
    id: `info_${now}`,
    category: 'criacao',
    label: `Criação (${params.creationType})`,
    value: `${cleanTitle} · Prompt salvo automaticamente para reconstrução`,
    createdAt: now,
  };

  const kbdLearning: SokBrainEntry = {
    id: `blearn_${now}`,
    kind: 'learning',
    title: `Aprendizado: ${cleanTitle}`,
    detail: `Pedido "${cleanPromptText.slice(0, 100)}" processado por K-AI → K-B.D → Core e retornado para Memória/Prompts.`,
    linkedIntelligences: state.subIntelligences.map((s) => s.id),
    createdAt: now,
  };

  const kbdMem: SokBrainEntry = {
    id: `bmem_${now}`,
    kind: 'memory',
    title: `Memória de Criação: ${cleanTitle}`,
    detail: `Salvo automaticamente no KAI APP (${params.creationType}) com prompt reproduzível na lista Prompts.`,
    linkedIntelligences: ['intel_dicionario_linguagens', 'intel_evolucao_unificada'],
    createdAt: now,
  };

  const coreExec: SokBrainExecutionLog = {
    id: `bexec_${now}`,
    title: `Core executou: ${cleanTitle}`,
    summary: `Criado via fluxo Trindade + Dicionário Offline e devolvido à Memória do K-AI.`,
    createdAt: now,
  };

  const withCyclePrompt = appendSequentialCyclePrompt(state, {
    title: `Criação (${params.creationType}): ${cleanTitle}`,
    prompt: structuredText,
    stage: 'auto_evolucao',
    roleFlow: 'K-AI → K-B.D → K-O.R → K-AI (Memória)',
  });

  return {
    ...withCyclePrompt,
    kaiPrompts: alreadyHasPrompt
      ? withCyclePrompt.kaiPrompts
      : [promptItem, ...withCyclePrompt.kaiPrompts].slice(0, 80),
    kaiInfoDatabase: [infoRec, ...withCyclePrompt.kaiInfoDatabase].slice(0, 60),
    brainMemoryEntries: [kbdMem, ...withCyclePrompt.brainMemoryEntries].slice(0, 40),
    brainLearningEntries: [kbdLearning, ...withCyclePrompt.brainLearningEntries].slice(0, 40),
    brainExecutionLogs: [coreExec, ...withCyclePrompt.brainExecutionLogs].slice(0, 40),
  };
}

/**
 * Executa os 3 Prompts do Prompt Mestre em sequência (1. Voz → 2. Criador de Prompts → 3. Executor Real)
 * passando pelo K-AI → K-B.D (Memória + Aprendizado + Dicionário) → Core (K-O.R) e voltando ao K-AI.
 */
export function executeMasterPromptChain(state: SokTrinityState): SokTrinityState {
  const now = Date.now();
  const triples = state.masterPromptsTriple || DEFAULT_MASTER_PROMPTS_TRIPLE;

  const newPrompts: SokKaiPromptItem[] = triples.map((mp, idx) => ({
    id: `kai_mp_${mp.order}_${now + idx}`,
    rawIdea: `[Prompt Mestre #${mp.order}] ${mp.title}`,
    structuredPrompt: mp.prompt,
    intelligenceId: state.subIntelligences[idx]?.id || 'intel_voz_kai',
    intelligenceName: mp.role,
    status: 'done_kor',
    createdAt: now + idx,
  }));

  const kbdLogicRec: SokKbdRecord = {
    id: `kbd_mp_${now}`,
    folder: 'pasta_kbd',
    title: 'Lógica Unificada dos 3 Prompts Mestres',
    content: `1) Voz exclusiva "Kai" (3 bipes) + digitar no chat; 2) Criador de Prompts auto-salvando criações; 3) Executor Core lendo Dicionário (${PROGRAMMING_LANGUAGES_DICTIONARY.length} linguagens).`,
    logicSummary: 'Prompt 1 (Voz Kai) → Prompt 2 (Prompts) → Prompt 3 (Executor Core Offline) → Ciclo K-AI.',
    confirmed: true,
    createdAt: now,
    updatedAt: now,
  };

  const evolved = runUnifiedEvolutionCycle(
    {
      ...state,
      kaiPrompts: [...newPrompts, ...state.kaiPrompts].slice(0, 80),
      kbdRecords: [kbdLogicRec, ...state.kbdRecords].slice(0, 80),
    },
    'Execução sequencial do Prompt Mestre (1: Voz Kai · 2: Criador de Prompts · 3: Executor Core)'
  );

  return evolved;
}

function slugifyCreationFolder(title: string): string {
  const cleaned = title
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
  return cleaned || `modulo-${Date.now().toString(36)}`;
}

/**
 * Executa obrigatoriamente o ciclo completo (S.O.K / K-AI -> K-B.D -> K-O.R -> K-AI)
 * e gera de uma só vez:
 * 1) Código completo estruturado na respectiva pasta da fonte S.O.K (`sok/criacoes/<slug>/...`)
 *    com configuração, lógica, tela e índice.
 * 2) Prompt sequencial atualizado descrevendo tudo que foi criado + o próximo passo da sequência,
 *    salvo em S.O.K > K-AI > Cérebro > Memória > Prompts (`cyclePrompts` + `kaiPrompts`).
 * 3) Propagação automática pelo K-O.R para todas as camadas, pastas e módulos do sistema
 *    (`kbdRecords`, `hierarchy`, `memoryBoxes`, `finalProducts`, `brainMemoryEntries`,
 *     `brainLearningEntries`, `brainExecutionLogs`, `jarvisGuidance`, `draftFiles`).
 */
export function generateCompleteCreationPackageAndPropagate(
  state: SokTrinityState,
  params: {
    title: string;
    prompt: string;
    creationType: string;
    code?: string;
    blueprintSummary?: string;
    targetPosition?: SokToolPosition;
  }
): {
  nextState: SokTrinityState;
  folderPath: string;
  generatedFiles: Array<{ path: string; language: string; content: string }>;
  sequentialPrompt: SokCyclePromptItem;
  propagationSummary: string;
} {
  const now = Date.now();
  const cleanTitle = normalizeKorvilNames(params.title).trim() || 'Nova Criação S.O.K';
  const cleanPrompt = normalizeKorvilNames(params.prompt).trim() || cleanTitle;
  const slug = slugifyCreationFolder(cleanTitle);
  const folderPath = `sok/criacoes/${slug}`;

  // 1) Parse semantic details & structure in K-AI -> K-B.D
  const analysis = analyzeForgeSemanticCommand(cleanPrompt, state);
  const selectedIntel =
    state.subIntelligences.find((s) => s.id === state.selectedIntelligenceId) ||
    state.subIntelligences[0];
  const kaiPromptItem = structureIdeaInKai(cleanPrompt, selectedIntel);
  const kbdBuilt = buildLogicInKbd({
    title: cleanTitle,
    structuredPrompt: kaiPromptItem.structuredPrompt,
  });

  const nextEvolutionVersion = (state.evolutionVersion || 1) + 1;
  const escapedCodeSnippet = (params.code || buildToolCodeFromPrompt(cleanTitle, cleanPrompt))
    .slice(0, 12000);

  // Build 4 full structured source files inside `sok/criacoes/<slug>/`
  const configFileContent = `// Fonte S.O.K · Configuração gerada pelo ciclo completo (K-AI -> K-B.D -> K-O.R -> K-AI)
export const ${slug.replace(/-/g, '_').toUpperCase()}_CONFIG = {
  id: ${JSON.stringify(slug)},
  nome: ${JSON.stringify(cleanTitle)},
  tipo: ${JSON.stringify(params.creationType)},
  pastaFonte: ${JSON.stringify(folderPath)},
  posicaoDestino: ${JSON.stringify(params.targetPosition || 'tools_tab')},
  versaoEvolucao: ${nextEvolutionVersion},
  criadoEm: ${JSON.stringify(new Date(now).toISOString())},
  resumoPrompt: ${JSON.stringify(cleanPrompt.slice(0, 400))},
  camadasPropagadas: ['K-AI Memória & Prompts', 'K-B.D Pastas & Hierarquia', 'K-O.R Execução & Telas', 'KAI APP Módulos'],
} as const;
`;

  const logicFileContent = `// Fonte S.O.K · Lógica de Negócio e K-B.D (${cleanTitle})
import { ${slug.replace(/-/g, '_').toUpperCase()}_CONFIG } from './config';

export interface Execucao${slug.replace(/[^a-zA-Z0-9]/g, '')}Resultado {
  ok: boolean;
  titulo: string;
  etapas: string[];
  dadosSaida: Record<string, unknown>;
}

export function executarLogica(entrada = ''): Execucao${slug.replace(/[^a-zA-Z0-9]/g, '')}Resultado {
  const etapas = ${JSON.stringify(kbdBuilt.steps, null, 2)};
  return {
    ok: true,
    titulo: ${slug.replace(/-/g, '_').toUpperCase()}_CONFIG.nome,
    etapas,
    dadosSaida: {
      entrada: entrada || 'Execução direta via K-O.R',
      verbosMapeados: ${JSON.stringify(analysis.actionVerbs)},
      destinatario: ${JSON.stringify(analysis.recipientTarget)},
      versao: ${nextEvolutionVersion},
    },
  };
}
`;

  const telaFileContent = `// Fonte S.O.K · Tela & Interface Propagada no KAI APP (${cleanTitle})
import React, { useState } from 'react';
import { ${slug.replace(/-/g, '_').toUpperCase()}_CONFIG } from './config';
import { executarLogica } from './logica';

export const TelaModulo: React.FC = () => {
  const [entrada, setEntrada] = useState('');
  const [saida, setSaida] = useState(() => executarLogica('Inicialização automática S.O.K'));

  return (
    <section className="p-4 rounded-xl border border-slate-800 bg-slate-950 text-slate-100 space-y-3">
      <header>
        <h2 className="text-base font-bold">{${slug.replace(/-/g, '_').toUpperCase()}_CONFIG.nome}</h2>
        <p className="text-xs text-slate-400">
          Camada propagada pelo K-O.R · Versão v{${slug.replace(/-/g, '_').toUpperCase()}_CONFIG.versaoEvolucao}.0
        </p>
      </header>
      <div className="flex gap-2">
        <input
          value={entrada}
          onChange={(e) => setEntrada(e.target.value)}
          placeholder="Comando ou parâmetro..."
          className="flex-1 px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-xs"
        />
        <button
          type="button"
          onClick={() => setSaida(executarLogica(entrada))}
          className="px-3 py-2 rounded-lg bg-blue-600 text-white text-xs font-semibold"
        >
          Executar
        </button>
      </div>
      <pre className="p-3 rounded-lg bg-slate-900 text-[11px] overflow-auto">
        {JSON.stringify(saida, null, 2)}
      </pre>
    </section>
  );
};
`;

  const indexFileContent = `// Fonte S.O.K · Ponto de Entrada & Sincronização do Módulo (${folderPath})
export * from './config';
export * from './logica';
export * from './tela';

/* Código/Artefato Original Gerado:
${escapedCodeSnippet.replace(/\*\//g, '* /')}
*/
`;

  const generatedFiles: Array<{ path: string; language: string; content: string }> = [
    { path: `${folderPath}/config.ts`, language: 'typescript', content: configFileContent },
    { path: `${folderPath}/logica.ts`, language: 'typescript', content: logicFileContent },
    { path: `${folderPath}/tela.tsx`, language: 'tsx', content: telaFileContent },
    { path: `${folderPath}/index.ts`, language: 'typescript', content: indexFileContent },
  ];

  // Upsert generated files in state.draftFiles + update kor_mod.ts and kai_core.ts
  let nextDraftFiles = [...state.draftFiles];
  for (const gf of generatedFiles) {
    const idx = nextDraftFiles.findIndex((d) => d.path === gf.path);
    const node: SokDraftFileNode = {
      path: gf.path,
      language: gf.language,
      content: gf.content,
      updatedAt: now,
      updatedBy: 'kor',
    };
    if (idx >= 0) {
      nextDraftFiles[idx] = node;
    } else {
      nextDraftFiles = [node, ...nextDraftFiles];
    }
  }
  nextDraftFiles = nextDraftFiles.map((df) => {
    if (df.path === 'sok/kor_mod.ts') {
      return {
        ...df,
        updatedAt: now,
        updatedBy: 'kor' as const,
        content: `${df.content}\n// [${new Date(now).toLocaleTimeString('pt-BR')}] K-O.R propagou ${cleanTitle} -> ${folderPath}/(config,logica,tela,index)`,
      };
    }
    if (df.path === 'sok/kai_core.ts') {
      return {
        ...df,
        updatedAt: now,
        updatedBy: 'kor' as const,
        content: `${df.content}\n// [${new Date(now).toLocaleTimeString('pt-BR')}] Memória K-AI vinculou "${cleanTitle}" (${params.creationType}) em ${folderPath}`,
      };
    }
    return df;
  });

  // 2) Updated Sequential Prompt describing what was created & what comes next -> S.O.K > K-AI > Cérebro > Memória > Prompts
  const nextSequentialOrder =
    (state.cyclePrompts || DEFAULT_CYCLE_PROMPTS_1_TO_9).reduce(
      (max, c) => Math.max(max, c.order),
      9
    ) + 1;
  const nextStepDescription = `Próximo na sequência (#${nextSequentialOrder + 1}): expandir integrações, testes em tempo real, sincronização com comandos de voz TV/standby e reaproveitamento da lógica de "${cleanTitle}" (${folderPath}) nas futuras criações do S.O.K.`;
  const fullSequentialPromptText =
    `[Criado no Ciclo #${(state.cycleRunCount || 1) + 1} · K-AI → K-B.D → K-O.R → K-AI] ` +
    `O que foi criado: "${cleanTitle}" (${params.creationType}) gerado na pasta ${folderPath} com 4 módulos internos (config.ts, logica.ts, tela.tsx, index.ts). ` +
    `Pedido original: "${cleanPrompt.slice(0, 180)}". ` +
    (params.blueprintSummary ? `Referência pesquisada/importada: ${params.blueprintSummary.slice(0, 180)}. ` : '') +
    `Propagação K-O.R: atualizado em K-B.D (pasta_kai, pasta_kbd, pasta_kor + hierarquia Coreview), Caixinhas, Produtos Finais, Cérebro (Memória/Aprendizado/Execuções) e KAI APP. ` +
    nextStepDescription;

  const updatedCycleBase = (
    Array.isArray(state.cyclePrompts) && state.cyclePrompts.length > 0
      ? state.cyclePrompts
      : [...DEFAULT_CYCLE_PROMPTS_1_TO_9]
  ).map((p) => ({
    ...p,
    executionsCount: (p.executionsCount || 0) + 1,
    lastExecutedAt: now,
  }));

  const stateWithCyclePrompt = appendSequentialCyclePrompt(
    { ...state, cyclePrompts: updatedCycleBase },
    {
      title: `Pacote Completo (${params.creationType}): ${cleanTitle}`,
      prompt: fullSequentialPromptText,
      stage: 'sok_fonte_evolucao',
      roleFlow: 'S.O.K / K-AI → K-B.D → K-O.R → Todas as Camadas → K-AI',
      subItems: [
        `Fonte S.O.K: ${folderPath}/config.ts · logica.ts · tela.tsx · index.ts`,
        `K-B.D: lógica confirmada (${kbdBuilt.steps.length} passos) e hierarquia atualizada`,
        `K-O.R Propagação: Memória, Aprendizado, Execuções, Produtos Finais e KAI APP alinhados`,
        nextStepDescription,
      ],
    }
  );
  const sequentialPrompt =
    stateWithCyclePrompt.cyclePrompts[stateWithCyclePrompt.cyclePrompts.length - 1];

  // 3) Propagate across K-B.D folders (pasta_kai, pasta_kbd, pasta_kor) + Hierarchy
  const korPropRecord: SokKbdRecord = {
    id: `rec_kor_prop_${now}`,
    folder: 'pasta_kor',
    title: `Propagação Completa: ${cleanTitle}`,
    content: `Arquivos gerados em ${folderPath}: config.ts, logica.ts, tela.tsx, index.ts.\nPropagado para todas as camadas do S.O.K e KAI APP.`,
    logicSummary: `Ciclo completo v${nextEvolutionVersion}.0 executado em passo único.`,
    confirmed: true,
    createdAt: now,
    updatedAt: now,
  };

  const kbdRecordsNext = [
    korPropRecord,
    { ...kbdBuilt.kbdRecord, confirmed: true },
    kbdBuilt.kaiRecord,
    ...stateWithCyclePrompt.kbdRecords,
  ].slice(0, 90);

  // Ensure a sector "Criações S.O.K (Fonte)" exists in K-B.D hierarchy and add item + 4 services
  const existingCriacoesSector = stateWithCyclePrompt.hierarchy.sectors.find(
    (s) => s.id === 'sec_criacoes_sok' || s.name.toLowerCase().includes('criações s.o.k')
  );
  const newHierarchyItem = {
    id: `item_${slug}_${now}`,
    name: cleanTitle.slice(0, 46),
    services: generatedFiles.map((gf, idx) => ({
      id: `srv_${slug}_${idx}_${now}`,
      name: gf.path.replace(`${folderPath}/`, ''),
      detail: `${gf.path} · propagado pelo K-O.R`,
    })),
  };
  const nextHierarchy: SokKbdHierarchyRoot = {
    ...stateWithCyclePrompt.hierarchy,
    updatedAt: now,
    sectors: existingCriacoesSector
      ? stateWithCyclePrompt.hierarchy.sectors.map((s) =>
          s.id === existingCriacoesSector.id
            ? {
                ...s,
                items: [
                  newHierarchyItem,
                  ...s.items.filter((it) => it.name.toLowerCase() !== cleanTitle.toLowerCase()),
                ].slice(0, 24),
              }
            : s
        )
      : [
          ...stateWithCyclePrompt.hierarchy.sectors,
          {
            id: 'sec_criacoes_sok',
            name: 'Criações S.O.K (Fonte)',
            items: [newHierarchyItem],
          },
        ],
  };

  // Sync K-AI Prompt Item, Info Record, Memory Box, Final Product, Brain & Jarvis Guidance
  const kaiPromptEntry: SokKaiPromptItem = {
    id: `kai_pkg_${now}`,
    rawIdea: `${cleanTitle} (${params.creationType})`,
    structuredPrompt: fullSequentialPromptText,
    intelligenceId: selectedIntel?.id || 'intel_dicionario_linguagens',
    intelligenceName: selectedIntel?.name || 'Ciclo Completo S.O.K',
    status: 'done_kor',
    createdAt: now,
  };

  const infoRec: SokKaiInfoRecord = {
    id: `info_pkg_${now}`,
    category: 'criacao',
    label: `Fonte S.O.K · ${cleanTitle}`,
    value: `${folderPath}/(config,logica,tela,index) · Prompt #${sequentialPrompt.order} salvo`,
    createdAt: now,
  };

  const nextBoxes = appendNextMemoryBox(
    stateWithCyclePrompt.memoryBoxes,
    `Ciclo Completo · ${cleanTitle}`,
    `Fonte: ${folderPath}`,
    fullSequentialPromptText,
    escapedCodeSnippet
  );

  const prodId = `prod_pkg_${slug}`;
  const newFinalProduct: SokFinalProduct = {
    id: prodId,
    name: cleanTitle,
    categoryLabel: `Produto Final · ${params.creationType.toUpperCase()}`,
    version: nextEvolutionVersion,
    summary: `Gerado na fonte ${folderPath} com config, lógica, tela e propagação K-O.R completa.`,
    sourceExecution: `Ciclo S.O.K #${(state.cycleRunCount || 1) + 1}`,
    intelligenceIds: stateWithCyclePrompt.subIntelligences.map((s) => s.id),
    actionKind: 'custom_tool',
    code: escapedCodeSnippet,
    updatedAt: now,
  };
  const nextFinalProducts = [
    newFinalProduct,
    ...stateWithCyclePrompt.finalProducts.filter((p) => p.id !== prodId),
  ].slice(0, 40);

  const memEntry: SokBrainEntry = {
    id: `bmem_pkg_${now}`,
    kind: 'memory',
    title: `Ciclo Completo: ${cleanTitle}`,
    detail: `Código salvo em ${folderPath} (4 arquivos), prompt #${sequentialPrompt.order} salvo em S.O.K > K-AI > Cérebro > Memória > Prompts.`,
    linkedIntelligences: stateWithCyclePrompt.subIntelligences.map((s) => s.id),
    createdAt: now,
  };

  const learnEntry: SokBrainEntry = {
    id: `blearn_pkg_${now}`,
    kind: 'learning',
    title: `Propagação K-O.R: ${cleanTitle}`,
    detail: `Estrutura completa (configuração, tela e lógica) sincronizada com K-B.D, Caixinhas, Produtos Finais e KAI APP.`,
    linkedIntelligences: stateWithCyclePrompt.subIntelligences.map((s) => s.id),
    createdAt: now,
  };

  const execLog: SokBrainExecutionLog = {
    id: `bexec_pkg_${now}`,
    title: `Ciclo Único: ${cleanTitle} (${folderPath})`,
    summary: `S.O.K / K-AI → K-B.D → K-O.R → K-AI concluído com 4 arquivos fonte + Prompt #${sequentialPrompt.order}.`,
    resultProductId: prodId,
    createdAt: now,
  };

  const jarvisUpdate: SokJarvisGuidanceItem = {
    id: `jrv_pkg_${now}`,
    front: 'orientacao',
    title: `Jarvis · Ciclo Propagado (${cleanTitle})`,
    message: `Gerei toda a estrutura de "${cleanTitle}" na pasta ${folderPath}, registrei o Prompt #${sequentialPrompt.order} em S.O.K > K-AI > Cérebro > Memória > Prompts e propaguei para todas as camadas.`,
    suggestedActionPrompt: `Evoluir ${cleanTitle} integrando novos comandos de voz TV e módulos K-AI`,
    createdAt: now,
  };

  const existingLab = Array.isArray(stateWithCyclePrompt.labProjects)
    ? stateWithCyclePrompt.labProjects
    : [...DEFAULT_LAB_PROJECTS];
  const reusedLab = findReusableLabProjects(cleanPrompt, existingLab);
  const matchingExistingLab = existingLab.find(
    (lp) => lp.title.toLowerCase() === cleanTitle.toLowerCase()
  );
  const newOrUpdatedLabProject: SokLabProject = matchingExistingLab
    ? {
        ...matchingExistingLab,
        summary: cleanPrompt.slice(0, 260),
        codeFolderPath: folderPath,
        executionsCount: matchingExistingLab.executionsCount + 1,
        updatedAt: now,
      }
    : createLabProjectFromInput({
        title: cleanTitle,
        description: cleanPrompt,
        forcedKind:
          params.creationType === 'game3d' ||
          /\b(armadura|capacete|drone|3d|hologram|holográf|turbina|motor|maquete|escudo|peça)\b/i.test(
            `${cleanTitle} ${cleanPrompt}`
          )
            ? 'holographic'
            : undefined,
        sourceOrigin: 'chat',
        reusedLabProjectIds: reusedLab.map((r) => r.id),
        codeFolderPath: folderPath,
      });
  const nextLabProjects = [
    newOrUpdatedLabProject,
    ...existingLab.filter((lp) => lp.id !== newOrUpdatedLabProject.id),
  ].slice(0, 40);

  const nextCycleCount = (state.cycleRunCount || 1) + 1;
  const nextState: SokTrinityState = {
    ...stateWithCyclePrompt,
    cycleRunCount: nextCycleCount,
    lastCycleRunAt: now,
    lastCycleSummary: `Ciclo #${nextCycleCount}: "${cleanTitle}" criado em ${folderPath}, salvo no Laboratório (${newOrUpdatedLabProject.kind === 'holographic' ? 'Mesa Holográfica 3D' : 'Texto Estrutural'}), Prompt #${sequentialPrompt.order} registrado e propagado pelo K-O.R.`,
    evolutionVersion: nextEvolutionVersion,
    kaiPrompts: [kaiPromptEntry, ...stateWithCyclePrompt.kaiPrompts].slice(0, 80),
    kaiInfoDatabase: [infoRec, ...stateWithCyclePrompt.kaiInfoDatabase].slice(0, 60),
    kbdRecords: kbdRecordsNext,
    hierarchy: nextHierarchy,
    memoryBoxes: nextBoxes,
    draftFiles: nextDraftFiles.slice(0, 60),
    finalProducts: nextFinalProducts,
    selectedFinalProductId: prodId,
    labProjects: nextLabProjects,
    activeLabProjectId: newOrUpdatedLabProject.id,
    brainMemoryEntries: [memEntry, ...stateWithCyclePrompt.brainMemoryEntries].slice(0, 40),
    brainLearningEntries: [learnEntry, ...stateWithCyclePrompt.brainLearningEntries].slice(0, 40),
    brainExecutionLogs: [execLog, ...stateWithCyclePrompt.brainExecutionLogs].slice(0, 40),
    jarvisGuidance: [jarvisUpdate, ...(stateWithCyclePrompt.jarvisGuidance || [])].slice(0, 20),
  };

  const propagationSummary =
    `Ciclo completo S.O.K executado: código estruturado em \`${folderPath}/\` (\`config.ts\`, \`logica.ts\`, \`tela.tsx\`, \`index.ts\`), Prompt #${sequentialPrompt.order} salvo em **S.O.K > K-AI > Cérebro > Memória > Prompts** e propagação K-O.R aplicada em todas as camadas.`;

  return {
    nextState,
    folderPath,
    generatedFiles,
    sequentialPrompt,
    propagationSummary,
  };
}

/**
 * Registra uma pesquisa/importação autônoma da internet (sem necessidade de print)
 * diretamente na memória do S.O.K / K-AI e executa a propagação em ciclo completo.
 */
export function registerResearchBlueprintInTrinity(
  state: SokTrinityState,
  blueprint: SokWebResearchBlueprint
): {
  nextState: SokTrinityState;
  folderPath: string;
  generatedFiles: Array<{ path: string; language: string; content: string }>;
  propagationSummary: string;
} {
  const existing = Array.isArray(state.researchBlueprints) ? state.researchBlueprints : [];
  const stateWithBlueprint: SokTrinityState = {
    ...state,
    researchBlueprints: [blueprint, ...existing.filter((b) => b.id !== blueprint.id)].slice(0, 25),
    kaiInfoDatabase: [
      {
        id: `info_web_${blueprint.createdAt}`,
        category: 'criacao' as const,
        label: `Pesquisa Web · ${blueprint.query.slice(0, 40)}`,
        value: `${blueprint.memorySummary} | Menus: ${blueprint.sidebarItems.slice(0, 4).join(', ')} | Ferramentas: ${blueprint.toolsToReplicate.slice(0, 4).join(', ')}`,
        createdAt: blueprint.createdAt,
      },
      ...state.kaiInfoDatabase,
    ].slice(0, 60),
  };

  const packaged = generateCompleteCreationPackageAndPropagate(stateWithBlueprint, {
    title: `Blueprint Web · ${blueprint.query.slice(0, 42)}`,
    prompt: `Pesquisa autônoma e replicação de layout/funcionalidades para "${blueprint.query}". Menus: ${blueprint.sidebarItems.join(', ')}. Botões: ${blueprint.buttons.join(', ')}. Ferramentas: ${blueprint.toolsToReplicate.join(', ')}.`,
    creationType: 'site',
    code: blueprint.replicatedCode,
    blueprintSummary: blueprint.memorySummary,
  });

  return {
    nextState: packaged.nextState,
    folderPath: packaged.folderPath,
    generatedFiles: packaged.generatedFiles,
    propagationSummary: packaged.propagationSummary,
  };
}

/**
 * Atualiza um prompt específico em S.O.K > K-AI > Cérebro > Memória > Prompts (`cyclePrompts`)
 * preservando a ordem sequencial 1..N.
 */
export function updateCyclePromptInTrinity(
  state: SokTrinityState,
  promptId: string,
  patch: { title?: string; prompt?: string; subItems?: string[] },
  customRecognizedNames: string[] = []
): SokTrinityState {
  const now = Date.now();
  const baseList =
    Array.isArray(state.cyclePrompts) && state.cyclePrompts.length > 0
      ? state.cyclePrompts
      : [...DEFAULT_CYCLE_PROMPTS_1_TO_9];

  const updatedCycle = baseList
    .map((item) => {
      if (item.id !== promptId) return item;
      const nextTitle =
        typeof patch.title === 'string' && patch.title.trim()
          ? normalizeKorvilNames(patch.title.trim(), customRecognizedNames)
          : item.title;
      const nextPrompt =
        typeof patch.prompt === 'string' && patch.prompt.trim()
          ? normalizeKorvilNames(patch.prompt.trim(), customRecognizedNames)
          : item.prompt;
      return {
        ...item,
        title: nextTitle,
        prompt: nextPrompt,
        subItems: Array.isArray(patch.subItems) ? patch.subItems : item.subItems,
        lastExecutedAt: now,
      };
    })
    .sort((a, b) => a.order - b.order);

  return {
    ...state,
    cyclePrompts: updatedCycle,
  };
}

/**
 * PROMPT ORQUESTRADOR MESTRE:
 * Lê continuamente todos os prompts em `S.O.K > K-AI > Cérebro > Memória > Prompts` (1 até o último)
 * e, sempre que qualquer prompt é adicionado ou alterado, replica pelo ciclo
 * (`S.O.K -> K-AI -> K-B.D -> K-O.R`) para reconstruir, refazer e sincronizar todas as funções e criações.
 */
export function runMasterOrchestratorSweep(
  state: SokTrinityState,
  opts: {
    changedPromptId?: string;
    reason?: string;
    recognizedNames?: string[];
  } = {}
): {
  nextState: SokTrinityState;
  generatedFiles: Array<{ path: string; language: string; content: string }>;
  rebuiltGearsCount: number;
  changedPromptTitle: string;
  announcementText: string;
} {
  const now = Date.now();
  const customNames = opts.recognizedNames || [];
  const orderedPrompts = [
    ...(Array.isArray(state.cyclePrompts) && state.cyclePrompts.length > 0
      ? state.cyclePrompts
      : DEFAULT_CYCLE_PROMPTS_1_TO_9),
  ].sort((a, b) => a.order - b.order);

  const changedPrompt =
    (opts.changedPromptId && orderedPrompts.find((p) => p.id === opts.changedPromptId)) ||
    orderedPrompts[orderedPrompts.length - 1] ||
    orderedPrompts[0];

  const nextCycleRun = (state.cycleRunCount || 1) + 1;
  const nextEvolutionVersion = (state.evolutionVersion || 1) + 1;
  const changedTitle = normalizeKorvilNames(
    changedPrompt?.title || 'Ciclo Sequencial S.O.K',
    customNames
  );
  const triggerReason = opts.reason || `Sincronização automática após alteração de "${changedTitle}"`;

  // Normalize all prompts and increment orchestrated pass counter
  const normalizedCyclePrompts = orderedPrompts.map((p) => ({
    ...p,
    title: normalizeKorvilNames(p.title, customNames),
    prompt: normalizeKorvilNames(p.prompt, customNames),
    executionsCount: (p.executionsCount || 0) + 1,
    lastExecutedAt: now,
  }));

  const labProjectsList: SokLabProject[] =
    Array.isArray(state.labProjects) && state.labProjects.length > 0
      ? state.labProjects
      : [...DEFAULT_LAB_PROJECTS];

  const syncedLabProjects: SokLabProject[] = labProjectsList.map((lp) => ({
    ...lp,
    title: normalizeKorvilNames(lp.title, customNames),
    executionsCount: (lp.executionsCount || 0) + 1,
  }));

  // Build live orchestrator code file synced to draftFiles & disk (`sok/orquestrador_mestre.ts`)
  const orchestratorCode = `// S.O.K · Prompt Orquestrador Mestre (Ciclo S.O.K -> K-AI -> K-B.D -> K-O.R)
// Atualizado automaticamente em ${new Date(now).toISOString()} · Versão v${nextEvolutionVersion}.0
export const SOK_MASTER_ORCHESTRATOR_SNAPSHOT = {
  cicloNumero: ${nextCycleRun},
  versaoEvolucao: ${nextEvolutionVersion},
  motivo: ${JSON.stringify(triggerReason)},
  totalPromptsOrquestrados: ${normalizedCyclePrompts.length},
  totalProjetosLaboratorio: ${syncedLabProjects.length},
  engrenagensSincronizadas: ${state.dynamicTools.length + state.finalProducts.length},
  promptsEmOrdem: ${JSON.stringify(
    normalizedCyclePrompts.map((p) => ({
      order: p.order,
      id: p.id,
      title: p.title,
      roleFlow: p.roleFlow,
      prompt: p.prompt.slice(0, 260),
    })),
    null,
    2
  )},
} as const;
`;

  const labSnapshotCode = `// Fonte S.O.K · K-AI > Laboratório (Projetos Holográficos & Estruturais Sincronizados)
// Atualizado pelo Prompt Orquestrador Mestre em ${new Date(now).toISOString()}
export const KAI_LABORATORIO_PROJETOS = ${JSON.stringify(
    syncedLabProjects.map((lp) => ({
      id: lp.id,
      title: lp.title,
      kind: lp.kind,
      presetArchetype: lp.presetArchetype,
      summary: lp.summary,
      codeFolderPath: lp.codeFolderPath,
      tasksCount: lp.tasks.length,
      holoPartsCount: lp.holoConfig?.parts.length || 0,
      textSectionsCount: lp.textSections?.length || 0,
      executionsCount: lp.executionsCount,
    })),
    null,
    2
  )} as const;
`;

  const orchestratorNode: SokDraftFileNode = {
    path: 'sok/orquestrador_mestre.ts',
    language: 'typescript',
    content: orchestratorCode,
    updatedAt: now,
    updatedBy: 'kor',
  };

  const labSnapshotNode: SokDraftFileNode = {
    path: 'sok/laboratorio_projetos.ts',
    language: 'typescript',
    content: labSnapshotCode,
    updatedAt: now,
    updatedBy: 'kor',
  };

  let nextDraftFiles = [...state.draftFiles];
  for (const node of [orchestratorNode, labSnapshotNode]) {
    const existingIdx = nextDraftFiles.findIndex((d) => d.path === node.path);
    if (existingIdx >= 0) {
      nextDraftFiles[existingIdx] = node;
    } else {
      nextDraftFiles = [node, ...nextDraftFiles];
    }
  }

  // Propagate orchestrator update across core trinity files without destroying working logic
  nextDraftFiles = nextDraftFiles.map((df) => {
    if (df.path === 'sok/kor_mod.ts') {
      const marker = `[Orquestrador Ciclo #${nextCycleRun}]`;
      const baseClean = df.content.split('\n// [Orquestrador Ciclo #')[0];
      return {
        ...df,
        updatedAt: now,
        updatedBy: 'kor' as const,
        content: `${baseClean}\n// ${marker} Sincronizados ${normalizedCyclePrompts.length} prompts e ${syncedLabProjects.length} projetos do Laboratório (${changedTitle}) em ${new Date(now).toLocaleTimeString('pt-BR')}`,
      };
    }
    if (df.path === 'sok/kbd_mod.ts') {
      const baseClean = df.content.split('\n// [Orquestrador K-B.D #')[0];
      return {
        ...df,
        updatedAt: now,
        updatedBy: 'system' as const,
        content: `${baseClean}\n// [Orquestrador K-B.D #${nextCycleRun}] Lógica, ${syncedLabProjects.length} protótipos do Laboratório e ${customNames.length} nomes reconhecidos validados para o K-O.R.`,
      };
    }
    return df;
  });

  const kbdOrchestratorRec: SokKbdRecord = {
    id: `kbd_orch_${now}`,
    folder: 'pasta_kor',
    title: `Orquestrador Mestre · Ciclo #${nextCycleRun}`,
    content: `${triggerReason}. Lidos ${normalizedCyclePrompts.length} prompts (1 → ${normalizedCyclePrompts.length}) e ${syncedLabProjects.length} projetos do Laboratório e sincronizados com K-B.D e K-O.R.`,
    logicSummary: `Ciclo S.O.K -> K-AI (Laboratório + Cérebro) -> K-B.D -> K-O.R reconstruído v${nextEvolutionVersion}.0.`,
    confirmed: true,
    createdAt: now,
    updatedAt: now,
  };

  const memEntry: SokBrainEntry = {
    id: `bmem_orch_${now}`,
    kind: 'memory',
    title: `Orquestrador Mestre #${nextCycleRun}: ${changedTitle.slice(0, 42)}`,
    detail: `Todos os ${normalizedCyclePrompts.length} prompts em Memória > Prompts e ${syncedLabProjects.length} protótipos do Laboratório foram relidos e propagados do K-AI ao K-O.R.`,
    linkedIntelligences: state.subIntelligences.map((s) => s.id),
    createdAt: now,
  };

  const execLog: SokBrainExecutionLog = {
    id: `bexec_orch_${now}`,
    title: `Reconstrução Orquestrada · v${nextEvolutionVersion}.0`,
    summary: `${triggerReason} (${normalizedCyclePrompts.length} prompts + ${syncedLabProjects.length} projetos do Laboratório sincronizados).`,
    resultProductId: state.selectedFinalProductId || state.finalProducts[0]?.id,
    createdAt: now,
  };

  const rebuiltGearsCount = state.dynamicTools.length + state.finalProducts.length;
  const announcementText = `Orquestrador Mestre: reli os ${normalizedCyclePrompts.length} prompts de Memória e ${syncedLabProjects.length} projetos do Laboratório, sincronizando ${rebuiltGearsCount} engrenagens no ciclo S.O.K.`;

  const nextState: SokTrinityState = {
    ...state,
    cyclePrompts: normalizedCyclePrompts,
    labProjects: syncedLabProjects,
    cycleRunCount: nextCycleRun,
    lastCycleRunAt: now,
    lastCycleSummary: `Orquestrador Mestre #${nextCycleRun}: ${normalizedCyclePrompts.length} prompts e ${syncedLabProjects.length} projetos do Laboratório sincronizados (${changedTitle}).`,
    evolutionVersion: nextEvolutionVersion,
    draftFiles: nextDraftFiles.slice(0, 60),
    kbdRecords: [kbdOrchestratorRec, ...state.kbdRecords].slice(0, 90),
    brainMemoryEntries: [memEntry, ...state.brainMemoryEntries].slice(0, 40),
    brainExecutionLogs: [execLog, ...state.brainExecutionLogs].slice(0, 40),
  };

  return {
    nextState,
    generatedFiles: [
      {
        path: orchestratorNode.path,
        language: orchestratorNode.language,
        content: orchestratorNode.content,
      },
      {
        path: labSnapshotNode.path,
        language: labSnapshotNode.language,
        content: labSnapshotNode.content,
      },
    ],
    rebuiltGearsCount,
    changedPromptTitle: changedTitle,
    announcementText,
  };
}


