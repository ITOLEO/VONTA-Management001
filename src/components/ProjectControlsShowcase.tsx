import { useCallback, useRef, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { ArrowUpRight, Box, Compass, Layers, MapPin, Users } from 'lucide-react';
import OptionWheel from './OptionWheel';
import CardSwap, { type CardSwapItem } from './CardSwap';
import { useThemePreference } from '../utils/themePreference';
import { useDownwardScrollReveal } from '../utils/downwardScrollReveal';
import spatialImg from '../assets/images/vonta_ctrl_spatial_1796009216490.jpg';
import pinsImg from '../assets/images/vonta_ctrl_pins_1796009218636.jpg';
import materialsImg from '../assets/images/vonta_ctrl_materials_1796009219300.jpg';
import attendanceImg from '../assets/images/vonta_ctrl_attendance_1796009220108.jpg';
import cadImg from '../assets/images/vonta_ctrl_cad_1796009220910.jpg';

const SAMPLE_BASE = '/demo/projects/paviliun-kerja';

export interface ProjectControlItem extends CardSwapItem {
  id: string;
  title: string;
  headline: string;
  summary: string;
  actionLabel: string;
  path: string;
  image: string;
  imageAlt: string;
  featureLogoNode: ReactNode;
}

const CONTROL_ITEMS: ProjectControlItem[] = [
  {
    id: 'spatial-model',
    title: '3D Spatial Model',
    headline: 'See every wall before it pours',
    summary: 'Isolate rooms in 3D and catch scope gaps before crew mobilizes.',
    actionLabel: 'Open 3D',
    path: '/features/3d-workspace',
    image: spatialImg,
    imageAlt: 'Tablet showing a 3D cutaway architectural model of a tropical concrete pavilion',
    featureLogoNode: <Box size={54} strokeWidth={1.6} aria-hidden="true" />,
  },
  {
    id: 'field-pins-qc',
    title: 'Field Pins & QC',
    headline: 'Signed proof at every coordinate',
    summary: 'Lock site photos, tasks, and QC sign-off to one exact wall.',
    actionLabel: 'View Pins',
    path: `${SAMPLE_BASE}/pin`,
    image: pinsImg,
    imageAlt:
      'Site supervisor verifying poured-concrete wall measurements with a laser meter and tablet',
    featureLogoNode: <MapPin size={54} strokeWidth={1.6} aria-hidden="true" />,
  },
  {
    id: 'materials-budgets',
    title: 'Materials & Budgets',
    headline: 'Stop cost drift before purchase',
    summary: 'Tie Pin specs to live budgets and block unapproved overruns.',
    actionLabel: 'View Ledger',
    path: '/features/accounting',
    image: materialsImg,
    imageAlt:
      'Curated concrete, teak, and steel material samples beside an architectural cost ledger',
    featureLogoNode: <Layers size={54} strokeWidth={1.6} aria-hidden="true" />,
  },
  {
    id: 'team-attendance',
    title: 'Team & Attendance',
    headline: 'Verified crew on every shift',
    summary: 'Track daily check-ins, room assignments, and role sign-offs live.',
    actionLabel: 'View Crew',
    path: `${SAMPLE_BASE}/attendance`,
    image: attendanceImg,
    imageAlt:
      'Indonesian site foreman and engineers reviewing daily room assignments during a morning briefing',
    featureLogoNode: <Users size={54} strokeWidth={1.6} aria-hidden="true" />,
  },
  {
    id: 'cad-google-tools',
    title: 'CAD & Google Tools',
    headline: 'Direct from CAD to field',
    summary: 'Sync A-03 plots from AutoCAD & SketchUp straight to Drive.',
    actionLabel: 'Open Tools',
    path: '/integrations',
    image: cadImg,
    imageAlt:
      'Architectural workstation running CAD floorplans beside a dimensioned A-03 blueprint sheet',
    featureLogoNode: <Compass size={54} strokeWidth={1.6} aria-hidden="true" />,
  },
];

const WHEEL_LABELS = CONTROL_ITEMS.map((item) => item.title);

export default function ProjectControlsShowcase({ header }: { header?: ReactNode }) {
  const { resolvedTheme } = useThemePreference();
  const isDark = resolvedTheme === 'dark';
  const prefersReducedMotion = useReducedMotion();
  const showcaseRef = useRef<HTMLDivElement | null>(null);
  const reveal = useDownwardScrollReveal(showcaseRef, {
    disabled: Boolean(prefersReducedMotion),
    enterOffsetRatio: 0.14,
  });

  const [selectedIndex, setSelectedIndex] = useState<number>(2);
  const activeItem = CONTROL_ITEMS[selectedIndex];

  const handleWheelChange = useCallback((nextIdx: number) => {
    setSelectedIndex(nextIdx);
  }, []);

  const cardBackground = isDark ? '#182438' : '#1B2A4A';
  const cardBorderColor = isDark ? 'rgba(148, 163, 184, 0.24)' : 'rgba(255, 255, 255, 0.16)';
  const dimColor = isDark ? '#0D1422' : '#111C33';

  return (
    <div
      ref={showcaseRef}
      data-testid="project-controls-showcase"
      data-reveal-state={reveal.visible ? 'visible' : 'hidden'}
      data-reveal-run={reveal.runId}
      className="w-full"
    >
      {/* Main Row: [04 Label + Logo + OptionWheel] vertically aligned with [CardSwap Gallery] */}
      <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-[minmax(0,0.72fr)_minmax(0,1.28fr)] lg:gap-8">
        {/* Left Column: Section Label positioned higher above Feature Logo + Curved OptionWheel */}
        <div className="relative flex w-full flex-col lg:pl-[clamp(16px,2.5vw,48px)]">
          {header && (
            <div className="mb-2 lg:absolute lg:-top-20 lg:left-[clamp(16px,2.5vw,48px)] lg:mb-0 [&_.vt-label]:mb-0">
              {header}
            </div>
          )}

          <div className="flex w-full items-center gap-4 sm:gap-6">
            <div
              data-testid="feature-square-logo"
              data-feature-id={activeItem.id}
              aria-label={`${activeItem.title} icon`}
              style={{
                opacity: reveal.visible ? 1 : 0,
                transform: reveal.visible ? 'scale(1) translateY(0px)' : 'scale(0.84) translateY(10px)',
                transition:
                  reveal.visible && reveal.animate
                    ? 'opacity 420ms ease, transform 480ms cubic-bezier(0.22, 1, 0.36, 1)'
                    : 'none',
              }}
              className="flex h-16 w-16 shrink-0 items-center justify-center text-[#94A3B8] sm:h-24 sm:w-24 dark:text-[#64748B]"
            >
              <AnimatePresence mode="wait">
                <motion.span
                  key={activeItem.id}
                  initial={{ opacity: 0, scale: 0.84, y: 6 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.84, y: -6 }}
                  transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
                  className="flex items-center justify-center"
                >
                  {activeItem.featureLogoNode}
                </motion.span>
              </AnimatePresence>
            </div>

            <div className="min-w-0 flex-1">
              <OptionWheel
                items={WHEEL_LABELS}
                defaultSelected={2}
                selectedIndex={selectedIndex}
                textColor={isDark ? '#64748B' : '#8A96A3'}
                activeColor={isDark ? '#F1F5F9' : '#1B2A4A'}
                accentColor={isDark ? '#F0824B' : '#D4652F'}
                side="left"
                fontSize={2.15}
                spacing={1.42}
                curve={1}
                tilt={6}
                blur={2}
                fade={0.25}
                smoothing={200}
                inset={34}
                loop={false}
                draggable
                soundVolume={0.35}
                height={390}
                showIndex={false}
                ariaLabel="Project controls topic wheel"
                revealed={reveal.visible}
                animateEntrance={reveal.animate}
                entranceRunId={reveal.runId}
                onChange={handleWheelChange}
              />
            </div>
          </div>
        </div>

        {/* Right Column: Enlarged 3D Diagonal CardSwap Stack with Full-Bleed Image & Bottom Caption Bar */}
        <div
          data-testid="project-controls-stage"
          className="relative flex flex-col items-center justify-center py-0"
        >
          <CardSwap
            items={CONTROL_ITEMS}
            activeIndex={selectedIndex}
            onActiveChange={handleWheelChange}
            width={860}
            height={530}
            cardDistance={64}
            verticalDistance={56}
            depth={94}
            skewAmount={6}
            visibleCards={4}
            cardRadius={20}
            delay={4000}
            speed={1}
            bounce={0.35}
            parallax={0.5}
            hoverSpread={0.12}
            dim={0.5}
            blur={1.8}
            autoplay
            pauseOnHover
            draggable
            showControlButton={false}
            cardBackground={cardBackground}
            cardBorderColor={cardBorderColor}
            dimColor={dimColor}
            ariaLabel="VONTA project controls stacked cards"
            revealed={reveal.visible}
            animateEntrance={reveal.animate}
            entranceRunId={reveal.runId}
            renderCard={(item, { isActive }) => (
              <div className="flex h-full w-full flex-col overflow-hidden text-white">
                {/* Full-Bleed Architectural Photo */}
                <div className="relative min-h-0 flex-1 overflow-hidden bg-[#13203A]">
                  <img
                    src={item.image}
                    alt={item.imageAlt}
                    draggable={false}
                    referrerPolicy="no-referrer"
                    className="pointer-events-none h-full w-full object-cover"
                  />
                </div>

                {/* Spacious Text Area Below Image + Simple CTA Button */}
                <div
                  style={{ backgroundColor: cardBackground }}
                  className="flex shrink-0 items-center justify-between gap-6 border-t border-white/12 px-7 py-6"
                >
                  <div className="min-w-0 flex-1">
                    <h4
                      style={{ fontFamily: 'var(--font-display)' }}
                      className="text-[22px] leading-[1.2] font-semibold tracking-[-0.02em] text-white"
                    >
                      {item.headline}
                    </h4>
                    <p
                      style={{ fontFamily: 'var(--font-sans)' }}
                      className="mt-1.5 line-clamp-2 text-[15.5px] leading-[1.45] text-[#CBD5E1]"
                    >
                      {item.summary}
                    </p>
                  </div>

                  <Link
                    to={item.path}
                    tabIndex={isActive ? 0 : -1}
                    onClick={(e) => e.stopPropagation()}
                    className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-white/10 px-3.5 py-2 text-[14px] font-medium text-white/90 no-underline transition-colors hover:bg-white/18 hover:text-white"
                  >
                    <span>{item.actionLabel}</span>
                    <ArrowUpRight size={15} aria-hidden="true" />
                  </Link>
                </div>
              </div>
            )}
          />
        </div>
      </div>
    </div>
  );
}
