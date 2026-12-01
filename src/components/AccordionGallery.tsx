import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'motion/react';
import { ArrowUpRight } from 'lucide-react';
import {
  computeChaseCardEntry,
  useDownwardScrollReveal,
} from '../utils/downwardScrollReveal';

export interface AccordionGalleryItem {
  image: string;
  label: string;
  link?: string;
  description?: string;
  highlights?: [string, string, string];
  actionLabel?: string;
  alt?: string;
  imagePosition?: string;
}

export interface AccordionGalleryProps {
  items: AccordionGalleryItem[];
  defaultIndex?: number;
  expandRatio?: number;
  trigger?: 'hover' | 'click';
  accentColor?: string;
  overlayColor?: string;
  textColor?: string;
  grayscale?: boolean;
  showLabels?: boolean;
  duration?: number;
  ease?: string;
  parallax?: number;
  tilt?: number;
  stagger?: number;
  height?: number;
  gap?: number;
  radius?: number;
  orientation?: 'horizontal' | 'vertical';
  ariaLabel?: string;
  className?: string;
  immediate?: boolean;
}

const EASE_MAP: Record<string, string> = {
  'power3.out': 'cubic-bezier(0.22, 1, 0.36, 1)',
  'power2.out': 'cubic-bezier(0.25, 0.46, 0.45, 0.94)',
  'power4.out': 'cubic-bezier(0.16, 1, 0.3, 1)',
  'expo.out': 'cubic-bezier(0.16, 1, 0.3, 1)',
};

function hexToRgb(hex: string): { r: number; g: number; b: number } | null {
  const cleaned = hex.replace('#', '').trim();
  if (cleaned.length === 3) {
    const r = parseInt(cleaned[0] + cleaned[0], 16);
    const g = parseInt(cleaned[1] + cleaned[1], 16);
    const b = parseInt(cleaned[2] + cleaned[2], 16);
    if ([r, g, b].some(Number.isNaN)) return null;
    return { r, g, b };
  }
  if (cleaned.length === 6) {
    const r = parseInt(cleaned.slice(0, 2), 16);
    const g = parseInt(cleaned.slice(2, 4), 16);
    const b = parseInt(cleaned.slice(4, 6), 16);
    if ([r, g, b].some(Number.isNaN)) return null;
    return { r, g, b };
  }
  return null;
}

function rgbaFromHex(hex: string, alpha: number): string {
  const rgb = hexToRgb(hex);
  if (!rgb) return `rgba(27, 42, 74, ${alpha})`;
  return `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, ${alpha})`;
}

