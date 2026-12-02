import type {
  SokAgentModule,
  SokAgentModuleCategory,
  SokAgentPatternId,
  SokAgentPatternSpec,
  SokBlogPost,
  SokUserProfileData,
  SokVersionEntry,
} from './types.ts';

export const SOK_AGENT_CATEGORIES: Array<{
  id: SokAgentModuleCategory;
  name: string;
  shortDesc: string;
  howItWorks: string;
  examples: string[];
}> = [
  {
    id: 'tools',
    name: 'Ferramentas',
    shortDesc: 'Ler arquivos, editar código, rodar comandos e validar erros reais.',
    howItWorks:
      'Ferramentas dão mãos ao S.O.K: em vez de apenas sugerir texto, o agente lê o arquivo real no repositório, edita com backup antes, executa verificação e confere o resultado.',
    examples: ['Leitor de Arquivos S.O.K', 'Editor Seguro com Auto-Backup', 'Executor tsc / build'],
  },
  {
    id: 'mcp',
    name: 'MCP',
    shortDesc: 'Model Context Protocol para conectar serviços e dados no S.O.K.',
    howItWorks:
      'MCP padroniza como o cérebro do S.O.K acessa repositórios GitHub, Firestore, Google Drive, Supabase e bancos de memória sem precisar reescrever código de integração.',
    examples: ['MCP GitHub Dual-Repo', 'MCP Firestore Cloud', 'MCP Memória Neural S.O.K'],
  },
  {
    id: 'hooks',
    name: 'Hooks',
    shortDesc: 'Gatilhos automáticos executados antes e depois de ações importantes.',
    howItWorks:
      'Hooks garantem segurança automática: antes de editar ou publicar, tiram backup automático, conferem conectores ativos e impedem exclusões perigosas.',
    examples: ['Hook Pré-Publicação (Backup)', 'Hook Anti-Exclusão Segura', 'Hook Pós-Erro Auto-Correção'],
  },
  {
    id: 'plugins',
    name: 'Plugins',
    shortDesc: 'Pacotes prontos configuráveis sem digitar código no K-AI APP.',
    howItWorks:
      'Plugins empacotam fluxos completos (Loja, WhatsApp, Blog, Dashboard, Gerador de PDF) com botões e configurações visuais que ativam novas funções dentro do chat K-AI.',
    examples: ['Plugin Loja + Carrinho', 'Plugin WhatsApp & Drive', 'Plugin Exportação PDF'],
  },
  {
    id: 'systems',
    name: 'Sistemas',
    shortDesc: 'Motores completos do S.O.K rodando juntos em segundo plano.',
    howItWorks:
      'Sistemas coordenam voz Jarvis, gestos GCM sem mostrar câmera, auto-agenda Node 24h e roteamento híbrido de IAs gratuitas como um único organismo.',
    examples: ['Sistema Jarvis Voz Contínua', 'Sistema GCM Câmera Oculta', 'Sistema Auto-Agenda Node'],
  },
  {
    id: 'programs',
    name: 'Programas',
    shortDesc: 'Aplicativos e utilitários executáveis gerados pelo S.O.K.',
    howItWorks:
      'Programas permitem abrir, configurar e empacotar criações inteiras (PWA standalone, pacote Android WebAPK/TWA, sites, planilhas e jogos 3D) para uso em qualquer lugar.',
    examples: ['Empacotador APK/TWA Android', 'Gerador de Sites AI Studio', 'Criador de Jogos 3D Three.js'],
  },
  {
    id: 'extensions',
    name: 'Extensões',
    shortDesc: 'Expansões que conectam e combinam capacidades existentes.',
    howItWorks:
      'Extensões combinam o que o S.O.K já criou no banco de memória com novos comandos, permitindo evoluir o sistema sem apagar ou quebrar módulos antigos.',
    examples: ['Extensão Fusão Multi-IA', 'Extensão Blog & Perfil Google', 'Extensão Ponte GitHub Pages'],
  },
];

