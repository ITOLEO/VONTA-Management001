export interface PanelRect {
  left: number;
  right: number;
  top: number;
  bottom: number;
  width: number;
  height: number;
}

export interface PanelDimensions {
  width: number;
  height: number;
}

export interface ViewportSize {
  width: number;
  height: number;
}

export type PanelAlign = 'start' | 'center' | 'end';

export interface PanelPlacementResult {
  left: number;
  top: number;
  originX: number;
  originY: number;
  flippedAbove: boolean;
}

/**
 * Shared motion tokens used by UserMenu animations (critically damped spring, snappy gliding highlight, subtle blur lift).
 */
export const motionTokens = {
  ease: {
    enter: [0.16, 1, 0.3, 1] as const,
    standard: [0.22, 1, 0.36, 1] as const,
  },
  duration: {
    instant: 0.12,
    fast: 0.18,
    standard: 0.24,
  },
  spring: {
    snappy: {
      type: 'spring' as const,
      stiffness: 520,
      damping: 38,
      mass: 0.8,
    },
    morph: {
      type: 'spring' as const,
      stiffness: 420,
      damping: 34,
      mass: 0.85,
    },
    smooth: {
      type: 'spring' as const,
      bounce: 0,
    },
  },
  blur: {
    subtle: 4,
    soft: 3,
  },
} as const;

/**
 * Computes fixed desktop panel placement relative to its trigger, clamping inside viewport padding,
 * flipping above the trigger when space below is tight, and deriving the spring transform origin.
 */
export function computePanelPlacement(
  trigger: PanelRect,
  panel: PanelDimensions,
  viewport: ViewportSize,
  align: PanelAlign,
  gap = 8,
  edgePadding = 12
): PanelPlacementResult {
  const wanted =
    align === 'start'
      ? trigger.left
      : align === 'center'
        ? trigger.left + trigger.width / 2 - panel.width / 2
        : trigger.right - panel.width;

  const maxLeft = Math.max(edgePadding, viewport.width - panel.width - edgePadding);
  const left = Math.min(Math.max(edgePadding, wanted), maxLeft);

  const below = trigger.bottom + gap;
  const above = trigger.top - gap - panel.height;
  const flippedAbove = below + panel.height > viewport.height - edgePadding && above > edgePadding;
  const top = flippedAbove ? above : below;

  const faceCenter = trigger.left + Math.min(trigger.width, 40) / 2;
  const rawOriginX =
    align === 'end' && trigger.width > 40 ? trigger.right - 20 - left : faceCenter - left;
  const originX = Math.min(Math.max(0, rawOriginX), Math.max(0, panel.width));
  const originY = flippedAbove ? panel.height : 0;

  return {
    left,
    top,
    originX,
    originY,
    flippedAbove,
  };
}

/**
 * Extracts up to two uppercase initials from a user's display name.
 */
export function extractAvatarInitials(name: string): string {
  return name
    .trim()
    .split(/[\s_-]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');
}

const CANONICAL_STATUS_LABELS: Record<string, string> = {
  published: 'Published',
  ready: 'Ready',
  active: 'Active',
  draft: 'Draft',
  archived: 'Archived',
  pending: 'Pending',
  review: 'In review',
};

/**
 * Formats a project status pill label strictly as the status word (e.g. "Published", "Draft", "Active")
 * without trailing sheet codes, revision numbers, or numeric suffixes.
 */
export function formatProjectStatusBadgeLabel(rawStatus: string | null | undefined): string {
  if (!rawStatus) return 'Published';
  const primarySegment = rawStatus.split(/[·|—–]/)[0]?.trim() ?? '';
  const withoutTrailingCodes = primarySegment
    .replace(/\b[A-Z]{1,3}-\d+\b/gi, '')
    .replace(/\bR\d{1,3}\b/gi, '')
    .replace(/\s+\d[\d./-]*$/g, '')
    .replace(/\s+/g, ' ')
    .trim();

  if (!withoutTrailingCodes) return 'Published';

  const normalizedKey = withoutTrailingCodes.toLowerCase();
  if (CANONICAL_STATUS_LABELS[normalizedKey]) {
    return CANONICAL_STATUS_LABELS[normalizedKey];
  }

  return withoutTrailingCodes.charAt(0).toUpperCase() + withoutTrailingCodes.slice(1);
}
