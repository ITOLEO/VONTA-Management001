import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  Box,
  Compass,
  Layers,
  ListChecks,
  MapPin,
  Minus,
  Plus,
  Users,
  type LucideIcon,
} from 'lucide-react';
import {
  HOW_IT_WORKS_STEPS,
  getAdjacentHowItWorksIndex,
  resolveHowItWorksStep,
  type HowItWorksIconKey,
  type HowItWorksStep,
} from '../utils/howItWorksData';
import { useThemePreference } from '../utils/themePreference';
import {
  HOW_IT_WORKS_TYPING_DURATION_MS,
  computeTypedCharCount,
  countTotalCharacters,
  sliceSegmentedText,
} from '../utils/typewriterProgress';
import { useDownwardScrollReveal } from '../utils/downwardScrollReveal';

const ICON_MAP: Record<HowItWorksIconKey, LucideIcon> = {
  compass: Compass,
  box: Box,
  mappin: MapPin,
  layers: Layers,
  users: Users,
};

function TypingCaret({ visible }: { visible: boolean }) {
  if (!visible) return null;
  return (
    <span
      aria-hidden="true"
      className="ml-[2px] inline-block h-[1em] w-[2px] translate-y-[0.12em] rounded-full bg-[#D4652F] align-baseline dark:bg-[#F0824B]"
    />
  );
}

interface HowItWorksShowcaseProps {
  header?: ReactNode;
  steps?: HowItWorksStep[];
  idPrefix?: string;
  tablistLabel?: string;
  testId?: string;
}

