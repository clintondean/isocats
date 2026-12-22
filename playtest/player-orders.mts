const root=new URL('..',import.meta.url).href
const {Simulation}=await import(root+'src/sim/simulation.ts')
for(const clan of ['sky','thunder']){const s:any=new Simulation(clan as any);let tried=0,ok=0,why:any={},full=0
 for(let i=0;i<1800;i++){s.update(100);if(i%60===0)for(const c of s.cats){if(c.role!=='warrior')continue;const o=s.objects.filter((x:any)=>x.kind==='water');const opts=s.getAvailableTargetActions?.(c.id,{type:'object',id:o[0].id})??s.listTargetActions?.(c.id,{type:'object',id:o[0].id})??[];if(!opts.length)continue;if(c.queue.length>=3)full++;tried++;const r=s.queuePlayerAction(c.id,opts[0]);if(r.ok)ok++;else why[r.message.replace(c.name,'X')]=(why[r.message.replace(c.name,'X')]??0)+1;if(i%240===0)s.clearQueuedActions(c.id)}}
 console.log(clan,'orders',tried,'accepted',ok,'cat had a full self-made or player queue',full,JSON.stringify(why))}
const s:any=new Simulation('sky' as any);const c=s.cats.find((x:any)=>x.role==='warrior');for(let i=0;i<20;i++)s.update(100)
const mk=(l:string,src:string)=>({id:l,actionId:'patrol-sweep-leg',label:l,summary:'',category:'environment',source:src,targetType:'point',targetPosition:{x:5,y:0,z:5},durationMs:1000,elapsedMs:0,phase:'moving',reason:''})
c.queue=[mk('a','ai'),mk('b','ai'),mk('c','ai')];const w=s.objects.find((x:any)=>x.kind==='water');const opt=(s.listTargetActionsForCat?.(c.id,{type:'object',id:w.id})??[])[0]??{actionId:'drink-water',label:'Drink Water',summary:'',category:'environment',targetType:'object',targetId:w.id,targetLabel:w.label,targetPosition:w.position,durationMs:3000,score:50,reason:''}
for(let n=1;n<=5;n++)console.log('order',n,JSON.stringify(s.queuePlayerAction(c.id,opt)),'queue',c.queue.map((q:any)=>q.source).join())
