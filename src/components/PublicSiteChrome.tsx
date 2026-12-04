import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  Blocks,
  Box,
  Briefcase,
  ChevronDown,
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
import { VontaWordmark } from './VontaWordmark';
import {
  computeHeroVideoUnlockScrollY,
  stepNavbarScrollOffset,
} from '../utils/navScrollVisibility';
import { VONTA_CONTACT_CHANNELS } from '../utils/contactChannels';
import { computeFooterPanoramaParallax } from '../utils/footerPanoramaParallax';
import { getToggledTheme, useThemePreference } from '../utils/themePreference';
import '../pages/public-site.css';

export const PUBLIC_SAMPLE_PROJECT = '/demo/projects/paviliun-kerja';
const FOOTER_PANORAMA_SRC = '/assets/aistudio/image_02353136.png';

interface NavMenuItem {
  label: string;
  description: string;
  path: string;
  icon: LucideIcon;
}

const NAV_GROUPS: Record<'Product' | 'Workflows', NavMenuItem[]> = {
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
      path: `${PUBLIC_SAMPLE_PROJECT}/pin`,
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
      path: `${PUBLIC_SAMPLE_PROJECT}/blueprints`,
      icon: Compass,
    },
    {
      label: 'Team & Attendance',
      description: 'Track daily site check-ins, department rosters, and leave requests live.',
      path: `${PUBLIC_SAMPLE_PROJECT}/attendance`,
      icon: Users,
    },
    {
      label: 'Role Access Demos',
      description: 'Preview Worker, Accounting, Architect, and Owner workspaces.',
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
      width="17"
      height="17"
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

export function PublicHeader({
  overlayHero = false,
  solidOverHero = true,
}: {
  overlayHero?: boolean;
  solidOverHero?: boolean;
} = {}) {
  const { user } = useAuth();
  const { resolvedTheme, setTheme } = useThemePreference();
  const isDark = resolvedTheme === 'dark';
  const handleToggleTheme = useCallback(() => {
    setTheme(getToggledTheme(resolvedTheme));
  }, [resolvedTheme, setTheme]);

  const prefersReducedMotion = Boolean(useReducedMotion());
  const location = useLocation();
  const [menu, setMenu] = useState<keyof typeof NAV_GROUPS | null>(null);
  const [mobile, setMobile] = useState(false);
  const [navHidden, setNavHidden] = useState(false);
  const nav = useRef<HTMLElement>(null);
  const closeMenuTimerRef = useRef<number | null>(null);
  const navScrollRef = useRef<{ offsetPx: number; prevScrollY: number; fullyHidden: boolean }>({
    offsetPx: 0,
    prevScrollY: typeof window !== 'undefined' ? window.scrollY : 0,
    fullyHidden: false,
  });
  const menuOpen = menu !== null || mobile;
  const menuOpenRef = useRef(menuOpen);
  menuOpenRef.current = menuOpen;

  const access = user ? '/projects' : '/auth/sign-in';
  const isTransparentOverlay = overlayHero && !solidOverHero && menu === null && !mobile;
  const isNavHidden = navHidden && !menuOpen;
  const headerClassName = [
    'vt-nav',
    overlayHero ? 'vt-nav-fixed' : '',
    isTransparentOverlay ? 'vt-nav-transparent' : '',
    isNavHidden ? 'vt-nav-hidden' : '',
  ]
    .filter(Boolean)
    .join(' ');

  const applyNavOffset = useCallback((offsetPx: number, fullyHidden: boolean) => {
    const el = nav.current;
    if (el) {
      el.style.transform =
        offsetPx === 0 ? 'translate3d(0, 0, 0)' : `translate3d(0, ${offsetPx}px, 0)`;
      el.dataset.navOffset = String(offsetPx);
    }
    setNavHidden((prev) => (prev === fullyHidden ? prev : fullyHidden));
  }, []);

  const computeUnlockScrollY = useCallback(
    (scrollY: number, navHeightPx: number) => {
      if (!overlayHero) return 0;
      const heroStage = document.querySelector<HTMLElement>('[data-testid="hero-video-stage"]');
      if (!heroStage) return solidOverHero ? 0 : Number.MAX_SAFE_INTEGER;
      const rect = heroStage.getBoundingClientRect();
      return computeHeroVideoUnlockScrollY({
        scrollY,
        stageTop: rect.top,
        stageHeight: heroStage.offsetHeight,
        viewportWidth: window.innerWidth || 1440,
        viewportHeight: window.innerHeight || 900,
        navHeightPx,
        reducedMotion: prefersReducedMotion,
      });
    },
    [overlayHero, solidOverHero, prefersReducedMotion],
  );

  const cancelPendingClose = useCallback(() => {
    if (closeMenuTimerRef.current !== null) {
      window.clearTimeout(closeMenuTimerRef.current);
      closeMenuTimerRef.current = null;
    }
  }, []);

  const handleGroupMouseEnter = useCallback(
    (group: keyof typeof NAV_GROUPS) => {
      if (mobile) return;
      cancelPendingClose();
      setMenu(group);
    },
    [cancelPendingClose, mobile],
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
    navScrollRef.current = {
      offsetPx: 0,
      prevScrollY: window.scrollY,
      fullyHidden: false,
    };
    applyNavOffset(0, false);
  }, [location.key, location.hash, cancelPendingClose, applyNavOffset]);

  useEffect(() => {
    if (menuOpen) {
      navScrollRef.current = {
        offsetPx: 0,
        prevScrollY: window.scrollY,
        fullyHidden: false,
      };
      applyNavOffset(0, false);
    }
  }, [menuOpen, applyNavOffset]);

  useEffect(() => {
    const syncNavbarOffset = () => {
      const scrollY = window.scrollY;
      const navHeightPx = nav.current?.offsetHeight || 56;
      const unlockScrollY = computeUnlockScrollY(scrollY, navHeightPx);
      const nextState = stepNavbarScrollOffset({
        scrollY,
        prevScrollY: navScrollRef.current.prevScrollY,
        prevOffsetPx: navScrollRef.current.offsetPx,
        navHeightPx,
        unlockScrollY,
        menuOpen: menuOpenRef.current,
      });
      navScrollRef.current = nextState;
      applyNavOffset(nextState.offsetPx, nextState.fullyHidden);
    };

    syncNavbarOffset();
    window.addEventListener('scroll', syncNavbarOffset, { passive: true });
    window.addEventListener('resize', syncNavbarOffset, { passive: true });
    return () => {
      window.removeEventListener('scroll', syncNavbarOffset);
      window.removeEventListener('resize', syncNavbarOffset);
    };
  }, [computeUnlockScrollY, applyNavOffset]);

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

  return (
    <header
      ref={nav}
      className={headerClassName}
      data-nav-mode={isTransparentOverlay ? 'transparent' : 'solid'}
      data-nav-hidden={isNavHidden ? 'true' : 'false'}
      onFocusCapture={() => {
        if (navScrollRef.current.offsetPx < 0 || navScrollRef.current.fullyHidden) {
          navScrollRef.current = {
            offsetPx: 0,
            prevScrollY: window.scrollY,
            fullyHidden: false,
          };
          applyNavOffset(0, false);
        }
      }}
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
        {(Object.keys(NAV_GROUPS) as Array<keyof typeof NAV_GROUPS>).map((group) => {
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
                  size={13}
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
                    {NAV_GROUPS[group].map((item) => {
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
                            <Icon size={16} strokeWidth={1.8} />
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
          {isDark ? <Sun size={16} strokeWidth={1.9} aria-hidden="true" /> : <CrescentRaysIcon />}
        </button>
        <Link className="vt-demo-link" to="/demo/access">
          Try demo
        </Link>
        <Link className="vt-signin-btn" to={access}>
          <LogIn size={15} strokeWidth={2} aria-hidden="true" />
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
  );
}

export function PublicFooter({ compact = false }: { compact?: boolean }) {
  const { user } = useAuth();
  const prefersReducedMotion = Boolean(useReducedMotion());
  const panoramaRef = useRef<HTMLElement | null>(null);
  const parallaxLayerRef = useRef<HTMLDivElement | null>(null);
  const sheenRef = useRef<HTMLDivElement | null>(null);
  const access = user ? '/projects' : '/auth/sign-in';
  const developer =
    user?.app_metadata?.vonta_platform_role === 'developer' && !user.app_metadata.vonta_demo;

  useEffect(() => {
    if (compact || typeof window === 'undefined') return;
    let rafId = 0;

    const updateParallax = () => {
      rafId = 0;
      const stage = panoramaRef.current;
      const layer = parallaxLayerRef.current;
      if (!stage || !layer) return;

      const rect = stage.getBoundingClientRect();
      const state = computeFooterPanoramaParallax({
        rectTop: rect.top,
        rectHeight: rect.height,
        viewportHeight: window.innerHeight || 900,
        reducedMotion: prefersReducedMotion,
      });

      layer.style.transform = `translate3d(${state.translateXPercent}%, ${state.translateYPercent}%, 0) scale(${state.scale})`;
      stage.dataset.parallaxProgress = String(state.progress);
      stage.dataset.parallaxY = String(state.translateYPercent);

      if (sheenRef.current) {
        sheenRef.current.style.transform = `translate3d(${state.sheenXPercent}%, 0, 0)`;
      }
    };

    const scheduleUpdate = () => {
      if (rafId !== 0) return;
      rafId = window.requestAnimationFrame(updateParallax);
    };

    updateParallax();
    window.addEventListener('scroll', scheduleUpdate, { passive: true });
    window.addEventListener('resize', scheduleUpdate, { passive: true });

    return () => {
      window.removeEventListener('scroll', scheduleUpdate);
      window.removeEventListener('resize', scheduleUpdate);
      if (rafId !== 0) {
        window.cancelAnimationFrame(rafId);
      }
    };
  }, [compact, prefersReducedMotion]);

  return (
    <footer className={`vt-footer${compact ? ' vt-footer-compact' : ''}`}>
      {!compact && (
        <div className="vt-footer-canopy" data-testid="footer-architecture-canopy">
          <figure ref={panoramaRef} className="vt-footer-panorama">
            <div ref={parallaxLayerRef} className="vt-footer-panorama-parallax">
              <img
                src={FOOTER_PANORAMA_SRC}
                alt="Architectural illustration transitioning from a concrete pavilion site to structural blueprint wireframe"
                className="vt-footer-panorama-img"
                decoding="async"
                referrerPolicy="no-referrer"
              />
            </div>
            <div ref={sheenRef} className="vt-footer-panorama-sheen" aria-hidden="true" />
            <div className="vt-footer-panorama-scrim" aria-hidden="true" />
          </figure>
          <div className="vt-footer-canopy-seam" aria-hidden="true" />
        </div>
      )}

      <div className="vt-inner vt-footer-main">
        {!compact && (
          <div className="vt-footgrid">
            <div className="vt-foot-identity">
              <Link to="/" className="vt-brand vt-foot-brandmark" aria-label="VONTA home">
                <VontaWordmark className="vt-foot-brand-img" alt="" />
              </Link>
              <p className="vt-foot-tagline">
                From drawing set to job site. Calibrated 3D rooms, Field Pins, materials, and live
                cost control in one workspace.
              </p>
              <button
                type="button"
                className="vt-backtop-btn"
                onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
              >
                <ChevronUp size={15} strokeWidth={2.2} aria-hidden="true" />
                <span>Back to top</span>
              </button>
            </div>

            <div className="vt-footcol">
              <strong>Site &amp; field workspace</strong>
              <Link to={PUBLIC_SAMPLE_PROJECT}>Project overview</Link>
              <Link to="/features/3d-workspace">3D spatial workspace</Link>
              <Link to={`${PUBLIC_SAMPLE_PROJECT}/blueprints`}>Blueprint register</Link>
              <Link to={`${PUBLIC_SAMPLE_PROJECT}/pin`}>Field Pin board</Link>
              <Link to={`${PUBLIC_SAMPLE_PROJECT}/pin/wall-surface-preparation`}>Wall prep QC Pin</Link>
              <Link to={`${PUBLIC_SAMPLE_PROJECT}/attendance`}>Daily attendance</Link>
              <Link to={`${PUBLIC_SAMPLE_PROJECT}/team`}>Team &amp; role access</Link>
            </div>

            <div className="vt-footcol">
              <strong>Project controls</strong>
              <Link to="/features/accounting">Materials &amp; budgets</Link>
              <Link to={`${PUBLIC_SAMPLE_PROJECT}/accounting`}>Accounting ledger</Link>
              <Link to={`${PUBLIC_SAMPLE_PROJECT}/inventory`}>Inventory &amp; stock</Link>
              <Link to={`${PUBLIC_SAMPLE_PROJECT}/store-requests`}>Store requests</Link>
              <Link to={`${PUBLIC_SAMPLE_PROJECT}/purchase-requests`}>Purchase requests</Link>
              <Link to={`${PUBLIC_SAMPLE_PROJECT}/market-list`}>Market list</Link>
              <Link to={`${PUBLIC_SAMPLE_PROJECT}/goods-receipts`}>Goods receipts</Link>
            </div>

            <div className="vt-footcol">
              <strong>Roles &amp; contact</strong>
              <Link to="/demo/access">Worker workspace</Link>
              <Link to="/demo/access">Accounting control</Link>
              <Link to="/demo/access">Architect workspace</Link>
              <Link to="/demo/access">Owner view</Link>
              <Link to="/integrations">CAD &amp; Google tools</Link>
              <div className="vt-foot-contact-links">
                {VONTA_CONTACT_CHANNELS.map((channel) => (
                  <a
                    key={channel.id}
                    href={channel.href}
                    target={channel.external ? '_blank' : undefined}
                    rel={channel.external ? 'noopener noreferrer' : undefined}
                    className="vt-foot-direct-link"
                  >
                    {channel.displayValue}
                  </a>
                ))}
              </div>
            </div>
          </div>
        )}

        <div
          className="vt-footbase"
          style={compact ? { marginTop: 0, paddingTop: 0, borderTop: 'none' } : undefined}
        >
          <div className="vt-footbrand">
            {compact ? (
              <>
                <Link to="/" className="vt-brand vt-brand-mini" aria-label="VONTA home">
                  <VontaWordmark className="vt-brand-mini-img" alt="" />
                </Link>
                <span>From drawing set to job site.</span>
              </>
            ) : (
              <span>&copy; 2026 VONTA Management &middot; Precision at every Pin.</span>
            )}
          </div>
          <div className="vt-footbase-links">
            <Link to={PUBLIC_SAMPLE_PROJECT}>Paviliun Kerja</Link>
            <Link to="/integrations">Integrations</Link>
            <Link to="/demo/access">Try demo</Link>
            <Link to={access}>{user ? 'My projects' : 'Sign in'}</Link>
            {developer && <Link to="/admin">Administration</Link>}
          </div>
        </div>
      </div>
    </footer>
  );
}
