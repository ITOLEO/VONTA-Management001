import type {SupabaseClient} from '@supabase/supabase-js';
import {VontaAddendumService} from './addendumService';
export async function fieldStore(db:SupabaseClient,id?:string,share?:string,user?:string){
 const query=db.from('field_state').select('*');
 const state=await (id?query.eq('project_id',id):query.contains('share_keys',[share])).maybeSingle();
 if(state.error)throw Error('Cannot load field state');
 const pid=id||state.data?.project_id;
 if(!pid)throw Error('Unknown project');
 const [project,members,shifts,models,areas]=await Promise.all([
 db.from('projects').select('name,status').eq('id',pid).single(),
 db.from('project_memberships').select('*').eq('project_id',pid).eq('status','active'),
 db.from('attendance_shifts').select('*').eq('project_id',pid),
 db.from('model_versions').select('id').eq('project_id',pid).eq('status','published'),
 db.from('project_areas').select('id').eq('project_id',pid)]);
 if(!project.data||project.data.status==='deleted'||!members.data||!shifts.data||!models.data||!areas.data)throw Error('Project unavailable');
 if(id&&!members.data.some(m=>m.user_id===user))throw Error('Not a member');
 const service=new VontaAddendumService(()=>new Date());
 const saved=state.data?.payload;
 if(saved)service.restore(saved);
 service.registerProjectContext({projectId:pid,projectName:project.data.name,isDeleted:false,availableModelVersionIds:models.data.map(v=>v.id),availableAreaIds:areas.data.map(v=>v.id)});
 for(const m of members.data){
 const grants=saved?.grants?.[m.id];
 service.upsertMember({membershipId:m.id,projectId:pid,userId:m.user_id,displayName:m.invited_email||m.user_id,email:m.invited_email||'',role:m.role,status:m.status,hasMandorGrant:grants?.mandor??m.has_mandor_grant,hasAccountingGrant:m.has_accounting_grant,canDownloadWorkspaceView:grants?.download??m.can_download_workspace_view,canShareWorkspaceView:grants?.share??m.can_share_workspace_view,division:grants?.division??m.division,teamId:grants?.team??m.team_id});
 }
 for(const s of shifts.data)service.upsertShiftObligation({id:s.id,projectId:pid,workerUserId:s.worker_user_id,workerName:s.worker_user_id,division:s.division,teamId:s.team_id,workDate:s.work_date,timezone:s.timezone,eligibility:s.eligibility,shiftStartUtcMs:s.shift_start_utc?Date.parse(s.shift_start_utc):null,shiftLabel:s.shift_label,assignedMandorUserIds:s.assigned_mandor_user_ids});
 const before=JSON.stringify(service.snapshot());
 return {service,save:async()=>{
 const payload=service.snapshot();
 if(JSON.stringify(payload)===before)return;
 const version=state.data?.version??0;
 const row={project_id:pid,version:version+1,payload,updated_at:new Date().toISOString(),share_keys:payload.shares.flatMap(s=>s.publicToken?[s.id,s.publicToken]:[s.id])};
 const table=db.from('field_state');
 const result=await (version?table.update(row).eq('project_id',pid).eq('version',version):table.insert(row)).select('version').single();
 if(result.error)throw Error('Concurrent or failed field update');
 }};
}
