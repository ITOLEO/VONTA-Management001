/**
 * Pure keyboard navigation and horizontal overflow-fade helpers for SegmentedControl.
 */

export interface OverflowFadeState {
  fadeStart: boolean;
  fadeEnd: boolean;
}

/**
 * Resolves the target option index for roving keyboard navigation inside a radiogroup.
 * Returns null if the pressed key is not a navigation key or if count <= 0.
 */
export function resolveSegmentKeyboardIndex(
  currentIndex: number,
  key: string,
  count: number
): number | null {
  if (count <= 0) return null;
  const safeCurrent =
    currentIndex >= 0 && currentIndex < count ? currentIndex : 0;

  switch (key) {
    case 'ArrowRight':
    case 'ArrowDown':
      return (safeCurrent + 1) % count;
    case 'ArrowLeft':
    case 'ArrowUp':
      return (safeCurrent - 1 + count) % count;
    case 'Home':
      return 0;
    case 'End':
      return count - 1;
    default:
      return null;
  }
}

/**
 * Computes whether horizontal overflow fade masks should appear at the start/end edges.
 */
export function computeOverflowFadeState(
  scrollLeft: number,
  scrollWidth: number,
  clientWidth: number,
  thresholdPx = 2
): OverflowFadeState {
  const maxScroll = Math.max(0, scrollWidth - clientWidth);
  if (maxScroll <= thresholdPx) {
    return { fadeStart: false, fadeEnd: false };
  }
  return {
    fadeStart: scrollLeft > thresholdPx,
    fadeEnd: scrollLeft < maxScroll - thresholdPx,
  };
}
