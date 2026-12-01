-- VONTA Management — Migration 202611300001
-- Authentication Demo Accounts & Demo Dashboard State (Architect Demo Active)
-- Jalankan SQL migration ini di Supabase SQL Editor agar sistem Try Demo (Architect) aktif.

begin;

create extension if not exists pgcrypto;

-- 1. Bersihkan data lama & perketat constraint role demo menjadi 4 role:
--    worker, accounting, architect, owner (menghapus admin/developer demo & contractor demo)
delete from public.demo_account_activity
where role not in ('worker', 'accounting', 'architect', 'owner');

alter table public.demo_account_activity
  drop constraint if exists demo_account_activity_role_check;

alter table public.demo_account_activity
  add constraint demo_account_activity_role_check
  check (role in ('worker', 'accounting', 'architect', 'owner'));

-- 2. Tabel Demo Workspaces (mengatur status aktif per role demo + relasi ke auth.users)
create table if not exists public.demo_workspaces (
  role text primary key check (role in ('worker', 'accounting', 'architect', 'owner')),
  slug text not null unique,
  title text not null,
  email text not null unique,
  description text not null,
  auth_user_id uuid references auth.users (id) on delete set null,
  is_active boolean not null default false,
  activated_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 3. Tabel Demo Dashboard State (menyimpan state workspace & statistik akses demo dari database)
create table if not exists public.demo_dashboard_state (
  role text primary key references public.demo_workspaces (role) on delete cascade,
  project_slug text not null default 'paviliun-kerja',
  project_name text not null default 'Paviliun Kerja',
  active_sheet_code text not null default 'A-03',
  published_models_count integer not null default 1 check (published_models_count >= 0),
  open_pins_count integer not null default 4 check (open_pins_count >= 0),
  pending_qc_count integer not null default 2 check (pending_qc_count >= 0),
  session_count integer not null default 0 check (session_count >= 0),
  last_entered_at timestamptz,
  dashboard_config jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

-- 4. Seed akun Authentication Supabase (auth.users + auth.identities + public.profiles)
--    Hanya akun demo Architect yang dibuat & diaktifkan sekarang.
do $$
declare
  v_architect_email constant text := 'architect-demo@demo.vonta.example';
  v_architect_id uuid;
begin
  select id
    into v_architect_id
  from auth.users
  where lower(email) = v_architect_email
  limit 1;

  if v_architect_id is null then
    v_architect_id := 'a0000000-0000-4000-8000-000000000003'::uuid;

    insert into auth.users (
      instance_id,
      id,
      aud,
      role,
      email,
      encrypted_password,
      email_confirmed_at,
      raw_app_meta_data,
      raw_user_meta_data,
      created_at,
      updated_at,
      confirmation_token,
      email_change,
      email_change_token_new,
      recovery_token
    )
    values (
      '00000000-0000-0000-0000-000000000000'::uuid,
      v_architect_id,
      'authenticated',
      'authenticated',
      v_architect_email,
      extensions.crypt('demo123123', extensions.gen_salt('bf')),
      now(),
      jsonb_build_object(
        'provider', 'email',
        'providers', jsonb_build_array('email'),
        'vonta_demo', true,
        'vonta_demo_role', 'architect',
        'vonta_profession', 'architect'
      ),
      jsonb_build_object(
        'full_name', 'Architect Demo',
        'display_name', 'Architect Demo',
        'role', 'architect'
      ),
      now(),
      now(),
      '',
      '',
      '',
      ''
    );
  else
    update auth.users
    set
      encrypted_password = extensions.crypt('demo123123', extensions.gen_salt('bf')),
      email_confirmed_at = coalesce(email_confirmed_at, now()),
      raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb) || jsonb_build_object(
        'provider', 'email',
        'providers', jsonb_build_array('email'),
        'vonta_demo', true,
        'vonta_demo_role', 'architect',
        'vonta_profession', 'architect'
      ),
      raw_user_meta_data = coalesce(raw_user_meta_data, '{}'::jsonb) || jsonb_build_object(
        'full_name', 'Architect Demo',
        'display_name', 'Architect Demo',
        'role', 'architect'
      ),
      updated_at = now()
    where id = v_architect_id;
  end if;

  if not exists (
    select 1
    from auth.identities
    where user_id = v_architect_id
      and provider = 'email'
  ) then
    insert into auth.identities (
      id,
      user_id,
      identity_data,
      provider,
      provider_id,
      last_sign_in_at,
      created_at,
      updated_at
    )
    values (
      gen_random_uuid(),
      v_architect_id,
      jsonb_build_object(
        'sub', v_architect_id::text,
        'email', v_architect_email,
        'email_verified', true,
        'phone_verified', false
      ),
      'email',
      v_architect_id::text,
      now(),
      now(),
      now()
    );
  end if;

  insert into public.profiles (
    user_id,
    display_name,
    display_timezone
  )
  values (
    v_architect_id,
    'Architect Demo',
    'Asia/Makassar'
  )
  on conflict (user_id) do update
  set
    display_name = excluded.display_name,
    display_timezone = excluded.display_timezone,
    updated_at = now();

  -- 5. Seed 4 role demo workspaces (hanya Architect yang aktif saat ini)
  insert into public.demo_workspaces (
    role,
    slug,
    title,
    email,
    description,
    auth_user_id,
    is_active,
    activated_at
  )
  values
    (
      'worker',
      'worker-demo',
      'Worker',
      'worker-demo@demo.vonta.example',
      'Open assigned field Pins, check in daily attendance, and upload room work photos.',
      null,
      false,
      null
    ),
    (
      'accounting',
      'accounting-demo',
      'Accounting',
      'accounting-demo@demo.vonta.example',
      'Track department budgets, review material allocations, and monitor cost variance.',
      null,
      false,
      null
    ),
    (
      'architect',
      'architect-demo',
      'Architect',
      v_architect_email,
      'Inspect A-03 blueprints, review 3D room models, and verify site Pins directly.',
      v_architect_id,
      true,
      now()
    ),
    (
      'owner',
      'owner-demo',
      'Owner',
      'owner-demo@demo.vonta.example',
      'Follow overall site progress, quality sign-offs, and live project cashflow.',
      null,
      false,
      null
    )
  on conflict (role) do update
  set
    slug = excluded.slug,
    title = excluded.title,
    email = excluded.email,
    description = excluded.description,
    auth_user_id = excluded.auth_user_id,
    is_active = excluded.is_active,
    activated_at = coalesce(public.demo_workspaces.activated_at, excluded.activated_at),
    updated_at = now();

  -- 6. Seed state dashboard Architect
  insert into public.demo_dashboard_state (
    role,
    project_slug,
    project_name,
    active_sheet_code,
    published_models_count,
    open_pins_count,
    pending_qc_count,
    dashboard_config
  )
  values (
    'architect',
    'paviliun-kerja',
    'Paviliun Kerja',
    'A-03',
    1,
    4,
    2,
    jsonb_build_object(
      'role', 'architect',
      'workspaceTitle', 'Architect dashboard',
      'projectSlug', 'paviliun-kerja',
      'projectName', 'Paviliun Kerja',
      'featuredTools', jsonb_build_array(
        'blueprints',
        'spatial',
        'pin',
        'team',
        'accounting',
        'attendance',
        'settings'
      )
    )
  )
  on conflict (role) do update
  set
    project_slug = excluded.project_slug,
    project_name = excluded.project_name,
    active_sheet_code = excluded.active_sheet_code,
    dashboard_config = excluded.dashboard_config,
    updated_at = now();
end $$;

-- 7. Row Level Security & Permissions
alter table public.demo_workspaces enable row level security;
alter table public.demo_dashboard_state enable row level security;

revoke all on public.demo_workspaces from public, anon, authenticated;
revoke all on public.demo_dashboard_state from public, anon, authenticated;

grant select, insert, update, delete on public.demo_workspaces to service_role;
grant select, insert, update, delete on public.demo_dashboard_state to service_role;

grant select on public.demo_workspaces to authenticated;
grant select on public.demo_dashboard_state to authenticated;

drop policy if exists demo_workspaces_select_own on public.demo_workspaces;
create policy demo_workspaces_select_own on public.demo_workspaces
  for select to authenticated
  using (is_active = true and auth_user_id = auth.uid());

drop policy if exists demo_dashboard_state_select_own on public.demo_dashboard_state;
create policy demo_dashboard_state_select_own on public.demo_dashboard_state
  for select to authenticated
  using (
    exists (
      select 1
      from public.demo_workspaces w
      where w.role = demo_dashboard_state.role
        and w.is_active = true
        and w.auth_user_id = auth.uid()
    )
  );

-- 8. RPC untuk mencatat aktivasi & masuk ke demo dashboard secara atomik (khusus server service_role)
create or replace function public.enter_demo_workspace(p_role text)
returns table (
  role text,
  slug text,
  title text,
  email text,
  auth_user_id uuid,
  project_slug text,
  project_name text,
  active_sheet_code text,
  published_models_count integer,
  open_pins_count integer,
  pending_qc_count integer,
  session_count integer,
  last_entered_at timestamptz
)
language plpgsql
security definer
set search_path = public, auth
as $$
#variable_conflict use_column
declare
  v_now timestamptz := now();
begin
  if p_role <> 'architect' then
    raise exception 'Demo workspace "%" is not activated yet.', coalesce(p_role, '');
  end if;

  if not exists (
    select 1
    from public.demo_workspaces w
    join auth.users u on u.id = w.auth_user_id
    where w.role = p_role
      and w.is_active = true
  ) then
    raise exception 'Demo workspace "%" is not active or auth user is missing.', p_role;
  end if;

  insert into public.demo_account_activity (role, last_sign_in_at)
  values (p_role, v_now)
  on conflict (role) do update
  set last_sign_in_at = excluded.last_sign_in_at;

  update public.demo_dashboard_state s
  set
    session_count = s.session_count + 1,
    last_entered_at = v_now,
    updated_at = v_now
  where s.role = p_role;

  return query
  select
    w.role,
    w.slug,
    w.title,
    w.email,
    w.auth_user_id,
    d.project_slug,
    d.project_name,
    d.active_sheet_code,
    d.published_models_count,
    d.open_pins_count,
    d.pending_qc_count,
    d.session_count,
    d.last_entered_at
  from public.demo_workspaces w
  join public.demo_dashboard_state d on d.role = w.role
  where w.role = p_role;
end;
$$;

revoke all on function public.enter_demo_workspace(text) from public, anon, authenticated;
grant execute on function public.enter_demo_workspace(text) to service_role;

notify pgrst, 'reload schema';

commit;
