import { useRef, type ReactNode } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { useDownwardScrollReveal } from '../utils/downwardScrollReveal';

export interface ScrollRevealTitleProps {
  children: ReactNode;
  className?: string;
  delay?: number;
  yOffset?: number;
  duration?: number;
  testId?: string;
}

const EASE_OUT_EXPO: [number, number, number, number] = [0.22, 1, 0.36, 1];

export default function ScrollRevealTitle({
  children,
  className,
  delay = 0,
  yOffset = 24,
  duration = 0.56,
  testId,
}: ScrollRevealTitleProps) {
  const prefersReducedMotion = Boolean(useReducedMotion());
  const triggerRef = useRef<HTMLDivElement | null>(null);
  const reveal = useDownwardScrollReveal(triggerRef, {
    disabled: prefersReducedMotion,
    enterOffsetRatio: 0.12,
  });

  if (prefersReducedMotion) {
    return (
      <div data-testid={testId} className={className}>
        {children}
      </div>
    );
  }

  return (
    <div
      ref={triggerRef}
      data-testid={testId}
      data-reveal-state={reveal.visible ? 'visible' : 'hidden'}
      data-reveal-run={reveal.runId}
      className={className}
    >
      <motion.div
        initial={false}
        animate={reveal.visible ? { opacity: 1, y: 0 } : { opacity: 0, y: yOffset }}
        transition={
          reveal.visible && reveal.animate
            ? {
                duration,
                delay,
                ease: EASE_OUT_EXPO,
              }
            : { duration: 0 }
        }
      >
        {children}
      </motion.div>
    </div>
  );
}
