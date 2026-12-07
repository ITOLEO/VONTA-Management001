export type Platform = 'mac' | 'other';

export interface ShortcutToken {
  /** What the key cap shows. */
  label: string;
  /** Physical key id, matched against held keys. */
  id: string;
  spoken: string;
}

export interface ShortcutBinding {
  shortcut: string;
  label: string;
}

export type ShortcutScope = 'workspace' | 'general';

export type ShortcutGroupId =
  | 'workspace_viewport'
  | 'workspace_tools'
  | 'navigation'
  | 'general';

export type ShortcutActionId =
  // Navigation & General
  | 'openSearch'
  | 'toggleSidebar'
  | 'goOverview'
  | 'goWorkspace'
  | 'goPins'
  | 'goBlueprints'
  | 'goSettings'
  | 'toggleTheme'
  // 3D Workspace viewport actions
  | 'wsAddPin'
  | 'wsResetView'
  | 'wsToggleRooms'
  | 'wsToggleLayers'
  | 'wsToggleCompass'
  | 'wsUndo'
  | 'wsRedo'
  // 3D Workspace drawing tools
  | 'wsToolCursor'
  | 'wsToolPencil'
  | 'wsToolMarker'
  | 'wsToolBrush'
  | 'wsToolRuler'
  | 'wsToolShape'
  | 'wsToolEraser'
  | 'wsToolWallFill';

export interface ShortcutDefinition {
  id: ShortcutActionId;
  label: string;
  description: string;
  scope: ShortcutScope;
  groupId: ShortcutGroupId;
  groupLabel: string;
  defaultShortcut: string;
  /** Whether recording requires Ctrl/Cmd/Alt (false allows single keys for 3D tools like V, P, R). */
  requireModifier: boolean;
  /** Whether browser-reserved warnings should show (disabled for intentional undo/redo). */
  warnReserved?: boolean;
  keywords: string;
}

export type ShortcutMap = Record<ShortcutActionId, string | null>;

const MODIFIER_ORDER = ['mod', 'ctrl', 'alt', 'shift', 'meta'] as const;
type Modifier = (typeof MODIFIER_ORDER)[number];
const isModifier = (part: string): part is Modifier =>
  (MODIFIER_ORDER as readonly string[]).includes(part);

const CODE_KEYS: Record<string, string> = {
  Comma: ',',
  Period: '.',
  Slash: '/',
  Semicolon: ';',
  Quote: "'",
  BracketLeft: '[',
  BracketRight: ']',
  Backslash: '\\',
  Minus: '-',
  Equal: '=',
  Backquote: '`',
  Space: 'space',
  Enter: 'enter',
  NumpadEnter: 'enter',
  Escape: 'escape',
  Backspace: 'backspace',
  Delete: 'delete',
  Tab: 'tab',
  ArrowUp: 'up',
  ArrowDown: 'down',
  ArrowLeft: 'left',
  ArrowRight: 'right',
  Home: 'home',
  End: 'end',
  PageUp: 'pageup',
  PageDown: 'pagedown',
};

const MODIFIER_KEYS: Record<string, string> = {
  Meta: 'meta',
  OS: 'meta',
  Control: 'ctrl',
  Alt: 'alt',
  AltGraph: 'alt',
  Shift: 'shift',
};

