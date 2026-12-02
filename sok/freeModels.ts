export interface FreeModelNode {
  id: string;
  name: string;
  provider: string;
  role: string;
  alwaysOnFree: boolean;
}

export const SOK_FUSION_MODELS: FreeModelNode[] = [
  {
    id: 'pollinations-base',
    name: 'Pollinations Base (OpenAI / Flux)',
    provider: 'Pollinations Direct',
    role: 'Base gratuita sempre ligada para texto, código, sites e imagens sem chave',
    alwaysOnFree: true,
  },
  {
    id: 'meta-llama-free',
    name: 'Meta AI / Llama 3',
    provider: 'Pollinations Llama + Groq',
    role: 'Velocidade e raciocínio aberto de alta precisão',
    alwaysOnFree: true,
  },
  {
    id: 'gemini-free',
    name: 'Gemini Intelligence (Hydrogen / Flash Lite / Live)',
    provider: 'Google GenAI',
    role: 'Pesquisa Google em tempo real, multimodal, voz e transcrição fiel',
    alwaysOnFree: false,
  },
  {
    id: 'groq-free',
    name: 'Groq LPU (Llama 3.3 70B)',
    provider: 'Groq Cloud',
    role: 'Inferência ultrarrápida para geração complexa de projetos',
    alwaysOnFree: false,
  },
  {
    id: 'kimi-free',
    name: 'Kimi (Moonshot AI · Contexto Longo)',
    provider: 'Moonshot + Pollinations Reasoning',
    role: 'Leitura profunda, planejamento longo e síntese de código completo',
    alwaysOnFree: false,
  },
  {
    id: 'chatgpt-fusion',
    name: 'ChatGPT / OpenAI Fusion',
    provider: 'Pollinations OpenAI + API',
    role: 'Estruturação de código, slides, documentos e apps completos',
    alwaysOnFree: true,
  },
];

export function selectPollinationsModelAlias(
  preference: string,
  mode: string
): 'openai' | 'llama' | 'mistral' | 'searchgpt' {
  if (preference === 'meta') return 'llama';
  if (preference === 'kimi') return 'mistral';
  if (preference === 'chatgpt') return 'openai';
  if (mode === 'search' || mode === 'browse') return 'searchgpt';
  if (mode === 'code' || mode === 'site' || mode === 'app' || mode === 'game3d') return 'openai';
  return 'openai';
}
