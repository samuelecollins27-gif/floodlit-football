// A simple scripted player against each difficulty. usage: node tests/levels.mjs <level> <matches>
import {Sim} from '../sim.js';import {CLUBS} from '../data.js';import {side} from './side.mjs';
const L=+process.argv[2],n=+process.argv[3]||6,off=+process.argv[4]||0;let gf=0,ga=0,sh=0,sa=0,w=0;
for(let m=0;m<n;m++){const s=new Sim({home:side(CLUBS[(m*3+5+off)%20]),away:side(CLUBS[(m*3+6+off)%20]),user:0,level:L,half:180,seed:(m+off*50)*97+L*7+3,auto:true});let wait=0;
 for(let i=0;i<60000&&s.state!='end';i++){const c=s.ctrl,g=s.teams[0].dir,b=s.ball;wait--;
  if(c){if(s.owner===c||(s.state=='set'&&s.set.team==0)){const gx=g*52.5-c.x,d=Math.hypot(gx,c.z);s.input={mx:gx/d,mz:-c.z/d,sprint:s.pressure(c)<.4,press:false};
    if(wait<=0){if(d<19){s.cmd('shoot',.25+.2*Math.abs(Math.sin(m+i)));wait=60}else if(s.pressure(c)>.45&&c.held>.5){const o=s.bestPass(c);if(o){const l=Math.hypot(o.r.x-c.x,o.r.z-c.z);s.input.mx=(o.r.x-c.x)/l;s.input.mz=(o.r.z-c.z)/l;s.cmd(o.type=='lob'?'lob':o.type=='through'?'through':'pass',.4)}wait=35}}}
   else{const dx=b.x+b.vx*.2-c.x,dz=b.z+b.vz*.2-c.z,d=Math.hypot(dx,dz)||1;s.input={mx:dx/d,mz:dz/d,sprint:d>4,press:d<12};if(s.owner&&s.owner.team==1&&d<1.6&&wait<=0){s.cmd('tackle');wait=40}}}
  s.step();s.events.length=0;if(s.state=='half')s.secondHalf()}
 const[a,b]=s.teams.map(t=>t.score);gf+=a;ga+=b;w+=a>b;sh+=s.teams[0].stats.shots;sa+=s.teams[1].stats.shots}
console.log('level',L,'for',(gf/n).toFixed(1),'against',(ga/n).toFixed(1),'shots',(sh/n).toFixed(1),(sa/n).toFixed(1),'wins',w+'/'+n);
