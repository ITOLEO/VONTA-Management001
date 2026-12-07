begin;
create table public.field_state(
 project_id uuid primary key references public.projects(id) on delete cascade,
 version bigint not null default 1,
 payload jsonb not null check(jsonb_typeof(payload)='object'),
 share_keys text[] not null default '{}',
 updated_at timestamptz not null default now()
);
create index field_share_lookup on public.field_state using gin(share_keys);
create table public.demo_project_events(id uuid primary key,created_at timestamptz not null default now());
alter table public.field_state enable row level security;
alter table public.demo_project_events enable row level security;
revoke all on public.field_state,public.demo_project_events from public,anon,authenticated;
grant select,insert,update on public.field_state,public.demo_project_events to service_role;
commit;
