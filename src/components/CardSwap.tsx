import React, {
  Children,
  isValidElement,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { RotateCw } from 'lucide-react';
import { computeCardSwapSlot, computeCardSwapTransform } from '../utils/optionWheelMath';
import {
  computeCardSwapLayerEntry,
  getCardSwapEntranceTotalMs,
} from '../utils/projectControlsEntrance';

export interface CardSwapItem {
  id?: string;
  title: string;
  image?: string;
  imageAlt?: string;
  icon?: React.ReactNode;
  content?: React.ReactNode;
}

export interface CardProps {
  children: React.ReactNode;
  className?: string;
  style?: React.CSSProperties;
}

export function Card({ children, className = '', style }: CardProps) {
  return (
    <div className={`h-full w-full ${className}`} style={style}>
      {children}
    </div>
  );
}

export interface CardSwapProps<T extends CardSwapItem = CardSwapItem> {
  items?: T[];
  children?: React.ReactNode;
  renderCard?: (item: T, info: { index: number; isActive: boolean; slot: number }) => React.ReactNode;
  activeIndex?: number;
  defaultActiveIndex?: number;
  onActiveChange?: (index: number) => void;
  width?: number;
  height?: number;
  cardDistance?: number;
  verticalDistance?: number;
  depth?: number;
  skewAmount?: number;
  visibleCards?: number;
  cardRadius?: number;
  delay?: number;
  speed?: number;
  bounce?: number;
  parallax?: number;
  hoverSpread?: number;
  dim?: number;
  blur?: number;
  autoplay?: boolean;
  pauseOnHover?: boolean;
  draggable?: boolean;
  showControlButton?: boolean;
  cardBackground?: string;
  cardBorderColor?: string;
  dimColor?: string;
  controlButtonClassName?: string;
  className?: string;
  ariaLabel?: string;
  revealed?: boolean;
  animateEntrance?: boolean;
  entranceRunId?: number;
}

export default function CardSwap<T extends CardSwapItem = CardSwapItem>({
  items,
  children,
  renderCard,
  activeIndex: controlledActiveIndex,
  defaultActiveIndex = 0,
  onActiveChange,
  width = 560,
  height = 350,
  cardDistance = 60,
  verticalDistance = 70,
  depth = 90,
  skewAmount = 6,
  visibleCards = 4,
  cardRadius = 18,
  delay = 4000,
  speed = 1,
  bounce = 0.35,
  parallax = 0.5,
  hoverSpread = 0.12,
  dim = 0.5,
  blur = 1.8,
  autoplay = true,
  pauseOnHover = true,
  draggable = true,
  showControlButton = false,
  cardBackground = '#1B2A4A',
  cardBorderColor = 'rgba(255, 255, 255, 0.16)',
  dimColor = '#111C33',
  controlButtonClassName = '',
  className = '',
  ariaLabel = 'Interactive stacked feature cards',
  revealed = true,
  animateEntrance = false,
  entranceRunId = 0,
}: CardSwapProps<T>) {
  const childCards = useMemo(() => {
    if (items && items.length > 0) return null;
    return Children.toArray(children).filter(isValidElement);
  }, [children, items]);

  const totalCount = items && items.length > 0 ? items.length : (childCards?.length ?? 0);

  const [internalIndex, setInternalIndex] = useState<number>(() =>
    totalCount > 0 ? ((defaultActiveIndex % totalCount) + totalCount) % totalCount : 0
  );
  const currentActive =
    controlledActiveIndex !== undefined && totalCount > 0
      ? ((controlledActiveIndex % totalCount) + totalCount) % totalCount
      : internalIndex;

  const [isHovered, setIsHovered] = useState(false);
  const [pointerParallax, setPointerParallax] = useState({ x: 0, y: 0 });
  const [dragDelta, setDragDelta] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [containerWidth, setContainerWidth] = useState<number>(800);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<{
    startX: number;
    startY: number;
    pointerId: number | null;
    moved: boolean;
  }>({ startX: 0, startY: 0, pointerId: null, moved: false });

  useEffect(() => {
    const el = stageRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const updateWidth = () => {
      setContainerWidth(el.clientWidth || 800);
    };
    updateWidth();
    const ro = new ResizeObserver(updateWidth);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const commitIndex = useCallback(
    (nextRaw: number) => {
      if (totalCount <= 0) return;
      const normalized = ((nextRaw % totalCount) + totalCount) % totalCount;
      if (controlledActiveIndex === undefined) {
        setInternalIndex(normalized);
      }
      onActiveChange?.(normalized);
    },
    [controlledActiveIndex, onActiveChange, totalCount]
  );

  const advanceNext = useCallback(() => {
    if (totalCount <= 1) return;
    commitIndex(currentActive + 1);
  }, [commitIndex, currentActive, totalCount]);

  const effectiveVisible = Math.max(1, Math.min(totalCount, visibleCards));
  const entranceTotalMs = getCardSwapEntranceTotalMs(effectiveVisible);
  const cardRefs = useRef<Array<HTMLDivElement | null>>([]);
  const entranceRafRef = useRef<number>(0);
  const entranceElapsedRef = useRef<number>(0);
  const [entranceState, setEntranceState] = useState<'hidden' | 'entering' | 'settled'>(() =>
    revealed && !animateEntrance ? 'settled' : revealed ? 'entering' : 'hidden'
  );

  const deckConfigRef = useRef({
    totalCount,
    currentActive,
    effectiveVisible,
    cardDistance,
    verticalDistance,
    depth,
    skewAmount,
    visibleCards,
    hoverSpread,
    dim,
    blur,
  });
  deckConfigRef.current = {
    totalCount,
    currentActive,
    effectiveVisible,
    cardDistance,
    verticalDistance,
    depth,
    skewAmount,
    visibleCards,
    hoverSpread,
    dim,
    blur,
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
      const cfg = deckConfigRef.current;
      for (let index = 0; index < cfg.totalCount; index += 1) {
        const el = cardRefs.current[index];
        if (!el) continue;
        const slot = computeCardSwapSlot(index, cfg.currentActive, cfg.totalCount);
        const tf = computeCardSwapTransform(slot, cfg.totalCount, {
          cardDistance: cfg.cardDistance,
          verticalDistance: cfg.verticalDistance,
          depth: cfg.depth,
          skewAmount: cfg.skewAmount,
          visibleCards: cfg.visibleCards,
          hoverSpread: cfg.hoverSpread,
          dim: cfg.dim,
          blur: cfg.blur,
          isHovered: false,
        });
        if (!tf.visible) {
          el.style.opacity = '0';
          continue;
        }
        const entry = computeCardSwapLayerEntry(slot, cfg.effectiveVisible, elapsed);
        const liveX = tf.x + entry.extraX;
        const liveY = tf.y + entry.extraY;
        const liveZ = tf.z + entry.extraZ;
        const liveScale = tf.scale * entry.scaleFactor;
        const liveOpacity = tf.opacity * entry.opacityFactor;
        el.style.transform = `translate3d(${liveX.toFixed(1)}px, ${liveY.toFixed(1)}px, ${liveZ.toFixed(1)}px) skewY(${tf.skewYDeg.toFixed(2)}deg) scale(${liveScale.toFixed(3)})`;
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

  useEffect(() => {
    if (!autoplay || totalCount <= 1) return;
    if (!revealed || isEntranceActive) return;
    if (pauseOnHover && isHovered) return;
    if (isDragging) return;
    const timer = window.setInterval(() => {
      advanceNext();
    }, Math.max(1200, delay));
    return () => window.clearInterval(timer);
  }, [
    advanceNext,
    autoplay,
    delay,
    isDragging,
    isEntranceActive,
    isHovered,
    pauseOnHover,
    revealed,
    totalCount,
  ]);
  const stackExtraX = Math.max(0, effectiveVisible - 1) * cardDistance * (1 + hoverSpread);
  const stackExtraY = Math.max(0, effectiveVisible - 1) * verticalDistance;
  const skewDropPx = Math.round(width * Math.tan((Math.abs(skewAmount) * Math.PI) / 180));
  const naturalDeckWidth = width + stackExtraX + 24;
  const naturalDeckHeight = height + stackExtraY + skewDropPx + 20;

  const responsiveScale = Math.min(1, Math.max(0.28, (containerWidth - 12) / naturalDeckWidth));
  const transitionMs = Math.round(580 / Math.max(0.35, speed));
  const bounceOvershoot = Math.min(1.56, 1 + bounce * 1.15);
  const transitionEase = `cubic-bezier(0.28, ${bounceOvershoot.toFixed(2)}, 0.58, 1)`;

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (isDragging) {
      if (dragRef.current.pointerId !== e.pointerId) return;
      const dx = e.clientX - dragRef.current.startX;
      const dy = e.clientY - dragRef.current.startY;
      if (Math.hypot(dx, dy) > 6) {
        dragRef.current.moved = true;
      }
      setDragDelta({ x: dx, y: dy });
      return;
    }

    if (parallax <= 0 || !stageRef.current) return;
    const rect = stageRef.current.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const nx = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
    const ny = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
    setPointerParallax({
      x: Math.max(-1, Math.min(1, nx)) * 16 * parallax,
      y: Math.max(-1, Math.min(1, ny)) * 12 * parallax,
    });
  };

  const handlePointerLeave = () => {
    setIsHovered(false);
    setPointerParallax({ x: 0, y: 0 });
  };

  const handleFrontPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!draggable) return;
    if ((e.target as HTMLElement).closest('a, button')) return;
    dragRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      pointerId: e.pointerId,
      moved: false,
    };
    setIsDragging(true);
    setDragDelta({ x: 0, y: 0 });
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore if pointer capture is unavailable
    }
  };

  const handleFrontPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDragging || dragRef.current.pointerId !== e.pointerId) return;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    const dist = Math.hypot(dragDelta.x, dragDelta.y);
    dragRef.current.pointerId = null;
    setIsDragging(false);
    setDragDelta({ x: 0, y: 0 });
    if (dist > 64) {
      advanceNext();
    }
  };

  if (totalCount === 0) return null;

  const deckEntries: Array<{ key: string; index: number }> =
    items && items.length > 0
      ? items.map((item, idx) => ({ key: item.id ?? `card-${idx}`, index: idx }))
      : (childCards ?? []).map((_, idx) => ({ key: `card-child-${idx}`, index: idx }));

  return (
    <div
      ref={stageRef}
      data-testid="vonta-card-swap"
      data-active-index={currentActive}
      data-entrance-state={entranceState}
      data-entrance-run={entranceRunId}
      role="region"
      aria-label={ariaLabel}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={handlePointerLeave}
      onPointerMove={handlePointerMove}
      className={`relative flex w-full items-center justify-center select-none ${className}`}
      style={{
        height: `${Math.round(naturalDeckHeight * responsiveScale)}px`,
        perspective: '1400px',
      }}
    >
      {showControlButton && (
        <button
          type="button"
          onClick={advanceNext}
          aria-label="Next control card"
          title="Next card"
          data-testid="card-swap-next-btn"
          className={`absolute top-2 right-2 z-30 inline-flex h-10 w-10 items-center justify-center rounded-xl border transition-all duration-200 hover:scale-105 ${controlButtonClassName}`}
        >
          <RotateCw size={16} aria-hidden="true" />
        </button>
      )}

      {/* Scaled isometric deck anchor */}
      <div
        style={{
          width: `${naturalDeckWidth}px`,
          height: `${naturalDeckHeight}px`,
          transform: `scale(${responsiveScale.toFixed(4)})`,
          transformOrigin: 'center center',
          transformStyle: 'preserve-3d',
        }}
        className="relative shrink-0"
      >
        {deckEntries.map(({ key, index }) => {
          const slot = computeCardSwapSlot(index, currentActive, totalCount);
          const tf = computeCardSwapTransform(slot, totalCount, {
            cardDistance,
            verticalDistance,
            depth,
            skewAmount,
            visibleCards,
            hoverSpread,
            dim,
            blur,
            isHovered,
          });
          const isFront = slot === 0;
          const liveLayerEntry =
            isEntranceActive && tf.visible
              ? computeCardSwapLayerEntry(
                  slot,
                  effectiveVisible,
                  revealed ? entranceElapsedRef.current : 0,
                )
              : null;

          const dragX = isFront && isDragging ? dragDelta.x : 0;
          const dragY = isFront && isDragging ? dragDelta.y : 0;
          const dragTilt = isFront && isDragging ? Math.max(-8, Math.min(8, dragDelta.x * 0.04)) : 0;
          const parallaxX = isFront && !isDragging && !isEntranceActive ? pointerParallax.x * 0.35 : 0;
          const parallaxY = isFront && !isDragging && !isEntranceActive ? pointerParallax.y * 0.35 : 0;

          const liveX = tf.x + dragX + parallaxX + (liveLayerEntry?.extraX ?? 0);
          const liveY = tf.y + dragY + parallaxY + (liveLayerEntry?.extraY ?? 0);
          const liveZ = tf.z + (liveLayerEntry?.extraZ ?? 0);
          const liveScale = tf.scale * (liveLayerEntry?.scaleFactor ?? 1);
          const liveOpacity = !revealed
            ? 0
            : liveLayerEntry
              ? tf.opacity * liveLayerEntry.opacityFactor
              : tf.opacity;

          const topPos = stackExtraY + 8;
          const leftPos = 10;

          const item = items?.[index];
          const childNode = childCards?.[index];

          return (
            <div
              key={key}
              ref={(node) => {
                cardRefs.current[index] = node;
              }}
              data-testid={`card-swap-card-${index}`}
              data-slot={slot}
              data-active={isFront ? 'true' : 'false'}
              onClick={() => {
                if (dragRef.current.moved) {
                  dragRef.current.moved = false;
                  return;
                }
                settleEntranceImmediately();
                if (!isFront && tf.visible) {
                  commitIndex(index);
                }
              }}
              onPointerDown={isFront ? handleFrontPointerDown : undefined}
              onPointerUp={isFront ? handleFrontPointerUp : undefined}
              onPointerCancel={isFront ? handleFrontPointerUp : undefined}
              style={{
                position: 'absolute',
                top: `${topPos}px`,
                left: `${leftPos}px`,
                width: `${width}px`,
                height: `${height}px`,
                borderRadius: `${cardRadius}px`,
                backgroundColor: cardBackground,
                border: `1px solid ${cardBorderColor}`,
                boxShadow: isFront
                  ? '0 28px 64px rgba(15, 23, 42, 0.32)'
                  : '0 18px 40px rgba(15, 23, 42, 0.2)',
                transform: `translate3d(${liveX.toFixed(1)}px, ${liveY.toFixed(1)}px, ${liveZ.toFixed(1)}px) skewY(${(tf.skewYDeg + dragTilt).toFixed(2)}deg) scale(${liveScale.toFixed(3)})`,
                filter: tf.blurPx > 0.05 ? `blur(${tf.blurPx}px)` : 'none',
                opacity: Number(liveOpacity.toFixed(3)),
                zIndex: tf.zIndex,
                pointerEvents: tf.visible && revealed ? 'auto' : 'none',
                touchAction: isFront && draggable ? 'none' : 'auto',
                cursor: isFront ? (draggable ? 'grab' : 'default') : 'pointer',
                transition:
                  (isFront && isDragging) || isEntranceActive
                    ? 'none'
                    : `transform ${transitionMs}ms ${transitionEase}, opacity ${Math.round(transitionMs * 0.7)}ms ease, filter ${Math.round(transitionMs * 0.85)}ms ease, box-shadow 240ms ease`,
                willChange: 'transform, opacity',
                overflow: 'hidden',
              }}
            >
              {item && renderCard ? (
                renderCard(item, { index, isActive: isFront, slot })
              ) : item ? (
                <div className="flex h-full w-full flex-col p-3.5 text-white">
                  <div className="flex items-center gap-2.5 px-1 pb-3">
                    {item.icon && (
                      <span className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-white/15 bg-white/10 text-white">
                        {item.icon}
                      </span>
                    )}
                    <span className="text-[16px] font-semibold tracking-tight">{item.title}</span>
                  </div>
                  {item.image && (
                    <div
                      className="relative flex-1 overflow-hidden bg-[#13203A]"
                      style={{ borderRadius: `${Math.max(8, cardRadius - 6)}px` }}
                    >
                      <img
                        src={item.image}
                        alt={item.imageAlt ?? item.title}
                        draggable={false}
                        className="h-full w-full object-cover"
                      />
                    </div>
                  )}
                  {item.content}
                </div>
              ) : (
                childNode
              )}

              {/* Subtle progressive dim overlay on stacked cards behind the front card */}
              {tf.dimOverlay > 0.01 && (
                <div
                  aria-hidden="true"
                  style={{
                    backgroundColor: dimColor,
                    opacity: tf.dimOverlay,
                    transition: `opacity ${transitionMs}ms ease`,
                  }}
                  className="pointer-events-none absolute inset-0 z-20"
                />
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
