import type { SokConnectorDefinition, SokConnectorId, SokConnectorState } from './types.ts';

export const SOK_CONNECTORS: SokConnectorDefinition[] = [
  {
    id: 'github',
    name: 'GitHub',
    description: 'Commit e Push real nos repositórios korvil-app/sok e korvil-app/kai-app.',
    savesTarget: 'korvil-app/sok & korvil-app/kai-app',
    officialAuthUrl: 'https://github.com/settings/tokens/new?description=SOK-KAI-APP&scopes=repo,workflow',
    requiresVaultSecret: 'SOK_REPO_TOKEN',
  },
  {
    id: 'google',
    name: 'Google',
    description: 'Conta Google oficial do criador, pesquisa e acesso unificado aos serviços Google.',
    savesTarget: 'Conta Google & Pesquisa S.O.K',
    officialAuthUrl: 'https://myaccount.google.com/permissions',
  },
  {
    id: 'google_drive',
    name: 'Google Drive',
    description: 'Salva backups, documentos, slides, planilhas e criações no seu Drive.',
    savesTarget: 'Google Drive (Meu Drive)',
    officialAuthUrl: 'https://drive.google.com/drive/my-drive',
  },
  {
    id: 'firebase',
    name: 'Firebase',
    description: 'Sincroniza conversas, pastas e criações na nuvem Firestore do S.O.K.',
    savesTarget: 'Firestore · ai-studio-2a132607-bf3d-4dc2-be78-23fbf4e7999f',
    officialAuthUrl: 'https://console.firebase.google.com/project/ai-studio-2a132607-bf3d-4dc2-be78-23fbf4e7999f/overview',
  },
  {
    id: 'supabase',
    name: 'Supabase',
    description: 'Banco PostgreSQL, autenticação e Storage para apps criados pelo S.O.K.',
    savesTarget: 'Supabase Project & Storage',
    officialAuthUrl: 'https://supabase.com/dashboard/account/tokens',
    requiresVaultSecret: 'SUPABASE_URL',
  },
  {
    id: 'openai',
    name: 'OpenAI',
    description: 'Conecta modelos ChatGPT/GPT na fusão inteligente do S.O.K.',
    savesTarget: 'Motor ChatGPT no S.O.K',
    officialAuthUrl: 'https://platform.openai.com/api-keys',
    requiresVaultSecret: 'OPENAI_API_KEY',
  },
  {
    id: 'whatsapp',
    name: 'WhatsApp',
    description: 'Envia criações, links publicados e avisos do K-AI diretamente para o WhatsApp.',
    savesTarget: 'WhatsApp / Meta Developers',
    officialAuthUrl: 'https://developers.facebook.com/apps/',
    requiresVaultSecret: 'META_APP_TOKEN',
  },
  {
    id: 'instagram',
    name: 'Instagram',
    description: 'Integrações oficiais de mídia e publicações no Instagram via Meta.',
    savesTarget: 'Instagram Apps Autorizados',
    officialAuthUrl: 'https://www.instagram.com/accounts/manage_access/',
  },
  {
    id: 'youtube',
    name: 'YouTube',
    description: 'Gerencia roteiros, vídeos e integrações no YouTube Studio.',
    savesTarget: 'YouTube Studio & Canal',
    officialAuthUrl: 'https://studio.youtube.com/',
  },
  {
    id: 'notion',
    name: 'Notion',
    description: 'Salva documentos, notas, projetos e bases de conhecimento no Notion.',
    savesTarget: 'Notion Workspace Integrations',
    officialAuthUrl: 'https://www.notion.so/profile/integrations',
  },
  {
    id: 'vercel',
    name: 'Vercel',
    description: 'Deploy automático e hospedagem instantânea para o K-AI APP e sites.',
    savesTarget: 'Vercel Projects & Deploy',
    officialAuthUrl: 'https://vercel.com/account/tokens',
  },
  {
    id: 'paypal',
    name: 'PayPal',
    description: 'Receba pagamentos, gere links PayPal.me e adicione botões Checkout PayPal reais em lojas e apps.',
    savesTarget: 'PayPal Checkout & PayPal.me',
    officialAuthUrl: 'https://developer.paypal.com/dashboard/applications/live',
    requiresVaultSecret: 'PAYPAL_CLIENT_ID',
  },
];

