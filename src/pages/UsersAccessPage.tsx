import { LiveTeamDirectory } from '../components/LiveTeamDirectory';
import React, { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { UserPlus, Users } from 'lucide-react';
import { ProjectNavbar } from '../components/ProjectNavbar';
import { PrivateNavbar } from '../components/PrivateNavbar';
import { ContextualRail } from '../components/ContextualRail';
import { InviteMemberModal } from '../components/InviteMemberModal';
import { Button } from '../components/Button';
import { Breadcrumb } from '../components/Breadcrumb';
import { SearchField } from '../components/SearchField';
import { DropdownMenu } from '../components/DropdownMenu';
import { useDemo } from '../context/DemoContext';
import { useDemoAddendum } from '../context/DemoAddendumContext';
import { usePrivateProjects } from '../context/PrivateProjectsContext';
import { formatRoleLabel, type ProjectRole } from '../domain/accountTypes';
import { deriveEffectiveAttendanceStatus } from '../domain/attendanceEngine';
import {
  canInviteToProject,
  canToggleMemberWorkerForeman,
  type ExactEmailLookupResult,
} from '../domain/teamInvitations';
import { buildTeamRailGroups } from '../utils/moduleNavConfig';
import { getProjectRoutes } from '../utils/projectRoutes';

function formatProjectTenure(joinedAtIso: string, referenceIso = '2026-11-20'): string {
  const start = Date.parse(joinedAtIso);
  const end = Date.parse(referenceIso);
  if (Number.isNaN(start) || Number.isNaN(end) || end < start) return 'Recently joined';
  const days = Math.max(0, Math.floor((end - start) / (24 * 60 * 60 * 1000)));
  if (days < 30) return `${days} day${days === 1 ? '' : 's'}`;
  const months = Math.floor(days / 30);
  if (months < 12) return `${months} mo`;
  const years = Math.floor(months / 12);
  const remMo = months % 12;
  return remMo > 0 ? `${years} yr ${remMo} mo` : `${years} yr`;
}

export const DemoUsersAccessPage: React.FC = () => {
  const { state, departments } = useDemo();
  const addendum = useDemoAddendum();
  const routes = getProjectRoutes('/demo/projects', state.project.slug);
  const railGroups = useMemo(() => buildTeamRailGroups(routes, 'team'), [routes]);

  const [deptFilter, setDeptFilter] = useState<string>('all');
  const [roleFilter, setRoleFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [inviteOpen, setInviteOpen] = useState(false);
  const [notice, setNotice] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  const canInvite = canInviteToProject(addendum.activePersona.role, addendum.activePersona.status);
  const hasAccountingMember = addendum.members.some((m) => m.role === 'accounting');

  // Compute Attendance % per member for reporting period (Nov 2026): Present / (Present + Alfa)
  // Owner is exempt and displays em dash "—"
  const attendancePctByUser = useMemo(() => {
    const map: Record<string, string> = {};
    for (const member of addendum.members) {
      if (member.role === 'owner') {
        map[member.userId] = '—';
        continue;
      }
      const memberShifts = addendum.shifts.filter((s) => s.workerUserId === member.userId);
      let present = 0;
      let alfa = 0;
      for (const shift of memberShifts) {
        const rec = addendum.records[shift.id] ?? null;
        const izin = addendum.izinRequests.find((r) => r.obligationId === shift.id) ?? null;
        const derived = deriveEffectiveAttendanceStatus({
          shift,
          record: rec,
          izin,
          nowUtcMs: addendum.demoClockUtcMs,
        });
        if (derived.attendanceStatus === 'present') present += 1;
        else if (derived.attendanceStatus === 'alfa') alfa += 1;
      }
      const denom = present + alfa;
      map[member.userId] = denom > 0 ? `${Math.round((present / denom) * 100)}%` : '—';
    }
    return map;
  }, [addendum.members, addendum.shifts, addendum.records, addendum.izinRequests, addendum.demoClockUtcMs]);

  const filteredMembers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return addendum.members.filter((m) => {
      if (m.status === 'revoked') return false;
      if (deptFilter !== 'all' && m.division.toLowerCase() !== deptFilter.toLowerCase()) {
        return false;
      }
      if (roleFilter !== 'all') {
        if (roleFilter === 'foreman') {
          if (!(m.role === 'worker' && m.hasMandorGrant)) return false;
        } else if (roleFilter === 'worker') {
          if (!(m.role === 'worker' && !m.hasMandorGrant)) return false;
        } else if (m.role !== roleFilter) {
          return false;
        }
      }
      if (q) {
        const hay = `${m.displayName} ${m.email} ${m.profession} ${m.division}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [addendum.members, deptFilter, roleFilter, searchQuery]);

  const pendingInvites = useMemo(
    () => addendum.invitations.filter((i) => i.status === 'pending'),
    [addendum.invitations]
  );

  return (
    <div className="min-h-dvh bg-[#F4F3EF] flex flex-col text-[#1B2A4A]">
      <ProjectNavbar inProjectContext hasContextualRail />

      <div className="flex flex-1 min-h-[calc(100dvh-60px)]">
        <ContextualRail
          moduleLabel="Team"
          groups={railGroups}
          projectSettingsPath={routes.settingsPath}
        />

        <main className="min-w-0 flex-1 px-4 py-6 sm:px-6 lg:px-8">
          <div className="mx-auto w-full max-w-[1360px] space-y-5">
            {/* Header */}
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <Breadcrumb
                  items={[
                    { label: 'Overview', href: routes.overviewPath },
                    { label: 'Team' },
                  ]}
                  className="mb-2"
                />
                <h1 className="vonta-page-title text-[#1B2A4A]">Team</h1>
                <p className="mt-1 text-[14px] text-[#4F5C67]">
                  Active project members for {state.project.name}. Attendance % reflects finalized
                  Present / (Present + Absent) worker-days for Nov 2026 (Owners exempt).
                </p>
              </div>

              {canInvite && (
                <Button
                  type="button"
                  variant="primary"
                  data-testid="team-invite-member-btn"
                  onClick={() => setInviteOpen(true)}
                >
                  <UserPlus className="h-4 w-4" aria-hidden="true" />
                  Invite member
                </Button>
              )}
            </div>

            {notice && (
              <div
                role="status"
                data-testid="team-action-notice"
                className={`rounded-2xl border px-4 py-2.5 text-[13px] font-medium ${
                  notice.kind === 'ok'
                    ? 'border-emerald-300 bg-[#ECFDF3] text-emerald-900'
                    : 'border-red-300 bg-[#FEF2F2] text-red-800'
                }`}
              >
                {notice.text}
              </div>
            )}

            {/* Filters above full-width table */}
            <section
              aria-label="Filter team members"
              className="flex flex-wrap items-center gap-3 rounded-3xl border border-[#D9DEE2] bg-white p-3.5"
            >
              <SearchField
                label="Search team members"
                hideLabel
                value={searchQuery}
                onValueChange={setSearchQuery}
                placeholder="Search member name or profession…"
                aria-label="Search team members"
                containerClassName="min-w-[200px] flex-1"
              />

              <DropdownMenu
                ariaLabel="Department"
                testId="team-dept-filter"
                label={deptFilter === 'all' ? 'Department: All' : deptFilter}
                items={[
                  {
                    label: 'Department: All',
                    active: deptFilter === 'all',
                    onSelect: () => setDeptFilter('all'),
                  },
                  ...departments.map((d) => ({
                    label: d.name,
                    active: deptFilter === d.name,
                    onSelect: () => setDeptFilter(d.name),
                  })),
                ]}
              />

              <DropdownMenu
                ariaLabel="Profession"
                testId="team-profession-filter"
                label={
                  roleFilter === 'all'
                    ? 'Profession: All'
                    : roleFilter.charAt(0).toUpperCase() + roleFilter.slice(1)
                }
                items={[
                  {
                    label: 'Profession: All',
                    active: roleFilter === 'all',
                    onSelect: () => setRoleFilter('all'),
                  },
                  {
                    label: 'Owner',
                    active: roleFilter === 'owner',
                    onSelect: () => setRoleFilter('owner'),
                  },
                  {
                    label: 'Contractor',
                    active: roleFilter === 'contractor',
                    onSelect: () => setRoleFilter('contractor'),
                  },
                  {
                    label: 'Architect',
                    active: roleFilter === 'architect',
                    onSelect: () => setRoleFilter('architect'),
                  },
                  {
                    label: 'Foreman',
                    active: roleFilter === 'foreman',
                    onSelect: () => setRoleFilter('foreman'),
                  },
                  {
                    label: 'Worker',
                    active: roleFilter === 'worker',
                    onSelect: () => setRoleFilter('worker'),
                  },
                  ...(hasAccountingMember
                    ? [
                        {
                          label: 'Accounting',
                          active: roleFilter === 'accounting',
                          onSelect: () => setRoleFilter('accounting'),
                        },
                      ]
                    : []),
                ]}
              />

              <span className="text-[12px] font-medium text-[#4F5C67] tabular-nums">
                {filteredMembers.length} member{filteredMembers.length === 1 ? '' : 's'} · Period:
                Nov 2026
              </span>
            </section>

            {/* Full-Width Four-Column Team Table */}
            <div className="overflow-x-auto rounded-3xl border border-[#D9DEE2] bg-white">
              <div className="max-h-[560px] overflow-y-auto">
                <table
                  data-testid="team-four-column-table"
                  className="w-full min-w-[640px] border-collapse text-left"
                >
                  <thead className="sticky top-0 z-10 border-b border-[#D9DEE2] bg-[#FAF9F6] text-[12px] font-semibold uppercase tracking-wide text-[#4F5C67]">
                    <tr>
                      <th scope="col" className="w-[34%] px-5 py-3.5">
                        Name
                      </th>
                      <th scope="col" className="w-[26%] px-5 py-3.5">
                        Role
                      </th>
                      <th scope="col" className="w-[22%] px-5 py-3.5">
                        Project tenure
                      </th>
                      <th scope="col" className="w-[18%] px-5 py-3.5 text-right">
                        Attendance <span aria-hidden="true">%</span>
                        <span className="sr-only">percentage</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E6E8EB] text-[14px]">
                    {filteredMembers.length === 0 ? (
                      <tr>
                        <td colSpan={4} className="px-5 py-10 text-center text-[#4F5C67]">
                          No team members match the current department or profession filter.
                        </td>
                      </tr>
                    ) : (
                      filteredMembers.map((m) => {
                        const canToggle = canToggleMemberWorkerForeman(
                          addendum.activePersona.role,
                          addendum.activePersona.status,
                          m.role,
                          m.status
                        );
                        const tenure = formatProjectTenure(m.joinedAt);
                        const pct = attendancePctByUser[m.userId] ?? '—';

                        return (
                          <tr
                            key={m.membershipId}
                            data-testid={`team-member-row-${m.membershipId}`}
                            className="h-[60px] hover:bg-[#FAF9F6]"
                          >
                            {/* Col 1: Name */}
                            <td className="px-5 py-3 align-middle">
                              <div className="font-semibold text-[#1B2A4A]">{m.displayName}</div>
                              <div className="text-[12px] text-[#4F5C67]">
                                {m.division} · {m.profession}
                              </div>
                            </td>

                            {/* Col 2: Role (inline Worker/Foreman toggle for eligible standard workers) */}
                            <td className="px-5 py-3 align-middle">
                              {canToggle ? (
                                <DropdownMenu
                                  size="sm"
                                  ariaLabel={`Role for ${m.displayName}`}
                                  testId={`team-role-select-${m.userId}`}
                                  label={m.hasMandorGrant ? 'Foreman' : 'Worker'}
                                  items={[
                                    {
                                      label: 'Worker',
                                      active: !m.hasMandorGrant,
                                      onSelect: () => {
                                        const res = addendum.toggleMemberForemanRole(
                                          m.userId,
                                          false
                                        );
                                        setNotice({
                                          kind: res.ok ? 'ok' : 'err',
                                          text: res.message,
                                        });
                                      },
                                    },
                                    {
                                      label: 'Foreman',
                                      active: Boolean(m.hasMandorGrant),
                                      onSelect: () => {
                                        const res = addendum.toggleMemberForemanRole(
                                          m.userId,
                                          true
                                        );
                                        setNotice({
                                          kind: res.ok ? 'ok' : 'err',
                                          text: res.message,
                                        });
                                      },
                                    },
                                  ]}
                                />
                              ) : (
                                <span
                                  data-testid={`team-role-badge-${m.userId}`}
                                  className="inline-flex items-center rounded-md border border-[#D9DEE2] bg-[#FAF9F6] px-2.5 py-1 text-[13px] font-medium text-[#1B2A4A]"
                                >
                                  {formatRoleLabel(m.role, {
                                    hasMandorGrant: m.hasMandorGrant,
                                    hasAccountingGrant: m.hasAccountingGrant,
                                  })}
                                </span>
                              )}
                            </td>

                            {/* Col 3: Project tenure */}
                            <td
                              className="px-5 py-3 align-middle text-[#1B2A4A]"
                              title={`Joined ${m.joinedAt}`}
                            >
                              <div className="font-medium tabular-nums">{tenure}</div>
                              <div className="text-[11px] text-[#4F5C67]">
                                Joined {m.joinedAt}
                              </div>
                            </td>

                            {/* Col 4: Attendance % */}
                            <td
                              data-testid={`team-attendance-pct-${m.userId}`}
                              className="px-5 py-3 text-right align-middle font-semibold tabular-nums text-[#1B2A4A]"
                              title={
                                m.role === 'owner'
                                  ? 'Owner exempt from attendance schedules'
                                  : 'Present / (Present + Absent) for Nov 2026'
                              }
                            >
                              {pct}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </main>
      </div>

      <InviteMemberModal
        open={inviteOpen}
        projectName={state.project.name}
        onClose={() => setInviteOpen(false)}
        onLookupEmail={addendum.lookupDemoInviteEmail}
        onSendInvitation={addendum.sendDemoInvitation}
        pendingInvitations={pendingInvites}
        onAcceptDemoInvitation={addendum.acceptDemoInvitation}
        onRevokeInvitation={addendum.revokeDemoInvitation}
        isDemo
      />
    </div>
  );
};

export const PrivateUsersAccessPage: React.FC = () => {
  const { project: projectId = '' } = useParams<{ project: string }>();
  const { activeProject, loadActiveProject, activeProjectError } = usePrivateProjects();
  const project = activeProject?.id===projectId ? activeProject : null;
  useEffect(()=>{if(projectId)void loadActiveProject(projectId);},[projectId,loadActiveProject]);
  const routes=getProjectRoutes('/projects',projectId);
  const railGroups=useMemo(()=>buildTeamRailGroups(routes,'team'),[routes]);
  return <div className="min-h-dvh bg-white text-[#1B2A4A]"><PrivateNavbar inProjectContext projectId={projectId} projectName={project?.name} hasContextualRail/>
    <div className="flex"><ContextualRail moduleLabel="Team" groups={railGroups} projectSettingsPath={routes.settingsPath}/>
      <main className="min-w-0 flex-1 p-6">{project?<><Breadcrumb items={[{ label: 'Overview', href: routes.overviewPath }, { label: 'Team' }]} className="mb-2" /><LiveTeamDirectory key={projectId} project={project}/></>:<p role="status">{activeProjectError?.message||'Loading project…'}</p>}</main>
    </div></div>;
};
