-- Existing drafts already support zero sheets. Retain all project data and review history.
begin;
alter table public.blueprint_assets
  drop constraint if exists blueprint_assets_status_check,
  drop constraint if exists blueprint_assets_mime_type_check,
  drop constraint if exists blueprint_assets_specifications_check;
alter table public.blueprint_assets
  add constraint blueprint_assets_status_check check
    (status in ('draft','uploaded','processing','published','retired','removed')),
  add constraint blueprint_assets_mime_type_check check
    (mime_type in ('application/pdf','image/png','image/jpeg','application/octet-stream')),
  add constraint blueprint_assets_specifications_check check
    (not (calibration ? 'specifications') or jsonb_typeof(calibration->'specifications') = 'object');
comment on column public.blueprint_assets.calibration is
  'Reference measurements and optional per-sheet specifications. Retained in the model calibration snapshot.';
update storage.buckets
set public=false, allowed_mime_types=array(
  select distinct mime from unnest(coalesce(allowed_mime_types, array[]::text[]) ||
    array['application/pdf','image/jpeg','image/png','application/octet-stream']) as mime
) where id='vonta-blueprints';
-- The server verifies the creator identity and hashes the project password before calling this RPC.
revoke execute on function public.create_project_draft_atomic(uuid,text,text,text,text,text,text) from public, anon, authenticated;
grant execute on function public.create_project_draft_atomic(uuid,text,text,text,text,text,text) to service_role;
commit;
