// Plays AI matches and reports averages. usage: node tests/stats.mjs <firstSeed> <count>
import {Sim} from '../sim.js';import {CLUBS} from '../data.js';import {side} from './side.mjs';
const s0=+process.argv[2]||1,n=+process.argv[3]||4,S={},ev={};let bad=0,over=0,strong=0;const t0=Date.now();
for(let m=0;m<n;m++){const a=CLUBS[(s0+m*3)%20],b=CLUBS[(s0*7+m*5+1)%20];
 const sim=new Sim({home:side(a),away:side(b==a?CLUBS[(m+9)%20]:b,'4-2-3-1'),seed:s0*991+m,auto:true,half:150});let i=0;
 for(;i<60*60*12&&sim.state!='end';i++){sim.step();if(sim.state=='half')sim.secondHalf();for(const e of sim.events){const k=e.type+(e.kind?':'+e.kind:'')+(e.card?':'+e.card:'');ev[k]=(ev[k]||0)+1}sim.events.length=0;
  const q=sim.ball;if(!Number.isFinite(q.x+q.y+q.z+q.vx)||sim.all().some(p=>!Number.isFinite(p.x+p.z+p.face))){bad++;console.log('NaN',m,i,sim.state);break}}
 if(sim.state!='end')over++;
 for(const t of sim.teams)for(const k in t.stats)S[k]=(S[k]||0)+t.stats[k];S.goals=(S.goals||0)+sim.teams[0].score+sim.teams[1].score;S.st=(S.st||0)+sim.all().reduce((x,p)=>x+p.st,0)/22;}
for(const k in S)S[k]=+(S[k]/n).toFixed(2);for(const k in ev)ev[k]=+(ev[k]/n).toFixed(1);
console.log(JSON.stringify({n,bad,over,S,ev,ms:Date.now()-t0}));
