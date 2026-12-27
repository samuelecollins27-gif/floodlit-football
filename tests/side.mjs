import {autoPick} from '../sim.js';
export const P=a=>({id:a[0],n:a[1],f:a[2],p:a[3],o:a[4],num:a[5],s:a.slice(6)});
export const side=(c,f='4-3-3')=>{const pl=c.players.map(P),xi=autoPick(pl,f);return{name:c.name,code:c.code,formation:f,xi,bench:pl.filter(p=>!xi.includes(p)).slice(0,9)}};
