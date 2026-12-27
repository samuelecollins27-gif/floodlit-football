// What makes the ball loose, and for how long?
import {Sim} from '../sim.js';import {CLUBS} from '../data.js';import {side} from './side.mjs';
const s0=+process.argv[2]||1,C={};
for(let m=0;m<2;m++){const sim=new Sim({home:side(CLUBS[(s0+m*3)%20]),away:side(CLUBS[(s0*7+m*5+1)%20]),seed:s0*77+m,auto:true});let ow=null,why='',t0=0;
 for(let i=0;i<43200&&sim.state!='end';i++){const prev=sim.owner,pd=prev?Math.hypot(prev.x-sim.ball.x,prev.z-sim.ball.z):0;sim.step();if(sim.state=='half')sim.secondHalf();const ev=sim.events.map(e=>e.type).filter(t=>!['bounce','dribble','added'].includes(t));sim.events.length=0;
  if(prev&&!sim.owner){why=ev.join('+')||('ran away d='+Math.round(pd));t0=sim.time}
  else if(!prev&&!sim.owner&&ev.length&&sim.state=='play'){const c=C[why]??=[0,0];c[0]++;c[1]+=sim.time-t0;why='then '+ev.join('+');t0=sim.time}
  if(!prev&&sim.owner||sim.state!='play'){if(why){const c=C[why]??=[0,0];c[0]++;c[1]+=sim.time-t0;why=''}}}}
for(const[k,c]of Object.entries(C).sort((a,b)=>b[1][1]-a[1][1]).slice(0,14))console.log(k.padEnd(34),c[0],'avg',(c[1]/c[0]).toFixed(2),'total',c[1].toFixed(0));