export default function HowItWorksShowcase({
  header,
  steps = HOW_IT_WORKS_STEPS,
  idPrefix = 'how',
  tablistLabel = 'VONTA workflow stages',
  testId = 'how-it-works-showcase',
}: HowItWorksShowcaseProps) {
  const { resolvedTheme } = useThemePreference();
  const isDark = resolvedTheme === 'dark';
  const prefersReducedMotion = useReducedMotion();

  const cardRef = useRef<HTMLDivElement | null>(null);
  const [activeIndex, setActiveIndex] = useState<number>(0);
  const [expectOpen, setExpectOpen] = useState<boolean>(false);
  const [tabRunId, setTabRunId] = useState<number>(0);
  const [elapsedMs, setElapsedMs] = useState<number>(0);

  const reveal = useDownwardScrollReveal(cardRef, {
    disabled: Boolean(prefersReducedMotion),
    enterOffsetRatio: 0.16,
  });

  const activeItem = resolveHowItWorksStep(activeIndex, steps);
  const ActiveIcon = ICON_MAP[activeItem.iconKey];

  const leftSegments = useMemo(
    () => [activeItem.overviewTitle, ...activeItem.overviewParagraphs],
    [activeItem.overviewTitle, activeItem.overviewParagraphs]
  );

  const rightSegments = useMemo(
    () => [activeItem.workflowHeading, ...activeItem.workflowSteps],
    [activeItem.workflowHeading, activeItem.workflowSteps]
  );

  const leftTotalChars = useMemo(() => countTotalCharacters(leftSegments), [leftSegments]);
  const rightTotalChars = useMemo(() => countTotalCharacters(rightSegments), [rightSegments]);

  const hasEnteredView = reveal.visible;
  const typingRunId = reveal.runId + tabRunId;

  useEffect(() => {
    if (!reveal.visible) {
      setElapsedMs(0);
      return;
    }

    if (prefersReducedMotion || (!reveal.animate && tabRunId === 0)) {
      setElapsedMs(HOW_IT_WORKS_TYPING_DURATION_MS);
      return;
    }

    let rafId = 0;
    let startTime = 0;
    setElapsedMs(0);

    const tick = (now: number) => {
      if (startTime === 0) startTime = now;
      const nextElapsed = now - startTime;
      if (nextElapsed >= HOW_IT_WORKS_TYPING_DURATION_MS) {
        setElapsedMs(HOW_IT_WORKS_TYPING_DURATION_MS);
        return;
      }
      setElapsedMs(nextElapsed);
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [reveal.visible, reveal.animate, reveal.runId, activeItem.id, tabRunId, prefersReducedMotion]);

  const leftVisibleChars = hasEnteredView
    ? computeTypedCharCount(elapsedMs, leftTotalChars, HOW_IT_WORKS_TYPING_DURATION_MS)
    : 0;
  const rightVisibleChars = hasEnteredView
    ? computeTypedCharCount(elapsedMs, rightTotalChars, HOW_IT_WORKS_TYPING_DURATION_MS)
    : 0;

  const leftSlice = useMemo(
    () => sliceSegmentedText(leftSegments, leftVisibleChars),
    [leftSegments, leftVisibleChars]
  );
  const rightSlice = useMemo(
    () => sliceSegmentedText(rightSegments, rightVisibleChars),
    [rightSegments, rightVisibleChars]
  );

  const typingState: 'idle' | 'typing' | 'done' = !hasEnteredView
    ? 'idle'
    : leftSlice.done && rightSlice.done
      ? 'done'
      : 'typing';

  const switchToTab = useCallback((nextIdx: number) => {
    setActiveIndex(nextIdx);
    setElapsedMs(0);
    setTabRunId((prev) => prev + 1);
  }, []);

  const handleTabKeyDown = useCallback(
    (e: KeyboardEvent<HTMLButtonElement>, currentIdx: number) => {
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        const nextIdx = getAdjacentHowItWorksIndex(currentIdx, 'next', steps.length);
        switchToTab(nextIdx);
        document.getElementById(`${idPrefix}-tab-${steps[nextIdx].id}`)?.focus();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        const prevIdx = getAdjacentHowItWorksIndex(currentIdx, 'prev', steps.length);
        switchToTab(prevIdx);
        document.getElementById(`${idPrefix}-tab-${steps[prevIdx].id}`)?.focus();
      } else if (e.key === 'Home') {
        e.preventDefault();
        switchToTab(0);
        document.getElementById(`${idPrefix}-tab-${steps[0].id}`)?.focus();
      } else if (e.key === 'End') {
        e.preventDefault();
        const last = steps.length - 1;
        switchToTab(last);
        document.getElementById(`${idPrefix}-tab-${steps[last].id}`)?.focus();
      }
    },
    [switchToTab, steps, idPrefix]
  );

  return (
    <div data-testid={testId} className="w-full">
      {header && <div className="vt-how-head">{header}</div>}

      {/* Full-page scale macOS-style interactive window frame */}
      <div
        ref={cardRef}
        data-typing-state={typingState}
        data-typing-run={typingRunId}
        data-reveal-state={reveal.visible ? 'visible' : 'hidden'}
        data-active-tab={activeItem.id}
        className={`mx-auto w-full max-w-[1320px] overflow-hidden rounded-[24px] border transition-colors ${
          isDark
            ? 'border-[#283548] bg-[#151C26] shadow-[0_28px_72px_rgba(0,0,0,0.5)]'
            : 'border-[#D9DEE2] bg-white shadow-[0_26px_68px_rgba(20,34,59,0.09)]'
        }`}
      >
        {/* Top Window Chrome Bar: Traffic Light Dots (left) + 5 Feature Tabs */}
        <div
          className={`flex flex-col gap-3 border-b px-6 py-4 sm:px-9 md:flex-row md:items-center md:justify-between md:gap-6 ${
            isDark ? 'border-[#283548]' : 'border-[#E6E9ED]'
          }`}
        >
          {/* Decorative window traffic lights */}
          <div className="hidden shrink-0 items-center gap-2.5 md:flex" aria-hidden="true">
            <span className="h-3.5 w-3.5 rounded-full bg-[#FF5F56]" />
            <span className="h-3.5 w-3.5 rounded-full bg-[#FFBD2E]" />
            <span className="h-3.5 w-3.5 rounded-full bg-[#27C93F]" />
          </div>

          {/* Horizontal Tab Strip */}
          <div
            role="tablist"
            aria-label={tablistLabel}
            className="flex flex-1 items-center gap-2 overflow-x-auto pb-1 md:justify-center md:gap-2.5 md:pb-0"
          >
            {steps.map((item, idx) => {
              const Icon = ICON_MAP[item.iconKey];
              const isActive = idx === activeIndex;

              return (
                <button
                  key={item.id}
                  id={`${idPrefix}-tab-${item.id}`}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  aria-controls={`${idPrefix}-panel-${item.id}`}
                  tabIndex={isActive ? 0 : -1}
                  onClick={() => switchToTab(idx)}
                  onKeyDown={(e) => handleTabKeyDown(e, idx)}
                  className={`inline-flex shrink-0 cursor-pointer items-center gap-2 rounded-xl px-4 py-2.5 text-[15px] whitespace-nowrap transition-colors duration-150 ${
                    isActive
                      ? isDark
                        ? 'bg-[#D4652F]/18 font-semibold text-[#F0824B]'
                        : 'bg-[#FFF1EA] font-semibold text-[#A64011]'
                      : isDark
                        ? 'font-medium text-[#CBD5E1] hover:bg-[#1F2938] hover:text-white'
                        : 'font-medium text-[#344250] hover:bg-[#F4F3EF] hover:text-[#1B2A4A]'
                  }`}
                >
                  <Icon
                    size={17}
                    strokeWidth={isActive ? 2.1 : 1.85}
                    aria-hidden="true"
                    className="shrink-0"
                  />
                  <span>{item.tabLabel}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Two-Column Window Body with Inset Vertical Hairline Divider */}
        <div
          id={`${idPrefix}-panel-${activeItem.id}`}
          role="tabpanel"
          aria-labelledby={`${idPrefix}-tab-${activeItem.id}`}
          className="px-8 py-9 sm:px-14 sm:py-12 lg:px-16 lg:py-14"
        >
          <div
            key={`${activeItem.id}-${typingRunId}`}
            className="grid grid-cols-1 gap-10 lg:grid-cols-2 lg:gap-0"
          >
            {/* Left Column: Feature Overview (synchronized typewriter) */}
            <div className="lg:pr-14">
              <p className="text-[12.5px] font-semibold tracking-[0.14em] text-[#52606B] uppercase dark:text-[#94A3B8]">
                Feature overview
              </p>

              <div className="mt-5 flex items-center gap-3.5">
                <ActiveIcon
                  size={27}
                  strokeWidth={1.9}
                  aria-hidden="true"
                  className="shrink-0 text-[#A64011] dark:text-[#F0824B]"
                />
                <h3
                  style={{ fontFamily: 'var(--font-display)' }}
                  aria-label={activeItem.overviewTitle}
                  className="relative text-[25px] leading-[1.2] font-semibold tracking-[-0.02em] text-[#1B2A4A] sm:text-[28px] dark:text-[#F1F5F9]"
                >
                  <span className="invisible select-none" aria-hidden="true">
                    {activeItem.overviewTitle}
                  </span>
                  <span className="absolute inset-0" aria-hidden="true">
                    {leftSlice.texts[0]}
                    <TypingCaret visible={typingState === 'typing' && leftSlice.activeSegmentIndex === 0} />
                  </span>
                </h3>
              </div>

              <div className="mt-5 space-y-5 text-[16.5px] leading-[1.72] text-[#52606B] sm:text-[17.5px] dark:text-[#A9B7C6]">
                {activeItem.overviewParagraphs.map((para, pIdx) => {
                  const segIndex = pIdx + 1;
                  return (
                    <p key={pIdx} className="relative" aria-label={para}>
                      <span className="invisible block select-none" aria-hidden="true">
                        {para}
                      </span>
                      <span className="absolute inset-0 block" aria-hidden="true">
                        {leftSlice.texts[segIndex]}
                        <TypingCaret
                          visible={typingState === 'typing' && leftSlice.activeSegmentIndex === segIndex}
                        />
                      </span>
                    </p>
                  );
                })}
              </div>
            </div>

            {/* Right Column: Workflow Steps (synchronized typewriter) + Expandable "What to expect" + Action Link */}
            <div
              className={`border-t pt-9 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-14 ${
                isDark ? 'border-[#283548]' : 'border-[#E6E9ED]'
              }`}
            >
              <p className="text-[12.5px] font-semibold tracking-[0.14em] text-[#52606B] uppercase dark:text-[#94A3B8]">
                Workflow
              </p>

              <h4
                style={{ fontFamily: 'var(--font-display)' }}
                aria-label={activeItem.workflowHeading}
                className="relative mt-5 text-[22px] leading-[1.25] font-semibold tracking-[-0.015em] text-[#1B2A4A] sm:text-[25px] dark:text-[#F1F5F9]"
              >
                <span className="invisible select-none" aria-hidden="true">
                  {activeItem.workflowHeading}
                </span>
                <span className="absolute inset-0" aria-hidden="true">
                  {rightSlice.texts[0]}
                  <TypingCaret visible={typingState === 'typing' && rightSlice.activeSegmentIndex === 0} />
                </span>
              </h4>

              <ol className="mt-5 space-y-4 text-[16px] leading-[1.64] text-[#52606B] sm:text-[17px] dark:text-[#A9B7C6]">
                {activeItem.workflowSteps.map((stepText, stepIdx) => {
                  const segIndex = stepIdx + 1;
                  const stepStarted =
                    rightSlice.done ||
                    rightSlice.texts[segIndex].length > 0 ||
                    rightSlice.activeSegmentIndex === segIndex;
                  return (
                    <li key={stepIdx} className="flex items-start gap-3">
                      <span
                        className={`shrink-0 font-semibold text-[#52606B] tabular-nums transition-opacity duration-150 dark:text-[#94A3B8] ${
                          stepStarted ? 'opacity-100' : 'opacity-0'
                        }`}
                      >
                        {stepIdx + 1}.
                      </span>
                      <span className="relative flex-1" aria-label={stepText}>
                        <span className="invisible block select-none" aria-hidden="true">
                          {stepText}
                        </span>
                        <span className="absolute inset-0 block" aria-hidden="true">
                          {rightSlice.texts[segIndex]}
                          <TypingCaret
                            visible={typingState === 'typing' && rightSlice.activeSegmentIndex === segIndex}
                          />
                        </span>
                      </span>
                    </li>
                  );
                })}
              </ol>

              {/* Horizontal Divider + Interactive "What to expect" Accordion + Explore Link */}
              <div
                className={`mt-8 border-t pt-6 ${
                  isDark ? 'border-[#283548]' : 'border-[#E6E9ED]'
                }`}
              >
                <button
                  type="button"
                  data-testid={`${idPrefix}-expect-toggle`}
                  aria-expanded={expectOpen}
                  aria-controls={`${idPrefix}-expect-panel-${activeItem.id}`}
                  onClick={() => setExpectOpen((prev) => !prev)}
                  className="flex w-full cursor-pointer items-center justify-between gap-4 py-1 text-left transition-colors hover:opacity-80"
                >
                  <span
                    style={{ fontFamily: 'var(--font-display)' }}
                    className="text-[17.5px] font-semibold text-[#1B2A4A] sm:text-[18.5px] dark:text-[#F1F5F9]"
                  >
                    What to expect
                  </span>
                  <span className="shrink-0 text-[#1B2A4A] dark:text-[#F1F5F9]" aria-hidden="true">
                    {expectOpen ? <Minus size={19} strokeWidth={2} /> : <Plus size={19} strokeWidth={2} />}
                  </span>
                </button>

                <AnimatePresence initial={false}>
                  {expectOpen && (
                    <motion.div
                      id={`${idPrefix}-expect-panel-${activeItem.id}`}
                      data-testid={`${idPrefix}-expect-content`}
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      exit={{ opacity: 0, height: 0 }}
                      transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                      className="overflow-hidden"
                    >
                      <div className="pt-3.5 pb-1 text-[15.5px] leading-[1.65] text-[#52606B] sm:text-[16px] dark:text-[#A9B7C6]">
                        <p className="font-medium text-[#1B2A4A] dark:text-[#E2E8F0]">
                          {activeItem.expectSummary}
                        </p>
                        <ul className="mt-3 space-y-2">
                          {activeItem.expectPoints.map((pt, idx) => (
                            <li key={idx} className="flex items-start gap-2.5">
                              <span
                                aria-hidden="true"
                                className="mt-[10px] h-1.5 w-1.5 shrink-0 rounded-full bg-[#A64011] dark:bg-[#F0824B]"
                              />
                              <span>{pt}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>

                <div className="mt-5">
                  <Link
                    to={activeItem.path}
                    data-testid={`${idPrefix}-explore-link`}
                    className="inline-flex items-center gap-2 text-[16.5px] font-semibold text-[#A64011] underline decoration-[1.5px] underline-offset-[5px] transition-colors hover:text-[#1B2A4A] dark:text-[#F0824B] dark:hover:text-white"
                  >
                    <ListChecks size={18} strokeWidth={2} aria-hidden="true" />
                    <span>{activeItem.actionLabel}</span>
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