export const SHORTCUT_DEFINITIONS: ReadonlyArray<ShortcutDefinition> = [
  // ── Workspace · Viewport & Pins ──────────────────────────────────────────
  {
    id: 'wsAddPin',
    label: 'Add surface Pin',
    description: 'Toggle Create Pin mode on 3D building surfaces',
    scope: 'workspace',
    groupId: 'workspace_viewport',
    groupLabel: '3D Viewport & Pins',
    defaultShortcut: 'alt+n',
    requireModifier: true,
    keywords: 'pin create marker surface 3d workspace',
  },
  {
    id: 'wsResetView',
    label: 'Reset 3D camera view',
    description: 'Glide camera back to default Overall View framing',
    scope: 'workspace',
    groupId: 'workspace_viewport',
    groupLabel: '3D Viewport & Pins',
    defaultShortcut: 'alt+0',
    requireModifier: true,
    keywords: 'camera overall reset orbit view home 3d',
  },
  {
    id: 'wsToggleRooms',
    label: 'Toggle Rooms picker',
    description: 'Open or close room camera jump presets',
    scope: 'workspace',
    groupId: 'workspace_viewport',
    groupLabel: '3D Viewport & Pins',
    defaultShortcut: 'alt+r',
    requireModifier: true,
    keywords: 'rooms focus ruang rapat arsip kerja 3d',
  },
  {
    id: 'wsToggleLayers',
    label: 'Toggle 3D layers',
    description: 'Open or close Civil, MEP, and Pins layer visibility',
    scope: 'workspace',
    groupId: 'workspace_viewport',
    groupLabel: '3D Viewport & Pins',
    defaultShortcut: 'alt+l',
    requireModifier: true,
    keywords: 'layers civil electrical plumbing visibility 3d',
  },
  {
    id: 'wsToggleCompass',
    label: 'Toggle ground compass',
    description: 'Show or hide the calibrated 3D ground compass rose',
    scope: 'workspace',
    groupId: 'workspace_viewport',
    groupLabel: '3D Viewport & Pins',
    defaultShortcut: 'alt+g',
    requireModifier: true,
    keywords: 'compass north grid rose orientation 3d',
  },
  {
    id: 'wsUndo',
    label: 'Undo 3D mark',
    description: 'Undo the latest device-local 3D surface annotation',
    scope: 'workspace',
    groupId: 'workspace_viewport',
    groupLabel: '3D Viewport & Pins',
    defaultShortcut: 'mod+z',
    requireModifier: true,
    warnReserved: false,
    keywords: 'undo annotation drawing history 3d',
  },
  {
    id: 'wsRedo',
    label: 'Redo 3D mark',
    description: 'Redo the undone 3D surface annotation',
    scope: 'workspace',
    groupId: 'workspace_viewport',
    groupLabel: '3D Viewport & Pins',
    defaultShortcut: 'mod+shift+z',
    requireModifier: true,
    warnReserved: false,
    keywords: 'redo annotation drawing history 3d',
  },

  // ── Workspace · 3D Drawing Tools ─────────────────────────────────────────
  {
    id: 'wsToolCursor',
    label: 'Cursor & orbit tool',
    description: 'Select pins, walls, and orbit the 3D scene freely',
    scope: 'workspace',
    groupId: 'workspace_tools',
    groupLabel: '3D Drawing Tools',
    defaultShortcut: 'v',
    requireModifier: false,
    keywords: 'cursor select orbit move pointer tool',
  },
  {
    id: 'wsToolPencil',
    label: 'Pencil tool',
    description: 'Draw crisp fine surface notes on 3D walls',
    scope: 'workspace',
    groupId: 'workspace_tools',
    groupLabel: '3D Drawing Tools',
    defaultShortcut: 'p',
    requireModifier: false,
    keywords: 'pencil sketch draw freehand tool',
  },
  {
    id: 'wsToolMarker',
    label: 'Highlighter marker',
    description: 'Highlight surface zones with translucent ink',
    scope: 'workspace',
    groupId: 'workspace_tools',
    groupLabel: '3D Drawing Tools',
    defaultShortcut: 'm',
    requireModifier: false,
    keywords: 'marker highlight paint tool',
  },
  {
    id: 'wsToolBrush',
    label: 'Brush stroke tool',
    description: 'Draw solid medium-width surface strokes',
    scope: 'workspace',
    groupId: 'workspace_tools',
    groupLabel: '3D Drawing Tools',
    defaultShortcut: 'b',
    requireModifier: false,
    keywords: 'brush draw stroke tool',
  },
  {
    id: 'wsToolRuler',
    label: 'Ruler & measurement',
    description: 'Cycle straight, right-angle, and angle 3D rulers',
    scope: 'workspace',
    groupId: 'workspace_tools',
    groupLabel: '3D Drawing Tools',
    defaultShortcut: 'r',
    requireModifier: false,
    keywords: 'ruler measure mm distance dimension tool',
  },
  {
    id: 'wsToolShape',
    label: 'Shape callout tool',
    description: 'Cycle line, arrow, circle, and rectangle callouts',
    scope: 'workspace',
    groupId: 'workspace_tools',
    groupLabel: '3D Drawing Tools',
    defaultShortcut: 'u',
    requireModifier: false,
    keywords: 'shape arrow rectangle circle geometry tool',
  },
  {
    id: 'wsToolEraser',
    label: 'Eraser tool',
    description: 'Remove individual device-local surface marks',
    scope: 'workspace',
    groupId: 'workspace_tools',
    groupLabel: '3D Drawing Tools',
    defaultShortcut: 'e',
    requireModifier: false,
    keywords: 'eraser delete remove mark tool',
  },
  {
    id: 'wsToolWallFill',
    label: 'Wall fill tint',
    description: 'Tint an entire wall face for quick visual review',
    scope: 'workspace',
    groupId: 'workspace_tools',
    groupLabel: '3D Drawing Tools',
    defaultShortcut: 'g',
    requireModifier: false,
    keywords: 'fill bucket wall tint color tool',
  },

  // ── General & Navigation ─────────────────────────────────────────────────
  {
    id: 'openSearch',
    label: 'Open project search',
    description: 'Expand navbar search across blueprints, Pins, and modules',
    scope: 'general',
    groupId: 'general',
    groupLabel: 'General & Appearance',
    defaultShortcut: 'mod+k',
    requireModifier: true,
    keywords: 'search command menu find blueprint pin jump',
  },
  {
    id: 'toggleSidebar',
    label: 'Toggle sidebar',
    description: 'Expand or collapse the left contextual project rail',
    scope: 'general',
    groupId: 'general',
    groupLabel: 'General & Appearance',
    defaultShortcut: 'mod+.',
    requireModifier: true,
    keywords: 'sidebar rail collapse expand panel navigation',
  },
  {
    id: 'toggleTheme',
    label: 'Toggle dark / light mode',
    description: 'Switch between VONTA Light and Dark appearance',
    scope: 'general',
    groupId: 'general',
    groupLabel: 'General & Appearance',
    defaultShortcut: 'alt+t',
    requireModifier: true,
    keywords: 'theme dark light night mode appearance color',
  },
  {
    id: 'goOverview',
    label: 'Go to Project Overview',
    description: 'Jump to the active project summary dashboard',
    scope: 'general',
    groupId: 'navigation',
    groupLabel: 'Project Navigation',
    defaultShortcut: 'alt+1',
    requireModifier: true,
    keywords: 'overview dashboard home summary navigate',
  },
  {
    id: 'goWorkspace',
    label: 'Go to 3D Workspace',
    description: 'Open the interactive 3D model and spatial Pin viewer',
    scope: 'general',
    groupId: 'navigation',
    groupLabel: 'Project Navigation',
    defaultShortcut: 'alt+2',
    requireModifier: true,
    keywords: 'workspace 3d spatial model viewport navigate',
  },
  {
    id: 'goPins',
    label: 'Go to Pins & work list',
    description: 'Open the project Pin board and field work register',
    scope: 'general',
    groupId: 'navigation',
    groupLabel: 'Project Navigation',
    defaultShortcut: 'alt+3',
    requireModifier: true,
    keywords: 'pins work tasks kanban issues navigate',
  },
  {
    id: 'goBlueprints',
    label: 'Go to Blueprints',
    description: 'Open the blueprint register and sheet drawings',
    scope: 'general',
    groupId: 'navigation',
    groupLabel: 'Project Navigation',
    defaultShortcut: 'alt+4',
    requireModifier: true,
    keywords: 'blueprints sheets plans drawings a-03 navigate',
  },
  {
    id: 'goSettings',
    label: 'Go to Project Settings',
    description: 'Open project settings and shortcut controls',
    scope: 'general',
    groupId: 'navigation',
    groupLabel: 'Project Navigation',
    defaultShortcut: 'alt+,',
    requireModifier: true,
    keywords: 'settings preferences controls configuration navigate',
  },
];

