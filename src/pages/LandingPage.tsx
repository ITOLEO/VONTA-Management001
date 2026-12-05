import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { motion, useReducedMotion } from 'motion/react';
import { useDownwardScrollReveal } from '../utils/downwardScrollReveal';
import {
  Box,
  ChevronLeft,
  ChevronRight,
  Compass,
  Layers3,
  SlidersHorizontal,
  Users,
  type LucideIcon,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { Brand, PublicFooter, PublicHeader } from '../components/PublicSiteChrome';
import { VontaSplashScreen, shouldShowLandingSplash } from '../components/VontaSplashScreen';
import AccordionGallery, { type AccordionGalleryItem } from '../components/AccordionGallery';
import FeaturePanoramaBanner from '../components/FeaturePanoramaBanner';
import HeroVideoStage, {
  HERO_VIDEO_POSTER_SRC,
  HERO_VIDEO_WEB_SRC,
} from '../components/HeroVideoStage';
import HeroWorkspaceShowcase from '../components/HeroWorkspaceShowcase';
import HowItWorksShowcase from '../components/HowItWorksShowcase';
import ProjectControlsShowcase from '../components/ProjectControlsShowcase';
import ScrollExpand from '../components/ScrollExpand';
import ScrollRevealTitle from '../components/ScrollRevealTitle';
import ScrollStack, { ScrollStackItem } from '../components/ScrollStack';
import Experience3DWorkspaceSection from '../components/Experience3DWorkspaceSection';
import ContactChannelsSection from '../components/ContactChannelsSection';
import MostOftenAskedSection from '../components/MostOftenAskedSection';
import VontaAiBridgeSection from '../components/VontaAiBridgeSection';
import VontaLogoMarquee from '../components/VontaLogoMarquee';
import workerRoleImg from '../assets/images/vonta_role_worker_1796006931410.jpg';
import mandorRoleImg from '../assets/images/vonta_role_mandor_1796006934399.jpg';
import accountingRoleImg from '../assets/images/vonta_role_accounting_1796006933906.jpg';
import contractorRoleImg from '../assets/images/vonta_role_contractor_1796006934685.jpg';
import ownerRoleImg from '../assets/images/vonta_role_owner_1796006935492.jpg';
import './public-site.css';

export { Brand };

export type PublicSection = 'overview' | '3d-workspace' | 'accounting';
const sample = '/demo/projects/paviliun-kerja';

const roleItems: AccordionGalleryItem[] = [
  {
    image: workerRoleImg,
    label: 'Worker',
    highlights: ['Attendance', 'Pins', 'Photos'],
    description: 'Attendance, Pins, Photos.',
    link: '/auth/sign-in?demo=worker',
    actionLabel: 'Try Worker demo',
    alt: 'Indonesian construction worker checking assigned field tasks on a smartphone on site',
    imagePosition: 'center 18%',
  },
  {
    image: mandorRoleImg,
    label: 'Foreman',
    highlights: ['Coordination', 'Measurements', 'Inspection'],
    description: 'Coordination, Measurements, Inspection.',
    link: sample + '/pin',
    actionLabel: 'Try Foreman demo',
    alt: 'Indonesian site foreman reviewing wall alignment and floor plans on a tablet',
    imagePosition: 'center 18%',
  },
  {
    image: accountingRoleImg,
    label: 'Accounting',
    highlights: ['Budgets', 'Materials', 'Variance'],
    description: 'Budgets, Materials, Variance.',
    link: '/auth/sign-in?demo=accounting',
    actionLabel: 'Try Accounting demo',
    alt: 'Indonesian project accountant reviewing department budgets and material records at an architectural studio desk',
    imagePosition: 'center 20%',
  },
  {
    image: contractorRoleImg,
    label: 'Contractor',
    highlights: ['Blueprints', 'Crews', 'Approvals'],
    description: 'Blueprints, Crews, Approvals.',
    link: '/auth/sign-in?demo=contractor',
    actionLabel: 'Try Contractor demo',
    alt: 'Indonesian general contractor inspecting window framing and concrete structure with rolled blueprints',
    imagePosition: 'center 18%',
  },
  {
    image: ownerRoleImg,
    label: 'Business Owner',
    highlights: ['Progress', 'Quality', 'Cashflow'],
    description: 'Progress, Quality, Cashflow.',
    link: '/auth/sign-in?demo=owner',
    actionLabel: 'Try Owner demo',
    alt: 'Indonesian property owner reviewing architectural progress on a tablet inside a modern tropical concrete pavilion',
    imagePosition: 'center 18%',
  },
];
const steps = [
  {
    name: 'Drawing',
    heading: 'Start with the dimensioned sheet.',
    text: 'Open the A-03 floor plan. Match two points to a known dimension before you review walls, openings, and room boundaries.',
    image: '/media/paviliun-a03.png',
    alt: 'Dimensioned A-03 architectural sheet',
    path: '/blueprints',
    action: 'Open drawing register',
  },
  {
    name: 'Model',
    heading: 'Find the room on site.',
    text: 'Orbit the Paviliun Kerja model. Select a wall or isolate a room to check where the team will work.',
    image: '/media/detail.webp',
    alt: 'Paviliun Kerja model with selectable walls and field Pins',
    path: '/spatial',
    action: 'Inspect sample model',
  },
  {
    name: 'Field Pin',
    heading: 'Follow one job through inspection.',
    text: 'Open the wall preparation Pin. Check its location, assigned work, material requirements, and evidence before the QC decision.',
    image: '/media/detail.webp',
    alt: 'Paviliun model showing the locations of field Pins',
    path: '/pin/wall-surface-preparation',
    action: 'Inspect sample Pin',
  },
];

function SectionLabel({
  text,
  icon: Icon,
  immediate = false,
}: {
  text: string;
  icon: LucideIcon;
  immediate?: boolean;
}) {
  const prefersReducedMotion = Boolean(useReducedMotion());
  const labelRef = useRef<HTMLSpanElement | null>(null);
  const reveal = useDownwardScrollReveal(labelRef, {
    disabled: prefersReducedMotion || immediate,
    enterOffsetRatio: 0.2,
  });

  return (
    <span
      ref={labelRef}
      className="inline-flex"
      data-reveal-state={reveal.visible ? 'visible' : 'hidden'}
      data-reveal-run={reveal.runId}
      data-reveal-animate={reveal.animate ? 'true' : 'false'}
    >
      <motion.span
        className="vt-label"
        initial={false}
        animate={reveal.visible ? { opacity: 1, y: 0 } : { opacity: 0, y: 18 }}
        transition={
          reveal.visible && reveal.animate && !prefersReducedMotion
            ? { duration: 0.52, ease: [0.22, 1, 0.36, 1] }
            : { duration: 0 }
        }
      >
        <Icon size={15} strokeWidth={1.85} className="vt-label-icon" aria-hidden="true" />
        <span className="vt-label-text">{text}</span>
      </motion.span>
    </span>
  );
}
export function LandingPage({ section = 'overview' }: { section?: PublicSection }) {
  const { user } = useAuth();
  const location = useLocation();
  const [step, setStep] = useState(0);
  const [navbarSolid, setNavbarSolid] = useState<boolean>(section !== 'overview');
  const [showSplash, setShowSplash] = useState<boolean>(
    () => section === 'overview' && shouldShowLandingSplash(location.search)
  );
  const handleSplashComplete = useCallback(() => {
    setShowSplash(false);
  }, []);
  const selected = steps[step];
  const access = user ? '/projects' : '/auth/sign-in';

  useEffect(() => {
    if (section !== 'overview') {
      setNavbarSolid(true);
    } else if (location.hash) {
      setNavbarSolid(true);
    } else {
      setNavbarSolid(false);
    }
  }, [section, location.hash]);

  useEffect(() => {
    if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView();
    else window.scrollTo(0, 0);
  }, [location.key, location.hash]);

  return (
    <div className="vt-site" id="top">
      {section === 'overview' && (
        <VontaSplashScreen visible={showSplash} onComplete={handleSplashComplete} />
      )}
      <a className="vt-skip" href="#content">
        Skip to content
      </a>
      <PublicHeader overlayHero={section === 'overview'} solidOverHero={navbarSolid} />
      <main id="content">
        {section === 'overview' ? (
          <>
            <HeroVideoStage onNavbarSolidChange={setNavbarSolid} />
            <section className="vt-intro">
              <ScrollRevealTitle delay={0.03} yOffset={20} duration={0.52}>
                <h1>
                  From drawing set
                  <br />
                  to <em>job site.</em>
                </h1>
              </ScrollRevealTitle>
              <p>
                Locate the work on a 3D model. Give each task a Pin, track its materials, and review
                the evidence from site.
              </p>
              <div className="vt-buttons">
                <Link className="vt-btn solid" to={sample}>
                  Explore sample project
                </Link>
                <Link className="vt-btn quiet" to={access}>
                  {user ? 'Open my projects' : 'Sign in to workspace'}
                </Link>
              </div>
              <HeroWorkspaceShowcase />
            </section>
            <div
              className="vt-section-rule-wrap vt-roles-rule-wrap"
              data-testid="roles-section-rule"
              aria-hidden="true"
            >
              <div className="vt-section-rule" />
            </div>
            <div className="vt-stack-band">
              <ScrollStack
                useWindowScroll
                smoothScroll={false}
                stackPosition={66}
                itemDistance={84}
                itemStackDistance={18}
                itemScale={0.045}
                baseScale={0.88}
                dimAmount={0.16}
                tiltAmount={0}
                holdDistance={88}
                className="vt-landing-stack"
              >
                <ScrollStackItem
                  itemClassName="vt-stack-card vt-stack-card-roles"
                  testId="stack-layer-roles"
                >
                  <section id="who-uses-vonta" className="vt-roles">
                    <div className="vt-inner">
                      <div className="vt-roles-head">
                        <SectionLabel text="Who uses VONTA" icon={Users} />
                        <ScrollRevealTitle
                          delay={0.06}
                          duration={0.64}
                          stagger={0.06}
                          testId="roles-heading-reveal"
                        >
                          <h2>Five roles. One live site.</h2>
                        </ScrollRevealTitle>
                      </div>
                      <AccordionGallery
                        items={roleItems}
                        defaultIndex={2}
                        expandRatio={0.46}
                        trigger="hover"
                        accentColor="#D4652F"
                        overlayColor="#1B2A4A"
                        textColor="#FFFFFF"
                        grayscale
                        showLabels
                        duration={0.6}
                        ease="power3.out"
                        parallax={0.5}
                        tilt={8}
                        stagger={0.11}
                        height={460}
                        gap={16}
                        radius={18}
                        orientation="horizontal"
                        ariaLabel="Who uses VONTA: Worker, Foreman, Accounting, Contractor, and Business Owner"
                      />
                    </div>
                  </section>
                </ScrollStackItem>

                <ScrollStackItem
                  itemClassName="vt-stack-card vt-stack-card-how"
                  testId="stack-layer-how"
                >
                  <section id="how-it-works" className="vt-how">
                    <div className="vt-inner">
                      <div className="vt-how-head">
                        <ScrollRevealTitle delay={0.04} duration={0.62} stagger={0.06}>
                          <h2>How it works</h2>
                        </ScrollRevealTitle>
                      </div>
                      <HowItWorksShowcase />
                    </div>
                  </section>
                </ScrollStackItem>

                <ScrollStackItem
                  itemClassName="vt-stack-card vt-stack-card-tour"
                  testId="stack-layer-tour"
                >
                  <section id="blueprint-to-3d" className="vt-tour vt-inner">
                    <div className="vt-heading">
                      <div>
                        <SectionLabel text="Sample project · A-03" icon={Compass} />
                        <ScrollRevealTitle delay={0.06} duration={0.64} stagger={0.06}>
                          <h2>Inside Paviliun Kerja</h2>
                        </ScrollRevealTitle>
                      </div>
                      <div className="vt-pager" aria-label="Sample project steps">
                        <button
                          type="button"
                          aria-label="Previous step"
                          disabled={step === 0}
                          onClick={() => setStep(step - 1)}
                        >
                          <ChevronLeft />
                        </button>
                        <span>
                          {step + 1} / {steps.length}
                        </span>
                        <button
                          type="button"
                          aria-label="Next step"
                          disabled={step === steps.length - 1}
                          onClick={() => setStep(step + 1)}
                        >
                          <ChevronRight />
                        </button>
                      </div>
                    </div>
                    <div className="vt-tourgrid">
                      <div className="vt-plate">
                        <img loading="lazy" src={selected.image} alt={selected.alt} />
                      </div>
                      <div className="vt-tourtext">
                        <div className="vt-tabs">
                          {steps.map((item, i) => (
                            <button
                              key={item.name}
                              type="button"
                              aria-pressed={i === step}
                              onClick={() => setStep(i)}
                            >
                              {item.name}
                            </button>
                          ))}
                        </div>
                        <div aria-live="polite">
                          <h3>{selected.heading}</h3>
                          <p>{selected.text}</p>
                          <Link className="vt-under" to={sample + selected.path}>
                            {selected.action}
                          </Link>
                        </div>
                      </div>
                    </div>
                  </section>
                </ScrollStackItem>
              </ScrollStack>
            </div>
            <VontaAiBridgeSection />
            <MostOftenAskedSection />
            <div className="vt-section-rule-wrap" aria-hidden="true">
              <div className="vt-section-rule" />
            </div>
            <section className="vt-inner vt-work" id="role-oversight">
              <ProjectControlsShowcase
                header={<SectionLabel text="Project controls" icon={SlidersHorizontal} />}
              />
            </section>
            <section
              id="vonta-showcase"
              aria-label="VONTA Management full-screen showcase"
              className="relative w-full"
              data-st-03="20"
              data-st-mobile-resolution="10"
              data-st-spread="5"
              data-st-fill-duration="0.03"
            >
              <ScrollExpand
                mediaType="video"
                src={HERO_VIDEO_WEB_SRC}
                poster={HERO_VIDEO_POSTER_SRC}
                title="VONTA MANAGEMENT"
                scrollHint="Scroll to expand"
                startWidth={28}
                startHeight={33}
                startRadius={24}
                endRadius={0}
                mediaZoom={1.35}
                scrollDistance={1.15}
                holdDistance={0.35}
                smoothing={0.1}
                overlayScrim={0.58}
                useWindowScroll
                pixelExitTransition
                topBand={<VontaLogoMarquee direction="left" />}
                bottomBand={<VontaLogoMarquee direction="right" />}
              >
                <div className="mx-auto max-w-[780px]">
                  <h2
                    style={{ fontFamily: 'var(--font-display)', color: '#ffffff' }}
                    className="m-0 text-[clamp(2rem,4.6vw,3.75rem)] leading-[1.06] font-bold tracking-[-0.035em] text-white drop-shadow-[0_10px_32px_rgba(0,0,0,0.65)]"
                  >
                    Precision at every Pin.
                  </h2>
                  <p
                    style={{ fontFamily: 'var(--font-sans)', color: 'rgba(255, 255, 255, 0.92)' }}
                    className="mx-auto mt-4 max-w-[580px] text-[clamp(1rem,1.45vw,1.2rem)] leading-[1.6] font-normal text-white/90 drop-shadow-[0_6px_24px_rgba(0,0,0,0.6)]"
                  >
                    Every calibrated drawing, 3D room, field photo, and site budget opens into one
                    connected workspace built for live construction.
                  </p>
                </div>
              </ScrollExpand>
            </section>
            <Experience3DWorkspaceSection />
            <ContactChannelsSection />
          </>
        ) : (
          <>
            <FeaturePanoramaBanner key={section} />
            <section className="vt-inner vt-feature">
            <Link className="vt-under" to="/">
              Project overview
            </Link>
            {section === '3d-workspace' ? (
              <>
                <Box />
                <ScrollRevealTitle delay={0.06} yOffset={22}>
                  <h1>
                    Inspect the model
                    <br />
                    room by room.
                  </h1>
                </ScrollRevealTitle>
                <p>
                  Open a published model, isolate a room, and select a wall or Pin to read its
                  details. Use the drawing tools to mark a private view.
                </p>
                <img alt="A-03 sample model in the spatial workspace" src="/media/detail.webp" />
                <Link className="vt-btn solid" to={sample + '/spatial'}>
                  Open sample workspace
                </Link>
              </>
            ) : (
              <>
                <Layers3 />
                <ScrollRevealTitle delay={0.06} yOffset={22}>
                  <h1>
                    Trace the cost of
                    <br />
                    field work.
                  </h1>
                </ScrollRevealTitle>
                <p>
                  Start with the materials listed on a Pin. In Paviliun Kerja, open the sample
                  accounting ledger to inspect allocations, dated charges, and balances for each
                  department.
                </p>
                <Link className="vt-btn solid" to={sample + '/accounting'}>
                  Open sample ledger
                </Link>
              </>
            )}
            </section>
          </>
        )}
      </main>
      <PublicFooter />
    </div>
  );
}
