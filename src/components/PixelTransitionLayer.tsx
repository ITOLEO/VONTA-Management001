import { useEffect, useRef, useState, type RefObject } from 'react';
import {
  buildPixelGridSpec,
  computePixelCellOpacity,
  computePixelCoverProgress,
  isOpaqueCssColor,
  type PixelGridSpec,
  type PixelTransitionConfig,
} from '../utils/pixelTransition03';

interface PixelTransitionLayerProps {
  /** Reference to the scroll track / outgoing section container whose bottom edge drives the exit wave. */
  triggerRef: RefObject<HTMLElement | null>;
  config?: PixelTransitionConfig;
}

function readDataNumber(el: HTMLElement | null, attr: string): number | undefined {
  if (!el) return undefined;
  const raw = el.getAttribute(attr);
  if (raw == null || raw.trim() === '') return undefined;
  const parsed = Number(raw);
  return Number.isFinite(parsed) ? parsed : undefined;
}

function resolveIncomingColor(hostEl: HTMLElement | null): string {
  if (!hostEl || typeof window === 'undefined') return '#ffffff';
  const section = hostEl.closest('section') ?? hostEl;

  const explicit = section.getAttribute('data-st-fill-color');
  if (explicit && isOpaqueCssColor(explicit)) {
    return explicit.trim();
  }

  // Prefer adjacent incoming sibling; if outgoing section is last child of <main>, check <main>'s next sibling (e.g. <footer>)
  const candidates: (Element | null | undefined)[] = [
    section.nextElementSibling,
    section.parentElement?.nextElementSibling,
    section.parentElement,
    document.body,
    document.documentElement,
  ];

  for (const el of candidates) {
    if (!el) continue;
    const bg = window.getComputedStyle(el).backgroundColor;
    if (isOpaqueCssColor(bg)) return bg;
  }

  return '#ffffff';
}

function resolveIncomingElement(hostEl: HTMLElement | null): Element | null {
  if (!hostEl) return null;
  const section = hostEl.closest('section') ?? hostEl;
  return section.nextElementSibling ?? section.parentElement?.nextElementSibling ?? null;
}

export default function PixelTransitionLayer({
  triggerRef,
  config = {},
}: PixelTransitionLayerProps) {
  const layerRef = useRef<HTMLDivElement | null>(null);
  const cellRefs = useRef<(HTMLDivElement | null)[]>([]);
  const [fillColor, setFillColor] = useState<string>('#ffffff');
  const [grid, setGrid] = useState<PixelGridSpec>(() =>
    buildPixelGridSpec(1440, 900, config),
  );

  const cfgRef = useRef(config);
  cfgRef.current = config;

  // Resolve grid dimensions & VONTA incoming background color on mount, resize, and theme changes
  useEffect(() => {
    const layer = layerRef.current;
    if (!layer) return;

    const readMergedConfig = (): PixelTransitionConfig => {
      const hostSection = layer.closest('section');
      return {
        resolution:
          readDataNumber(hostSection, 'data-st-03') ?? cfgRef.current.resolution ?? 20,
        mobileResolution:
          readDataNumber(hostSection, 'data-st-mobile-resolution') ??
          cfgRef.current.mobileResolution ??
          10,
        mobileBreakpoint: cfgRef.current.mobileBreakpoint ?? 768,
        spread: readDataNumber(hostSection, 'data-st-spread') ?? cfgRef.current.spread ?? 5,
        fillDuration:
          readDataNumber(hostSection, 'data-st-fill-duration') ??
          cfgRef.current.fillDuration ??
          0.03,
        layerHeightRatio: cfgRef.current.layerHeightRatio ?? 0.64,
        coverStartBottomRatio: cfgRef.current.coverStartBottomRatio ?? 1.0,
        coverEndBottomRatio: cfgRef.current.coverEndBottomRatio ?? 0.2,
      };
    };

    const syncColorAndGrid = () => {
      const merged = readMergedConfig();
      const width = layer.clientWidth || window.innerWidth || 1440;
      const vh = window.innerHeight || 900;
      setFillColor(resolveIncomingColor(layer));
      setGrid((prev) => {
        const next = buildPixelGridSpec(width, vh, merged);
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

    syncColorAndGrid();

    const ro = new ResizeObserver(syncColorAndGrid);
    ro.observe(layer);
    window.addEventListener('resize', syncColorAndGrid, { passive: true });

    const mo = new MutationObserver(syncColorAndGrid);
    mo.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-theme', 'class'],
    });

    return () => {
      ro.disconnect();
      window.removeEventListener('resize', syncColorAndGrid);
      mo.disconnect();
    };
  }, []);

  // Drive cell opacities smoothly with scroll via direct DOM manipulation (zero 60Hz React renders)
  useEffect(() => {
    const layer = layerRef.current;
    if (!layer) return;

    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let rafId = 0;

    const applyScroll = () => {
      rafId = 0;
      const triggerEl = triggerRef.current;
      if (!triggerEl) return;

      const vh = window.innerHeight || 900;
      const trackBottom = triggerEl.getBoundingClientRect().bottom;
      const incomingEl = resolveIncomingElement(layer);
      const incomingHeightPx = incomingEl ? incomingEl.getBoundingClientRect().height : undefined;
      const merged: PixelTransitionConfig = {
        layerHeightRatio: cfgRef.current.layerHeightRatio ?? 0.64,
        coverStartBottomRatio: cfgRef.current.coverStartBottomRatio ?? 1.0,
        coverEndBottomRatio: cfgRef.current.coverEndBottomRatio ?? 0.2,
        incomingHeightPx,
      };

      const progress = reduceMotion
        ? 0
        : computePixelCoverProgress(trackBottom, vh, merged);

      layer.dataset.pixelProgress = progress.toFixed(3);
      layer.style.visibility = progress <= 0.001 ? 'hidden' : 'visible';

      const cells = cellRefs.current;
      const thresholds = grid.thresholds;
      const dur = grid.fillDuration;

      for (let i = 0; i < grid.cellCount; i++) {
        const cell = cells[i];
        if (!cell) continue;
        const op = computePixelCellOpacity(progress, thresholds[i], dur);
        cell.style.opacity = op.toFixed(3);
      }
    };

    const schedule = () => {
      if (rafId === 0) {
        rafId = window.requestAnimationFrame(applyScroll);
      }
    };

    applyScroll();
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule, { passive: true });

    return () => {
      if (rafId !== 0) window.cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
    };
  }, [triggerRef, grid]);

  cellRefs.current.length = grid.cellCount;

  return (
    <div
      ref={layerRef}
      data-testid="pixel-transition-03"
      data-pixel-progress="0.000"
      data-pixel-color={fillColor}
      data-pixel-cols={String(grid.cols)}
      data-pixel-rows={String(grid.rows)}
      aria-hidden="true"
      className="scroll-expand__pixels"
      style={{
        gridTemplateColumns: `repeat(${grid.cols}, minmax(0, 1fr))`,
        gridTemplateRows: `repeat(${grid.rows}, minmax(0, 1fr))`,
        ['--se-pixel-fill' as string]: fillColor,
      }}
    >
      {Array.from({ length: grid.cellCount }, (_, idx) => (
        <div
          key={idx}
          ref={(el) => {
            cellRefs.current[idx] = el;
          }}
          className="scroll-expand__pixel-cell"
          style={{ backgroundColor: fillColor }}
        />
      ))}
    </div>
  );
}
