import * as TabsPrimitive from "@radix-ui/react-tabs";
import {
  createContext,
  useCallback,
  useContext,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import type { ComponentPropsWithoutRef, RefObject } from "react";
import { ChevronLeft as NavArrowLeft, ChevronRight as NavArrowRight } from "lucide-react";
import { AnimatePresence, LayoutGroup, animate, motion, useReducedMotion } from "motion/react";
import type { AnimationPlaybackControls, Variants } from "motion/react";
import { motionTokens } from "../lib/motion-tokens";
import { computeHorizontalOverflowState, resolveTabDirection } from "../utils/uiPrimitivesHelpers";
import styles from "./tabs.module.css";

type RootProps = ComponentPropsWithoutRef<typeof TabsPrimitive.Root>;

/** `direction` is +1 when the new tab sits after the old one; `panelHeightRef` holds the visible panel height so the next panel can morph from it; `leavingRectRef` pins the outgoing panel where it was on screen. */
const TabsContext = createContext<{
  active: string;
  layoutId: string;
  direction: number;
  panelHeightRef: RefObject<number | null>;
  leavingRectRef: RefObject<DOMRect | null>;
}>({
  active: "",
  layoutId: "tabs",
  direction: 1,
  panelHeightRef: { current: null },
  leavingRectRef: { current: null },
});

export function Tabs({
  value,
  defaultValue,
  onValueChange,
  className,
  children,
  ...props
}: RootProps) {
  const [internal, setInternal] = useState(defaultValue ?? "");
  const [direction, setDirection] = useState<1 | -1>(1);
  const layoutId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const panelHeightRef = useRef<number | null>(null);
  const leavingRectRef = useRef<DOMRect | null>(null);

  const active = value !== undefined ? value : internal;

  const handleValueChange = useCallback(
    (next: string) => {
      const root = rootRef.current;
      if (root) {
        const tabs = Array.from(root.querySelectorAll<HTMLElement>('[role="tab"]'));
        const orderedValues = tabs
          .map((el) => el.dataset.value ?? el.getAttribute("data-tab-value") ?? "")
          .filter(Boolean);
        setDirection(resolveTabDirection(orderedValues, active, next));

        const activePanel = root.querySelector<HTMLElement>(
          '[role="tabpanel"][data-state="active"]'
        );
        if (activePanel) {
          const rect = activePanel.getBoundingClientRect();
          panelHeightRef.current = rect.height;
          leavingRectRef.current = rect;
        }
      }
      if (value === undefined) setInternal(next);
      onValueChange?.(next);
    },
    [active, value, onValueChange]
  );

  return (
    <TabsContext.Provider
      value={{ active, layoutId, direction, panelHeightRef, leavingRectRef }}
    >
      <LayoutGroup id={layoutId}>
        <TabsPrimitive.Root
          ref={rootRef}
          value={active}
          onValueChange={handleValueChange}
          className={[styles.root, className ?? ""].filter(Boolean).join(" ")}
          {...props}
        >
          {children}
        </TabsPrimitive.Root>
      </LayoutGroup>
    </TabsContext.Provider>
  );
}

export type TabsListProps = ComponentPropsWithoutRef<typeof TabsPrimitive.List> & {
  shellClassName?: string;
};

export function TabsList({
  className,
  shellClassName,
  children,
  ...props
}: TabsListProps) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();
  const [overflow, setOverflow] = useState({ canScrollLeft: false, canScrollRight: false });

  useLayoutEffect(() => {
    const node = scrollRef.current;
    if (!node) return;
    const sync = () => {
      const state = computeHorizontalOverflowState(
        node.scrollLeft,
        node.scrollWidth,
        node.clientWidth
      );
      node.dataset.fadeStart = state.canScrollLeft ? "true" : "false";
      node.dataset.fadeEnd = state.canScrollRight ? "true" : "false";
      setOverflow((prev) =>
        prev.canScrollLeft === state.canScrollLeft &&
        prev.canScrollRight === state.canScrollRight
          ? prev
          : state
      );
    };
    sync();
    node.addEventListener("scroll", sync, { passive: true });
    const observer = typeof ResizeObserver === "undefined" ? undefined : new ResizeObserver(sync);
    observer?.observe(node);
    return () => {
      node.removeEventListener("scroll", sync);
      observer?.disconnect();
    };
  }, [children]);

  const scrollByAmount = (delta: number) => {
    scrollRef.current?.scrollBy({
      left: delta,
      behavior: reduced ? "auto" : "smooth",
    });
  };

  return (
    <div className={[styles.listShell, shellClassName ?? ""].filter(Boolean).join(" ")}>
      {overflow.canScrollLeft && (
        <button
          type="button"
          className={`${styles.scrollBtn} ${styles.scrollBtnLeft}`}
          onClick={() => scrollByAmount(-140)}
          aria-label="Scroll tabs left"
        >
          <NavArrowLeft size={14} strokeWidth={2} aria-hidden="true" />
        </button>
      )}
      <div ref={scrollRef} className={styles.listScroll}>
        <TabsPrimitive.List
          className={[styles.list, className ?? ""].filter(Boolean).join(" ")}
          {...props}
        >
          {children}
        </TabsPrimitive.List>
      </div>
      {overflow.canScrollRight && (
        <button
          type="button"
          className={`${styles.scrollBtn} ${styles.scrollBtnRight}`}
          onClick={() => scrollByAmount(140)}
          aria-label="Scroll tabs right"
        >
          <NavArrowRight size={14} strokeWidth={2} aria-hidden="true" />
        </button>
      )}
    </div>
  );
}

