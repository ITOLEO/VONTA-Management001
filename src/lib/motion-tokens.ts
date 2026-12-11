export const motionTokens = {
  ease: {
    enter: [0.22, 1, 0.36, 1] as const,
    standard: [0.2, 0, 0, 1] as const,
    exit: [0.4, 0, 1, 1] as const,
    inOut: [0.42, 0, 0.58, 1] as const,
  },
  duration: {
    instant: 0.08,
    fast: 0.14,
    exit: 0.12,
    standard: 0.22,
  },
  blur: {
    subtle: 4,
    soft: 8,
  },
  spring: {
    snappy: { type: 'spring', stiffness: 520, damping: 32 } as const,
    responsive: { type: 'spring', stiffness: 500, damping: 36 } as const,
    morph: { type: 'spring', stiffness: 420, damping: 34 } as const,
    smooth: { type: 'spring', stiffness: 320, damping: 32 } as const,
  },
  springDuration: {
    snappy: 0.24,
    morph: 0.34,
    smooth: 0.42,
  },
  stagger: {
    item: 0.025,
    line: 0.04,
  },
} as const;
