// usage: node --import tsx hand-checks.mts rat|patrol|nest|storm|ratodds [clan]
// Player orders that were never exercised after the overhaul, driven at simulation level.
const root=new URL('..',import.meta.url).href
const [,,mode,clanArg]=process.argv
const {Simulation}=await import(root+'src/sim/simulation.ts')
const tick=(s:any,n:number)=>{for(let i=0;i<n;i++)s.update(100)}
const dist=(a:any,b:any)=>Math.hypot(a.x-b.x,a.z-b.z)
// Follows one cat until it has no player work left; returns the actions it went through.
const follow=(s:any,cat:any,maxTicks:number)=>{const seen:string[]=[];let lastId='',t=0
  for(;t<maxTicks;t++){s.update(100);const a=cat.currentAction
    if(a&&a.id!==lastId){lastId=a.id;seen.push(`${a.actionId}[${a.source}]`)}
    if(a&&seen[seen.length-1]!==`${a.actionId}[${a.source}]:${a.phase}`&&a.phase==='acting'&&!seen[seen.length-1].endsWith('*'))seen[seen.length-1]+='*'
    if(!cat.queue.some((q:any)=>q.source==='player')&&(!a||a.source!=='player')&&t>5)break}
  return {seen,seconds:t/10}}

if(mode==='rat')for(const clan of clanArg?[clanArg]:['sky','shadow']){
  const out:any={ordered:0,accepted:0,reached:0,caught:0,missed:0,noOption:0,never:0,why:{} as any}
  for(let run=0;run<12;run++){const s:any=new Simulation(clan as any);s.timeOfDay=10;tick(s,20)
    const rats=s.prey.filter((p:any)=>p.kind==='rat'&&p.available);const warriors=s.cats.filter((c:any)=>c.role==='warrior'&&c.lifeState==='living')
    const cat=warriors[run%warriors.length],rat=rats[run%rats.length]
    const opt=s.getAvailableTargetActions(cat.id,{type:'prey',id:rat.id}).find((a:any)=>a.category==='prey')
    if(!opt){out.noOption++;console.log(clan,cat.name,rat.id,'no hunt option; options:',s.getAvailableTargetActions(cat.id,{type:'prey',id:rat.id}).map((a:any)=>a.actionId).join()||'none','fatigue',cat.needs.fatigue.toFixed(0));continue}
    out.ordered++;const r=s.queuePlayerAction(cat.id,opt);if(!r.ok){out.why[r.message]=(out.why[r.message]??0)+1;continue}
    out.accepted++;const fk=s.resources.freshKill,inj=cat.condition.injury,d0=dist(cat.position,rat.position)
    let acted=false,t=0,thought=''
    for(;t<1500;t++){s.update(100);const a=cat.currentAction;if(a?.actionId===opt.actionId&&a.phase!=='moving')acted=true
      if(acted&&(!a||a.actionId!==opt.actionId)){thought=cat.recentThought;break}
      if(!acted&&t>10&&(!a||a.actionId!==opt.actionId)&&!cat.queue.some((q:any)=>q.actionId===opt.actionId)){thought='DROPPED: '+cat.recentThought;break}}
    if(acted)out.reached++;else out.never++
    const carrying=cat.carryingPrey?.kind??cat.carryingPrey??null;const got=carrying||s.resources.freshKill>fk||!rat.available
    if(acted&&got)out.caught++;else if(acted)out.missed++
    console.log(clan,cat.name,'->',rat.id,opt.label,'walk',d0.toFixed(0),'took',(t/10).toFixed(0)+'s',acted?'struck':'never struck','| carrying',JSON.stringify(carrying),'rat available',rat.available,'injury',inj.toFixed(0)+'->'+cat.condition.injury.toFixed(0),'|',thought)}
  console.log('==',clan,JSON.stringify(out))}

