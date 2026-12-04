import {
  Children,
  cloneElement,
  isValidElement,
  useRef,
  type ReactElement,
  type ReactNode,
} from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { useDownwardScrollReveal } from '../utils/downwardScrollReveal';

export interface ScrollRevealTitleProps {
  children: ReactNode;
  className?: string;
  delay?: number;
  yOffset?: number;
  duration?: number;
  stagger?: number;
  enterOffsetRatio?: number;
  testId?: string;
}

const EASE_OUT_EXPO: [number, number, number, number] = [0.22, 1, 0.36, 1];

export default function ScrollRevealTitle({
  children,
  className,
  delay = 0.04,
  yOffset = 22,
  duration = 0.64,
  stagger = 0.06,
  enterOffsetRatio = 0.2,
  testId,
}: ScrollRevealTitleProps) {
  const prefersReducedMotion = Boolean(useReducedMotion());
  const triggerRef = useRef<HTMLDivElement | null>(null);
  const reveal = useDownwardScrollReveal(triggerRef, {
    disabled: prefersReducedMotion,
    enterOffsetRatio,
  });

  if (prefersReducedMotion) {
    return (
      <div data-testid={testId} className={className}>
        {children}
      </div>
    );
  }

  let wordCounter = 0;

  const renderAnimatedNodes = (nodes: ReactNode): ReactNode =>
    Children.map(nodes, (child) => {
      if (typeof child === 'string') {
        const tokens = child.split(/(\s+)/);
        return tokens.map((token, tokenIdx) => {
          if (!token) return null;
          if (/^\s+$/.test(token)) {
            return token;
          }

          const currentIndex = wordCounter++;
          const wordDelay = delay + currentIndex * stagger;

          return (
            <span
              key={`w-${currentIndex}-${tokenIdx}`}
              className="inline-block overflow-hidden align-bottom pt-[0.08em] -mt-[0.08em] pb-[0.16em] -mb-[0.16em]"
            >
              <motion.span
                className="inline-block will-change-transform"
                initial={false}
                animate={
                  reveal.visible
                    ? { y: '0%', opacity: 1, filter: 'blur(0px)' }
                    : { y: '115%', opacity: 0, filter: 'blur(5px)' }
                }
                transition={
                  reveal.visible && reveal.animate
                    ? {
                        duration,
                        delay: wordDelay,
                        ease: EASE_OUT_EXPO,
                      }
                    : { duration: 0 }
                }
              >
                {token}
              </motion.span>
            </span>
          );
        });
      }

      if (typeof child === 'number') {
        const currentIndex = wordCounter++;
        const wordDelay = delay + currentIndex * stagger;
        return (
          <span
            key={`n-${currentIndex}`}
            className="inline-block overflow-hidden align-bottom pt-[0.08em] -mt-[0.08em] pb-[0.16em] -mb-[0.16em]"
          >
            <motion.span
              className="inline-block will-change-transform"
              initial={false}
              animate={
                reveal.visible
                  ? { y: '0%', opacity: 1, filter: 'blur(0px)' }
                  : { y: '115%', opacity: 0, filter: 'blur(5px)' }
              }
              transition={
                reveal.visible && reveal.animate
                  ? {
                      duration,
                      delay: wordDelay,
                      ease: EASE_OUT_EXPO,
                    }
                  : { duration: 0 }
              }
            >
              {child}
            </motion.span>
          </span>
        );
      }

      if (isValidElement<{ children?: ReactNode }>(child)) {
        if (child.type === 'br') {
          return child;
        }
        const element = child as ReactElement<{ children?: ReactNode }>;
        if (element.props.children === undefined) {
          return element;
        }
        return cloneElement(element, {
          children: renderAnimatedNodes(element.props.children),
        });
      }

      return child;
    });

  return (
    <div
      ref={triggerRef}
      data-testid={testId}
      data-reveal-state={reveal.visible ? 'visible' : 'hidden'}
      data-reveal-run={reveal.runId}
      data-reveal-animate={reveal.animate ? 'true' : 'false'}
      className={className}
    >
      <motion.div
        initial={false}
        animate={reveal.visible ? { opacity: 1, y: 0 } : { opacity: 0, y: yOffset }}
        transition={
          reveal.visible && reveal.animate
            ? {
                duration: duration * 0.85,
                delay,
                ease: EASE_OUT_EXPO,
              }
            : { duration: 0 }
        }
      >
        {renderAnimatedNodes(children)}
      </motion.div>
    </div>
  );
}
