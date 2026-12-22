const root=new URL('..',import.meta.url).href
const [,,clan]=process.argv
const {Simulation}=await import(root+'src/sim/simulation.ts')
const s:any=new Simulation(clan as any); s.debugTriggerBirth(s.cats.find((c:any)=>c.sex==='female'&&c.role==='warrior')?.id)
for(let m=0;m<14;m++){s.debugAdvanceMoons(1);for(let i=0;i<5;i++)s.update(100)}
console.log(clan,s.cats.filter((c:any)=>c.lifeState==='living').map((c:any)=>c.name+':'+c.role).join(' '))
