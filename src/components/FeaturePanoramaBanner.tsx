import { motion, useReducedMotion } from 'motion/react';

interface FeaturePanoramaBannerProps {
  className?: string;
}

const EASE_OUT_EXPO: [number, number, number, number] = [0.22, 1, 0.36, 1];

export default function FeaturePanoramaBanner({ className = '' }: FeaturePanoramaBannerProps) {
  const prefersReducedMotion = useReducedMotion();

  return (
    <motion.figure
      data-testid="feature-panorama-banner"
      initial={prefersReducedMotion ? false : { opacity: 0, y: -44 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.62, ease: EASE_OUT_EXPO }}
      className={`m-0 w-full overflow-hidden bg-[#E4D9C8] dark:bg-[#161E2B] ${className}`}
    >
      <motion.img
        src="/media/hero.webp"
        alt="A construction crew at work on a concrete building in Indonesia, illustrated in ink"
        fetchPriority="high"
        initial={prefersReducedMotion ? false : { scale: 1.06, y: -18 }}
        animate={{ scale: 1, y: 0 }}
        transition={{ duration: 0.78, ease: EASE_OUT_EXPO }}
        className="block h-[clamp(155px,17vw,270px)] w-full object-cover object-[center_46%] transition-[filter] duration-200 dark:brightness-[0.84] dark:contrast-[1.06]"
      />
    </motion.figure>
  );
}
