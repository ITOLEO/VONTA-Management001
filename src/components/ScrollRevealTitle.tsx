import type { ReactNode } from 'react';
import { motion, useReducedMotion } from 'motion/react';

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
  const prefersReducedMotion = useReducedMotion();

  if (prefersReducedMotion) {
    return (
      <div data-testid={testId} className={className}>
        {children}
      </div>
    );
  }

  return (
    <motion.div
      data-testid={testId}
      initial={{ opacity: 0, y: yOffset }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.2 }}
      transition={{
        duration,
        delay,
        ease: EASE_OUT_EXPO,
      }}
      className={className}
    >
      {children}
    </motion.div>
  );
}
