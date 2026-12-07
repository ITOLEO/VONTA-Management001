import { useMemo, useState } from 'react';
import { Link, useLocation, useParams, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Download,
  FileImage,
  Info,
  KeyRound,
  Palette,
  RotateCcw,
  Settings2,
} from 'lucide-react';
import { useDemo } from '../context/DemoContext';
import { useToast } from '../context/ToastContext';
import { ProjectNavbar } from '../components/ProjectNavbar';
import { ContextualRail } from '../components/ContextualRail';
import { BlueprintPreview, type BlueprintSourceItem } from '../components/BlueprintPreview';
import { ColorPickerControl } from '../components/ColorPickerControl';
import { Button } from '../components/Button';
import { Breadcrumb } from '../components/Breadcrumb';
import { DropdownMenu } from '../components/DropdownMenu';
import {
  SettingsSubNavbar,
  type SettingsSubNavTabId,
} from '../components/SettingsSubNavbar';
import { ControlsSettingsPanel } from '../components/ControlsSettingsPanel';
import { getProjectRoutes } from '../utils/projectRoutes';
import { buildOverviewRailGroups } from '../utils/moduleNavConfig';
import { useSectionScrollSpy } from '../utils/scrollSpy';

type SettingsSectionId = 'general' | 'departments' | 'access' | 'blueprints' | 'danger';

const SETTINGS_SECTIONS: ReadonlyArray<{
  id: SettingsSectionId;
  label: string;
  anchor: string;
}> = [
  { id: 'general', label: 'General', anchor: 'demo-settings-general' },
  { id: 'departments', label: 'Department Pin colors', anchor: 'demo-settings-departments' },
  { id: 'access', label: 'Project access', anchor: 'demo-settings-access' },
  { id: 'blueprints', label: 'Blueprints', anchor: 'demo-settings-blueprints' },
  { id: 'danger', label: 'Danger zone', anchor: 'demo-settings-danger' },
];

