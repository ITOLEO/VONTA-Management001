import { useEffect, useState, type RefObject } from 'react';

export interface RevealSnapshot {
  visible: boolean;
  runId: number;
  animate: boolean;
}

export type ScrollDirection = 'down' | 'up' | 'init';

export interface RevealGeometry {
  top: number;
  bottom: number;
  viewportHeight: number;
  enterOffsetRatio?: number;
  resetMarginPx?: number;
  scrollDirection?: ScrollDirection;
  initialScrollY?: number;
}

export interface ChaseCardEntryParams {
  delaySec: number;
  startX: number;
  startScale: number;
}

export const INITIAL_REVEAL_SNAPSHOT: RevealSnapshot = {
  visible: false,
  runId: 0,
  animate: false,
};

/**
 * Pure downward-only re-triggerable scroll reveal state machine:
 * - Elements enter and animate ONLY when scrolling DOWN past `enterLine` (`viewportHeight * (1 - enterOffsetRatio)`).
 * - Scrolling UP from bottom to head (`scrollDirection === 'up'`) NEVER triggers an entrance animation.
 * - Elements that exit ABOVE the viewport (`bottom <= 0`) remain `visible` so scrolling UP keeps them visible.
 * - Only when the user scrolls UP far enough that the element exits completely BELOW the viewport
 *   (`top >= viewportHeight + resetMarginPx`) does it silently re-arm off-screen (`visible: false`),
 *   ready to animate freshly the next time the user scrolls DOWN.
 */
export function evaluateDownwardReveal(
  prev: RevealSnapshot,
  geom: RevealGeometry,
): RevealSnapshot {
  const vh = Math.max(1, geom.viewportHeight);
  const enterRatio = geom.enterOffsetRatio ?? 0.2;
  const resetMargin = geom.resetMarginPx ?? 16;
  const enterLine = vh * (1 - enterRatio);
  const resetLine = vh + resetMargin;

  // Element is completely above the viewport (already passed while scrolling down).
  // Keep it visible so scrolling back up never hides or re-animates it.
  if (geom.bottom <= 0) {
    if (!prev.visible) {
      return { visible: true, runId: prev.runId, animate: false };
    }
    return prev;
  }

  // Element has exited completely below the viewport (user scrolled back above it).
  // Silently re-arm off-screen so the next downward scroll plays the entrance animation again.
  if (geom.top >= resetLine) {
    if (prev.visible || prev.animate) {
      return { visible: false, runId: prev.runId, animate: false };
    }
    return prev;
  }

  // Element has crossed the downward entry threshold inside the viewport.
  if (geom.top <= enterLine && geom.bottom > 0) {
    if (!prev.visible) {
      // Never trigger entrance animation while scrolling UP (bottom -> head)
      // or when mounted partway down the page on initial load.
      if (
        geom.scrollDirection === 'up' ||
        (geom.scrollDirection === 'init' && (geom.initialScrollY ?? 0) > 40)
      ) {
        return { visible: true, runId: prev.runId, animate: false };
      }
      return { visible: true, runId: prev.runId + 1, animate: true };
    }
    return prev;
  }

  // Inside hysteresis band between enterLine and resetLine: preserve current state without flicker.
  return prev;
}

/**
 * Computes staggered "chasing from the right" entrance parameters for each card in a horizontal strip.
 * Card 0 leads first from the right into the leftmost slot, followed sequentially by Card 1, 2, 3, ...
 * so each card chases the tail of the card ahead of it into formation without overlapping.
 */
export function computeChaseCardEntry(
  index: number,
  total: number,
  staggerSec = 0.11,
): ChaseCardEntryParams {
  const safeIndex = Math.max(0, index);
  const safeTotal = Math.max(1, total);
  const safeStagger = Math.max(0.04, staggerSec);
  const trailingOrder = Math.max(0, safeTotal - 1 - safeIndex);

  return {
    delaySec: Number((safeIndex * safeStagger).toFixed(3)),
    startX: Math.round(220 + trailingOrder * 34),
    startScale: 0.96,
  };
}

// Single shared passive window scroll/resize scheduler for all reveal subscribers on the page
type RevealListener = (direction: ScrollDirection) => void;
const listeners = new Set<RevealListener>();
let scheduledRaf = 0;
let lastObservedScrollY = 0;
let lastScrollDirection: ScrollDirection = 'init';

function syncScrollDirection(): ScrollDirection {
  if (typeof window === 'undefined') return 'init';
  const currentY = window.scrollY;
  if (currentY > lastObservedScrollY + 0.5) {
    lastScrollDirection = 'down';
  } else if (currentY < lastObservedScrollY - 0.5) {
    lastScrollDirection = 'up';
  }
  lastObservedScrollY = currentY;
  return lastScrollDirection;
}

function flushRevealListeners() {
  scheduledRaf = 0;
  const direction = syncScrollDirection();
  listeners.forEach((fn) => fn(direction));
}

function scheduleRevealFlush() {
  if (typeof window === 'undefined' || scheduledRaf !== 0) return;
  scheduledRaf = window.requestAnimationFrame(flushRevealListeners);
}

function subscribeReveal(listener: RevealListener): () => void {
  if (typeof window === 'undefined') return () => {};
  const wasEmpty = listeners.size === 0;
  listeners.add(listener);
  if (wasEmpty) {
    lastObservedScrollY = window.scrollY;
    lastScrollDirection = 'init';
    window.addEventListener('scroll', scheduleRevealFlush, { passive: true });
    window.addEventListener('resize', scheduleRevealFlush, { passive: true });
  }
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) {
      window.removeEventListener('scroll', scheduleRevealFlush);
      window.removeEventListener('resize', scheduleRevealFlush);
      if (scheduledRaf !== 0) {
        window.cancelAnimationFrame(scheduledRaf);
        scheduledRaf = 0;
      }
    }
  };
}

export interface UseDownwardScrollRevealOptions {
  disabled?: boolean;
  enterOffsetRatio?: number;
  resetMarginPx?: number;
}

export function useDownwardScrollReveal<T extends HTMLElement>(
  ref: RefObject<T | null>,
  options: UseDownwardScrollRevealOptions = {},
): RevealSnapshot {
  const { disabled = false, enterOffsetRatio = 0.2, resetMarginPx = 16 } = options;

  const [snapshot, setSnapshot] = useState<RevealSnapshot>(() =>
    disabled ? { visible: true, runId: 1, animate: false } : INITIAL_REVEAL_SNAPSHOT,
  );

  useEffect(() => {
    if (disabled) {
      setSnapshot((prev) =>
        prev.visible && !prev.animate ? prev : { visible: true, runId: Math.max(1, prev.runId), animate: false },
      );
      return;
    }

    const check = (direction: ScrollDirection) => {
      const el = ref.current;
      if (!el || typeof window === 'undefined') return;
      const rect = el.getBoundingClientRect();
      const vh = window.innerHeight || 900;
      setSnapshot((prev) =>
        evaluateDownwardReveal(prev, {
          top: rect.top,
          bottom: rect.bottom,
          viewportHeight: vh,
          enterOffsetRatio,
          resetMarginPx,
          scrollDirection: direction,
          initialScrollY: window.scrollY,
        }),
      );
    };

    const unsubscribe = subscribeReveal(check);
    check(lastScrollDirection);
    return unsubscribe;
  }, [ref, disabled, enterOffsetRatio, resetMarginPx]);

  return snapshot;
}
