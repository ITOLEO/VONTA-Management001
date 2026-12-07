import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from 'react';
import { createPortal } from 'react-dom';
import { animate, motion, useMotionValue, useReducedMotion } from 'motion/react';
import { motionTokens } from '../lib/motion-tokens';
import {
  clampScrubValue,
  computeRubberBandStrain,
  evaluateScrubExpression,
  formatScrubValue,
  snapScrubValue,
} from '../utils/interactiveInputs';

export interface ScrubInputProps {
  /** Short glyph, letter (`X`, `Y`, `W`), or icon rendered on the left scrub handle. */
  label: ReactNode;
  /** Accessible name for screen readers and keyboard/spinbutton semantics. */
  ariaLabel: string;
  value: number;
  onChange: (next: number) => void;
  defaultValue?: number;
  min?: number;
  max?: number;
  step?: number;
  precision?: number;
  /** Pixels of horizontal drag per `step`. Lower = faster scrub. */
  sensitivity?: number;
  unit?: string;
  units?: string[];
  onUnitChange?: (unit: string) => void;
  /** Renders a proportional horizontal fill track behind the readout when min & max are finite. */
  track?: boolean;
  disabled?: boolean;
  className?: string;
  testId?: string;
  id?: string;
}

export function ScrubInput({
  label,
  ariaLabel,
  value,
  onChange,
  defaultValue,
  min,
  max,
  step = 1,
  precision,
  sensitivity = 4,
  unit,
  units,
  onUnitChange,
  track = false,
  disabled = false,
  className,
  testId,
  id,
}: ScrubInputProps) {
  const uid = useId();
  const inputId = id ?? `${uid}-scrub`;
  const reduced = useReducedMotion();

  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');
  const [scrubbing, setScrubbing] = useState(false);
  const [cursorPos, setCursorPos] = useState<{ x: number; y: number } | null>(null);
  const [boundHit, setBoundHit] = useState<'min' | 'max' | null>(null);

  const inputRef = useRef<HTMLInputElement>(null);
  const editingRef = useRef(false);
  const strainX = useMotionValue(0);

  const dragRef = useRef<{
    pointerId: number;
    startValue: number;
    lastX: number;
    accumulated: number;
    overshootPx: number;
    moved: boolean;
  } | null>(null);

  const commitNumber = useCallback(
    (raw: number) => {
      const clamped = clampScrubValue(raw, min, max);
      const snapped = snapScrubValue(clamped, step, precision);
      onChange(snapped);
    },
    [min, max, step, precision, onChange]
  );

  const formatted = formatScrubValue(value, precision);

  const enterEdit = () => {
    if (disabled) return;
    editingRef.current = true;
    setDraft(formatted);
    setEditing(true);
    window.requestAnimationFrame(() => {
      inputRef.current?.focus({ preventScroll: true });
      inputRef.current?.select();
    });
  };

  const commitDraft = () => {
    if (!editingRef.current) return;
    editingRef.current = false;
    setEditing(false);
    const evaluated = evaluateScrubExpression(draft);
    if (evaluated !== null) {
      commitNumber(evaluated);
    }
  };

  const handleReset = () => {
    if (disabled || defaultValue === undefined) return;
    commitNumber(defaultValue);
  };

  const handlePointerDown = (event: ReactPointerEvent<HTMLButtonElement>) => {
    if (disabled || event.button !== 0) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    dragRef.current = {
      pointerId: event.pointerId,
      startValue: value,
      lastX: event.clientX,
      accumulated: 0,
      overshootPx: 0,
      moved: false,
    };
    setScrubbing(true);
    setCursorPos({ x: event.clientX, y: event.clientY });
  };

  const handlePointerMove = (event: ReactPointerEvent<HTMLButtonElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;

    const dx = event.movementX || event.clientX - drag.lastX;
    drag.lastX = event.clientX;
    if (Math.abs(dx) > 0) drag.moved = true;

    setCursorPos({ x: event.clientX, y: event.clientY });

    const modifier = event.shiftKey ? 10 : event.altKey ? 0.1 : 1;
    const deltaVal = (dx / Math.max(1, sensitivity)) * step * modifier;
    const tentative = drag.startValue + drag.accumulated + deltaVal;

    let hit: 'min' | 'max' | null = null;
    if (typeof min === 'number' && tentative < min) {
      hit = 'min';
      drag.overshootPx = Math.min(0, drag.overshootPx + dx);
      drag.accumulated = min - drag.startValue;
    } else if (typeof max === 'number' && tentative > max) {
      hit = 'max';
      drag.overshootPx = Math.max(0, drag.overshootPx + dx);
      drag.accumulated = max - drag.startValue;
    } else {
      drag.overshootPx = 0;
      drag.accumulated += deltaVal;
    }

    setBoundHit(hit);
    if (!reduced) {
      strainX.set(computeRubberBandStrain(drag.overshootPx, 6));
    }

    commitNumber(drag.startValue + drag.accumulated);
  };

  const endScrub = useCallback(
    (event?: ReactPointerEvent<HTMLButtonElement>) => {
      const drag = dragRef.current;
      if (!drag) return;
      if (event && event.currentTarget.hasPointerCapture(drag.pointerId)) {
        try {
          event.currentTarget.releasePointerCapture(drag.pointerId);
        } catch {
          // ignore if capture already released
        }
      }
      dragRef.current = null;
      setScrubbing(false);
      setCursorPos(null);
      setBoundHit(null);
      if (reduced) strainX.jump(0);
      else animate(strainX, 0, motionTokens.spring.snappy);
    },
    [reduced, strainX]
  );

  // Clean up virtual cursor if window blurs mid-scrub
  useEffect(() => {
    if (!scrubbing) return;
    const onBlur = () => endScrub();
    window.addEventListener('blur', onBlur);
    return () => window.removeEventListener('blur', onBlur);
  }, [scrubbing, endScrub]);

  const handleInputKeyDown = (event: ReactKeyboardEvent<HTMLInputElement>) => {
    const modifier = event.shiftKey ? 10 : event.altKey ? 0.1 : 1;
    if (event.key === 'Enter') {
      event.preventDefault();
      commitDraft();
      inputRef.current?.blur();
    } else if (event.key === 'Escape') {
      event.preventDefault();
      editingRef.current = false;
      setEditing(false);
      setDraft(formatted);
      inputRef.current?.blur();
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      const base = editing ? evaluateScrubExpression(draft) ?? value : value;
      const next = snapScrubValue(clampScrubValue(base + step * modifier, min, max), step, precision);
      onChange(next);
      setDraft(formatScrubValue(next, precision));
    } else if (event.key === 'ArrowDown') {
      event.preventDefault();
      const base = editing ? evaluateScrubExpression(draft) ?? value : value;
      const next = snapScrubValue(clampScrubValue(base - step * modifier, min, max), step, precision);
      onChange(next);
      setDraft(formatScrubValue(next, precision));
    }
  };

  const hasRange = typeof min === 'number' && typeof max === 'number' && max > min;
  const fillRatio = hasRange ? Math.max(0, Math.min(1, (value - min!) / (max! - min!))) : 0;
  const canCycleUnit = Boolean(units && units.length > 1 && onUnitChange && unit);

  const cycleUnit = () => {
    if (!canCycleUnit || !units || !unit || !onUnitChange) return;
    const idx = units.indexOf(unit);
    const next = units[(idx + 1) % units.length]!;
    onUnitChange(next);
  };

  return (
    <motion.div
      style={{ x: strainX }}
      className={['vonta-si-root', className].filter(Boolean).join(' ')}
      data-scrubbing={scrubbing || undefined}
      data-editing={editing || undefined}
      data-bound={boundHit || undefined}
      data-disabled={disabled || undefined}
    >
      {track && hasRange && (
        <motion.span
          aria-hidden="true"
          className="vonta-si-track"
          initial={false}
          animate={{ scaleX: fillRatio }}
          transition={reduced || scrubbing ? { duration: 0 } : motionTokens.spring.snappy}
        />
      )}

      <button
        type="button"
        disabled={disabled}
        tabIndex={-1}
        aria-label={`Drag to adjust ${ariaLabel}${defaultValue !== undefined ? ', double-click to reset' : ''}`}
        title={
          defaultValue !== undefined
            ? `Drag horizontally to adjust ${ariaLabel} (Shift ×10, Alt ×0.1) · Double-click to reset`
            : `Drag horizontally to adjust ${ariaLabel} (Shift ×10, Alt ×0.1)`
        }
        data-testid={testId ? `${testId}-handle` : undefined}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={endScrub}
        onPointerCancel={endScrub}
        onDoubleClick={handleReset}
        className="vonta-si-handle"
      >
        {label}
      </button>

      <input
        ref={inputRef}
        id={inputId}
        type="text"
        inputMode="decimal"
        role="spinbutton"
        aria-label={ariaLabel}
        aria-valuemin={min}
        aria-valuemax={max}
        aria-valuenow={value}
        aria-valuetext={unit ? `${formatted} ${unit}` : formatted}
        data-testid={testId}
        disabled={disabled}
        value={editing ? draft : formatted}
        onFocus={enterEdit}
        onChange={(event) => setDraft(event.target.value)}
        onBlur={commitDraft}
        onKeyDown={handleInputKeyDown}
        className="vonta-si-input"
      />

      {unit &&
        (canCycleUnit ? (
          <button
            type="button"
            disabled={disabled}
            onClick={cycleUnit}
            aria-label={`Unit ${unit}, click to cycle`}
            className="vonta-si-unit vonta-si-unit-btn"
          >
            {unit}
          </button>
        ) : (
          <span className="vonta-si-unit" aria-hidden="true">
            {unit}
          </span>
        ))}

      {scrubbing &&
        cursorPos &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            aria-hidden="true"
            className="vonta-si-cursor"
            style={{
              transform: `translate3d(${cursorPos.x}px, ${cursorPos.y}px, 0) translate(-50%, -140%)`,
            }}
          >
            <span>↔</span>
            <span className="tabular-nums">
              {formatted}
              {unit ?? ''}
            </span>
          </div>,
          document.body
        )}
    </motion.div>
  );
}

export default ScrubInput;