// How often a free cat would pick a rat when it decides to hunt: scores of every hunt candidate.
if(mode==='ratodds')for(const clan of clanArg?[clanArg]:['sky','shadow']){
  const h:any={};const s:any=new Simulation(clan as any);const last=new Map()
  const mins=Number(process.env.MINS??12)
  for(let i=0;i<mins*600;i++){s.update(100);s.drainMajorEvents();s.drainSoundCues()
    if(i%10===0)for(const c of s.cats){const a=c.currentAction;if(a&&a.id!==last.get(c.id)){last.set(c.id,a.id);if(a.category==='prey')h[a.actionId+'['+a.source+']']=(h[a.actionId+'['+a.source+']']??0)+1}}
    if(i===1200){const camp=s.world.layout?.campCenter??{x:0,z:0};for(const p of s.prey)if(p.available)h['_d '+p.kind]=Math.min(h['_d '+p.kind]??999,Math.round(dist(p.position,camp)))}}
  console.log('==',clan,mins+'min hunts started (and nearest prey of each kind to camp centre, _d)',JSON.stringify(h))
  const s2:any=new Simulation(clan as any);s2.timeOfDay=10;tick(s2,20);const rows:any={}
  for(const c of s2.cats.filter((c:any)=>c.role==='warrior')){c.needs.hunger=70;for(const p of s2.prey.filter((p:any)=>p.available))for(const a of s2.getAvailableTargetActions(c.id,{type:'prey',id:p.id}).filter((a:any)=>a.category==='prey')){const d=dist(c.position,p.position);const net=a.score-Math.min(10,d*0.12);(rows[p.kind]??=[]).push(net)}}
  const ranks:any={};for(const c of s2.cats.filter((c:any)=>c.role==='warrior')){const best:any={};for(const p of s2.prey.filter((p:any)=>p.available))for(const a of s2.getAvailableTargetActions(c.id,{type:'prey',id:p.id}).filter((a:any)=>a.category==='prey')){const net=a.score-Math.min(10,dist(c.position,p.position)*0.12);best[p.kind]=Math.max(best[p.kind]??-99,net)}const order=Object.keys(best).sort((x,y)=>best[y]-best[x]);const r=order.indexOf('rat');ranks[c.name]='rank '+(r+1)+'/'+order.length+' gap '+(best[order[0]]-best.rat).toFixed(1)}
  console.log('  ',clan,'rat against the best hunt each warrior has of other kinds (a hunt ranked 2nd needs a gap under 2 to win, 3rd or lower cannot):',JSON.stringify(ranks))
  for(const k in rows){const v=rows[k];console.log('  ',clan,k,'candidates',v.length,'mean net score at hunger 70',(v.reduce((x:number,y:number)=>x+y,0)/v.length).toFixed(1))}}

// Every warrior pair that is offered the order, in a fresh game each time, with random world events held off.
if(mode==='patrol')for(const clan of clanArg?[clanArg]:['thunder','river','shadow','wind','sky']){
  const probe:any=new Simulation(clan as any);tick(probe,20);const ids=probe.cats.filter((c:any)=>c.role==='warrior'&&c.lifeState==='living').map((c:any)=>c.id)
  const pairs:string[][]=[];let unoffered=0;for(const a of ids)for(const b of ids)if(a!==b){if(probe.getAvailableTargetActions(a,{type:'cat',id:b}).some((o:any)=>o.actionId==='patrol-together'))pairs.push([a,b]);else unoffered++}
  const max=Number(process.env.PAIRS??8);const step=Math.max(1,Math.floor(pairs.length/max));const sum={trials:0,accepted:0,finished:0,leaderLegs:[] as number[],partnerJoined:0,partnerLegs:[] as number[]}
  for(let p=0;p<pairs.length&&sum.trials<max;p+=step){const s:any=new Simulation(clan as any);s.nextWorldEventMs=1e12;s.timeOfDay=10;tick(s,20)
    const cat=s.cats.find((c:any)=>c.id===pairs[p][0]),mate=s.cats.find((c:any)=>c.id===pairs[p][1])
    const opt=s.getAvailableTargetActions(cat.id,{type:'cat',id:mate.id}).find((a:any)=>a.actionId==='patrol-together');if(!opt)continue
    sum.trials++;const start={...cat.position},mstart={...mate.position};const r=s.queuePlayerAction(cat.id,opt);if(r.ok)sum.accepted++
    let far=0,mfar=0,legs=0,mlegs=0,lastId='',mlast='',apart=0,n=0;const seen:string[]=[];let t=0
    const busy=(c:any)=>['patrol-sweep-leg','patrol-together'].includes(c.currentAction?.actionId)||c.queue.some((q:any)=>['patrol-sweep-leg','patrol-together'].includes(q.actionId))
    for(;t<3000;t++){s.update(100);far=Math.max(far,dist(cat.position,start));mfar=Math.max(mfar,dist(mate.position,mstart))
      const a=cat.currentAction;if(a&&a.id!==lastId){lastId=a.id;seen.push(a.actionId+'['+a.source+']');if(a.actionId==='patrol-sweep-leg')legs++}
      const m=mate.currentAction;if(m&&m.id!==mlast){mlast=m.id;if(m.actionId==='patrol-sweep-leg')mlegs++}
      if(a?.actionId==='patrol-sweep-leg'){apart+=dist(cat.position,mate.position);n++}
      if(t>20&&!busy(cat)&&!busy(mate))break}
    if(t<3000)sum.finished++;sum.leaderLegs.push(legs);sum.partnerLegs.push(mlegs);if(mlegs>0)sum.partnerJoined++
    console.log('  ',clan,cat.name,'+',mate.name,r.ok?'accepted':'REFUSED '+r.message,'| finished',t<3000,'in',(t/10).toFixed(0)+'s | leader legs',legs,'went',far.toFixed(0),'| partner legs',mlegs,'went',mfar.toFixed(0),'| mean gap on route',n?(apart/n).toFixed(0):'-','|',seen.join(' > '))}
  console.log('==',clan,'pairs offered the order',pairs.length,'not offered',unoffered,JSON.stringify(sum))}

