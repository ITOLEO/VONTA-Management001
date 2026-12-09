import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildProjectAiHistoryStorageKey,
  createEmptyAccountHistory,
  deleteThreadInAccountHistory,
  deriveThreadTitle,
  getActiveThreadMessages,
  readProjectAiAccountHistory,
  resolveProjectAiAccountKey,
  selectThreadInAccountHistory,
  startNewThreadInAccountHistory,
  updateActiveThreadMessages,
  writeProjectAiAccountHistory,
  type ProjectAiStoredMessage,
} from './projectAiHistory';

function createMemoryStorage(): Storage {
  const map = new Map<string, string>();
  return {
    get length() {
      return map.size;
    },
    clear() {
      map.clear();
    },
    getItem(key: string) {
      return map.has(key) ? map.get(key)! : null;
    },
    key(index: number) {
      return Array.from(map.keys())[index] ?? null;
    },
    removeItem(key: string) {
      map.delete(key);
    },
    setItem(key: string, value: string) {
      map.set(key, value);
    },
  };
}

function makeMessage(
  id: string,
  role: 'user' | 'assistant',
  text: string,
  createdAt = 1700000000000
): ProjectAiStoredMessage {
  return {
    id,
    role,
    paragraphs: [text],
    createdAt,
  };
}

test('resolveProjectAiAccountKey keeps one unified key per authenticated account across pages and isolates different accounts', () => {
  const accountAOverview = resolveProjectAiAccountKey({
    authUserId: 'user-abc-1',
    authEmail: 'budi@vonta.id',
    demoPersonaId: 'contractor',
    isDemoMode: false,
  });
  const accountADemoVisit = resolveProjectAiAccountKey({
    authUserId: 'user-abc-1',
    authEmail: 'budi@vonta.id',
    demoPersonaId: 'contractor',
    isDemoMode: true,
  });
  const accountB = resolveProjectAiAccountKey({
    authUserId: 'user-xyz-2',
    authEmail: 'andi@vonta.id',
    demoPersonaId: null,
    isDemoMode: false,
  });

  assert.equal(accountAOverview, 'account:user-abc-1');
  assert.equal(accountADemoVisit, accountAOverview);
  assert.notEqual(accountAOverview, accountB);

  const demoContractor = resolveProjectAiAccountKey({
    authUserId: null,
    demoPersonaId: 'member-contractor',
    isDemoMode: true,
  });
  assert.equal(demoContractor, 'demo:member-contractor');
});

test('account history persists active thread and past threads across reads while isolating accounts', () => {
  const storage = createMemoryStorage();
  const keyA = 'account:user-1';
  const keyB = 'account:user-2';

  let historyA = createEmptyAccountHistory();
  historyA = updateActiveThreadMessages(
    historyA,
    (prev) => [
      ...prev,
      makeMessage('u1', 'user', 'Analisis anggaran Civil di Paviliun Kerja', 1000),
      makeMessage('a1', 'assistant', 'Anggaran Civil masih terkendali.', 1100),
    ],
    { newThreadId: 'thread-1', projectName: 'Paviliun Kerja', now: 1100 }
  );
  writeProjectAiAccountHistory(storage, keyA, historyA);

  // Start new chat preserves thread-1 in history and clears active conversation
  const afterNewChat = startNewThreadInAccountHistory(historyA);
  assert.equal(afterNewChat.activeThreadId, null);
  assert.equal(getActiveThreadMessages(afterNewChat).length, 0);
  assert.equal(afterNewChat.threads.length, 1);

  // Add a second conversation
  const withSecondThread = updateActiveThreadMessages(
    afterNewChat,
    (prev) => [
      ...prev,
      makeMessage('u2', 'user', 'Buatkan Field Pin untuk kebocoran pipa Ruang Rapat', 2000),
    ],
    { newThreadId: 'thread-2', projectName: 'Paviliun Kerja', now: 2000 }
  );
  writeProjectAiAccountHistory(storage, keyA, withSecondThread);

  // Reloading from storage restores active thread-2 and both saved threads
  const reloadedA = readProjectAiAccountHistory(storage, keyA);
  assert.equal(reloadedA.activeThreadId, 'thread-2');
  assert.equal(reloadedA.threads.length, 2);
  assert.equal(reloadedA.threads[0].id, 'thread-2');
  assert.equal(reloadedA.threads[1].id, 'thread-1');

  // Switching back to thread-1 restores its messages
  const switched = selectThreadInAccountHistory(reloadedA, 'thread-1');
  assert.equal(switched.activeThreadId, 'thread-1');
  assert.equal(getActiveThreadMessages(switched).length, 2);

  // Account B has completely separate empty history
  const reloadedB = readProjectAiAccountHistory(storage, keyB);
  assert.equal(reloadedB.threads.length, 0);
  assert.equal(reloadedB.activeThreadId, null);
});

test('writeProjectAiAccountHistory strips heavy preview data URLs and handles deletion cleanly', () => {
  const storage = createMemoryStorage();
  const accountKey = 'account:user-strip';

  const history = updateActiveThreadMessages(
    createEmptyAccountHistory(),
    () => [
      {
        id: 'u-img',
        role: 'user',
        paragraphs: ['Cek retak dinding ini'],
        attachments: [
          {
            id: 'att-1',
            fileName: 'retak.png',
            mimeType: 'image/png',
            source: 'camera',
            previewUrl: 'data:image/png;base64,' + 'A'.repeat(20000),
          },
        ],
        createdAt: 3000,
      },
    ],
    { newThreadId: 'thread-img', now: 3000 }
  );

  writeProjectAiAccountHistory(storage, accountKey, history);
  const rawStored = storage.getItem(buildProjectAiHistoryStorageKey(accountKey)) ?? '';
  assert.equal(rawStored.includes('AAAA'), false);

  const loaded = readProjectAiAccountHistory(storage, accountKey);
  assert.equal(loaded.threads[0].messages[0].attachments?.[0].fileName, 'retak.png');
  assert.equal(loaded.threads[0].messages[0].attachments?.[0].previewUrl, null);

  const afterDelete = deleteThreadInAccountHistory(loaded, 'thread-img');
  assert.equal(afterDelete.threads.length, 0);
  assert.equal(afterDelete.activeThreadId, null);
});

test('deriveThreadTitle trims long prompts cleanly', () => {
  const longText =
    'Tolong analisis seluruh pengeluaran anggaran departemen MEP dan bandingkan dengan progres Field Pin minggu ini';
  const title = deriveThreadTitle([makeMessage('u1', 'user', longText)]);
  assert.ok(title.length <= 56);
  assert.ok(title.endsWith('…'));
});
