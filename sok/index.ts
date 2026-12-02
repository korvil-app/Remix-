export * from './types.ts';
export * from './systemPrompt.ts';
export * from './pollinations.ts';
export * from './builders.ts';
export * from './memory.ts';
export * from './korvilEcosystem.ts';
export * from './freeModels.ts';
export * from './studioEngine.ts';
export * from './gcmConfig.ts';
export * from './connectors.ts';
export * from './repoBridge.ts';
export * from './agentsCore.ts';
export * from './voiceCommands.ts';
export * from './scannerCore.ts';
export * from './androidProject.ts';
export * from './trinityEngine.ts';
export * from './programmingDictionary.ts';
export * from './labEngine.ts';

export const SOK_SYSTEM_MODULES = [
  { id: 'core', name: 'Núcleo Híbrido Unificado (Pollinations + Gemini + Groq + ChatGPT + Meta AI)', status: 'active' },
  { id: 'hidden-studio', name: 'Estúdio Autônomo Oculto (Sites, Apps, Lojas, 3D, Slides, Planilhas, PDF)', status: 'active' },
  { id: 'search', name: 'Navegador Web & Pesquisa Google em Tempo Real', status: 'active' },
  { id: 'image', name: 'Estúdio de Imagem Instantânea (Flux)', status: 'active' },
  { id: 'video', name: 'Estúdio de Animação 60fps & Vídeo WebM', status: 'active' },
  { id: 'music', name: 'Estúdio Musical Web Audio & Exportação WAV', status: 'active' },
  { id: 'voice', name: 'Jarvis / Alexa (Wake Word "Kai", 3 Bips, Transcrição Fiel e Voz ao Vivo)', status: 'active' },
  { id: 'gcm', name: 'GCM — Gestos de Controle por Mão (Câmera Frontal Oculta + Ponteiro + Flap)', status: 'active' },
  { id: 'vault-commit', name: 'Cofre do Criador & Auto-Commit GitHub (SOK_REPO_TOKEN)', status: 'active' },
  { id: 'memory', name: 'Memória Persistente & Aprendizado Contínuo', status: 'active' },
  { id: 'korvil', name: 'Controlador KORVIL (K-AI APP, K-ONVERSA, K-TP, KORVIL LOJA)', status: 'active' },
] as const;
