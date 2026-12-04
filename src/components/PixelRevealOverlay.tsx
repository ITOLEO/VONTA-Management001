import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  buildRtlPixelGridSpec,
  computeRtlCoverCellOpacity,
  type RtlPixelGridSpec,
} from '../utils/pixelRevealRtl';
import { isOpaqueCssColor } from '../utils/pixelTransition03';

export type PixelRevealPhase = 'hidden' | 'revealing' | 'revealed';

interface PixelRevealOverlayProps {
  /** Triggers right-to-left pixel mosaic reveal once true; resets to hidden when false. */
  active: boolean;
  reducedMotion?: boolean;
  durationMs?: number;
  onPhaseChange?: (phase: PixelRevealPhase) => void;
  children: ReactNode;
}

function resolveHostBackground(el: HTMLElement | null): string {
  if (!el || typeof window === 'undefined') return '#ffffff';
  const candidates: (Element | null | undefined)[] = [
    el.closest('section'),
    el.closest('.vt-vonta-ai-bridge'),
    el.parentElement,
    document.body,
    document.documentElement,
  ];
  for (const node of candidates) {
    if (!node) continue;
    const bg = window.getComputedStyle(node).backgroundColor;
    if (isOpaqueCssColor(bg)) return bg;
  }
  return '#ffffff';
}

export default function PixelRevealOverlay({
  active,
  reducedMotion = false,
  durationMs = 880,
  onPhaseChange,
  children,
}: PixelRevealOverlayProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const overlayRef = useRef<HTMLDivElement | null>(null);
  const cellRefs = useRef<(HTMLDivElement | null)[]>([]);
  const rafRef = useRef<number>(0);

  const [fillColor, setFillColor] = useState<string>('#ffffff');
  const [revealPhase, setRevealPhase] = useState<PixelRevealPhase>(() =>
    reducedMotion && active ? 'revealed' : 'hidden',
  );
  const [grid, setGrid] = useState<RtlPixelGridSpec>(() =>
    buildRtlPixelGridSpec(1380, 720, {
      resolution: 20,
      mobileResolution: 10,
      spread: 5,
      fillDuration: 0.05,
    }),
  );

  // Sync grid proportions & theme background color
  useEffect(() => {
    const overlay = overlayRef.current;
    if (!overlay) return;

    const syncGridAndColor = () => {
      const width = overlay.clientWidth || window.innerWidth || 1380;
      const height = overlay.clientHeight || 720;
      setFillColor(resolveHostBackground(overlay));
      setGrid((prev) => {
        const next = buildRtlPixelGridSpec(width, height, {
          resolution: 20,
          mobileResolution: 10,
          spread: 5,
          fillDuration: 0.05,
        });
        if (
          prev.cols === next.cols &&
          prev.rows === next.rows &&
          prev.fillDuration === next.fillDuration
        ) {
          return prev;
        }
        return next;
      });
    };

    syncGridAndColor();

    const ro = new ResizeObserver(syncGridAndColor);
    ro.observe(overlay);
    window.addEventListener('resize', syncGridAndColor, { passive: true });

    const mo = new MutationObserver(syncGridAndColor);
    mo.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-theme', 'class'],
    });

    return () => {
      ro.disconnect();
      window.removeEventListener('resize', syncGridAndColor);
      mo.disconnect();
    };
  }, []);

  // Run GPU-smooth RTL pixel sweep when active becomes true
  useEffect(() => {
    const container = containerRef.current;
    const overlay = overlayRef.current;
    if (!container || !overlay) return;

    if (rafRef.current) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = 0;
    }

    const paintCells = (progress: number) => {
      const cells = cellRefs.current;
      const { cellCount, thresholds, fillDuration } = grid;
      for (let i = 0; i < cellCount; i++) {
        const cell = cells[i];
        if (!cell) continue;
        cell.style.opacity = computeRtlCoverCellOpacity(
          progress,
          thresholds[i],
          fillDuration,
        ).toFixed(3);
      }
      container.dataset.pixelProgress = progress.toFixed(3);
    };

    if (reducedMotion) {
      paintCells(active ? 1 : 0);
      setRevealPhase(active ? 'revealed' : 'hidden');
      return;
    }

    if (!active) {
      paintCells(0);
      setRevealPhase('hidden');
      return;
    }

    paintCells(0);
    setRevealPhase('revealing');

    const totalMs = Math.max(240, durationMs);
    const startTs = performance.now();

    const step = (now: number) => {
      const rawT = Math.min(1, Math.max(0, (now - startTs) / totalMs));
      paintCells(rawT);

      if (rawT < 1) {
        rafRef.current = window.requestAnimationFrame(step);
      } else {
        rafRef.current = 0;
        paintCells(1);
        setRevealPhase('revealed');
      }
    };

    rafRef.current = window.requestAnimationFrame(step);

    return () => {
      if (rafRef.current) {
        window.cancelAnimationFrame(rafRef.current);
        rafRef.current = 0;
      }
    };
  }, [active, reducedMotion, durationMs, grid]);

  useEffect(() => {
    onPhaseChange?.(revealPhase);
  }, [onPhaseChange, revealPhase]);

  cellRefs.current.length = grid.cellCount;

  return (
    <div
      ref={containerRef}
      data-testid="vonta-ai-dashboard-reveal"
      data-reveal-state={revealPhase}
      data-pixel-progress={revealPhase === 'revealed' ? '1.000' : '0.000'}
      className="vt-vonta-pixel-reveal-wrap"
    >
      <div
        className={`vt-vonta-pixel-dashboard-content ${
          revealPhase === 'hidden' ? 'is-concealed' : 'is-visible'
        }`}
        aria-hidden={revealPhase === 'hidden' ? 'true' : undefined}
      >
        {children}
      </div>

      <div
        ref={overlayRef}
        data-testid="vonta-ai-pixel-overlay"
        data-pixel-direction="rtl"
        data-pixel-cols={String(grid.cols)}
        data-pixel-rows={String(grid.rows)}
        aria-hidden="true"
        className={`vt-vonta-pixel-overlay ${
          revealPhase === 'revealed' ? 'is-complete' : ''
        }`}
        style={{
          gridTemplateColumns: `repeat(${grid.cols}, minmax(0, 1fr))`,
          gridTemplateRows: `repeat(${grid.rows}, minmax(0, 1fr))`,
        }}
      >
        {Array.from({ length: grid.cellCount }, (_, idx) => (
          <div
            key={idx}
            ref={(el) => {
              cellRefs.current[idx] = el;
            }}
            className="vt-vonta-pixel-cell"
            style={{ backgroundColor: fillColor }}
          />
        ))}
      </div>
    </div>
  );
}
