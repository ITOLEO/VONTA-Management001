import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import test from 'node:test';
import { createMocks } from 'node-mocks-http';
import type { SupabaseClient } from '@supabase/supabase-js';
import express from 'express';
import { createVontaApp } from '../../server';
import { demoAccounts, isActivatedDemoRole, isDeveloper } from '../domain/demoAccounts';
import {
  canEditProjectSettings,
  canManageProjectAccess,
  canPublishModel,
} from '../domain/accountTypes';
import { sampleAccessRouter, verifyDemoDatabaseState } from './demoAccess';
import { InMemoryVontaRepository, VontaDomainService } from './vontaService';

const service = new VontaDomainService(new InMemoryVontaRepository());
const app = createVontaApp({
  service,
  authVerifier: async (token) =>
    token === 'worker-session'
      ? { userId: 'worker-test', email: 'worker@example.test', displayName: 'Worker' }
      : null,
});

async function callApp(
  targetApp: express.Express,
  url: string,
  method: 'POST' | 'GET' = 'GET',
  body = {},
  headers: Record<string, string> = {},
) {
  const { req, res } = createMocks({ url, method, body, headers }, { eventEmitter: EventEmitter });
  await new Promise<void>((resolve, reject) => {
    res.on('end', resolve);
    targetApp(req, res, reject);
  });
  return res;
}

function createFakeMigratedSupabase(options?: {
  missingTables?: boolean;
  inactiveArchitect?: boolean;
  missingDashboard?: boolean;
  missingAuthUser?: boolean;
  missingRpc?: boolean;
}) {
  let sessionCount = 0;
  let lastEnteredAt: string | null = null;
  const architectId = 'a0000000-0000-4000-8000-000000000003';

  const client = {
    from(table: string) {
      let filterRole: string | null = null;
      const chain = {
        select() {
          return chain;
        },
        eq(col: string, val: string) {
          if (col === 'role') filterRole = val;
          return chain;
        },
        async maybeSingle() {
          if (options?.missingTables) {
            return { data: null, error: { code: 'PGRST205', message: 'Table not found' } };
          }
          if (table === 'demo_workspaces') {
            if (filterRole !== 'architect') return { data: null, error: null };
            return {
              data: {
                role: 'architect',
                slug: 'architect-demo',
                title: 'Architect',
                email: 'architect-demo@demo.vonta.example',
                description: 'Inspect A-03 blueprints and 3D room models.',
                auth_user_id: options?.missingAuthUser ? null : architectId,
                is_active: !options?.inactiveArchitect,
                activated_at: '2026-11-30T00:00:00.000Z',
              },
              error: null,
            };
          }
          if (table === 'demo_dashboard_state') {
            if (options?.missingDashboard || filterRole !== 'architect') {
              return { data: null, error: null };
            }
            return {
              data: {
                role: 'architect',
                project_slug: 'paviliun-kerja',
                project_name: 'Paviliun Kerja',
                active_sheet_code: 'A-03',
                published_models_count: 1,
                open_pins_count: 4,
                pending_qc_count: 2,
                session_count: sessionCount,
                last_entered_at: lastEnteredAt,
                dashboard_config: {},
                updated_at: '2026-11-30T00:00:00.000Z',
              },
              error: null,
            };
          }
          if (table === 'demo_account_activity') {
            return {
              data: lastEnteredAt ? { role: 'architect', last_sign_in_at: lastEnteredAt } : null,
              error: null,
            };
          }
          return { data: null, error: null };
        },
      };
      return chain;
    },
    auth: {
      admin: {
        async getUserById(id: string) {
          if (options?.missingAuthUser || id !== architectId) {
            return { data: { user: null }, error: { message: 'User not found' } };
          }
          return {
            data: {
              user: {
                id: architectId,
                email: 'architect-demo@demo.vonta.example',
              },
            },
            error: null,
          };
        },
      },
    },
    async rpc(fn: string, params: { p_role?: string }) {
      if (options?.missingRpc || fn !== 'enter_demo_workspace' || params?.p_role !== 'architect') {
        return { data: null, error: { code: 'PGRST202', message: 'Function not found' } };
      }
      sessionCount += 1;
      lastEnteredAt = new Date().toISOString();
      return {
        data: [
          {
            role: 'architect',
            session_count: sessionCount,
            last_entered_at: lastEnteredAt,
          },
        ],
        error: null,
      };
    },
  };

  return client as unknown as SupabaseClient;
}

test('only four role dashboards exist and only Architect is activated', () => {
  assert.deepEqual(
    demoAccounts.map((a) => a.role),
    ['worker', 'accounting', 'architect', 'owner'],
  );
  assert.equal(isActivatedDemoRole('architect'), true);
  assert.equal(isActivatedDemoRole('worker'), false);
  assert.equal(isActivatedDemoRole('accounting'), false);
  assert.equal(isActivatedDemoRole('owner'), false);
  assert.equal(isActivatedDemoRole('admin'), false);
  assert.equal(isActivatedDemoRole('contractor'), false);
});

