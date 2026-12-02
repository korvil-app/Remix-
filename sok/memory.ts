import type { SokMemoryItem } from './types.ts';

const MEMORY_KEY = 'sok_neural_memory_v1';

export function loadSokMemory(): SokMemoryItem[] {
  try {
    const raw = localStorage.getItem(MEMORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as SokMemoryItem[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveSokMemory(items: SokMemoryItem[]): void {
  try {
    localStorage.setItem(MEMORY_KEY, JSON.stringify(items.slice(0, 60)));
  } catch {
    // Ignore storage limits
  }
}

export function rememberInSok(
  kind: SokMemoryItem['kind'],
  content: string
): SokMemoryItem[] {
  const clean = content.trim().slice(0, 300);
  if (!clean) return loadSokMemory();
  const current = loadSokMemory();
  const exists = current.some(
    (item) => item.content.toLowerCase() === clean.toLowerCase() && item.kind === kind
  );
  if (exists) return current;

  const updated: SokMemoryItem[] = [
    {
      id: `mem_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      kind,
      content: clean,
      updatedAt: Date.now(),
    },
    ...current,
  ].slice(0, 60);
  saveSokMemory(updated);
  return updated;
}

export function deleteSokMemory(id: string): SokMemoryItem[] {
  const next = loadSokMemory().filter((m) => m.id !== id);
  saveSokMemory(next);
  return next;
}

export function formatMemoryForPrompt(items: SokMemoryItem[]): string[] {
  return items.slice(0, 12).map((item) => {
    const prefix =
      item.kind === 'error_avoid'
        ? '[Evitar erro]'
        : item.kind === 'preference'
        ? '[Preferência]'
        : item.kind === 'project'
        ? '[Projeto]'
        : '[Aprendizado]';
    return `${prefix} ${item.content}`;
  });
}
