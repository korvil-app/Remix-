import { selectPollinationsModelAlias } from './freeModels.ts';
import { buildSokSystemInstruction } from './systemPrompt.ts';
import type { SokMode } from './types.ts';

export function buildPollinationsImageUrl(prompt: string, seed?: number): string {
  const cleanPrompt = prompt.trim().slice(0, 700);
  const s = seed ?? Math.floor(Math.random() * 999999);
  const params = new URLSearchParams({
    width: '1024',
    height: '1024',
    nologo: 'true',
    seed: String(s),
    model: 'flux',
  });
  return `https://image.pollinations.ai/prompt/${encodeURIComponent(cleanPrompt)}?${params.toString()}`;
}

export async function queryPollinationsText(
  prompt: string,
  mode: SokMode,
  history: Array<{ role: 'user' | 'assistant'; text: string }> = [],
  options?: {
    modelAlias?: 'openai' | 'llama' | 'mistral' | 'searchgpt';
    memoryContext?: string[];
    resumeContext?: string;
    preference?: string;
  }
): Promise<string> {
  const systemInstruction = buildSokSystemInstruction(
    mode,
    options?.memoryContext ?? [],
    options?.resumeContext
  );
  const model =
    options?.modelAlias || selectPollinationsModelAlias(options?.preference || 'hybrid', mode);

  const messages = [
    { role: 'system', content: systemInstruction },
    ...history.slice(-8).map((m) => ({ role: m.role, content: m.text })),
    { role: 'user', content: prompt },
  ];

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 38000);

  try {
    const response = await fetch('https://text.pollinations.ai/', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        messages,
        model,
        seed: 42,
        jsonMode: false,
      }),
      signal: controller.signal,
    });

    if (!response.ok) {
      throw new Error(`Pollinations (${model}) respondeu com status ${response.status}`);
    }

    const text = await response.text();
    if (!text.trim()) {
      throw new Error('Pollinations retornou resposta vazia.');
    }
    return text.trim();
  } finally {
    clearTimeout(timer);
  }
}

export async function queryPollinationsVision(
  frames: Array<{ mimeType: string; dataBase64: string }>,
  prompt: string,
  options?: { apiKey?: string }
): Promise<{ text: string; endpoint: string }> {
  const cleanFrames = frames.slice(0, 4).filter((f) => Boolean(f.dataBase64));
  if (cleanFrames.length === 0) {
    throw new Error('Nenhuma imagem recebida para leitura visual.');
  }

  const contentParts: Array<
    | { type: 'text'; text: string }
    | { type: 'image_url'; image_url: { url: string } }
  > = [
    { type: 'text', text: prompt },
    ...cleanFrames.map((f) => ({
      type: 'image_url' as const,
      image_url: {
        url: `data:${f.mimeType || 'image/jpeg'};base64,${f.dataBase64}`,
      },
    })),
  ];

  const isInvalidPollinationsText = (txt: string) => {
    const lower = txt.toLowerCase();
    return (
      !txt.trim() ||
      lower.includes('free limit reached') ||
      lower.includes('valid api key is required') ||
      lower.includes('does not support image input')
    );
  };

  // Attempt 1: gen.pollinations.ai OpenAI-compatible vision endpoint (when key exists or open)
  if (options?.apiKey) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 32000);
    try {
      const res = await fetch('https://gen.pollinations.ai/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${options.apiKey}`,
        },
        body: JSON.stringify({
          model: 'openai',
          messages: [{ role: 'user', content: contentParts }],
        }),
        signal: controller.signal,
      });
      if (res.ok) {
        const json = (await res.json()) as {
          choices?: Array<{ message?: { content?: string } }>;
        };
        const out = json.choices?.[0]?.message?.content?.trim() || '';
        if (!isInvalidPollinationsText(out)) {
          return { text: out, endpoint: 'gen.pollinations.ai' };
        }
      }
    } catch {
      // Proceed to direct text.pollinations.ai multimodal endpoint
    } finally {
      clearTimeout(timer);
    }
  }

  // Attempt 2: Direct text.pollinations.ai zero-key multimodal endpoint
  const controller2 = new AbortController();
  const timer2 = setTimeout(() => controller2.abort(), 32000);
  try {
    const res2 = await fetch('https://text.pollinations.ai/', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: 'openai-large',
        messages: [{ role: 'user', content: contentParts }],
        seed: 42,
      }),
      signal: controller2.signal,
    });
    const raw = await res2.text();
    if (res2.ok && !isInvalidPollinationsText(raw)) {
      return { text: raw.trim(), endpoint: 'text.pollinations.ai' };
    }
    throw new Error(`Pollinations Visão indisponível no momento (${res2.status}).`);
  } finally {
    clearTimeout(timer2);
  }
}

