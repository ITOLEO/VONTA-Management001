import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
} from 'react';
import { AnimatePresence, animate, motion, useMotionValue, useReducedMotion } from 'motion/react';
import { Search, X } from 'lucide-react';
import { motionTokens } from '../lib/motion-tokens';
import { splitHighlightMatches } from '../utils/interactiveInputs';

export interface ExpandingSearchItem {
  id: string;
  title: string;
  subtitle?: string;
  badge?: string;
  icon?: ReactNode;
}

export interface ExpandingSearchGroup {
  id: string;
  label: string;
  items: ExpandingSearchItem[];
}

export interface ExpandingSearchProps {
  query: string;
  onQueryChange: (next: string) => void;
  groups: ExpandingSearchGroup[];
  onSelect: (item: ExpandingSearchItem) => void;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  placeholder?: string;
  triggerLabel?: string;
  emptyTitle?: string;
  emptyHint?: string;
  footerLeft?: ReactNode;
  footerRight?: ReactNode;
  notice?: ReactNode;
  expandedWidth?: number;
  align?: 'left' | 'right';
  triggerTestId?: string;
  inputTestId?: string;
  panelTestId?: string;
  className?: string;
}

function HighlightedText({ text, query }: { text: string; query: string }) {
  const segments = useMemo(() => splitHighlightMatches(text, query), [text, query]);
  return (
    <>
      {segments.map((seg, idx) =>
        seg.match ? (
          <mark key={idx} className="vonta-es-mark">
            {seg.text}
          </mark>
        ) : (
          <span key={idx}>{seg.text}</span>
        )
      )}
    </>
  );
}

const CLOSED_SIZE = 34;

