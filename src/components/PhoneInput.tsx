import {
  forwardRef,
  useCallback,
  useEffect,
  useId,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
  useSyncExternalStore,
  type ClipboardEvent as ReactClipboardEvent,
  type CSSProperties,
  type FocusEvent as ReactFocusEvent,
  type KeyboardEvent as ReactKeyboardEvent,
} from 'react';
import {
  AnimatePresence,
  animate,
  motion,
  useMotionValue,
  useReducedMotion,
  type Transition,
  type Variants,
} from 'motion/react';
import { Check, ChevronDown, Search, X } from 'lucide-react';
import { motionTokens } from '../lib/motion-tokens';
import {
  buildPhoneTypingGuide,
  capPhoneDigits,
  caretAfterDigits,
  flagOf,
  formatNational,
  matchesPhoneQuery,
  onlyDigits,
  parsePhoneNumber,
  PHONE_COUNTRIES,
  PHONE_COUNTRIES_BY_ISO,
  phoneLengthsOf,
  statusOfPhone,
  toPhoneE164,
  type PhoneCountry,
  type PhoneStatus,
} from '../utils/interactiveInputs';

export { PHONE_COUNTRIES, flagOf, formatNational, parsePhoneNumber };
export type { PhoneCountry, PhoneStatus };

export interface PhoneInputDetails {
  country: PhoneCountry;
  formatted: string;
  status: PhoneStatus;
  valid: boolean;
}

export interface PhoneInputProps {
  label: string;
  hideLabel?: boolean;
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string, details: PhoneInputDetails) => void;
  country?: string;
  defaultCountry?: string;
  onCountryChange?: (iso: string) => void;
  countries?: string[];
  preferredCountries?: string[];
  description?: string;
  error?: string;
  validate?: boolean;
  disabled?: boolean;
  required?: boolean;
  name?: string;
  id?: string;
  testId?: string;
  className?: string;
  onBlur?: (event: ReactFocusEvent<HTMLInputElement>) => void;
}

type Bezier = [number, number, number, number];
const enterEase = [...motionTokens.ease.enter] as Bezier;
const standardEase = [...motionTokens.ease.standard] as Bezier;
const { blur } = motionTokens;

const physical = (visualDuration: number, bounce: number): Transition => {
  const root = (2 * Math.PI) / (visualDuration * 1.2);
  return { type: 'spring', stiffness: root * root, damping: 2 * (1 - bounce) * root, mass: 1 };
};

const GROW = physical(motionTokens.springDuration.morph, 0);
const SHRINK = physical(motionTokens.springDuration.snappy, 0);
const GLIDE = physical(motionTokens.springDuration.morph, 0);
const WIDTH = physical(motionTokens.springDuration.morph, 0);
const PANEL_MAX = 340;
const CLOSED_RADIUS = 14;
const OPEN_RADIUS = 18;
const PAGE = 8;

const subscribe = () => () => {};
function useReducedFlag() {
  const hydrated = useSyncExternalStore(
    subscribe,
    () => true,
    () => false
  );
  return !!useReducedMotion() && hydrated;
}

const layerVariants: Variants = {
  enter: (dir: number) => ({ opacity: 0, y: `${dir * 0.6}em`, filter: `blur(${blur.soft}px)` }),
  rest: { opacity: 1, y: 0, filter: 'blur(0px)', transitionEnd: { filter: 'none' } },
  exit: (dir: number) => ({
    opacity: 0,
    y: `${dir * -0.5}em`,
    filter: `blur(${blur.subtle}px)`,
    transition: { duration: motionTokens.duration.instant, ease: standardEase },
  }),
};

const layerFade: Variants = {
  enter: { opacity: 0 },
  rest: { opacity: 1, y: 0, filter: 'none' },
  exit: { opacity: 0, transition: { duration: motionTokens.duration.instant } },
};

