import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { useReducedMotion } from 'motion/react';
import {
  SPLASH_TIMING,
  computeSplashFrameState,
  computeSplashResponsiveMetrics,
  type SplashPhase,
} from '../utils/vontaSplashAnimation';

/**
 * Exact faceted orange V emblem vector paths measured from the 394x320 emblem bounds
 * inside Vonta_Precision_Logo_Lockup_678aa628.png:
 * - Left facet: bright warm orange (#FD7F24) folding diagonally from the inner notch to the bottom-left tip.
 * - Right facet: deep vibrant orange (#FB5701) forming the bold right arm & base bevel.
 * - Silhouette: unified outer contour for crisp infinite-scale zoom-through cutout masking.
 */
const VONTA_EMBLEM_VB_W = 394;
const VONTA_EMBLEM_VB_H = 320;
const VONTA_EMBLEM_SILHOUETTE_PATH =
  'M 0 0 L 121 0 L 199 172 L 278 0 L 394 0 L 224 320 L 162 320 Z';
const VONTA_EMBLEM_LEFT_FACET_PATH = 'M 0 0 L 121 0 L 199 172 L 162 320 Z';
const VONTA_EMBLEM_RIGHT_FACET_PATH = 'M 278 0 L 394 0 L 224 320 L 162 320 L 199 172 Z';

let hasPlayedSplashThisLoad = false;

export function shouldShowLandingSplash(search: string): boolean {
  if (typeof window !== 'undefined') {
    const params = new URLSearchParams(search);
    if (params.get('splash') === '1') return true;
    if (params.get('autostart') === '1') return false;
  }
  if (hasPlayedSplashThisLoad) return false;
  return true;
}

interface VontaSplashScreenProps {
  visible: boolean;
  onComplete: () => void;
}

