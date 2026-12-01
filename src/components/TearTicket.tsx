import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  clampTicketPosition,
  computeTearDragState,
  computeTicketDragPosition,
  type TicketDragBounds,
} from '../utils/optionWheelMath';

export interface TearTicketProps {
  image: string;
  imageAlt: string;
  stub: React.ReactNode;
  children?: React.ReactNode;
  orientation?: 'horizontal' | 'vertical';
  scrim?: boolean;
  imageRadius?: number;
  onTear?: () => void;
  onMoveChange?: (moved: boolean) => void;
  resetSignal?: number;
  draggable?: boolean;
  dragBounds?: TicketDragBounds;
  width?: number;
  height?: number;
  stubSize?: number;
  radius?: number;
  holes?: number;
  holeSize?: number;
  notch?: number;
  roughness?: number;
  tearAngle?: number;
  stretch?: number;
  resistance?: number;
  rotate?: number;
  tilt?: boolean;
  tiltMax?: number;
  tiltReach?: number;
  parallax?: number;
  perspective?: number;
  background?: string;
  color?: string;
  border?: boolean;
  borderColor?: string;
  borderWidth?: number;
  holeColor?: string;
  recenter?: boolean;
  torn?: boolean;
  className?: string;
}

export default function TearTicket({
  image,
  imageAlt,
  stub,
  children,
  scrim = true,
  imageRadius = 12,
  onTear,
  onMoveChange,
  resetSignal = 0,
  draggable = true,
  dragBounds = { maxX: 150, maxY: 95 },
  width = 830,
  height = 420,
  stubSize = 278,
  radius = 22,
  holes = 16,
  holeSize = 7.5,
  notch = 6.5,
  tearAngle = 28,
  stretch = 30,
  resistance = 0.45,
  rotate = 2.6,
  tilt = true,
  tiltMax = 8,
  parallax = 7,
  perspective = 1100,
  background = '#1B2A4A',
  color = '#F8FAFC',
  border = true,
  borderColor = 'rgba(255, 255, 255, 0.16)',
  borderWidth = 1,
  holeColor = '#F4F3EF',
  recenter = true,
  torn: controlledTorn,
  className = '',
}: TearTicketProps) {
  const [internalTorn, setInternalTorn] = useState(false);
  const isTorn = controlledTorn !== undefined ? controlledTorn : internalTorn;

  const [imgFailed, setImgFailed] = useState(false);
  const [tiltState, setTiltState] = useState({ rx: 0, ry: 0, px: 0, py: 0 });
  const [dragDelta, setDragDelta] = useState({ x: 0, y: 0 });
  const [isDraggingStub, setIsDraggingStub] = useState(false);

  // Interactive whole-ticket drag state
  const [cardPos, setCardPos] = useState({ x: 0, y: 0 });
  const [dragTiltDeg, setDragTiltDeg] = useState(0);
  const [isDraggingCard, setIsDraggingCard] = useState(false);

  const stubDragStartRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const cardDragRef = useRef<{
    startPointerX: number;
    startPointerY: number;
    originX: number;
    originY: number;
    lastPointerX: number;
    pointerId: number | null;
  }>({
    startPointerX: 0,
    startPointerY: 0,
    originX: 0,
    originY: 0,
    lastPointerX: 0,
    pointerId: null,
  });

  useEffect(() => {
    setCardPos({ x: 0, y: 0 });
    setDragTiltDeg(0);
    setIsDraggingCard(false);
    onMoveChange?.(false);
  }, [resetSignal, onMoveChange]);

  const holeIndices = useMemo(() => Array.from({ length: Math.max(4, holes) }, (_, i) => i), [holes]);

  const tearPhysics = useMemo(
    () => computeTearDragState(dragDelta.x, dragDelta.y, stretch, resistance, tearAngle),
    [dragDelta.x, dragDelta.y, stretch, resistance, tearAngle]
  );

  const triggerTear = useCallback(() => {
    if (isTorn) return;
    setInternalTorn(true);
    setDragDelta({ x: 0, y: 0 });
    setIsDraggingStub(false);
    onTear?.();
  }, [isTorn, onTear]);

  const handleCardPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!tilt || isDraggingStub || isDraggingCard) return;
    const rect = e.currentTarget.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const nx = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
    const ny = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
    const clampedX = Math.max(-1, Math.min(1, nx));
    const clampedY = Math.max(-1, Math.min(1, ny));
    setTiltState({
      rx: -clampedY * tiltMax,
      ry: clampedX * tiltMax,
      px: -clampedX * parallax,
      py: -clampedY * parallax,
    });
  };

  const handleCardPointerLeave = () => {
    if (recenter && !isDraggingCard) {
      setTiltState({ rx: 0, ry: 0, px: 0, py: 0 });
    }
  };

  const handleBodyPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!draggable) return;
    if ((e.target as HTMLElement).closest('a, button')) return;
    e.stopPropagation();
    cardDragRef.current = {
      startPointerX: e.clientX,
      startPointerY: e.clientY,
      originX: cardPos.x,
      originY: cardPos.y,
      lastPointerX: e.clientX,
      pointerId: e.pointerId,
    };
    setIsDraggingCard(true);
    setTiltState({ rx: 0, ry: 0, px: 0, py: 0 });
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handleBodyPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDraggingCard || cardDragRef.current.pointerId !== e.pointerId) return;
    const rawX = cardDragRef.current.originX + (e.clientX - cardDragRef.current.startPointerX);
    const rawY = cardDragRef.current.originY + (e.clientY - cardDragRef.current.startPointerY);
    const vx = e.clientX - cardDragRef.current.lastPointerX;
    cardDragRef.current.lastPointerX = e.clientX;
    const next = computeTicketDragPosition(rawX, rawY, vx, dragBounds);
    setCardPos({ x: next.x, y: next.y });
    setDragTiltDeg(next.tiltDeg);
  };

  const handleBodyPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDraggingCard || cardDragRef.current.pointerId !== e.pointerId) return;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    const rawX = cardDragRef.current.originX + (e.clientX - cardDragRef.current.startPointerX);
    const rawY = cardDragRef.current.originY + (e.clientY - cardDragRef.current.startPointerY);
    const settled = clampTicketPosition(rawX, rawY, dragBounds);
    cardDragRef.current.pointerId = null;
    setIsDraggingCard(false);
    setDragTiltDeg(0);
    setCardPos(settled);
    onMoveChange?.(Math.hypot(settled.x, settled.y) > 4);
  };

  const handleBodyDoubleClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!draggable) return;
    if ((e.target as HTMLElement).closest('a, button')) return;
    setCardPos({ x: 0, y: 0 });
    setDragTiltDeg(0);
    onMoveChange?.(false);
  };

  const handleStubPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (isTorn) return;
    if ((e.target as HTMLElement).closest('a, button')) return;
    e.stopPropagation();
    stubDragStartRef.current = { x: e.clientX, y: e.clientY };
    setIsDraggingStub(true);
    setDragDelta({ x: 0, y: 0 });
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handleStubPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDraggingStub || isTorn) return;
    setDragDelta({
      x: e.clientX - stubDragStartRef.current.x,
      y: e.clientY - stubDragStartRef.current.y,
    });
  };

  const handleStubPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDraggingStub) return;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    const latest = computeTearDragState(
      e.clientX - stubDragStartRef.current.x,
      e.clientY - stubDragStartRef.current.y,
      stretch,
      resistance,
      tearAngle
    );
    setIsDraggingStub(false);
    setDragDelta({ x: 0, y: 0 });
    if (latest.shouldDetach) {
      triggerTear();
    }
  };

  const stubTransform = isTorn
    ? `translate3d(28px, 56px, 0) rotate(${Math.max(14, tearAngle * 0.65)}deg)`
    : isDraggingStub
      ? `translate3d(${tearPhysics.translateX.toFixed(1)}px, ${tearPhysics.translateY.toFixed(1)}px, 0) rotate(${tearPhysics.rotateDeg.toFixed(2)}deg)`
      : 'translate3d(0px, 0px, 0) rotate(0deg)';

  const mainFlexBasis = `calc(100% - ${stubSize}px)`;
  const totalRotate = rotate + dragTiltDeg;
  const activeScale = isDraggingCard ? 1.025 : 1;
  const cardShadow = isDraggingCard
    ? '0 34px 72px rgba(15, 23, 42, 0.34)'
    : '0 24px 54px rgba(15, 23, 42, 0.24)';

  return (
    <div
      data-testid="vonta-tear-ticket"
      data-torn={isTorn ? 'true' : 'false'}
      data-dragging={isDraggingCard ? 'true' : 'false'}
      data-drag-x={Math.round(cardPos.x)}
      data-drag-y={Math.round(cardPos.y)}
      onPointerMove={handleCardPointerMove}
      onPointerLeave={handleCardPointerLeave}
      style={{
        perspective: `${perspective}px`,
        width: '100%',
        maxWidth: `${width}px`,
        transform: `translate3d(${cardPos.x.toFixed(1)}px, ${cardPos.y.toFixed(1)}px, 0)`,
        transition: isDraggingCard
          ? 'none'
          : 'transform 420ms cubic-bezier(0.22, 1, 0.36, 1)',
        zIndex: isDraggingCard ? 30 : 10,
      }}
      className={`relative mx-auto select-none ${className}`}
    >
      <div
        style={{
          minHeight: `${height}px`,
          transform: `scale(${activeScale}) rotate(${totalRotate.toFixed(2)}deg) rotateX(${tiltState.rx.toFixed(2)}deg) rotateY(${tiltState.ry.toFixed(2)}deg)`,
          transformStyle: 'preserve-3d',
          transition:
            isDraggingStub || isDraggingCard
              ? 'transform 90ms ease-out'
              : 'transform 300ms cubic-bezier(0.22, 1, 0.36, 1)',
        }}
        className="relative flex w-full flex-col sm:flex-row"
      >
        {/* Main Photographic Ticket Body (Left — Interactive Draggable Surface) */}
        <div
          data-testid="vonta-ticket-body"
          onPointerDown={handleBodyPointerDown}
          onPointerMove={handleBodyPointerMove}
          onPointerUp={handleBodyPointerUp}
          onPointerCancel={handleBodyPointerUp}
          onDoubleClick={handleBodyDoubleClick}
          style={{
            flex: `1 1 ${mainFlexBasis}`,
            backgroundColor: background,
            color,
            borderRadius: `${radius}px`,
            borderTop: border ? `${borderWidth}px solid ${borderColor}` : 'none',
            borderLeft: border ? `${borderWidth}px solid ${borderColor}` : 'none',
            borderBottom: border ? `${borderWidth}px solid ${borderColor}` : 'none',
            borderRight: 'none',
            boxShadow: cardShadow,
            touchAction: draggable ? 'none' : 'auto',
          }}
          className={`relative flex flex-col justify-between p-4 sm:rounded-r-none ${
            draggable ? 'cursor-grab active:cursor-grabbing' : ''
          }`}
        >
          {/* Editorial Photo Window */}
          <div
            style={{ borderRadius: `${imageRadius}px` }}
            className="relative h-[240px] w-full overflow-hidden bg-[#13203A] sm:h-[324px]"
          >
            {!imgFailed ? (
              <img
                src={image}
                alt={imageAlt}
                draggable={false}
                referrerPolicy="no-referrer"
                onError={() => setImgFailed(true)}
                style={{
                  transform: `scale(1.06) translate3d(${tiltState.px.toFixed(1)}px, ${tiltState.py.toFixed(1)}px, 0)`,
                  transition: 'transform 240ms cubic-bezier(0.22, 1, 0.36, 1)',
                }}
                className="pointer-events-none h-full w-full object-cover"
              />
            ) : (
              <div
                aria-hidden="true"
                className="h-full w-full bg-gradient-to-br from-[#1B2A4A] via-[#263C66] to-[#A64011]"
              />
            )}
            {scrim && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#111C33]/55 via-transparent to-transparent"
              />
            )}
          </div>

          {/* Bottom Bar inside Main Ticket Body */}
          <div className="mt-4 flex items-baseline justify-between gap-3 px-1.5 pb-0.5">
            {children}
          </div>

          {/* Perforation edge strip along right edge (Desktop) */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-0 right-0 bottom-0 hidden w-[9px] flex-col items-center justify-between py-2.5 sm:flex"
            style={{ transform: 'translateX(50%)', zIndex: 15 }}
          >
            {/* Top Notch */}
            <span
              style={{
                width: `${notch * 2 + 5}px`,
                height: `${notch * 2 + 5}px`,
                backgroundColor: holeColor,
                marginTop: `-${notch + 12}px`,
              }}
              className="block shrink-0 rounded-full"
            />
            {/* Perforation Holes */}
            {holeIndices.map((h) => (
              <span
                key={h}
                style={{
                  width: `${holeSize}px`,
                  height: `${holeSize}px`,
                  backgroundColor: holeColor,
                }}
                className="block shrink-0 rounded-full"
              />
            ))}
            {/* Bottom Notch */}
            <span
              style={{
                width: `${notch * 2 + 5}px`,
                height: `${notch * 2 + 5}px`,
                backgroundColor: holeColor,
                marginBottom: `-${notch + 12}px`,
              }}
              className="block shrink-0 rounded-full"
            />
          </div>
        </div>

        {/* Detachable Tear Stub (Right) */}
        <div
          data-testid="vonta-tear-stub"
          onPointerDown={handleStubPointerDown}
          onPointerMove={handleStubPointerMove}
          onPointerUp={handleStubPointerUp}
          onPointerCancel={handleStubPointerUp}
          style={{
            flex: `0 0 ${stubSize}px`,
            backgroundColor: background,
            color,
            borderRadius: `${radius}px`,
            borderTop: border ? `${borderWidth}px solid ${borderColor}` : 'none',
            borderRight: border ? `${borderWidth}px solid ${borderColor}` : 'none',
            borderBottom: border ? `${borderWidth}px solid ${borderColor}` : 'none',
            borderLeft: border ? `${borderWidth}px dashed rgba(255, 255, 255, 0.2)` : 'none',
            transformOrigin: 'top left',
            transform: stubTransform,
            opacity: isTorn ? 0.18 : 1,
            pointerEvents: isTorn ? 'none' : 'auto',
            transition: isDraggingStub
              ? 'none'
              : 'transform 460ms cubic-bezier(0.22, 1, 0.36, 1), opacity 360ms ease',
            boxShadow: cardShadow,
            touchAction: 'none',
          }}
          className="relative mt-2 flex cursor-grab flex-col justify-between p-6 active:cursor-grabbing sm:mt-0 sm:rounded-l-none"
        >
          {stub}
        </div>
      </div>
    </div>
  );
}
