export type HeroWorkspaceTab =
  | 'Overview'
  | 'Workspace'
  | 'PIN'
  | 'Warehouse'
  | 'Accounting'
  | 'Team'
  | 'Attendance';

export interface HeroWorkspaceToolDef {
  id: 'cursor' | 'draw' | 'measure' | 'rooms' | 'eraser' | 'layers' | 'palette';
  label: string;
  shortcut: string;
  hint: string;
}

export interface HeroWorkspaceModuleSummary {
  tab: Exclude<HeroWorkspaceTab, 'Workspace'>;
  eyebrow: string;
  title: string;
  metrics: ReadonlyArray<{ label: string; value: string }>;
  ctaLabel: string;
  ctaPath: string;
}

export const HERO_WORKSPACE_TABS: readonly HeroWorkspaceTab[] = [
  'Overview',
  'Workspace',
  'PIN',
  'Warehouse',
  'Accounting',
  'Team',
  'Attendance',
];

export const HERO_WORKSPACE_TOOLS: readonly HeroWorkspaceToolDef[] = [
  { id: 'cursor', label: 'Cursor', shortcut: 'V', hint: 'Select walls, rooms, and Field Pins' },
  { id: 'draw', label: 'Draw', shortcut: 'D', hint: 'Mark up private wall notes in 3D' },
  { id: 'measure', label: 'Measure', shortcut: 'M', hint: 'Verify millimeter spans across grid lines' },
  { id: 'rooms', label: 'Rooms', shortcut: 'R', hint: 'Isolate Ground Floor room boundaries' },
  { id: 'eraser', label: 'Eraser', shortcut: 'E', hint: 'Clear temporary local sketch strokes' },
  { id: 'layers', label: 'Layers', shortcut: 'L', hint: 'Toggle structure, glazing, and Pin layers' },
  { id: 'palette', label: 'Palette', shortcut: 'C', hint: 'Switch markup stroke color and weight' },
];

export const HERO_WORKSPACE_MODULE_SUMMARIES: Record<
  Exclude<HeroWorkspaceTab, 'Workspace'>,
  HeroWorkspaceModuleSummary
> = {
  Overview: {
    tab: 'Overview',
    eyebrow: 'Project summary',
    title: 'Paviliun Kerja · Sheet A-03',
    metrics: [
      { label: 'Calibrated floor areas', value: '3 rooms' },
      { label: 'Active Field Pins', value: '4 open' },
      { label: 'Sheet scale lock', value: '1:100' },
    ],
    ctaLabel: 'Open project overview',
    ctaPath: '/demo/projects/paviliun-kerja',
  },
  PIN: {
    tab: 'PIN',
    eyebrow: 'Field Pins & QC',
    title: 'Wall & room inspection board',
    metrics: [
      { label: 'Wall surface preparation', value: 'In review' },
      { label: 'Main slab concrete pour', value: 'Verified' },
      { label: 'West mullion glazing', value: 'Scheduled' },
    ],
    ctaLabel: 'Open Pin board',
    ctaPath: '/demo/projects/paviliun-kerja/pin',
  },
  Warehouse: {
    tab: 'Warehouse',
    eyebrow: 'Material logistics',
    title: 'Site stock & store requests',
    metrics: [
      { label: 'Portland cement (50 kg)', value: '48 bags' },
      { label: 'Pending store requests', value: '2 items' },
      { label: 'Delivered this week', value: '6 GRNs' },
    ],
    ctaLabel: 'Open warehouse ledger',
    ctaPath: '/demo/projects/paviliun-kerja/inventory',
  },
  Accounting: {
    tab: 'Accounting',
    eyebrow: 'Cost control',
    title: 'Pin-linked budget & variance',
    metrics: [
      { label: 'Allocated phase budget', value: 'Rp 248M' },
      { label: 'Committed purchase orders', value: 'Rp 182M' },
      { label: 'Budget variance', value: '-2.4%' },
    ],
    ctaLabel: 'Open accounting ledger',
    ctaPath: '/demo/projects/paviliun-kerja/accounting',
  },
  Team: {
    tab: 'Team',
    eyebrow: 'Role directory',
    title: 'Five synced project roles',
    metrics: [
      { label: 'Active site members', value: '12 crew' },
      { label: 'Architect & Foreman', value: 'Assigned' },
      { label: 'Approval chain', value: 'Verified' },
    ],
    ctaLabel: 'View team & roles',
    ctaPath: '/demo/projects/paviliun-kerja/team',
  },
  Attendance: {
    tab: 'Attendance',
    eyebrow: 'Daily roster',
    title: 'Verified shift check-ins',
    metrics: [
      { label: 'Checked in on site', value: '11 / 12' },
      { label: 'Foreman shift log', value: 'Active' },
      { label: 'Pending leave notes', value: '0 open' },
    ],
    ctaLabel: 'Open attendance log',
    ctaPath: '/demo/projects/paviliun-kerja/attendance',
  },
};

export function resolveHeroWorkspaceTool(
  toolId: HeroWorkspaceToolDef['id'],
): HeroWorkspaceToolDef {
  return (
    HERO_WORKSPACE_TOOLS.find((tool) => tool.id === toolId) ?? HERO_WORKSPACE_TOOLS[0]
  );
}
