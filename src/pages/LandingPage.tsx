import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  Blocks,
  Box,
  Briefcase,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  ClipboardCheck,
  Compass,
  Layers3,
  LogIn,
  MapPin,
  Menu,
  ShieldCheck,
  SlidersHorizontal,
  Sun,
  Users,
  Wallet,
  Workflow,
  X,
  type LucideIcon,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { VontaWordmark } from '../components/VontaWordmark';
import { VontaSplashScreen, shouldShowLandingSplash } from '../components/VontaSplashScreen';
import AccordionGallery, { type AccordionGalleryItem } from '../components/AccordionGallery';
import HowItWorksShowcase from '../components/HowItWorksShowcase';
import ProjectControlsShowcase from '../components/ProjectControlsShowcase';
import ScrollRevealTitle from '../components/ScrollRevealTitle';
import { getToggledTheme, useThemePreference } from '../utils/themePreference';
import workerRoleImg from '../assets/images/vonta_role_worker_1796006931410.jpg';
import mandorRoleImg from '../assets/images/vonta_role_mandor_1796006934399.jpg';
import accountingRoleImg from '../assets/images/vonta_role_accounting_1796006933906.jpg';
import contractorRoleImg from '../assets/images/vonta_role_contractor_1796006934685.jpg';
import ownerRoleImg from '../assets/images/vonta_role_owner_1796006935492.jpg';
import './public-site.css';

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
interface NavMenuItem {
  label: string;
  description: string;
  path: string;
  icon: LucideIcon;
}

