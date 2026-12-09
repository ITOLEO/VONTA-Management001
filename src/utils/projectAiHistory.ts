import type {
  ProjectAiActionStep,
  ProjectAiMode,
  ProjectAiProposedPin,
} from './projectAiAgent';

export const PROJECT_AI_HISTORY_STORAGE_PREFIX = 'vonta.projectAi.history.v1.';
export const MAX_STORED_THREADS_PER_ACCOUNT = 30;
export const MAX_STORED_MESSAGES_PER_THREAD = 60;

export interface ProjectAiStoredAttachment {
  id: string;
  fileName: string;
  mimeType: string;
  source: 'upload' | 'camera' | 'drive';
  previewUrl?: string | null;
}

export interface ProjectAiStoredMessage {
  id: string;
  role: 'user' | 'assistant';
  paragraphs: string[];
  attachments?: ProjectAiStoredAttachment[];
  mode?: ProjectAiMode;
  durationMs?: number;
  actionSteps?: ProjectAiActionStep[];
  proposedPin?: ProjectAiProposedPin | null;
  createdPinResult?: {
    pinId: string;
    title: string;
    roomName: string;
    workspacePath: string;
  } | null;
  suggestedLink?: { label: string; path: string } | null;
  feedback?: 'up' | 'down' | null;
  isWarning?: boolean;
  isError?: boolean;
  isCanceled?: boolean;
  createdAt: number;
}

export interface ProjectAiChatThread {
  id: string;
  title: string;
  createdAt: number;
  updatedAt: number;
  projectName?: string;
  messages: ProjectAiStoredMessage[];
}

export interface ProjectAiAccountHistory {
  version: 1;
  activeThreadId: string | null;
  threads: ProjectAiChatThread[];
}

export function createEmptyAccountHistory(): ProjectAiAccountHistory {
  return {
    version: 1,
    activeThreadId: null,
    threads: [],
  };
}

/**
 * Resolves a stable account scope key so a user keeps one unified AI Agent
 * conversation history across every page and project while signed into that account,
 * while strictly isolating different accounts.
 */
export function resolveProjectAiAccountKey(input: {
  authUserId?: string | null;
  authEmail?: string | null;
  demoPersonaId?: string | null;
  isDemoMode: boolean;
}): string {
  const uid = input.authUserId?.trim();
  if (uid) {
    return `account:${uid}`;
  }
  const email = input.authEmail?.trim().toLowerCase();
  if (email) {
    return `account:${email}`;
  }
  if (input.isDemoMode) {
    const persona = input.demoPersonaId?.trim() || 'contractor';
    return `demo:${persona}`;
  }
  return 'guest:local';
}

export function buildProjectAiHistoryStorageKey(accountKey: string): string {
  const safeKey = accountKey.replace(/[^a-zA-Z0-9:._@-]/g, '_');
  return `${PROJECT_AI_HISTORY_STORAGE_PREFIX}${safeKey}`;
}

export function deriveThreadTitle(messages: ProjectAiStoredMessage[]): string {
  const firstUser = messages.find(
    (m) => m.role === 'user' && Array.isArray(m.paragraphs) && m.paragraphs.some((p) => p.trim())
  );
  const raw = firstUser?.paragraphs.join(' ').replace(/\s+/g, ' ').trim() ?? '';
  if (!raw) return 'New conversation';
  return raw.length > 56 ? `${raw.slice(0, 55).trimEnd()}…` : raw;
}

function sanitizeAttachmentsForStorage(
  attachments?: ProjectAiStoredAttachment[]
): ProjectAiStoredAttachment[] | undefined {
  if (!Array.isArray(attachments) || attachments.length === 0) return undefined;
  return attachments.slice(0, 6).map((att) => ({
    id: String(att.id || ''),
    fileName: String(att.fileName || 'file'),
    mimeType: String(att.mimeType || 'application/octet-stream'),
    source:
      att.source === 'camera' || att.source === 'drive' || att.source === 'upload'
        ? att.source
        : 'upload',
    // Never persist large data URLs to localStorage to prevent QuotaExceededError
    previewUrl: null,
  }));
}

