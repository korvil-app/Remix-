import type { SokConnectorId, SokManualCodeFile } from './types.ts';

export const SOK_REPOS_CONFIG = {
  sok: {
    slug: 'korvil-app/sok',
    repoUrl: 'https://github.com/korvil-app/sok',
    pagesUrl: 'https://korvil-app.github.io/sok/',
    role: 'Fonte do Sistema Operacional Korvil (Cérebro S.O.K)',
  },
  kaiApp: {
    slug: 'korvil-app/kai-app',
    altSlug: 'korvil-app/k-ai-app',
    repoUrl: 'https://github.com/korvil-app/kai-app',
    pagesUrl: 'https://korvil-app.github.io/kai-app/',
    role: 'Aplicativo K-AI APP conectado à fonte S.O.K',
  },
} as const;

export function buildSokBridgeManifestJson(connectedConnectors: SokConnectorId[]): string {
  return JSON.stringify(
    {
      name: 'S.O.K — Sistema Operacional Korvil',
      role: 'source-brain',
      version: new Date().toISOString(),
      sourceRepo: SOK_REPOS_CONFIG.sok.slug,
      sourcePagesUrl: SOK_REPOS_CONFIG.sok.pagesUrl,
      companionAppRepo: SOK_REPOS_CONFIG.kaiApp.slug,
      companionAppUrl: SOK_REPOS_CONFIG.kaiApp.pagesUrl,
      allowedOrigins: [
        'https://korvil-app.github.io',
        'https://korvil-app.github.io/sok',
        'https://korvil-app.github.io/kai-app',
      ],
      connectedConnectors,
    },
    null,
    2
  );
}

export function buildKaiAppBridgeManifestJson(connectedConnectors: SokConnectorId[]): string {
  return JSON.stringify(
    {
      name: 'K-AI APP',
      role: 'assistant-app',
      version: new Date().toISOString(),
      appRepo: SOK_REPOS_CONFIG.kaiApp.slug,
      appPagesUrl: SOK_REPOS_CONFIG.kaiApp.pagesUrl,
      sokSourceRepo: SOK_REPOS_CONFIG.sok.slug,
      sokSourcePagesUrl: SOK_REPOS_CONFIG.sok.pagesUrl,
      connectedConnectors,
    },
    null,
    2
  );
}

export function buildKaiAppSokClientBridgeTs(): string {
  return `// Ponte oficial K-AI APP -> S.O.K (korvil-app/kai-app conectado ao korvil-app/sok)
export const SOK_SOURCE_ORIGIN = '${SOK_REPOS_CONFIG.sok.pagesUrl}';
export const KAI_APP_ORIGIN = '${SOK_REPOS_CONFIG.kaiApp.pagesUrl}';

export interface KaiBridgeRequest {
  prompt: string;
  mode?: string;
  history?: Array<{ role: 'user' | 'assistant'; text: string }>;
  apiBaseUrl?: string;
}

export async function callSokBrainFromKaiApp(req: KaiBridgeRequest) {
  const base = (req.apiBaseUrl || '').replace(/\\/$/, '');
  if (base) {
    try {
      const res = await fetch(\`\${base}/api/sok/chat\`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: req.prompt,
          mode: req.mode || 'auto',
          history: req.history || [],
        }),
      });
      if (res.ok) {
        return await res.json();
      }
    } catch {
      // Fallback direto para o núcleo gratuito do S.O.K no GitHub Pages
    }
  }

  const encoded = encodeURIComponent(req.prompt);
  const directRes = await fetch(\`https://text.pollinations.ai/\${encoded}\`);
  const text = directRes.ok ? await directRes.text() : 'S.O.K indisponível no momento.';
  return {
    text,
    engine: 'S.O.K Ponte Direta (korvil-app/sok)',
    mode: req.mode || 'auto',
  };
}
`;
}

export function buildKaiAppDeployWorkflowYml(): string {
  return `name: Deploy K-AI APP to GitHub Pages

on:
  push:
    branches: [main]
  workflow_dispatch:

permissions:
  contents: read
  pages: write
  id-token: write

concurrency:
  group: pages-kai-app
  cancel-in-progress: true

jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 22
          cache: npm
      - run: npm ci
      - run: GITHUB_PAGES=true VITE_BASE=/kai-app/ npm run build
      - uses: actions/upload-pages-artifact@v3
        with:
          path: dist

  deploy:
    needs: build
    runs-on: ubuntu-latest
    environment:
      name: github-pages
      url: \${{ steps.deployment.outputs.page_url }}
    steps:
      - id: deployment
        uses: actions/deploy-pages@v4
`;
}

export function buildKaiAppBridgeFiles(
  connectedConnectors: SokConnectorId[]
): SokManualCodeFile[] {
  return [
    {
      repoSlug: SOK_REPOS_CONFIG.sok.slug,
      filePath: 'public/sok-bridge.json',
      content: buildSokBridgeManifestJson(connectedConnectors),
    },
    {
      repoSlug: SOK_REPOS_CONFIG.kaiApp.slug,
      filePath: 'public/kai-app-bridge.json',
      content: buildKaiAppBridgeManifestJson(connectedConnectors),
    },
    {
      repoSlug: SOK_REPOS_CONFIG.kaiApp.slug,
      filePath: 'src/sok-bridge/sokBridgeClient.ts',
      content: buildKaiAppSokClientBridgeTs(),
    },
    {
      repoSlug: SOK_REPOS_CONFIG.kaiApp.slug,
      filePath: '.github/workflows/deploy.yml',
      content: buildKaiAppDeployWorkflowYml(),
    },
  ];
}
