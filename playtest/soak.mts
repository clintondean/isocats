const root=new URL('..',import.meta.url).href
// final integrated soak: invariants, deaths, needs, hunts, warnings
const [,,clan,mins]=process.argv
const {Simulation}=await import(root+'src/sim/simulation.ts')
const s:any=new Simulation(clan as any);const T=+mins*600;const h:any={},ev:any={};const last=new Map(),mv=new Map();const issues=new Set<string>();let give=0,ns=[0,0,0],n=0;const w=s.world.terrain
for(let i=0;i<T;i++){s.update(100)
 for(const e of s.drainMajorEvents()){if(/died|running|low|rat|Rat|fox|Fox|badger|Badger|dog|Dog|queen|sick|greencough|storm/.test(e.title))ev[e.title]=(ev[e.title]??0)+1}
 s.drainSoundCues()
 if(i%10===0)for(const c of s.cats){if(c.lifeState!=='living')continue
  const a=c.currentAction;if(!Number.isFinite(c.position.x+c.position.z+c.needs.hunger))issues.add('NaN '+c.name)
  if(a){if(a.id!==last.get(c.id)){last.set(c.id,a.id);if(a.category==='prey'||a.actionId==='fish-from-bank')h[a.actionId]=(h[a.actionId]??0)+1}
   const k=mv.get(c.id);if(a.phase==='moving'&&k&&k.id===a.id&&Math.hypot(k.x-c.position.x,k.z-c.position.z)<.4){if(i-k.i>200)issues.add('STUCK '+c.name+' '+a.actionId)}else mv.set(c.id,{id:a.id,x:c.position.x,z:c.position.z,i})}
  if(/gives up for now/.test(c.recentThought)&&i%300===0)give++
  if(i%100===0){ns[0]+=c.needs.hunger;ns[1]+=c.needs.thirst;ns[2]+=c.needs.fatigue;n++}}
 if(i%50===0)for(const p of s.prey){if(!p.available)continue;const inW=w.isPointInWater(p.position.x,p.position.z);if(p.kind==='fish'&&!w.isPointInFishWater(p.position.x,p.position.z))issues.add('fish on land '+p.id);if(['rabbit','hare','mouse','shrew','squirrel','lizard','rat'].includes(p.kind)&&inW)issues.add(p.kind+' in water '+p.id)}}
console.log('==',clan,mins+'min living',s.cats.filter((c:any)=>c.lifeState==='living').length,'dead',s.cats.filter((c:any)=>c.lifeState!=='living').map((c:any)=>c.name+':'+c.deathCause).join()||'none','| hunger/thirst/fatigue',ns.map(x=>(x/n).toFixed(0)).join('/'),'| moss',s.resources.moss)
console.log(' hunts',JSON.stringify(h));console.log(' events',JSON.stringify(ev));console.log(' issues',[...issues].slice(0,12).join('; ')||'none',' gave-up',give)