function sanitizeMessage(raw: unknown): ProjectAiStoredMessage | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  if (obj.role !== 'user' && obj.role !== 'assistant') return null;
  const paragraphs = Array.isArray(obj.paragraphs)
    ? obj.paragraphs.filter((p): p is string => typeof p === 'string')
    : [];
  if (paragraphs.length === 0) return null;

  const createdAt =
    typeof obj.createdAt === 'number' && Number.isFinite(obj.createdAt)
      ? obj.createdAt
      : Date.now();

  return {
    id: typeof obj.id === 'string' && obj.id ? obj.id : `msg-${createdAt}`,
    role: obj.role,
    paragraphs,
    attachments: sanitizeAttachmentsForStorage(
      obj.attachments as ProjectAiStoredAttachment[] | undefined
    ),
    mode:
      obj.mode === 'default' || obj.mode === 'plan' || obj.mode === 'max'
        ? obj.mode
        : undefined,
    durationMs:
      typeof obj.durationMs === 'number' && Number.isFinite(obj.durationMs)
        ? obj.durationMs
        : undefined,
    actionSteps: Array.isArray(obj.actionSteps)
      ? (obj.actionSteps as ProjectAiActionStep[])
      : undefined,
    proposedPin: (obj.proposedPin as ProjectAiProposedPin | null | undefined) ?? null,
    createdPinResult:
      obj.createdPinResult && typeof obj.createdPinResult === 'object'
        ? (obj.createdPinResult as ProjectAiStoredMessage['createdPinResult'])
        : null,
    suggestedLink:
      obj.suggestedLink && typeof obj.suggestedLink === 'object'
        ? (obj.suggestedLink as ProjectAiStoredMessage['suggestedLink'])
        : null,
    feedback: obj.feedback === 'up' || obj.feedback === 'down' ? obj.feedback : null,
    isWarning: Boolean(obj.isWarning),
    isError: Boolean(obj.isError),
    isCanceled: Boolean(obj.isCanceled),
    createdAt,
  };
}

function sanitizeThread(raw: unknown): ProjectAiChatThread | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const id = typeof obj.id === 'string' && obj.id.trim() ? obj.id.trim() : '';
  if (!id) return null;

  const messages = Array.isArray(obj.messages)
    ? obj.messages
        .map(sanitizeMessage)
        .filter((m): m is ProjectAiStoredMessage => m !== null)
        .slice(-MAX_STORED_MESSAGES_PER_THREAD)
    : [];

  if (messages.length === 0) return null;

  const createdAt =
    typeof obj.createdAt === 'number' && Number.isFinite(obj.createdAt)
      ? obj.createdAt
      : messages[0].createdAt;
  const updatedAt =
    typeof obj.updatedAt === 'number' && Number.isFinite(obj.updatedAt)
      ? obj.updatedAt
      : messages[messages.length - 1].createdAt;

  return {
    id,
    title:
      typeof obj.title === 'string' && obj.title.trim()
        ? obj.title.trim()
        : deriveThreadTitle(messages),
    createdAt,
    updatedAt,
    projectName:
      typeof obj.projectName === 'string' && obj.projectName.trim()
        ? obj.projectName.trim()
        : undefined,
    messages,
  };
}

export function readProjectAiAccountHistory(
  storage: Pick<Storage, 'getItem'> | null,
  accountKey: string
): ProjectAiAccountHistory {
  if (!storage) return createEmptyAccountHistory();
  try {
    const raw = storage.getItem(buildProjectAiHistoryStorageKey(accountKey));
    if (!raw) return createEmptyAccountHistory();
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const rawThreads = Array.isArray(parsed?.threads) ? parsed.threads : [];
    const threads = rawThreads
      .map(sanitizeThread)
      .filter((t): t is ProjectAiChatThread => t !== null)
      .sort((a, b) => b.updatedAt - a.updatedAt)
      .slice(0, MAX_STORED_THREADS_PER_ACCOUNT);

    const requestedActive =
      typeof parsed?.activeThreadId === 'string' ? parsed.activeThreadId : null;
    const activeThreadId =
      requestedActive && threads.some((t) => t.id === requestedActive)
        ? requestedActive
        : null;

    return {
      version: 1,
      activeThreadId,
      threads,
    };
  } catch {
    return createEmptyAccountHistory();
  }
}