export const SHORTCUT_DEFINITION_BY_ID: Record<ShortcutActionId, ShortcutDefinition> =
  SHORTCUT_DEFINITIONS.reduce(
    (acc, def) => {
      acc[def.id] = def;
      return acc;
    },
    {} as Record<ShortcutActionId, ShortcutDefinition>
  );

export function createDefaultShortcutMap(): ShortcutMap {
  const map = {} as ShortcutMap;
  for (const def of SHORTCUT_DEFINITIONS) {
    map[def.id] = def.defaultShortcut;
  }
  return map;
}

/** The physical key id for an event: "k", "1", "enter", "meta", "shift"… `null` for non-shortcut keys. */
export function keyId(event: Pick<KeyboardEvent, 'key' | 'code'>): string | null {
  const { code, key } = event;
  if (MODIFIER_KEYS[key]) return MODIFIER_KEYS[key];
  if (/^Key[A-Z]$/.test(code)) return code.slice(3).toLowerCase();
  if (/^Digit\d$/.test(code)) return code.slice(5);
  if (/^Numpad\d$/.test(code)) return code.slice(6);
  if (CODE_KEYS[code]) return CODE_KEYS[code];
  if (/^F\d{1,2}$/.test(key)) return key.toLowerCase();
  if (
    key === 'CapsLock' ||
    key === 'Fn' ||
    key === 'Dead' ||
    key === 'Unidentified' ||
    key === 'Process'
  ) {
    return null;
  }
  return key.length === 1 ? key.toLowerCase() : null;
}

