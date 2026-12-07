import { planReview } from './planReview';
import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { Router, type CookieOptions, type Request } from 'express';
import type { SupabaseClient } from '@supabase/supabase-js';
import {
  demoAccounts,
  demoForEmail,
  isActivatedDemoRole,
  type DemoAccount,
  type DemoRole,
} from '../domain/demoAccounts';

const cookieName = 'vonta_sample';
const lifetime = 8 * 60 * 60;
const localKey = randomBytes(32);
const SAMPLE_PASSWORD_SHA256 = 'f40d83de7ca60e0da6e99d0f25494060146040f523e13627ec89613788875f4a';

export type DemoFailureCode =
  | 'SUPABASE_NOT_CONFIGURED'
  | 'MIGRATION_REQUIRED'
  | 'AUTH_SEED_REQUIRED'
  | 'ROLE_NOT_ACTIVATED'
  | 'INVALID_DEMO_ROLE';

export interface DemoWorkspaceRow {
  role: DemoRole;
  slug: string;
  title: string;
  email: string;
  description: string;
  auth_user_id: string | null;
  is_active: boolean;
  activated_at: string | null;
}

export interface DemoDashboardStateRow {
  role: DemoRole;
  project_slug: string;
  project_name: string;
  active_sheet_code: string;
  published_models_count: number;
  open_pins_count: number;
  pending_qc_count: number;
  session_count: number;
  last_entered_at: string | null;
  dashboard_config: Record<string, unknown> | null;
  updated_at: string;
}

export type DemoVerificationResult =
  | {
      ok: true;
      workspace: DemoWorkspaceRow;
      dashboardState: DemoDashboardStateRow;
      authUserId: string;
      authEmail: string;
    }
  | {
      ok: false;
      status: number;
      code: DemoFailureCode;
      message: string;
    };

function signature(data: string, key: Buffer | string) {
  return createHmac('sha256', key)
    .update('vonta-sample-session/v1/' + data)
    .digest('hex');
}

export function readDemoFromCookie(req: Request, key: Buffer | string): DemoAccount | null {
  const raw =
    (req.headers.cookie || '')
      .split(';')
      .map((s) => s.trim())
      .find((s) => s.startsWith(cookieName + '='))
      ?.slice(cookieName.length + 1) || '';
  const [role, expiry, mac] = raw.split('.');
  if (
    !mac ||
    !/^[a-f0-9]{64}$/.test(mac) ||
    !/^\d{10}$/.test(expiry) ||
    Number(expiry) <= Date.now() / 1000
  ) {
    return null;
  }
  if (!timingSafeEqual(Buffer.from(mac), Buffer.from(signature(role + '.' + expiry, key)))) {
    return null;
  }
  return demoAccounts.find((a) => a.role === role) ?? null;
}

function isSameOriginRequest(req: Request): boolean {
  const origin = req.headers.origin;
  if (!origin) return true;
  try {
    const parsedOrigin = new URL(origin);
    const forwardedHost = String(req.headers['x-forwarded-host'] || '')
      .split(',')[0]
      .trim();
    const expectedHost = forwardedHost || String(req.headers.host || '').trim();
    if (!expectedHost) return true;
    return parsedOrigin.host.toLowerCase() === expectedHost.toLowerCase();
  } catch {
    return false;
  }
}

function getCookieOptions(req: Request): CookieOptions {
  const proto = String(req.headers['x-forwarded-proto'] || '')
    .split(',')[0]
    .trim()
    .toLowerCase();
  const isHttps = process.env.NODE_ENV === 'production' || req.secure || proto === 'https';
  return {
    httpOnly: true,
    secure: isHttps,
    sameSite: isHttps ? 'none' : 'lax',
    path: '/api/demo',
  };
}

