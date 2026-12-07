export type ToastTone = 'success' | 'info' | 'warning' | 'danger';

export interface ToastItem {
  id: string;
  title: string;
  description?: string;
  tone: ToastTone;
  durationMs: number;
  createdAt: number;
}

export interface ShowToastInput {
  id?: string;
  title: string;
  description?: string;
  tone?: ToastTone;
  durationMs?: number;
}

export const DEFAULT_TOAST_DURATION_MS = 4200;
export const MAX_VISIBLE_TOASTS = 3;
export const TOAST_SWIPE_DISTANCE_PX = 42;
export const TOAST_SWIPE_VELOCITY_PX = 280;

/**
 * Adds or updates a toast in the active stack while keeping at most maxVisible items.
 */
export function enqueueToast(
  queue: readonly ToastItem[],
  input: ShowToastInput,
  now = Date.now(),
  maxVisible = MAX_VISIBLE_TOASTS,
): ToastItem[] {
  const id = input.id?.trim() || `toast-${now}-${queue.length + 1}`;
  const durationMs =
    typeof input.durationMs === 'number' && Number.isFinite(input.durationMs)
      ? Math.max(0, input.durationMs)
      : DEFAULT_TOAST_DURATION_MS;

  const nextItem: ToastItem = {
    id,
    title: input.title,
    description: input.description,
    tone: input.tone ?? 'success',
    durationMs,
    createdAt: now,
  };

  const existingIndex = queue.findIndex((item) => item.id === id);
  if (existingIndex >= 0) {
    const updated = [...queue];
    updated[existingIndex] = nextItem;
    return updated;
  }

  const nextQueue = [...queue, nextItem];
  if (nextQueue.length > maxVisible) {
    return nextQueue.slice(nextQueue.length - maxVisible);
  }
  return nextQueue;
}

/**
 * Removes a toast matching the provided id.
 */
export function dismissToastById(queue: readonly ToastItem[], id: string): ToastItem[] {
  return queue.filter((item) => item.id !== id);
}

/**
 * Evaluates whether a swipe gesture offset or velocity should dismiss the toast.
 * Supports downward swipe (on bottom-anchored toasts) or horizontal flicks.
 */
export function shouldSwipeDismissToast(params: {
  offsetX: number;
  offsetY: number;
  velocityX: number;
  velocityY: number;
}): boolean {
  const { offsetX, offsetY, velocityX, velocityY } = params;
  if (offsetY >= TOAST_SWIPE_DISTANCE_PX || velocityY >= TOAST_SWIPE_VELOCITY_PX) {
    return true;
  }
  if (Math.abs(offsetX) >= TOAST_SWIPE_DISTANCE_PX * 1.4 || Math.abs(velocityX) >= TOAST_SWIPE_VELOCITY_PX * 1.2) {
    return true;
  }
  return false;
}

/**
 * Guards modal dismissal when an async mutation or explicit lock is active.
 */
export function canDismissDialog(options: { busy?: boolean; preventClose?: boolean }): boolean {
  return !options.busy && !options.preventClose;
}

export type StatusExplanationKey =
  | 'pin-open'
  | 'pin-in-progress'
  | 'pin-pending-qc'
  | 'pin-approved'
  | 'project-draft'
  | 'project-ready'
  | 'project-published'
  | 'overview-verification';

export interface StatusExplanationContent {
  title: string;
  description: string;
}

const STATUS_EXPLANATIONS: Record<StatusExplanationKey, StatusExplanationContent> = {
  'pin-open': {
    title: 'Open pin status',
    description:
      'Field teams can inspect blueprint placement and attach baseline photos before work begins.',
  },
  'pin-in-progress': {
    title: 'Work in progress',
    description:
      'Execution is active on site. Upload progress photos and log materials before submitting for QC review.',
  },
  'pin-pending-qc': {
    title: 'Ready for review',
    description:
      'Site checks and required progress updates are logged. Assign or notify a QC reviewer to sign off.',
  },
  'pin-approved': {
    title: 'QC approved',
    description:
      'Inspection criteria passed verification. Further edits reopen the workflow when rework is logged.',
  },
  'project-draft': {
    title: 'Draft setup',
    description:
      'Finish uploading blueprints, defining floor areas, and confirming project details to mark this workspace ready.',
  },
  'project-ready': {
    title: 'Ready for field work',
    description:
      'All setup checks passed. Your blueprint sheets, areas, and team roles are active for Pin tracking.',
  },
  'project-published': {
    title: 'Published workspace',
    description:
      'Live blueprints, 3D areas, and Pin statuses are synchronized across team members and shared views.',
  },
  'overview-verification': {
    title: 'Verification cross-check',
    description:
      'Compares blueprint calibration scale, active floor areas, and open QC exceptions before handover.',
  },
};

export function resolveStatusExplanation(key: StatusExplanationKey): StatusExplanationContent {
  return STATUS_EXPLANATIONS[key];
}

export function pinStatusToExplanationKey(status: string): StatusExplanationKey {
  const normalized = status.trim().toLowerCase();
  if (normalized === 'approved') return 'pin-approved';
  if (normalized === 'pending qc' || normalized === 'pending') return 'pin-pending-qc';
  if (normalized === 'in progress') return 'pin-in-progress';
  return 'pin-open';
}
