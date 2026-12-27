import {Sim} from '../sim.js';import {CLUBS} from '../data.js';import {side} from './side.mjs';
const C={};const s0=+process.argv[2]||1;
for(let m=0;m<2;m++){const sim=new Sim({home:side(CLUBS[(s0+m*3)%20]),away:side(CLUBS[(s0*7+m*5+1)%20]),seed:s0*77+m,auto:true});
 for(const f of['header2','loft','doPass','doShot','clear','release','takeSet','skill','tackle','catchBall'])(o=>{sim[f]=function(...a){const k=f+(f=='doPass'?':'+a[2]:f=='header2'?(this.lastKick&&this.lastKick.act=='head'?':after head':':after foot')+(this.setTaker&&this.time-(this.stT||0)<3?' setpiece':''):'');if(f=='takeSet')this.stT=this.time;C[k]=(C[k]||0)+1;return o.apply(this,a)}})(sim[f]);
 for(let i=0;i<43200&&sim.state!='end';i++){sim.step();if(sim.state=='half')sim.secondHalf();sim.events.length=0}}
console.log(C);