export async function verifyDemoDatabaseState(
  client: SupabaseClient | null,
  role: DemoRole,
): Promise<DemoVerificationResult> {
  if (!isActivatedDemoRole(role)) {
    return {
      ok: false,
      status: 403,
      code: 'ROLE_NOT_ACTIVATED',
      message: 'This demo role is not activated yet. Only the Architect demo is active.',
    };
  }

  if (!client) {
    return {
      ok: false,
      status: 503,
      code: 'SUPABASE_NOT_CONFIGURED',
      message:
        'Database connection is not active yet. Configure Supabase environment variables in Vercel and run the SQL migration.',
    };
  }

  const { data: workspace, error: workspaceError } = await client
    .from('demo_workspaces')
    .select('role, slug, title, email, description, auth_user_id, is_active, activated_at')
    .eq('role', role)
    .maybeSingle<DemoWorkspaceRow>();

  if (workspaceError) {
    return {
      ok: false,
      status: 503,
      code: 'MIGRATION_REQUIRED',
      message:
        'Supabase SQL migration for demo workspaces has not been run yet. Run the SQL migration in Supabase to activate the Architect demo.',
    };
  }

  if (!workspace || !workspace.is_active || !workspace.auth_user_id) {
    return {
      ok: false,
      status: 503,
      code: 'MIGRATION_REQUIRED',
      message:
        'Architect demo workspace is not initialized in Supabase yet. Run the SQL migration in Supabase first.',
    };
  }

  const { data: dashboardState, error: dashboardError } = await client
    .from('demo_dashboard_state')
    .select(
      'role, project_slug, project_name, active_sheet_code, published_models_count, open_pins_count, pending_qc_count, session_count, last_entered_at, dashboard_config, updated_at',
    )
    .eq('role', role)
    .maybeSingle<DemoDashboardStateRow>();

  if (dashboardError || !dashboardState) {
    return {
      ok: false,
      status: 503,
      code: 'MIGRATION_REQUIRED',
      message:
        'Demo dashboard state table has not been migrated in Supabase yet. Run the SQL migration first.',
    };
  }

  const { data: authData, error: authError } = await client.auth.admin.getUserById(
    workspace.auth_user_id,
  );
  const authEmail = authData?.user?.email?.trim().toLowerCase() || '';
  if (authError || !authData?.user || authEmail !== workspace.email.trim().toLowerCase()) {
    return {
      ok: false,
      status: 503,
      code: 'AUTH_SEED_REQUIRED',
      message:
        'Architect demo account is missing from Supabase Authentication. Run the complete SQL migration in Supabase.',
    };
  }

  return {
    ok: true,
    workspace,
    dashboardState,
    authUserId: authData.user.id,
    authEmail,
  };
}