export const SOK_AGENT_PATTERNS: SokAgentPatternSpec[] = [
  {
    id: 'single_agent',
    name: 'Agente Único',
    subtitle: 'Ciclo ReAct: Ler → Planejar → Editar → Rodar → Corrigir',
    description:
      'Um agente focado que resolve tarefas passo a passo verificando erros reais no compilador até tudo passar.',
    howItWorks:
      'Recebe seu pedido, tira backup automático, lê os arquivos envolvidos, aplica a alteração, roda verificação (tsc/build) e corrige sozinho se houver erro.',
    steps: [
      '1. Entende o objetivo e pergunta se houver dúvida',
      '2. Cria backup automático antes de tocar em arquivos',
      '3. Lê e edita o código necessário no /sok',
      '4. Executa comando real e corrige até passar',
    ],
    bestFor: 'Correções rápidas, criação de funções novas no S.O.K e edição de arquivos específicos.',
    codeExample: `// Agente Único S.O.K (Loop ReAct com Auto-Correção)
async function runSingleAgent(goal: string) {
  await sokTools.backup("pre-agent");
  const files = await sokTools.listFiles("sok");
  const check = await sokTools.runCommand("typecheck");
  if (!check.ok) return sokTools.autoFix(check.output, files);
  return { ok: true, goal, message: "Verificado e aprovado no S.O.K" };
}`,
  },
  {
    id: 'orchestrator',
    name: 'Orquestrador',
    subtitle: 'Cérebro Central S.O.K coordenando especialistas',
    description:
      'O S.O.K divide pedidos complexos em etapas e coordena quem cria lógica (/sok) e quem exibe no app (/sok-app).',
    howItWorks:
      'Mantém a separação rigorosa dos dois repositórios: envia arquivos de lógica/memória para korvil-app/sok e telas visuais prontas para korvil-app/kai-app.',
    steps: [
      '1. Analisa o pedido completo e separa Lógica vs. Interface',
      '2. Despacha módulo para /sok (lógica e Node)',
      '3. Conecta tela executável no /sok-app (K-AI APP)',
      '4. Prepara Prévia antes de Publicar para sua aprovação',
    ],
    bestFor: 'Projetos completos que envolvem cérebro S.O.K + interface K-AI APP ao mesmo tempo.',
    codeExample: `// Padrão Orquestrador S.O.K ↔ K-AI APP
export async function orchestrateFeature(featureName: string) {
  const logicPath = await sokCore.writeLogic(\`sok/modules/\${featureName}.ts\`);
  const uiSpec = await kaiApp.registerExecutableCard(featureName, logicPath);
  return { logicPath, uiSpec, separated: true };
}`,
  },
  {
    id: 'subagents',
    name: 'Subagentes',
    subtitle: 'Especialistas dedicados para Código, UI, Segurança e Dados',
    description:
      'Delega sub-tarefas especializadas para agentes focados sem poluir o contexto principal da conversa.',
    howItWorks:
      'Cada subagente foca em uma área (Frontend, Backend Node, Firebase, Voz/GCM) e devolve um pacote pronto para o K-AI montar.',
    steps: [
      '1. Subagente UI desenha botões e cartões em tela cheia',
      '2. Subagente Node cria rotas seguras e validações',
      '3. Subagente Segurança verifica regras e backups',
      '4. Subagente Integrador junta tudo no K-AI APP',
    ],
    bestFor: 'Adicionar sistemas completos com múltiplas telas sem quebrar funções antigas.',
    codeExample: `// Delegação em Subagentes Especializados
const [nodeApi, uiView, safetyCheck] = await Promise.all([
  subAgentNode.buildRoute(spec),
  subAgentUI.buildScreen(spec),
  subAgentGuard.verifySafeBackup(spec),
]);`,
  },
  {
    id: 'swarm',
    name: 'Swarm',
    subtitle: 'Enxame paralelo combinando múltiplos cérebros gratuitos',
    description:
      'Múltiplos agentes trabalham em paralelo consultando Pollinations, Gemini, Groq, ChatGPT e Meta AI juntos.',
    howItWorks:
      'Quando você pede algo criativo ou grande, agentes paralelos exploram opções e entregam a melhor solução combinada.',
    steps: [
      '1. Dispara agentes paralelos nos modelos disponíveis',
      '2. Troca aprendizados entre si usando a Memória S.O.K',
      '3. Mescla código + texto + visual sem custo extra',
      '4. Entrega resultado completo pronto para uso',
    ],
    bestFor: 'Gerar ideias, sites completos, apps de loja e protótipos rapidamente.',
    codeExample: `// Swarm Multi-Modelo S.O.K
const proposals = await Promise.allSettled([
  brains.pollinations(goal),
  brains.groq(goal),
  brains.gemini(goal),
]);
return sokBrain.mergeBestSolution(proposals);`,
  },
  {
    id: 'dynamic_workflows',
    name: 'Workflows Dinâmicos',
    subtitle: 'Fluxos que se adaptam e perguntam antes de agir',
    description:
      'Roteiros inteligentes que mudam conforme sua resposta, checam conectores e pedem aprovação antes de publicar.',
    howItWorks:
      'Se faltar GitHub conectado, direciona para Conectores; se o pedido estiver vago, faz perguntas claras; antes de enviar ao ar, mostra a Prévia.',
    steps: [
      '1. Avalia contexto atual, conectores e segurança',
      '2. Pergunta se precisar esclarecer o que você quer',
      '3. Executa apenas os blocos aprovados por você',
      '4. Salva Versão numerada com data e hora',
    ],
    bestFor: 'Fluxos com aprovação humana, publicação segura e automações conectadas.',
    codeExample: `// Workflow Dinâmico com Aprovação
if (!connectors.isConnected('github')) return ui.promptConnect('github');
const preview = await release.buildPreviewDiff();
if (await user.approve(preview)) await release.commitAndPushBoth();`,
  },
  {
    id: 'boost',
    name: 'Boost',
    subtitle: 'Auto-evolução, revisão e melhoria contínua em ciclos',
    description:
      'Analisa o que já existe na Memória do S.O.K e evolui funções existentes combinando novos recursos sem perder nada.',
    howItWorks:
      'Lê criações anteriores, identifica pontos de melhoria, roda checagem real e guarda cada nova lição aprendida no repositório S.O.K.',
    steps: [
      '1. Lê histórico e banco de memória do S.O.K',
      '2. Combina ideias boas já existentes com o novo pedido',
      '3. Testa e corrige automaticamente até passar',
      '4. Grava novo aprendizado na memória permanente',
    ],
    bestFor: 'Melhorar o próprio S.O.K, combinar plugins antigos e acelerar entregas.',
    codeExample: `// Ciclo Boost de Evolução S.O.K
const memory = await sokMemory.loadAll();
const evolved = await sokBrain.combineAndImprove(memory, targetModule);
await sokTools.verifyLoop(evolved);`,
  },
  {
    id: 'teamwork',
    name: 'Teamwork',
    subtitle: 'Time Completo estilo Jarvis trabalhando com você',
    description:
      'Une Planejador, Executor, Revisor, Publicador e Guardião em um fluxo colaborativo onde você comanda em linguagem simples.',
    howItWorks:
      'Você conversa normalmente sem termos técnicos; o time interno traduz em ações reais, mostra o plano, executa com backup e confirma quando estiver pronto.',
    steps: [
      '1. Jarvis conversa e confirma o que você realmente quer',
      '2. Planejador organiza arquivos em /sok e telas em /sok-app',
      '3. Executor cria, testa comandos reais e corrige erros',
      '4. Revisor exibe Prévia e registra no Histórico de Versões',
    ],
    bestFor: 'Trabalhar no dia a dia com o K-AI como um copiloto autônomo confiável.',
    codeExample: `// Teamwork S.O.K · Jarvis + Executor + Guardião
const plan = await jarvis.clarifyWithUser(userSpeech);
const version = await guard.snapshotBeforeWork();
const result = await executor.runVerifyFixLoop(plan);
return { plan, version, result };`,
  },
];

