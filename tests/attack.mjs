// Records decisions made by the ball carrier in the attacking third.
import {Sim} from '../sim.js';import {CLUBS} from '../data.js';import {side} from './side.mjs';
const s0=+process.argv[2]||1,C={};const add=(k,v=1)=>{const o=C[k]??=[0,0];o[0]++;o[1]+=v};let zone={},n=0;
for(let m=0;m<3;m++){const sim=new Sim({home:side(CLUBS[(s0+m*3)%20]),away:side(CLUBS[(s0*7+m*5+1)%20],'4-2-3-1'),seed:s0*77+m,auto:true});
 const z=p=>{const x=p.x*sim.teams[p.team].dir;return x<0?'own':x<18?'mid':x<34?'a18-34':Math.abs(p.z)<20?'box':'wing'};
 for(const f of['doPass','doShot','clear','loft'])(o=>{sim[f]=function(p,...a){add(z(p)+' '+f);return o.call(this,p,...a)}})(sim[f]);
 let prev=null;const gain=sim.gain;sim.gain=function(p){if(sim.last&&sim.last.team!==p.team)add(z(sim.last)+' LOST',1);return gain.call(this,p)};
 for(let i=0;i<43200&&sim.state!='end';i++){sim.step();if(sim.state=='half')sim.secondHalf();sim.events.length=0;
  if(sim.owner&&i%6==0){const o=sim.owner;add(z(o)+' own.speed',Math.hypot(o.vx,o.vz));add(z(o)+' pressure',sim.pressure(o));if(z(o)=='box'||z(o)=='a18-34'){add(z(o)+' mates ahead of ball',sim.teams[o.team].players.filter(q=>q!==o&&q.x*sim.teams[o.team].dir>o.x*sim.teams[o.team].dir).length);add(z(o)+' defenders goalside',sim.teams[1-o.team].players.filter(q=>!q.gk&&q.x*sim.teams[o.team].dir>o.x*sim.teams[o.team].dir).length)}}
  add('state '+sim.state+(sim.state=='play'?(sim.owner?' owned':sim.holder?' gk':' loose'):''))}}
for(const k of Object.keys(C).sort())console.log(k.padEnd(28),C[k][0],(C[k][1]/C[k][0]).toFixed(2));