export function ExpandingSearch({
  query,
  onQueryChange,
  groups,
  onSelect,
  open: openProp,
  onOpenChange,
  placeholder = 'Search projects and docs',
  triggerLabel = 'Search',
  emptyTitle,
  emptyHint = 'Try another keyword.',
  footerLeft,
  footerRight,
  notice,
  expandedWidth = 340,
  align = 'right',
  triggerTestId,
  inputTestId,
  panelTestId,
  className,
}: ExpandingSearchProps) {
  const uid = useId();
  const listId = `${uid}-results`;
  const reduced = useReducedMotion();

  const [internalOpen, setInternalOpen] = useState(false);
  const open = openProp ?? internalOpen;
  const setOpen = useCallback(
    (next: boolean) => {
      if (openProp === undefined) setInternalOpen(next);
      onOpenChange?.(next);
    },
    [openProp, onOpenChange]
  );

  const flatItems = useMemo(() => groups.flatMap((g) => g.items), [groups]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const resolvedActiveId =
    activeId && flatItems.some((i) => i.id === activeId) ? activeId : flatItems[0]?.id ?? null;

  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const panelInnerRef = useRef<HTMLDivElement>(null);
  const rowRefs = useRef(new Map<string, HTMLButtonElement>());
  const keyNav = useRef(false);

  // Morphing pill width and panel height motion values
  const pillW = useMotionValue(CLOSED_SIZE);
  const panelH = useMotionValue(0);
  const hy = useMotionValue(0);
  const hh = useMotionValue(0);
  const ho = useMotionValue(0);

  const computeTargetWidth = useCallback(() => {
    if (typeof window === 'undefined') return expandedWidth;
    return Math.min(expandedWidth, Math.max(240, window.innerWidth - 24));
  }, [expandedWidth]);

  useLayoutEffect(() => {
    const target = open ? computeTargetWidth() : CLOSED_SIZE;
    if (reduced) {
      pillW.jump(target);
    } else {
      animate(pillW, target, open ? motionTokens.spring.morph : motionTokens.spring.snappy);
    }
    if (open) {
      const raf = window.requestAnimationFrame(() => {
        inputRef.current?.focus({ preventScroll: true });
      });
      return () => window.cancelAnimationFrame(raf);
    }
  }, [open, computeTargetWidth, pillW, reduced]);

  // Measure unfolding panel height via ResizeObserver
  useLayoutEffect(() => {
    const inner = panelInnerRef.current;
    if (!open || !inner) {
      if (reduced) panelH.jump(0);
      else animate(panelH, 0, motionTokens.spring.snappy);
      return;
    }

    const updateHeight = () => {
      const nextH = Math.min(inner.offsetHeight, Math.max(220, window.innerHeight - 130));
      if (reduced) panelH.jump(nextH);
      else animate(panelH, nextH, motionTokens.spring.morph);
    };
    updateHeight();

    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(updateHeight);
    ro.observe(inner);
    return () => ro.disconnect();
  }, [open, groups, query, notice, panelH, reduced]);

  // Gliding spring highlight behind active result row
  useLayoutEffect(() => {
    const node = open && resolvedActiveId ? rowRefs.current.get(resolvedActiveId) : undefined;
    if (!node) {
      animate(ho, 0, { duration: reduced || !open ? 0 : motionTokens.duration.instant });
      return;
    }
    const top = node.offsetTop;
    const height = node.offsetHeight;
    if (ho.get() < 0.05 || reduced || keyNav.current) {
      hy.jump(top);
      hh.jump(height);
    } else {
      animate(hy, top, motionTokens.spring.snappy);
      animate(hh, height, motionTokens.spring.snappy);
    }
    animate(ho, 1, { duration: reduced ? 0 : motionTokens.duration.instant });
  }, [open, resolvedActiveId, groups, hh, ho, hy, reduced]);

  // Outside click closes cleanly
  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('pointerdown', onPointerDown);
    return () => document.removeEventListener('pointerdown', onPointerDown);
  }, [open, setOpen]);

  const handleSelect = (item: ExpandingSearchItem) => {
    setOpen(false);
    onSelect(item);
  };

  const handleKeyDown = (event: ReactKeyboardEvent<HTMLInputElement>) => {
    const total = flatItems.length;
    const idx = flatItems.findIndex((item) => item.id === resolvedActiveId);
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      if (total > 0) {
        keyNav.current = true;
        setActiveId(flatItems[(idx + 1) % total]!.id);
      }
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      if (total > 0) {
        keyNav.current = true;
        setActiveId(flatItems[(idx - 1 + total) % total]!.id);
      }
    } else if (event.key === 'Enter') {
      const target = flatItems[idx >= 0 ? idx : 0];
      if (target) {
        event.preventDefault();
        handleSelect(target);
      }
    } else if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      if (query) {
        onQueryChange('');
      } else {
        setOpen(false);
        window.requestAnimationFrame(() => triggerRef.current?.focus({ preventScroll: true }));
      }
    }
  };

  return (
    <div
      ref={rootRef}
      className={['vonta-es-root', className].filter(Boolean).join(' ')}
      data-open={open || undefined}
      data-align={align}
    >
      {/* Reserve compact 34px slot in navbar so morphing never pushes sibling buttons */}
      <div className="vonta-es-anchor">
        <motion.div
          className="vonta-es-pill"
          data-open={open || undefined}
          style={{ width: pillW }}
        >
          {!open ? (
            <button
              ref={triggerRef}
              type="button"
              onClick={() => setOpen(true)}
              aria-expanded={false}
              aria-controls={listId}
              aria-label={triggerLabel}
              title={triggerLabel}
              data-testid={triggerTestId}
              className="vonta-es-trigger"
            >
              <Search className="h-4 w-4" aria-hidden="true" />
            </button>
          ) : (
            <div className="vonta-es-input-row">
              <Search className="vonta-es-icon h-4 w-4 shrink-0" aria-hidden="true" />
              <input
                ref={inputRef}
                type="text"
                role="combobox"
                aria-expanded={open}
                aria-controls={listId}
                aria-autocomplete="list"
                aria-label={placeholder}
                aria-activedescendant={resolvedActiveId ? `${uid}-opt-${resolvedActiveId}` : undefined}
                data-testid={inputTestId}
                value={query}
                onChange={(e) => {
                  keyNav.current = true;
                  onQueryChange(e.target.value);
                  setActiveId(null);
                }}
                onKeyDown={handleKeyDown}
                placeholder={placeholder}
                className="vonta-es-input"
              />
              <AnimatePresence initial={false}>
                {query && (
                  <motion.button
                    key="clear"
                    type="button"
                    aria-label="Clear search"
                    onClick={() => {
                      onQueryChange('');
                      inputRef.current?.focus();
                    }}
                    initial={{ opacity: 0, scale: 0.88 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.88 }}
                    transition={reduced ? { duration: 0 } : motionTokens.spring.snappy}
                    className="vonta-es-clear"
                  >
                    Clear
                  </motion.button>
                )}
              </AnimatePresence>
              <button
                type="button"
                aria-label="Close search"
                onClick={() => {
                  setOpen(false);
                  window.requestAnimationFrame(() =>
                    triggerRef.current?.focus({ preventScroll: true })
                  );
                }}
                className="vonta-es-close"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          )}
        </motion.div>

        {/* Unfolding results panel */}
        <motion.div
          className="vonta-es-panel-wrap"
          data-open={open || undefined}
          data-testid={panelTestId}
          aria-hidden={!open || undefined}
          style={{
            height: panelH,
            width: open ? computeTargetWidth() : CLOSED_SIZE,
            pointerEvents: open ? 'auto' : 'none',
          }}
          initial={false}
          animate={
            open
              ? { opacity: 1, y: 0, filter: 'blur(0px)' }
              : {
                  opacity: 0,
                  y: reduced ? 0 : -6,
                  filter: reduced ? 'blur(0px)' : `blur(${motionTokens.blur.subtle}px)`,
                }
          }
          transition={
            open
              ? {
                  duration: motionTokens.duration.standard,
                  ease: [...motionTokens.ease.enter],
                }
              : { duration: motionTokens.duration.instant }
          }
        >
          <div ref={panelInnerRef} className="vonta-es-panel-inner">
            {notice && <div className="px-3 pt-3">{notice}</div>}

            <div id={listId} role="listbox" aria-label="Search results" className="vonta-es-scroll">
              {flatItems.length === 0 ? (
                <div className="vonta-es-empty" data-testid="header-search-no-matches">
                  <p className="vonta-es-empty-title">
                    {emptyTitle ?? `No matches for “${query.trim()}”`}
                  </p>
                  <p className="vonta-es-empty-hint">{emptyHint}</p>
                </div>
              ) : (
                <div className="vonta-es-list">
                  <motion.span
                    aria-hidden="true"
                    className="vonta-es-highlight"
                    style={{ y: hy, height: hh, opacity: ho }}
                  />
                  {groups.map((group) => (
                    <div
                      key={group.id}
                      role="group"
                      aria-labelledby={`${uid}-grp-${group.id}`}
                      data-testid={`header-search-group-${group.id}`}
                      className="vonta-es-group"
                    >
                      <div id={`${uid}-grp-${group.id}`} className="vonta-es-group-label">
                        <span>{group.label}</span>
                        <span className="tabular-nums">{group.items.length}</span>
                      </div>
                      {group.items.map((item) => {
                        const isActive = item.id === resolvedActiveId;
                        return (
                          <button
                            key={item.id}
                            ref={(node) => {
                              if (node) rowRefs.current.set(item.id, node);
                              else rowRefs.current.delete(item.id);
                            }}
                            id={`${uid}-opt-${item.id}`}
                            type="button"
                            role="option"
                            aria-selected={isActive}
                            data-active={isActive || undefined}
                            data-testid={`header-search-item-${item.id}`}
                            onPointerMove={(e) => {
                              if (e.pointerType !== 'mouse') return;
                              keyNav.current = false;
                              if (item.id !== resolvedActiveId) setActiveId(item.id);
                            }}
                            onClick={() => handleSelect(item)}
                            className="vonta-es-item"
                          >
                            {item.icon && <span className="vonta-es-item-icon">{item.icon}</span>}
                            <span className="vonta-es-item-copy">
                              <span className="vonta-es-item-title">
                                <HighlightedText text={item.title} query={query} />
                              </span>
                              {item.subtitle && (
                                <span className="vonta-es-item-sub">
                                  <HighlightedText text={item.subtitle} query={query} />
                                </span>
                              )}
                            </span>
                            {item.badge && <span className="vonta-es-badge">{item.badge}</span>}
                          </button>
                        );
                      })}
                    </div>
                  ))}
                </div>
              )}
            </div>

            {(footerLeft || footerRight) && (
              <div className="vonta-es-footer">
                <span>{footerLeft}</span>
                <span className="hidden sm:inline">{footerRight}</span>
              </div>
            )}
          </div>
        </motion.div>
      </div>
    </div>
  );
}

export default ExpandingSearch;
