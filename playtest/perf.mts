const root=new URL('..',import.meta.url).href
const [,,clan]=process.argv
const {Simulation}=await import(root+'src/sim/simulation.ts')
const s:any=new Simulation(clan as any);const c0=process.cpuUsage();const t=Date.now();let i=0
for(;i<3000&&Date.now()-t<40000;i++)s.update(100)
const c=process.cpuUsage(c0);console.log(clan,(i/600).toFixed(2),'sim-min',((c.user+c.system)/1e6/(i/600)).toFixed(2),'cpu-s per sim-min')
