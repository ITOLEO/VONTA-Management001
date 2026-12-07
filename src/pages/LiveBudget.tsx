import { useEffect, useRef, useState } from 'react';
import { supabase } from '../lib/supabaseClient';
import { useAuth } from '../context/AuthContext';
import { BudgetDashboardSection } from '../components/BudgetDashboardSection';
import { Button } from '../components/Button';
import { DropdownMenu } from '../components/DropdownMenu';
import { DatePicker } from '../components/DatePicker';
import { formatIsoDateLocal, parseIsoDateLocal } from '../utils/datePickerHelpers';
import type { AuthorizedProject } from '../domain/accountTypes';
import { isProjectLead } from '../domain/accountTypes';
import type { ProjectDepartment } from '../domain/departmentCatalog';
import type { ProjectBudgetLedger } from '../domain/budgetLedger';

async function readTable(table: string, projectId: string) {
  if (!supabase) throw new Error('The database is unavailable.');
  const rows = [];
  for (let offset = 0; ; offset += 500) {
    const { error, data } = await supabase
      .from(table)
      .select('*')
      .eq('project_id', projectId)
      .order('id')
      .range(offset, offset + 499);
    if (error) throw new Error('The project ledger could not be read.');
    rows.push(...data);
    if (data.length < 500) return rows;
  }
}
async function loadBudget(projectId: string) {
  const [depts, allocations, charges] = await Promise.all(
    ['project_departments', 'department_budget_allocations', 'department_budget_charges'].map((t) =>
      readTable(t, projectId),
    ),
  );
  const departments: ProjectDepartment[] = depts
    .sort((a, b) => a.sort_order - b.sort_order)
    .map((d) => ({
      id: d.id,
      projectId,
      name: d.name,
      slug: d.slug,
      defaultPinColor: d.default_pin_color,
      isSeeded: d.is_default,
      sortOrder: d.sort_order,
      createdAt: d.created_at,
    }));
  const ledger: ProjectBudgetLedger = {
    projectId,
    currency: 'IDR',
    allocations: allocations.map((a) => ({
      id: a.id,
      projectId,
      departmentId: a.department_id,
      periodMonth: a.effective_date.slice(0, 7),
      amount: a.amount_idr,
      currency: 'IDR',
      actorName: a.created_by,
      recordedAt: a.created_at,
      note: a.note,
    })),
    charges: charges
      .filter((c) => !c.is_committed)
      .map((c) => ({
        id: c.id,
        projectId,
        departmentId: c.department_id,
        periodMonth: c.charge_date.slice(0, 7),
        postedDate: c.charge_date,
        amount: c.amount_idr,
        currency: 'IDR',
        kind: 'internal_usage',
        actorName: c.created_by,
        description: c.description,
        sourceRecordId: c.reference_code || c.id,
      })),
    commitments: charges
      .filter((c) => c.is_committed)
      .map((c) => ({
        id: c.id,
        projectId,
        departmentId: c.department_id,
        periodMonth: c.charge_date.slice(0, 7),
        amount: c.amount_idr,
        currency: 'IDR',
        description: c.description,
        createdAt: c.created_at,
        sourceRecordId: c.reference_code || c.id,
      })),
  };
  return { ledger, departments };
}
export function LiveBudget({
  project,
  editable = false,
}: {
  project: AuthorizedProject;
  editable?: boolean;
}) {
  const { user } = useAuth();
  const write =
    isProjectLead(project.membership.role) ||
    project.membership.role === 'accounting' ||
    project.membership.hasAccountingGrant;
  const visible = write || project.membership.role === 'owner';
  const [data, setData] = useState<Awaited<ReturnType<typeof loadBudget>> | null>(null);
  const [message, setMessage] = useState('');
  const [pending, setPending] = useState(false);
  const [revision, setRevision] = useState(0);
  const [entryKind, setEntryKind] = useState<'allocation' | 'charge'>('allocation');
  const [entryDepartmentId, setEntryDepartmentId] = useState('');
  const requestId = useRef('');
  const today = new Intl.DateTimeFormat('en-CA', {
    timeZone: project.timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
  const [entryDate, setEntryDate] = useState(today);
  useEffect(() => {
    let current = true;
    setData(null);
    if (visible)
      loadBudget(project.id)
        .then((result) => {
          if (current) setData(result);
        })
        .catch((e) => {
          if (current) setMessage(e.message);
        });
    return () => {
      current = false;
    };
  }, [project.id, visible, revision, user?.id]);
  async function post(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase || !user || !write || pending) return;
    const form = event.currentTarget;
    const fields = new FormData(form);
    const alloc = fields.get('kind') === 'allocation';
    const amount = Number(fields.get('amount'));
    if (!Number.isSafeInteger(amount) || amount <= 0) {
      setMessage('Enter a positive whole number of rupiah.');
      return;
    }
    const id = (requestId.current ||= crypto.randomUUID());
    const row = {
      id,
      project_id: project.id,
      department_id: fields.get('department'),
      amount_idr: amount,
      created_by: user.id,
    };
    setPending(true);
    setMessage('');
    try {
      const request = alloc
        ? supabase
            .from('department_budget_allocations')
            .insert({ ...row, effective_date: fields.get('date'), note: fields.get('note') })
        : supabase
            .from('department_budget_charges')
            .insert({
              ...row,
              charge_date: fields.get('date'),
              description: fields.get('note'),
              reference_code: id,
            });
      const { error } = await request;
      if (error && error.code !== '23505')
        throw new Error('The entry could not be saved. Check your project access and retry.');
      requestId.current = '';
      form.reset();
      setEntryDate(today);
      setRevision((n) => n + 1);
      setMessage('Entry posted to the department ledger.');
    } catch (e) {
      setMessage(e instanceof Error ? e.message : 'The entry could not be saved.');
    } finally {
      setPending(false);
    }
  }
  if (!visible)
    return editable ? <p>Budget access is limited to the project finance team and owner.</p> : null;
  const current = data?.ledger.projectId === project.id ? data : null;
  const activeEntryDepartmentId = entryDepartmentId || current?.departments[0]?.id || '';
  return (
    <section>
      {message && (
        <p role="status" className="vt-note">
          {message}
        </p>
      )}
      {!current ? (
        <p className="vt-note">
          {message ? (
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => {
                setMessage('');
                setRevision((n) => n + 1);
              }}
            >
              Reload ledger
            </Button>
          ) : (
            'Loading project ledger…'
          )}
        </p>
      ) : (
        <>
          {editable && write && (
            <form
              className="vt-ledger-form"
              onSubmit={post}
              onChange={() => {
                requestId.current = '';
              }}
            >
              <h2>Post a budget entry</h2>
              <fieldset disabled={pending}>
                <div className="grid gap-[0.3rem] text-[0.9rem]">
                  <span>Entry type</span>
                  <DropdownMenu
                    ariaLabel="Entry type"
                    className="w-full justify-between"
                    label={
                      entryKind === 'charge' ? 'Posted spend' : 'Additional allocation'
                    }
                    items={[
                      {
                        label: 'Additional allocation',
                        active: entryKind === 'allocation',
                        onSelect: () => setEntryKind('allocation'),
                      },
                      {
                        label: 'Posted spend',
                        active: entryKind === 'charge',
                        onSelect: () => setEntryKind('charge'),
                      },
                    ]}
                  />
                  <input type="hidden" name="kind" value={entryKind} />
                </div>
                <div className="grid gap-[0.3rem] text-[0.9rem]">
                  <span>Department</span>
                  <DropdownMenu
                    ariaLabel="Department"
                    className="w-full justify-between"
                    label={
                      current.departments.find((d) => d.id === activeEntryDepartmentId)?.name ??
                      current.departments[0]?.name ??
                      'Select department'
                    }
                    items={current.departments.map((d) => ({
                      label: d.name,
                      active: activeEntryDepartmentId === d.id,
                      onSelect: () => setEntryDepartmentId(d.id),
                    }))}
                  />
                  <input type="hidden" name="department" value={activeEntryDepartmentId} />
                </div>
                <DatePicker
                  size="sm"
                  label="Entry date"
                  name="date"
                  required
                  allowClear={false}
                  showToday
                  value={parseIsoDateLocal(entryDate)}
                  onChange={(d) => {
                    if (d) setEntryDate(formatIsoDateLocal(d));
                  }}
                />
                <label>
                  Amount (IDR)
                  <input type="number" name="amount" min="1" step="1" required />
                </label>
                <label>
                  Description
                  <input name="note" maxLength={240} required />
                </label>
                <Button type="submit" variant="primary" loading={pending}>
                  {pending ? 'Posting…' : 'Post entry'}
                </Button>
              </fieldset>
            </form>
          )}
          <BudgetDashboardSection
            departments={current.departments}
            ledger={current.ledger}
            projectTimezone={project.timezone}
            defaultSelectedDate={today}
            accountingHref={'/projects/' + project.id + '/accounting'}
            canAddDepartment={false}
          />
        </>
      )}
    </section>
  );
}
