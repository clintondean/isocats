const root=new URL('..',import.meta.url).href
const r=root+'src/world/clanWorldRegistry.ts';const m:any=await import(r)
const get=m.getClanWorld??m.getClanWorldProvider??Object.values(m).find((f:any)=>typeof f==='function')
for(const c of ['thunder','river','shadow','wind','sky']){const o=get(c).layout.createCampObjects().filter((x:any)=>x.denStyle);const out=[];for(let i=0;i<o.length;i++)for(let j=i+1;j<o.length;j++){const d=Math.hypot(o[i].position.x-o[j].position.x,o[i].position.z-o[j].position.z);if(d<4.2)out.push(`${o[i].id}(${o[i].denStyle})/${o[j].id}(${o[j].denStyle}) ${d.toFixed(2)}`)}console.log(c,o.length,'dens',out.join(' | ')||'no close pairs')}
