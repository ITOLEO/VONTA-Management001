import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { useReducedMotion } from 'motion/react';
import {
  SPLASH_TIMING,
  computeSplashFrameState,
  computeSplashResponsiveMetrics,
  type SplashPhase,
} from '../utils/vontaSplashAnimation';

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
  const prefersReducedMotion = Boolean(useReducedMotion());
  const rawId = useId().replace(/:/g, '');
  const cutoutMaskId = `vonta-cutout-mask-${rawId}`;
  const shadeMaskId = `vonta-shade-mask-${rawId}`;
  const shadeGradId = `vonta-shade-grad-${rawId}`;

  const containerRef = useRef<HTMLDivElement | null>(null);
  const curtainRectRef = useRef<SVGRectElement | null>(null);
  const maskGroupRef = useRef<SVGGElement | null>(null);
  const maskTextRef = useRef<SVGTextElement | null>(null);
  const solidGroupRef = useRef<SVGGElement | null>(null);
  const solidTextRef = useRef<SVGTextElement | null>(null);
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

      const tx = metrics.cx + metrics.targetOffsetX * frame.shiftProgress;
      const ty = metrics.cy + metrics.targetOffsetY * frame.shiftProgress;
      const transform = `translate(${metrics.cx}, ${metrics.cy}) scale(${frame.scale.toFixed(4)}) translate(${-tx.toFixed(2)}, ${-ty.toFixed(2)})`;

      if (maskGroupRef.current) {
        maskGroupRef.current.setAttribute('transform', transform);
      }
      if (solidGroupRef.current) {
        solidGroupRef.current.setAttribute('transform', transform);
      }
      if (maskTextRef.current) {
        maskTextRef.current.setAttribute('fill-opacity', frame.cutoutOpacity.toFixed(4));
      }
      if (curtainRectRef.current) {
        curtainRectRef.current.setAttribute('opacity', frame.curtainOpacity.toFixed(4));
      }
      if (solidTextRef.current) {
        solidTextRef.current.setAttribute('opacity', frame.solidOpacity.toFixed(4));
        solidTextRef.current.style.filter =
          frame.shadeBlurPx > 0.05 ? `blur(${frame.shadeBlurPx}px)` : 'none';
      }

      // Directional shade-in gradient stops across "VONTA"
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
      if (solidTextRef.current) {
        if (frame.shadeSweepProgress >= 0.995) {
          solidTextRef.current.removeAttribute('mask');
        } else {
          solidTextRef.current.setAttribute('mask', `url(#${shadeMaskId})`);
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
    metrics.targetOffsetX,
    metrics.targetOffsetY,
    shadeMaskId,
  ]);

  if (!visible) return null;

  const textStyle = {
    fontFamily: 'var(--font-display)',
    fontWeight: 700,
    fontSize: `${metrics.fontSize}px`,
    letterSpacing: '0.06em',
  } as const;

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
            x1={metrics.cx - metrics.fontSize * 2.15}
            y1={metrics.cy - metrics.fontSize * 0.45}
            x2={metrics.cx + metrics.fontSize * 2.15}
            y2={metrics.cy + metrics.fontSize * 0.45}
          >
            <stop offset="0%" stopColor="white" stopOpacity="1" />
            <stop ref={shadeStopTrailRef} offset="0%" stopColor="white" stopOpacity="0" />
            <stop ref={shadeStopLeadRef} offset="0%" stopColor="white" stopOpacity="0" />
            <stop offset="100%" stopColor="white" stopOpacity="0" />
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
              <text
                ref={maskTextRef}
                x={metrics.cx}
                y={metrics.cy}
                textAnchor="middle"
                dominantBaseline="central"
                fill="black"
                style={textStyle}
              >
                VONTA
              </text>
            </g>
          </mask>
        </defs>

        {/* Solid VONTA canvas curtain with vector letterform cutout */}
        <rect
          ref={curtainRectRef}
          x="0"
          y="0"
          width={metrics.width}
          height={metrics.height}
          mask={`url(#${cutoutMaskId})`}
          style={{ fill: 'var(--vonta-bg-canvas)' }}
        />

        {/* Foreground "VONTA" wordmark that shades in solidly, then turns transparent into the cutout */}
        <g ref={solidGroupRef}>
          <text
            ref={solidTextRef}
            x={metrics.cx}
            y={metrics.cy}
            textAnchor="middle"
            dominantBaseline="central"
            style={{
              ...textStyle,
              fill: 'var(--vonta-text-primary)',
            }}
          >
            VONTA
          </text>
        </g>
      </svg>
    </div>
  );
}