function MessageRow({ id, text, tone }: { id: string; text: string; tone: 'hint' | 'error' }) {
  const reduced = useReducedFlag();
  return (
    <motion.span
      className="vonta-pi-message-slot"
      initial={reduced ? false : { height: 0, opacity: 0 }}
      animate={{ height: 'auto', opacity: 1 }}
      exit={{
        height: 0,
        opacity: 0,
        transition: reduced
          ? { duration: 0 }
          : { height: motionTokens.spring.smooth, opacity: { duration: motionTokens.duration.instant } },
      }}
      transition={
        reduced
          ? { duration: 0 }
          : { height: motionTokens.spring.smooth, opacity: { duration: motionTokens.duration.fast } }
      }
    >
      <AnimatePresence initial={false} mode="popLayout">
        <motion.span
          key={text}
          id={id}
          className={tone === 'error' ? 'vonta-pi-error' : 'vonta-pi-hint'}
          role={tone === 'error' ? 'alert' : undefined}
          initial={
            reduced ? { opacity: 0 } : { opacity: 0, y: '0.35em', filter: `blur(${blur.soft}px)` }
          }
          animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
          exit={{ opacity: 0, transition: { duration: motionTokens.duration.instant } }}
          transition={{ duration: reduced ? 0.12 : motionTokens.duration.standard, ease: enterEase }}
        >
          {text}
        </motion.span>
      </AnimatePresence>
    </motion.span>
  );
}

type Row = { key: string; entry: PhoneCountry };
type Section = { key: string; label?: string; rows: Row[] };