export default function AccordionGallery({
  items,
  defaultIndex = 0,
  expandRatio = 0.52,
  trigger = 'hover',
  accentColor = '#D4652F',
  overlayColor = '#1B2A4A',
  textColor = '#FFFFFF',
  grayscale = true,
  showLabels = true,
  duration = 0.6,
  ease = 'power3.out',
  parallax = 0.5,
  tilt = 8,
  stagger = 0.06,
  height = 540,
  gap = 10,
  radius = 16,
  orientation = 'horizontal',
  ariaLabel = 'Interactive role gallery',
  className = '',
  immediate = false,
}: AccordionGalleryProps) {
  const safeDefault =
    items.length > 0 ? Math.max(0, Math.min(defaultIndex, items.length - 1)) : 0;
  const [activeIndex, setActiveIndex] = useState<number>(safeDefault);
  const [failedImages, setFailedImages] = useState<Record<number, boolean>>({});
  const [pointerOffset, setPointerOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [isMobileStack, setIsMobileStack] = useState<boolean>(false);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState<boolean>(false);
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const reveal = useDownwardScrollReveal(wrapperRef, {
    disabled: prefersReducedMotion || immediate,
    enterOffsetRatio: 0.14,
  });

  useEffect(() => {
    setActiveIndex(safeDefault);
  }, [safeDefault]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mqMobile = window.matchMedia('(max-width: 767px)');
    const mqMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => {
      setIsMobileStack(mqMobile.matches);
      setPrefersReducedMotion(mqMotion.matches);
    };
    sync();
    mqMobile.addEventListener('change', sync);
    mqMotion.addEventListener('change', sync);
    return () => {
      mqMobile.removeEventListener('change', sync);
      mqMotion.removeEventListener('change', sync);
    };
  }, []);

  const cssEase = EASE_MAP[ease] ?? ease;
  const effectiveDuration = prefersReducedMotion ? 0.01 : duration;
  const effectiveOrientation = isMobileStack ? 'vertical' : orientation;

  const clampedExpand = useMemo(() => {
    if (items.length <= 1) return 1;
    return Math.min(0.75, Math.max(0.32, expandRatio));
  }, [expandRatio, items.length]);

  const inactiveShare = useMemo(() => {
    if (items.length <= 1) return 0;
    return (1 - clampedExpand) / (items.length - 1);
  }, [clampedExpand, items.length]);

  const handlePointerMove = useCallback(
    (index: number, e: React.PointerEvent<HTMLElement>) => {
      if (prefersReducedMotion || index !== activeIndex || isMobileStack) return;
      const rect = e.currentTarget.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const nx = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
      const ny = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
      setPointerOffset({
        x: Math.max(-1, Math.min(1, nx)),
        y: Math.max(-1, Math.min(1, ny)),
      });
    },
    [activeIndex, isMobileStack, prefersReducedMotion]
  );

  const handlePointerLeave = useCallback(() => {
    setPointerOffset({ x: 0, y: 0 });
  }, []);

  const activatePanel = useCallback((index: number) => {
    setActiveIndex(index);
    setPointerOffset({ x: 0, y: 0 });
  }, []);

  const handleKeyDown = useCallback(
    (index: number, e: React.KeyboardEvent<HTMLElement>) => {
      const nextKey = effectiveOrientation === 'horizontal' ? 'ArrowRight' : 'ArrowDown';
      const prevKey = effectiveOrientation === 'horizontal' ? 'ArrowLeft' : 'ArrowUp';
      if (e.key === nextKey) {
        e.preventDefault();
        const next = (index + 1) % items.length;
        activatePanel(next);
        const target = containerRef.current?.querySelector<HTMLElement>(
          `[data-accordion-index="${next}"]`
        );
        target?.focus();
      } else if (e.key === prevKey) {
        e.preventDefault();
        const prev = (index - 1 + items.length) % items.length;
        activatePanel(prev);
        const target = containerRef.current?.querySelector<HTMLElement>(
          `[data-accordion-index="${prev}"]`
        );
        target?.focus();
      }
    },
    [activatePanel, effectiveOrientation, items.length]
  );

  const activePhotoScrim = useMemo(
    () =>
      `linear-gradient(180deg, ${rgbaFromHex(overlayColor, 0)} 0%, ${rgbaFromHex(
        overlayColor,
        0
      )} 56%, ${rgbaFromHex(overlayColor, 0.56)} 82%, ${rgbaFromHex(overlayColor, 0.86)} 100%)`,
    [overlayColor]
  );

  const inactiveOverlay = useMemo(
    () =>
      `linear-gradient(180deg, ${rgbaFromHex(overlayColor, 0.2)} 0%, ${rgbaFromHex(
        overlayColor,
        0.48
      )} 100%)`,
    [overlayColor]
  );

  return (
    <div
      ref={wrapperRef}
      className={`w-full ${className}`}
      data-testid="vonta-role-accordion"
      data-reveal-state={reveal.visible ? 'visible' : 'hidden'}
      data-reveal-run={reveal.runId}
    >
      {/* Main Interactive Accordion Strip */}
      <div
        ref={containerRef}
        role="region"
        aria-label={ariaLabel}
        style={{
          display: 'flex',
          flexDirection: effectiveOrientation === 'horizontal' ? 'row' : 'column',
          gap: `${gap}px`,
          height: effectiveOrientation === 'horizontal' ? `${height}px` : 'auto',
          perspective: '1200px',
        }}
        className="w-full"
      >
        {items.map((item, idx) => {
          const isActive = idx === activeIndex;
          const flexRatio = isActive ? clampedExpand : inactiveShare;
          const imgFailed = Boolean(failedImages[idx]);

          // Subtle compositor-only parallax & 3D tilt for the active panel
          const maxShiftPx = Math.round(18 * parallax);
          const shiftX = isActive && !prefersReducedMotion ? -pointerOffset.x * maxShiftPx : 0;
          const shiftY = isActive && !prefersReducedMotion ? -pointerOffset.y * (maxShiftPx * 0.65) : 0;
          const maxTiltDeg = Math.min(tilt, 6) * 0.45;
          const rotY = isActive && !prefersReducedMotion ? pointerOffset.x * maxTiltDeg : 0;
          const rotX = isActive && !prefersReducedMotion ? -pointerOffset.y * maxTiltDeg : 0;
          const chase = computeChaseCardEntry(idx, items.length, Math.max(stagger, 0.11));

          const verticalTitleSize = isMobileStack
            ? item.label.length > 10
              ? '1.25rem'
              : '1.45rem'
            : item.label.length <= 7
              ? 'clamp(1.85rem, 2.3vw, 2.45rem)'
              : item.label.length <= 10
                ? 'clamp(1.65rem, 2vw, 2.15rem)'
                : 'clamp(1.4rem, 1.65vw, 1.8rem)';

          const slotStyle: React.CSSProperties = {
            flex: effectiveOrientation === 'horizontal' ? `${flexRatio} 1 0%` : 'none',
            height:
              effectiveOrientation === 'vertical'
                ? isActive
                  ? '450px'
                  : '74px'
                : '100%',
            minWidth: 0,
            transition: `flex ${effectiveDuration}s ${cssEase}, height ${effectiveDuration}s ${cssEase}`,
            willChange: 'transform, opacity',
          };

          const panelStyle: React.CSSProperties = {
            width: '100%',
            height: '100%',
            minWidth: 0,
            display: 'flex',
            flexDirection: 'row',
            borderRadius: `${radius}px`,
            overflow: 'hidden',
            position: 'relative',
            cursor: 'pointer',
            backgroundColor: overlayColor,
            border: isActive
              ? `1px solid ${rgbaFromHex(overlayColor, 0.32)}`
              : `1px solid ${rgbaFromHex(overlayColor, 0.14)}`,
            boxShadow: isActive
              ? `0 20px 44px -26px ${rgbaFromHex(overlayColor, 0.45)}`
              : 'none',
            transform:
              isActive && !isMobileStack && !prefersReducedMotion
                ? `rotateX(${rotX.toFixed(2)}deg) rotateY(${rotY.toFixed(2)}deg)`
                : 'rotateX(0deg) rotateY(0deg)',
            transformStyle: 'preserve-3d',
            transition: `border-color 0.28s ease, box-shadow 0.32s ease, transform 0.25s ease-out`,
          };

          return (
            <motion.div
              key={item.label}
              style={slotStyle}
              initial={false}
              animate={
                reveal.visible
                  ? { opacity: 1, x: 0, scale: 1 }
                  : { opacity: 0, x: chase.startX, scale: chase.startScale }
              }
              transition={
                reveal.visible && reveal.animate && !prefersReducedMotion
                  ? {
                      opacity: {
                        duration: 0.34,
                        delay: chase.delaySec,
                        ease: [0.22, 1, 0.36, 1],
                      },
                      x: {
                        type: 'spring',
                        stiffness: 185,
                        damping: 20,
                        mass: 0.9,
                        delay: chase.delaySec,
                      },
                      scale: {
                        duration: 0.44,
                        delay: chase.delaySec,
                        ease: [0.22, 1, 0.36, 1],
                      },
                    }
                  : { duration: 0 }
              }
            >
              <div
                role="button"
                tabIndex={0}
                aria-expanded={isActive}
                aria-label={`${item.label}${item.description ? ` — ${item.description}` : ''}`}
                data-accordion-index={idx}
                data-active={isActive ? 'true' : 'false'}
                data-testid={`accordion-role-panel-${idx}`}
                style={panelStyle}
                className="group select-none focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#0B63CE]"
                onMouseEnter={() => {
                  if (trigger === 'hover' && !isMobileStack) activatePanel(idx);
                }}
                onClick={() => activatePanel(idx)}
                onFocus={() => activatePanel(idx)}
                onPointerMove={(e) => handlePointerMove(idx, e)}
                onPointerLeave={handlePointerLeave}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  activatePanel(idx);
                } else {
                  handleKeyDown(idx, e);
                }
              }}
            >
              {/* Left 2/3 Photo Frame (occupies 100% when collapsed, 2/3 when open) */}
              <div
                data-testid={`accordion-role-media-${idx}`}
                style={{
                  position: 'relative',
                  flex: '1 1 0%',
                  minWidth: 0,
                  height: '100%',
                  overflow: 'hidden',
                }}
              >
                {/* Photographic Backdrop or Resilient VONTA Fallback */}
                {!imgFailed ? (
                  <img
                    src={item.image}
                    alt={item.alt ?? `${item.label} using VONTA`}
                    referrerPolicy="no-referrer"
                    loading="eager"
                    onError={() =>
                      setFailedImages((prev) => ({
                        ...prev,
                        [idx]: true,
                      }))
                    }
                    style={{
                      width: '100%',
                      height: '100%',
                      objectFit: 'cover',
                      objectPosition: item.imagePosition ?? 'center 22%',
                      filter:
                        grayscale && !isActive
                          ? 'grayscale(100%) contrast(1.04) brightness(0.86)'
                          : 'grayscale(0%) contrast(1.02) brightness(1)',
                      transform: isActive
                        ? `scale(${1.04 + parallax * 0.04}) translate3d(${shiftX.toFixed(1)}px, ${shiftY.toFixed(1)}px, 0)`
                        : 'scale(1.02) translate3d(0, 0, 0)',
                      transition: `filter ${effectiveDuration}s ${cssEase}, transform ${
                        isActive ? 0.28 : effectiveDuration
                      }s ${cssEase}`,
                      willChange: 'transform, filter',
                    }}
                  />
                ) : (
                  <div
                    aria-hidden="true"
                    style={{
                      width: '100%',
                      height: '100%',
                      background: `linear-gradient(145deg, ${overlayColor} 0%, #2B4068 65%, ${accentColor} 140%)`,
                    }}
                  />
                )}

                {/* Subtle Bottom Scrim on Active Photo / Tinted Overlay on Inactive */}
                <div
                  aria-hidden="true"
                  style={{
                    position: 'absolute',
                    inset: 0,
                    background: isActive ? activePhotoScrim : inactiveOverlay,
                    transition: `opacity ${effectiveDuration}s ${cssEase}`,
                    pointerEvents: 'none',
                  }}
                />

                {/* Subtle Collapsed Label on Mobile Stack so vertical tabs remain readable */}
                {showLabels && !isActive && isMobileStack && (
                  <div
                    style={{
                      position: 'absolute',
                      inset: 0,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      padding: '0 20px',
                      color: textColor,
                    }}
                  >
                    <span className="font-semibold tracking-tight text-[15px]">{item.label}</span>
                    <span className="font-mono text-[12px] opacity-75" aria-hidden="true">
                      0{idx + 1}
                    </span>
                  </div>
                )}

                {/* Bottom Focus Keywords & Demo Action anchored cleanly on the 2/3 Photo */}
                {showLabels && (
                  <div
                    style={{
                      position: 'absolute',
                      left: 0,
                      right: 0,
                      bottom: 0,
                      padding: isMobileStack ? '16px 16px 18px' : '24px 26px',
                      color: textColor,
                      opacity: isActive ? 1 : 0,
                      transform: isActive ? 'translate3d(0, 0, 0)' : 'translate3d(0, 12px, 0)',
                      transition: `opacity ${Math.min(effectiveDuration * 0.72, 0.42)}s ${cssEase}, transform ${Math.min(
                        effectiveDuration * 0.82,
                        0.48
                      )}s ${cssEase}`,
                      pointerEvents: isActive ? 'auto' : 'none',
                    }}
                  >
                    {item.highlights && item.highlights.length > 0 ? (
                      <ul
                        className="flex flex-wrap items-center gap-x-2.5 gap-y-1 p-0 list-none"
                        aria-label={`${item.label} key focus`}
                      >
                        {item.highlights.map((word, wordIdx) => (
                          <li
                            key={word}
                            className="inline-flex items-center gap-2.5 text-[17.5px] font-medium tracking-[0.015em] text-white/92"
                          >
                            {wordIdx > 0 && (
                              <span
                                aria-hidden="true"
                                className="h-1 w-1 rounded-full"
                                style={{ backgroundColor: accentColor }}
                              />
                            )}
                            <span>{word}</span>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      item.description && (
                        <p
                          style={{
                            color: 'rgba(255, 255, 255, 0.88)',
                            margin: 0,
                            fontSize: isMobileStack ? '1.05rem' : '1.15rem',
                            lineHeight: 1.5,
                            maxWidth: '34ch',
                          }}
                        >
                          {item.description}
                        </p>
                      )
                    )}

                    {item.link && item.link !== '#' && (
                      <div className="mt-3.5">
                        <Link
                          to={item.link}
                          onClick={(e) => e.stopPropagation()}
                          className="inline-flex items-center gap-2 rounded-xl border border-white/30 bg-white/14 px-4 py-2.5 text-[17px] font-semibold tracking-[-0.01em] text-white backdrop-blur-md transition-all duration-200 hover:border-white hover:bg-white hover:text-[#1B2A4A] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                        >
                          <span>{item.actionLabel ?? `Explore ${item.label} view`}</span>
                          <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                        </Link>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Right 1/3 Solid VONTA Brand Spine with Vertical Role Title */}
              {showLabels && (
                <div
                  data-testid={`accordion-role-spine-${idx}`}
                  aria-hidden={!isActive}
                  style={{
                    width: isActive ? '33.3333%' : '0%',
                    flexShrink: 0,
                    height: '100%',
                    overflow: 'hidden',
                    backgroundColor: overlayColor,
                    borderLeft: isActive
                      ? '1px solid rgba(255, 255, 255, 0.14)'
                      : '0px solid transparent',
                    opacity: isActive ? 1 : 0,
                    transition: `width ${effectiveDuration}s ${cssEase}, opacity ${Math.min(
                      effectiveDuration * 0.78,
                      0.44
                    )}s ${cssEase}`,
                  }}
                >
                  <div
                    style={{
                      width: '100%',
                      height: '100%',
                      minWidth: isMobileStack ? '96px' : '150px',
                      padding: isMobileStack ? '18px 10px' : '26px 18px',
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      justifyContent: 'center',
                      boxSizing: 'border-box',
                      color: textColor,
                    }}
                  >
                    {/* Center Monumental Vertical Role Label */}
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: isMobileStack ? '8px' : '12px',
                        minHeight: 0,
                        padding: '12px 0',
                      }}
                    >
                      <span
                        aria-hidden="true"
                        style={{
                          width: '3.5px',
                          height: isMobileStack ? '44px' : '64px',
                          borderRadius: '999px',
                          backgroundColor: accentColor,
                          flexShrink: 0,
                        }}
                      />
                      <h3
                        style={{
                          color: textColor,
                          fontFamily: 'var(--font-display)',
                          fontWeight: 700,
                          fontSize: verticalTitleSize,
                          lineHeight: 1,
                          letterSpacing: '0.11em',
                          textTransform: 'uppercase',
                          writingMode: 'vertical-rl',
                          transform: 'rotate(180deg)',
                          whiteSpace: 'nowrap',
                          margin: 0,
                        }}
                      >
                        {item.label}
                      </h3>
                    </div>
                  </div>
                </div>
              )}
              </div>
            </motion.div>
          );
        })}
      </div>
    </div>
  );
}
