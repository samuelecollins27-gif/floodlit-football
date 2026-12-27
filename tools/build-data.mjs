// Builds data.js from a saved copy of the public FPL feed. Names and positions are looked up; ratings are this game's own.
import fs from 'node:fs';
const d=JSON.parse(fs.readFileSync(process.argv[2],'utf8'));
// code, short name, home [shirt, trim, shorts, socks, pattern], away
const K={
'Arsenal':['ARS','Arsenal',['#d8101f','#ffffff','#ffffff','#d8101f','sleeves'],['#1c2b52','#e8c15a','#1c2b52','#1c2b52','plain']],
'Aston Villa':['AVL','Aston Villa',['#7a1437','#94c5ea','#ffffff','#94c5ea','sleeves'],['#f4f4f0','#7a1437','#7a1437','#f4f4f0','plain']],
'Bournemouth':['BOU','Bournemouth',['#c9141d','#111111','#111111','#111111','stripes'],['#e9eef2','#3a78b5','#e9eef2','#e9eef2','plain']],
'Brentford':['BRE','Brentford',['#d3111c','#ffffff','#141414','#141414','stripes'],['#1f3b6b','#e9d36c','#1f3b6b','#1f3b6b','plain']],
'Brighton':['BHA','Brighton',['#1257b8','#ffffff','#1257b8','#ffffff','stripes'],['#f0d43a','#1b2a4c','#1b2a4c','#f0d43a','plain']],
'Chelsea':['CHE','Chelsea',['#123f9e','#ffffff','#123f9e','#ffffff','plain'],['#f2efe6','#123f9e','#f2efe6','#f2efe6','plain']],
'Coventry City':['COV','Coventry City',['#79bde8','#ffffff','#79bde8','#79bde8','plain'],['#17171b','#79bde8','#17171b','#17171b','plain']],
'Crystal Palace':['CRY','Crystal Palace',['#1b4aa0','#c8202f','#1b4aa0','#1b4aa0','stripes'],['#f3e04c','#1b4aa0','#1b4aa0','#f3e04c','sash']],
'Everton':['EVE','Everton',['#12429a','#ffffff','#ffffff','#ffffff','plain'],['#e6d9b8','#1b2340','#1b2340','#e6d9b8','plain']],
'Fulham':['FUL','Fulham',['#f7f7f5','#111111','#111111','#f7f7f5','plain'],['#b5162b','#111111','#b5162b','#b5162b','plain']],
'Hull City':['HUL','Hull City',['#ee8a12','#111111','#111111','#ee8a12','stripes'],['#f4f4f0','#ee8a12','#f4f4f0','#f4f4f0','plain']],
'Ipswich Town':['IPS','Ipswich Town',['#1d3f94','#ffffff','#ffffff','#1d3f94','plain'],['#b3182b','#111111','#111111','#b3182b','plain']],
'Leeds':['LEE','Leeds United',['#fafaf7','#1d428a','#fafaf7','#fafaf7','plain'],['#1b2c5e','#f2cf3f','#1b2c5e','#1b2c5e','plain']],
'Liverpool':['LIV','Liverpool',['#b70d1e','#f4e9d4','#b70d1e','#b70d1e','plain'],['#efe9dc','#7d1020','#141414','#efe9dc','plain']],
'Man City':['MCI','Manchester City',['#79b4e0','#ffffff','#ffffff','#79b4e0','plain'],['#17191f','#cfe34a','#17191f','#17191f','plain']],
'Man Utd':['MUN','Manchester United',['#c8101e','#ffffff','#ffffff','#111111','plain'],['#ece9f2','#51418c','#51418c','#ece9f2','plain']],
'Newcastle':['NEW','Newcastle United',['#161616','#ffffff','#161616','#161616','stripes'],['#2d6b4a','#e8e2c8','#2d6b4a','#2d6b4a','plain']],
"Nott'm Forest":['NFO','Nottingham Forest',['#cf1020','#ffffff','#ffffff','#cf1020','plain'],['#1d2c56','#f1f1f1','#1d2c56','#1d2c56','plain']],
'Spurs':['TOT','Tottenham Hotspur',['#f8f8f8','#141f48','#141f48','#f8f8f8','plain'],['#26315f','#b7c4ee','#26315f','#26315f','plain']],
'Sunderland':['SUN','Sunderland',['#d9121f','#ffffff','#141414','#141414','stripes'],['#17396b','#dfe7ef','#17396b','#17396b','plain']]};
const curve={1:[[37,64],[45,74],[50,80],[55,85],[62,89]],2:[[37,64],[40,68],[45,74],[50,79],[55,83],[60,86],[68,89]],
3:[[42,64],[45,68],[50,73],[55,77],[60,79],[70,83],[80,86],[100,89],[145,92]],4:[[42,64],[45,67],[55,74],[65,79],[75,83],[90,87],[145,92]]};
const lerp=(c,x)=>{if(x<=c[0][0])return c[0][1];for(let i=1;i<c.length;i++)if(x<=c[i][0]){const[a,b]=c[i-1],[p,q]=c[i];return b+(q-b)*(x-a)/(p-a)}return c.at(-1)[1]};
const hash=n=>{let h=n^0x9e3779b9;h=Math.imul(h^h>>>16,0x45d9f3b);h=Math.imul(h^h>>>16,0x45d9f3b);return((h^h>>>16)>>>0)/2**32};
const cl=x=>Math.max(30,Math.min(96,Math.round(x)));
// The feed only has four positions; these are corrected by hand ("club:name").
const FIX={CB:'ARS:Saliba,ARS:Konsa,MUN:Maguire,MUN:Yoro,MUN:Martinez,MCI:Rúben,MCI:Guéhi,MCI:Khusanov,MCI:Gvardiol,BHA:Dunk,BHA:Boscagli,TOT:Van Hecke,TOT:Van de Ven,TOT:Senesi,CHE:Fofana,CHE:Colwill,CHE:Acheampong,FUL:Andersen',
FB:'FUL:Tete',DM:'ARS:Rice,CHE:Caicedo,LIV:Gravenberch',
CM:'ARS:Merino,ARS:Ødegaard,ARS:Eze,AVL:Barkley,AVL:Goretzka,LIV:Wirtz,LIV:Szoboszlai,LIV:Mac Allister,MUN:B.Fernandes,MUN:Mount,MCI:Cherki,MCI:Foden,MCI:Enzo,CHE:Palmer,EVE:Dewsbury-Hall,BHA:Groß,BHA:Hinshelwood,BHA:Ayari,NFO:Gibbs-White,NFO:McAtee,TOT:Maddison,CRY:Kamada,COV:Rudoni,BOU:Kluivert',
W:'AVL:Buendía,CHE:Estêvão,LIV:Barcola,BRE:Lewis-Potter,BRE:O.Dango,BRE:Anthony,BRE:Damsgaard,NFO:Hudson-Odoi,MUN:Dorgu,FUL:Kevin,FUL:Iwobi,CRY:McNeil,COV:Sakamoto,HUL:Belloumi,IPS:Philogene,EVE:Grealish,EVE:Johnson,NEW:J.Murphy,SUN:Talbi,SUN:N.Angulo,LEE:Wilson,LEE:Aaronson'};
const fix={};for(const k in FIX)FIX[k].split(',').forEach(n=>fix[n]=k);
const RATE={'CHE:Caicedo':88,'LIV:Mac Allister':85,'LIV:Gravenberch':86,'ARS:Bruno G.':87,'TOT:Tonali':84,'MCI:Haaland':93,'ARS:Raya':90,'ARS:Gabriel':90,'ARS:Saliba':89,'MCI:Donnarumma':90,'LIV:Virgil':89,'MUN:B.Fernandes':90,'CHE:Palmer':89,'NFO:Gibbs-White':86,'BOU:Hill':83,'BHA:De Cuyper':83,'BHA:Vuskovic':82};
const out=[];
for(const t of d.teams){
 const k=K[t.name];if(!k)throw Error('no kit for '+t.name);
 const games=Math.max(...d.elements.filter(e=>e.team==t.id).map(e=>e.minutes))||1;
 let ps=d.elements.filter(e=>e.team==t.id&&!e.removed&&e.status!='u').map(e=>{
  const r=(i)=>hash(e.code*7+i)*2-1, m=e.minutes, p90=x=>m>180?x/m*90:0, play=m/games;
  let o=lerp(curve[e.element_type],e.now_cost)+play*4+Math.min(3,p90(e.bps)/9)-1; o=cl(o);
  const cbi=p90(e.clearances_blocks_interceptions), cre=p90(+e.creativity), thr=p90(+e.threat), rec=p90(e.recoveries+e.tackles);
  let pos=['','GK','D','M','F'][e.element_type],s;
  if(pos=='D')pos=m>180?(cbi-cre*.35>4.2?'CB':'FB'):r(9)>0?'CB':'FB';
  if(pos=='M')pos=m>180?(p90(e.defensive_contribution)>8?'DM':thr>16?'W':'CM'):['CM','W','DM'][Math.floor(hash(e.code)*3)];
  if(pos=='F')pos='ST';const key=K[t.name][0]+':'+e.web_name;pos=fix[key]||pos;o=RATE[key]||Math.min(o,90);
  //            pac sho pas dri def phy
  const w={GK:[-22,-45,-14,-30,-40,-4],CB:[-9,-32,-9,-16,3,4],FB:[4,-22,-2,-2,-2,-5],DM:[-7,-12,2,-3,1,2],CM:[-4,-4,4,2,-12,-5],W:[7,0,0,4,-32,-12],ST:[2,4,-8,-1,-42,0]}[pos];
  s=w.map((q,i)=>cl(o+q+r(i)*5));
  return{id:e.id,n:e.web_name,f:(e.known_name||e.first_name+' '+e.second_name),p:pos,o,s,k:e.now_cost*2+play*60,num:e.squad_number||0,m:e.minutes}});
 ps.sort((a,b)=>b.k-a.k);
 const gk=ps.filter(p=>p.p=='GK').slice(0,3),rest=ps.filter(p=>p.p!='GK').slice(0,22);
 const used=new Set();let list=[...gk,...rest];
 // the feed carries no shirt numbers, so give the usual number for the position
 const NUM={GK:[1,13,31],CB:[4,5,15,24],FB:[2,3,12,22],DM:[6,16,20],CM:[8,10,14,18],W:[7,11,17,19,21],ST:[9,23,25,29]};
 list.forEach(p=>{if(!p.num)p.num=(NUM[p.p]||[]).find(n=>!list.some(q=>q.num==n))||0});
 list.forEach(p=>{if(p.num&&!used.has(p.num))used.add(p.num);else p.num=0});
 list.forEach(p=>{if(!p.num){let n=p.p=='GK'?1:2;while(used.has(n))n++;used.add(n);p.num=n}});
 out.push({id:t.id,code:k[0],name:k[1],home:k[2],away:k[3],players:list.map(p=>[p.id,p.n,p.f,p.p,p.o,p.num,...p.s])});
}
fs.writeFileSync('data.js',`// Generated by tools/build-data.mjs. Squads looked up ${process.argv[3]}. Ratings are this game's own estimates.\n// player: [id, short name, full name, position, overall, shirt number, pace, shooting, passing, dribbling, defending, physical]\nexport const SQUAD_DATE='${process.argv[3]}';\nexport const CLUBS=[\n${out.map(c=>JSON.stringify(c)).join(',\n')}\n];\n`);
for(const c of out)console.log(c.code,c.players.length,c.players.slice(0,18).map(p=>p[1]+' '+p[3]+p[4]).join(', '));
