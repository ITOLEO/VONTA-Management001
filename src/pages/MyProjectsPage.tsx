import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { listEntries, type DemoEntry } from '../domain/localStudio';
import {
  ArrowRight,
  LayoutGrid,
  List,
  Plus,
  Users,
  X,
} from 'lucide-react';
import { useDemo } from '../context/DemoContext';

import { Button } from '../components/Button';
import { DropdownMenu } from '../components/DropdownMenu';
import { ProjectNavbar } from '../components/ProjectNavbar';
import { SearchField } from '../components/SearchField';
import { getProjectRoutes } from '../utils/projectRoutes';
import { formatProjectStatusBadgeLabel } from '../utils/userMenuMotion';

type ViewMode = 'grid' | 'list';
type StatusFilter = 'all' | 'active';
type SortMode = 'name-asc' | 'name-desc';

export function MyProjectsPage() {
  const { state, summary, blueprintSheets } = useDemo();
  const location = useLocation();
  const navigate = useNavigate();


  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [sortMode, setSortMode] = useState<SortMode>('name-asc');
  const [viewMode, setViewMode] = useState<ViewMode>('grid');

  const [userMgmtChooserOpen, setUserMgmtChooserOpen] = useState(false);
  const [localProjects, setLocalProjects] = useState<DemoEntry[]>([]);
  useEffect(() => { void listEntries().then(setLocalProjects); }, []);
  const projects = useMemo(() => [state.project, ...localProjects.map(entry => ({
    ...state.project, id: entry.id, slug: entry.id, name: entry.name,
    sheetCode: entry.count ? entry.code : '', sheetRevision: '',
    locationLabel: 'Local demo', geometryNotice: entry.count + (entry.count === 1 ? ' blueprint' : ' blueprints'),
  }))], [state.project, localProjects]);
  const stats = (slug: string) => slug === state.project.slug ? summary : { totalPins: 0, approvedCount: 0, materialExceptionCount: 0 };
  const overview = (slug: string) => slug === state.project.slug ? getProjectRoutes(location.pathname, slug).overviewPath : '/demo/studio/' + slug;

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = projects.filter((proj) => {
      if (statusFilter === 'active' && !proj.sheetCode) return false;
      if (!q) return true;
      const searchable = [
        proj.name,
        proj.sheetCode,
        proj.sheetRevision,
        proj.roleLabel,
        proj.locationLabel,
        proj.slug === state.project.slug ? 'ruang kerja ruang rapat ruang arsip' : '',
      ]
        .join(' ')
        .toLowerCase();
      return searchable.includes(q);
    });

    return [...list].sort((a, b) =>
      sortMode === 'name-asc' ? a.name.localeCompare(b.name) : b.name.localeCompare(a.name)
    );
  }, [projects, query, statusFilter, sortMode]);

  return (
    <div className="min-h-dvh flex flex-col bg-[#F4F3EF] text-[#1B2A4A]">
      <ProjectNavbar inProjectContext={false} sectionLabel="Projects" hasContextualRail={false} />

      <div className="flex min-h-[calc(100dvh-60px)] flex-1">
        <main className="min-w-0 flex-1 px-4 py-6 sm:px-6 lg:px-8">
          <div className="mx-auto w-full max-w-[1280px]">
            {/* Directory Title */}
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <p className="vonta-eyebrow select-none" aria-hidden="true">
                  &nbsp;
                </p>
                <h1 className="vonta-page-title mt-1.5 text-[#1B2A4A]">
                  Projects
                </h1>
              </div>
            </div>

            {/* Full-Width Toolbar (Layout System Figure 4 & 6) */}
            <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-b border-[#D9DEE2] pb-5">
              {/* Left: Search, Status Filter, Sort */}
              <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2.5">
                <SearchField
                  id="project-search"
                  label="Search projects"
                  hideLabel
                  value={query}
                  onValueChange={setQuery}
                  placeholder="Search projects or sheets…"
                  containerClassName="min-w-[240px] flex-1 sm:max-w-[340px]"
                />

                <DropdownMenu
                  ariaLabel="Filter by status"
                  testId="demo-status-filter"
                  label={statusFilter === 'active' ? 'Status: Active' : 'Status: All'}
                  items={[
                    {
                      label: 'Status: All',
                      active: statusFilter === 'all',
                      onSelect: () => setStatusFilter('all'),
                    },
                    {
                      label: 'Status: Active',
                      active: statusFilter === 'active',
                      onSelect: () => setStatusFilter('active'),
                    },
                  ]}
                />

                <DropdownMenu
                  ariaLabel="Sort projects"
                  testId="demo-sort-mode"
                  label={sortMode === 'name-desc' ? 'Sort: Name (Z–A)' : 'Sort: Name (A–Z)'}
                  items={[
                    {
                      label: 'Sort: Name (A–Z)',
                      active: sortMode === 'name-asc',
                      onSelect: () => setSortMode('name-asc'),
                    },
                    {
                      label: 'Sort: Name (Z–A)',
                      active: sortMode === 'name-desc',
                      onSelect: () => setSortMode('name-desc'),
                    },
                  ]}
                />
              </div>

              {/* Right: Grid/List View Toggle + Create New Project */}
              <div className="flex shrink-0 items-center gap-2.5">
                <div
                  role="group"
                  aria-label="Project view layout"
                  className="inline-flex h-10 items-center rounded-lg border border-[#D9DEE2] bg-white p-0.5"
                >
                  <button
                    type="button"
                    onClick={() => setViewMode('grid')}
                    aria-pressed={viewMode === 'grid'}
                    aria-label="Grid view"
                    data-testid="view-toggle-grid"
                    className={`inline-flex h-8 w-8 items-center justify-center rounded-md transition-colors ${
                      viewMode === 'grid'
                        ? 'bg-[#FFF3EB] text-[#A64011]'
                        : 'text-[#4F5C67] hover:bg-[#F4F3EF] hover:text-[#1B2A4A]'
                    }`}
                  >
                    <LayoutGrid className="h-4 w-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode('list')}
                    aria-pressed={viewMode === 'list'}
                    aria-label="List view"
                    data-testid="view-toggle-list"
                    className={`inline-flex h-8 w-8 items-center justify-center rounded-md transition-colors ${
                      viewMode === 'list'
                        ? 'bg-[#FFF3EB] text-[#A64011]'
                        : 'text-[#4F5C67] hover:bg-[#F4F3EF] hover:text-[#1B2A4A]'
                    }`}
                  >
                    <List className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>

                <Button
                  variant="primary"
                  onClick={() => navigate('/demo/studio/new')}
                  data-testid="create-new-project-btn"
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  Create new project
                </Button>
              </div>
            </div>

            {/* Project Chooser when User Management is opened without an active project */}
            {userMgmtChooserOpen && (
              <section
                role="region"
                aria-label="Select a project for User Management"
                data-testid="directory-user-mgmt-chooser"
                className="mt-5 rounded-3xl border border-[#D4652F]/45 bg-white p-5"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-2.5">
                    <Users className="mt-0.5 h-5 w-5 shrink-0 text-[#D4652F]" aria-hidden="true" />
                    <div>
                      <h2 className="text-[16px] leading-[22px] font-semibold text-[#1B2A4A]">
                        Select a project for User Management
                      </h2>
                      <p className="mt-0.5 text-[14px] leading-[20px] text-[#4F5C67]">
                        Team access is isolated per project. Choose a project to inspect its team.
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setUserMgmtChooserOpen(false)}
                    aria-label="Close project chooser"
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#4F5C67] hover:bg-[#F4F3EF]"
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>

                <div className="mt-4 flex flex-wrap gap-3">
                  {[state.project].map((proj) => {
                    const cardRoutes = getProjectRoutes(location.pathname, proj.slug);
                    return (
                      <button
                        key={proj.id}
                        type="button"
                        onClick={() => {
                          setUserMgmtChooserOpen(false);
                          navigate(cardRoutes.modulePath('users'));
                        }}
                        className="inline-flex min-h-[42px] items-center gap-2 rounded-2xl border border-[#D9DEE2] bg-[#F4F3EF]/70 px-3.5 py-2 text-[14px] font-medium text-[#1B2A4A] transition-colors hover:border-[#D4652F] hover:bg-[#FFF3EB]"
                      >
                        <span>{proj.name}</span>
                        <span className="text-[13px] text-[#4F5C67]">({proj.roleLabel})</span>
                        <ArrowRight className="h-3.5 w-3.5 text-[#A64011]" aria-hidden="true" />
                      </button>
                    );
                  })}
                </div>
              </section>
            )}

            {/* Directory Cards or Rows */}
            {filtered.length === 0 ? (
              <section
                aria-live="polite"
                className="mt-6 rounded-3xl border border-[#D9DEE2] bg-white px-6 py-12 text-center"
              >
                <h2 className="text-[18px] leading-[24px] font-semibold text-[#1B2A4A]">
                  No matching projects
                </h2>
                <p className="mt-2 text-[15px] leading-[22px] text-[#4F5C67]">
                  No projects matched “{query}”.
                </p>
                <Button
                  variant="primary"
                  className="mt-5"
                  onClick={() => {
                    setQuery('');
                    setStatusFilter('all');
                  }}
                >
                  Clear filter
                </Button>
              </section>
            ) : viewMode === 'grid' ? (
              <div className="mt-6 grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
                {filtered.map((proj) => {
                  const cardRoutes = getProjectRoutes(location.pathname, proj.slug);

                  return (
                    <article
                      key={proj.id}
                      data-testid={`project-card-${proj.slug}`}
                      className="flex flex-col justify-between rounded-3xl border border-[#D9DEE2] bg-white p-5 transition-colors hover:border-[#1B2A4A]/45"
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2 text-[13px] leading-[18px] text-[#4F5C67]">
                          <span className="font-semibold tracking-[-0.01em] text-[#1B2A4A]">
                            {proj.roleLabel}
                          </span>
                          <span
                            data-testid={`project-status-badge-${proj.slug}`}
                            className="rounded-md bg-[#DCFCE7] px-2.5 py-0.5 text-[12px] font-semibold tracking-[-0.01em] text-[#166534]"
                          >
                            {proj.slug === state.project.slug ? formatProjectStatusBadgeLabel('published') : proj.sheetCode ? 'Draft' : 'Empty'}
                          </span>
                        </div>

                        <Link
                          to={overview(proj.slug)}
                          className="font-display mt-2.5 block text-[19px] leading-[24px] font-semibold tracking-[-0.025em] text-[#1B2A4A] transition-colors hover:text-[#A64011]"
                        >
                          {proj.name}
                        </Link>

                        <p className="mt-1 text-[14px] leading-[21px] text-[#4F5C67]">
                          {proj.locationLabel}
                        </p>

                        <p className="mt-2.5 text-[12.5px] leading-[18px] font-semibold tracking-[0.02em] text-[#A64011]">
                          {proj.slug === state.project.slug ? blueprintSheets.length + (blueprintSheets.length === 1 ? ' blueprint · ' : ' blueprints · ') + state.project.sheetCode + ' ' + state.project.sheetRevision : proj.geometryNotice}
                        </p>

                        <dl className="mt-4 grid grid-cols-3 gap-3 border-t border-[#D9DEE2] pt-3.5 text-[13px] leading-[18px]">
                          <div>
                            <dt className="text-[#4F5C67]">Pins</dt>
                            <dd className="font-display mt-0.5 font-semibold tracking-[-0.015em] text-[#1B2A4A] tabular-nums">
                              {stats(proj.slug).totalPins}
                            </dd>
                          </div>
                          <div>
                            <dt className="text-[#4F5C67]">Approved</dt>
                            <dd className="font-display mt-0.5 font-semibold tracking-[-0.015em] text-[#1B2A4A] tabular-nums">
                              {stats(proj.slug).approvedCount}/{stats(proj.slug).totalPins}
                            </dd>
                          </div>
                          <div>
                            <dt className="text-[#4F5C67]">Materials</dt>
                            <dd className="font-display mt-0.5 font-semibold tracking-[-0.015em] text-[#1B2A4A] tabular-nums">
                              {stats(proj.slug).materialExceptionCount} open
                            </dd>
                          </div>
                        </dl>
                      </div>

                      <div className="mt-5 border-t border-[#D9DEE2] pt-4">
                        <Link
                          to={overview(proj.slug)}
                          data-testid={`open-project-${proj.slug}`}
                          className="vonta-btn vonta-btn-primary vonta-btn-md w-full gap-1.5"
                        >
                          Open project
                          <ArrowRight className="h-4 w-4" aria-hidden="true" />
                        </Link>
                      </div>
                    </article>
                  );
                })}
              </div>
            ) : (
              <div className="mt-6 overflow-hidden rounded-3xl border border-[#D9DEE2] bg-white">
                <ul className="divide-y divide-[#D9DEE2]">
                  {filtered.map((proj) => {
                    const cardRoutes = getProjectRoutes(location.pathname, proj.slug);
                    return (
                      <li
                        key={proj.id}
                        className="flex flex-wrap items-center justify-between gap-4 px-5 py-4 transition-colors hover:bg-[#F4F3EF]/50"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <Link
                              to={overview(proj.slug)}
                              className="font-display text-[17px] leading-[22px] font-semibold tracking-[-0.025em] text-[#1B2A4A] transition-colors hover:text-[#A64011]"
                            >
                              {proj.name}
                            </Link>
                            <span
                              data-testid={`project-status-badge-${proj.slug}`}
                              className="rounded-md bg-[#DCFCE7] px-2.5 py-0.5 text-[12px] font-semibold tracking-[-0.01em] text-[#166534]"
                            >
                              {proj.slug === state.project.slug ? formatProjectStatusBadgeLabel('published') : proj.sheetCode ? 'Draft' : 'Empty'}
                            </span>
                          </div>
                          <div className="mt-1 text-[13px] leading-[18px] text-[#4F5C67]">
                            {proj.roleLabel} · {proj.locationLabel} · {stats(proj.slug).totalPins} Pins (
                            {stats(proj.slug).approvedCount}/{stats(proj.slug).totalPins} approved)
                          </div>
                        </div>

                        <Link
                          to={overview(proj.slug)}
                          data-testid={`open-project-${proj.slug}`}
                          className="vonta-btn vonta-btn-primary vonta-btn-md shrink-0 gap-1.5"
                        >
                          Open project
                          <ArrowRight className="h-4 w-4" aria-hidden="true" />
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}
          </div>
        </main>
      </div>
    </div>
  );
}
