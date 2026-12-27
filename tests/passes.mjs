// Where do passes go wrong? Traces every pass to the next touch.
import {Sim} from '../sim.js';import {CLUBS} from '../data.js';import {side} from './side.mjs';
const s0=+process.argv[2]||1,R={},xs=[],hold=[];
for(let m=0;m<3;m++){const sim=new Sim({home:side(CLUBS[(s0+m*3)%20]),away:side(CLUBS[(s0*7+m*5+1)%20],'4-2-3-1'),seed:s0*77+m,auto:true});
 let cur=null,ow=null,ot=0;const mk=sim.markPass;sim.markPass=function(p,r){if(cur)add(cur,'superseded');mk.call(this,p,r);cur={team:p.team,air:0,t:this.time,d:Math.hypot(p.x-r.x,p.z-r.z),rec:r,set:this.tick-this.sT<30}};
 const lf=sim.loft;sim.loft=function(...a){const r=lf.apply(this,a);if(cur)cur.air=1;return r};
 const add=(c,o)=>{const k=(c.air?'air ':'gnd ')+(c.d<12?'short ':c.d<22?'mid ':'long ')+o;R[k]=(R[k]||0)+1;cur=null};
 for(let i=0;i<43200&&sim.state!='end';i++){const l=sim.last;sim.step();if(sim.state=='half')sim.secondHalf();
  if(sim.owner!==ow){if(ow)hold.push(sim.time-ot);ow=sim.owner;ot=sim.time}
  if(cur&&sim.owner)add(cur,sim.owner.team==cur.team?'ok':'intercepted');else if(cur&&sim.holder)add(cur,sim.holder.team==cur.team?'ok':'gk');else if(cur&&sim.state=='dead')add(cur,'dead:'+sim.next.type);else if(cur&&sim.last!==l&&sim.time-cur.t>.05)add(cur,sim.last.team==cur.team?'badtouch':'opptouch');
  if(i%30==0&&sim.state=='play')xs.push(Math.abs(sim.ball.x));sim.events.length=0}}
hold.sort((a,b)=>a-b);console.log(JSON.stringify(R),'hold median',hold[hold.length>>1]?.toFixed(2),'ball in final third',(xs.filter(x=>x>17.5).length/xs.length).toFixed(2),(xs.filter(x=>x>34).length/xs.length).toFixed(2));
