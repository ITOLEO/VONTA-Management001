export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'navy';
export type ButtonSize = 'sm' | 'md' | 'lg';
export type ActionButtonPhase = 'idle' | 'pending' | 'success';

/**
 * Computes the tactile press scale for a button based on its rendered width.
 * Compact icon/chip buttons press deeper (0.96) and wide buttons press shallower (0.985)
 * so every pill reads with the same physical push weight.
 */
export function computeButtonPressScale(widthPx: number): number {
  if (!Number.isFinite(widthPx) || widthPx <= 0) return 0.97;
  if (widthPx > 220) return 0.985;
  if (widthPx <= 48) return 0.96;
  return 0.97;
}

/**
 * Returns true when a button anchors a floating layer (popover, menu, combobox)
 * and should avoid tactile press scaling while open or acting as a trigger.
 */
export function isAnchorButtonElement(attrs: {
  ariaHasPopup?: boolean | string;
  role?: string;
  dataState?: string;
}): boolean {
  const hasPopup =
    attrs.ariaHasPopup !== undefined &&
    attrs.ariaHasPopup !== false &&
    attrs.ariaHasPopup !== 'false';
  return hasPopup || attrs.role === 'combobox' || attrs.dataState !== undefined;
}

/**
 * Resolves visible label text and visual phase indicator for ActionButton.
 */
export function resolveActionButtonState(
  phase: ActionButtonPhase,
  labels: {
    label: string;
    pendingLabel?: string;
    successLabel: string;
  }
): { text: string; announcement: string } {
  if (phase === 'pending') {
    const text = labels.pendingLabel ?? labels.label;
    return { text, announcement: text };
  }
  if (phase === 'success') {
    return { text: labels.successLabel, announcement: labels.successLabel };
  }
  return { text: labels.label, announcement: '' };
}
