export const motionTokens = {
  ease: {
    enter: [0.22, 1, 0.36, 1] as const,
    standard: [0.2, 0, 0, 1] as const,
  },
  duration: {
    instant: 0.08,
    fast: 0.14,
    standard: 0.22,
  },
  blur: {
    subtle: 4,
    soft: 8,
  },
  spring: {
    snappy: { type: 'spring', stiffness: 520, damping: 32 } as const,
    morph: { type: 'spring', stiffness: 420, damping: 34 } as const,
    smooth: { type: 'spring', stiffness: 320, damping: 32 } as const,
  },
  stagger: {
    item: 0.025,
  },
} as const;
