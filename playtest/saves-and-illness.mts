const root=new URL('..',import.meta.url).href
const store:any={};(globalThis as any).window={localStorage:{getItem:(k:string)=>store[k]??null,setItem:(k:string,v:string)=>{store[k]=v},removeItem:(k:string)=>{delete store[k]}}};(globalThis as any).localStorage=(globalThis as any).window.localStorage
const [,,mode]=process.argv;const {Simulation}=await import(root+'src/sim/simulation.ts')
if(mode==='save'){for(const clan of ['shadow','thunder','wind','river']){const s:any=Simulation.createForLaunch(clan as any,'new');for(let i=0;i<300;i++)s.update(100)
  s.debugTriggerBirth(s.cats.find((c:any)=>c.sex==='female'&&c.role==='warrior')?.id);if(clan==='shadow')s.triggerWorldEvent('rat-attack');for(let i=0;i<50;i++)s.update(100)
  const sum=(x:any)=>JSON.stringify([x.cats.map((c:any)=>[c.name,c.role,c.homeObjectId,c.lifeState]),x.activeWorldEvents.map((e:any)=>[e.kind,!!e.predatorRaid]),x.objects.filter((o:any)=>o.denStyle||o.rockVariant).length,x.resources])
  const r=s.saveClanState();const b:any=Simulation.createForLaunch(clan as any,'continue');const ok=sum(s)===sum(b);for(let i=0;i<400;i++)b.update(100)
  console.log(clan,'save',r.ok,'identical after load',ok,'queens',b.cats.filter((c:any)=>c.role==='queen').length,'events after',b.activeWorldEvents.map((e:any)=>e.kind).join()||'none')}}
else{const S=(await import(root+'src/sim/simulation.ts')).Simulation
 // natural sickness: start every cat with whitecough and see who dies in 10 game-minutes, looked-after vs weak clan
 for(const weak of [false,true]){let dead:any={},n=0,peak=0;const t=Date.now();for(let k=0;k<3&&Date.now()-t<25000;k++){const s:any=new S('wind');s.nextWorldEventMs=1e12
  for(const c of s.cats){c.condition.illnessType='greencough';c.condition.illness=weak?92:60;if(weak){c.needs.hunger=80;c.needs.fatigue=80}}n+=s.cats.length
  for(let i=0;i<3600&&Date.now()-t<25000;i++){s.update(100);if(i%50===0)for(const c of s.cats)peak=Math.max(peak,c.condition.illness)}
  for(const c of s.cats)if(c.lifeState!=='living')dead[c.deathCause]=(dead[c.deathCause]??0)+1}
 console.log(weak?'weak and gravely ill':'mildly ill, otherwise healthy','cats',n,'dead',JSON.stringify(dead),'peak illness',peak.toFixed(0))}}