function serializeHistoryForStorage(history: ProjectAiAccountHistory): ProjectAiAccountHistory {
  const threads = history.threads
    .filter((t) => t.messages.length > 0)
    .slice(0, MAX_STORED_THREADS_PER_ACCOUNT)
    .map((t) => ({
      ...t,
      messages: t.messages.slice(-MAX_STORED_MESSAGES_PER_THREAD).map((m) => ({
        ...m,
        attachments: sanitizeAttachmentsForStorage(m.attachments),
      })),
    }));

  const activeThreadId =
    history.activeThreadId && threads.some((t) => t.id === history.activeThreadId)
      ? history.activeThreadId
      : null;

  return {
    version: 1,
    activeThreadId,
    threads,
  };
}

export function writeProjectAiAccountHistory(
  storage: Pick<Storage, 'setItem'> | null,
  accountKey: string,
  history: ProjectAiAccountHistory
): void {
  if (!storage) return;
  const key = buildProjectAiHistoryStorageKey(accountKey);
  const payload = serializeHistoryForStorage(history);

  try {
    storage.setItem(key, JSON.stringify(payload));
  } catch {
    // Retry with fewer threads if browser storage quota is tight
    try {
      const trimmed: ProjectAiAccountHistory = {
        ...payload,
        threads: payload.threads.slice(0, 8),
      };
      storage.setItem(key, JSON.stringify(trimmed));
    } catch {
      // Ignore unrecoverable storage errors (private browsing / full disk)
    }
  }
}

export function getActiveThreadMessages(
  history: ProjectAiAccountHistory
): ProjectAiStoredMessage[] {
  if (!history.activeThreadId) return [];
  const active = history.threads.find((t) => t.id === history.activeThreadId);
  return active ? active.messages : [];
}

export function updateActiveThreadMessages(
  history: ProjectAiAccountHistory,
  updater: (prevMessages: ProjectAiStoredMessage[]) => ProjectAiStoredMessage[],
  options: {
    newThreadId: string;
    projectName?: string;
    now?: number;
  }
): ProjectAiAccountHistory {
  const now = options.now ?? Date.now();
  const existing = history.activeThreadId
    ? history.threads.find((t) => t.id === history.activeThreadId) ?? null
    : null;

  const prevMessages = existing ? existing.messages : [];
  const nextMessages = updater(prevMessages).slice(-MAX_STORED_MESSAGES_PER_THREAD);

  if (nextMessages.length === 0) {
    if (!existing) return history;
    return {
      version: 1,
      activeThreadId: null,
      threads: history.threads.filter((t) => t.id !== existing.id),
    };
  }

  const targetId = existing ? existing.id : options.newThreadId;
  const updatedThread: ProjectAiChatThread = {
    id: targetId,
    title: deriveThreadTitle(nextMessages),
    createdAt: existing ? existing.createdAt : now,
    updatedAt: now,
    projectName: options.projectName ?? existing?.projectName,
    messages: nextMessages,
  };

  const remaining = history.threads.filter((t) => t.id !== targetId);
  const threads = [updatedThread, ...remaining]
    .sort((a, b) => b.updatedAt - a.updatedAt)
    .slice(0, MAX_STORED_THREADS_PER_ACCOUNT);

  return {
    version: 1,
    activeThreadId: targetId,
    threads,
  };
}

export function startNewThreadInAccountHistory(
  history: ProjectAiAccountHistory
): ProjectAiAccountHistory {
  return {
    version: 1,
    activeThreadId: null,
    threads: history.threads.filter((t) => t.messages.length > 0),
  };
}

export function selectThreadInAccountHistory(
  history: ProjectAiAccountHistory,
  threadId: string
): ProjectAiAccountHistory {
  if (!history.threads.some((t) => t.id === threadId)) {
    return history;
  }
  return {
    ...history,
    activeThreadId: threadId,
  };
}

export function deleteThreadInAccountHistory(
  history: ProjectAiAccountHistory,
  threadId: string
): ProjectAiAccountHistory {
  const threads = history.threads.filter((t) => t.id !== threadId);
  const activeThreadId =
    history.activeThreadId === threadId ? null : history.activeThreadId;
  return {
    version: 1,
    activeThreadId,
    threads,
  };
}

export function formatThreadTimestamp(ts: number): string {
  try {
    return new Intl.DateTimeFormat('en-US', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(ts));
  } catch {
    return '';
  }
}
