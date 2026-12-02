import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  getFirestore,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  type Unsubscribe,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import type {
  SokBlogPost,
  SokConversation,
  SokCreation,
  SokFolder,
  SokMessage,
  SokUserProfileData,
  SokUserSettings,
} from '../../sok/types';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Verifique a configuração do Firebase: cliente offline.');
    }
  }
}

void testConnection();

export function sanitizeFirestoreId(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  return cleaned || `id_${Date.now()}`;
}

export function subscribeAuth(callback: (user: User | null) => void): Unsubscribe {
  return onAuthStateChanged(auth, callback);
}

export async function signInWithGoogle(): Promise<User> {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  const cred = await signInWithPopup(auth, provider);
  return cred.user;
}

export async function signOutFirebase(): Promise<void> {
  await signOut(auth);
}

export async function ensureUserProfile(
  user: User,
  defaults: SokUserSettings
): Promise<SokUserSettings | null> {
  const uid = sanitizeFirestoreId(user.uid);
  const userRef = doc(db, 'users', uid);
  const path = `users/${uid}`;
  try {
    const snap = await getDoc(userRef);
    if (!snap.exists()) {
      await setDoc(userRef, {
        uid,
        ...(user.email ? { email: user.email.slice(0, 256) } : {}),
        ...(user.displayName ? { displayName: user.displayName.slice(0, 120) } : {}),
        theme: defaults.theme,
        largeText: defaults.largeText,
        tutorialDone: defaults.tutorialDone,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return null;
    }
    const data = snap.data();
    return {
      ...defaults,
      theme: data.theme === 'light' ? 'light' : 'dark',
      largeText: Boolean(data.largeText),
      tutorialDone: Boolean(data.tutorialDone),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function saveUserSettingsToCloud(
  userId: string,
  settings: Pick<SokUserSettings, 'theme' | 'largeText' | 'tutorialDone'>
): Promise<void> {
  const uid = sanitizeFirestoreId(userId);
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      theme: settings.theme,
      largeText: settings.largeText,
      tutorialDone: settings.tutorialDone,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function loadUserProfileData(userId: string): Promise<SokUserProfileData | null> {
  const uid = sanitizeFirestoreId(userId);
  const path = `users/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    if (!snap.exists()) return null;
    const data = snap.data();
    return {
      displayName: typeof data.displayName === 'string' ? data.displayName : 'Criador Korvil',
      email: typeof data.email === 'string' ? data.email : undefined,
      bio:
        typeof data.bio === 'string'
          ? data.bio
          : 'Construindo projetos e automações inteligentes com o S.O.K e a K-AI.',
      blogTitle: typeof data.blogTitle === 'string' ? data.blogTitle : 'Blog Korvil · S.O.K',
      roleLabel: typeof data.roleLabel === 'string' ? data.roleLabel : 'Criador & Arquiteto S.O.K',
      websiteUrl:
        typeof data.websiteUrl === 'string'
          ? data.websiteUrl
          : 'https://korvil-app.github.io/kai-app/',
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveUserProfileToCloud(
  userId: string,
  profile: SokUserProfileData
): Promise<void> {
  const uid = sanitizeFirestoreId(userId);
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      displayName: (profile.displayName || 'Criador Korvil').slice(0, 120),
      bio: (profile.bio || '').slice(0, 400),
      blogTitle: (profile.blogTitle || 'Blog Korvil').slice(0, 120),
      roleLabel: (profile.roleLabel || 'Criador').slice(0, 100),
      websiteUrl: (profile.websiteUrl || '').slice(0, 300),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function saveBlogPostToCloud(
  userId: string,
  post: SokBlogPost,
  isNew: boolean
): Promise<void> {
  const uid = sanitizeFirestoreId(userId);
  const pid = sanitizeFirestoreId(post.id);
  const path = `users/${uid}/blogPosts/${pid}`;
  try {
    if (isNew) {
      await setDoc(doc(db, 'users', uid, 'blogPosts', pid), {
        id: pid,
        ownerId: uid,
        title: (post.title || 'Publicação S.O.K').slice(0, 160),
        summary: (post.summary || '').slice(0, 400),
        content: (post.content || 'Conteúdo da publicação').slice(0, 40000),
        category: (post.category || 'Geral').slice(0, 60),
        published: Boolean(post.published),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(doc(db, 'users', uid, 'blogPosts', pid), {
        title: (post.title || 'Publicação S.O.K').slice(0, 160),
        summary: (post.summary || '').slice(0, 400),
        content: (post.content || 'Conteúdo da publicação').slice(0, 40000),
        category: (post.category || 'Geral').slice(0, 60),
        published: Boolean(post.published),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function deleteBlogPostFromCloud(userId: string, postId: string): Promise<void> {
  const uid = sanitizeFirestoreId(userId);
  const pid = sanitizeFirestoreId(postId);
  const path = `users/${uid}/blogPosts/${pid}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'blogPosts', pid));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export function subscribeUserBlogPosts(
  userId: string,
  onData: (posts: SokBlogPost[]) => void
): Unsubscribe {
  const uid = sanitizeFirestoreId(userId);
  const path = `users/${uid}/blogPosts`;
  const q = query(collection(db, 'users', uid, 'blogPosts'), orderBy('updatedAt', 'desc'));
  return onSnapshot(
    q,
    (snap) => {
      const items: SokBlogPost[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          id: data.id || d.id,
          ownerId: data.ownerId || uid,
          title: data.title || 'Post sem título',
          summary: data.summary || '',
          content: data.content || '',
          category: data.category || 'Geral',
          published: Boolean(data.published),
          createdAt: data.createdAt?.toMillis?.() ?? Date.now(),
          updatedAt: data.updatedAt?.toMillis?.() ?? Date.now(),
        };
      });
      onData(items);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export async function saveFolderToCloud(userId: string, folder: SokFolder): Promise<void> {
  const uid = sanitizeFirestoreId(userId);
  const fid = sanitizeFirestoreId(folder.id);
  const path = `users/${uid}/folders/${fid}`;
  try {
    await setDoc(doc(db, 'users', uid, 'folders', fid), {
      id: fid,
      ownerId: uid,
      name: folder.name.slice(0, 80) || 'Pasta',
      color: folder.color.slice(0, 32) || '#2563EB',
      order: Number(folder.order) || 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function saveConversationToCloud(
  userId: string,
  conv: SokConversation,
  isNew: boolean
): Promise<void> {
  const uid = sanitizeFirestoreId(userId);
  const cid = sanitizeFirestoreId(conv.id);
  const fid = sanitizeFirestoreId(conv.folderId);
  const path = `users/${uid}/conversations/${cid}`;
  try {
    if (isNew) {
      await setDoc(doc(db, 'users', uid, 'conversations', cid), {
        id: cid,
        ownerId: uid,
        folderId: fid,
        title: conv.title.slice(0, 160) || 'Nova conversa',
        preview: conv.preview.slice(0, 300),
        mode: conv.mode,
        pinned: Boolean(conv.pinned),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(doc(db, 'users', uid, 'conversations', cid), {
        folderId: fid,
        title: conv.title.slice(0, 160) || 'Nova conversa',
        preview: conv.preview.slice(0, 300),
        mode: conv.mode,
        pinned: Boolean(conv.pinned),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function deleteConversationFromCloud(
  userId: string,
  conversationId: string
): Promise<void> {
  const uid = sanitizeFirestoreId(userId);
  const cid = sanitizeFirestoreId(conversationId);
  const path = `users/${uid}/conversations/${cid}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'conversations', cid));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function saveMessageToCloud(
  userId: string,
  message: SokMessage
): Promise<void> {
  const uid = sanitizeFirestoreId(userId);
  const cid = sanitizeFirestoreId(message.conversationId);
  const mid = sanitizeFirestoreId(message.id);
  const path = `users/${uid}/conversations/${cid}/messages/${mid}`;
  const cleanSources = (message.sources ?? [])
    .filter((s) => s.uri && s.title)
    .slice(0, 15)
    .map((s) => ({
      title: s.title.slice(0, 200),
      uri: s.uri.slice(0, 1000),
    }));

  try {
    await setDoc(doc(db, 'users', uid, 'conversations', cid, 'messages', mid), {
      id: mid,
      ownerId: uid,
      conversationId: cid,
      role: message.role,
      text: message.text.slice(0, 60000),
      mode: message.mode,
      ...(message.engine ? { engine: message.engine.slice(0, 64) } : {}),
      ...(message.creationId ? { creationId: sanitizeFirestoreId(message.creationId) } : {}),
      ...(message.attachmentName ? { attachmentName: message.attachmentName.slice(0, 160) } : {}),
      ...(cleanSources.length > 0 ? { sources: cleanSources } : {}),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function saveCreationToCloud(
  userId: string,
  creation: SokCreation
): Promise<void> {
  const uid = sanitizeFirestoreId(userId);
  const crid = sanitizeFirestoreId(creation.id);
  const cid = sanitizeFirestoreId(creation.conversationId);
  const fid = sanitizeFirestoreId(creation.folderId);
  const path = `users/${uid}/creations/${crid}`;
  const safeMediaUrl =
    creation.mediaUrl && creation.mediaUrl.length <= 4000 ? creation.mediaUrl : undefined;

  try {
    await setDoc(doc(db, 'users', uid, 'creations', crid), {
      id: crid,
      ownerId: uid,
      conversationId: cid,
      folderId: fid,
      type: creation.type,
      title: creation.title.slice(0, 160) || 'Criação S.O.K',
      prompt: creation.prompt.slice(0, 4000),
      ...(creation.code ? { code: creation.code.slice(0, 200000) } : {}),
      ...(creation.language ? { language: creation.language.slice(0, 40) } : {}),
      ...(safeMediaUrl ? { mediaUrl: safeMediaUrl } : {}),
      ...(typeof creation.published === 'boolean' ? { published: creation.published } : {}),
      ...(creation.repoPath ? { repoPath: creation.repoPath.slice(0, 260) } : {}),
      ...(creation.repoCommitUrl ? { repoCommitUrl: creation.repoCommitUrl.slice(0, 500) } : {}),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function publishCreationInCloud(
  userId: string,
  creationId: string,
  published: boolean,
  repoPath?: string,
  repoCommitUrl?: string
): Promise<void> {
  const uid = sanitizeFirestoreId(userId);
  const crid = sanitizeFirestoreId(creationId);
  const path = `users/${uid}/creations/${crid}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'creations', crid), {
      published,
      ...(repoPath ? { repoPath: repoPath.slice(0, 260) } : {}),
      ...(repoCommitUrl ? { repoCommitUrl: repoCommitUrl.slice(0, 500) } : {}),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function renameFolderInCloud(
  userId: string,
  folderId: string,
  name: string
): Promise<void> {
  const uid = sanitizeFirestoreId(userId);
  const fid = sanitizeFirestoreId(folderId);
  const path = `users/${uid}/folders/${fid}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'folders', fid), {
      name: name.slice(0, 80) || 'Pasta',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function renameCreationInCloud(
  userId: string,
  creationId: string,
  title: string
): Promise<void> {
  const uid = sanitizeFirestoreId(userId);
  const crid = sanitizeFirestoreId(creationId);
  const path = `users/${uid}/creations/${crid}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'creations', crid), {
      title: title.slice(0, 160) || 'Criação S.O.K',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteCreationFromCloud(
  userId: string,
  creationId: string
): Promise<void> {
  const uid = sanitizeFirestoreId(userId);
  const crid = sanitizeFirestoreId(creationId);
  const path = `users/${uid}/creations/${crid}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'creations', crid));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export function subscribeUserFolders(
  userId: string,
  onData: (folders: SokFolder[]) => void
): Unsubscribe {
  const uid = sanitizeFirestoreId(userId);
  const path = `users/${uid}/folders`;
  const q = query(collection(db, 'users', uid, 'folders'), orderBy('order', 'asc'));
  return onSnapshot(
    q,
    (snap) => {
      const items: SokFolder[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          id: data.id || d.id,
          ownerId: data.ownerId || uid,
          name: data.name || 'Pasta',
          color: data.color || '#2563EB',
          order: Number(data.order) || 0,
          createdAt: data.createdAt?.toMillis?.() ?? Date.now(),
          updatedAt: data.updatedAt?.toMillis?.() ?? Date.now(),
        };
      });
      onData(items);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export function subscribeUserConversations(
  userId: string,
  onData: (conversations: SokConversation[]) => void
): Unsubscribe {
  const uid = sanitizeFirestoreId(userId);
  const path = `users/${uid}/conversations`;
  const q = query(collection(db, 'users', uid, 'conversations'), orderBy('updatedAt', 'desc'));
  return onSnapshot(
    q,
    (snap) => {
      const items: SokConversation[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          id: data.id || d.id,
          ownerId: data.ownerId || uid,
          folderId: data.folderId || 'geral',
          title: data.title || 'Nova conversa',
          preview: data.preview || '',
          mode: data.mode || 'auto',
          pinned: Boolean(data.pinned),
          createdAt: data.createdAt?.toMillis?.() ?? Date.now(),
          updatedAt: data.updatedAt?.toMillis?.() ?? Date.now(),
        };
      });
      onData(items);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export function subscribeConversationMessages(
  userId: string,
  conversationId: string,
  onData: (messages: SokMessage[]) => void
): Unsubscribe {
  const uid = sanitizeFirestoreId(userId);
  const cid = sanitizeFirestoreId(conversationId);
  const path = `users/${uid}/conversations/${cid}/messages`;
  const q = query(
    collection(db, 'users', uid, 'conversations', cid, 'messages'),
    orderBy('createdAt', 'asc')
  );
  return onSnapshot(
    q,
    (snap) => {
      const items: SokMessage[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          id: data.id || d.id,
          ownerId: data.ownerId || uid,
          conversationId: data.conversationId || cid,
          role: data.role === 'user' ? 'user' : 'assistant',
          text: data.text || '',
          mode: data.mode || 'auto',
          engine: data.engine,
          creationId: data.creationId,
          attachmentName: data.attachmentName,
          sources: Array.isArray(data.sources) ? data.sources : undefined,
          createdAt: data.createdAt?.toMillis?.() ?? Date.now(),
        };
      });
      onData(items);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export function subscribeUserCreations(
  userId: string,
  onData: (creations: SokCreation[]) => void
): Unsubscribe {
  const uid = sanitizeFirestoreId(userId);
  const path = `users/${uid}/creations`;
  const q = query(collection(db, 'users', uid, 'creations'), orderBy('updatedAt', 'desc'));
  return onSnapshot(
    q,
    (snap) => {
      const items: SokCreation[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          id: data.id || d.id,
          ownerId: data.ownerId || uid,
          conversationId: data.conversationId || '',
          folderId: data.folderId || 'geral',
          type: data.type || 'code',
          title: data.title || 'Criação S.O.K',
          prompt: data.prompt || '',
          code: data.code,
          language: data.language,
          mediaUrl: data.mediaUrl,
          published: Boolean(data.published),
          repoPath: data.repoPath,
          repoCommitUrl: data.repoCommitUrl,
          createdAt: data.createdAt?.toMillis?.() ?? Date.now(),
          updatedAt: data.updatedAt?.toMillis?.() ?? Date.now(),
        };
      });
      onData(items);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}
