import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Compass,
  FileText,
  HelpCircle,
  MapPin,
  MoreVertical,
  Plug,
} from 'lucide-react';
import type { ProjectRouteHelpers } from '../utils/projectRoutes';
import {
  runProjectSearch,
  type ProjectSearchResultItem,
  type ProjectSearchSources,
} from '../utils/projectSearch';
import { Button } from './Button';
import {
  ExpandingSearch,
  type ExpandingSearchGroup,
  type ExpandingSearchItem,
} from './ExpandingSearch';
import { Popover, PopoverAnchor, PopoverClose, PopoverContent } from './Popover';
import { isRecordingShortcutActive, useShortcuts } from '../context/ShortcutsContext';

type ActiveHeaderAction = 'search' | 'help' | 'overflow' | null;

export interface ProjectHeaderActionsProps {
  projectName: string;
  routes: ProjectRouteHelpers;
  searchSources: ProjectSearchSources;
  externalCloseSignal?: number;
  onAnyActionOpen?: () => void;
}

export const ProjectHeaderActions: React.FC<ProjectHeaderActionsProps> = ({
  projectName,
  routes,
  searchSources,
  externalCloseSignal = 0,
  onAnyActionOpen,
}) => {
  const navigate = useNavigate();
  const { matchesAction, getShortcutLabel } = useShortcuts();
  const [activeAction, setActiveAction] = useState<ActiveHeaderAction>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const searchShortcutLabel = getShortcutLabel('openSearch');

  const rootRef = useRef<HTMLDivElement | null>(null);
  const helpBtnRef = useRef<HTMLButtonElement | null>(null);
  const overflowBtnRef = useRef<HTMLButtonElement | null>(null);
  const lastOpenerRef = useRef<HTMLElement | null>(null);
  const overflowMenuRef = useRef<HTMLDivElement | null>(null);

  const projectScopeKey = searchSources.projectScopeKey;

  useEffect(() => {
    setSearchQuery('');
    setActiveAction(null);
  }, [projectScopeKey]);

  useEffect(() => {
    if (externalCloseSignal > 0) {
      setActiveAction(null);
    }
  }, [externalCloseSignal]);

  const closeActiveAction = useCallback((restoreFocus: boolean) => {
    setActiveAction((prev) => {
      if (!prev) return null;
      return null;
    });
    if (restoreFocus) {
      const target = lastOpenerRef.current;
      window.requestAnimationFrame(() => {
        if (target && target.isConnected) {
          target.focus({ preventScroll: true });
        }
      });
    }
  }, []);

  const openAction = useCallback(
    (next: Exclude<ActiveHeaderAction, null>, opener?: HTMLElement | null) => {
      onAnyActionOpen?.();
      setActiveAction((prev) => {
        if (prev === next) {
          if (opener && opener.isConnected) {
            window.requestAnimationFrame(() => opener.focus({ preventScroll: true }));
          }
          return null;
        }
        lastOpenerRef.current =
          opener ??
          (document.activeElement instanceof HTMLElement ? document.activeElement : null);
        return next;
      });
    },
    [onAnyActionOpen]
  );

  // Global user-configurable shortcut for Project Search (default Ctrl+K / Cmd+K)
  useEffect(() => {
    const onGlobalKeyDown = (e: KeyboardEvent) => {
      if (isRecordingShortcutActive()) return;
      if (matchesAction(e, 'openSearch')) {
        e.preventDefault();
        onAnyActionOpen?.();
        setActiveAction((prev) => (prev === 'search' ? null : 'search'));
      }
    };
    window.addEventListener('keydown', onGlobalKeyDown);
    return () => window.removeEventListener('keydown', onGlobalKeyDown);
  }, [matchesAction, onAnyActionOpen]);

  // Focus entry + Escape & outside click handling for overflow menu
  useEffect(() => {
    if (activeAction !== 'overflow') return;

    const raf = window.requestAnimationFrame(() => {
      overflowMenuRef.current?.querySelector<HTMLButtonElement>('[role="menuitem"]')?.focus({
        preventScroll: true,
      });
    });

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        closeActiveAction(true);
      }
    };

    const onPointerDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (rootRef.current && !rootRef.current.contains(target)) {
        closeActiveAction(false);
      }
    };

    window.addEventListener('keydown', onKeyDown, true);
    window.addEventListener('mousedown', onPointerDown);
    return () => {
      window.cancelAnimationFrame(raf);
      window.removeEventListener('keydown', onKeyDown, true);
      window.removeEventListener('mousedown', onPointerDown);
    };
  }, [activeAction, closeActiveAction]);

  const searchResult = useMemo(
    () => runProjectSearch(searchSources, searchQuery),
    [searchSources, searchQuery]
  );

  const searchItemsById = useMemo(
    () => new Map<string, ProjectSearchResultItem>(searchResult.flatItems.map((i) => [i.id, i])),
    [searchResult.flatItems]
  );

  const expandingGroups = useMemo<ExpandingSearchGroup[]>(() => {
    const groupIcon = (groupId: ProjectSearchResultItem['groupId']) => {
      if (groupId === 'blueprints') return <FileText className="h-3.5 w-3.5" aria-hidden="true" />;
      if (groupId === 'pins') return <MapPin className="h-3.5 w-3.5" aria-hidden="true" />;
      return <Compass className="h-3.5 w-3.5" aria-hidden="true" />;
    };

    return searchResult.groups.map((group) => ({
      id: group.id,
      label: group.label,
      items: group.items.map((item) => ({
        id: item.id,
        title: item.title,
        subtitle: item.subtitle,
        badge: item.badge,
        icon: groupIcon(group.id),
      })),
    }));
  }, [searchResult.groups]);

  const handleSelectSearchItem = useCallback(
    (item: ExpandingSearchItem) => {
      const target = searchItemsById.get(item.id);
      setActiveAction(null);
      setSearchQuery('');
      if (target) {
        navigate(target.to);
      }
    },
    [navigate, searchItemsById]
  );

  const renderTooltip = (text: string, suppressed: boolean) =>
    suppressed ? null : (
      <span
        role="tooltip"
        className="pointer-events-none absolute left-1/2 top-[calc(100%+6px)] z-50 -translate-x-1/2 whitespace-nowrap rounded-full border border-[#1B2A4A]/15 bg-[#1B2A4A] px-2.5 py-1 text-[11.5px] leading-[15px] font-medium text-white opacity-0 shadow-md transition-opacity duration-100 group-hover:opacity-100 group-focus-visible:opacity-100"
      >
        {text}
      </span>
    );

  const iconBtnClass = (active: boolean) =>
    `group relative inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B63CE] ${
      active
        ? 'bg-[#FFF3EB] text-[#A64011]'
        : 'text-[#4F5C67] hover:bg-[#F4F3EF] hover:text-[#1B2A4A]'
    }`;

  return (
    <div ref={rootRef} className="relative flex shrink-0 items-center gap-0.5 sm:gap-1">
      <Link
        to={routes.modulePath('integrations')}
        aria-label="Project integrations"
        title="Project integrations"
        className="inline-flex h-8 w-8 items-center justify-center rounded-full text-[#4F5C67] hover:bg-[#F4F3EF] hover:text-[#1B2A4A]"
      >
        <Plug size={16} />
      </Link>

      {/* Morphing ExpandingSearch pill + unfolding grouped results panel (Click or Ctrl/Cmd+K) */}
      <ExpandingSearch
        open={activeAction === 'search'}
        onOpenChange={(next) => {
          if (next) {
            onAnyActionOpen?.();
            setActiveAction('search');
          } else {
            setActiveAction((prev) => (prev === 'search' ? null : prev));
          }
        }}
        query={searchQuery}
        onQueryChange={setSearchQuery}
        groups={expandingGroups}
        onSelect={handleSelectSearchItem}
        placeholder={`Search ${projectName}…`}
        triggerLabel={
          searchShortcutLabel ? `Search project (${searchShortcutLabel})` : 'Search project'
        }
        emptyTitle={`No matches for “${searchResult.query}” in ${projectName}.`}
        emptyHint="Try a project section, blueprint code, or Pin ID."
        footerLeft={`Scope: ${projectName}`}
        footerRight="↑↓ Select · Enter Open · Esc Close"
        notice={
          searchResult.missingSources.length > 0 ? (
            <div
              data-testid="header-search-missing-sources"
              className="rounded-xl border border-[#D9DEE2] bg-[#FAF9F6] px-3 py-2 text-[12px] leading-[16px] text-[#4F5C67]"
            >
              Some project records are not loaded yet ({searchResult.missingSources.join(', ')}).
              Showing available sources.
            </div>
          ) : undefined
        }
        expandedWidth={360}
        align="right"
        triggerTestId="header-action-search"
        inputTestId="header-search-input"
        panelTestId="header-search-dialog"
      />

      {/* Help button (xl+) */}
      <div className="relative hidden xl:block">
        <button
          ref={helpBtnRef}
          type="button"
          onClick={() => openAction('help', helpBtnRef.current)}
          aria-expanded={activeAction === 'help'}
          aria-haspopup="dialog"
          aria-label="Help"
          data-testid="header-action-help"
          className={iconBtnClass(activeAction === 'help')}
        >
          <HelpCircle className="h-4 w-4" aria-hidden="true" />
          {renderTooltip('Help', activeAction === 'help')}
        </button>
      </div>

      {/* Overflow on < xl */}
      <div className="relative xl:hidden">
        <button
          ref={overflowBtnRef}
          type="button"
          onClick={() => openAction('overflow', overflowBtnRef.current)}
          aria-expanded={activeAction === 'overflow'}
          aria-haspopup="menu"
          aria-label="More project actions"
          data-testid="header-actions-overflow-trigger"
          className={iconBtnClass(activeAction === 'overflow')}
        >
          <MoreVertical className="h-4 w-4" aria-hidden="true" />
          {renderTooltip('More actions', activeAction === 'overflow')}
        </button>

        {activeAction === 'overflow' && (
          <div
            ref={overflowMenuRef}
            role="menu"
            aria-label="More project actions"
            data-testid="header-actions-overflow-menu"
            className="fixed right-3 top-[64px] z-50 w-52 rounded-2xl border border-[#D9DEE2] bg-white p-1.5 shadow-xl"
          >
            <button
              type="button"
              role="menuitem"
              data-testid="header-overflow-help"
              onClick={() => {
                lastOpenerRef.current = overflowBtnRef.current;
                setActiveAction('help');
              }}
              className="flex min-h-[40px] w-full items-center gap-2.5 rounded-xl px-3 py-1.5 text-left text-[14px] font-medium text-[#1B2A4A] hover:bg-[#F4F3EF]"
            >
              <HelpCircle className="h-4 w-4 text-[#4F5C67]" aria-hidden="true" />
              <span>Help</span>
            </button>
          </div>
        )}
      </div>

      {/* Help Popover anchored to header actions bar */}
      <Popover
        open={activeAction === 'help'}
        onOpenChange={(next) => {
          if (!next) closeActiveAction(true);
        }}
      >
        <PopoverAnchor virtualRef={rootRef as React.RefObject<HTMLElement>} />
        <PopoverContent
          side="bottom"
          align="end"
          sideOffset={8}
          testId="header-help-popup"
          title="Project help"
          description={`Controls available in ${projectName}`}
          className="!max-w-[min(356px,calc(100vw-24px))]"
        >
          <dl className="mt-3 space-y-2 border-t border-[#D9DEE2] pt-3 text-[13px] leading-[18px]">
            <div className="flex items-start justify-between gap-3">
              <dt className="font-medium text-[#1B2A4A]">Project search</dt>
              <dd className="text-right text-[#4F5C67]">
                {searchShortcutLabel ? `Press ${searchShortcutLabel}` : 'Unassigned'}
              </dd>
            </div>
            <div className="flex items-start justify-between gap-3">
              <dt className="font-medium text-[#1B2A4A]">Sidebar modes</dt>
              <dd className="text-right text-[#4F5C67]">Sidebar control at rail footer</dd>
            </div>
            <div className="flex items-start justify-between gap-3">
              <dt className="font-medium text-[#1B2A4A]">Dismiss panels</dt>
              <dd className="text-right text-[#4F5C67]">Press Escape</dd>
            </div>
          </dl>

          <div className="mt-3 border-t border-[#D9DEE2] pt-3">
            <div className="text-[11.5px] font-semibold tracking-wide text-[#4F5C67] uppercase">
              Quick links
            </div>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {[
                { label: 'Overview', to: routes.overviewPath },
                { label: 'Workspace', to: routes.workspacePath },
                { label: 'Blueprints', to: routes.blueprintManagementPath },
                { label: 'PIN', to: routes.pinListPath },
                { label: 'Settings', to: routes.settingsPath },
              ].map((link) => (
                <Link
                  key={link.to}
                  to={link.to}
                  onClick={() => closeActiveAction(false)}
                  className="rounded-full border border-[#D9DEE2] px-3 py-1 text-[12px] font-medium text-[#1B2A4A] transition-colors hover:bg-[#F4F3EF]"
                >
                  {link.label}
                </Link>
              ))}
            </div>
          </div>

          <div className="mt-3.5">
            <PopoverClose asChild>
              <Button variant="secondary" size="sm" className="w-full">
                Got it
              </Button>
            </PopoverClose>
          </div>
        </PopoverContent>
      </Popover>
    </div>
  );
};
