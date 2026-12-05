export const ALERT_AUTO_DISMISS_MS = 4000;

export type StackedAlertTone = 'info' | 'success' | 'warning' | 'danger';

export interface StackedAlertItem {
  id: string;
  tone: StackedAlertTone;
  title: string;
  description?: string;
  createdAt: number;
}

export function createStackedAlert(
  id: string,
  tone: StackedAlertTone,
  title: string,
  description?: string,
  createdAt = Date.now()
): StackedAlertItem {
  return {
    id,
    tone,
    title,
    description,
    createdAt,
  };
}

/**
 * Prepends or appends a new alert entry while allowing duplicates so spam clicks stack visibly.
 */
export function pushStackedAlert(
  stack: readonly StackedAlertItem[],
  item: StackedAlertItem,
  maxItems = 8
): StackedAlertItem[] {
  const next = [item, ...stack];
  return next.slice(0, Math.max(1, maxItems));
}

export function removeStackedAlert(
  stack: readonly StackedAlertItem[],
  id: string
): StackedAlertItem[] {
  return stack.filter((entry) => entry.id !== id);
}