export function splitShortcut(shortcut: string): { mods: Set<Modifier>; key: string } {
  const parts = shortcut
    .toLowerCase()
    .split('+')
    .map((part) => part.trim())
    .filter(Boolean);
  const key = parts.filter((part) => !isModifier(part)).pop() ?? '';
  return { mods: new Set(parts.filter(isModifier)), key };
}

/** One spelling per combination: on a Mac, Command is `mod`; elsewhere, Ctrl is. Modifiers come in fixed order. */
export function normalizeShortcut(shortcut: string, platform: Platform): string {
  const { mods, key } = splitShortcut(shortcut);
  if (platform === 'mac' && mods.delete('meta')) mods.add('mod');
  if (platform === 'other' && mods.delete('ctrl')) mods.add('mod');
  return [...MODIFIER_ORDER.filter((mod) => mods.has(mod)), key].filter(Boolean).join('+');
}

/** Reads a keydown into a shortcut string, or `null` while only modifiers are down. */
export function shortcutFromEvent(
  event: Pick<KeyboardEvent, 'key' | 'code' | 'metaKey' | 'ctrlKey' | 'altKey' | 'shiftKey'>,
  platform: Platform
): string | null {
  const key = keyId(event);
  if (!key || ['meta', 'ctrl', 'alt', 'shift'].includes(key)) return null;
  const mods: string[] = [];
  if (platform === 'mac' ? event.metaKey : event.ctrlKey) mods.push('mod');
  if (platform === 'mac' ? event.ctrlKey : false) mods.push('ctrl');
  if (event.altKey) mods.push('alt');
  if (event.shiftKey) mods.push('shift');
  if (platform === 'other' && event.metaKey) mods.push('meta');
  return normalizeShortcut([...mods, key].join('+'), platform);
}

/** True when a keydown matches this recorded shortcut string. */
export function matchesShortcut(
  event: Pick<KeyboardEvent, 'key' | 'code' | 'metaKey' | 'ctrlKey' | 'altKey' | 'shiftKey'>,
  shortcut: string | null | undefined,
  platform: Platform
): boolean {
  if (!shortcut) return false;
  const pressed = shortcutFromEvent(event, platform);
  return !!pressed && pressed === normalizeShortcut(shortcut, platform);
}

const MAC_KEYS: Record<string, [string, string]> = {
  enter: ['↩', 'Return'],
  backspace: ['⌫', 'Delete'],
  delete: ['⌦', 'Forward delete'],
  tab: ['⇥', 'Tab'],
  escape: ['esc', 'Escape'],
};

const SHARED_KEYS: Record<string, [string, string]> = {
  space: ['Space', 'Space'],
  enter: ['Enter', 'Enter'],
  escape: ['Esc', 'Escape'],
  backspace: ['Backspace', 'Backspace'],
  delete: ['Del', 'Delete'],
  tab: ['Tab', 'Tab'],
  up: ['↑', 'Up arrow'],
  down: ['↓', 'Down arrow'],
  left: ['←', 'Left arrow'],
  right: ['→', 'Right arrow'],
  home: ['Home', 'Home'],
  end: ['End', 'End'],
  pageup: ['PgUp', 'Page up'],
  pagedown: ['PgDn', 'Page down'],
  ',': [',', 'Comma'],
  '.': ['.', 'Period'],
  '/': ['/', 'Slash'],
  ';': [';', 'Semicolon'],
  "'": ["'", 'Quote'],
  '[': ['[', 'Left bracket'],
  ']': [']', 'Right bracket'],
  '\\': ['\\', 'Backslash'],
  '-': ['-', 'Minus'],
  '=': ['=', 'Equals'],
  '`': ['`', 'Backtick'],
};

