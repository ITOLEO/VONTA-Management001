import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  HERO_VIDEO_PHRASES,
  computeHeroVideoMorph,
  pickHeroPhraseIndex,
} from '../utils/heroVideoMorph';

export const HERO_VIDEO_WEB_SRC = '/media/vonta-hero.mp4';
export const HERO_VIDEO_ORIGINAL_SRC = '/assets/aistudio/VONTA_MOCKUP_video_80582a45.mp4';
export const HERO_VIDEO_POSTER_SRC = '/media/vonta-hero-poster.jpg';

interface HeroVideoStageProps {
  onNavbarSolidChange?: (solid: boolean) => void;
}

export default function HeroVideoStage({ onNavbarSolidChange }: HeroVideoStageProps) {
  const prefersReducedMotion = Boolean(useReducedMotion());
  const stageRef = useRef<HTMLElement>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const topScrimRef = useRef<HTMLDivElement>(null);
  const bottomScrimRef = useRef<HTMLDivElement>(null);
  const captionRef = useRef<HTMLDivElement>(null);
  const lastSolidRef = useRef<boolean | null>(null);
  const [phraseIndex, setPhraseIndex] = useState(0);

  // Keep full-duration video playing smoothly without ever trimming or resetting on scroll
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    const tryPlay = () => {
      if (video.paused) {
        void video.play().catch(() => {
          // Ignore autoplay promise rejections until next interaction/frame
        });
      }
    };

    tryPlay();

    const handleCanPlay = () => tryPlay();
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') tryPlay();
    };
    const handleTimeUpdate = () => {
      const nextIdx = pickHeroPhraseIndex(video.currentTime, video.duration || 47.6);
      setPhraseIndex((prev) => (prev === nextIdx ? prev : nextIdx));
    };

    video.addEventListener('canplay', handleCanPlay);
    video.addEventListener('timeupdate', handleTimeUpdate);
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      video.removeEventListener('canplay', handleCanPlay);
      video.removeEventListener('timeupdate', handleTimeUpdate);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, []);

  // Scroll-linked parallax & progressive morph into rounded block (GPU compositor only)
  useEffect(() => {
    let rafId = 0;

    const applyMorph = () => {
      rafId = 0;
      const stage = stageRef.current;
      const frame = frameRef.current;
      const video = videoRef.current;
      const topScrim = topScrimRef.current;
      const bottomScrim = bottomScrimRef.current;
      const caption = captionRef.current;
      if (!stage || !frame) return;

      const rect = stage.getBoundingClientRect();
      const viewportHeight = window.innerHeight || 900;
      const viewportWidth = window.innerWidth || 1440;
      const scrollableDistance = Math.max(1, stage.offsetHeight - viewportHeight);
      const rawProgress = -rect.top / scrollableDistance;

      const morph = computeHeroVideoMorph(rawProgress, viewportWidth, prefersReducedMotion);

      frame.style.clipPath = morph.clipPath;
      frame.style.setProperty('-webkit-clip-path', morph.clipPath);
      frame.dataset.morphStage =
        morph.progress < 0.16
          ? 'full-bleed'
          : morph.progress < 0.36
            ? 'below-nav'
            : morph.progress < 0.66
              ? 'block'
              : 'compact-height';

      if (video) {
        video.style.transform = `translate3d(0, ${morph.videoTranslateYPct}%, 0) scale(${morph.videoScale})`;
      }

      if (topScrim) {
        topScrim.style.opacity = String(morph.topScrimOpacity);
      }

      if (bottomScrim) {
        bottomScrim.style.transform = `translate3d(0, ${-morph.insetBottomPx}px, 0)`;
      }

      if (caption) {
        caption.style.transform = `translate3d(${morph.insetXPx}px, ${-morph.insetBottomPx}px, 0)`;
      }

      if (lastSolidRef.current !== morph.navbarSolid) {
        lastSolidRef.current = morph.navbarSolid;
        onNavbarSolidChange?.(morph.navbarSolid);
      }
    };

    const scheduleMorph = () => {
      if (rafId === 0) {
        rafId = window.requestAnimationFrame(applyMorph);
      }
    };

    applyMorph();
    window.addEventListener('scroll', scheduleMorph, { passive: true });
    window.addEventListener('resize', scheduleMorph, { passive: true });

    return () => {
      if (rafId !== 0) window.cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', scheduleMorph);
      window.removeEventListener('resize', scheduleMorph);
    };
  }, [prefersReducedMotion, onNavbarSolidChange]);

  return (
    <section
      ref={stageRef}
      data-testid="hero-video-stage"
      aria-label="VONTA platform showcase video"
      className={prefersReducedMotion ? 'vt-hero-stage vt-hero-stage-reduced' : 'vt-hero-stage'}
    >
      <div className="vt-hero-sticky">
        <div ref={frameRef} data-testid="hero-video-frame" className="vt-hero-frame">
          <video
            ref={videoRef}
            data-testid="hero-video-player"
            className="vt-hero-video"
            autoPlay
            muted
            loop
            playsInline
            preload="auto"
            poster={HERO_VIDEO_POSTER_SRC}
            aria-hidden="true"
          >
            <source src={HERO_VIDEO_WEB_SRC} type="video/mp4" />
            <source src={HERO_VIDEO_ORIGINAL_SRC} type="video/mp4" />
          </video>

          {/* Subtle top scrim ensures WCAG AA legibility for white navbar over bright frames */}
          <div ref={topScrimRef} className="vt-hero-scrim-top" aria-hidden="true" />

          {/* Subtle bottom scrim anchors bottom-left editorial phrase over any video luminance */}
          <div ref={bottomScrimRef} className="vt-hero-scrim-bottom" aria-hidden="true" />

          <div ref={captionRef} className="vt-hero-caption">
            <AnimatePresence mode="wait">
              <motion.p
                key={HERO_VIDEO_PHRASES[phraseIndex]}
                initial={prefersReducedMotion ? false : { opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -10 }}
                transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
                className="vt-hero-caption-text"
              >
                {HERO_VIDEO_PHRASES[phraseIndex]}
              </motion.p>
            </AnimatePresence>
          </div>
        </div>
      </div>
    </section>
  );
}