export type TabsTriggerProps = ComponentPropsWithoutRef<typeof TabsPrimitive.Trigger> & {
  testId?: string;
};

export function TabsTrigger({
  value,
  className,
  children,
  testId,
  ...props
}: TabsTriggerProps) {
  const { active, layoutId } = useContext(TabsContext);
  const reduced = useReducedMotion();
  const isActive = active === value;

  return (
    <TabsPrimitive.Trigger
      value={value}
      data-value={value}
      data-testid={testId}
      className={[styles.trigger, className ?? ""].filter(Boolean).join(" ")}
      {...props}
    >
      {isActive && (
        <motion.span
          layoutId={`${layoutId}-selection`}
          aria-hidden="true"
          className={styles.selection}
          transition={reduced ? { duration: 0 } : motionTokens.spring.morph}
        />
      )}
      <span className={styles.triggerLabel}>{children}</span>
    </TabsPrimitive.Trigger>
  );
}

const panelVariants: Variants = {
  initial: (dir: number) => ({
    opacity: 0,
    x: dir * 8,
    filter: `blur(${motionTokens.blur.subtle}px)`,
  }),
  animate: {
    opacity: 1,
    x: 0,
    filter: "blur(0px)",
  },
  exit: (dir: number) => ({
    opacity: 0,
    x: -dir * 8,
    filter: `blur(${motionTokens.blur.subtle}px)`,
  }),
};

export function TabsContent({
  value,
  className,
  children,
  ...props
}: ComponentPropsWithoutRef<typeof TabsPrimitive.Content>) {
  const { active, direction, panelHeightRef, leavingRectRef } = useContext(TabsContext);
  const reduced = useReducedMotion();
  const isActive = active === value;
  const frameRef = useRef<HTMLDivElement>(null);
  const animControls = useRef<AnimationPlaybackControls | null>(null);

  useLayoutEffect(() => {
    const node = frameRef.current;
    if (!isActive || !node || reduced) return;
    const fromHeight = panelHeightRef.current;
    if (fromHeight === null) return;

    const toHeight = node.offsetHeight;
    if (Math.abs(toHeight - fromHeight) < 2) {
      panelHeightRef.current = null;
      return;
    }

    animControls.current?.stop();
    node.style.height = `${fromHeight}px`;
    node.style.overflow = "hidden";
    animControls.current = animate(fromHeight, toHeight, {
      ...motionTokens.spring.smooth,
      onUpdate: (latest) => {
        node.style.height = `${latest}px`;
      },
      onComplete: () => {
        node.style.height = "";
        node.style.overflow = "";
        panelHeightRef.current = null;
      },
    });

    return () => {
      animControls.current?.stop();
      node.style.height = "";
      node.style.overflow = "";
    };
  }, [isActive, reduced, panelHeightRef]);

  return (
    <AnimatePresence mode="sync" initial={false} custom={direction}>
      {isActive && (
        <TabsPrimitive.Content key={value} value={value} forceMount asChild {...props}>
          <motion.div
            ref={frameRef}
            custom={direction}
            variants={reduced ? undefined : panelVariants}
            initial={reduced ? { opacity: 0 } : "initial"}
            animate={reduced ? { opacity: 1 } : "animate"}
            exit={
              reduced
                ? { opacity: 0, transition: { duration: motionTokens.duration.instant } }
                : "exit"
            }
            transition={
              reduced
                ? { duration: motionTokens.duration.instant }
                : {
                    duration: motionTokens.duration.standard,
                    ease: [...motionTokens.ease.enter],
                  }
            }
            onAnimationStart={(definition) => {
              const node = frameRef.current;
              const rect = leavingRectRef.current;
              if (definition === "exit" && node && rect) {
                const top = node.offsetTop;
                const left = node.offsetLeft;
                node.style.position = "absolute";
                node.style.top = `${top}px`;
                node.style.left = `${left}px`;
                node.style.width = `${rect.width}px`;
                node.style.pointerEvents = "none";
              }
            }}
            onAnimationComplete={() => {
              leavingRectRef.current = null;
            }}
            className={[styles.panelFrame, className ?? ""].filter(Boolean).join(" ")}
          >
            <div className={styles.panelInner}>{children}</div>
          </motion.div>
        </TabsPrimitive.Content>
      )}
    </AnimatePresence>
  );
}

export default Tabs;
