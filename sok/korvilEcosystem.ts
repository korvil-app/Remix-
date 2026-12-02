import type { KorvilAppId } from './types.ts';

export interface KorvilAppDescriptor {
  id: KorvilAppId;
  name: string;
  role: string;
  capabilities: string[];
}

export const KORVIL_ECOSYSTEM_APPS: KorvilAppDescriptor[] = [
  {
    id: 'k-ai-app',
    name: 'K-AI APP',
    role: 'Assistente pessoal e estúdio criativo conectado ao cérebro S.O.K',
    capabilities: ['Chat multimodal', 'Voz Jarvis/Alexa', 'Criação ao vivo', 'Busca Web'],
  },
  {
    id: 'k-onversa',
    name: 'K-ONVERSA',
    role: 'Central de mensagens, recados e comunicação KORVIL',
    capabilities: ['Enviar recados', 'Resumir conversas', 'Organizar contatos'],
  },
  {
    id: 'k-tp',
    name: 'K-TP',
    role: 'Módulo de transporte, entregas, rotas e operação logística KORVIL',
    capabilities: ['Painel de rotas', 'Controle de viagens', 'Checklists operacionais'],
  },
  {
    id: 'korvil-loja',
    name: 'KORVIL LOJA',
    role: 'Loja digital, catálogo de produtos, estoque e pedidos KORVIL',
    capabilities: ['Vitrine de loja', 'Carrinho e pedidos', 'Gestão de estoque'],
  },
];

export function detectKorvilEcosystemCommand(prompt: string): {
  app: KorvilAppId;
  command: string;
  status: string;
} | null {
  const lower = prompt.toLowerCase();
  if (lower.includes('k-onversa') || lower.includes('konversa')) {
    return {
      app: 'k-onversa',
      command: prompt.trim().slice(0, 120),
      status: 'Conectado ao módulo K-ONVERSA via barramento S.O.K',
    };
  }
  if (lower.includes('k-tp') || lower.includes('ktp')) {
    return {
      app: 'k-tp',
      command: prompt.trim().slice(0, 120),
      status: 'Conectado ao módulo K-TP via barramento S.O.K',
    };
  }
  if (lower.includes('korvil loja') || lower.includes('loja korvil')) {
    return {
      app: 'korvil-loja',
      command: prompt.trim().slice(0, 120),
      status: 'Conectado à KORVIL LOJA via barramento S.O.K',
    };
  }
  return null;
}
