import {
  forwardRef,
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import type { HTMLAttributes, KeyboardEvent as ReactKeyboardEvent, ReactNode } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import type { Variants } from 'motion/react';
import { RotateCcw, Search, X } from 'lucide-react';
import { motionTokens } from '../lib/motion-tokens';
import {
  formatShortcut,
  keyId,
  matchesShortcut,
  normalizeShortcut,
  shortcutFromEvent,
  shortcutTokens,
  splitShortcut,
  type Platform,
  type ShortcutBinding,
  type ShortcutToken,
} from '../utils/shortcutRegistry';

export {
  formatShortcut,
  keyId,
  matchesShortcut,
  normalizeShortcut,
  shortcutFromEvent,
  shortcutTokens,
  type Platform,
  type ShortcutBinding,
  type ShortcutToken,
};

const subscribe = () => () => {};

/** Reduced motion that only applies after hydration, so server and client render the same styles. */
function useReducedFlag() {
  const hydrated = useSyncExternalStore(subscribe, () => true, () => false);
  return !!useReducedMotion() && hydrated;
}

const detectPlatform = (): Platform => {
  if (typeof navigator === 'undefined') return 'mac';
  const hint =
    (navigator as Navigator & { userAgentData?: { platform?: string } }).userAgentData?.platform ??
    navigator.platform ??
    navigator.userAgent;
  return /mac|iphone|ipad|ipod/i.test(hint) ? 'mac' : 'other';
};

/** The viewer's platform. Server renders assume Mac and settle on the first client render. */
export function usePlatform(override?: Platform): Platform {
  const detected = useSyncExternalStore(subscribe, detectPlatform, () => 'mac' as Platform);
  return override ?? detected;
}

const EMPTY: ReadonlySet<string> = new Set();

/** Keys held down right now, by physical id. Clears on window blur and after Command lifts. */
export function usePressedKeys(enabled = true) {
  const [held, setHeld] = useState<ReadonlySet<string>>(() => new Set());
  useEffect(() => {
    if (!enabled) return;
    const update = (change: (next: Set<string>) => void) =>
      setHeld((current) => {
        const next = new Set(current);
        change(next);
        return next.size === current.size && [...next].every((key) => current.has(key))
          ? current
          : next;
      });
    const down = (event: KeyboardEvent) => {
      const id = keyId(event);
      if (id) update((next) => next.add(id));
    };
    const up = (event: KeyboardEvent) => {
      const id = keyId(event);
      update((next) => {
        if (id) next.delete(id);
        if (id === 'meta') {
          [...next].forEach((key) => {
            if (!['ctrl', 'alt', 'shift'].includes(key)) next.delete(key);
          });
        }
        if (!event.metaKey) next.delete('meta');
        if (!event.ctrlKey) next.delete('ctrl');
        if (!event.altKey) next.delete('alt');
        if (!event.shiftKey) next.delete('shift');
      });
    };
    const clear = () => setHeld((current) => (current.size ? new Set() : current));
    window.addEventListener('keydown', down, true);
    window.addEventListener('keyup', up, true);
    window.addEventListener('blur', clear);
    document.addEventListener('visibilitychange', clear);
    return () => {
      window.removeEventListener('keydown', down, true);
      window.removeEventListener('keyup', up, true);
      window.removeEventListener('blur', clear);
      document.removeEventListener('visibilitychange', clear);
    };
  }, [enabled]);
  return enabled ? held : EMPTY;
}

/* ================================================================================================
 * ShortcutKbd and ShortcutKeys
 * ============================================================================================== */

export interface ShortcutKbdProps extends HTMLAttributes<HTMLElement> {
  children: ReactNode;
  /** Draws the key pushed down and lit, such as while it is held. */
  pressed?: boolean;
  size?: 'sm' | 'md';
}

export const ShortcutKbd = forwardRef<HTMLElement, ShortcutKbdProps>(function ShortcutKbd(
  { children, pressed = false, size = 'md', className, ...props },
  ref
) {
  return (
    <kbd
      ref={ref}
      {...props}
      className={['vonta-sr-kbd', className].filter(Boolean).join(' ')}
      data-size={size}
      data-pressed={pressed || undefined}
    >
      {children}
    </kbd>
  );
});
ShortcutKbd.displayName = 'ShortcutKbd';

export interface ShortcutKeysProps {
  shortcut: string;
  platform?: Platform;
  /** Held key ids from `usePressedKeys`; matching caps light up. */
  pressed?: ReadonlySet<string>;
  size?: 'sm' | 'md';
  className?: string;
}

export function ShortcutKeys({
  shortcut,
  platform: platformProp,
  pressed,
  size = 'md',
  className,
}: ShortcutKeysProps) {
  const platform = usePlatform(platformProp);
  const tokens = shortcutTokens(shortcut, platform);
  return (
    <span
      className={['vonta-sr-keys', className].filter(Boolean).join(' ')}
      role="img"
      aria-label={tokens.map((token) => token.spoken).join(' ')}
    >
      {tokens.map((token, index) => (
        <ShortcutKbd
          key={`${index}-${token.id}`}
          size={size}
          pressed={pressed?.has(token.id)}
          aria-hidden="true"
        >
          {token.label}
        </ShortcutKbd>
      ))}
    </span>
  );
}

/* ================================================================================================
 * ShortcutRecorder
 * ============================================================================================== */

export interface ShortcutRecorderProps {
  label: string;
  hideLabel?: boolean;
  value?: string | null;
  defaultValue?: string | null;
  /** `replaced` is the binding the new shortcut was taken from after "Use anyway", so the caller can unbind it. */
  onValueChange?: (value: string | null, details: { replaced?: ShortcutBinding }) => void;
  /** What the reset button restores. Defaults to `defaultValue`. */
  resetValue?: string | null;
  /** Shortcuts already in use. Recording one of them asks before taking it. */
  bindings?: ShortcutBinding[];
  /** Also warn about combinations the browser or system keeps, such as ⌘W and ⌘C. On by default. */
  warnReserved?: boolean;
  /** Require ⌘, Ctrl, or ⌥ (function keys are always allowed). On by default. */
  requireModifier?: boolean;
  platform?: Platform;
  placeholder?: string;
  description?: string;
  disabled?: boolean;
  id?: string;
  testId?: string;
  className?: string;
}

const RESERVED: ShortcutBinding[] = [
  { shortcut: 'mod+w', label: 'Close tab' },
  { shortcut: 'mod+t', label: 'New tab' },
  { shortcut: 'mod+n', label: 'New window' },
  { shortcut: 'mod+q', label: 'Quit' },
  { shortcut: 'mod+l', label: 'Address bar' },
  { shortcut: 'mod+r', label: 'Reload' },
  { shortcut: 'mod+shift+t', label: 'Reopen tab' },
  { shortcut: 'mod+c', label: 'Copy' },
  { shortcut: 'mod+v', label: 'Paste' },
  { shortcut: 'mod+x', label: 'Cut' },
  { shortcut: 'mod+z', label: 'Undo' },
  { shortcut: 'mod+a', label: 'Select all' },
];

type Pending = { shortcut: string; conflict: ShortcutBinding; reserved: boolean };

const chip: Variants = {
  enter: { opacity: 0, scale: 0.72, y: 4, filter: `blur(${motionTokens.blur.subtle}px)` },
  rest: (index: number) => ({
    opacity: 1,
    scale: 1,
    y: 0,
    filter: 'blur(0px)',
    transition: {
      ...motionTokens.spring.snappy,
      delay: index * motionTokens.stagger.item,
      opacity: { duration: motionTokens.duration.fast, delay: index * motionTokens.stagger.item },
      filter: { duration: motionTokens.duration.fast, delay: index * motionTokens.stagger.item },
    },
  }),
  exit: {
    opacity: 0,
    scale: 0.8,
    filter: `blur(${motionTokens.blur.subtle}px)`,
    transition: { duration: motionTokens.duration.instant },
  },
};

const chipFade: Variants = {
  enter: { opacity: 0 },
  rest: {
    opacity: 1,
    scale: 1,
    y: 0,
    filter: 'none',
    transition: { duration: motionTokens.duration.instant },
  },
  exit: { opacity: 0, transition: { duration: motionTokens.duration.instant } },
};

export function ShortcutRecorder({
  label,
  hideLabel = false,
  value,
  defaultValue = null,
  onValueChange,
  resetValue,
  bindings = [],
  warnReserved = true,
  requireModifier = true,
  platform: platformProp,
  placeholder = 'Record shortcut',
  description,
  disabled = false,
  id,
  testId,
  className,
}: ShortcutRecorderProps) {
  const reduced = useReducedFlag();
  const platform = usePlatform(platformProp);
  const uid = useId();
  const buttonId = id ?? `${uid}-button`;
  const labelId = `${uid}-label`;
  const messageId = `${uid}-message`;

  const [inner, setInner] = useState<string | null>(defaultValue);
  const current = value !== undefined ? value : inner;
  const restoreTo = resetValue !== undefined ? resetValue : defaultValue;

  const [recording, setRecording] = useState(false);
  const [live, setLive] = useState<string[]>([]);
  const [pending, setPending] = useState<Pending | null>(null);
  const [nudge, setNudge] = useState<string | null>(null);
  const [settled, setSettled] = useState(0);
  const [announcement, setAnnouncement] = useState('');
  const buttonRef = useRef<HTMLButtonElement>(null);

  const [messageHeight, setMessageHeight] = useState<number | null>(null);
  const messageObserverRef = useRef<ResizeObserver | null>(null);
  const measureMessage = useCallback((node: HTMLDivElement | null) => {
    messageObserverRef.current?.disconnect();
    messageObserverRef.current = null;
    if (!node || typeof ResizeObserver === 'undefined') {
      setMessageHeight(null);
      return;
    }
    const observer = new ResizeObserver(() => setMessageHeight(node.getBoundingClientRect().height));
    observer.observe(node);
    messageObserverRef.current = observer;
  }, []);

  const spoken = (shortcut: string | null) =>
    shortcut ? formatShortcut(shortcut, platform).spoken : 'none';

  const commit = useCallback(
    (next: string | null, replaced?: ShortcutBinding) => {
      setPending(null);
      setNudge(null);
      if (value === undefined) setInner(next);
      onValueChange?.(next, { replaced });
      setSettled((count) => count + 1);
      setAnnouncement(
        next ? `Shortcut set to ${formatShortcut(next, platform).spoken}` : 'Shortcut cleared'
      );
    },
    [onValueChange, platform, value]
  );

  const start = () => {
    if (disabled) return;
    setPending(null);
    setNudge(null);
    setLive([]);
    setRecording(true);
    setAnnouncement('Recording. Press the new shortcut, or Escape to cancel.');
  };

  const stop = () => {
    setRecording(false);
    setLive([]);
  };

  const conflictFor = (shortcut: string): Pending | null => {
    const normal = normalizeShortcut(shortcut, platform);
    if (current && normalizeShortcut(current, platform) === normal) return null;
    const taken = bindings.find((binding) => normalizeShortcut(binding.shortcut, platform) === normal);
    if (taken) return { shortcut, conflict: taken, reserved: false };
    const reserved = warnReserved
      ? RESERVED.find((binding) => normalizeShortcut(binding.shortcut, platform) === normal)
      : undefined;
    return reserved ? { shortcut, conflict: reserved, reserved: true } : null;
  };

  const liveMods = (event: ReactKeyboardEvent) => {
    const mods: string[] = [];
    if (event.ctrlKey && platform === 'mac') mods.push('ctrl');
    if (event.altKey) mods.push('alt');
    if (event.shiftKey) mods.push('shift');
    if (platform === 'mac' ? event.metaKey : event.ctrlKey) mods.push('mod');
    if (platform === 'other' && event.metaKey) mods.push('meta');
    return mods;
  };

  function onKeyDown(event: ReactKeyboardEvent<HTMLButtonElement>) {
    if (!recording) {
      if ((event.key === 'Backspace' || event.key === 'Delete') && current) {
        event.preventDefault();
        commit(null);
      }
      return;
    }
    if (event.key === 'Tab' && !event.shiftKey && !event.metaKey && !event.ctrlKey && !event.altKey) {
      stop();
      return;
    }
    event.preventDefault();
    event.stopPropagation();
    const bare = !event.metaKey && !event.ctrlKey && !event.altKey && !event.shiftKey;
    if (bare && event.key === 'Escape') {
      stop();
      setAnnouncement('Recording canceled');
      return;
    }
    if (bare && (event.key === 'Backspace' || event.key === 'Delete')) {
      stop();
      commit(null);
      return;
    }
    const shortcut = shortcutFromEvent(event.nativeEvent, platform);
    if (!shortcut) {
      setLive(liveMods(event));
      return;
    }
    const { mods, key } = splitShortcut(shortcut);
    const strong = mods.has('mod') || mods.has('ctrl') || mods.has('alt') || mods.has('meta');
    if (requireModifier && !strong && !/^f\d+$/.test(key)) {
      const hint = platform === 'mac' ? 'Include ⌘, ⌃, or ⌥' : 'Include Ctrl or Alt';
      setNudge(hint);
      setAnnouncement(hint);
      setLive(liveMods(event));
      return;
    }
    stop();
    const conflict = conflictFor(shortcut);
    if (conflict) {
      setPending(conflict);
      setAnnouncement(
        `${formatShortcut(shortcut, platform).spoken} is ${
          conflict.reserved ? 'reserved for' : 'used by'
        } ${conflict.conflict.label}. Use anyway, or record another.`
      );
      return;
    }
    commit(shortcut);
  }

  function onKeyUp(event: ReactKeyboardEvent<HTMLButtonElement>) {
    if (recording) setLive(liveMods(event));
  }

  const shown = pending?.shortcut ?? current;
  const tokens = recording
    ? shortcutTokens(live.join('+'), platform)
    : shown
      ? shortcutTokens(shown, platform)
      : [];
  const state = recording ? 'recording' : pending ? 'conflict' : 'idle';
  const canReset = !recording && (pending !== null || (current ?? null) !== (restoreTo ?? null));
  const canClear = !recording && !!current && !pending;
  const message = pending
    ? {
        tone: 'warning' as const,
        key: `c-${pending.shortcut}`,
        body: (
          <>
            {pending.reserved ? 'Reserved for' : 'Already used by'}{' '}
            <strong className="vonta-sr-strong">{pending.conflict.label}</strong>
          </>
        ),
      }
    : nudge
      ? { tone: 'hint' as const, key: `n-${nudge}`, body: <>{nudge}</> }
      : recording
        ? { tone: 'hint' as const, key: 'rec', body: <>Esc to cancel, Backspace to clear</> }
        : description
          ? { tone: 'hint' as const, key: 'd', body: <>{description}</> }
          : null;

  useEffect(() => {
    if (!settled) return;
    const timer = window.setTimeout(() => setSettled(0), 700);
    return () => window.clearTimeout(timer);
  }, [settled]);

  return (
    <div
      className={['vonta-sr-field', className].filter(Boolean).join(' ')}
      data-disabled={disabled || undefined}
    >
      <span id={labelId} className={hideLabel ? 'sr-only' : 'vonta-sr-label'}>
        {label}
      </span>
      <div className="vonta-sr-control" data-state={state}>
        <button
          ref={buttonRef}
          id={buttonId}
          type="button"
          className="vonta-sr-recorder"
          disabled={disabled}
          aria-labelledby={`${labelId} ${buttonId}`}
          aria-describedby={message ? messageId : undefined}
          aria-pressed={recording}
          data-testid={testId}
          data-vonta-recording-shortcut={recording ? 'true' : undefined}
          onClick={(event) => {
            if (recording) {
              if (event.detail !== 0) {
                stop();
                setAnnouncement('Recording canceled');
              }
              return;
            }
            start();
          }}
          onKeyDown={onKeyDown}
          onKeyUp={onKeyUp}
          onBlur={() => {
            if (recording) {
              stop();
              setNudge(null);
            }
          }}
        >
          <span className="sr-only">
            {recording ? 'Recording' : shown ? spoken(shown) : placeholder}
          </span>
          <span className="vonta-sr-row" aria-hidden="true">
            {recording && <span className="vonta-sr-dot" data-reduced={reduced || undefined} />}
            <AnimatePresence initial={false} mode="popLayout">
              {tokens.map((token, index) => (
                <motion.span
                  key={`${token.id}`}
                  layout={reduced ? false : 'position'}
                  custom={recording ? 0 : index}
                  variants={reduced ? chipFade : chip}
                  initial="enter"
                  animate="rest"
                  exit="exit"
                  transition={reduced ? { duration: 0 } : { layout: motionTokens.spring.snappy }}
                  className="vonta-sr-chip-slot"
                >
                  <ShortcutKbd
                    pressed={recording || (settled > 0 && !pending)}
                    data-tone={pending ? 'warning' : undefined}
                  >
                    {token.label}
                  </ShortcutKbd>
                </motion.span>
              ))}
              {tokens.length === 0 && (
                <motion.span
                  key={recording ? 'prompt' : 'placeholder'}
                  className="vonta-sr-placeholder"
                  data-recording={recording || undefined}
                  initial={
                    reduced
                      ? { opacity: 0 }
                      : { opacity: 0, y: 4, filter: `blur(${motionTokens.blur.subtle}px)` }
                  }
                  animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
                  exit={{ opacity: 0, transition: { duration: motionTokens.duration.instant } }}
                  transition={
                    reduced
                      ? { duration: motionTokens.duration.instant }
                      : { duration: motionTokens.duration.fast, ease: [...motionTokens.ease.enter] }
                  }
                >
                  {recording ? 'Press keys' : placeholder}
                </motion.span>
              )}
            </AnimatePresence>
          </span>
        </button>

        <span className="vonta-sr-actions">
          <AnimatePresence initial={false}>
            {canReset && (
              <motion.button
                key="reset"
                type="button"
                className="vonta-sr-action"
                aria-label={`Reset to ${restoreTo ? formatShortcut(restoreTo, platform).spoken : 'none'}`}
                onClick={() => {
                  commit(restoreTo ?? null);
                  buttonRef.current?.focus();
                }}
                initial={{ opacity: 0, scale: 0.7 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{
                  opacity: 0,
                  scale: 0.7,
                  transition: { duration: motionTokens.duration.instant },
                }}
                transition={reduced ? { duration: 0 } : motionTokens.spring.snappy}
              >
                <RotateCcw size={15} strokeWidth={1.75} aria-hidden="true" />
              </motion.button>
            )}
            {canClear && (
              <motion.button
                key="clear"
                type="button"
                className="vonta-sr-action"
                aria-label="Clear shortcut"
                onClick={() => {
                  commit(null);
                  buttonRef.current?.focus();
                }}
                initial={{ opacity: 0, scale: 0.7 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{
                  opacity: 0,
                  scale: 0.7,
                  transition: { duration: motionTokens.duration.instant },
                }}
                transition={reduced ? { duration: 0 } : motionTokens.spring.snappy}
              >
                <X size={15} strokeWidth={1.75} aria-hidden="true" />
              </motion.button>
            )}
          </AnimatePresence>
        </span>
      </div>

      <AnimatePresence initial={false}>
        {message && (
          <motion.div
            key="slot"
            className="vonta-sr-message-slot"
            initial={reduced ? false : { height: 0, opacity: 0 }}
            animate={{ height: messageHeight ?? 'auto', opacity: 1 }}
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
            <div ref={measureMessage}>
              <AnimatePresence initial={false} mode="popLayout">
                <motion.div
                  key={message.key}
                  id={messageId}
                  className="vonta-sr-message"
                  data-tone={message.tone}
                  initial={
                    reduced
                      ? { opacity: 0 }
                      : { opacity: 0, y: '0.35em', filter: `blur(${motionTokens.blur.soft}px)` }
                  }
                  animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
                  exit={{ opacity: 0, transition: { duration: motionTokens.duration.instant } }}
                  transition={{
                    duration: reduced ? motionTokens.duration.instant : motionTokens.duration.standard,
                    ease: [...motionTokens.ease.enter],
                  }}
                >
                  <span className="vonta-sr-message-text">{message.body}</span>
                  {pending && (
                    <span className="vonta-sr-message-actions">
                      <button
                        type="button"
                        className="vonta-sr-link"
                        onClick={() => {
                          const taken = pending;
                          commit(taken.shortcut, taken.reserved ? undefined : taken.conflict);
                          buttonRef.current?.focus();
                        }}
                      >
                        Use anyway
                      </button>
                      <button
                        type="button"
                        className="vonta-sr-link"
                        data-quiet=""
                        onClick={() => {
                          setPending(null);
                          setAnnouncement('Kept the previous shortcut');
                          buttonRef.current?.focus();
                        }}
                      >
                        Cancel
                      </button>
                    </span>
                  )}
                </motion.div>
              </AnimatePresence>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
      <span className="sr-only" role="status" aria-live="polite">
        {announcement}
      </span>
    </div>
  );
}

/* ================================================================================================
 * ShortcutList
 * ============================================================================================== */

export interface ShortcutListItem {
  label: string;
  shortcut: string;
  /** Extra words that match when searching. */
  keywords?: string;
}

export interface ShortcutListGroup {
  label: string;
  items: ShortcutListItem[];
}

export interface ShortcutListProps {
  groups: ShortcutListGroup[];
  /** Accessible name of the list. */
  label?: string;
  searchable?: boolean;
  searchPlaceholder?: string;
  /** Light up caps as keys are held, and fade rows that do not use the held modifiers. */
  highlightPressed?: boolean;
  platform?: Platform;
  className?: string;
}

export function ShortcutList({
  groups,
  label = 'Keyboard shortcuts',
  searchable = true,
  searchPlaceholder = 'Search shortcuts',
  highlightPressed = true,
  platform: platformProp,
  className,
}: ShortcutListProps) {
  const reduced = useReducedFlag();
  const platform = usePlatform(platformProp);
  const held = usePressedKeys(highlightPressed);
  const [query, setQuery] = useState('');
  const searchRef = useRef<HTMLInputElement>(null);

  const heldMods = useMemo(
    () => [...held].filter((key) => ['meta', 'ctrl', 'alt', 'shift'].includes(key)),
    [held]
  );

  const words = query
    .trim()
    .toLowerCase()
    .replace(/[⌘]/g, ' cmd ')
    .replace(/[⇧]/g, ' shift ')
    .replace(/[⌥]/g, ' alt ')
    .replace(/[⌃]/g, ' ctrl ')
    .split(/[\s+]+/)
    .filter(Boolean);

  const aliases: Record<string, string> = {
    cmd: 'command',
    command: 'command',
    ctrl: 'control',
    control: 'control',
    opt: 'option',
    option: platform === 'mac' ? 'option' : 'alt',
    alt: platform === 'mac' ? 'option' : 'alt',
    win: 'windows',
    esc: 'escape',
    return: platform === 'mac' ? 'return' : 'enter',
  };

  const filtered = groups
    .map((group) => ({
      ...group,
      items: group.items.filter((item) => {
        if (!words.length) return true;
        const tokens = shortcutTokens(item.shortcut, platform);
        const haystack = `${item.label} ${group.label} ${item.keywords ?? ''} ${tokens
          .map((token) => `${token.spoken} ${token.label}`)
          .join(' ')}`.toLowerCase();
        return words.every((word) => haystack.includes(aliases[word] ?? word) || haystack.includes(word));
      }),
    }))
    .filter((group) => group.items.length);

  const total = filtered.reduce((sum, group) => sum + group.items.length, 0);
  const rowTransition = reduced ? { duration: 0 } : motionTokens.spring.smooth;

  return (
    <section
      className={['vonta-sr-list', className].filter(Boolean).join(' ')}
      aria-label={label}
    >
      {searchable && (
        <div className="vonta-sr-search-row">
          <Search className="vonta-sr-search-icon" size={16} strokeWidth={1.75} aria-hidden="true" />
          <input
            ref={searchRef}
            className="vonta-sr-search"
            type="search"
            placeholder={searchPlaceholder}
            value={query}
            aria-label={searchPlaceholder}
            data-testid="shortcut-list-search"
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Escape' && query) {
                event.preventDefault();
                setQuery('');
              }
            }}
            autoComplete="off"
            spellCheck={false}
          />
          <span className="vonta-sr-count" aria-live="polite">
            {query ? `${total} ${total === 1 ? 'match' : 'matches'}` : ''}
          </span>
          <AnimatePresence initial={false}>
            {query && (
              <motion.button
                key="clear"
                type="button"
                className="vonta-sr-clear"
                aria-label="Clear search"
                onClick={() => {
                  setQuery('');
                  searchRef.current?.focus();
                }}
                initial={{ opacity: 0, scale: 0.7 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{
                  opacity: 0,
                  scale: 0.7,
                  transition: { duration: motionTokens.duration.instant },
                }}
                transition={reduced ? { duration: 0 } : motionTokens.spring.snappy}
              >
                <X size={14} strokeWidth={1.75} aria-hidden="true" />
              </motion.button>
            )}
          </AnimatePresence>
        </div>
      )}

      <div className="vonta-sr-groups">
        <AnimatePresence initial={false}>
          {filtered.map((group) => (
            <motion.section
              key={group.label}
              className="vonta-sr-group"
              aria-label={group.label}
              initial={reduced ? { opacity: 0 } : { opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={reduced ? { opacity: 0 } : { opacity: 0, height: 0 }}
              transition={rowTransition}
            >
              <h4 className="vonta-sr-group-label">{group.label}</h4>
              <ul className="vonta-sr-rows">
                <AnimatePresence initial={false}>
                  {group.items.map((item) => {
                    const tokens = shortcutTokens(item.shortcut, platform);
                    const ids = tokens.map((token) => token.id);
                    const match = held.size > 0 && ids.every((key) => held.has(key));
                    const dim =
                      heldMods.length > 0 && !match && !heldMods.every((mod) => ids.includes(mod));
                    return (
                      <motion.li
                        key={item.label}
                        className="vonta-sr-item"
                        data-match={match || undefined}
                        data-dim={dim || undefined}
                        initial={reduced ? { opacity: 0 } : { opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        exit={reduced ? { opacity: 0 } : { opacity: 0, height: 0 }}
                        transition={rowTransition}
                      >
                        <span className="vonta-sr-item-inner">
                          <span className="vonta-sr-item-label">{item.label}</span>
                          <ShortcutKeys
                            shortcut={item.shortcut}
                            platform={platform}
                            pressed={held}
                            size="sm"
                          />
                        </span>
                      </motion.li>
                    );
                  })}
                </AnimatePresence>
              </ul>
            </motion.section>
          ))}
        </AnimatePresence>
        {total === 0 && <p className="vonta-sr-empty">No shortcuts match “{query.trim()}”</p>}
      </div>
    </section>
  );
}

export default ShortcutRecorder;
