const root=new URL('..',import.meta.url).href
const m=await import(root+'src/sim/mortalityRisk.ts')
const mk=(h,t,f,inj,ill)=>({needs:{hunger:h,thirst:t,fatigue:f},condition:{injury:inj,illness:ill,illnessType:'greencough',treatment:0}})
for(const [n,c] of Object.entries({healthy:mk(25,25,30,0,0),peckish:mk(45,40,50,5,0),tired:mk(30,30,80,0,0),hungry:mk(80,40,40,0,0),hurt:mk(30,30,40,50,0),wreck:mk(80,60,85,50,40)})){const s=m.getCatStrain(c);console.log(n.padEnd(8),s.toFixed(2),['fox-raid','rat-attack','dog-raid','badger-raid'].map(k=>k+' '+(100*m.getRaidDeathChance(k,s)).toFixed(2)+'%').join('  '))}