/** Key caps for a shortcut in platform order: ⌃ ⌥ ⇧ ⌘ on Mac, Ctrl Alt Shift Win elsewhere. */
export function shortcutTokens(shortcut: string, platform: Platform): ShortcutToken[] {
  const { mods, key } = splitShortcut(normalizeShortcut(shortcut, platform));
  const tokens: ShortcutToken[] = [];
  if (platform === 'mac') {
    if (mods.has('ctrl')) tokens.push({ label: '⌃', id: 'ctrl', spoken: 'Control' });
    if (mods.has('alt')) tokens.push({ label: '⌥', id: 'alt', spoken: 'Option' });
    if (mods.has('shift')) tokens.push({ label: '⇧', id: 'shift', spoken: 'Shift' });
    if (mods.has('mod') || mods.has('meta')) tokens.push({ label: '⌘', id: 'meta', spoken: 'Command' });
  } else {
    if (mods.has('mod') || mods.has('ctrl')) tokens.push({ label: 'Ctrl', id: 'ctrl', spoken: 'Control' });
    if (mods.has('alt')) tokens.push({ label: 'Alt', id: 'alt', spoken: 'Alt' });
    if (mods.has('shift')) tokens.push({ label: 'Shift', id: 'shift', spoken: 'Shift' });
    if (mods.has('meta')) tokens.push({ label: 'Win', id: 'meta', spoken: 'Windows' });
  }
  if (key) {
    const named = (platform === 'mac' ? MAC_KEYS[key] : undefined) ?? SHARED_KEYS[key];
    tokens.push(
      named
        ? { label: named[0], id: key, spoken: named[1] }
        : { label: key.toUpperCase(), id: key, spoken: key.toUpperCase() }
    );
  }
  return tokens;
}

/** "⌘⇧K" on Mac, "Ctrl+Shift+K" elsewhere, plus a spoken form for assistive technology. */
export function formatShortcut(shortcut: string, platform: Platform): { text: string; spoken: string } {
  const tokens = shortcutTokens(shortcut, platform);
  return {
    text: tokens.map((token) => token.label).join(platform === 'mac' ? '' : '+'),
    spoken: tokens.map((token) => token.spoken).join(' '),
  };
}

/**
 * Applies a single shortcut update, optionally unbinding another action when the user
 * chose "Use anyway" on a conflict.
 */
export function applyShortcutUpdate(
  current: ShortcutMap,
  actionId: ShortcutActionId,
  nextShortcut: string | null,
  platform: Platform,
  replacedLabel?: string
): ShortcutMap {
  const updated: ShortcutMap = { ...current };
  const normalizedNext = nextShortcut ? normalizeShortcut(nextShortcut, platform) : null;

  if (replacedLabel && normalizedNext) {
    for (const def of SHORTCUT_DEFINITIONS) {
      if (def.id === actionId) continue;
      const existing = updated[def.id];
      if (
        def.label === replacedLabel &&
        existing &&
        normalizeShortcut(existing, platform) === normalizedNext
      ) {
        updated[def.id] = null;
      }
    }
  }

  updated[actionId] = normalizedNext;
  return updated;
}

export const SHORTCUTS_STORAGE_KEY = 'vonta.controls.shortcuts.v1';

export function deserializeShortcutMap(raw: string | null): ShortcutMap {
  const base = createDefaultShortcutMap();
  if (!raw) return base;
  try {
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (!parsed || typeof parsed !== 'object') return base;
    for (const def of SHORTCUT_DEFINITIONS) {
      if (Object.prototype.hasOwnProperty.call(parsed, def.id)) {
        const val = parsed[def.id];
        if (val === null) {
          base[def.id] = null;
        } else if (typeof val === 'string' && val.trim()) {
          base[def.id] = val.trim();
        }
      }
    }
  } catch {
    return base;
  }
  return base;
}

export function resolveProjectBaseFromPathname(pathname: string): string | null {
  const demoMatch = pathname.match(/^(\/demo\/projects\/[^/]+)/);
  if (demoMatch) return demoMatch[1];
  const liveMatch = pathname.match(/^(\/projects\/[^/]+)/);
  if (liveMatch && liveMatch[1] !== '/projects/new') return liveMatch[1];
  return null;
}
