import {useEffect,useState} from 'react';
import {supabase} from '../lib/supabaseClient';
import {Button} from './Button';
type Row={id:string;material:string;unit:string;quantity:number;action:string;previous_id:string|null;created_at:string};
export function MaterialLedger({id,role}:{id:string;role:string}){
 const [rows,setRows]=useState<Row[]>([]),[error,setError]=useState(''),[busy,setBusy]=useState(true);
 const lead=['contractor','architect'].includes(role);
 async function load(){
  if(!supabase){setError('Connect Supabase first.');return}
  const all:Row[]=[];
  for(;;){
   const {data,error}=await supabase.from('material_events').select('*').eq('project_id',id).order('created_at').order('id').range(all.length,all.length+499);
   if(error){setError(error.message);setBusy(false);return}
   if(!data.length)break;
   all.push(...data);
  }
  setRows(all.reverse());setBusy(false);
 }
 useEffect(()=>{void load()},[id]);
 async function post(action:string,row:Pick<Row,'material'|'unit'|'quantity'>,previous?:string){
  if(!supabase||busy)return;
  setBusy(true);setError('');
  const {error}=await supabase.rpc('material_post',{p_id:crypto.randomUUID(),p_project:id,p_action:action,p_material:row.material,p_quantity:row.quantity,p_unit:row.unit,p_previous:previous??null});
  if(error)setError(error.message);
  await load();
 }
 const used=new Set(rows.map(r=>r.previous_id));
 const balances=new Map<string,{stock:number;held:number}>();
 for(const r of rows){
  const key=JSON.stringify([r.material,r.unit]);
  const b=balances.get(key)??{stock:0,held:0};
  const q=Math.round(Number(r.quantity)*1000);
  if(r.action==='receive')b.stock+=q;
  if(r.action==='issue')b.stock-=q;
  if(r.action==='reserve')b.held+=q;
  if(['release','issue'].includes(r.action))b.held-=q;
  balances.set(key,b);
 }
 return <section className="w-full space-y-6"><h1 className="vonta-page-title">Warehouse & procurement</h1>
 <form className="flex flex-wrap items-end gap-3" onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget);void post((e.nativeEvent as SubmitEvent).submitter?.getAttribute('value')||'request',{material:String(f.get('material')),unit:String(f.get('unit')),quantity:Number(f.get('quantity'))})}}>
 {['material','unit','quantity'].map(k=><label key={k} className="capitalize">{k}<input required name={k} className="block rounded-lg border p-2" type={k==='quantity'?'number':'text'} min=".001" step=".001"/></label>)}
 <Button disabled={busy} type="submit" value="request">Request purchase</Button>{lead&&<Button disabled={busy} type="submit" value="reserve" variant="secondary">Reserve stock</Button>}</form>
 {error&&<p role="alert">{error}</p>}
 <h2>Inventory</h2>{Array.from(balances,([key,b])=><p key={key}>{JSON.parse(key).join(' · ')} — On hand {b.stock/1000} · Reserved {b.held/1000} · Available {(b.stock-b.held)/1000}</p>)}
 <h2>Activity</h2>{!rows.length&&!busy&&!error&&<p>No material activity yet.</p>}
 {rows.map(r=><div className="flex flex-wrap items-center gap-4 border-b py-2" key={r.id}>{new Date(r.created_at).toLocaleString()} · {r.material} · {r.quantity} {r.unit} · {r.action}
 {!used.has(r.id)&&(role==='owner'&&r.action==='request'?['approve']:lead?({approve:['order'],order:['receive'],reserve:['issue','release']} as Record<string,string[]>)[r.action]:[])?.map(a=><Button key={a} size="sm" disabled={busy} onClick={()=>void post(a,r,r.id)}>{a}</Button>)}</div>)}</section>
}
