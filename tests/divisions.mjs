// Un giocatore automatico semplice contro ogni divisione. uso: node tests/divisions.mjs <divisione> <partite>
import {Sim,aiLevel} from '../sim.js';import * as C from '../career.js';
const D=+process.argv[2],n=+process.argv[3]||6;let gf=0,ga=0,sh=0,sa=0,w=0,d0=0;
for(let m=0;m<n;m++){const s0=C.newClub({name:'Prova',code:'PRO',kit:C.KITS[0],away:C.KITS[6],crest:{s:0,i:0},captain:C.captains()[0].id,mgr:{}},m*13+D);const mineT=C.DIVS[D].r+1,me=C.mySide(s0),av=me.xi.reduce((a,p)=>a+p.o,0)/11,up=p=>({...p,o:Math.round(Math.min(97,p.o+Math.max(0,mineT-av))),s:p.s.map(v=>Math.min(97,v+Math.max(0,mineT-av)))});me.xi=me.xi.map(up);me.bench=me.bench.map(up);
 const s=new Sim({home:me,away:C.rival((m*3+D)%20,C.DIVS[D].r,D<3),user:0,level:aiLevel(D/7*1.75),half:180,seed:m*97+D*7+3,auto:true});let wait=0;
 for(let i=0;i<60000&&s.state!='end';i++){const c=s.ctrl,g=s.teams[0].dir,b=s.ball;wait--;
  if(c){if(s.owner===c||(s.state=='set'&&s.set.team==0)){const gx=g*52.5-c.x,d=Math.hypot(gx,c.z);s.input={mx:gx/d,mz:-c.z/d,sprint:s.pressure(c)<.4,press:false};
    if(wait<=0){if(d<19){s.cmd('shoot',.25+.2*Math.abs(Math.sin(m+i)));wait=60}else if(s.pressure(c)>.45&&c.held>.5){const o=s.bestPass(c);if(o){const l=Math.hypot(o.r.x-c.x,o.r.z-c.z);s.input.mx=(o.r.x-c.x)/l;s.input.mz=(o.r.z-c.z)/l;s.cmd(o.type=='lob'?'lob':o.type=='through'?'through':'pass',.4)}wait=35}}}
   else{const dx=b.x+b.vx*.2-c.x,dz=b.z+b.vz*.2-c.z,d=Math.hypot(dx,dz)||1;s.input={mx:dx/d,mz:dz/d,sprint:d>4,press:d<12};if(s.owner&&s.owner.team==1&&d<1.6&&wait<=0){s.cmd('tackle');wait=40}}}
  s.step();s.events.length=0;if(s.state=='half')s.secondHalf()}
 const[a,b]=s.teams.map(t=>t.score);gf+=a;ga+=b;w+=a>b;d0+=a==b;sh+=s.teams[0].stats.shots;sa+=s.teams[1].stats.shots}
console.log('div',D,'gol',(gf/n).toFixed(1),(ga/n).toFixed(1),'tiri',(sh/n).toFixed(1),(sa/n).toFixed(1),'V/N',w+'/'+d0,'su',n);
