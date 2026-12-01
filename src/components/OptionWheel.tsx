import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  clampWheelIndex,
  computeCircularOffset,
  computeWheelItemTransform,
} from '../utils/optionWheelMath';
import {
  computeWheelArcEntry,
  getWheelEntranceTotalMs,
} from '../utils/projectControlsEntrance';

export interface OptionWheelProps {
  items: string[];
  defaultSelected?: number;
  selectedIndex?: number;
  textColor?: string;
  activeColor?: string;
  accentColor?: string;
  side?: 'left' | 'right';
  fontSize?: number;
  spacing?: number;
  curve?: number;
  tilt?: number;
  blur?: number;
  fade?: number;
  smoothing?: number;
  inset?: number;
  loop?: boolean;
  draggable?: boolean;
  soundVolume?: number;
  height?: number;
  showIndex?: boolean;
  ariaLabel?: string;
  revealed?: boolean;
  animateEntrance?: boolean;
  entranceRunId?: number;
  onChange?: (index: number, item: string) => void;
  onActivate?: (index: number, item: string) => void;
}

function playSoftDetentClick(volume: number) {
  if (volume <= 0 || typeof window === 'undefined') return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(520, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(140, ctx.currentTime + 0.028);
    gain.gain.setValueAtTime(Math.min(0.14, volume * 0.14), ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.032);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.035);
    osc.onended = () => {
      void ctx.close();
    };
  } catch {
    // Ignore autoplay or AudioContext restrictions
  }
}

