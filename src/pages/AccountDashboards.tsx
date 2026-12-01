import { createContext, useContext, useEffect, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { motion, useReducedMotion } from 'motion/react';
import {
  AlertCircle,
  ArrowRight,
  Briefcase,
  ChevronRight,
  Compass,
  HardHat,
  Lock,
  LogOut,
  Wallet,
  type LucideIcon,
} from 'lucide-react';
import {
  demoAccounts,
  demoProject,
  isActivatedDemoRole,
  isDeveloper,
  type DemoRole,
} from '../domain/demoAccounts';
import { useAuth } from '../context/AuthContext';
import FeaturePanoramaBanner from '../components/FeaturePanoramaBanner';
import { Brand, PublicFooter, PublicHeader } from '../components/PublicSiteChrome';

export const SampleRole = createContext<DemoRole | null>(null);

const ROLE_ICON: Record<DemoRole, LucideIcon> = {
  worker: HardHat,
  accounting: Wallet,
  architect: Compass,
  owner: Briefcase,
};

export async function endSampleSession(redirectTo: '/' | '/demo/access' = '/demo/access') {
  const response = await fetch('/api/demo/logout', { method: 'POST' });
  if (!response.ok) throw new Error('Could not close the demo session.');
  if (typeof window !== 'undefined') {
    window.sessionStorage.removeItem('vonta.demo.active_account.v2');
  }
  if (redirectTo === '/demo/access') {
    window.location.assign('/demo/access');
  }
}

export function SampleSession({
  children,
}: {
  children: (role: DemoRole | null) => React.ReactNode;
}) {
  const [role, setRole] = useState<DemoRole | null | undefined>();
  const location = useLocation();
  useEffect(() => {
    const controller = new AbortController();
    fetch('/api/demo/session', { signal: controller.signal, cache: 'no-store' })
      .then((r) => r.json())
      .then((data) =>
        setRole(
          data?.migrationReady && isActivatedDemoRole(data?.role) ? data.role : null,
        ),
      )
      .catch(() => {
        if (!controller.signal.aborted) setRole(null);
      });
    return () => controller.abort();
  }, []);
  if (role === undefined) {
    return (
      <div role="status" className="vt-screen">
        Opening sample workspace…
      </div>
    );
  }
  const module = location.pathname.match(/^\/demo\/projects\/[^/]+(?:\/([^/]+))?/)?.[1];
  if (role && role !== 'architect' && module) {
    const permitted = demoAccounts
      .find((a) => a.role === role)
      ?.tasks.some(([, slug]) => slug === module || (module === 'work' && slug === 'pin'));
    if (!permitted && module !== 'integrations') return <Navigate to="/demo/dashboard" replace />;
  }
  return <SampleRole.Provider value={role}>{children(role)}</SampleRole.Provider>;
}

export function ConsoleShell({
  title,
  subtitle,
  children,
  action,
  showPanorama = false,
}: {
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  action?: React.ReactNode;
  showPanorama?: boolean;
}) {
  return (
    <div className="vt-console">
      <header>
        <Brand />
        {action || <Link to="/">Home</Link>}
      </header>
      {showPanorama && <FeaturePanoramaBanner />}
      <main>
        <h1>{title}</h1>
        {subtitle && <p className="vt-lead">{subtitle}</p>}
        {children}
      </main>
    </div>
  );
}

export function DemoAccessPage() {
  const navigate = useNavigate();
  const prefersReducedMotion = useReducedMotion();
  const [enteringRole, setEnteringRole] = useState<DemoRole | null>(null);
  const [exiting, setExiting] = useState(false);
  const [enterError, setEnterError] = useState<string | null>(null);
  const [dbReady, setDbReady] = useState<boolean | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    fetch('/api/demo/status', { signal: controller.signal, cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!controller.signal.aborted && data) {
          setDbReady(Boolean(data.migrationReady && data.architectActive));
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) setDbReady(false);
      });
    return () => controller.abort();
  }, []);

  async function handleEnterWorkspace(role: DemoRole, activated: boolean) {
    if (!activated || enteringRole) return;
    setEnterError(null);
    setEnteringRole(role);
    try {
      const response = await fetch('/api/demo/enter', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ role }),
      });
      const body = (await response.json().catch(() => ({}))) as {
        message?: string;
        code?: string;
      };
      if (!response.ok) {
        setDbReady(false);
        setEnterError(
          body.message ||
            'Architect demo could not be opened. Run the Supabase SQL migration first.',
        );
        return;
      }
      navigate('/demo/dashboard', { replace: true });
    } catch {
      setEnterError('Could not reach the demo workspace service. Try again.');
    } finally {
      setEnteringRole(null);
    }
  }

  async function handleExitDemo() {
    if (exiting) return;
    setExiting(true);
    try {
      await fetch('/api/demo/logout', { method: 'POST' }).catch(() => undefined);
      if (typeof window !== 'undefined') {
        window.sessionStorage.removeItem('vonta.demo.active_account.v2');
      }
    } finally {
      setExiting(false);
      navigate('/', { replace: true });
    }
  }

  return (
    <div className="vt-site flex min-h-dvh flex-col">
      <PublicHeader />
      <FeaturePanoramaBanner />
      <main className="flex-1">
        <section className="mx-auto w-full max-w-[1180px] px-6 py-12 sm:px-8 sm:py-16">
          <motion.div
            initial={prefersReducedMotion ? false : { opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.42, ease: [0.22, 1, 0.36, 1] }}
          >
            <h1 className="!text-[clamp(2rem,3.4vw,44px)] !font-bold !leading-[1.08] !tracking-[-0.035em]">
              Try a workspace
            </h1>
            <p className="mt-3 max-w-[580px] text-[16px] leading-[1.6] text-[#52606B] dark:text-slate-400">
              Open Paviliun Kerja from a project role workspace. Only the{' '}
              <strong className="font-semibold text-[#1B2A4A] dark:text-slate-200">Architect</strong>{' '}
              workspace is connected to the database right now.
            </p>
          </motion.div>

          <div
            className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4"
            role="list"
            aria-label="Demo role workspaces"
          >
            {demoAccounts.map((account, index) => {
              const Icon = ROLE_ICON[account.role];
              const isEntering = enteringRole === account.role;
              const isActivated = account.activated;

              return (
                <motion.div
                  key={account.role}
                  role="listitem"
                  initial={prefersReducedMotion ? false : { opacity: 0, y: 16 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{
                    duration: 0.4,
                    delay: prefersReducedMotion ? 0 : 0.05 * index,
                    ease: [0.22, 1, 0.36, 1],
                  }}
                >
                  <button
                    type="button"
                    data-testid={`demo-card-${account.role}`}
                    disabled={!isActivated || Boolean(enteringRole)}
                    aria-disabled={!isActivated}
                    onClick={() => void handleEnterWorkspace(account.role, isActivated)}
                    className={
                      isActivated
                        ? 'group flex h-full w-full cursor-pointer flex-col justify-between rounded-2xl border border-[#D9DEE2] bg-white p-6 text-left transition-all duration-150 hover:-translate-y-0.5 hover:border-[#1B2A4A] hover:shadow-[0_14px_32px_rgba(27,42,74,0.08)] focus-visible:outline-2 focus-visible:outline-[#0B63CE] dark:border-[#283548] dark:bg-[#151C26] dark:hover:border-[#F0824B]'
                        : 'flex h-full w-full cursor-not-allowed flex-col justify-between rounded-2xl border border-[#E6E8EB] bg-[#F8F9FA] p-6 text-left opacity-75 dark:border-[#222D3D] dark:bg-[#111722]'
                    }
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={
                            isActivated
                              ? 'inline-flex h-9 w-9 items-center justify-center rounded-lg bg-[#F3F5F8] text-[#1B2A4A] transition-colors group-hover:bg-[#FFF2EA] group-hover:text-[#A64011] dark:bg-white/10 dark:text-[#F0824B]'
                              : 'inline-flex h-9 w-9 items-center justify-center rounded-lg bg-[#EEF1F4] text-[#64748B] dark:bg-white/5 dark:text-slate-500'
                          }
                        >
                          <Icon size={19} strokeWidth={1.85} aria-hidden="true" />
                        </span>
                        {!isActivated && (
                          <Lock
                            size={15}
                            strokeWidth={1.9}
                            className="text-[#8B95A1] dark:text-slate-500"
                            aria-hidden="true"
                          />
                        )}
                      </div>

                      <h2 className="mt-4 !text-[18px] !font-semibold !leading-[1.3] !tracking-[-0.015em] text-[#1B2A4A] dark:text-slate-100">
                        {account.title}
                      </h2>
                      <p className="mt-2 text-[14px] leading-[1.55] text-[#52606B] dark:text-slate-400">
                        {account.description}
                      </p>
                    </div>

                    <div className="mt-5 flex items-center justify-between gap-2 border-t border-[#ECEFF2] pt-3.5 text-[12.5px] dark:border-[#232F40]">
                      <span className="truncate font-mono text-[#64748B] dark:text-slate-400">
                        {account.slug}
                      </span>
                      {isActivated ? (
                        <span className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap font-semibold text-[#A64011] dark:text-[#F0824B]">
                          <span>
                            {isEntering
                              ? 'Opening…'
                              : dbReady === false
                                ? 'SQL pending'
                                : 'Open'}
                          </span>
                          <ArrowRight
                            size={14}
                            className="transition-transform duration-150 group-hover:translate-x-0.5"
                            aria-hidden="true"
                          />
                        </span>
                      ) : (
                        <span className="shrink-0 whitespace-nowrap font-medium text-[#7B8794] dark:text-slate-500">
                          Locked
                        </span>
                      )}
                    </div>
                  </button>
                </motion.div>
              );
            })}
          </div>

          {enterError && (
            <div
              role="alert"
              data-testid="demo-migration-alert"
              className="mt-6 flex items-start gap-3 rounded-xl border border-[#B42318]/30 bg-[#FEF3F2] px-4 py-3.5 text-[14px] leading-[1.55] text-[#912018] dark:border-[#F87171]/30 dark:bg-[#35181B] dark:text-[#FECACA]"
            >
              <AlertCircle size={18} className="mt-0.5 shrink-0" aria-hidden="true" />
              <div>
                <strong className="font-semibold">Database activation required:</strong>{' '}
                <span>{enterError}</span>
              </div>
            </div>
          )}

          <div className="mt-7 flex flex-wrap items-center gap-4">
            <button
              type="button"
              data-testid="exit-demo-button"
              onClick={() => void handleExitDemo()}
              disabled={exiting}
              className="inline-flex min-h-[42px] cursor-pointer items-center gap-2 rounded-xl bg-[#FEECEC] px-4 py-2 text-[14px] font-semibold text-[#B42318] transition-colors hover:bg-[#FAD7D7] disabled:opacity-60 dark:bg-[#3A1B1E] dark:text-[#FCA5A5] dark:hover:bg-[#4B2327]"
            >
              <LogOut size={16} strokeWidth={2} aria-hidden="true" />
              <span>{exiting ? 'Exiting…' : 'Exit demo'}</span>
            </button>
          </div>
        </section>
      </main>
      <PublicFooter compact />
    </div>
  );
}

interface Directory {
  demos: Array<{ name: string; email: string; title: string; lastSignIn?: string | null }>;
  accounts: Array<{ id: string; email: string; createdAt: string; lastSignIn?: string | null }>;
  nextPage: number | null;
}
function DateCell({ value }: { value?: string | null }) {
  return <>{value ? new Date(value).toLocaleString() : 'No sign-in recorded'}</>;
}
export function DeveloperDashboard() {
  const { user, accessToken } = useAuth();
  const [page, setPage] = useState(1);
  const [data, setData] = useState<Directory | null>(null);
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);
  const allowed = isDeveloper(user?.app_metadata);
  useEffect(() => {
    if (!allowed || !accessToken) return;
    const controller = new AbortController();
    setData(null);
    setError('');
    fetch('/api/admin/directory?page=' + page, {
      headers: { Authorization: 'Bearer ' + accessToken },
      signal: controller.signal,
      cache: 'no-store',
    })
      .then(async (res) => {
        const body = await res.json();
        if (!res.ok) throw new Error(body.message || 'Access unavailable.');
        if (!controller.signal.aborted) setData(body);
      })
      .catch((e) => {
        if (!controller.signal.aborted) setError(e.message);
      });
    return () => controller.abort();
  }, [allowed, accessToken, page, retry]);
  if (!allowed) return <Navigate to="/projects" replace />;
  return (
    <ConsoleShell
      title="Account administration"
      subtitle="Review registered users and the four role demo workspaces."
      action={<Link to="/projects">My projects</Link>}
    >
      {error && (
        <p role="alert">
          {error}{' '}
          <button className="vt-under" onClick={() => setRetry((i) => i + 1)}>
            Retry
          </button>
        </p>
      )}
      {!error && !data && <p role="status">Loading directory…</p>}
      {data && (
        <>
          <h2>Registered users</h2>
          <div className="vt-table">
            <table>
              <thead>
                <tr>
                  <th>Email</th>
                  <th>Created</th>
                  <th>Last sign-in</th>
                </tr>
              </thead>
              <tbody>
                {data.accounts.map((u) => (
                  <tr key={u.id}>
                    <td>{u.email}</td>
                    <td>
                      <DateCell value={u.createdAt} />
                    </td>
                    <td>
                      <DateCell value={u.lastSignIn} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="vt-pager">
            <button disabled={page === 1} onClick={() => setPage(page - 1)}>
              Previous
            </button>
            <span>{page}</span>
            <button disabled={!data.nextPage} onClick={() => setPage(data.nextPage!)}>
              Next
            </button>
          </div>
          <h2>Demo accounts</h2>
          <div className="vt-table">
            <table>
              <thead>
                <tr>
                  <th>Account</th>
                  <th>Role</th>
                  <th>Last sign-in</th>
                </tr>
              </thead>
              <tbody>
                {data.demos.map((a) => (
                  <tr key={a.email}>
                    <td>{a.email}</td>
                    <td>{a.title}</td>
                    <td>
                      <DateCell value={a.lastSignIn} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </ConsoleShell>
  );
}

interface ArchitectDashboardPayload {
  role: DemoRole;
  account: {
    role: DemoRole;
    slug: string;
    name: string;
    email: string;
    title: string;
    tasks: readonly [string, string][];
  };
  dashboard: {
    project_slug: string;
    project_name: string;
    active_sheet_code: string;
    published_models_count: number;
    open_pins_count: number;
    pending_qc_count: number;
    session_count: number;
    last_entered_at: string | null;
  };
  lastSignInAt: string | null;
}

export function DemoDashboard() {
  const role = useContext(SampleRole);
  const navigate = useNavigate();
  const [payload, setPayload] = useState<ArchitectDashboardPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!role || !isActivatedDemoRole(role)) {
      setLoading(false);
      return;
    }
    const controller = new AbortController();
    setLoading(true);
    fetch('/api/demo/dashboard', { cache: 'no-store', signal: controller.signal })
      .then(async (res) => {
        const body = (await res.json().catch(() => ({}))) as ArchitectDashboardPayload & {
          message?: string;
        };
        if (!res.ok) {
          throw new Error(body.message || 'Demo workspace is not active in Supabase yet.');
        }
        if (!controller.signal.aborted) {
          setPayload(body);
          setError('');
        }
      })
      .catch((err) => {
        if (!controller.signal.aborted) {
          setError(err instanceof Error ? err.message : 'Unable to load Architect demo.');
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [role]);

  const account = demoAccounts.find((a) => a.role === role && a.activated);
  if (!account) return <Navigate to="/demo/access" replace />;

  async function handleExitToLanding() {
    try {
      await fetch('/api/demo/logout', { method: 'POST' });
      if (typeof window !== 'undefined') {
        window.sessionStorage.removeItem('vonta.demo.active_account.v2');
      }
      navigate('/', { replace: true });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not close the demo session.');
    }
  }

  return (
    <ConsoleShell
      title={`${account.title} dashboard`}
      subtitle={`${account.email} · ${payload?.dashboard.project_name ?? 'Paviliun Kerja'} database-backed workspace`}
      action={
        <div className="flex items-center gap-3">
          <Link to="/demo/access" className="text-[14px] font-medium hover:underline">
            Workspaces
          </Link>
          <button
            type="button"
            onClick={() => void handleExitToLanding()}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#FEECEC] px-3 py-1.5 text-[13.5px] font-semibold text-[#B42318] transition-colors hover:bg-[#FAD7D7] dark:bg-[#3A1B1E] dark:text-[#FCA5A5]"
          >
            <LogOut size={14} aria-hidden="true" />
            <span>Exit demo</span>
          </button>
        </div>
      }
    >
      {loading && (
        <p role="status" className="text-[15px] text-[#52606B]">
          Verifying Architect demo session with Supabase…
        </p>
      )}
      {error && (
        <div role="alert" className="rounded-xl border border-[#B42318]/30 bg-[#FEF3F2] p-4 text-[14px] text-[#912018]">
          {error}{' '}
          <Link to="/demo/access" className="ml-1 font-semibold underline">
            Return to Try demo
          </Link>
        </div>
      )}
      {!loading && !error && payload && (
        <>
          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-xl border border-[#D9DEE2] bg-white p-4 dark:border-[#283548] dark:bg-[#151C26]">
              <span className="text-[12.5px] font-medium text-[#52606B] dark:text-slate-400">
                Active Sheet
              </span>
              <strong className="mt-1 block text-[22px] font-bold text-[#1B2A4A] dark:text-slate-100">
                {payload.dashboard.active_sheet_code}
              </strong>
            </div>
            <div className="rounded-xl border border-[#D9DEE2] bg-white p-4 dark:border-[#283548] dark:bg-[#151C26]">
              <span className="text-[12.5px] font-medium text-[#52606B] dark:text-slate-400">
                Published 3D Models
              </span>
              <strong className="mt-1 block text-[22px] font-bold text-[#1B2A4A] dark:text-slate-100">
                {payload.dashboard.published_models_count}
              </strong>
            </div>
            <div className="rounded-xl border border-[#D9DEE2] bg-white p-4 dark:border-[#283548] dark:bg-[#151C26]">
              <span className="text-[12.5px] font-medium text-[#52606B] dark:text-slate-400">
                Open Field Pins
              </span>
              <strong className="mt-1 block text-[22px] font-bold text-[#1B2A4A] dark:text-slate-100">
                {payload.dashboard.open_pins_count}
              </strong>
            </div>
            <div className="rounded-xl border border-[#D9DEE2] bg-white p-4 dark:border-[#283548] dark:bg-[#151C26]">
              <span className="text-[12.5px] font-medium text-[#52606B] dark:text-slate-400">
                DB Demo Sessions
              </span>
              <strong className="mt-1 block text-[22px] font-bold text-[#1B2A4A] dark:text-slate-100">
                {payload.dashboard.session_count}
              </strong>
            </div>
          </div>

          <h2>Project tools</h2>
          <div className="vt-list">
            {account.tasks.map(([name, path]) => (
              <Link key={name} to={demoProject + (path ? '/' + path : '')}>
                <strong>{name}</strong>
                <ChevronRight />
              </Link>
            ))}
          </div>
          <Link className="vt-under" to={demoProject + '/integrations'}>
            Project integrations
          </Link>
        </>
      )}
    </ConsoleShell>
  );
}