export const DEFAULT_SOK_AGENT_MODULES: SokAgentModule[] = [
  {
    id: 'mod_tool_verify_fix',
    category: 'tools',
    name: 'Leitor, Editor & Loop Verificar-Corrigir',
    description: 'Lê arquivos reais do projeto, edita com backup antes e roda tsc/build até passar.',
    enabled: true,
    triggerCommand: 'verificar e corrigir código',
    targetScope: 'sok',
    actionType: 'verifier',
    configJson: JSON.stringify({ maxIterations: 3, autoBackupBeforeEdit: true, command: 'typecheck' }, null, 2),
    executionsCount: 1,
    createdAt: 1,
    updatedAt: 1,
  },
  {
    id: 'mod_mcp_dual_repo',
    category: 'mcp',
    name: 'MCP Ponte S.O.K ↔ K-AI APP',
    description: 'Mantém korvil-app/sok (cérebro/lógica) e korvil-app/kai-app (app visual) sincronizados sem misturar.',
    enabled: true,
    triggerCommand: 'sincronizar repositorios mcp',
    targetScope: 'both',
    actionType: 'connector_bridge',
    configJson: JSON.stringify({ sokRepo: 'korvil-app/sok', kaiRepo: 'korvil-app/kai-app', strictSeparation: true }, null, 2),
    executionsCount: 1,
    createdAt: 1,
    updatedAt: 1,
  },
  {
    id: 'mod_hook_pre_change_backup',
    category: 'hooks',
    name: 'Hook Auto-Backup Antes de Tudo',
    description: 'Cria ponto de restauração automático antes de edições, restaurações e publicações.',
    enabled: true,
    triggerCommand: 'backup automatico',
    targetScope: 'both',
    actionType: 'automation_hook',
    configJson: JSON.stringify({ blockDangerousDelete: true, saveVersionHistory: true }, null, 2),
    executionsCount: 1,
    createdAt: 1,
    updatedAt: 1,
  },
  {
    id: 'mod_plugin_loja_studio',
    category: 'plugins',
    name: 'Plugin Estúdio de Apps & Lojas',
    description: 'Gera aplicativos de loja, painéis e sites completos renderizados dentro do chat K-AI.',
    enabled: true,
    triggerCommand: 'cria um app de loja',
    targetScope: 'kai-app',
    actionType: 'file_builder',
    configJson: JSON.stringify({ autoPreview: true, responsiveMobileFirst: true }, null, 2),
    executionsCount: 1,
    createdAt: 1,
    updatedAt: 1,
  },
  {
    id: 'mod_system_jarvis_voice',
    category: 'systems',
    name: 'Sistema Jarvis & Memória Combinada',
    description: 'Combina criações anteriores, orienta sem jargão técnico e pergunta antes de mudanças grandes.',
    enabled: true,
    triggerCommand: 'modo jarvis ativo',
    targetScope: 'sok',
    actionType: 'chat_skill',
    configJson: JSON.stringify({ askBeforeAmbiguousAction: true, neverForgetCreations: true }, null, 2),
    executionsCount: 1,
    createdAt: 1,
    updatedAt: 1,
  },
  {
    id: 'mod_program_apk_pwa',
    category: 'programs',
    name: 'Programa Instalador APK & Standalone',
    description: 'Permite instalar direto dentro do APP sem 3 pontinhos e gerar projeto APK/TWA Android.',
    enabled: true,
    triggerCommand: 'instalar apk standalone',
    targetScope: 'kai-app',
    actionType: 'file_builder',
    configJson: JSON.stringify({ standaloneOffline: true, targetUrl: 'https://korvil-app.github.io/kai-app/' }, null, 2),
    executionsCount: 1,
    createdAt: 1,
    updatedAt: 1,
  },
  {
    id: 'mod_ext_blog_google',
    category: 'extensions',
    name: 'Extensão Blog & Perfil Google 1-Clique',
    description: 'Login instantâneo com Google no Blog e edição completa de perfil dentro do K-AI APP.',
    enabled: true,
    triggerCommand: 'abrir blog e perfil',
    targetScope: 'kai-app',
    actionType: 'connector_bridge',
    configJson: JSON.stringify({ oneClickGoogleAuth: true, editableProfile: true }, null, 2),
    executionsCount: 1,
    createdAt: 1,
    updatedAt: 1,
  },
];