test('demo activation fails closed when Supabase or SQL migration is not run', async () => {
  const unconfigured = await verifyDemoDatabaseState(null, 'architect');
  assert.equal(unconfigured.ok, false);
  if (!unconfigured.ok) assert.equal(unconfigured.code, 'SUPABASE_NOT_CONFIGURED');

  const unmigrated = await verifyDemoDatabaseState(
    createFakeMigratedSupabase({ missingTables: true }),
    'architect',
  );
  assert.equal(unmigrated.ok, false);
  if (!unmigrated.ok) assert.equal(unmigrated.code, 'MIGRATION_REQUIRED');

  const noDashboard = await verifyDemoDatabaseState(
    createFakeMigratedSupabase({ missingDashboard: true }),
    'architect',
  );
  assert.equal(noDashboard.ok, false);
  if (!noDashboard.ok) assert.equal(noDashboard.code, 'MIGRATION_REQUIRED');

  const noAuth = await verifyDemoDatabaseState(
    createFakeMigratedSupabase({ missingAuthUser: true }),
    'architect',
  );
  assert.equal(noAuth.ok, false);
  if (!noAuth.ok) assert.equal(noAuth.code, 'MIGRATION_REQUIRED');

  const enterBeforeMigration = await callApp(app, '/api/demo/enter', 'POST', { role: 'architect' });
  assert.equal(enterBeforeMigration.statusCode, 503);
  assert.equal(enterBeforeMigration._getJSONData().code, 'SUPABASE_NOT_CONFIGURED');

  const statusBeforeMigration = await callApp(app, '/api/demo/status', 'GET');
  assert.equal(statusBeforeMigration.statusCode, 200);
  assert.equal(statusBeforeMigration._getJSONData().migrationReady, false);
  assert.equal(statusBeforeMigration._getJSONData().architectActive, false);
});

test('Architect demo activates directly only after SQL migration tables and auth seed exist', async () => {
  const migratedApp = express();
  migratedApp.use(express.json());
  migratedApp.use('/api/demo', sampleAccessRouter(createFakeMigratedSupabase()));

  const statusRes = await callApp(migratedApp, '/api/demo/status', 'GET');
  assert.equal(statusRes.statusCode, 200);
  assert.equal(statusRes._getJSONData().migrationReady, true);
  assert.deepEqual(statusRes._getJSONData().activeRoles, ['architect']);

  for (const lockedRole of ['worker', 'accounting', 'owner'] as const) {
    const lockedRes = await callApp(migratedApp, '/api/demo/enter', 'POST', { role: lockedRole });
    assert.equal(lockedRes.statusCode, 403);
    assert.equal(lockedRes._getJSONData().code, 'ROLE_NOT_ACTIVATED');
  }

  for (const invalidRole of ['admin', 'contractor']) {
    const invalidRes = await callApp(migratedApp, '/api/demo/enter', 'POST', { role: invalidRole });
    assert.equal(invalidRes.statusCode, 400);
    assert.equal(invalidRes._getJSONData().code, 'INVALID_DEMO_ROLE');
  }

  const enterRes = await callApp(migratedApp, '/api/demo/enter', 'POST', { role: 'architect' });
  assert.equal(enterRes.statusCode, 200);
  assert.equal(enterRes._getJSONData().role, 'architect');
  assert.equal(enterRes._getJSONData().dashboard.session_count, 1);

  const cookie = 'vonta_sample=' + enterRes.cookies.vonta_sample.value;
  assert.equal(enterRes.cookies.vonta_sample.options.httpOnly, true);

  const reviewUrl='/api/demo/blueprint-review';
  const headers = {'content-type':'application/json'};
  assert.equal((await callApp(migratedApp,reviewUrl,'POST',{},headers)).statusCode,401);
  assert.equal((await callApp(migratedApp,reviewUrl,'POST',{},{...headers,cookie})).statusCode,400);
  const sessionRes = await callApp(migratedApp, '/api/demo/session', 'GET', {}, { cookie });
  assert.deepEqual(sessionRes._getJSONData(), { role: 'architect', migrationReady: true });

  const dashboardRes = await callApp(migratedApp, '/api/demo/dashboard', 'GET', {}, { cookie });
  assert.equal(dashboardRes.statusCode, 200);
  assert.equal(dashboardRes._getJSONData().dashboard.project_name, 'Paviliun Kerja');
  assert.equal(dashboardRes._getJSONData().dashboard.session_count, 1);

  assert.equal((await callApp(app, '/api/admin/directory', 'GET', {}, { cookie })).statusCode, 401);
});

test('sample login rejects invalid password and live directory rejects ordinary session', async () => {
  assert.equal(
    (
      await callApp(app, '/api/demo/login', 'POST', {
        email: 'architect-demo@demo.vonta.example',
        password: 'incorrect',
      })
    ).statusCode,
    401,
  );
  assert.equal(
    (
      await callApp(app, '/api/admin/directory', 'GET', {}, { authorization: 'Bearer worker-session' })
    ).statusCode,
    403,
  );
});

test('project leads manage project settings, publication, and access independently of the developer role', () => {
  for (const role of ['architect', 'contractor'] as const) {
    assert.ok(
      canEditProjectSettings(role) && canManageProjectAccess(role) && canPublishModel(role),
    );
    assert.equal(isDeveloper({ role }), false);
  }
  assert.equal(isDeveloper({ vonta_platform_role: 'developer' }), true);
  assert.equal(isDeveloper({ vonta_platform_role: 'developer', vonta_demo: true }), false);
});
