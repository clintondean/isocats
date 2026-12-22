const root=new URL('..',import.meta.url).href
const [,,clan,mode]=process.argv
const {Simulation}=await import(root+'src/sim/simulation.ts')
const sim:any=new Simulation(clan as any)
const ev=()=>sim.drainMajorEvents().map((e:any)=>e.title)
const run=(s:number)=>{for(let i=0;i<s*10;i++)sim.update(100)}
const roles=()=>{const r:any={};for(const c of sim.getSnapshot().cats)if(c.lifeState==='living')r[c.role]=(r[c.role]??0)+1;return JSON.stringify(r)}
console.log(clan,mode,roles())
if(mode==='queen'){
  const f=sim.cats.find((c:any)=>c.sex==='female'&&c.role==='warrior'&&c.lifecycle.moonAge<90)
  console.log(sim.debugTriggerBirth(f?.id)); const mum=sim.cats.find((c:any)=>c.role==='queen'&&sim.cats.some((k:any)=>k.role==='kit'&&k.family.motherId===c.id&&k.id.startsWith('kit-')))
  console.log('mother',mum?.name,mum?.role,mum?.homeObjectId,ev())
  const acts:Record<string,number>={}
  for(let i=0;i<45;i++){run(1);const a=mum?.currentAction?.actionId;if(a)acts[a]=(acts[a]??0)+1}
  console.log('queen actions',JSON.stringify(acts))
  for(let m=0;m<8;m++){sim.debugAdvanceMoons(1);run(1)}
  console.log(mum?.name,mum?.role,roles(),ev().filter((t:string)=>/queen|apprentice|duties|died/.test(t)))
  for(let m=0;m<8;m++){sim.debugAdvanceMoons(1);run(1)}
  console.log('after 16 moons',roles(),ev().filter((t:string)=>/warrior name|duties|died|elders/.test(t)))
}else{
  let dead=0,fever=0,n=0,i=0;const t0=Date.now()
  for(;i<150&&Date.now()-t0<35000;i++){const s:any=new Simulation(clan as any);if(mode==='weak')for(const c of s.cats){c.needs.hunger=82;c.needs.fatigue=85;c.condition.injury=40}
    if(!s.triggerWorldEvent('rat-attack')){console.log('did not trigger');break}
    const e=s.activeWorldEvents[0];n+=e.participantIds.length
    for(let t=0;t<5;t++)s.update(100)
    e.elapsedMs=e.durationMs-250
    for(let t=0;t<6;t++)s.update(100)
    dead+=s.cats.filter((c:any)=>c.lifeState!=='living').length;fever+=s.cats.filter((c:any)=>c.condition.illnessType==='fever').length}
  console.log(mode,'raids',i,'defenders',n,'dead',dead,(100*dead/n).toFixed(2)+'%','fever',fever)
}