export const PhoneInput = forwardRef<HTMLInputElement, PhoneInputProps>(function PhoneInput(
  {
    label,
    hideLabel = false,
    value,
    defaultValue,
    onValueChange,
    country: countryProp,
    defaultCountry = 'ID',
    onCountryChange,
    countries,
    preferredCountries = ['ID', 'SG', 'MY', 'US', 'GB'],
    description,
    error,
    validate = true,
    disabled = false,
    required,
    name,
    id,
    testId,
    className,
    onBlur,
  },
  forwardedRef
) {
  const reduced = useReducedFlag();
  const uid = useId();
  const inputId = id ?? `${uid}-number`;
  const listId = `${uid}-list`;
  const hintId = `${inputId}-hint`;
  const errorId = `${inputId}-error`;
  const optionId = (key: string) => `${uid}-opt-${key}`;

  const pool = useMemo(
    () =>
      countries?.length
        ? PHONE_COUNTRIES.filter((entry) => countries.includes(entry.iso))
        : PHONE_COUNTRIES,
    [countries]
  );
  const fallback = PHONE_COUNTRIES_BY_ISO.get(defaultCountry) ?? PHONE_COUNTRIES[0]!;

  const [state, setState] = useState(() => {
    const parsed = parsePhoneNumber(value ?? defaultValue ?? '', pool);
    return parsed ? { iso: parsed.country.iso, digits: parsed.national } : { iso: fallback.iso, digits: '' };
  });
  const iso = countryProp ?? state.iso;
  const current = PHONE_COUNTRIES_BY_ISO.get(iso) ?? fallback;
  const digits = state.digits;
  const e164 = toPhoneE164(current, digits);

  const [seenValue, setSeenValue] = useState(value);
  if (value !== seenValue) {
    setSeenValue(value);
    if (value !== undefined && value !== e164) {
      const parsed = parsePhoneNumber(value, pool);
      setState(parsed ? { iso: parsed.country.iso, digits: parsed.national } : { iso, digits: '' });
    }
  }

  const formatted = formatNational(current, digits);
  const status = statusOfPhone(current, digits);
  const [touched, setTouched] = useState(false);
  const lengths = phoneLengthsOf(current);
  const lengthCopy =
    lengths.length === 1
      ? `${lengths[0]}`
      : `${lengths.slice(0, -1).join(', ')} or ${lengths[lengths.length - 1]}`;
  const builtIn =
    validate && touched && (status === 'incomplete' || status === 'too-long')
      ? `Numbers in ${current.name} have ${lengthCopy} digits`
      : undefined;
  const message = error ?? builtIn;

  const guide = useMemo(
    () => buildPhoneTypingGuide(current, digits, formatted),
    [current, digits, formatted]
  );

  const inputRef = useRef<HTMLInputElement>(null);
  useImperativeHandle(forwardedRef, () => inputRef.current as HTMLInputElement);
  const pendingCaret = useRef<number | null>(null);
  const [, rerender] = useReducer((count: number) => count + 1, 0);

  const emit = useCallback(
    (entry: PhoneCountry, nextDigits: string) => {
      const nextStatus = statusOfPhone(entry, nextDigits);
      onValueChange?.(toPhoneE164(entry, nextDigits), {
        country: entry,
        formatted: formatNational(entry, nextDigits),
        status: nextStatus,
        valid: nextStatus === 'valid',
      });
    },
    [onValueChange]
  );

  const setNumber = (nextDigits: string, caretDigits: number | null, entry = current) => {
    const capped = capPhoneDigits(entry, nextDigits);
    pendingCaret.current = caretDigits === null ? null : Math.min(caretDigits, capped.length);
    if (entry.iso !== current.iso) onCountryChange?.(entry.iso);
    if (capped === digits && entry.iso === current.iso) {
      rerender();
      return;
    }
    setState({ iso: entry.iso, digits: capped });
    emit(entry, capped);
  };

  function placeCaret() {
    const input = inputRef.current;
    const count = pendingCaret.current;
    pendingCaret.current = null;
    if (!input || count === null || document.activeElement !== input) return;
    const position = caretAfterDigits(input.value, count);
    input.setSelectionRange(position, position);
  }
  useLayoutEffect(placeCaret);

  const [announcement, setAnnouncement] = useState('');

  function onNumberChange(input: HTMLInputElement) {
    const raw = input.value;
    if (raw.includes('+') || (/^\s*00/.test(raw) && onlyDigits(raw).length > 6)) {
      const parsed = parsePhoneNumber(raw.slice(Math.max(0, raw.indexOf('+'))), pool);
      if (parsed && parsed.national) {
        if (parsed.country.iso !== current.iso) setAnnouncement(`Country set to ${parsed.country.name}`);
        setNumber(parsed.national, parsed.national.length, parsed.country);
        return;
      }
    }
    const caret = input.selectionStart ?? raw.length;
    setNumber(onlyDigits(raw), onlyDigits(raw.slice(0, caret)).length);
  }

  function onNumberKeyDown(event: ReactKeyboardEvent<HTMLInputElement>) {
    const input = event.currentTarget;
    if (event.key === '+' && !event.metaKey && !event.ctrlKey) {
      event.preventDefault();
      openList('+');
      return;
    }
    const start = input.selectionStart ?? 0;
    const end = input.selectionEnd ?? 0;
    if (start !== end || event.metaKey || event.ctrlKey || event.altKey) return;
    if (event.key === 'Backspace' && start > 0 && !/\d/.test(input.value[start - 1]!)) {
      event.preventDefault();
      const index = onlyDigits(input.value.slice(0, start)).length;
      if (index > 0) setNumber(digits.slice(0, index - 1) + digits.slice(index), index - 1);
    }
    if (event.key === 'Delete' && start < input.value.length && !/\d/.test(input.value[start]!)) {
      event.preventDefault();
      const index = onlyDigits(input.value.slice(0, start)).length;
      setNumber(digits.slice(0, index) + digits.slice(index + 1), index);
    }
  }

  function onPaste(event: ReactClipboardEvent<HTMLInputElement>) {
    const text = event.clipboardData.getData('text');
    if (!text) return;
    event.preventDefault();
    const input = event.currentTarget;
    const parsed = /^\s*(\+|00)/.test(text) ? parsePhoneNumber(text, pool) : null;
    if (parsed) {
      if (parsed.country.iso !== current.iso) setAnnouncement(`Country set to ${parsed.country.name}`);
      setNumber(parsed.national, parsed.national.length, parsed.country);
      return;
    }
    let pasted = onlyDigits(text);
    if (pasted.startsWith(current.dial) && pasted.length > capPhoneDigits(current, pasted).length) {
      pasted = pasted.slice(current.dial.length);
    }
    if (pasted.length >= Math.min(...phoneLengthsOf(current))) {
      setNumber(pasted, pasted.length);
      return;
    }
    const a = onlyDigits(input.value.slice(0, input.selectionStart ?? 0)).length;
    const b = onlyDigits(input.value.slice(0, input.selectionEnd ?? 0)).length;
    setNumber(digits.slice(0, a) + pasted + digits.slice(b), a + pasted.length);
  }

  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState<string | null>(null);
  const [roll, setRoll] = useState(1);
  const needle = query.trim().toLowerCase();

  const sections = useMemo<Section[]>(() => {
    const sorted = [...pool].sort((a, b) => a.name.localeCompare(b.name));
    if (needle && needle !== '+') {
      const hits = sorted.filter((entry) => matchesPhoneQuery(entry, needle));
      const digitsOnly = onlyDigits(needle);
      if (digitsOnly) {
        hits.sort(
          (a, b) =>
            Number(b.dial === digitsOnly) - Number(a.dial === digitsOnly) ||
            a.dial.length - b.dial.length
        );
      }
      return [{ key: 'results', rows: hits.map((entry) => ({ key: `r-${entry.iso}`, entry })) }];
    }
    const preferred = preferredCountries
      .map((code) => pool.find((entry) => entry.iso === code))
      .filter((entry): entry is PhoneCountry => !!entry);
    const all = {
      key: 'all',
      label: preferred.length ? 'All countries' : undefined,
      rows: sorted.map((entry) => ({ key: `a-${entry.iso}`, entry })),
    };
    return preferred.length
      ? [
          {
            key: 'preferred',
            label: 'Suggested',
            rows: preferred.map((entry) => ({ key: `p-${entry.iso}`, entry })),
          },
          all,
        ]
      : [all];
  }, [needle, pool, preferredCountries]);

  const rows = useMemo(() => sections.flatMap((section) => section.rows), [sections]);
  const activeKey = active !== null && rows.some((row) => row.key === active) ? active : rows[0]?.key ?? null;
  const orderOf = useMemo(
    () => new Map([...pool].sort((a, b) => a.name.localeCompare(b.name)).map((entry, index) => [entry.iso, index])),
    [pool]
  );

  const rootRef = useRef<HTMLDivElement>(null);
  const controlRef = useRef<HTMLDivElement>(null);
  const measureRef = useRef<HTMLSpanElement>(null);
  const listFaceRef = useRef<HTMLDivElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const rowRefs = useRef(new Map<string, HTMLElement>());

  const anchorW = useMotionValue<number | string>('auto');
  const shapeW = useMotionValue<number | string>('100%');
  const shapeH = useMotionValue<number | string>('100%');
  const radius = useMotionValue(CLOSED_RADIUS);
  const sizes = useRef({ trigger: 0, lid: 0, panel: 0, list: 0 });
  const live = useRef({ open: false, reduced: false, measured: false });
  useLayoutEffect(() => {
    live.current.reduced = reduced;
  }, [reduced]);

  const place = useCallback(
    (animated: boolean) => {
      const { trigger, lid, panel, list } = sizes.current;
      if (!trigger || !lid) return;
      const isOpen = live.current.open;
      const next = isOpen
        ? { w: Math.max(trigger, panel), h: lid + 2 + list, r: OPEN_RADIUS }
        : { w: trigger, h: lid, r: CLOSED_RADIUS };
      if (!animated || live.current.reduced || !live.current.measured) {
        anchorW.jump(trigger);
        shapeW.jump(next.w);
        shapeH.jump(next.h);
        radius.jump(next.r);
        live.current.measured = true;
        return;
      }
      const growing = isOpen;
      animate(anchorW, trigger, WIDTH);
      animate(shapeW, next.w, growing ? GROW : SHRINK);
      animate(shapeH, next.h, growing ? GROW : SHRINK);
      animate(radius, next.r, growing ? GROW : SHRINK);
    },
    [anchorW, radius, shapeH, shapeW]
  );

  const read = useCallback(() => {
    const measure = measureRef.current;
    const control = controlRef.current;
    const face = listFaceRef.current;
    const root = rootRef.current;
    if (!measure || !control || !face || !root) return false;
    const panel = Math.min(PANEL_MAX, control.offsetWidth);
    root.style.setProperty('--pi-panel-w', `${panel}px`);
    const previous = sizes.current;
    const next = {
      trigger: measure.offsetWidth,
      lid: control.clientHeight,
      panel,
      list: face.offsetHeight,
    };
    sizes.current = next;
    return (
      next.trigger !== previous.trigger ||
      next.lid !== previous.lid ||
      next.panel !== previous.panel ||
      (live.current.open && next.list !== previous.list)
    );
  }, []);

  useLayoutEffect(() => {
    const measure = measureRef.current;
    const control = controlRef.current;
    const face = listFaceRef.current;
    if (read()) place(live.current.measured);
    if (!measure || !control || !face || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(() => {
      if (read()) place(live.current.measured);
    });
    observer.observe(measure);
    observer.observe(control);
    observer.observe(face);
    return () => observer.disconnect();
  }, [place, read]);

  const pendingFocus = useRef<'trigger' | 'search' | 'number' | null>(null);
  useLayoutEffect(() => {
    if (live.current.open !== open) {
      live.current.open = open;
      read();
      place(true);
    }
    const target = pendingFocus.current;
    pendingFocus.current = null;
    if (target === 'search') searchRef.current?.focus({ preventScroll: true });
    if (target === 'trigger') triggerRef.current?.focus({ preventScroll: true });
    if (target === 'number') {
      const input = inputRef.current;
      input?.focus({ preventScroll: true });
      input?.setSelectionRange(input.value.length, input.value.length);
    }
  }, [open, place, read]);

  const hy = useMotionValue(0);
  const hh = useMotionValue(0);
  const ho = useMotionValue(0);
  const scrollIntent = useRef(false);
  const keyNav = useRef(false);
  useLayoutEffect(() => {
    const node = open && activeKey ? rowRefs.current.get(activeKey) : undefined;
    if (!node) {
      animate(ho, 0, { duration: reduced || !open ? 0 : motionTokens.duration.instant, ease: standardEase });
      return;
    }
    const top = node.offsetTop;
    const height = node.offsetHeight;
    if (ho.get() < 0.05 || reduced || keyNav.current) {
      hy.jump(top);
      hh.jump(height);
    } else {
      animate(hy, top, GLIDE);
      animate(hh, height, GLIDE);
    }
    animate(ho, 1, { duration: reduced ? 0 : motionTokens.duration.instant, ease: enterEase });
    const scroller = scrollRef.current;
    if (scroller && scrollIntent.current) {
      scrollIntent.current = false;
      const pad = 6;
      if (top < scroller.scrollTop + pad) scroller.scrollTop = top - pad;
      else if (top + height > scroller.scrollTop + scroller.clientHeight - pad) {
        scroller.scrollTop = top + height - scroller.clientHeight + pad;
      }
    }
  }, [activeKey, hh, ho, hy, open, reduced, sections]);

  function openList(seed = '') {
    if (disabled || open) return;
    setQuery(seed);
    const selectedRow = seed
      ? null
      : sections
          .flatMap((section) => section.rows)
          .find((row) => row.entry.iso === current.iso) ?? null;
    setActive(selectedRow?.key ?? null);
    scrollIntent.current = true;
    pendingFocus.current = 'search';
    setAnnouncement('');
    setOpen(true);
  }

  const close = useCallback((focus: 'trigger' | 'number' | null) => {
    pendingFocus.current = focus;
    setOpen(false);
  }, []);

  function pick(entry: PhoneCountry | undefined) {
    if (!entry) return;
    if (entry.iso !== current.iso) {
      setRoll(Math.sign((orderOf.get(entry.iso) ?? 0) - (orderOf.get(current.iso) ?? 0)) || 1);
      const nextDigits = capPhoneDigits(entry, digits);
      if (countryProp === undefined) setState({ iso: entry.iso, digits: nextDigits });
      else setState((last) => ({ ...last, digits: nextDigits }));
      onCountryChange?.(entry.iso);
      emit(entry, nextDigits);
      setAnnouncement(`${entry.name}, +${entry.dial}`);
    }
    close('number');
  }

  function move(key: string | null | undefined) {
    if (!key) return;
    scrollIntent.current = true;
    keyNav.current = true;
    setActive(key);
  }

  function onSearchKeyDown(event: ReactKeyboardEvent<HTMLInputElement>) {
    const at = rows.findIndex((row) => row.key === activeKey);
    switch (event.key) {
      case 'ArrowDown':
        event.preventDefault();
        move(rows[Math.min(rows.length - 1, at + 1)]?.key);
        return;
      case 'ArrowUp':
        event.preventDefault();
        move(rows[Math.max(0, at - 1)]?.key);
        return;
      case 'PageDown':
        event.preventDefault();
        move(rows[Math.min(rows.length - 1, at + PAGE)]?.key);
        return;
      case 'PageUp':
        event.preventDefault();
        move(rows[Math.max(0, at - PAGE)]?.key);
        return;
      case 'Home':
        if (query) return;
        event.preventDefault();
        move(rows[0]?.key);
        return;
      case 'End':
        if (query) return;
        event.preventDefault();
        move(rows[rows.length - 1]?.key);
        return;
      case 'Enter':
        event.preventDefault();
        pick(rows[at]?.entry);
        return;
      case 'Escape':
        event.preventDefault();
        event.stopPropagation();
        close('trigger');
        return;
      case 'Tab':
        close(null);
        return;
    }
  }

  function onTriggerKeyDown(event: ReactKeyboardEvent<HTMLButtonElement>) {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      openList();
      return;
    }
    if (
      event.key.length === 1 &&
      event.key !== ' ' &&
      !event.metaKey &&
      !event.ctrlKey &&
      !event.altKey
    ) {
      event.preventDefault();
      openList(event.key);
    }
  }

  function onQuery(next: string) {
    setQuery(next);
    keyNav.current = true;
    setActive(null);
    if (scrollRef.current) scrollRef.current.scrollTop = 0;
    const text = next.trim().toLowerCase();
    const count =
      text && text !== '+' ? pool.filter((entry) => matchesPhoneQuery(entry, text)).length : pool.length;
    setAnnouncement(text ? (count ? `${count} ${count === 1 ? 'country' : 'countries'}` : 'No matches') : '');
  }

  useEffect(() => {
    if (!open) return;
    const down = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) close(null);
    };
    document.addEventListener('pointerdown', down);
    return () => document.removeEventListener('pointerdown', down);
  }, [close, open]);

  const onRootBlur = (event: ReactFocusEvent<HTMLDivElement>) => {
    const next = event.relatedTarget as Node | null;
    if (open && next && !event.currentTarget.contains(next)) close(null);
  };

  const showCheck = status === 'valid';
  const invalid = !!message;
  const describedBy = [description ? hintId : null, message ? errorId : null].filter(Boolean).join(' ') || undefined;
  const rootStyle = { '--pi-closed-r': `${CLOSED_RADIUS}px` } as CSSProperties;

  const face = (entry: PhoneCountry) => (
    <>
      <span className="vonta-pi-iso" aria-hidden="true">
        {entry.iso}
      </span>
      <span className="vonta-pi-dial">+{entry.dial}</span>
    </>
  );

  return (
    <div
      ref={rootRef}
      className={['vonta-pi-field', className].filter(Boolean).join(' ')}
      style={rootStyle}
      data-open={open || undefined}
      data-disabled={disabled || undefined}
      onBlur={onRootBlur}
    >
      <label htmlFor={inputId} className={hideLabel ? 'sr-only' : 'vonta-pf-label'}>
        {label}
      </label>

      <div ref={controlRef} className="vonta-pi-control" data-invalid={invalid || undefined}>
        <motion.div className="vonta-pi-anchor" style={{ width: anchorW }}>
          <span ref={measureRef} className="vonta-pi-trigger vonta-pi-measure" aria-hidden="true">
            {face(current)}
          </span>

          <motion.div
            className="vonta-pi-shape"
            style={{ width: shapeW, height: shapeH, borderRadius: radius }}
          >
            <div className="vonta-pi-lid">
              <button
                ref={triggerRef}
                type="button"
                className="vonta-pi-trigger"
                disabled={disabled}
                tabIndex={open ? -1 : 0}
                aria-haspopup="listbox"
                aria-expanded={open}
                aria-controls={listId}
                aria-label={`Country, ${current.name} +${current.dial}`}
                data-testid={testId ? `${testId}-country-trigger` : undefined}
                onClick={() => (open ? close('trigger') : openList())}
                onKeyDown={onTriggerKeyDown}
              >
                <span className="vonta-pi-slot" data-hidden={open || undefined}>
                  <AnimatePresence initial={false} custom={roll}>
                    <motion.span
                      key={current.iso}
                      className="vonta-pi-layer"
                      custom={roll}
                      variants={reduced ? layerFade : layerVariants}
                      initial="enter"
                      animate="rest"
                      exit="exit"
                      transition={
                        reduced
                          ? { duration: motionTokens.duration.instant }
                          : {
                              y: GLIDE,
                              opacity: { duration: motionTokens.duration.standard, ease: enterEase },
                              filter: { duration: motionTokens.duration.standard, ease: enterEase },
                            }
                      }
                    >
                      {face(current)}
                    </motion.span>
                  </AnimatePresence>
                </span>
              </button>

              <motion.div
                className="vonta-pi-search-row"
                aria-hidden={!open || undefined}
                style={{ pointerEvents: open ? 'auto' : 'none' }}
                initial={false}
                animate={
                  open
                    ? { opacity: 1, filter: 'blur(0px)' }
                    : { opacity: 0, filter: reduced ? 'blur(0px)' : `blur(${blur.subtle}px)` }
                }
                transition={
                  open
                    ? { duration: motionTokens.duration.fast, ease: enterEase, delay: reduced ? 0 : 0.05 }
                    : { duration: motionTokens.duration.instant, ease: standardEase }
                }
              >
                <Search className="vonta-pi-search-icon" size={15} strokeWidth={1.75} aria-hidden="true" />
                <input
                  ref={searchRef}
                  className="vonta-pi-search"
                  type="text"
                  role="combobox"
                  tabIndex={open ? 0 : -1}
                  aria-label="Search countries or calling codes"
                  aria-expanded={open}
                  aria-controls={listId}
                  aria-autocomplete="list"
                  aria-activedescendant={open && activeKey ? optionId(activeKey) : undefined}
                  placeholder="Country or code"
                  value={query}
                  autoComplete="off"
                  spellCheck={false}
                  onChange={(event) => onQuery(event.target.value)}
                  onKeyDown={onSearchKeyDown}
                />
                <AnimatePresence initial={false}>
                  {query && (
                    <motion.button
                      key="clear"
                      type="button"
                      className="vonta-pi-clear"
                      aria-label="Clear search"
                      onPointerDown={(event) => event.preventDefault()}
                      onClick={() => {
                        onQuery('');
                        searchRef.current?.focus();
                      }}
                      initial={{ opacity: 0, scale: 0.7 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{
                        opacity: 0,
                        scale: 0.7,
                        transition: { duration: motionTokens.duration.instant },
                      }}
                      transition={reduced ? { duration: 0 } : GLIDE}
                    >
                      <X size={14} strokeWidth={1.75} aria-hidden="true" />
                    </motion.button>
                  )}
                </AnimatePresence>
                <button
                  type="button"
                  tabIndex={open ? 0 : -1}
                  className="vonta-pi-close-hit"
                  aria-label="Close country list"
                  onClick={() => close('trigger')}
                />
              </motion.div>

              <motion.span
                className="vonta-pi-chevron"
                aria-hidden="true"
                initial={false}
                animate={{ rotate: open ? 180 : 0 }}
                transition={reduced ? { duration: 0 } : GLIDE}
              >
                <ChevronDown size={15} strokeWidth={1.75} />
              </motion.span>
            </div>

            <motion.div
              ref={listFaceRef}
              className="vonta-pi-list-face"
              aria-hidden={!open || undefined}
              style={{ pointerEvents: open ? 'auto' : 'none' }}
              initial={false}
              animate={
                open
                  ? { opacity: 1, y: 0, filter: 'blur(0px)' }
                  : {
                      opacity: 0,
                      y: reduced ? 0 : -6,
                      filter: reduced ? 'blur(0px)' : `blur(${blur.subtle}px)`,
                    }
              }
              transition={
                open
                  ? {
                      y: GROW,
                      opacity: {
                        duration: motionTokens.duration.standard,
                        ease: enterEase,
                        delay: reduced ? 0 : 0.04,
                      },
                      filter: {
                        duration: motionTokens.duration.standard,
                        ease: enterEase,
                        delay: 0.04,
                      },
                    }
                  : { duration: motionTokens.duration.instant, ease: standardEase }
              }
            >
              <div ref={scrollRef} className="vonta-pi-scroll">
                <div id={listId} className="vonta-pi-options" role="listbox" aria-label="Countries">
                  <motion.span
                    className="vonta-pi-highlight"
                    style={{ y: hy, height: hh, opacity: ho }}
                    aria-hidden="true"
                  />
                  {sections.map((section) => {
                    const body = section.rows.map((row) => {
                      const selected = row.entry.iso === current.iso;
                      return (
                        <div
                          key={row.key}
                          id={optionId(row.key)}
                          role="option"
                          aria-selected={selected}
                          className="vonta-pi-option"
                          data-active={row.key === activeKey || undefined}
                          ref={(node) => {
                            if (node) rowRefs.current.set(row.key, node);
                            else rowRefs.current.delete(row.key);
                          }}
                          onPointerMove={(event) => {
                            if (event.pointerType !== 'mouse') return;
                            keyNav.current = false;
                            if (row.key !== activeKey) setActive(row.key);
                          }}
                          onPointerDown={(event) => event.preventDefault()}
                          onClick={() => pick(row.entry)}
                        >
                          <span className="vonta-pi-flag" aria-hidden="true">
                            {flagOf(row.entry.iso)}
                          </span>
                          <span className="vonta-pi-name">{row.entry.name}</span>
                          <span className="vonta-pi-meta">+{row.entry.dial}</span>
                          <span
                            className="vonta-pi-check"
                            data-on={selected || undefined}
                            aria-hidden="true"
                          >
                            <Check size={15} strokeWidth={2} />
                          </span>
                        </div>
                      );
                    });
                    return section.label ? (
                      <div
                        key={section.key}
                        role="group"
                        aria-labelledby={`${uid}-${section.key}`}
                        className="vonta-pi-group"
                      >
                        <div id={`${uid}-${section.key}`} className="vonta-pi-group-label" role="presentation">
                          {section.label}
                        </div>
                        {body}
                      </div>
                    ) : (
                      <div key={section.key} role="presentation" className="vonta-pi-group">
                        {body}
                      </div>
                    );
                  })}
                  {rows.length === 0 && (
                    <p className="vonta-pi-empty">No countries match “{query.trim()}”</p>
                  )}
                </div>
              </div>
            </motion.div>
          </motion.div>
        </motion.div>

        <div className="vonta-pi-number-wrap">
          <span className="vonta-pi-guide" aria-hidden="true">
            <span className="vonta-pi-guide-typed">{formatted}</span>
            {guide}
          </span>
          <input
            ref={inputRef}
            id={inputId}
            data-testid={testId}
            className="vonta-pi-number"
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            value={formatted}
            disabled={disabled}
            required={required}
            aria-invalid={invalid || undefined}
            aria-describedby={describedBy}
            aria-label={hideLabel ? label : undefined}
            onChange={(event) => onNumberChange(event.currentTarget)}
            onKeyDown={onNumberKeyDown}
            onPaste={onPaste}
            onBlur={(event) => {
              setTouched(digits.length > 0);
              onBlur?.(event);
            }}
          />
          <AnimatePresence initial={false}>
            {showCheck && (
              <motion.span
                key="ok"
                className="vonta-pi-valid"
                aria-hidden="true"
                initial={
                  reduced ? { opacity: 0 } : { opacity: 0, scale: 0.6, filter: `blur(${blur.subtle}px)` }
                }
                animate={{ opacity: 1, scale: 1, filter: 'blur(0px)' }}
                exit={{
                  opacity: 0,
                  scale: reduced ? 1 : 0.8,
                  transition: { duration: motionTokens.duration.instant },
                }}
                transition={
                  reduced ? { duration: motionTokens.duration.instant } : motionTokens.spring.snappy
                }
              >
                <Check size={15} strokeWidth={2.2} />
              </motion.span>
            )}
          </AnimatePresence>
        </div>
      </div>

      <AnimatePresence initial={false}>
        {description && !message && <MessageRow key="hint" id={hintId} text={description} tone="hint" />}
      </AnimatePresence>
      <AnimatePresence initial={false}>
        {message && <MessageRow key="error" id={errorId} text={message} tone="error" />}
      </AnimatePresence>
      {name && <input type="hidden" name={name} value={e164} />}
      <span className="sr-only" role="status" aria-live="polite">
        {announcement || (showCheck ? `Valid ${current.name} number` : '')}
      </span>
    </div>
  );
});

PhoneInput.displayName = 'PhoneInput';

export default PhoneInput;