const groups: Record<'Product' | 'Workflows', NavMenuItem[]> = {
  Product: [
    {
      label: '3D Spatial Workspace',
      description: 'Inspect rooms, select walls, and anchor private markups directly in 3D.',
      path: '/features/3d-workspace',
      icon: Box,
    },
    {
      label: 'Field Pins & QC',
      description: 'Attach tasks, site photos, and inspection sign-offs to exact room spots.',
      path: `${sample}/pin`,
      icon: MapPin,
    },
    {
      label: 'Materials & Budgets',
      description: 'Match Pin material specs to department budgets and spot cost drift early.',
      path: '/features/accounting',
      icon: Wallet,
    },
    {
      label: 'Blueprint Register',
      description: 'Review dimensioned A-03 sheets, scale checks, and issued revisions.',
      path: `${sample}/blueprints`,
      icon: Compass,
    },
    {
      label: 'Team & Attendance',
      description: 'Track daily site check-ins, department rosters, and leave requests live.',
      path: `${sample}/attendance`,
      icon: Users,
    },
    {
      label: 'Role Access Demos',
      description: 'Preview Worker, Foreman, Accounting, Contractor, and Owner workspaces.',
      path: '/demo/access',
      icon: ShieldCheck,
    },
  ],
  Workflows: [
    {
      label: 'Who Uses VONTA',
      description: 'See how field crews, foremen, accounting, contractors, and owners stay synced.',
      path: '/#who-uses-vonta',
      icon: Briefcase,
    },
    {
      label: 'How It Works',
      description: 'Walk through sheet calibration, 3D inspection, Pins, budgets, and crew sign-offs.',
      path: '/#how-it-works',
      icon: Workflow,
    },
    {
      label: 'Drawing to 3D Model',
      description: 'Calibrate floor plans against known dimensions and inspect rooms in 3D.',
      path: '/#blueprint-to-3d',
      icon: Layers3,
    },
    {
      label: 'Pin Evidence & QC',
      description: 'Review before-and-after site photos and approve completed room work.',
      path: '/#field-pin-qc',
      icon: ClipboardCheck,
    },
    {
      label: 'Project Controls',
      description: 'Follow budgets, attendance, and CAD sheets beyond the drawing set.',
      path: '/#role-oversight',
      icon: SlidersHorizontal,
    },
    {
      label: 'CAD & Google Tools',
      description: 'Prepare plans in SketchUp and AutoCAD, then sync briefs with Google tools.',
      path: '/integrations',
      icon: Blocks,
    },
  ],
};
function CrescentRaysIcon() {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <g transform="translate(0.5 4.2) scale(0.76)">
        <path
          d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"
          vectorEffect="non-scaling-stroke"
        />
      </g>
      <line x1="15.2" y1="2.8" x2="15.2" y2="5.1" />
      <line x1="19.6" y1="5.0" x2="18.0" y2="6.6" />
      <line x1="21.4" y1="9.4" x2="19.1" y2="9.4" />
    </svg>
  );
}
export function Brand() {
  return (
    <Link to="/" className="vt-brand" aria-label="VONTA home">
      <VontaWordmark className="vt-brand-img" alt="" />
    </Link>
  );
}
function SectionLabel({
  number,
  text,
  icon: Icon,
}: {
  number: string;
  text: string;
  icon: LucideIcon;
}) {
  const prefersReducedMotion = useReducedMotion();
  return (
    <motion.span
      className="vt-label"
      initial={prefersReducedMotion ? false : { opacity: 0, y: 16 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.2 }}
      transition={{ duration: 0.46, ease: [0.22, 1, 0.36, 1] }}
    >
      <span className="vt-label-num">{number}</span>
      <Icon size={15} strokeWidth={1.85} className="vt-label-icon" aria-hidden="true" />
      <span className="vt-label-text">{text}</span>
    </motion.span>
  );
}
export function LandingPage({ section = 'overview' }: { section?: PublicSection }) {
  const { user } = useAuth();
  const { resolvedTheme, setTheme } = useThemePreference();
  const isDark = resolvedTheme === 'dark';
  const handleToggleTheme = useCallback(() => {
    setTheme(getToggledTheme(resolvedTheme));
  }, [resolvedTheme, setTheme]);
  const location = useLocation();
  const [menu, setMenu] = useState<keyof typeof groups | null>(null);
  const [mobile, setMobile] = useState(false);
  const [step, setStep] = useState(0);
  const [showSplash, setShowSplash] = useState<boolean>(
    () => section === 'overview' && shouldShowLandingSplash(location.search)
  );
  const handleSplashComplete = useCallback(() => {
    setShowSplash(false);
  }, []);
  const nav = useRef<HTMLElement>(null);
  const closeMenuTimerRef = useRef<number | null>(null);
  const selected = steps[step];
  const access = user ? '/projects' : '/auth/sign-in';

  const cancelPendingClose = useCallback(() => {
    if (closeMenuTimerRef.current !== null) {
      window.clearTimeout(closeMenuTimerRef.current);
      closeMenuTimerRef.current = null;
    }
  }, []);

  const handleGroupMouseEnter = useCallback(
    (group: keyof typeof groups) => {
      if (mobile) return;
      cancelPendingClose();
      setMenu(group);
    },
    [cancelPendingClose, mobile]
  );

  const handleGroupMouseLeave = useCallback(() => {
    if (mobile) return;
    cancelPendingClose();
    closeMenuTimerRef.current = window.setTimeout(() => {
      setMenu(null);
      closeMenuTimerRef.current = null;
    }, 150);
  }, [cancelPendingClose, mobile]);

  useEffect(() => {
    return () => {
      if (closeMenuTimerRef.current !== null) {
        window.clearTimeout(closeMenuTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    cancelPendingClose();
    setMenu(null);
    setMobile(false);
    if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView();
    else window.scrollTo(0, 0);
  }, [location.key, location.hash, cancelPendingClose]);
  useEffect(() => {
    function close(event: PointerEvent) {
      if (!nav.current?.contains(event.target as Node)) {
        cancelPendingClose();
        setMenu(null);
        setMobile(false);
      }
    }
    document.addEventListener('pointerdown', close);
    return () => document.removeEventListener('pointerdown', close);
  }, [cancelPendingClose]);
  const developer =
    user?.app_metadata?.vonta_platform_role === 'developer' && !user.app_metadata.vonta_demo;
  return (
    <div className="vt-site" id="top">
      {section === 'overview' && (
        <VontaSplashScreen visible={showSplash} onComplete={handleSplashComplete} />
      )}
      <a className="vt-skip" href="#content">
        Skip to content
      </a>
      <header
        ref={nav}
        className="vt-nav"
        onKeyDown={(e) => {
          if (e.key === 'Escape') {
            nav.current?.querySelector<HTMLButtonElement>('button[aria-expanded="true"]')?.focus();
            cancelPendingClose();
            setMenu(null);
            setMobile(false);
          }
        }}
      >
        <Brand />
        <nav aria-label="Main navigation" className={mobile ? 'vt-links vt-open' : 'vt-links'}>
          {(Object.keys(groups) as Array<keyof typeof groups>).map((group) => {
            const isOpen = menu === group;
            return (
              <div
                className="vt-navgroup"
                key={group}
                onMouseEnter={() => handleGroupMouseEnter(group)}
                onMouseLeave={handleGroupMouseLeave}
                onBlur={(e) => {
                  if (!e.currentTarget.contains(e.relatedTarget)) {
                    cancelPendingClose();
                    setMenu(null);
                  }
                }}
              >
                <button
                  type="button"
                  className={isOpen ? 'vt-navtrigger vt-navtrigger-open' : 'vt-navtrigger'}
                  aria-expanded={isOpen}
                  aria-haspopup="menu"
                  onClick={() => {
                    cancelPendingClose();
                    setMenu(isOpen ? null : group);
                  }}
                >
                  <span>{group}</span>
                  <ChevronDown
                    size={14}
                    className={isOpen ? 'vt-chevron vt-chevron-open' : 'vt-chevron'}
                    aria-hidden="true"
                  />
                </button>
                <AnimatePresence>
                  {isOpen && (
                    <motion.div
                      key={group}
                      role="menu"
                      aria-label={`${group} menu`}
                      data-testid={`nav-mega-${group.toLowerCase()}`}
                      initial={{ opacity: 0, y: 8, scale: 0.985 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: 6, scale: 0.985 }}
                      transition={{ duration: 0.17, ease: [0.22, 1, 0.36, 1] }}
                      className="vt-drop vt-mega"
                      onMouseEnter={cancelPendingClose}
                      onMouseLeave={handleGroupMouseLeave}
                    >
                      {groups[group].map((item) => {
                        const Icon = item.icon;
                        return (
                          <Link
                            key={item.path}
                            role="menuitem"
                            to={item.path}
                            className="vt-mega-item"
                            onClick={() => {
                              cancelPendingClose();
                              setMenu(null);
                              setMobile(false);
                            }}
                          >
                            <span className="vt-mega-icon" aria-hidden="true">
                              <Icon size={18} strokeWidth={1.8} />
                            </span>
                            <span className="vt-mega-copy">
                              <strong className="vt-mega-title">{item.label}</strong>
                              <span className="vt-mega-desc">{item.description}</span>
                            </span>
                          </Link>
                        );
                      })}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            );
          })}
          <Link to="/integrations" className="vt-navlink">
            Integrations
          </Link>
          <Link className="vt-mobile-demo" to="/demo/access">
            Try demo
          </Link>
        </nav>
        <div className="vt-actions">
          <button
            type="button"
            className="vt-theme-toggle"
            onClick={handleToggleTheme}
            aria-label={isDark ? 'Switch to light mode' : 'Switch to night mode'}
            aria-pressed={isDark}
            title={isDark ? 'Switch to light mode' : 'Switch to night mode'}
          >
            {isDark ? <Sun size={19} strokeWidth={1.9} aria-hidden="true" /> : <CrescentRaysIcon />}
          </button>
          <Link className="vt-demo-link" to="/demo/access">
            Try demo
          </Link>
          <Link className="vt-signin-btn" to={access}>
            <LogIn size={17} strokeWidth={2} aria-hidden="true" />
            <span>{user ? 'My projects' : 'Sign in'}</span>
          </Link>
          <button
            type="button"
            className="vt-mobile"
            onClick={() => setMobile(!mobile)}
            aria-label="Toggle navigation"
            aria-expanded={mobile}
          >
            {mobile ? <X /> : <Menu />}
          </button>
        </div>
      </header>
      <main id="content">
        {section === 'overview' ? (
          <>
            <figure className="vt-panorama">
              <img
                src="/media/hero.webp"
                alt="A construction crew at work on a concrete building in Indonesia, illustrated in ink"
                fetchPriority="high"
              />
            </figure>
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
            </section>
            <section id="who-uses-vonta" className="vt-roles">
              <div className="vt-inner">
                <div className="vt-roles-head">
                  <SectionLabel number="01" text="Who uses VONTA" icon={Users} />
                  <ScrollRevealTitle delay={0.09} yOffset={24}>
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
                  stagger={0.06}
                  height={540}
                  gap={16}
                  radius={18}
                  orientation="horizontal"
                  ariaLabel="Who uses VONTA: Worker, Foreman, Accounting, Contractor, and Business Owner"
                />
              </div>
            </section>
            <section id="how-it-works" className="vt-how">
              <div className="vt-inner">
                <div className="vt-how-head">
                  <SectionLabel number="02" text="How it works" icon={Workflow} />
                  <ScrollRevealTitle delay={0.09} yOffset={24}>
                    <h2>How it works</h2>
                  </ScrollRevealTitle>
                </div>
                <HowItWorksShowcase />
              </div>
            </section>
            <section id="blueprint-to-3d" className="vt-tour vt-inner">
              <div className="vt-heading">
                <div>
                  <SectionLabel number="03" text="Sample project · A-03" icon={Compass} />
                  <ScrollRevealTitle delay={0.09} yOffset={24}>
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
            <section id="field-pin-qc" className="vt-band">
              <div className="vt-inner vt-split">
                <div>
                  <SectionLabel number="04" text="Field operations" icon={MapPin} />
                  <ScrollRevealTitle delay={0.09} yOffset={24}>
                    <h2>
                      What changed
                      <br />
                      in this room?
                    </h2>
                  </ScrollRevealTitle>
                </div>
                <div>
                  <p>
                    A Pin keeps the location, department, and work record together. Review
                    before-and-after evidence and see which Pins still need inspection.
                  </p>
                  <Link className="vt-under" to={sample + '/pin'}>
                    Open the sample Pin board
                  </Link>
                </div>
              </div>
            </section>
            <section className="vt-inner vt-work" id="role-oversight">
              <ProjectControlsShowcase
                header={<SectionLabel number="05" text="Project controls" icon={SlidersHorizontal} />}
              />
            </section>
          </>
        ) : (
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
        )}
      </main>
      <footer className="vt-footer">
        <div className="vt-inner">
          <div className="vt-footgrid">
            <div className="vt-footcol">
              <strong>Site &amp; field workspace</strong>
              <Link to={sample}>Project overview</Link>
              <Link to="/features/3d-workspace">3D spatial workspace</Link>
              <Link to={`${sample}/blueprints`}>Blueprint register</Link>
              <Link to={`${sample}/pin`}>Field Pin board</Link>
              <Link to={`${sample}/pin/wall-surface-preparation`}>Wall prep QC Pin</Link>
              <Link to={`${sample}/attendance`}>Daily attendance</Link>
              <Link to={`${sample}/team`}>Team &amp; role access</Link>
            </div>
            <div className="vt-footcol">
              <strong>Project controls</strong>
              <Link to="/features/accounting">Materials &amp; budgets</Link>
              <Link to={`${sample}/accounting`}>Accounting ledger</Link>
              <Link to={`${sample}/inventory`}>Inventory &amp; stock</Link>
              <Link to={`${sample}/store-requests`}>Store requests</Link>
              <Link to={`${sample}/purchase-requests`}>Purchase requests</Link>
              <Link to={`${sample}/market-list`}>Market list</Link>
              <Link to={`${sample}/goods-receipts`}>Goods receipts</Link>
            </div>
            <div className="vt-footcol">
              <strong>Roles &amp; integrations</strong>
              <Link to="/auth/sign-in?demo=worker">Worker workspace</Link>
              <Link to={`${sample}/pin`}>Foreman inspection</Link>
              <Link to="/auth/sign-in?demo=accounting">Accounting control</Link>
              <Link to="/auth/sign-in?demo=contractor">Contractor oversight</Link>
              <Link to="/auth/sign-in?demo=owner">Business owner view</Link>
              <Link to="/integrations">CAD &amp; Google tools</Link>
            </div>
            <div className="vt-foot-topwrap">
              <button
                type="button"
                className="vt-backtop-btn"
                onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
              >
                <ChevronUp size={15} strokeWidth={2.2} aria-hidden="true" />
                <span>Back to top</span>
              </button>
            </div>
          </div>
          <div className="vt-footbase">
            <div className="vt-footbrand">
              <Link to="/" className="vt-brand vt-brand-mini" aria-label="VONTA home">
                <VontaWordmark className="vt-brand-mini-img" alt="" />
              </Link>
              <span>From drawing set to job site.</span>
            </div>
            <div className="vt-footbase-links">
              <Link to={sample}>Paviliun Kerja</Link>
              <Link to="/integrations">Integrations</Link>
              <Link to="/demo/access">Demo accounts</Link>
              <Link to={access}>{user ? 'My projects' : 'Sign in'}</Link>
              {developer && <Link to="/admin">Administration</Link>}
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