export function sampleAccessRouter(client: SupabaseClient | null, deploymentKey?: Buffer) {
  const key =
    process.env.SUPABASE_SECRET_KEY ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    deploymentKey ||
    localKey;
  const router = Router();

  router.use((_req, res, next) => {
    res.setHeader('Cache-Control', 'private, no-store');
    next();
  });

  router.post('/project-created',async(req,res)=>{
    if(!client||!isSameOriginRequest(req)||readDemoFromCookie(req,key)?.role!=='architect'){res.sendStatus(403);return}
    if(!/^[a-f0-9-]{36}$/.test(req.body?.id)){res.sendStatus(400);return}
    const {error}=await client.from('demo_project_events').upsert({id:req.body.id},{ignoreDuplicates:true});
    res.sendStatus(error?503:204);
  });
  router.post('/blueprint-review', async (req, res) => {
    if (!isSameOriginRequest(req) || req.headers['content-type']?.split(';')[0] !== 'application/json') {
      res.status(403).json({ message: 'Open this form in VONTA.' });
      return;
    }
    const demo = readDemoFromCookie(req, key);
    if (demo?.role !== 'architect') {
      res.status(401).json({message:'Enter the architect demo first.'});
      return;
    }
    try {
      await planReview(req, res, 'demo:' + demo.role);
    } catch {
      if (!res.headersSent) res.status(500).json({ message: 'Cannot analyze this file right now.' });
    }
  });

  router.get('/status', async (_req, res) => {
    const check = await verifyDemoDatabaseState(client, 'architect');
    res.json({
      configured: Boolean(client),
      migrationReady: check.ok,
      architectActive: check.ok,
      code: check.ok ? 'READY' : check.code,
      message: check.ok ? 'Architect demo workspace is active.' : check.message,
      activeRoles: check.ok ? ['architect'] : [],
      roles: demoAccounts.map((a) => ({
        role: a.role,
        slug: a.slug,
        title: a.title,
        description: a.description,
        activated: a.activated && check.ok,
      })),
    });
  });

  async function issueVerifiedArchitectSession(
    req: Request,
  ): Promise<
    | {
        ok: true;
        cookieValue: string;
        account: DemoAccount;
        workspace: DemoWorkspaceRow;
        dashboard: DemoDashboardStateRow;
      }
    | { ok: false; status: number; code: DemoFailureCode; message: string }
  > {
    const check = await verifyDemoDatabaseState(client, 'architect');
    if (!check.ok) {
      return check;
    }

    const { data: rpcRows, error: rpcError } = await client!.rpc('enter_demo_workspace', {
      p_role: 'architect',
    });

    if (rpcError) {
      const errCode = rpcError.code || 'RPC_ERROR';
      const isMissingFunction = errCode === 'PGRST202' || errCode === '42883';
      return {
        ok: false,
        status: 503,
        code: 'MIGRATION_REQUIRED',
        message: isMissingFunction
          ? 'Demo workspace activation function is missing in Supabase. Run the complete SQL migration first.'
          : `Supabase demo activation failed (${errCode}): ${rpcError.message}`,
      };
    }

    const rpcRow = Array.isArray(rpcRows) ? rpcRows[0] : rpcRows;
    const dashboard: DemoDashboardStateRow = {
      ...check.dashboardState,
      session_count:
        typeof rpcRow?.session_count === 'number'
          ? rpcRow.session_count
          : check.dashboardState.session_count + 1,
      last_entered_at:
        typeof rpcRow?.last_entered_at === 'string'
          ? rpcRow.last_entered_at
          : new Date().toISOString(),
    };

    const payload = 'architect.' + (Math.floor(Date.now() / 1000) + lifetime);
    const account = demoAccounts.find((a) => a.role === 'architect')!;
    return {
      ok: true,
      cookieValue: payload + '.' + signature(payload, key),
      account,
      workspace: check.workspace,
      dashboard,
    };
  }

  router.post('/enter', async (req, res) => {
    if (!isSameOriginRequest(req)) {
      res.status(403).json({ code: 'INVALID_ORIGIN', message: 'Invalid request origin.' });
      return;
    }

    const requestedRole = String(req.body?.role || '')
      .trim()
      .toLowerCase();
    const matched = demoAccounts.find((a) => a.role === requestedRole);
    if (!matched) {
      res.status(400).json({
        code: 'INVALID_DEMO_ROLE',
        message: 'Only Worker, Accounting, Architect, and Owner demo workspaces exist.',
      });
      return;
    }
    if (!matched.activated) {
      res.status(403).json({
        code: 'ROLE_NOT_ACTIVATED',
        message: `${matched.title} demo is not connected yet. Only the Architect demo is currently active.`,
      });
      return;
    }

    const entered = await issueVerifiedArchitectSession(req);
    if (!entered.ok) {
      res.status(entered.status).json({
        code: entered.code,
        message: entered.message,
      });
      return;
    }

    res.cookie(cookieName, entered.cookieValue, {
      ...getCookieOptions(req),
      maxAge: lifetime * 1000,
    });
    res.json({
      ok: true,
      role: 'architect',
      account: entered.account,
      workspace: {
        role: entered.workspace.role,
        slug: entered.workspace.slug,
        title: entered.workspace.title,
        email: entered.workspace.email,
        isActive: entered.workspace.is_active,
        activatedAt: entered.workspace.activated_at,
      },
      dashboard: entered.dashboard,
    });
  });

  router.post('/login', async (req, res) => {
    if (!isSameOriginRequest(req)) {
      res.status(403).json({ code: 'INVALID_ORIGIN', message: 'Invalid request origin.' });
      return;
    }

    const account = demoForEmail(String(req.body?.email || ''));
    const actual = createHash('sha256')
      .update(String(req.body?.password || ''))
      .digest('hex');

    if (
      !account ||
      !timingSafeEqual(Buffer.from(actual), Buffer.from(SAMPLE_PASSWORD_SHA256))
    ) {
      res.status(401).json({ message: 'Check your demo email and password.' });
      return;
    }

    if (!account.activated) {
      res.status(403).json({
        code: 'ROLE_NOT_ACTIVATED',
        message: `${account.title} demo is not connected yet. Only the Architect demo is active.`,
      });
      return;
    }

    const entered = await issueVerifiedArchitectSession(req);
    if (!entered.ok) {
      res.status(entered.status).json({
        code: entered.code,
        message: entered.message,
      });
      return;
    }

    res.cookie(cookieName, entered.cookieValue, {
      ...getCookieOptions(req),
      maxAge: lifetime * 1000,
    });
    res.json({ role: 'architect' });
  });

  router.get('/session', async (req, res) => {
    const cookieDemo = readDemoFromCookie(req, key);
    if (!cookieDemo || !isActivatedDemoRole(cookieDemo.role)) {
      res.json({ role: null, migrationReady: false });
      return;
    }

    const check = await verifyDemoDatabaseState(client, cookieDemo.role);
    if (!check.ok) {
      res.json({
        role: null,
        migrationReady: false,
        code: check.code,
        message: check.message,
      });
      return;
    }

    res.json({ role: cookieDemo.role, migrationReady: true });
  });

  router.get('/dashboard', async (req, res) => {
    const cookieDemo = readDemoFromCookie(req, key);
    if (!cookieDemo || !isActivatedDemoRole(cookieDemo.role)) {
      res.status(401).json({
        code: 'DEMO_SESSION_REQUIRED',
        message: 'Activate the Architect demo workspace from Try demo first.',
      });
      return;
    }

    const check = await verifyDemoDatabaseState(client, cookieDemo.role);
    if (!check.ok) {
      res.status(check.status).json({
        code: check.code,
        message: check.message,
      });
      return;
    }

    const { data: activity } = await client!
      .from('demo_account_activity')
      .select('role, last_sign_in_at')
      .eq('role', cookieDemo.role)
      .maybeSingle<{ role: DemoRole; last_sign_in_at: string }>();

    res.json({
      role: cookieDemo.role,
      account: cookieDemo,
      workspace: {
        role: check.workspace.role,
        slug: check.workspace.slug,
        title: check.workspace.title,
        email: check.workspace.email,
        isActive: check.workspace.is_active,
        activatedAt: check.workspace.activated_at,
      },
      dashboard: check.dashboardState,
      lastSignInAt: activity?.last_sign_in_at ?? check.dashboardState.last_entered_at ?? null,
    });
  });

  router.post('/logout', (req, res) => {
    if (!isSameOriginRequest(req)) {
      res.status(403).json({ code: 'INVALID_ORIGIN', message: 'Invalid request origin.' });
      return;
    }
    res.clearCookie(cookieName, getCookieOptions(req));
    res.sendStatus(204);
  });

  return router;
}
