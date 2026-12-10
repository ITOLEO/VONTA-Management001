import { useDemoAddendum } from '../context/DemoAddendumContext';
import { endSampleSession } from '../pages/AccountDashboards';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  ChevronDown,
  FolderKanban,
  Menu,
  PanelLeft,
  X,
} from 'lucide-react';
import { useDemo } from '../context/DemoContext';
import { useLayoutShell } from '../context/LayoutShellContext';
import { ResetDemoModal } from './ResetDemoModal';
import { ProfileMenu } from './ProfileMenu';
import { ProjectClock } from './ProjectClock';
import { ProjectHeaderActions } from './ProjectHeaderActions';
import { VontaEmblemMark } from './VontaWordmark';
import { getProjectRoutes } from '../utils/projectRoutes';
import {
  buildProjectSearchDestinations,
  type ProjectSearchSources,
} from '../utils/projectSearch';

type OpenMenuKey = 'project' | 'warehouse' | 'overflow' | 'profile' | null;

/** Consistent synthetic demo account identity (never uses "Contractor Demo" as a person's name) */
export const DEMO_ACCOUNT_DISPLAY_NAME = 'Budi Santoso';
export const DEMO_ACCOUNT_EMAIL = 'budi.santoso@demo.vonta.local';
export const DEMO_ACCOUNT_AVATAR_SVG =
  'data:image/svg+xml;utf8,' +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
      <defs>
        <linearGradient id="g0" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#6366F1"/>
          <stop offset="50%" stop-color="#818CF8"/>
          <stop offset="100%" stop-color="#F97316"/>
        </linearGradient>
        <radialGradient id="g1" cx="26%" cy="24%" r="55%">
          <stop offset="0%" stop-color="#8B5CF6"/>
          <stop offset="100%" stop-color="#8B5CF6" stop-opacity="0"/>
        </radialGradient>
        <radialGradient id="g2" cx="82%" cy="48%" r="58%">
          <stop offset="0%" stop-color="#5EEAD4"/>
          <stop offset="55%" stop-color="#6EE7B7" stop-opacity="0.7"/>
          <stop offset="100%" stop-color="#6EE7B7" stop-opacity="0"/>
        </radialGradient>
        <radialGradient id="g3" cx="30%" cy="84%" r="62%">
          <stop offset="0%" stop-color="#F97316"/>
          <stop offset="55%" stop-color="#FB923C" stop-opacity="0.8"/>
          <stop offset="100%" stop-color="#FB7185" stop-opacity="0"/>
        </radialGradient>
      </defs>
      <circle cx="32" cy="32" r="32" fill="url(#g0)"/>
      <circle cx="32" cy="32" r="32" fill="url(#g1)"/>
      <circle cx="32" cy="32" r="32" fill="url(#g2)"/>
      <circle cx="32" cy="32" r="32" fill="url(#g3)"/>
    </svg>`
  );

interface ProjectNavbarProps {
  /** When inside a project, show project switcher and module navigation */
  inProjectContext?: boolean;
  /** Optional context label when not inside a project (e.g. "Projects" or "Account") */
  sectionLabel?: string;
  /** Whether the current page renders a left contextual rail (shows mobile drawer trigger) */
  hasContextualRail?: boolean;
}

/**
 * Shared top navigation bar for demo routes (Field Operations Revision):
 * - Top modules: Overview, Workspace, PIN, Warehouse, Accounting, Team, Attendance.
 * - Responsive labeled "More" overflow menu for narrow laptop widths, plus mobile drawer < lg.
 * - Far right: local project clock with seconds before profile block, then portrait + name + email ProfileMenu.
 */
export function ProjectNavbar({
  inProjectContext = true,
  sectionLabel,
  hasContextualRail = true,
}: ProjectNavbarProps) {
  const { activePersona } = useDemoAddendum();
  const { state, blueprintSheets, resetDemo } = useDemo();
  const { toggleMobileRail } = useLayoutShell();
  const location = useLocation();
  const navContainerRef = useRef<HTMLDivElement | null>(null);

  const [openMenu, setOpenMenu] = useState<OpenMenuKey>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [resetModalOpen, setResetModalOpen] = useState(false);
  const [actionsCloseSignal, setActionsCloseSignal] = useState(0);

  const routes = getProjectRoutes(location.pathname, state.project.slug);

  const searchSources = useMemo<ProjectSearchSources>(
    () => ({
      projectScopeKey: `demo:${state.project.id}:${routes.projectBase}`,
      destinations: buildProjectSearchDestinations(routes),
      blueprints: blueprintSheets.map((sheet) => ({
        id: sheet.id,
        sheetCode: sheet.sheetCode,
        title: sheet.title,
        revision: sheet.revision,
        areaName: sheet.areaName,
        departmentLabel: sheet.isCombinedElectricalPlumbing
          ? 'Electrical + Plumbing'
          : sheet.departmentNames.join(', '),
        to: routes.blueprintDetailPath(sheet.id),
      })),
      pins: state.pins.map((pin) => ({
        id: pin.id,
        title: pin.title,
        roomName: pin.roomName,
        department: pin.department,
        status: pin.status,
        to: routes.pinDetailPath(pin.slug),
      })),
    }),
    [state.project.id, routes, blueprintSheets, state.pins]
  );

  useEffect(() => {
    if (!openMenu && !mobileMenuOpen) return;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpenMenu(null);
        setMobileMenuOpen(false);
      }
    };

    const onPointerDown = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest?.('[data-testid="profile-menu-popover"]')) {
        return;
      }
      if (navContainerRef.current && !navContainerRef.current.contains(target)) {
        setOpenMenu(null);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('mousedown', onPointerDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('mousedown', onPointerDown);
    };
  }, [openMenu, mobileMenuOpen]);

  useEffect(() => {
    setOpenMenu(null);
    setMobileMenuOpen(false);
  }, [location.pathname, location.search]);

  const isOverviewActive =
    location.pathname === routes.overviewPath ||
    location.pathname === `${routes.overviewPath}/` ||
    location.pathname.includes('/blueprints');
  const isWorkspaceActive = location.pathname.endsWith('/spatial');
  const isPinActive =
    location.pathname.includes('/pin') || location.pathname.includes('/work');
  const isWarehouseActive =
    location.pathname.endsWith('/inventory') ||
    location.pathname.endsWith('/store-requests') ||
    location.pathname.endsWith('/purchase-requests') ||
    location.pathname.endsWith('/market-list') ||
    location.pathname.endsWith('/goods-receipts');
  const isAccountingActive = location.pathname.endsWith('/accounting');
  const isTeamActive =
    location.pathname.endsWith('/team') || location.pathname.endsWith('/users');
  const isAttendanceActive = location.pathname.endsWith('/attendance');

  const warehouseItems = [
    { label: 'Inventory', to: routes.modulePath('inventory') },
    { label: 'Store Requests', to: routes.modulePath('store-requests') },
    { label: 'Purchase Requests', to: routes.modulePath('purchase-requests') },
    { label: 'Market List', to: routes.modulePath('market-list') },
    { label: 'Goods Receipts', to: routes.modulePath('goods-receipts') },
  ];

  const toggleMenu = (key: OpenMenuKey) => {
    setActionsCloseSignal((c) => c + 1);
    setOpenMenu((prev) => (prev === key ? null : key));
  };

  const navLinkClass = (active: boolean) =>
    `inline-flex h-[60px] items-center whitespace-nowrap border-b-2 px-1.5 text-[13.5px] leading-[20px] font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#0B63CE] xl:px-2 xl:text-[14px] ${
      active
        ? 'border-[#D4652F] font-semibold text-[#1B2A4A]'
        : 'border-transparent text-[#4F5C67] hover:text-[#1B2A4A]'
    }`;

  return (
    <>
      <header
        ref={navContainerRef}
        data-testid="vonta-top-bar"
        className="sticky top-0 z-40 shrink-0 border-b border-[#D9DEE2] bg-white"
      >
        <div className="flex h-[60px] w-full items-center justify-between gap-1.5 px-2.5 sm:gap-2 sm:px-4 lg:px-4">
          {/* Left: Mobile Rail Trigger + VONTA + Project Switcher */}
          <div className="flex min-w-0 flex-1 items-center gap-1 sm:flex-initial sm:gap-2">
            {hasContextualRail && (
              <button
                type="button"
                onClick={() => {
                  setOpenMenu(null);
                  setMobileMenuOpen(false);
                  toggleMobileRail();
                }}
                aria-label="Open section navigation"
                data-testid="mobile-rail-trigger"
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#D9DEE2] bg-white text-[#1B2A4A] transition-colors hover:bg-[#F4F3EF] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B63CE] md:hidden"
              >
                <PanelLeft className="h-4 w-4" aria-hidden="true" />
              </button>
            )}

            <Link
              to={routes.directoryPath}
              data-testid="vonta-navbar-logo"
              className="inline-flex shrink-0 items-center rounded py-1 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B63CE]"
            >
              <VontaEmblemMark className="h-[26px] w-auto sm:h-[30px]" alt="VONTA" />
            </Link>

            {inProjectContext ? (
              <>
                <span aria-hidden="true" className="shrink-0 text-[#D9DEE2]">
                  /
                </span>
                <div className="relative min-w-0 flex-1 sm:flex-initial">
                  <button
                    type="button"
                    onClick={() => toggleMenu('project')}
                    aria-expanded={openMenu === 'project'}
                    aria-haspopup="menu"
                    data-testid="project-switcher-trigger"
                    className="inline-flex min-h-[36px] max-w-full items-center gap-1 overflow-hidden rounded-lg border border-[#D9DEE2] bg-[#F4F3EF]/60 px-2 py-1 text-[13px] leading-[18px] font-medium text-[#1B2A4A] transition-colors hover:bg-[#F4F3EF] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B63CE] sm:max-w-[120px] sm:gap-1.5 sm:text-[13.5px] md:min-h-[36px] md:px-2.5 xl:max-w-[144px] 2xl:max-w-[185px]"
                  >
                    <span className="min-w-0 truncate">{state.project.name}</span>
                    <ChevronDown className="h-3.5 w-3.5 shrink-0 text-[#4F5C67]" aria-hidden="true" />
                  </button>

                  {openMenu === 'project' && (
                    <div
                      role="menu"
                      aria-label="Project switcher"
                      className="absolute left-0 top-full z-40 mt-1.5 w-64 rounded-2xl border border-[#D9DEE2] bg-white p-2 shadow-lg"
                    >
                      <div className="px-2.5 py-1.5 text-[13px] leading-[18px] text-[#4F5C67]">
                        Active project
                      </div>
                      <Link
                        to={routes.overviewPath}
                        role="menuitem"
                        className="block rounded-xl bg-[#F4F3EF]/80 px-2.5 py-2 text-left transition-colors hover:bg-[#F4F3EF]"
                      >
                        <div className="text-[14px] leading-[20px] font-semibold text-[#1B2A4A]">
                          {state.project.name}
                        </div>
                        <div className="text-[13px] leading-[18px] text-[#4F5C67]">
                          {state.project.roleLabel} · {state.project.sheetCode}{' '}
                          {state.project.sheetRevision}
                        </div>
                      </Link>

                      <div className="my-2 border-t border-[#D9DEE2]" />

                      <Link
                        to={routes.directoryPath}
                        role="menuitem"
                        className="flex min-h-[42px] items-center gap-2 rounded-xl px-2.5 py-1.5 text-[14px] leading-[20px] font-medium text-[#1B2A4A] transition-colors hover:bg-[#F4F3EF] md:min-h-[38px]"
                      >
                        <FolderKanban className="h-4 w-4 text-[#4F5C67]" aria-hidden="true" />
                        All projects
                      </Link>
                    </div>
                  )}
                </div>
              </>
            ) : sectionLabel ? (
              <>
                <span aria-hidden="true" className="text-[#D9DEE2]">
                  /
                </span>
                <span className="truncate text-[14px] leading-[20px] font-medium text-[#4F5C67]">
                  {sectionLabel}
                </span>
              </>
            ) : null}
          </div>

          {/* Center: Top-Bar Module Switcher (Desktop >= lg / 1024px) */}
          {inProjectContext && (
            <nav
              aria-label="Project modules"
              className="hidden items-center gap-0.5 lg:flex xl:gap-1"
            >
              <Link
                to={routes.overviewPath}
                aria-current={isOverviewActive ? 'page' : undefined}
                data-testid="nav-overview-link"
                className={navLinkClass(isOverviewActive)}
              >
                Overview
              </Link>

              <Link
                to={routes.workspacePath}
                aria-current={isWorkspaceActive ? 'page' : undefined}
                data-testid="nav-workspace-link"
                className={navLinkClass(isWorkspaceActive)}
              >
                Workspace
              </Link>

              <Link
                to={routes.pinListPath}
                aria-current={isPinActive ? 'page' : undefined}
                data-testid="nav-pin-link"
                className={navLinkClass(isPinActive)}
              >
                PIN
              </Link>

              {/* Warehouse: direct link + quick-jump caret */}
              <div className="relative flex h-[60px] items-center">
                <Link
                  to={routes.modulePath('inventory')}
                  aria-current={isWarehouseActive ? 'page' : undefined}
                  data-testid="nav-warehouse-link"
                  className={`inline-flex h-[60px] items-center whitespace-nowrap border-b-2 pl-1.5 pr-0.5 text-[13.5px] leading-[20px] font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#0B63CE] xl:pl-2 xl:text-[14px] ${
                    isWarehouseActive
                      ? 'border-[#D4652F] font-semibold text-[#1B2A4A]'
                      : 'border-transparent text-[#4F5C67] hover:text-[#1B2A4A]'
                  }`}
                >
                  Warehouse
                </Link>
                <button
                  type="button"
                  onClick={() => toggleMenu('warehouse')}
                  aria-expanded={openMenu === 'warehouse'}
                  aria-haspopup="menu"
                  aria-label="Warehouse destinations"
                  className={`inline-flex h-[60px] items-center border-b-2 px-1 text-[#4F5C67] transition-colors hover:text-[#1B2A4A] focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#0B63CE] ${
                    isWarehouseActive || openMenu === 'warehouse'
                      ? 'border-[#D4652F] text-[#1B2A4A]'
                      : 'border-transparent'
                  }`}
                >
                  <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                </button>

                {openMenu === 'warehouse' && (
                  <div
                    role="menu"
                    aria-label="Warehouse"
                    className="absolute left-0 top-full z-40 mt-0.5 w-52 rounded-2xl border border-[#D9DEE2] bg-white p-1.5 shadow-lg"
                  >
                    {warehouseItems.map((item) => (
                      <Link
                        key={item.to}
                        to={item.to}
                        role="menuitem"
                        className="flex min-h-[38px] items-center rounded-xl px-3 py-1.5 text-[14px] leading-[20px] font-medium text-[#1B2A4A] transition-colors hover:bg-[#F4F3EF]"
                      >
                        {item.label}
                      </Link>
                    ))}
                  </div>
                )}
              </div>

              <Link
                to={routes.modulePath('accounting')}
                aria-current={isAccountingActive ? 'page' : undefined}
                data-testid="nav-accounting-link"
                className={navLinkClass(isAccountingActive)}
              >
                Accounting
              </Link>

              {/* Team & Attendance visible inline on >= 1360px; available via labeled More menu on lg..1359px */}
              <Link
                to={routes.teamPath}
                aria-current={isTeamActive ? 'page' : undefined}
                data-testid="nav-team-link"
                className={`${navLinkClass(isTeamActive)} ${isTeamActive ? 'inline-flex' : 'hidden min-[1360px]:inline-flex'}`}
              >
                Team
              </Link>

              <Link
                to={routes.attendancePath}
                aria-current={isAttendanceActive ? 'page' : undefined}
                data-testid="nav-attendance-link"
                className={`${navLinkClass(isAttendanceActive)} ${isAttendanceActive ? 'inline-flex' : 'hidden min-[1360px]:inline-flex'}`}
              >
                Attendance
              </Link>

              {/* Responsive labeled overflow menu for narrow laptop widths (lg..1359px) */}
              <div className="relative flex h-[60px] items-center min-[1360px]:hidden">
                <button
                  type="button"
                  onClick={() => toggleMenu('overflow')}
                  aria-expanded={openMenu === 'overflow'}
                  aria-haspopup="menu"
                  data-testid="nav-more-modules-trigger"
                  className={`inline-flex h-[60px] items-center gap-1 whitespace-nowrap border-b-2 px-2 text-[13.5px] leading-[20px] font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#0B63CE] ${
                    openMenu === 'overflow'
                      ? 'border-[#D4652F] text-[#1B2A4A]'
                      : 'border-transparent text-[#4F5C67] hover:text-[#1B2A4A]'
                  }`}
                >
                  <span>More</span>
                  <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
                {openMenu === 'overflow' && (
                  <div
                    role="menu"
                    aria-label="More project modules"
                    className="absolute right-0 top-full z-40 mt-0.5 w-48 rounded-2xl border border-[#D9DEE2] bg-white p-1.5 shadow-lg"
                  >
                    <Link
                      to={routes.teamPath}
                      role="menuitem"
                      className={`flex min-h-[38px] items-center rounded-xl px-3 py-1.5 text-[14px] font-medium ${
                        isTeamActive
                          ? 'bg-[#FFF3EB] text-[#A64011]'
                          : 'text-[#1B2A4A] hover:bg-[#F4F3EF]'
                      }`}
                    >
                      Team
                    </Link>
                    <Link
                      to={routes.attendancePath}
                      role="menuitem"
                      className={`flex min-h-[38px] items-center rounded-xl px-3 py-1.5 text-[14px] font-medium ${
                        isAttendanceActive
                          ? 'bg-[#FFF3EB] text-[#A64011]'
                          : 'text-[#1B2A4A] hover:bg-[#F4F3EF]'
                      }`}
                    >
                      Attendance
                    </Link>
                  </div>
                )}
              </div>
            </nav>
          )}

          {/* Far Right: Header Actions + Live Project Clock + Unboxed Profile Block + Mobile Module Switcher */}
          <div className="flex shrink-0 items-center gap-1 sm:gap-1.5 xl:gap-2">
            {inProjectContext && (
              <>
                <ProjectHeaderActions
                  projectName={state.project.name}
                  routes={routes}
                  searchSources={searchSources}
                  externalCloseSignal={actionsCloseSignal}
                  onAnyActionOpen={() => {
                    setOpenMenu(null);
                    setMobileMenuOpen(false);
                  }}
                />
                <span
                  aria-hidden="true"
                  className="hidden h-5 w-px bg-[#D9DEE2] md:inline-block"
                />
              </>
            )}

            <ProjectClock timezone={state.project.timezone} />

            <span
              aria-hidden="true"
              className="hidden h-5 w-px bg-[#D9DEE2] md:inline-block"
            />

            <ProfileMenu
              mode="demo"
              displayName={activePersona.displayName}
              emailOrSubtitle={activePersona.email}
              avatarUrl={null}
              badgeText={activePersona.profession || 'Demo'}
              timezoneLabel={state.project.timezone}
              accountPath="/demo/profile"
              open={openMenu === 'profile'}
              onOpenChange={(next) => {
                if (next) setActionsCloseSignal((c) => c + 1);
                setOpenMenu(next ? 'profile' : null);
              }}
              onSignOut={() => endSampleSession()}
              onResetDemo={() => setResetModalOpen(true)}
              triggerTestId="profile-menu-trigger"
            />

            {inProjectContext && (
              <button
                type="button"
                onClick={() => {
                  setOpenMenu(null);
                  setActionsCloseSignal((c) => c + 1);
                  setMobileMenuOpen((v) => !v);
                }}
                aria-expanded={mobileMenuOpen}
                aria-label={mobileMenuOpen ? 'Close module menu' : 'Open module menu'}
                data-testid="mobile-module-menu-trigger"
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#D9DEE2] bg-white text-[#1B2A4A] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B63CE] lg:hidden"
              >
                {mobileMenuOpen ? (
                  <X className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Menu className="h-4 w-4" aria-hidden="true" />
                )}
              </button>
            )}
          </div>
        </div>

        {/* Mobile / Tablet Scrollable Module Switcher */}
        {inProjectContext && mobileMenuOpen && (
          <div className="max-h-[calc(100dvh-60px)] overflow-y-auto border-t border-[#D9DEE2] bg-white px-4 py-3 shadow-lg lg:hidden">
            <nav aria-label="Mobile project modules" className="space-y-1">
              {[
                { label: 'Overview', to: routes.overviewPath, active: isOverviewActive },
                { label: 'Workspace', to: routes.workspacePath, active: isWorkspaceActive },
                { label: 'PIN', to: routes.pinListPath, active: isPinActive },
                { label: 'Warehouse', to: routes.modulePath('inventory'), active: isWarehouseActive },
                { label: 'Accounting', to: routes.modulePath('accounting'), active: isAccountingActive },
                { label: 'Team', to: routes.teamPath, active: isTeamActive },
                { label: 'Attendance', to: routes.attendancePath, active: isAttendanceActive },
              ].map((item) => (
                <Link
                  key={item.label}
                  to={item.to}
                  onClick={() => setMobileMenuOpen(false)}
                  className={`flex min-h-[44px] items-center rounded-lg px-3 text-[15px] leading-[22px] font-medium ${
                    item.active
                      ? 'bg-[#FFF3EB] text-[#A64011]'
                      : 'text-[#1B2A4A] hover:bg-[#F4F3EF]'
                  }`}
                >
                  {item.label}
                </Link>
              ))}
              <div className="border-t border-[#D9DEE2] pt-2">
                <Link
                  to={routes.directoryPath}
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex min-h-[44px] items-center gap-2 rounded-lg px-3 text-[15px] leading-[22px] text-[#4F5C67] hover:bg-[#F4F3EF] hover:text-[#1B2A4A]"
                >
                  <FolderKanban className="h-4 w-4" aria-hidden="true" />
                  All projects
                </Link>
              </div>
            </nav>
          </div>
        )}
      </header>

      <ResetDemoModal
        open={resetModalOpen}
        onCancel={() => setResetModalOpen(false)}
        onConfirm={async () => {
          await resetDemo();
          setResetModalOpen(false);
        }}
      />
    </>
  );
}