if(mode==='nest'){const s:any=new Simulation('sky' as any);s.timeOfDay=10;tick(s,20)
  const c=s.cats.find((x:any)=>x.id==='clovertail');console.log('Clovertail role',c.role,'home',c.homeObjectId,'fatigue',c.needs.fatigue.toFixed(0),'pregnant',!!c.lifecycle.pregnancy)
  for(const nest of s.objects.filter((o:any)=>o.kind==='nest')){const opts=s.getAvailableTargetActions(c.id,{type:'object',id:nest.id}).map((a:any)=>a.actionId);console.log('  ',nest.id,'offers',opts.join()||'NOTHING')}
  for(const f of [10,40]){const s2:any=new Simulation('sky' as any);s2.timeOfDay=10;tick(s2,20);const k=s2.cats.find((x:any)=>x.id==='clovertail');k.needs.fatigue=f
    const nest=s2.objects.find((o:any)=>o.id===k.homeObjectId);const opt=s2.getAvailableTargetActions(k.id,{type:'object',id:nest.id}).find((a:any)=>a.actionId==='sleep-in-nest')
    if(!opt){console.log('fatigue',f,': Sleep in Nest is NOT offered at',nest.id);continue}
    const r=s2.queuePlayerAction(k.id,opt);let slept=false,t=0,dmin=99
    for(;t<1500;t++){s2.update(100);const a=k.currentAction;if(a?.actionId==='sleep-in-nest'&&a.phase!=='moving'){slept=true;dmin=Math.min(dmin,dist(k.position,nest.position))}if(slept&&a?.actionId!=='sleep-in-nest')break}
    console.log('fatigue',f,JSON.stringify(r),'slept',slept,'after',(t/10).toFixed(0)+'s, distance from nest while sleeping',dmin.toFixed(1),'fatigue now',k.needs.fatigue.toFixed(0),'justSlept',k.flags.justSlept,'|',k.recentThought)}}

if(mode==='storm')for(const clan of clanArg?[clanArg]:['thunder','river','shadow','wind','sky']){
  const s:any=new Simulation(clan as any);s.timeOfDay=10;tick(s,20);s.drainMajorEvents()
  const stress0=s.cats.reduce((x:number,c:any)=>x+c.needs.stress,0)/s.cats.length,exp0=s.cats.reduce((x:number,c:any)=>x+c.condition.exposure,0)/s.cats.length
  const ok=s.triggerWorldEvent('thunderstorm');const e=s.activeWorldEvents[0];const titles:string[]=[];let t=0,thoughts=0,sheltering=0,samples=0
  const before=new Map(s.cats.map((c:any)=>[c.id,c.recentThought]))
  for(;t<3000;t++){s.update(100);for(const m of s.drainMajorEvents())titles.push((t/10).toFixed(0)+'s '+m.title);s.drainSoundCues()
    if(t%50===0){samples++;sheltering+=s.cats.filter((c:any)=>['sleep-in-nest','inspect-medicine-den','doze'].includes(c.currentAction?.actionId)).length}
    if(!s.activeWorldEvents.some((x:any)=>x.kind==='thunderstorm')&&t>5)break}
  for(const c of s.cats)if(c.recentThought!==before.get(c.id)&&/thunder|storm|rain|lightning/i.test(c.recentThought))thoughts++
  const n=s.cats.length
  console.log('==',clan,'triggered',ok,e?.label,'planned',e?.durationMs/1000+'s','ended after',(t/10).toFixed(0)+'s | stress',stress0.toFixed(0),'->',(s.cats.reduce((x:number,c:any)=>x+c.needs.stress,0)/n).toFixed(0),'exposure',exp0.toFixed(0),'->',(s.cats.reduce((x:number,c:any)=>x+c.condition.exposure,0)/n).toFixed(0),'| cats left with a storm thought',thoughts,'| mean sheltering',(sheltering/samples).toFixed(1),'of',n,'\n   notices:',titles.join(' | '))}