export function VontaSplashScreen({ visible, onComplete }: VontaSplashScreenProps) {
  const prefersReducedMotion = Boolean(useReducedMotion());
  const rawId = useId().replace(/:/g, '');
  const cutoutMaskId = `vonta-cutout-mask-${rawId}`;
  const shadeMaskId = `vonta-shade-mask-${rawId}`;
  const shadeGradId = `vonta-shade-grad-${rawId}`;
  const leftFacetGradId = `vonta-emblem-left-${rawId}`;
  const rightFacetGradId = `vonta-emblem-right-${rawId}`;

  const containerRef = useRef<HTMLDivElement | null>(null);
  const curtainRectRef = useRef<SVGRectElement | null>(null);
  const maskGroupRef = useRef<SVGGElement | null>(null);
  const maskLockupRef = useRef<SVGGElement | null>(null);
  const solidGroupRef = useRef<SVGGElement | null>(null);
  const solidLockupRef = useRef<SVGGElement | null>(null);
  const shadeStopLeadRef = useRef<SVGStopElement | null>(null);
  const shadeStopTrailRef = useRef<SVGStopElement | null>(null);

  const [viewport, setViewport] = useState(() => ({
    width: typeof window !== 'undefined' ? window.innerWidth : 1440,
    height: typeof window !== 'undefined' ? window.innerHeight : 900,
  }));

  useLayoutEffect(() => {
    if (!visible) return;
    const updateSize = () => {
      const el = containerRef.current;
      const w = el?.clientWidth || window.innerWidth || 1440;
      const h = el?.clientHeight || window.innerHeight || 900;
      setViewport((prev) => (prev.width === w && prev.height === h ? prev : { width: w, height: h }));
    };
    updateSize();
    window.addEventListener('resize', updateSize);
    return () => window.removeEventListener('resize', updateSize);
  }, [visible]);

  const metrics = computeSplashResponsiveMetrics(viewport.width, viewport.height);

  // Proportional horizontal lockup: [Faceted V Emblem] + gap + "VONTA"
  const emblemH = metrics.fontSize * 0.84;
  const emblemW = emblemH * (VONTA_EMBLEM_VB_W / VONTA_EMBLEM_VB_H);
  const lockupGap = metrics.fontSize * 0.16;
  const estimatedTextW = metrics.fontSize * 3.74;
  const totalLockupW = emblemW + lockupGap + estimatedTextW;
  const fitScale = Math.min(1, (metrics.width * 0.86) / totalLockupW);
  const scaledFs = metrics.fontSize * fitScale;
  const scaledEmblemH = emblemH * fitScale;
  const scaledEmblemW = emblemW * fitScale;
  const scaledGap = lockupGap * fitScale;
  const scaledTotalW = totalLockupW * fitScale;

  const lockupLeftX = metrics.cx - scaledTotalW / 2;
  const emblemX = lockupLeftX;
  const emblemY = metrics.cy - scaledEmblemH / 2 - scaledFs * 0.015;
  const emblemScale = scaledEmblemH / VONTA_EMBLEM_VB_H;
  const emblemTransform = `translate(${emblemX.toFixed(2)}, ${emblemY.toFixed(2)}) scale(${emblemScale.toFixed(4)})`;
  const textX = lockupLeftX + scaledEmblemW + scaledGap;

  // Aim zoom-through straight through the thick upper-left stem/diagonal junction of "N"
  const zoomTargetOffsetX = scaledFs * 0.42;
  const zoomTargetOffsetY = -scaledFs * 0.12;

  useEffect(() => {
    if (!visible) return;
    hasPlayedSplashThisLoad = true;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    let rafId = 0;
    let finished = false;
    let lastReportedPhase: SplashPhase | null = null;
    let lastFrameTime: number | null = null;
    let elapsedMs = 0;
    const totalDuration = prefersReducedMotion
      ? SPLASH_TIMING.reducedTotalMs
      : SPLASH_TIMING.totalMs;

    const finishSplash = () => {
      if (finished) return;
      finished = true;
      window.cancelAnimationFrame(rafId);
      onComplete();
    };

    const applyFrame = (ms: number) => {
      const frame = computeSplashFrameState(ms, {
        reducedMotion: prefersReducedMotion,
      });

      if (frame.phase !== lastReportedPhase) {
        lastReportedPhase = frame.phase;
        if (containerRef.current) {
          containerRef.current.setAttribute('data-splash-phase', frame.phase);
          containerRef.current.style.pointerEvents =
            frame.phase === 'zoom-through' || frame.phase === 'done' ? 'none' : 'auto';
        }
      }

      const tx = metrics.cx + zoomTargetOffsetX * frame.shiftProgress;
      const ty = metrics.cy + zoomTargetOffsetY * frame.shiftProgress;
      const transform = `translate(${metrics.cx}, ${metrics.cy}) scale(${frame.scale.toFixed(4)}) translate(${-tx.toFixed(2)}, ${-ty.toFixed(2)})`;

      if (maskGroupRef.current) {
        maskGroupRef.current.setAttribute('transform', transform);
      }
      if (solidGroupRef.current) {
        solidGroupRef.current.setAttribute('transform', transform);
      }
      if (maskLockupRef.current) {
        maskLockupRef.current.setAttribute('opacity', frame.cutoutOpacity.toFixed(4));
      }
      if (curtainRectRef.current) {
        curtainRectRef.current.setAttribute('opacity', frame.curtainOpacity.toFixed(4));
      }
      if (solidLockupRef.current) {
        solidLockupRef.current.setAttribute('opacity', frame.solidOpacity.toFixed(4));
        solidLockupRef.current.style.filter =
          frame.shadeBlurPx > 0.05 ? `blur(${frame.shadeBlurPx}px)` : 'none';
      }

      // Directional shade-in gradient stops sweeping smoothly across [V Emblem] + "VONTA"
      const lead = Math.min(1, frame.shadeSweepProgress * 1.35);
      const trail = Math.max(0, frame.shadeSweepProgress * 1.35 - 0.35);
      if (shadeStopTrailRef.current) {
        shadeStopTrailRef.current.setAttribute('offset', `${(trail * 100).toFixed(1)}%`);
        shadeStopTrailRef.current.setAttribute(
          'stop-opacity',
          frame.shadeSweepProgress > 0.01 ? '1' : '0'
        );
      }
      if (shadeStopLeadRef.current) {
        shadeStopLeadRef.current.setAttribute('offset', `${(lead * 100).toFixed(1)}%`);
        shadeStopLeadRef.current.setAttribute(
          'stop-opacity',
          frame.shadeSweepProgress >= 0.98 ? '1' : '0'
        );
      }
      if (solidLockupRef.current) {
        if (frame.shadeSweepProgress >= 0.995) {
          solidLockupRef.current.removeAttribute('mask');
        } else {
          solidLockupRef.current.setAttribute('mask', `url(#${shadeMaskId})`);
        }
      }

      return frame;
    };

    // Paint initial frame immediately before first rAF tick
    applyFrame(0);

    const tick = () => {
      if (finished) return;
      const now = performance.now();
      if (lastFrameTime === null) {
        lastFrameTime = now;
      } else {
        const dt = Math.min(160, Math.max(0, now - lastFrameTime));
        lastFrameTime = now;
        elapsedMs += dt;
      }

      const frame = applyFrame(elapsedMs);
      if (elapsedMs >= totalDuration || frame.phase === 'done') {
        finishSplash();
        return;
      }
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    const safetyTimer = window.setTimeout(finishSplash, totalDuration + 8000);

    return () => {
      finished = true;
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(safetyTimer);
      document.body.style.overflow = prevOverflow;
    };
  }, [
    visible,
    onComplete,
    prefersReducedMotion,
    metrics.cx,
    metrics.cy,
    zoomTargetOffsetX,
    zoomTargetOffsetY,
    shadeMaskId,
  ]);

  if (!visible) return null;

  const textStyle = {
    fontFamily: 'var(--font-display)',
    fontWeight: 700,
    fontSize: `${scaledFs}px`,
    letterSpacing: '0.06em',
  } as const;

  const sweepHalfW = scaledTotalW * 0.56;

  return (
    <div
      ref={containerRef}
      data-testid="vonta-splash-screen"
      data-splash-phase="shade-in"
      role="presentation"
      aria-label="VONTA"
      className="pointer-events-auto fixed inset-0 z-50 overflow-hidden select-none"
    >
      <svg
        width="100%"
        height="100%"
        viewBox={`0 0 ${metrics.width} ${metrics.height}`}
        preserveAspectRatio="xMidYMid slice"
        className="block h-full w-full"
        aria-hidden="true"
      >
        <defs>
          <linearGradient
            id={shadeGradId}
            gradientUnits="userSpaceOnUse"
            x1={metrics.cx - sweepHalfW}
            y1={metrics.cy - scaledFs * 0.45}
            x2={metrics.cx + sweepHalfW}
            y2={metrics.cy + scaledFs * 0.45}
          >
            <stop offset="0%" stopColor="white" stopOpacity="1" />
            <stop ref={shadeStopTrailRef} offset="0%" stopColor="white" stopOpacity="0" />
            <stop ref={shadeStopLeadRef} offset="0%" stopColor="white" stopOpacity="0" />
            <stop offset="100%" stopColor="white" stopOpacity="0" />
          </linearGradient>

          <linearGradient id={leftFacetGradId} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#FF862A" />
            <stop offset="100%" stopColor="#FA711B" />
          </linearGradient>

          <linearGradient id={rightFacetGradId} x1="25%" y1="0%" x2="75%" y2="100%">
            <stop offset="0%" stopColor="#FD5D04" />
            <stop offset="100%" stopColor="#EE4A00" />
          </linearGradient>

          <mask id={shadeMaskId}>
            <rect
              x="0"
              y="0"
              width={metrics.width}
              height={metrics.height}
              fill={`url(#${shadeGradId})`}
            />
          </mask>

          <mask
            id={cutoutMaskId}
            maskUnits="userSpaceOnUse"
            x="0"
            y="0"
            width={metrics.width}
            height={metrics.height}
          >
            <rect x="0" y="0" width={metrics.width} height={metrics.height} fill="white" />
            <g ref={maskGroupRef}>
              <g ref={maskLockupRef} opacity="0">
                <path
                  d={VONTA_EMBLEM_SILHOUETTE_PATH}
                  transform={emblemTransform}
                  fill="black"
                />
                <text
                  x={textX}
                  y={metrics.cy}
                  textAnchor="start"
                  dominantBaseline="central"
                  fill="black"
                  style={textStyle}
                >
                  VONTA
                </text>
              </g>
            </g>
          </mask>
        </defs>

        {/* Solid VONTA canvas curtain with unified V-emblem + VONTA letterform cutout */}
        <rect
          ref={curtainRectRef}
          x="0"
          y="0"
          width={metrics.width}
          height={metrics.height}
          mask={`url(#${cutoutMaskId})`}
          style={{ fill: 'var(--vonta-bg-canvas)' }}
        />

        {/* Foreground faceted V emblem + "VONTA" wordmark sharing identical shade-in, dissolve, and zoom-through */}
        <g ref={solidGroupRef}>
          <g ref={solidLockupRef} data-testid="vonta-splash-lockup">
            <g transform={emblemTransform} data-testid="vonta-splash-emblem">
              <path d={VONTA_EMBLEM_LEFT_FACET_PATH} fill={`url(#${leftFacetGradId})`} />
              <path d={VONTA_EMBLEM_RIGHT_FACET_PATH} fill={`url(#${rightFacetGradId})`} />
            </g>
            <text
              x={textX}
              y={metrics.cy}
              textAnchor="start"
              dominantBaseline="central"
              style={{
                ...textStyle,
                fill: 'var(--vonta-text-primary)',
              }}
            >
              VONTA
            </text>
          </g>
        </g>
      </svg>
    </div>
  );
}
