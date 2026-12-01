import { useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { VontaWordmark } from './VontaWordmark';

const TOTAL_SPLASH_MS = 3000;
const FADEOUT_DURATION_MS = 650;
const HOLD_UNTIL_MS = TOTAL_SPLASH_MS - FADEOUT_DURATION_MS;

let hasPlayedSplashThisLoad = false;

export function shouldShowLandingSplash(search: string): boolean {
  if (hasPlayedSplashThisLoad) return false;
  if (typeof window !== 'undefined') {
    const params = new URLSearchParams(search);
    if (params.get('autostart') === '1') return false;
  }
  return true;
}

interface VontaSplashScreenProps {
  visible: boolean;
  onComplete: () => void;
}

export function VontaSplashScreen({ visible, onComplete }: VontaSplashScreenProps) {
  const prefersReducedMotion = useReducedMotion();
  const [phase, setPhase] = useState<'visible' | 'fading'>('visible');

  useEffect(() => {
    if (!visible) return;
    hasPlayedSplashThisLoad = true;
    setPhase('visible');

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const fadeTimer = window.setTimeout(() => {
      setPhase('fading');
    }, HOLD_UNTIL_MS);

    const doneTimer = window.setTimeout(() => {
      onComplete();
    }, TOTAL_SPLASH_MS);

    return () => {
      window.clearTimeout(fadeTimer);
      window.clearTimeout(doneTimer);
      document.body.style.overflow = prevOverflow;
    };
  }, [visible, onComplete]);

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          key="vonta-splash"
          data-testid="vonta-splash-screen"
          data-splash-phase={phase}
          role="presentation"
          aria-label="VONTA — Precision at Every Pin."
          initial={{ opacity: 1 }}
          animate={{ opacity: phase === 'fading' ? 0 : 1 }}
          exit={{ opacity: 0 }}
          transition={{
            duration: FADEOUT_DURATION_MS / 1000,
            ease: [0.22, 1, 0.36, 1],
          }}
          style={{
            backgroundImage:
              'linear-gradient(to right, rgba(148, 163, 184, 0.08) 1px, transparent 1px), linear-gradient(to bottom, rgba(148, 163, 184, 0.08) 1px, transparent 1px)',
            backgroundSize: '48px 48px',
          }}
          className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#F4F3EF] px-6 text-[#1B2A4A] dark:bg-[#0E131B] dark:text-[#F1F5F9]"
        >
          <motion.div
            initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 14 }}
            animate={
              phase === 'fading'
                ? prefersReducedMotion
                  ? { opacity: 0 }
                  : { opacity: 0, y: -6, scale: 1.015 }
                : prefersReducedMotion
                  ? { opacity: 1 }
                  : { opacity: 1, y: 0, scale: 1 }
            }
            transition={{
              duration: phase === 'fading' ? 0.55 : 0.65,
              ease: [0.22, 1, 0.36, 1],
            }}
            className="flex flex-col items-center text-center"
          >
            <VontaWordmark className="h-10 w-auto sm:h-12 md:h-14" alt="VONTA" />

            <motion.div
              aria-hidden="true"
              initial={prefersReducedMotion ? { opacity: 1 } : { scaleX: 0, opacity: 0 }}
              animate={{ scaleX: 1, opacity: 1 }}
              transition={{ duration: 0.55, delay: 0.2, ease: [0.22, 1, 0.36, 1] }}
              className="mt-6 h-[2px] w-12 origin-center rounded-full bg-[#D4652F]"
            />

            <motion.p
              initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.55, delay: 0.3, ease: [0.22, 1, 0.36, 1] }}
              style={{ fontFamily: 'var(--font-display)' }}
              className="mt-6 text-[18px] font-medium tracking-[-0.02em] text-[#1B2A4A] dark:text-[#F1F5F9] sm:text-[21px]"
            >
              Precision at{' '}
              <em
                className="not-italic font-light text-[#A64011] dark:text-[#F0824B]"
                style={{ fontFamily: 'var(--font-editorial)' }}
              >
                Every Pin.
              </em>
            </motion.p>

            {/* Subtle 3-second architectural progress hairline */}
            <div
              aria-hidden="true"
              className="mt-8 h-[2px] w-36 overflow-hidden rounded-full bg-[#D9DEE2] dark:bg-[#283548]"
            >
              <motion.div
                initial={{ scaleX: 0 }}
                animate={{ scaleX: 1 }}
                transition={{
                  duration: HOLD_UNTIL_MS / 1000,
                  ease: [0.25, 0.1, 0.25, 1],
                }}
                className="h-full w-full origin-left bg-[#1B2A4A] dark:bg-[#F1F5F9]"
              />
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
