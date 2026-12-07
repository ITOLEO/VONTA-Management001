import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useLayoutShell } from './LayoutShellContext';
import { useToast } from './ToastContext';
import { isTextEntryTarget } from '../domain/workspaceMath';
import {
  applyThemeChoice,
  getToggledTheme,
  readStoredTheme,
  resolveThemeChoice,
} from '../utils/themePreference';
import {
  applyShortcutUpdate,
  createDefaultShortcutMap,
  deserializeShortcutMap,
  formatShortcut,
  matchesShortcut,
  resolveProjectBaseFromPathname,
  SHORTCUT_DEFINITION_BY_ID,
  SHORTCUT_DEFINITIONS,
  SHORTCUTS_STORAGE_KEY,
  type Platform,
  type ShortcutActionId,
  type ShortcutBinding,
  type ShortcutMap,
  type ShortcutScope,
} from '../utils/shortcutRegistry';

const PLATFORM_STORAGE_KEY = 'vonta.controls.platform.v1';

function detectInitialPlatform(): Platform {
  if (typeof window !== 'undefined') {
    try {
      const stored = window.localStorage.getItem(PLATFORM_STORAGE_KEY);
      if (stored === 'mac' || stored === 'other') return stored;
    } catch {
      // Ignore storage read failure
    }
  }
  if (typeof navigator === 'undefined') return 'other';
  const hint =
    (navigator as Navigator & { userAgentData?: { platform?: string } }).userAgentData?.platform ??
    navigator.platform ??
    navigator.userAgent;
  return /mac|iphone|ipad|ipod/i.test(hint) ? 'mac' : 'other';
}

function loadStoredShortcuts(): ShortcutMap {
  if (typeof window === 'undefined') return createDefaultShortcutMap();
  try {
    return deserializeShortcutMap(window.localStorage.getItem(SHORTCUTS_STORAGE_KEY));
  } catch {
    return createDefaultShortcutMap();
  }
}

export interface ShortcutsContextValue {
  shortcuts: ShortcutMap;
  platform: Platform;
  setPlatform: (next: Platform) => void;
  updateShortcut: (
    actionId: ShortcutActionId,
    nextShortcut: string | null,
    replaced?: ShortcutBinding
  ) => void;
  resetScope: (scope: ShortcutScope) => void;
  resetAll: () => void;
  matchesAction: (
    event: Pick<KeyboardEvent, 'key' | 'code' | 'metaKey' | 'ctrlKey' | 'altKey' | 'shiftKey'>,
    actionId: ShortcutActionId
  ) => boolean;
  getShortcutLabel: (actionId: ShortcutActionId) => string;
  getBindingsExcluding: (actionId: ShortcutActionId) => ShortcutBinding[];
}

const ShortcutsContext = createContext<ShortcutsContextValue | null>(null);

export function isRecordingShortcutActive(): boolean {
  if (typeof document === 'undefined') return false;
  return Boolean(document.querySelector('[data-vonta-recording-shortcut="true"]'));
}

