import type { ProjectRole } from './accountTypes';

export type DemoRole = 'worker' | 'accounting' | 'architect' | 'owner';

export const demoProjectsPath = '/demo/projects';
export const demoProject = '/demo/projects/paviliun-kerja';

export function getDemoLandingPath(): string {
  return demoProjectsPath;
}

export interface DemoAccount {
  role: DemoRole;
  slug: string;
  name: string;
  email: string;
  title: string;
  description: string;
  activated: boolean;
  tasks: readonly [string, string][];
}

const leadTasks: readonly [string, string][] = [
  ['Drawing register', 'blueprints'],
  ['Spatial workspace', 'spatial'],
  ['Field Pins', 'pin'],
  ['Team access', 'team'],
  ['Department budgets', 'accounting'],
  ['Daily attendance', 'attendance'],
  ['Project settings', 'settings'],
];

const workerTasks: readonly [string, string][] = [
  ['Field Pins', 'pin'],
  ['Daily attendance', 'attendance'],
  ['Locate work', 'spatial'],
];

const accountingTasks: readonly [string, string][] = [
  ['Department budgets', 'accounting'],
  ['Pin material requirements', 'pin'],
  ['Project overview', ''],
];

const ownerTasks: readonly [string, string][] = [
  ['Project overview', ''],
  ['Inspect the model', 'spatial'],
  ['Department budgets', 'accounting'],
  ['Team and attendance', 'attendance'],
];

export const projectRoleTasks: Record<ProjectRole, readonly [string, string][]> = {
  worker: workerTasks,
  accounting: accountingTasks,
  contractor: leadTasks,
  architect: leadTasks,
  owner: ownerTasks,
};

export function getTasksForProjectRole(role: ProjectRole): readonly [string, string][] {
  return projectRoleTasks[role] ?? [];
}

function account(
  role: DemoRole,
  title: string,
  description: string,
  activated: boolean,
  tasks: readonly [string, string][],
): DemoAccount {
  const name = `${role}-demo`;
  return {
    role,
    slug: name,
    name,
    email: `${name}@demo.vonta.example`,
    title,
    description,
    activated,
    tasks,
  };
}

export const demoAccounts: readonly DemoAccount[] = [
  account(
    'worker',
    'Worker',
    'Open assigned field Pins, check in daily attendance, and upload room work photos.',
    false,
    workerTasks,
  ),
  account(
    'accounting',
    'Accounting',
    'Track department budgets, review material allocations, and monitor cost variance.',
    false,
    accountingTasks,
  ),
  account(
    'architect',
    'Architect',
    'Inspect A-03 blueprints, review 3D room models, and verify site Pins directly.',
    true,
    leadTasks,
  ),
  account(
    'owner',
    'Owner',
    'Follow overall site progress, quality sign-offs, and live project cashflow.',
    false,
    ownerTasks,
  ),
];

export const activeDemoRoles: readonly DemoRole[] = demoAccounts
  .filter((a) => a.activated)
  .map((a) => a.role);

export function isActivatedDemoRole(role: string | null | undefined): role is DemoRole {
  return Boolean(role && demoAccounts.some((a) => a.role === role && a.activated));
}

export function demoForEmail(email: string): DemoAccount | undefined {
  return demoAccounts.find((a) => a.email === email.trim().toLowerCase());
}

export function isDeveloper(metadata: Record<string, unknown> | undefined) {
  return metadata?.vonta_platform_role === 'developer' && !metadata.vonta_demo;
}
