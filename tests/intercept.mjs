// For failed ground passes: how open did the AI think the lane was, and where was it cut out?
import {Sim} from '../sim.js';import {CLUBS} from '../data.js';import {side} from './side.mjs';
const s0=+process.argv[2]||1,B={},F={};let cur=null;
for(let m=0;m<3;m++){const sim=new Sim({home:side(CLUBS[(s0+m*3)%20]),away:side(CLUBS[(s0*7+m*5+1)%20]),seed:s0*77+m,auto:true});cur=null;
 const dp=sim.doPass;sim.doPass=function(p,r,type,tx,tz){const o=sim.laneOpen(p,tx??r.x,tz??r.z,15,type=='lob');const x=this.ball.x,z=this.ball.z;dp.call(this,p,r,type,tx,tz);cur={o,type,p,r,x,z,L:Math.hypot(r.x-x,r.z-z),t:this.time,q:sim.state}};
 for(let i=0;i<43200&&sim.state!='end';i++){const l=sim.last,ps=sim.pass;sim.step();if(sim.state=='half')sim.secondHalf();sim.events.length=0;
  if(cur&&(sim.owner||sim.holder||sim.state!='play'||sim.pass!==ps&&sim.time-cur.t>.1)){const w=sim.owner||sim.holder||sim.last,ok=sim.state=='play'&&w.team==cur.p.team;const k=cur.type+' p='+(Math.round(cur.o*5)/5).toFixed(1);const b=B[k]??=[0,0];b[0]++;b[1]+=ok;
   if(!ok){const fr=Math.hypot(sim.ball.x-cur.x,sim.ball.z-cur.z)/cur.L;const kk=(sim.state!='play'?'out ':'cut ')+(fr<.3?'early':fr<.8?'middle':fr<1.15?'at receiver':'beyond');F[kk]=(F[kk]||0)+1}else if(w!==cur.r)F['other mate']=(F['other mate']||0)+1;cur=null}}}
for(const k of Object.keys(B).sort())console.log(k,B[k][0],(B[k][1]/B[k][0]).toFixed(2));console.log(F);