export default function OptionWheel({
  items,
  defaultSelected = 0,
  selectedIndex,
  textColor = '#8C98A4',
  activeColor = '#1B2A4A',
  accentColor = '#D4652F',
  side = 'left',
  fontSize = 2.15,
  spacing = 1.4,
  curve = 1,
  tilt = 6,
  blur = 2,
  fade = 0.25,
  smoothing = 200,
  inset = 40,
  loop = false,
  draggable = true,
  soundVolume = 0.35,
  height = 360,
  showIndex = true,
  ariaLabel = 'Scrollable topic wheel',
  revealed = true,
  animateEntrance = false,
  entranceRunId = 0,
  onChange,
  onActivate,
}: OptionWheelProps) {
  const safeDefault = clampWheelIndex(defaultSelected, items.length, loop);
  const [internalIndex, setInternalIndex] = useState<number>(safeDefault);
  const activeIdx =
    selectedIndex !== undefined
      ? clampWheelIndex(selectedIndex, items.length, loop)
      : internalIndex;

  // Continuous visual position for drag & smooth spring-like settle
  const [dragOffset, setDragOffset] = useState<number>(0);
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const dragStartYRef = useRef<number>(0);
  const dragPointerIdRef = useRef<number | null>(null);
  const dragMovedRef = useRef<boolean>(false);
  const wheelAccumRef = useRef<number>(0);
  const wheelResetTimerRef = useRef<number | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const itemRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const entranceRafRef = useRef<number>(0);
  const entranceElapsedRef = useRef<number>(0);

  const entranceTotalMs = getWheelEntranceTotalMs(items.length);
  const [entranceState, setEntranceState] = useState<'hidden' | 'entering' | 'settled'>(() =>
    revealed && !animateEntrance ? 'settled' : revealed ? 'entering' : 'hidden'
  );

  const layoutConfigRef = useRef({
    fontSizeRem: fontSize,
    spacing,
    curve,
    tilt,
    blur,
    fade,
    inset,
    side,
    loop,
    itemsLength: items.length,
    activeIdx,
  });
  layoutConfigRef.current = {
    fontSizeRem: fontSize,
    spacing,
    curve,
    tilt,
    blur,
    fade,
    inset,
    side,
    loop,
    itemsLength: items.length,
    activeIdx,
  };

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    if (entranceRafRef.current !== 0) {
      window.cancelAnimationFrame(entranceRafRef.current);
      entranceRafRef.current = 0;
    }

    if (!revealed) {
      entranceElapsedRef.current = 0;
      setEntranceState('hidden');
      return;
    }

    if (!animateEntrance || prefersReduced) {
      entranceElapsedRef.current = entranceTotalMs;
      setEntranceState('settled');
      return;
    }

    entranceElapsedRef.current = 0;
    setEntranceState('entering');
    const startTime = performance.now();

    const applyFrame = (elapsed: number) => {
      entranceElapsedRef.current = elapsed;
      const cfg = layoutConfigRef.current;
      for (let idx = 0; idx < cfg.itemsLength; idx += 1) {
        const el = itemRefs.current[idx];
        if (!el) continue;
        const baseOffset = computeCircularOffset(idx, cfg.activeIdx, cfg.itemsLength, cfg.loop);
        const arc = computeWheelArcEntry(idx, baseOffset, elapsed, cfg.itemsLength);
        const tf = computeWheelItemTransform(arc.offset, cfg);
        const baseTf = computeWheelItemTransform(baseOffset, cfg);
        const climbOpacity = Math.max(tf.opacity, 0.72) * arc.opacityFactor;
        const settleBlend = arc.progress * arc.progress;
        const liveOpacity = climbOpacity + (baseTf.opacity - climbOpacity) * settleBlend;
        el.style.transform = `translate3d(${tf.x.toFixed(1)}px, calc(-50% + ${tf.y.toFixed(1)}px), 0) rotate(${tf.rotateDeg.toFixed(2)}deg) scale(${tf.scale.toFixed(3)})`;
        el.style.opacity = liveOpacity.toFixed(3);
      }
    };

    applyFrame(0);

    const tick = (now: number) => {
      const elapsed = Math.min(entranceTotalMs, now - startTime);
      applyFrame(elapsed);
      if (elapsed < entranceTotalMs) {
        entranceRafRef.current = window.requestAnimationFrame(tick);
      } else {
        entranceRafRef.current = 0;
        setEntranceState('settled');
      }
    };

    entranceRafRef.current = window.requestAnimationFrame(tick);
    return () => {
      if (entranceRafRef.current !== 0) {
        window.cancelAnimationFrame(entranceRafRef.current);
        entranceRafRef.current = 0;
      }
    };
  }, [revealed, animateEntrance, entranceRunId, entranceTotalMs]);

  const isEntranceActive = entranceState !== 'settled';

  const settleEntranceImmediately = useCallback(() => {
    if (entranceRafRef.current !== 0) {
      window.cancelAnimationFrame(entranceRafRef.current);
      entranceRafRef.current = 0;
    }
    if (revealed && entranceState !== 'settled') {
      setEntranceState('settled');
    }
  }, [entranceState, revealed]);

  const commitIndex = useCallback(
    (nextRaw: number, playSound = true) => {
      const next = clampWheelIndex(nextRaw, items.length, loop);
      if (next === activeIdx) return;
      setInternalIndex(next);
      if (playSound) playSoftDetentClick(soundVolume);
      if (items[next] !== undefined) {
        onChange?.(next, items[next]);
      }
    },
    [activeIdx, items, loop, onChange, soundVolume]
  );

  // Attach non-passive wheel listener so scrolling over the wheel steps items smoothly
  // while gracefully yielding scroll back to the page once the wheel hits its top/bottom bound.
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const handleWheel = (e: WheelEvent) => {
      if (Math.abs(e.deltaY) < 2) return;
      const goingDown = e.deltaY > 0;
      const atBottom = !loop && activeIdx >= items.length - 1;
      const atTop = !loop && activeIdx <= 0;

      if ((goingDown && atBottom) || (!goingDown && atTop)) {
        wheelAccumRef.current = 0;
        return;
      }

      e.preventDefault();
      wheelAccumRef.current += e.deltaY;

      if (wheelResetTimerRef.current !== null) {
        window.clearTimeout(wheelResetTimerRef.current);
      }
      wheelResetTimerRef.current = window.setTimeout(() => {
        wheelAccumRef.current = 0;
      }, 140);

      const threshold = 42;
      if (Math.abs(wheelAccumRef.current) >= threshold) {
        const step = wheelAccumRef.current > 0 ? 1 : -1;
        wheelAccumRef.current = 0;
        commitIndex(activeIdx + step, true);
      }
    };

    el.addEventListener('wheel', handleWheel, { passive: false });
    return () => {
      el.removeEventListener('wheel', handleWheel);
      if (wheelResetTimerRef.current !== null) {
        window.clearTimeout(wheelResetTimerRef.current);
      }
    };
  }, [activeIdx, commitIndex, items.length, loop]);

  const stepPx = fontSize * 16 * spacing;

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!draggable) return;
    settleEntranceImmediately();
    dragStartYRef.current = e.clientY;
    dragPointerIdRef.current = e.pointerId;
    dragMovedRef.current = false;
    setIsDragging(true);
    setDragOffset(0);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDragging || !draggable || dragPointerIdRef.current !== e.pointerId) return;
    const dy = e.clientY - dragStartYRef.current;
    if (!dragMovedRef.current && Math.abs(dy) > 6) {
      dragMovedRef.current = true;
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // Ignore if capture unavailable
      }
    }
    if (!dragMovedRef.current) return;
    const rawOffset = -dy / Math.max(40, stepPx);
    if (!loop) {
      const targetPos = activeIdx + rawOffset;
      if (targetPos < 0) {
        setDragOffset(-activeIdx + targetPos * 0.25);
        return;
      }
      if (targetPos > items.length - 1) {
        setDragOffset(items.length - 1 - activeIdx + (targetPos - (items.length - 1)) * 0.25);
        return;
      }
    }
    setDragOffset(rawOffset);
  };

  const finishDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDragging) return;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    const snapped = Math.round(activeIdx + dragOffset);
    const didDrag = dragMovedRef.current;
    dragPointerIdRef.current = null;
    setIsDragging(false);
    setDragOffset(0);
    if (didDrag) {
      commitIndex(snapped, true);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowRight') {
      e.preventDefault();
      commitIndex(activeIdx + 1, true);
    } else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') {
      e.preventDefault();
      commitIndex(activeIdx - 1, true);
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      if (items[activeIdx] !== undefined) {
        onActivate?.(activeIdx, items[activeIdx]);
      }
    }
  };

  const visualPosition = activeIdx + dragOffset;
  const transitionMs =
    isDragging || isEntranceActive ? 0 : Math.max(120, Math.min(420, smoothing * 1.45));

  return (
    <div
      ref={containerRef}
      role="listbox"
      tabIndex={0}
      aria-label={ariaLabel}
      aria-activedescendant={`option-wheel-item-${activeIdx}`}
      data-testid="vonta-option-wheel"
      data-selected-index={activeIdx}
      data-entrance-state={entranceState}
      data-entrance-run={entranceRunId}
      onKeyDown={handleKeyDown}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={finishDrag}
      onPointerCancel={finishDrag}
      style={{
        height: `${height}px`,
        touchAction: draggable ? 'none' : 'auto',
      }}
      className="relative w-full select-none overflow-visible outline-none focus-visible:ring-2 focus-visible:ring-[#0B63CE] focus-visible:ring-offset-2"
    >
      {/* Subtle architectural active detent rail on the left edge */}
      <div
        aria-hidden="true"
        style={{
          opacity: revealed ? 1 : 0,
          transform: revealed ? 'translateY(-50%) scaleY(1)' : 'translateY(-50%) scaleY(0.35)',
          transition:
            revealed && animateEntrance
              ? 'opacity 360ms ease 120ms, transform 420ms cubic-bezier(0.22, 1, 0.36, 1) 120ms'
              : 'none',
        }}
        className="pointer-events-none absolute top-1/2 left-0 z-10 flex items-center gap-2"
      >
        <span
          className="block rounded-full transition-colors duration-200"
          style={{
            backgroundColor: accentColor,
            height: `${Math.round(fontSize * 12.5)}px`,
            width: fontSize >= 2.8 ? '4px' : '3px',
          }}
        />
      </div>

      {/* Curved title stack */}
      <div className="relative h-full w-full">
        {items.map((label, idx) => {
          const baseOffset = computeCircularOffset(idx, visualPosition, items.length, loop);
          const layoutCfg = {
            fontSizeRem: fontSize,
            spacing,
            curve,
            tilt,
            blur,
            fade,
            inset,
            side,
          };
          const baseTf = computeWheelItemTransform(baseOffset, layoutCfg);
          const liveArc = isEntranceActive
            ? computeWheelArcEntry(
                idx,
                baseOffset,
                revealed ? entranceElapsedRef.current : 0,
                items.length,
              )
            : null;
          const tf = liveArc ? computeWheelItemTransform(liveArc.offset, layoutCfg) : baseTf;
          const initialOpacity = liveArc
            ? (() => {
                const climbOpacity = Math.max(tf.opacity, 0.72) * liveArc.opacityFactor;
                const settleBlend = liveArc.progress * liveArc.progress;
                return climbOpacity + (baseTf.opacity - climbOpacity) * settleBlend;
              })()
            : baseTf.opacity;
          const isVisualActive = isEntranceActive ? idx === activeIdx : baseTf.isActive;
          const isSelected = idx === activeIdx && !isDragging;

          return (
            <button
              key={label}
              ref={(node) => {
                itemRefs.current[idx] = node;
              }}
              id={`option-wheel-item-${idx}`}
              type="button"
              role="option"
              aria-selected={idx === activeIdx}
              data-testid={`option-wheel-item-${idx}`}
              data-active={idx === activeIdx ? 'true' : 'false'}
              onClick={(e) => {
                e.stopPropagation();
                if (dragMovedRef.current) {
                  dragMovedRef.current = false;
                  return;
                }
                settleEntranceImmediately();
                if (idx === activeIdx) {
                  playSoftDetentClick(soundVolume);
                  onActivate?.(idx, label);
                } else {
                  commitIndex(idx, true);
                }
              }}
              style={{
                position: 'absolute',
                top: '50%',
                left: 0,
                transformOrigin: side === 'left' ? 'left center' : 'right center',
                transform: `translate3d(${tf.x.toFixed(1)}px, calc(-50% + ${tf.y.toFixed(1)}px), 0) rotate(${tf.rotateDeg.toFixed(2)}deg) scale(${tf.scale.toFixed(3)})`,
                filter: baseTf.blurPx > 0.05 ? `blur(${baseTf.blurPx.toFixed(2)}px)` : 'none',
                opacity: Number(initialOpacity.toFixed(3)),
                color: isVisualActive ? activeColor : textColor,
                fontSize: `clamp(1.65rem, ${(fontSize * 0.84).toFixed(2)}vw, ${fontSize}rem)`,
                fontFamily: 'var(--font-display)',
                fontWeight: isVisualActive ? 700 : 500,
                letterSpacing: '-0.04em',
                lineHeight: 1.08,
                whiteSpace: 'nowrap',
                pointerEvents: revealed ? 'auto' : 'none',
                transition:
                  transitionMs > 0
                    ? `transform ${transitionMs}ms cubic-bezier(0.22, 1, 0.36, 1), opacity ${transitionMs}ms ease, filter ${transitionMs}ms ease, color 180ms ease`
                    : 'none',
                willChange: 'transform, opacity',
              }}
              className="group cursor-pointer border-0 bg-transparent p-0 text-left focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#0B63CE]"
            >
              <span className="inline-flex items-baseline gap-3.5">
                <span>{label}</span>
                {showIndex && isSelected && (
                  <span
                    aria-hidden="true"
                    className="font-mono font-semibold tracking-wider opacity-75"
                    style={{
                      color: accentColor,
                      fontSize: `${Math.max(11, Math.round(fontSize * 4.7))}px`,
                    }}
                  >
                    0{idx + 1}
                  </span>
                )}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
