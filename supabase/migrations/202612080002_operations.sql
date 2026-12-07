begin;
create index if not exists projects_creator_status_idx on public.projects(created_by,status);
create or replace view public.admin_project_counts as
select created_by, count(*) as created, count(*) filter(where status <> 'deleted') as retained,
count(*) filter(where status='draft') as drafts,count(*) filter(where status='ready') as ready,
count(*) filter(where status='active') as active,count(*) filter(where status='archived') as archived,
count(*) filter(where status='deleted') as deleted,max(created_at) as last_created
from public.projects group by created_by;
create or replace view public.admin_platform_counts as
select (select count(*) from auth.users u where not exists(select 1 from public.demo_workspaces d where d.auth_user_id=u.id)) as registered_users,
(select count(*) from public.blueprint_assets where status<>'removed') as drawings,
(select coalesce(sum(size_bytes),0) from public.blueprint_assets where status<>'removed') as drawing_bytes,
(select count(*) from public.model_versions) as model_versions,
(select coalesce(sum(attempt_count),0) from public.processing_jobs) as processing_attempts,
(select count(*) from public.processing_jobs where status='failed') as failed_jobs,
count(*) as projects_created,count(*) filter(where status='active') as active,
count(*) filter(where status='ready') as ready,count(*) filter(where status='draft') as drafts,
count(*) filter(where status='archived') as archived,count(*) filter(where status='deleted') as deleted
from public.projects p where not exists(select 1 from public.demo_workspaces d where d.auth_user_id=p.created_by);
revoke all on public.admin_project_counts,public.admin_platform_counts from public,anon,authenticated;
grant select on public.admin_project_counts,public.admin_platform_counts to service_role;

create table public.material_events(
 id uuid primary key, project_id uuid not null references public.projects(id),
 actor uuid not null references auth.users(id), material text not null check(length(material) between 1 and 120),
 unit text not null check(length(unit) between 1 and 20),
 action text not null check(action in ('request','approve','order','receive','reserve','release','issue')),
 quantity numeric(16,3) not null check(quantity>0 and quantity<'Infinity'::numeric),
 previous_id uuid unique references public.material_events(id), created_at timestamptz not null default clock_timestamp()
);
create index material_history on public.material_events(project_id,material,unit,created_at);
alter table public.material_events enable row level security;
revoke all on public.material_events from public,anon,authenticated;
grant select on public.material_events to authenticated;
create policy material_read on public.material_events for select to authenticated using
(exists(select 1 from public.project_memberships m where m.project_id=material_events.project_id and m.user_id=auth.uid() and m.status='active'));
create function public.material_post(p_id uuid,p_project uuid,p_material text,p_unit text,p_action text,p_quantity numeric,p_previous uuid default null)
returns void language plpgsql security definer set search_path='' as $$
declare who uuid:=auth.uid(); member_role text; prior public.material_events; stock numeric; held numeric;
begin
select m.role into member_role from public.project_memberships m join public.projects p on p.id=m.project_id
where m.user_id=who and m.project_id=p_project and m.status='active' and p.status not in ('deleted','archived');
if member_role is null or (p_action='approve' and member_role<>'owner') or
(p_action not in ('request','approve') and member_role not in ('architect','contractor')) then raise exception 'Access denied'; end if;
perform pg_advisory_xact_lock(hashtextextended(p_project::text,0));
if exists(select 1 from public.material_events where id=p_id and actor=who and project_id=p_project and action=p_action) then return; end if;
p_material:=lower(trim(p_material)); p_unit:=lower(trim(p_unit)); p_quantity:=round(p_quantity,3);
if p_action in ('approve','order','receive','release','issue') then
 select * into prior from public.material_events where id=p_previous and project_id=p_project;
 if not found or prior.action<>(case p_action when 'approve' then 'request' when 'order' then 'approve' when 'receive' then 'order' else 'reserve' end) then raise exception 'Invalid predecessor'; end if;
 p_material:=prior.material;p_unit:=prior.unit;p_quantity:=prior.quantity;
elsif p_previous is not null then raise exception 'Unexpected predecessor'; end if;
if p_action='reserve' then
 select coalesce(sum(case action when 'receive' then quantity when 'issue' then -quantity else 0 end),0),
 coalesce(sum(case action when 'reserve' then quantity when 'issue' then -quantity when 'release' then -quantity else 0 end),0)
 into stock,held from public.material_events where project_id=p_project and material=p_material and unit=p_unit;
 if stock-held<p_quantity then raise exception 'Insufficient available stock'; end if;
end if;
insert into public.material_events(id,project_id,actor,material,unit,action,quantity,previous_id) values(p_id,p_project,who,p_material,p_unit,p_action,p_quantity,p_previous);
end $$;
revoke all on function public.material_post from public,anon;
grant execute on function public.material_post to authenticated;
commit;
