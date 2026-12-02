import type {
  SokConversation,
  SokCreation,
  SokFolder,
  SokMemoryItem,
  SokMessage,
  SokReminder,
} from '../../sok/types';

export function isNotificationSupported(): boolean {
  return typeof window !== 'undefined' && 'Notification' in window;
}

export async function requestSokNotificationPermission(): Promise<NotificationPermission | 'unsupported'> {
  if (!isNotificationSupported()) return 'unsupported';
  if (Notification.permission === 'granted') return 'granted';
  try {
    return await Notification.requestPermission();
  } catch {
    return Notification.permission;
  }
}

export function sendSokNotification(title: string, body: string): boolean {
  if (!isNotificationSupported() || Notification.permission !== 'granted') {
    return false;
  }
  try {
    new Notification(title, {
      body: body.slice(0, 180),
      icon: '/src/assets/images/sok_emblem_icon_1795740511535.jpg',
    });
    return true;
  } catch {
    return false;
  }
}

export function shareToWhatsApp(title: string, content: string): void {
  const snippet = content.trim().slice(0, 1200);
  const message = `*S.O.K · K-AI* — ${title}\n\n${snippet}`;
  const url = `https://wa.me/?text=${encodeURIComponent(message)}`;
  const a = document.createElement('a');
  a.href = url;
  a.target = '_blank';
  a.rel = 'noopener noreferrer';
  a.click();
}

export function exportToGoogleDrivePackage(
  title: string,
  content: string,
  filename: string
): void {
  const safeName = filename.replace(/[^a-z0-9._-]/gi, '_').toLowerCase() || 'sok_arquivo.txt';
  const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
  const blobUrl = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = blobUrl;
  a.download = safeName;
  a.click();
  URL.revokeObjectURL(blobUrl);

  // Opens Drive upload page in a clean tab without requiring mandatory Google login inside S.O.K
  const driveLink = document.createElement('a');
  driveLink.href = 'https://drive.google.com/drive/my-drive';
  driveLink.target = '_blank';
  driveLink.rel = 'noopener noreferrer';
  driveLink.title = `Enviar ${title} para o Google Drive`;
  driveLink.click();
}

export interface SokSyncPackage {
  version: 1;
  system: 'S.O.K';
  exportedAt: number;
  folders: SokFolder[];
  conversations: SokConversation[];
  messagesByConv: Record<string, SokMessage[]>;
  creations: SokCreation[];
  memoryItems: SokMemoryItem[];
  reminders: SokReminder[];
}

export function buildSyncPackageJson(payload: Omit<SokSyncPackage, 'version' | 'system' | 'exportedAt'>): string {
  const pkg: SokSyncPackage = {
    version: 1,
    system: 'S.O.K',
    exportedAt: Date.now(),
    ...payload,
  };
  return JSON.stringify(pkg, null, 2);
}

export function parseSyncPackageJson(raw: string): SokSyncPackage {
  const parsed = JSON.parse(raw) as Partial<SokSyncPackage>;
  if (!parsed || parsed.system !== 'S.O.K' || !Array.isArray(parsed.conversations)) {
    throw new Error('Arquivo de sincronização S.O.K inválido.');
  }
  return {
    version: 1,
    system: 'S.O.K',
    exportedAt: typeof parsed.exportedAt === 'number' ? parsed.exportedAt : Date.now(),
    folders: Array.isArray(parsed.folders) ? parsed.folders : [],
    conversations: parsed.conversations,
    messagesByConv:
      parsed.messagesByConv && typeof parsed.messagesByConv === 'object'
        ? parsed.messagesByConv
        : {},
    creations: Array.isArray(parsed.creations) ? parsed.creations : [],
    memoryItems: Array.isArray(parsed.memoryItems) ? parsed.memoryItems : [],
    reminders: Array.isArray(parsed.reminders) ? parsed.reminders : [],
  };
}