const AGENT_MODULES_KEY = 'sok_agent_modules_v1';
const CLIENT_VERSIONS_KEY = 'sok_client_versions_v1';
const BLOG_POSTS_KEY = 'sok_blog_posts_v1';
const PROFILE_DATA_KEY = 'sok_profile_data_v1';

export function loadSokAgentModules(): SokAgentModule[] {
  try {
    const raw = localStorage.getItem(AGENT_MODULES_KEY);
    if (!raw) return DEFAULT_SOK_AGENT_MODULES;
    const parsed = JSON.parse(raw) as SokAgentModule[];
    if (!Array.isArray(parsed) || parsed.length === 0) return DEFAULT_SOK_AGENT_MODULES;
    const merged = [...parsed];
    for (const def of DEFAULT_SOK_AGENT_MODULES) {
      if (!merged.some((m) => m.id === def.id)) {
        merged.push(def);
      }
    }
    return merged;
  } catch {
    return DEFAULT_SOK_AGENT_MODULES;
  }
}

export function saveSokAgentModules(modules: SokAgentModule[]): void {
  try {
    localStorage.setItem(AGENT_MODULES_KEY, JSON.stringify(modules.slice(0, 100)));
  } catch {
    // Ignore storage limits
  }
}

export function formatActiveModulesForPrompt(modules: SokAgentModule[]): string[] {
  return modules
    .filter((m) => m.enabled)
    .slice(0, 20)
    .map(
      (m) =>
        `[${m.category.toUpperCase()} · ${m.targetScope}] ${m.name}: ${m.description} (gatilho: "${m.triggerCommand}")`
    );
}

