import { useMemo, useState } from 'react';
import { Keyboard, RotateCcw } from 'lucide-react';
import { useShortcuts } from '../context/ShortcutsContext';
import { useToast } from '../context/ToastContext';
import {
  SHORTCUT_DEFINITIONS,
  type Platform,
  type ShortcutActionId,
  type ShortcutScope,
} from '../utils/shortcutRegistry';
import {
  ShortcutKeys,
  ShortcutList,
  ShortcutRecorder,
  usePressedKeys,
  type ShortcutListGroup,
} from './ShortcutRecorder';

export interface ControlsSettingsPanelProps {
  scope: ShortcutScope;
}

export function ControlsSettingsPanel({ scope }: ControlsSettingsPanelProps) {
  const {
    shortcuts,
    platform,
    setPlatform,
    updateShortcut,
    resetScope,
    getBindingsExcluding,
  } = useShortcuts();
  const { showToast } = useToast();
  const held = usePressedKeys(true);
  const [groupFilter, setGroupFilter] = useState<'all' | 'primary' | 'secondary'>('all');

  const scopeDefinitions = useMemo(
    () => SHORTCUT_DEFINITIONS.filter((def) => def.scope === scope),
    [scope]
  );

  const visibleRecorderDefs = useMemo(() => {
    if (groupFilter === 'all') return scopeDefinitions;
    if (scope === 'workspace') {
      return scopeDefinitions.filter((def) =>
        groupFilter === 'primary'
          ? def.groupId === 'workspace_viewport'
          : def.groupId === 'workspace_tools'
      );
    }
    return scopeDefinitions.filter((def) =>
      groupFilter === 'primary' ? def.groupId === 'general' : def.groupId === 'navigation'
    );
  }, [groupFilter, scope, scopeDefinitions]);

  // Build grouped cheatsheet for the right column showing ALL active shortcuts with active scope first
  const cheatsheetGroups = useMemo<ShortcutListGroup[]>(() => {
    const order =
      scope === 'workspace'
        ? (['workspace_viewport', 'workspace_tools', 'general', 'navigation'] as const)
        : (['general', 'navigation', 'workspace_viewport', 'workspace_tools'] as const);

    const groups: ShortcutListGroup[] = [];
    for (const groupId of order) {
      const defs = SHORTCUT_DEFINITIONS.filter((d) => d.groupId === groupId);
      const items = defs
        .map((def) => {
          const bound = shortcuts[def.id];
          if (!bound) return null;
          return {
            label: def.label,
            shortcut: bound,
            keywords: def.keywords,
          };
        })
        .filter((item): item is NonNullable<typeof item> => Boolean(item));
      if (items.length > 0) {
        groups.push({
          label: defs[0]!.groupLabel,
          items,
        });
      }
    }
    return groups;
  }, [scope, shortcuts]);

  const modifiedCount = useMemo(
    () => scopeDefinitions.filter((def) => shortcuts[def.id] !== def.defaultShortcut).length,
    [scopeDefinitions, shortcuts]
  );

  const featuredActionId: ShortcutActionId = scope === 'workspace' ? 'wsAddPin' : 'openSearch';
  const featuredShortcut = shortcuts[featuredActionId];
  const featuredCopy =
    scope === 'workspace'
      ? 'inside 3D Workspace to toggle Add surface Pin'
      : 'anywhere in a project to open search';

  const headingTitle =
    scope === 'workspace' ? '3D Workspace Shortcuts' : 'Navigation & General Shortcuts';
  const headingSubtitle =
    scope === 'workspace'
      ? 'Customize camera, Pin creation, layer pickers, and 3D surface drawing tool keys. Changes apply live in every 3D Workspace.'
      : 'Customize search, sidebar toggle, theme switch, and quick project route navigation across VONTA.';

  const primaryChipLabel = scope === 'workspace' ? 'Viewport & Pins' : 'General & Theme';
  const secondaryChipLabel = scope === 'workspace' ? '3D Drawing Tools' : 'Project Navigation';

  const handleResetScope = () => {
    resetScope(scope);
    showToast({
      title: 'Shortcuts restored',
      description:
        scope === 'workspace'
          ? 'All 3D Workspace shortcuts returned to VONTA defaults.'
          : 'All Navigation & General shortcuts returned to VONTA defaults.',
      tone: 'success',
    });
  };

  return (
    <div className="mx-auto w-full max-w-[1080px]" data-testid={`controls-panel-${scope}`}>
      <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 text-[12px] font-semibold tracking-wide text-[#A64011] uppercase">
            <Keyboard className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Controls · {scope === 'workspace' ? 'Workspace' : 'Navigation & General'}</span>
          </div>
          <h1 className="vonta-page-title mt-1 text-[#1B2A4A]">{headingTitle}</h1>
          <p className="mt-1 max-w-2xl text-[14px] leading-[20px] text-[#4F5C67]">
            {headingSubtitle}
          </p>
        </div>

        <button
          type="button"
          onClick={handleResetScope}
          disabled={modifiedCount === 0}
          data-testid="controls-reset-scope"
          className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-[#D9DEE2] bg-white px-3.5 text-[13px] font-medium text-[#1B2A4A] transition-colors hover:bg-[#F4F3EF] disabled:cursor-not-allowed disabled:opacity-45"
        >
          <RotateCcw className="h-3.5 w-3.5 text-[#A64011]" aria-hidden="true" />
          <span>
            Reset defaults{modifiedCount > 0 ? ` (${modifiedCount})` : ''}
          </span>
        </button>
      </div>

      {/* Main split card matching the reference architecture with VONTA Light & Dark palette */}
      <section
        aria-label={headingTitle}
        className="overflow-hidden rounded-3xl border border-[#D9DEE2] bg-white shadow-sm"
      >
        <div className="grid grid-cols-1 divide-y divide-[#D9DEE2] lg:grid-cols-[minmax(0,1fr)_minmax(0,1.08fr)] lg:divide-x lg:divide-y-0">
          {/* Left column: Shortcuts header + Mac/Windows toggle + Recorders + Live press hint */}
          <div className="flex flex-col p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-[18px] leading-[24px] font-semibold text-[#1B2A4A]">
                Shortcuts
              </h2>

              <div
                role="group"
                aria-label="Keyboard layout preview"
                className="inline-flex rounded-xl border border-[#D9DEE2] bg-[#F4F3EF] p-0.5"
              >
                {(
                  [
                    { id: 'mac', label: 'Mac' },
                    { id: 'other', label: 'Windows' },
                  ] as ReadonlyArray<{ id: Platform; label: string }>
                ).map((opt) => {
                  const active = platform === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      aria-pressed={active}
                      data-testid={`controls-platform-${opt.id}`}
                      onClick={() => setPlatform(opt.id)}
                      className={`rounded-[10px] px-3 py-1 text-[12.5px] font-semibold transition-all ${
                        active
                          ? 'bg-white text-[#1B2A4A] shadow-xs'
                          : 'text-[#4F5C67] hover:text-[#1B2A4A]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Sub-group filter chips to keep the recorder column tidy and scannable */}
            <div className="mt-4 flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: 'all', label: `All (${scopeDefinitions.length})` },
                  { id: 'primary', label: primaryChipLabel },
                  { id: 'secondary', label: secondaryChipLabel },
                ] as const
              ).map((chip) => {
                const active = groupFilter === chip.id;
                return (
                  <button
                    key={chip.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setGroupFilter(chip.id)}
                    className={`rounded-full border px-2.5 py-1 text-[12px] font-medium transition-colors ${
                      active
                        ? 'border-[#D4652F]/45 bg-[#FFF3EB] text-[#A64011]'
                        : 'border-[#D9DEE2] bg-white text-[#4F5C67] hover:bg-[#F4F3EF] hover:text-[#1B2A4A]'
                    }`}
                  >
                    {chip.label}
                  </button>
                );
              })}
            </div>

            <div className="mt-5 space-y-4">
              {visibleRecorderDefs.map((def) => (
                <ShortcutRecorder
                  key={def.id}
                  label={def.label}
                  description={def.description}
                  value={shortcuts[def.id]}
                  defaultValue={def.defaultShortcut}
                  resetValue={def.defaultShortcut}
                  requireModifier={def.requireModifier}
                  warnReserved={def.warnReserved ?? true}
                  platform={platform}
                  bindings={getBindingsExcluding(def.id)}
                  testId={`shortcut-recorder-${def.id}`}
                  onValueChange={(next, { replaced }) => {
                    updateShortcut(def.id, next, replaced);
                  }}
                />
              ))}
            </div>

            {/* Live interactive try-it hint matching the reference card */}
            {featuredShortcut && (
              <div className="mt-6 rounded-2xl border border-[#D9DEE2] bg-[#FAF9F6] px-4 py-3 text-[13px] leading-[22px] text-[#4F5C67]">
                <span>Press </span>
                <ShortcutKeys
                  shortcut={featuredShortcut}
                  platform={platform}
                  pressed={held}
                  size="sm"
                  className="mx-1"
                />
                <span> {featuredCopy}</span>
              </div>
            )}
          </div>

          {/* Right column: Searchable, grouped live ShortcutList cheatsheet */}
          <div className="p-6">
            <ShortcutList
              groups={cheatsheetGroups}
              platform={platform}
              label="Active keyboard shortcuts"
              searchPlaceholder="Search shortcuts"
            />
          </div>
        </div>
      </section>
    </div>
  );
}

export default ControlsSettingsPanel;