export function ShortcutsProvider({ children }: { children: React.ReactNode }) {
  const [shortcuts, setShortcuts] = useState<ShortcutMap>(() => loadStoredShortcuts());
  const [platform, setPlatformState] = useState<Platform>(() => detectInitialPlatform());

  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      window.localStorage.setItem(SHORTCUTS_STORAGE_KEY, JSON.stringify(shortcuts));
    } catch {
      // Ignore storage write failure
    }
  }, [shortcuts]);

  const setPlatform = useCallback((next: Platform) => {
    setPlatformState(next);
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(PLATFORM_STORAGE_KEY, next);
      } catch {
        // Ignore storage write failure
      }
    }
  }, []);

  const updateShortcut = useCallback(
    (actionId: ShortcutActionId, nextShortcut: string | null, replaced?: ShortcutBinding) => {
      setShortcuts((prev) =>
        applyShortcutUpdate(prev, actionId, nextShortcut, platform, replaced?.label)
      );
    },
    [platform]
  );

  const resetScope = useCallback((scope: ShortcutScope) => {
    setShortcuts((prev) => {
      const next: ShortcutMap = { ...prev };
      for (const def of SHORTCUT_DEFINITIONS) {
        if (def.scope === scope) {
          next[def.id] = def.defaultShortcut;
        }
      }
      return next;
    });
  }, []);

  const resetAll = useCallback(() => {
    setShortcuts(createDefaultShortcutMap());
  }, []);

  const matchesAction = useCallback(
    (
      event: Pick<KeyboardEvent, 'key' | 'code' | 'metaKey' | 'ctrlKey' | 'altKey' | 'shiftKey'>,
      actionId: ShortcutActionId
    ) => {
      const bound = shortcuts[actionId];
      if (!bound) return false;
      // Match against the active display platform, and also accept native OS modifier mapping
      if (matchesShortcut(event, bound, platform)) return true;
      const altPlatform: Platform = platform === 'mac' ? 'other' : 'mac';
      return matchesShortcut(event, bound, altPlatform);
    },
    [shortcuts, platform]
  );

  const getShortcutLabel = useCallback(
    (actionId: ShortcutActionId) => {
      const bound = shortcuts[actionId];
      if (!bound) return '';
      return formatShortcut(bound, platform).text;
    },
    [shortcuts, platform]
  );

  const getBindingsExcluding = useCallback(
    (actionId: ShortcutActionId): ShortcutBinding[] => {
      const list: ShortcutBinding[] = [];
      for (const def of SHORTCUT_DEFINITIONS) {
        if (def.id === actionId) continue;
        const bound = shortcuts[def.id];
        if (bound) {
          list.push({ shortcut: bound, label: def.label });
        }
      }
      return list;
    },
    [shortcuts]
  );

  const value = useMemo<ShortcutsContextValue>(
    () => ({
      shortcuts,
      platform,
      setPlatform,
      updateShortcut,
      resetScope,
      resetAll,
      matchesAction,
      getShortcutLabel,
      getBindingsExcluding,
    }),
    [
      shortcuts,
      platform,
      setPlatform,
      updateShortcut,
      resetScope,
      resetAll,
      matchesAction,
      getShortcutLabel,
      getBindingsExcluding,
    ]
  );

  return <ShortcutsContext.Provider value={value}>{children}</ShortcutsContext.Provider>;
}

export function useShortcuts(): ShortcutsContextValue {
  const ctx = useContext(ShortcutsContext);
  if (!ctx) {
    throw new Error('useShortcuts must be used within ShortcutsProvider');
  }
  return ctx;
}

/**
 * Executes global navigation, sidebar, and theme shortcuts configured by the user
 * across the entire VONTA application.
 */
export function GlobalShortcutExecutor() {
  const navigate = useNavigate();
  const location = useLocation();
  const { toggleRailExpanded } = useLayoutShell();
  const { showToast } = useToast();
  const { matchesAction } = useShortcuts();

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented) return;
      if (isRecordingShortcutActive()) return;
      if (isTextEntryTarget(event.target)) return;
      if (document.querySelector('[role="dialog"][aria-modal="true"]')) return;

      if (matchesAction(event, 'toggleSidebar')) {
        event.preventDefault();
        toggleRailExpanded();
        return;
      }

      if (matchesAction(event, 'toggleTheme')) {
        event.preventDefault();
        const currentResolved = resolveThemeChoice(readStoredTheme());
        const nextTheme = getToggledTheme(currentResolved);
        applyThemeChoice(nextTheme);
        showToast({
          title: nextTheme === 'dark' ? 'Dark mode enabled' : 'Light mode enabled',
          description: `Switched via ${SHORTCUT_DEFINITION_BY_ID.toggleTheme.label} shortcut.`,
          tone: 'info',
        });
        return;
      }

      const projectBase = resolveProjectBaseFromPathname(location.pathname);
      const fallbackBase = location.pathname.startsWith('/demo')
        ? '/demo/projects/paviliun-kerja'
        : null;
      const targetBase = projectBase ?? fallbackBase;
      if (!targetBase) return;

      if (matchesAction(event, 'goOverview')) {
        event.preventDefault();
        navigate(targetBase);
        return;
      }
      if (matchesAction(event, 'goWorkspace')) {
        event.preventDefault();
        navigate(`${targetBase}/spatial`);
        return;
      }
      if (matchesAction(event, 'goPins')) {
        event.preventDefault();
        navigate(`${targetBase}/pin`);
        return;
      }
      if (matchesAction(event, 'goBlueprints')) {
        event.preventDefault();
        navigate(`${targetBase}/blueprints`);
        return;
      }
      if (matchesAction(event, 'goSettings')) {
        event.preventDefault();
        navigate(`${targetBase}/settings`);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [location.pathname, matchesAction, navigate, showToast, toggleRailExpanded]);

  return null;
}