export function ProjectSettingsPage() {
  const { project: projectParam } = useParams();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const { state, model, departments, updateDepartmentColor, clearCustomBlueprint } = useDemo();
  const { showToast } = useToast();
  const [editingDeptId, setEditingDeptId] = useState<string | null>(null);
  const [deptColorNotice, setDeptColorNotice] = useState<string | null>(null);
  const routes = getProjectRoutes(location.pathname, state.project.slug);

  const blueprintSources = useMemo<BlueprintSourceItem[]>(() => {
    const items: BlueprintSourceItem[] = state.areas.map((area, index) => ({
      id: area.id,
      areaName: area.name,
      sheetCode: state.project.sheetCode,
      revision: state.project.sheetRevision,
      pageLabel: `Sheet ${index + 1} · Floor Plan & Sections`,
      caption: 'Simulated architectural reference sheet (Floor plan)',
      dimensionsSummary: `Axes 1–3: 8,400 mm · Axes A–C: 6,000 mm · Cross-check: ${model.crossCheck.actualMm.toLocaleString('en-US')} mm`,
      src: area.blueprintSrc,
    }));

    items.push({
      id: 'a03-sections-schedule',
      areaName: state.areas[0]?.name ?? 'Ground Floor',
      sheetCode: `${state.project.sheetCode}-S`,
      revision: state.project.sheetRevision,
      pageLabel: 'Sheet 2 · Wall Sections & Openings',
      caption: 'Simulated architectural reference sheet (Sections & opening schedule)',
      dimensionsSummary:
        'Wall height +3,200 mm · Exterior 150 mm · Interior 100 mm · Read-only sheet preview',
      src: state.areas[0]?.blueprintSrc ?? null,
    });

    if (state.customBlueprintDataUrl && state.customBlueprintFileName) {
      items.push({
        id: 'uploaded-local-source',
        areaName: state.areas[0]?.name ?? 'Ground Floor',
        sheetCode: state.customBlueprintFileName,
        revision: 'Uploaded copy',
        pageLabel: 'Local reference',
        caption: `Uploaded reference image (${state.customBlueprintFileName})`,
        dimensionsSummary:
          'Browsing an uploaded reference image does not publish a model version or change A-03 geometry.',
        src: state.customBlueprintDataUrl,
      });
    }
    return items;
  }, [
    state.areas,
    state.project.sheetCode,
    state.project.sheetRevision,
    state.customBlueprintDataUrl,
    state.customBlueprintFileName,
    model.crossCheck.actualMm,
  ]);

  const legacyHistoryRequested = searchParams.get('section') === 'history';
  const rawTab = searchParams.get('tab');
  const activeSettingsTab: SettingsSubNavTabId =
    rawTab === 'controls-workspace' || rawTab === 'controls-general' ? rawTab : 'main';

  const handleSelectSettingsTab = (nextTab: SettingsSubNavTabId) => {
    const next = new URLSearchParams(searchParams);
    if (nextTab === 'main') {
      next.delete('tab');
    } else {
      next.set('tab', nextTab);
    }
    setSearchParams(next, { replace: true });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const { activeSection, jumpToSection } = useSectionScrollSpy<SettingsSectionId>(
    SETTINGS_SECTIONS,
    'general',
    { readingLineOffsetPx: 148 }
  );

  if (projectParam && projectParam !== state.project.slug) {
    return (
      <div className="min-h-dvh flex flex-col bg-[#F4F3EF] text-[#1B2A4A]">
        <ProjectNavbar inProjectContext={false} hasContextualRail={false} />
        <main className="mx-auto max-w-[760px] px-4 py-16 text-center">
          <h1 className="text-[26px] leading-[32px] font-bold">Project not found</h1>
          <Link
            to={routes.directoryPath}
            className="vonta-btn vonta-btn-primary vonta-btn-md mt-5"
          >
            All projects
          </Link>
        </main>
      </div>
    );
  }

  const overviewRailGroups = buildOverviewRailGroups(routes, 'settings');

  return (
    <div className="min-h-dvh flex flex-col bg-[#F4F3EF] text-[#1B2A4A]">
      <ProjectNavbar />
      <SettingsSubNavbar
        activeTab={activeSettingsTab}
        onSelectTab={handleSelectSettingsTab}
        mainTabLabel="Project settings"
        scopeBadge={state.project.name}
      />

      <div className="flex min-h-0 flex-1">
        <ContextualRail
          moduleLabel="Overview"
          groups={overviewRailGroups}
          projectSettingsPath={routes.settingsPath}
          projectSettingsActive
        />

        <main className="min-w-0 flex-1 px-4 py-6 sm:px-6 lg:px-8">
          {activeSettingsTab === 'controls-workspace' ? (
            <ControlsSettingsPanel scope="workspace" />
          ) : activeSettingsTab === 'controls-general' ? (
            <ControlsSettingsPanel scope="general" />
          ) : (
          <div className="mx-auto flex w-full max-w-[1040px] flex-col gap-6 lg:flex-row lg:items-start lg:gap-8">
            {/* Local settings section navigation */}
            <aside
              aria-label="Project settings sections"
              className="w-full shrink-0 lg:sticky lg:top-[116px] lg:w-[208px]"
            >
              <Link
                to={routes.overviewPath}
                data-testid="settings-back-to-overview"
                className="vonta-btn vonta-btn-secondary vonta-btn-sm mb-3 w-full justify-start gap-1.5"
              >
                <ArrowLeft className="h-4 w-4 text-[#A64011]" aria-hidden="true" />
                <span>Back to Project Overview</span>
              </Link>

              <div className="mb-3 hidden lg:block">
                <div className="text-[12px] leading-[16px] font-semibold tracking-wide text-[#4F5C67] uppercase">
                  Project settings
                </div>
                <p className="mt-0.5 truncate text-[13px] leading-[18px] text-[#4F5C67]">
                  {state.project.name}
                </p>
              </div>

              <div className="lg:hidden">
                <span className="mb-1.5 block text-[12px] font-semibold tracking-wide text-[#4F5C67] uppercase">
                  Settings section
                </span>
                <DropdownMenu
                  ariaLabel="Settings section"
                  className="w-full justify-between"
                  label={
                    SETTINGS_SECTIONS.find((s) => s.id === activeSection)?.label ??
                    SETTINGS_SECTIONS[0].label
                  }
                  items={SETTINGS_SECTIONS.map((s) => ({
                    label: s.label,
                    active: activeSection === s.id,
                    onSelect: () => jumpToSection(s.id),
                  }))}
                />
              </div>

              <nav className="hidden space-y-1 lg:block" aria-label="Settings sections">
                {SETTINGS_SECTIONS.map((s) => {
                  const active = activeSection === s.id;
                  return (
                    <button
                      key={s.id}
                      type="button"
                      data-testid={`project-settings-nav-${s.id}`}
                      aria-current={active ? 'location' : undefined}
                      onClick={() => jumpToSection(s.id)}
                      className={`flex min-h-[40px] w-full items-center rounded-lg border px-3 py-2 text-left text-[14px] leading-[20px] font-medium transition-colors ${
                        active
                          ? 'border-[#D4652F]/35 bg-[#FFF3EB] font-semibold text-[#A64011]'
                          : 'border-transparent text-[#4F5C67] hover:bg-white hover:text-[#1B2A4A]'
                      }`}
                    >
                      {s.label}
                    </button>
                  );
                })}
              </nav>
            </aside>

            {/* Centered settings cards */}
            <div className="min-w-0 flex-1 max-w-[780px]">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <Breadcrumb
                    items={[
                      { label: 'Overview', href: routes.overviewPath },
                      { label: 'Project settings' },
                    ]}
                    className="mb-2"
                  />
                  <h1 className="vonta-page-title text-[#1B2A4A]">
                    Project settings
                  </h1>
                  <p className="mt-1 text-[14px] leading-[20px] text-[#4F5C67]">
                    Configuration, access, and blueprints for {state.project.name}.
                  </p>
                </div>
              </div>

              {legacyHistoryRequested && (
                <div
                  role="status"
                  data-testid="legacy-project-history-notice"
                  className="mt-4 flex flex-wrap items-start justify-between gap-3 rounded-2xl border border-[#D4652F]/35 bg-[#FFF3EB] p-4 text-[13px] leading-[19px] text-[#1B2A4A]"
                >
                  <div className="flex items-start gap-2.5">
                    <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#A64011]" aria-hidden="true" />
                    <div>
                      <strong className="font-semibold text-[#A64011]">
                        Project Settings History has been retired.
                      </strong>{' '}
                      All underlying operational audit records remain preserved. Inspect personal
                      changes in{' '}
                      <Link to="/demo/profile?section=history" className="font-semibold underline">
                        Account history
                      </Link>
                      , or open individual records in{' '}
                      <Link to={routes.pinListPath} className="font-semibold underline">
                        PIN
                      </Link>{' '}
                      and{' '}
                      <Link to={routes.attendancePath} className="font-semibold underline">
                        Attendance
                      </Link>
                      .
                    </div>
                  </div>
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={() => setSearchParams({})}
                  >
                    Dismiss
                  </Button>
                </div>
              )}

              <div className="mt-6 space-y-6">
                {/* 1. General */}
                <section
                  id="demo-settings-general"
                  className="scroll-mt-[84px] rounded-3xl border border-[#D9DEE2] bg-white"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#D9DEE2] px-6 py-4">
                    <div>
                      <div className="flex items-center gap-2">
                        <Settings2 className="h-4 w-4 text-[#4F5C67]" aria-hidden="true" />
                        <h2 className="text-[18px] leading-[24px] font-semibold text-[#1B2A4A]">
                          General
                        </h2>
                      </div>
                      <p className="mt-0.5 text-[13px] leading-[18px] text-[#4F5C67]">
                        Synthetic preview metadata is fixed in demo mode.
                      </p>
                    </div>
                  </div>

                  <dl className="divide-y divide-[#D9DEE2] px-6 text-[14px] leading-[20px]">
                    <div className="grid grid-cols-1 gap-1 py-4 sm:grid-cols-[200px_1fr] sm:items-center sm:gap-4">
                      <dt className="font-medium text-[#4F5C67]">Project name</dt>
                      <dd className="font-medium text-[#1B2A4A]">{state.project.name}</dd>
                    </div>
                    <div className="grid grid-cols-1 gap-1 py-4 sm:grid-cols-[200px_1fr] sm:items-center sm:gap-4">
                      <dt className="font-medium text-[#4F5C67]">Role label</dt>
                      <dd className="font-medium text-[#1B2A4A]">{state.project.roleLabel}</dd>
                    </div>
                    <div className="grid grid-cols-1 gap-1 py-4 sm:grid-cols-[200px_1fr] sm:items-center sm:gap-4">
                      <dt className="font-medium text-[#4F5C67]">Active sheet reference</dt>
                      <dd className="font-medium text-[#1B2A4A]">
                        {state.project.sheetCode} {state.project.sheetRevision}
                      </dd>
                    </div>
                  </dl>

                  <div className="flex justify-end border-t border-[#D9DEE2] px-6 py-3.5">
                    <Link
                      to="/auth/sign-in"
                      className="vonta-btn vonta-btn-secondary vonta-btn-sm"
                    >
                      Sign in to manage live projects
                    </Link>
                  </div>
                </section>

                {/* 1b. Department Pin colors */}
                <section
                  id="demo-settings-departments"
                  data-testid="settings-department-colors-section"
                  className="scroll-mt-[84px] rounded-3xl border border-[#D9DEE2] bg-white p-6"
                >
                  <div className="border-b border-[#D9DEE2] pb-4">
                    <div className="flex items-center gap-2">
                      <Palette className="h-4 w-4 text-[#A64011]" aria-hidden="true" />
                      <h2 className="text-[18px] leading-[24px] font-semibold text-[#1B2A4A]">
                        Department Pin colors
                      </h2>
                    </div>
                    <p className="mt-0.5 text-[13px] leading-[18px] text-[#4F5C67]">
                      Edit each department’s default Pin marker color. Inheriting Pins update
                      immediately while Pins with manual overrides keep their chosen color.
                    </p>
                  </div>

                  {deptColorNotice && (
                    <div
                      role="status"
                      className="mt-4 flex items-center gap-2 rounded-2xl border border-[#166534]/30 bg-[#DCFCE7]/60 px-3 py-2 text-[13px] text-[#166534]"
                    >
                      <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>{deptColorNotice}</span>
                    </div>
                  )}

                  <div className="mt-2 divide-y divide-[#E6E8EB]">
                    {departments.map((dept) => {
                        const isOpen = editingDeptId === dept.id;
                        return (
                          <div
                            key={dept.id}
                            data-testid={`dept-color-row-${dept.slug}`}
                            className="py-3.5 first:pt-2 last:pb-0"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-3">
                              <div className="flex items-center gap-2.5">
                                <span
                                  className="h-5 w-5 rounded-full border border-black/15"
                                  style={{ backgroundColor: dept.defaultPinColor }}
                                />
                                <div>
                                  <div className="text-[14px] font-semibold text-[#1B2A4A]">
                                    {dept.name}
                                  </div>
                                  <div className="font-mono text-[12px] text-[#4F5C67]">
                                    {dept.defaultPinColor}
                                  </div>
                                </div>
                              </div>
                              <Button
                                type="button"
                                variant="secondary"
                                size="sm"
                                data-testid={`dept-color-edit-${dept.slug}`}
                                onClick={() => setEditingDeptId(isOpen ? null : dept.id)}
                              >
                                {isOpen ? 'Done' : 'Change color'}
                              </Button>
                            </div>
                            {isOpen && (
                              <div className="mt-3 border-t border-[#D9DEE2] pt-3">
                                <ColorPickerControl
                                  value={dept.defaultPinColor}
                                  onChange={(hex) => {
                                    const res = updateDepartmentColor(dept.id, hex);
                                    if (res.ok) {
                                      setDeptColorNotice(
                                        `Updated ${dept.name} default Pin color to ${res.updated.defaultPinColor}. Inheriting Pins refreshed.`
                                      );
                                      showToast({
                                        id: 'demo-dept-color',
                                        title: 'Pin color updated',
                                        description: `${dept.name} default color set to ${res.updated.defaultPinColor}.`,
                                        tone: 'success',
                                      });
                                    }
                                  }}
                                  label={`${dept.name} Pin color`}
                                  compact
                                  testIdPrefix={`dept-color-picker-${dept.slug}`}
                                />
                              </div>
                            )}
                          </div>
                        );
                      })}
                  </div>
                </section>

                {/* 2. Project access */}
                <section
                  id="demo-settings-access"
                  className="scroll-mt-[84px] rounded-3xl border border-[#D9DEE2] bg-white p-6"
                >
                  <div className="flex items-start gap-3">
                    <KeyRound className="mt-0.5 h-5 w-5 shrink-0 text-[#4F5C67]" aria-hidden="true" />
                    <div className="min-w-0 flex-1">
                      <h2 className="text-[18px] leading-[24px] font-semibold text-[#1B2A4A]">
                        Project access
                      </h2>
                      <p className="mt-1 text-[14px] leading-[20px] text-[#4F5C67]">
                        Project passwords and team role grants are disabled in the synthetic local
                        demo. Live projects store project passwords separately from account
                        passwords.
                      </p>
                    </div>
                  </div>
                </section>

                {/* 3. Blueprints */}
                <section
                  id="demo-settings-blueprints"
                  data-testid="settings-blueprints-section"
                  className="scroll-mt-[84px] rounded-3xl border border-[#D9DEE2] bg-white"
                >
                  <div className="border-b border-[#D9DEE2] px-6 py-4">
                    <div className="flex items-center gap-2">
                      <FileImage className="h-4 w-4 text-[#4F5C67]" aria-hidden="true" />
                      <h2 className="text-[18px] leading-[24px] font-semibold text-[#1B2A4A]">
                        Blueprints
                      </h2>
                    </div>
                    <p className="mt-0.5 text-[13px] leading-[18px] text-[#4F5C67]">
                      Inspect original blueprint sheets and pages here. Switching previews does not
                      publish a model version.
                    </p>
                  </div>

                  <BlueprintPreview
                    sources={blueprintSources}
                    settingsPath={routes.settingsPath}
                    hideManageLink
                    settingsFooterSlot={(activeSource) => (
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[13px]">
                        <span className="text-[#4F5C67]">
                          Original source:{' '}
                          <strong className="text-[#1B2A4A]">
                            {activeSource
                              ? `${activeSource.areaName} · ${activeSource.sheetCode} ${activeSource.revision}`
                              : 'None'}
                          </strong>
                        </span>
                        <div className="flex flex-wrap items-center gap-2">
                          {activeSource?.src && (
                            <a
                              href={activeSource.src}
                              download={`${activeSource.sheetCode}-${activeSource.revision}.png`}
                              className="vonta-btn vonta-btn-secondary vonta-btn-sm gap-1.5"
                            >
                              <Download className="h-3.5 w-3.5" aria-hidden="true" />
                              Download source
                            </a>
                          )}
                          {activeSource?.id === 'uploaded-local-source' && (
                            <Button
                              type="button"
                              variant="danger"
                              size="sm"
                              onClick={() => {
                                clearCustomBlueprint();
                                showToast({
                                  id: 'custom-blueprint-removed',
                                  title: 'Custom blueprint removed',
                                  description: 'Cleared local uploaded drawing reference.',
                                  tone: 'info',
                                });
                              }}
                            >
                              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                              Remove copy
                            </Button>
                          )}
                        </div>
                      </div>
                    )}
                  />
                </section>

                {/* 4. Danger zone */}
                <section
                  id="demo-settings-danger"
                  className="scroll-mt-[84px] rounded-3xl border border-[#B42318]/35 bg-white p-6"
                >
                  <div className="flex items-center gap-2 border-b border-[#B42318]/20 pb-3.5">
                    <AlertTriangle className="h-4 w-4 text-[#B42318]" aria-hidden="true" />
                    <h2 className="text-[18px] leading-[24px] font-semibold text-[#B42318]">
                      Danger zone
                    </h2>
                  </div>
                  <p className="mt-3 text-[14px] leading-[20px] text-[#4F5C67]">
                    The synthetic A-03 demo project cannot be permanently deleted. If a local
                    custom drawing was attached earlier, you can clear it below.
                  </p>

                  {state.customBlueprintFileName ? (
                    <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[#E6E8EB] pt-4 text-[14px]">
                      <span className="font-medium text-[#1B2A4A]">
                        Local custom drawing: {state.customBlueprintFileName}
                      </span>
                      <Button
                        type="button"
                        variant="danger"
                        size="sm"
                        onClick={() => {
                          clearCustomBlueprint();
                          showToast({
                            id: 'custom-blueprint-removed',
                            title: 'Custom blueprint removed',
                            description: 'Cleared local uploaded drawing reference.',
                            tone: 'info',
                          });
                        }}
                      >
                        <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                        Remove blueprint
                      </Button>
                    </div>
                  ) : (
                    <p className="mt-3 text-[13px] leading-[18px] text-[#4F5C67]">
                      No removable custom drawings are currently attached.
                    </p>
                  )}
                </section>
              </div>
            </div>
          </div>
          )}
        </main>
      </div>
    </div>
  );
}
