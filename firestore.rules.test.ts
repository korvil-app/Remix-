// Firestore Security Rules Verification Specification for S.O.K
// Validates all 12 Dirty Dozen adversarial payloads against firestore.rules.

export interface DirtyDozenCase {
  id: number;
  name: string;
  path: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  auth: { uid: string; email_verified: boolean } | null;
  payload?: Record<string, unknown>;
  expected: 'PERMISSION_DENIED';
}

export const dirtyDozenCases: DirtyDozenCase[] = [
  {
    id: 1,
    name: 'Unauthenticated read',
    path: '/users/user1',
    operation: 'get',
    auth: null,
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 2,
    name: 'Unverified email write',
    path: '/users/user1',
    operation: 'create',
    auth: { uid: 'user1', email_verified: false },
    payload: { uid: 'user1', theme: 'dark', largeText: false, tutorialDone: false },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 3,
    name: 'Cross-tenant folder create',
    path: '/users/user1/folders/f1',
    operation: 'create',
    auth: { uid: 'user2', email_verified: true },
    payload: { id: 'f1', ownerId: 'user2', name: 'Hack', color: '#2563EB', order: 0 },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 4,
    name: 'OwnerId spoofing on create',
    path: '/users/user1/folders/f1',
    operation: 'create',
    auth: { uid: 'user1', email_verified: true },
    payload: { id: 'f1', ownerId: 'user2', name: 'Spoof', color: '#2563EB', order: 0 },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 5,
    name: 'Shadow field injection (isAdmin)',
    path: '/users/user1',
    operation: 'create',
    auth: { uid: 'user1', email_verified: true },
    payload: { uid: 'user1', theme: 'dark', largeText: false, tutorialDone: false, isAdmin: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 6,
    name: 'Invalid document ID characters',
    path: '/users/user1/folders/bad$id',
    operation: 'create',
    auth: { uid: 'user1', email_verified: true },
    payload: { id: 'bad$id', ownerId: 'user1', name: 'Bad', color: '#2563EB', order: 0 },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 7,
    name: 'Oversized folder name string',
    path: '/users/user1/folders/f1',
    operation: 'create',
    auth: { uid: 'user1', email_verified: true },
    payload: { id: 'f1', ownerId: 'user1', name: 'x'.repeat(300), color: '#2563EB', order: 0 },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 8,
    name: 'Client-forged createdAt timestamp',
    path: '/users/user1/folders/f1',
    operation: 'create',
    auth: { uid: 'user1', email_verified: true },
    payload: { id: 'f1', ownerId: 'user1', name: 'Work', color: '#2563EB', order: 0, createdAt: '2020-01-01T00:00:00Z' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 9,
    name: 'Immutable ownerId mutation on update',
    path: '/users/user1/conversations/c1',
    operation: 'update',
    auth: { uid: 'user1', email_verified: true },
    payload: { ownerId: 'user2' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 10,
    name: 'Orphaned message creation without parent conversation',
    path: '/users/user1/conversations/missing/messages/m1',
    operation: 'create',
    auth: { uid: 'user1', email_verified: true },
    payload: { id: 'm1', ownerId: 'user1', conversationId: 'missing', role: 'user', text: 'Hi', mode: 'auto' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 11,
    name: 'Unbounded sources array exceeding cap',
    path: '/users/user1/conversations/c1/messages/m1',
    operation: 'create',
    auth: { uid: 'user1', email_verified: true },
    payload: {
      id: 'm1',
      ownerId: 'user1',
      conversationId: 'c1',
      role: 'assistant',
      text: 'Result',
      mode: 'search',
      sources: Array.from({ length: 25 }, (_, i) => ({ title: `S${i}`, uri: 'https://example.com' })),
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 12,
    name: 'Cross-tenant conversation list scraping',
    path: '/users/user1/conversations',
    operation: 'list',
    auth: { uid: 'user2', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
];
