import { useEffect, useRef } from 'react';
import { useReducedMotion } from 'motion/react';
import {
  computeVontaBandProgress,
  computeVontaBandState,
} from '../utils/vontaRevealBandMath';
import { VontaWordmark } from './VontaWordmark';

interface VontaExpandBandProps {
  id?: string;
}

export default function VontaExpandBand({ id = 'field-pin-qc' }: VontaExpandBandProps) {
  const prefersReducedMotion = Boolean(useReducedMotion());
  const sectionRef = useRef<HTMLElement>(null);
  const bluePanelRef = useRef<HTMLDivElement>(null);
  const logoWrapRef = useRef<HTMLDivElement>(null);
  const copyRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const section = sectionRef.current;
    const panel = bluePanelRef.current;
    const logoWrap = logoWrapRef.current;
    const copy = copyRef.current;
    if (!section || !panel) return;

    let rafId = 0;

    const applyGeometry = () => {
      rafId = 0;
      const rect = section.getBoundingClientRect();
      const viewportHeight = window.innerHeight || 900;
      const width = rect.width || section.clientWidth || 1440;
      const height = rect.height || section.clientHeight || 396;
      const isCompact = width <= 640;
      const startBoxSizePx = isCompact ? 128 : 156;
      const logoEndTranslateYPx = isCompact ? -58 : -64;
      const copyBaseOffsetPx = isCompact ? 32 : 36;
      const endInsetXPx = isCompact ? 12 : Math.max(20, (width - 1400) / 2);
      const endInsetYPx = isCompact ? 10 : 14;
      const endRadiusPx = isCompact ? 20 : 24;

      const progress = computeVontaBandProgress(rect.top, viewportHeight, {
        startTopRatio: 0.62,
        endTopRatio: 0.22,
      });

      const state = computeVontaBandState(progress, width, height, {
        startBoxSizePx,
        startRadiusPx: 30,
        endRadiusPx,
        endInsetXPx,
        endInsetYPx,
        logoStartScale: 1,
        logoEndScale: 1.12,
        logoEndTranslateYPx,
        reducedMotion: prefersReducedMotion,
      });

      panel.style.clipPath = state.clipPath;
      panel.style.setProperty('-webkit-clip-path', state.clipPath);
      section.dataset.expandProgress = state.progress.toFixed(3);
      section.dataset.boxWidth = String(Math.round(state.boxWidthPx));
      section.dataset.boxHeight = String(Math.round(state.boxHeightPx));
      section.dataset.endRadius = String(Math.round(state.radiusPx));
      section.dataset.copyOpacity = state.copyOpacity.toFixed(3);

      if (logoWrap) {
        logoWrap.style.transform = `translate3d(0, ${state.logoTranslateYPx.toFixed(2)}px, 0) scale(${state.logoScale.toFixed(4)})`;
      }

      if (copy) {
        copy.style.opacity = state.copyOpacity.toFixed(3);
        copy.style.transform = `translate3d(-50%, calc(-50% + ${(copyBaseOffsetPx + state.copyTranslateYPx).toFixed(2)}px), 0)`;
      }
    };

    const scheduleUpdate = () => {
      if (rafId === 0) {
        rafId = window.requestAnimationFrame(applyGeometry);
      }
    };

    applyGeometry();
    window.addEventListener('scroll', scheduleUpdate, { passive: true });
    window.addEventListener('resize', scheduleUpdate, { passive: true });
    const ro = new ResizeObserver(scheduleUpdate);
    ro.observe(section);

    return () => {
      if (rafId !== 0) window.cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', scheduleUpdate);
      window.removeEventListener('resize', scheduleUpdate);
      ro.disconnect();
    };
  }, [prefersReducedMotion]);

  return (
    <section
      ref={sectionRef}
      id={id}
      data-testid="vonta-brand-expand-band"
      data-expand-progress="0.000"
      aria-label="VONTA platform precision showcase"
      className="vt-band vt-vonta-expand-band"
    >
      <div
        ref={bluePanelRef}
        data-testid="vonta-brand-expand-panel"
        className="vt-vonta-expand-panel"
      >
        <div
          ref={logoWrapRef}
          data-testid="vonta-white-wordmark"
          className="vt-vonta-expand-logo-wrap"
        >
          <VontaWordmark className="vt-vonta-expand-wordmark" alt="VONTA" />
        </div>

        <div
          ref={copyRef}
          data-testid="vonta-expand-copy"
          className="vt-vonta-expand-copy"
        >
          <h2 className="vt-vonta-expand-heading">Precision at every Pin.</h2>
          <p className="vt-vonta-expand-sub">
            Every calibrated drawing, 3D room, field photo, and site budget opens into one
            connected workspace built for live construction.
          </p>
        </div>
      </div>
    </section>
  );
}