export function loadClientVersionHistory(): SokVersionEntry[] {
  try {
    const raw = localStorage.getItem(CLIENT_VERSIONS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as SokVersionEntry[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveClientVersionHistory(entries: SokVersionEntry[]): void {
  try {
    localStorage.setItem(CLIENT_VERSIONS_KEY, JSON.stringify(entries.slice(0, 40)));
  } catch {
    // Ignore storage limits
  }
}

export function loadLocalBlogPosts(): SokBlogPost[] {
  try {
    const raw = localStorage.getItem(BLOG_POSTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as SokBlogPost[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveLocalBlogPosts(posts: SokBlogPost[]): void {
  try {
    localStorage.setItem(BLOG_POSTS_KEY, JSON.stringify(posts.slice(0, 100)));
  } catch {
    // Ignore storage limits
  }
}

export function loadLocalProfileData(): SokUserProfileData {
  try {
    const raw = localStorage.getItem(PROFILE_DATA_KEY);
    if (!raw) {
      return {
        displayName: 'Criador Korvil',
        bio: 'Construindo projetos e automações inteligentes com o S.O.K e a K-AI.',
        blogTitle: 'Blog Korvil · S.O.K',
        roleLabel: 'Criador & Arquiteto S.O.K',
        websiteUrl: 'https://korvil-app.github.io/kai-app/',
      };
    }
    return JSON.parse(raw) as SokUserProfileData;
  } catch {
    return {
      displayName: 'Criador Korvil',
      bio: 'Construindo projetos e automações inteligentes com o S.O.K e a K-AI.',
      blogTitle: 'Blog Korvil · S.O.K',
      roleLabel: 'Criador & Arquiteto S.O.K',
      websiteUrl: 'https://korvil-app.github.io/kai-app/',
    };
  }
}

export function saveLocalProfileData(profile: SokUserProfileData): void {
  try {
    localStorage.setItem(PROFILE_DATA_KEY, JSON.stringify(profile));
  } catch {
    // Ignore storage limits
  }
}

export function generateAndroidTwaApkStarterBundle(appUrl = 'https://korvil-app.github.io/kai-app/'): Array<{
  path: string;
  content: string;
}> {
  return [
    {
      path: 'README-GERAR-APK.txt',
      content: `K-AI APP — PACOTE GERADOR DE APK ANDROID REAL (TWA / WebView Standalone)
URL Principal do App: ${appUrl}
Fonte S.O.K conectada: https://korvil-app.github.io/sok/

COMO GERAR O APK REAL AUTOMATICAMENTE (SEM INSTALAR NADA NO PC):
1. Envie esta pasta para o repositório korvil-app/kai-app (ou suba pelo GitHub).
2. Abra a aba Actions no GitHub e execute "Build K-AI APP Android APK".
3. Ao terminar (~2 minutos), baixe o arquivo "kai-app-debug.apk" nos Artifacts e instale direto no Android.

PARA COMPILAR NO ANDROID STUDIO LOCAL:
- Abra esta pasta no Android Studio e clique em Build > Build Bundle(s) / APK(s) > Build APK(s).`,
    },
    {
      path: '.github/workflows/build-apk.yml',
      content: `name: Build K-AI APP Android APK

on:
  workflow_dispatch:
  push:
    paths:
      - 'android/**'
      - '.github/workflows/build-apk.yml'

jobs:
  build-apk:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-java@v4
        with:
          distribution: 'temurin'
          java-version: '17'
      - name: Setup Android SDK
        uses: android-actions/setup-android@v3
      - name: Build APK via Bubblewrap / Gradle
        run: |
          if [ -f android/gradlew ]; then
            cd android && chmod +x gradlew && ./gradlew assembleDebug
          else
            npm i -g @bubblewrap/cli
            bubblewrap init --manifest=${appUrl}manifest.webmanifest || true
            bubblewrap build || true
          fi
      - uses: actions/upload-artifact@v4
        if: always()
        with:
          name: kai-app-android-apk
          path: |
            android/app/build/outputs/apk/**/*.apk
            *.apk
`,
    },
    {
      path: 'android/app/src/main/AndroidManifest.xml',
      content: `<?xml version="1.0" encoding="utf-8"?>
<manifest xmlns:android="http://schemas.android.com/apk/res/android"
    package="app.korvil.kai">

    <uses-permission android:name="android.permission.INTERNET" />
    <uses-permission android:name="android.permission.CAMERA" />
    <uses-permission android:name="android.permission.RECORD_AUDIO" />
    <uses-permission android:name="android.permission.VIBRATE" />

    <application
        android:allowBackup="true"
        android:label="K-AI APP"
        android:supportsRtl="true"
        android:theme="@android:style/Theme.Material.NoActionBar">
        <activity
            android:name=".MainActivity"
            android:exported="true"
            android:configChanges="orientation|screenSize|keyboardHidden">
            <intent-filter>
                <action android:name="android.intent.action.MAIN" />
                <category android:name="android.intent.category.LAUNCHER" />
            </intent-filter>
        </activity>
    </application>
</manifest>
`,
    },
    {
      path: 'android/app/src/main/java/app/korvil/kai/MainActivity.kt',
      content: `package app.korvil.kai

import android.annotation.SuppressLint
import android.app.Activity
import android.os.Bundle
import android.webkit.PermissionRequest
import android.webkit.WebChromeClient
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient

class MainActivity : Activity() {
    private lateinit var webView: WebView

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        webView = WebView(this)
        webView.settings.apply {
            javaScriptEnabled = true
            domStorageEnabled = true
            databaseEnabled = true
            mediaPlaybackRequiresUserGesture = false
            cacheMode = WebSettings.LOAD_DEFAULT
        }
        webView.webViewClient = WebViewClient()
        webView.webChromeClient = object : WebChromeClient() {
            override fun onPermissionRequest(request: PermissionRequest?) {
                request?.grant(request.resources)
            }
        }
        webView.loadUrl("${appUrl}")
        setContentView(webView)
    }

    override fun onBackPressed() {
        if (webView.canGoBack()) webView.goBack() else super.onBackPressed()
    }
}
`,
    },
  ];
}