export function buildPayPalMeUrl(params: {
  handle: string;
  amount?: string;
  currency?: string;
}): string {
  const cleanHandle = params.handle
    .trim()
    .replace(/^https?:\/\/(?:www\.)?paypal\.me\//i, '')
    .replace(/^@/, '')
    .replace(/[^a-zA-Z0-9._-]/g, '');
  if (!cleanHandle) return '';
  const numericAmount = (params.amount || '').replace(',', '.').replace(/[^0-9.]/g, '');
  const currency = (params.currency || 'BRL').toUpperCase();
  return numericAmount
    ? `https://www.paypal.com/paypalme/${encodeURIComponent(cleanHandle)}/${numericAmount}${currency}`
    : `https://www.paypal.com/paypalme/${encodeURIComponent(cleanHandle)}`;
}

export function buildPayPalCheckoutHtmlSnippet(params: {
  handle: string;
  clientId?: string;
  itemTitle?: string;
  amount?: string;
  currency?: string;
}): string {
  const payUrl = buildPayPalMeUrl({
    handle: params.handle || 'SuaContaPayPal',
    amount: params.amount || '49.90',
    currency: params.currency || 'BRL',
  });
  const safeTitle = (params.itemTitle || 'Produto S.O.K / KORVIL').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const safeCurrency = (params.currency || 'BRL').toUpperCase();
  const safeAmount = ((params.amount || '49.90').replace(',', '.').replace(/[^0-9.]/g, '') || '49.90');
  const cleanClientId = (params.clientId || '').trim();

  if (cleanClientId) {
    return `<!doctype html>
<html lang="pt-BR">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>Checkout PayPal · ${safeTitle}</title>
  <script src="https://www.paypal.com/sdk/js?client-id=${encodeURIComponent(cleanClientId)}&currency=${encodeURIComponent(safeCurrency)}"></script>
  <style>
    body{font-family:system-ui,-apple-system,sans-serif;background:#090d16;color:#f8fafc;margin:0;padding:24px;display:grid;place-items:center;min-height:100vh}
    .card{max-width:440px;width:100%;background:#111827;border:1px solid #1f2937;border-radius:18px;padding:24px;box-sizing:border-box}
    .price{font-size:28px;font-weight:700;color:#38bdf8;margin:8px 0 18px}
    .fallback{display:inline-block;margin-top:12px;color:#93c5fd;font-size:13px;text-decoration:none}
  </style>
</head>
<body>
  <div class="card">
    <h1 style="margin:0;font-size:20px">${safeTitle}</h1>
    <div class="price">${safeCurrency} ${safeAmount}</div>
    <div id="paypal-button-container"></div>
    <div id="paypal-status" style="margin-top:12px;font-size:13px;color:#34d399"></div>
    ${payUrl ? `<a class="fallback" href="${payUrl}" target="_blank" rel="noopener noreferrer">Ou pagar via PayPal.me direto</a>` : ''}
  </div>
  <script>
    if (window.paypal) {
      window.paypal.Buttons({
        createOrder: function(_, actions) {
          return actions.order.create({
            purchase_units: [{ description: ${JSON.stringify(safeTitle)}, amount: { value: ${JSON.stringify(safeAmount)} } }]
          });
        },
        onApprove: function(_, actions) {
          return actions.order.capture().then(function(details) {
            document.getElementById('paypal-status').textContent = 'Pagamento aprovado para ' + (details.payer && details.payer.name ? details.payer.name.given_name : 'cliente') + '!';
          });
        }
      }).render('#paypal-button-container');
    }
  </script>
</body>
</html>`;
  }

  return `<!doctype html>
<html lang="pt-BR">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>Pagamento PayPal · ${safeTitle}</title>
  <style>
    body{font-family:system-ui,-apple-system,sans-serif;background:#090d16;color:#f8fafc;margin:0;padding:24px;display:grid;place-items:center;min-height:100vh}
    .card{max-width:420px;width:100%;background:#111827;border:1px solid #1f2937;border-radius:18px;padding:24px;box-sizing:border-box}
    .price{font-size:28px;font-weight:700;color:#38bdf8;margin:8px 0 18px}
    .btn{display:block;text-align:center;padding:13px 18px;border-radius:12px;background:#0070ba;color:#fff;font-weight:700;text-decoration:none}
  </style>
</head>
<body>
  <div class="card">
    <h1 style="margin:0;font-size:20px">${safeTitle}</h1>
    <div class="price">${safeCurrency} ${safeAmount}</div>
    <a class="btn" href="${payUrl || 'https://www.paypal.com/'}" target="_blank" rel="noopener noreferrer">Pagar com PayPal</a>
  </div>
</body>
</html>`;
}

const CONNECTORS_STORAGE_KEY = 'sok_connectors_state_v1';

export function createDefaultConnectorStates(): SokConnectorState[] {
  return SOK_CONNECTORS.map((c) => ({
    id: c.id,
    connected: false,
  }));
}

export function loadConnectorStates(): SokConnectorState[] {
  try {
    const raw = localStorage.getItem(CONNECTORS_STORAGE_KEY);
    if (!raw) return createDefaultConnectorStates();
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return createDefaultConnectorStates();

    const byId = new Map<SokConnectorId, SokConnectorState>();
    for (const item of parsed) {
      if (item && typeof item === 'object' && 'id' in item) {
        const rec = item as Partial<SokConnectorState>;
        if (typeof rec.id === 'string' && SOK_CONNECTORS.some((d) => d.id === rec.id)) {
          byId.set(rec.id as SokConnectorId, {
            id: rec.id as SokConnectorId,
            connected: Boolean(rec.connected),
            connectedAt: typeof rec.connectedAt === 'number' ? rec.connectedAt : undefined,
            accountLabel:
              typeof rec.accountLabel === 'string' ? rec.accountLabel.slice(0, 120) : undefined,
          });
        }
      }
    }

    return SOK_CONNECTORS.map(
      (def) => byId.get(def.id) || { id: def.id, connected: false }
    );
  } catch {
    return createDefaultConnectorStates();
  }
}

export function saveConnectorStates(states: SokConnectorState[]): void {
  try {
    // Strictly persist only safe connection flags & display labels (never passwords/tokens)
    const sanitized: SokConnectorState[] = SOK_CONNECTORS.map((def) => {
      const found = states.find((s) => s.id === def.id);
      return {
        id: def.id,
        connected: Boolean(found?.connected),
        ...(found?.connected && found?.connectedAt ? { connectedAt: found.connectedAt } : {}),
        ...(found?.connected && found?.accountLabel
          ? { accountLabel: found.accountLabel.slice(0, 120) }
          : {}),
      };
    });
    localStorage.setItem(CONNECTORS_STORAGE_KEY, JSON.stringify(sanitized));
  } catch {
    // Ignore storage quota errors
  }
}

export function isConnectorConnected(
  states: SokConnectorState[],
  id: SokConnectorId
): boolean {
  return Boolean(states.find((s) => s.id === id)?.connected);
}

export function getConnectorDefinition(id: SokConnectorId): SokConnectorDefinition {
  return SOK_CONNECTORS.find((c) => c.id === id) || SOK_CONNECTORS[0];
}
