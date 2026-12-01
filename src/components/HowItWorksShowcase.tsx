import { useCallback, useState, type KeyboardEvent, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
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
} from '../utils/howItWorksData';
import { useThemePreference } from '../utils/themePreference';

const ICON_MAP: Record<HowItWorksIconKey, LucideIcon> = {
  compass: Compass,
  box: Box,
  mappin: MapPin,
  layers: Layers,
  users: Users,
};

export default function HowItWorksShowcase({ header }: { header?: ReactNode }) {
  const { resolvedTheme } = useThemePreference();
  const isDark = resolvedTheme === 'dark';

  const [activeIndex, setActiveIndex] = useState<number>(0);
  const [expectOpen, setExpectOpen] = useState<boolean>(false);

  const activeItem = resolveHowItWorksStep(activeIndex);
  const ActiveIcon = ICON_MAP[activeItem.iconKey];

  const handleSelectTab = useCallback((idx: number) => {
    setActiveIndex(idx);
  }, []);

  const handleTabKeyDown = useCallback(
    (e: KeyboardEvent<HTMLButtonElement>, currentIdx: number) => {
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        const nextIdx = getAdjacentHowItWorksIndex(currentIdx, 'next');
        setActiveIndex(nextIdx);
        document.getElementById(`how-tab-${HOW_IT_WORKS_STEPS[nextIdx].id}`)?.focus();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        const prevIdx = getAdjacentHowItWorksIndex(currentIdx, 'prev');
        setActiveIndex(prevIdx);
        document.getElementById(`how-tab-${HOW_IT_WORKS_STEPS[prevIdx].id}`)?.focus();
      } else if (e.key === 'Home') {
        e.preventDefault();
        setActiveIndex(0);
        document.getElementById(`how-tab-${HOW_IT_WORKS_STEPS[0].id}`)?.focus();
      } else if (e.key === 'End') {
        e.preventDefault();
        const last = HOW_IT_WORKS_STEPS.length - 1;
        setActiveIndex(last);
        document.getElementById(`how-tab-${HOW_IT_WORKS_STEPS[last].id}`)?.focus();
      }
    },
    []
  );

  return (
    <div data-testid="how-it-works-showcase" className="w-full">
      {header && <div className="vt-how-head">{header}</div>}

      {/* macOS-style interactive window frame matching reference structure in VONTA palette */}
      <div
        className={`mx-auto w-full max-w-[1140px] overflow-hidden rounded-[22px] border transition-colors ${
          isDark
            ? 'border-[#283548] bg-[#151C26] shadow-[0_24px_64px_rgba(0,0,0,0.48)]'
            : 'border-[#D9DEE2] bg-white shadow-[0_22px_60px_rgba(20,34,59,0.08)]'
        }`}
      >
        {/* Top Window Chrome Bar: Traffic Light Dots (left) + 5 Feature Tabs */}
        <div
          className={`flex flex-col gap-3 border-b px-5 py-3.5 sm:px-7 md:flex-row md:items-center md:justify-between md:gap-5 ${
            isDark ? 'border-[#283548]' : 'border-[#E6E9ED]'
          }`}
        >
          {/* Decorative window traffic lights */}
          <div className="hidden shrink-0 items-center gap-2 md:flex" aria-hidden="true">
            <span className="h-3 w-3 rounded-full bg-[#FF5F56]" />
            <span className="h-3 w-3 rounded-full bg-[#FFBD2E]" />
            <span className="h-3 w-3 rounded-full bg-[#27C93F]" />
          </div>

          {/* Horizontal Tab Strip */}
          <div
            role="tablist"
            aria-label="VONTA workflow stages"
            className="flex flex-1 items-center gap-1.5 overflow-x-auto pb-1 md:justify-center md:gap-2 md:pb-0"
          >
            {HOW_IT_WORKS_STEPS.map((item, idx) => {
              const Icon = ICON_MAP[item.iconKey];
              const isActive = idx === activeIndex;

              return (
                <button
                  key={item.id}
                  id={`how-tab-${item.id}`}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  aria-controls={`how-panel-${item.id}`}
                  tabIndex={isActive ? 0 : -1}
                  onClick={() => handleSelectTab(idx)}
                  onKeyDown={(e) => handleTabKeyDown(e, idx)}
                  className={`inline-flex shrink-0 cursor-pointer items-center gap-2 rounded-xl px-3.5 py-2 text-[14.5px] whitespace-nowrap transition-colors duration-150 ${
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
                    size={16}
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
          id={`how-panel-${activeItem.id}`}
          role="tabpanel"
          aria-labelledby={`how-tab-${activeItem.id}`}
          className="px-7 py-7 sm:px-12 sm:py-10"
        >
          <AnimatePresence mode="wait">
            <motion.div
              key={activeItem.id}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
              className="grid grid-cols-1 gap-8 lg:grid-cols-2 lg:gap-0"
            >
              {/* Left Column: Feature Overview */}
              <div className="lg:pr-12">
                <p className="text-[12px] font-semibold tracking-[0.14em] text-[#52606B] uppercase dark:text-[#94A3B8]">
                  Feature overview
                </p>

                <div className="mt-5 flex items-center gap-3">
                  <ActiveIcon
                    size={24}
                    strokeWidth={1.9}
                    aria-hidden="true"
                    className="shrink-0 text-[#A64011] dark:text-[#F0824B]"
                  />
                  <h3
                    style={{ fontFamily: 'var(--font-display)' }}
                    className="text-[22px] leading-[1.2] font-semibold tracking-[-0.02em] text-[#1B2A4A] sm:text-[24px] dark:text-[#F1F5F9]"
                  >
                    {activeItem.overviewTitle}
                  </h3>
                </div>

                <div className="mt-4 space-y-4 text-[15.5px] leading-[1.7] text-[#52606B] sm:text-[16.5px] dark:text-[#A9B7C6]">
                  {activeItem.overviewParagraphs.map((para, pIdx) => (
                    <p key={pIdx}>{para}</p>
                  ))}
                </div>
              </div>

              {/* Right Column: Workflow Steps + Expandable "What to expect" + Action Link */}
              <div
                className={`border-t pt-8 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-12 ${
                  isDark ? 'border-[#283548]' : 'border-[#E6E9ED]'
                }`}
              >
                <p className="text-[12px] font-semibold tracking-[0.14em] text-[#52606B] uppercase dark:text-[#94A3B8]">
                  Workflow
                </p>

                <h4
                  style={{ fontFamily: 'var(--font-display)' }}
                  className="mt-5 text-[20px] leading-[1.25] font-semibold tracking-[-0.015em] text-[#1B2A4A] sm:text-[22px] dark:text-[#F1F5F9]"
                >
                  {activeItem.workflowHeading}
                </h4>

                <ol className="mt-4 space-y-3 text-[15.5px] leading-[1.6] text-[#52606B] sm:text-[16px] dark:text-[#A9B7C6]">
                  {activeItem.workflowSteps.map((stepText, stepIdx) => (
                    <li key={stepIdx} className="flex items-start gap-2.5">
                      <span className="shrink-0 font-semibold text-[#52606B] tabular-nums dark:text-[#94A3B8]">
                        {stepIdx + 1}.
                      </span>
                      <span>{stepText}</span>
                    </li>
                  ))}
                </ol>

                {/* Horizontal Divider + Interactive "What to expect" Accordion + Explore Link */}
                <div
                  className={`mt-7 border-t pt-5 ${
                    isDark ? 'border-[#283548]' : 'border-[#E6E9ED]'
                  }`}
                >
                  <button
                    type="button"
                    data-testid="how-expect-toggle"
                    aria-expanded={expectOpen}
                    aria-controls={`how-expect-panel-${activeItem.id}`}
                    onClick={() => setExpectOpen((prev) => !prev)}
                    className="flex w-full cursor-pointer items-center justify-between gap-4 py-1 text-left transition-colors hover:opacity-80"
                  >
                    <span
                      style={{ fontFamily: 'var(--font-display)' }}
                      className="text-[16.5px] font-semibold text-[#1B2A4A] sm:text-[17.5px] dark:text-[#F1F5F9]"
                    >
                      What to expect
                    </span>
                    <span className="shrink-0 text-[#1B2A4A] dark:text-[#F1F5F9]" aria-hidden="true">
                      {expectOpen ? <Minus size={18} strokeWidth={2} /> : <Plus size={18} strokeWidth={2} />}
                    </span>
                  </button>

                  <AnimatePresence initial={false}>
                    {expectOpen && (
                      <motion.div
                        id={`how-expect-panel-${activeItem.id}`}
                        data-testid="how-expect-content"
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        exit={{ opacity: 0, height: 0 }}
                        transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                        className="overflow-hidden"
                      >
                        <div className="pt-3 pb-1 text-[14.5px] leading-[1.6] text-[#52606B] sm:text-[15px] dark:text-[#A9B7C6]">
                          <p className="font-medium text-[#1B2A4A] dark:text-[#E2E8F0]">
                            {activeItem.expectSummary}
                          </p>
                          <ul className="mt-2.5 space-y-1.5">
                            {activeItem.expectPoints.map((pt, idx) => (
                              <li key={idx} className="flex items-start gap-2">
                                <span
                                  aria-hidden="true"
                                  className="mt-[9px] h-1 w-1 shrink-0 rounded-full bg-[#A64011] dark:bg-[#F0824B]"
                                />
                                <span>{pt}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>

                  <div className="mt-4">
                    <Link
                      to={activeItem.path}
                      data-testid="how-explore-link"
                      className="inline-flex items-center gap-2 text-[16px] font-semibold text-[#A64011] underline decoration-[1.5px] underline-offset-[5px] transition-colors hover:text-[#1B2A4A] dark:text-[#F0824B] dark:hover:text-white"
                    >
                      <ListChecks size={17} strokeWidth={2} aria-hidden="true" />
                      <span>{activeItem.actionLabel}</span>
                    </Link>
                  </div>
                </div>
              </div>
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}
