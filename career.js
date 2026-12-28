// Carriera: club personale, 8 divisioni, coppe, draft, mercato, allenatori, strutture, obiettivi. Nessun DOM.
import { CLUBS } from './data.js';
import { autoPick, FORMATIONS, fit } from './sim.js';
export const KEY = 'floodlight-save-v2', OLD = 'floodlight-save-v1';
const toP = (a, c) => ({ id: a[0], n: a[1], f: a[2], p: a[3], o: a[4], num: a[5], s: a.slice(6), c });
export const ALL = new Map(); CLUBS.forEach((c, i) => c.players.forEach(a => ALL.set(a[0], toP(a, i)))); const LIST = [...ALL.values()];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export function rng(seed) { return () => { let t = seed += 0x6D2B79F5; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const roll = s => rng(s.seed + (s.n = (s.n || 0) + 1) * 7919);
const shuffle = (a, r) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

export const DIVS = [['Accademia', 65], ['Giovani', 68], ['Terza Divisione', 71], ['Seconda Divisione', 74], ['Prima Divisione', 77], ['Divisione Élite', 80], ['Divisione Campioni', 83.5], ['Divisione Leggenda', 87]].map(([n, r]) => ({ n, r }));
export const CUPS = [...['Coppa Accademia', 'Coppa Primavera', 'Coppa di Bronzo', "Coppa d'Argento", "Coppa d'Oro", 'Coppa Élite', 'Coppa dei Campioni', 'Coppa delle Leggende'].map((n, i) => ({ id: 'd' + i, n, div: i, r: DIVS[i].r + 1, coins: 500 + i * 350, gems: 5 + i * 2 })),
  { id: 'inv', n: "Coppa d'Inverno", div: 1, r: 72, coins: 1200, gems: 10 }, { id: 'isl', n: 'Coppa delle Città', div: 3, r: 78, coins: 2200, gems: 15 }, { id: 'sup', n: 'Supercoppa', div: 5, r: 85, coins: 4000, gems: 25 }];
export const TIER = ['Comune', 'Raro', 'Leggendario'], tier = p => p.o >= 83 ? 2 : p.o >= 75 ? 1 : 0;
export const FAC = { comm: { n: 'Centro commerciale', d: '+8% di monete a livello dopo ogni partita', cost: [1200, 3000, 6500, 13000] }, medico: { n: 'Centro medico', d: 'I giocatori recuperano energia più in fretta', cost: [1000, 2500, 5500, 11000] }, allen: { n: 'Centro sportivo', d: 'Gli allenatori migliorano di più i giocatori', cost: [1200, 3000, 6500, 13000] } };
export const SEATS = [5000, 12000, 25000, 45000, 70000];
// Stadio a settori: ognuno vale un quarto dei posti e del costo dello stadio intero
export const STANDS = [['nord', 'Curva Nord'], ['sud', 'Curva Sud'], ['est', 'Tribuna Est'], ['ovest', 'Tribuna Ovest']].map(([k, n]) => ({ k, n })), STAND_COST = [500, 1250, 2750, 5500];
export const standSeats = l => SEATS[l - 1] / 4, seats = s => STANDS.reduce((a, q) => a + standSeats(s.stands[q.k]), 0);
export const standCost = (s, k) => STAND_COST[s.stands[k] - 1] ?? null;
const avgStand = s => { s.fac.stadio = Math.floor(STANDS.reduce((a, q) => a + s.stands[q.k], 0) / 4); };
export function expandStand(s, k) { if (!STANDS.some(q => q.k === k)) return 'Settore sconosciuto'; const c = standCost(s, k); if (c == null) return 'Settore già al massimo'; if (s.coins < c) return 'Monete insufficienti'; s.coins -= c; s.stands[k]++; avgStand(s); return ''; }
export const COACH = { tec: { n: 'Tecnico', d: 'tiro, passaggio, dribbling', a: [1, 2, 3] }, fis: { n: 'Atletico', d: 'velocità e forza', a: [0, 5] }, dif: { n: 'Difensivo', d: 'difesa e forza', a: [4, 5] }, por: { n: 'Portieri', d: 'parate', a: [] } }, COACH_COST = [150, 420, 900], COACH_PTS = [2, 4, 8], CAP = 26;
export const AGENT = [{ cost: 450, cur: 'coins', lo: 67, hi: 74 }, { cost: 1700, cur: 'coins', lo: 75, hi: 82 }, { cost: 45, cur: 'gems', lo: 83, hi: 99 }], SCOUT = [120, 350, 800];
export const price = p => Math.round(Math.pow(Math.max(1, p.o - 58), 1.95) * 6.2 / 10) * 10 + 100, sellPrice = p => Math.round(price(p) * .55 / 10) * 10;
export const KITS = [['#d8101f', '#ffffff', '#ffffff', '#d8101f', 'plain'], ['#1257b8', '#ffffff', '#1257b8', '#ffffff', 'stripes'], ['#0f7a43', '#ffffff', '#ffffff', '#0f7a43', 'sash'], ['#161616', '#e9c14b', '#161616', '#161616', 'plain'], ['#f26a1b', '#17202e', '#17202e', '#f26a1b', 'sleeves'], ['#6a2fa0', '#ffffff', '#ffffff', '#6a2fa0', 'plain'], ['#f7f7f5', '#c8101e', '#111111', '#f7f7f5', 'sash'], ['#74bde6', '#ffffff', '#ffffff', '#74bde6', 'plain']];
export const captains = () => ['MUN:Rashford', 'EVE:Grealish', 'TOT:Van de Ven', 'LIV:Ekitiké'].map(k => { const [c, n] = k.split(':'), i = CLUBS.findIndex(q => q.code === c), a = CLUBS[i].players.find(q => q[1] === n); return a && ALL.get(a[0]); }).filter(Boolean);

// Un giocatore con i miglioramenti ottenuti dagli allenatori
export function pl(s, id) { const y = s && s.youth && s.youth[id]; if (y) return grown(s, y); const p = ALL.get(id), u = s && s.up[id]; if (!u) return p; const k = u.slice(0, 6).reduce((a, b) => a + b, 0); return { ...p, s: p.s.map((v, i) => Math.min(99, Math.round(v + u[i]))), o: Math.min(99, Math.round(p.o + (p.p === 'GK' ? u[6] : k * .24))), up: k + u[6] }; }
// Un giovane: base, più la crescita, più gli allenamenti, mai oltre il suo potenziale
function grown(s, y) { const g = Math.floor(y.g), u = s.up[y.id] || [0, 0, 0, 0, 0, 0, 0], k = u.slice(0, 6).reduce((a, b) => a + b, 0); return { ...y, age: age(s, y.id), s: y.s.map((v, i) => Math.min(99, Math.round(v + g + u[i]))), o: Math.min(y.pot, Math.round(y.o + g + (y.p === 'GK' ? u[6] : k * .24))), ...(k + u[6] ? { up: k + u[6] } : {}) }; }
export const squad = s => s.owned.map(id => pl(s, id));
export const fitness = (s, id) => s.fit[id] ?? 1;

export function newClub({ name, code, kit, away, crest, captain, mgr }, seed = Date.now() % 1e9) {
  const s = { v: 2, seed, n: 0, name, code, kit, away, crest, mgr, captain, coins: 1500, gems: 25, owned: [], xi: [], formation: '4-3-3', mentality: 0, up: {}, fit: {}, bans: {}, looks: {}, div: 0, season: 1, cups: {}, fac: { stadio: 1, comm: 1, medico: 1, allen: 1 }, stands: { nord: 1, sud: 1, est: 1, ovest: 1 }, youth: {}, yid: YOUTH, finds: [], trip: null, coach: { tec: [2, 0, 0], fis: [2, 0, 0], dif: [1, 0, 0], por: [1, 0, 0] }, st: { p: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0, cs: 0, cup: 0, promo: 0, sign: 0, train: 0, draft: 0, pass: 0 }, ach: {}, xp: 0, path: 0, daily: null, login: { d: '', n: 0 }, trophies: [] };
  const r = roll(s), pool = shuffle(LIST.filter(p => p.o <= 71 && p.id !== captain), r), take = (pos, n) => { for (const p of pool) if (n && pos.includes(p.p) && !s.owned.includes(p.id)) { s.owned.push(p.id); n--; } };
  s.owned.push(captain); take(['GK'], 2); take(['CB'], 3); take(['FB'], 3); take(['DM'], 2); take(['CM'], 3); take(['W'], 2); take(['ST'], 2); const more = shuffle(LIST.filter(p => p.o <= 74 && p.p !== 'GK'), r); for (const p of more) if (s.owned.length < 18 && !s.owned.includes(p.id)) s.owned.push(p.id);
  best(s); startSeason(s); refreshMarket(s); return s;
}
export function best(s) { s.xi = autoPick(squad(s).filter(p => !(s.bans[p.id] > 0)).map(p => ({ ...p, o: p.o * (.75 + .25 * fitness(s, p.id)) })), s.formation).map(p => p.id); }
export function repair(s) { const own = new Set(s.owned), ok = id => own.has(id) && !(s.bans[id] > 0), sl = FORMATIONS[s.formation], used = new Set(); s.xi = Array.from({ length: 11 }, (_, i) => { const id = s.xi[i]; return id != null && ok(id) && !used.has(id) ? (used.add(id), id) : null; }); s.xi = s.xi.map((id, i) => { if (id != null) return id; const c = squad(s).filter(p => ok(p.id) && !used.has(p.id)).sort((a, b) => b.o * fit(b.p, sl[i][0]) - a.o * fit(a.p, sl[i][0]))[0]; used.add(c.id); return c.id; }); return s; }
export function setFormation(s, f) { s.formation = f; s.xi = autoPick(repair(s).xi.map(i => pl(s, i)), f).map(p => p.id); }
export function swap(s, a, b) { const i = s.xi.indexOf(a), j = s.xi.indexOf(b); if (i >= 0) s.xi[i] = b; if (j >= 0) s.xi[j] = a; }
export const rating = s => { const sl = FORMATIONS[s.formation]; return Math.round(repair(s).xi.reduce((a, id, i) => { const p = pl(s, id); return a + p.o * fit(p.p, sl[i][0]); }, 0) / 11); };
export function mySide(s) { repair(s); const o = p => ({ ...p, fit: fitness(s, p.id) }), xi = s.xi.map(i => o(pl(s, i))), rest = squad(s).filter(p => !s.xi.includes(p.id) && !(s.bans[p.id] > 0)).sort((a, b) => b.o - a.o).map(o), g = rest.find(p => p.p === 'GK'); return { name: s.name, code: s.code, formation: s.formation, mentality: s.mentality, xi, bench: [g, ...rest.filter(p => p !== g)].filter(Boolean).slice(0, 9) }; }
// Avversari: club veri. Nelle prime tre divisioni schierano le riserve; la forza segue la divisione.
export function rival(c, target, reserve) {
  const C = CLUBS[c]; let ps = LIST.filter(p => p.c === c); if (reserve) { const g = ps.filter(p => p.p === 'GK').sort((a, b) => a.o - b.o).slice(0, 2); ps = [...g, ...ps.filter(p => p.p !== 'GK').sort((a, b) => a.o - b.o).slice(0, 16)]; }
  const f = ['4-3-3', '4-2-3-1', '4-4-2', '4-2-3-1', '3-5-2'][c % 5], xi = autoPick(ps, f), avg = xi.reduce((a, p) => a + p.o, 0) / 11, d = target + ((c * 7) % 5 - 2) * .6 - avg, ad = p => ({ ...p, o: Math.round(clamp(p.o + d, 40, 99)), s: p.s.map(v => clamp(v + d, 20, 99)) });
  return { name: C.name + (reserve ? ' Riserve' : ''), code: C.code, formation: f, xi: xi.map(ad), bench: ps.filter(p => !xi.includes(p)).sort((a, b) => b.o - a.o).slice(0, 7).map(ad), c, r: Math.round(target) };
}

/* ---------- campionato ---------- */
// Restituisce i premi accreditati per gli obiettivi pronti e non riscossi
export function startSeason(s) { const back = settle(s), r = roll(s), by = CLUBS.map((c, i) => [autoPick(LIST.filter(p => p.c === i), '4-3-3').reduce((a, p) => a + p.o, 0), i]).sort((a, b) => a[0] - b[0]).map(x => x[1]), pool = s.div > 5 ? by.slice(8) : s.div < 3 ? by : by.slice(0, 14); s.opps = shuffle(pool, r).slice(0, 7); s.round = 0; s.table = Array.from({ length: 8 }, () => [0, 0, 0, 0, 0, 0]); s.results = []; s.scorers = {}; s.fix = fixtures8(); s.done = false; s.cups = Object.fromEntries(Object.entries(s.cups).filter(([, c]) => c.alive && c.stage)); s.obj = makeObjectives(s); return back; }
export function fixtures8() { let a = [0, 1, 2, 3, 4, 5, 6, 7]; const h = []; for (let k = 0; k < 7; k++) { const m = []; for (let i = 0; i < 4; i++) { const x = a[i], y = a[7 - i]; m.push((i ? i : k) % 2 ? [x, y] : [y, x]); } h.push(m); a = [a[0], a[7], ...a.slice(1, 7)]; } return [...h, ...h.map(m => m.map(([x, y]) => [y, x]))]; } // 0 sono io
export const strengthOf = (s, i) => i ? DIVS[s.div].r + ((s.opps[i - 1] * 7) % 5 - 2) * .6 : rating(s);
export const nextLeague = s => s.done ? null : s.fix[s.round].find(m => m.includes(0));
export const pts = r => r[1] * 3 + r[2], standings = s => s.table.map((r, i) => ({ i, r })).sort((a, b) => pts(b.r) - pts(a.r) || (b.r[4] - b.r[5]) - (a.r[4] - a.r[5]) || b.r[4] - a.r[4] || a.i - b.i);
const pois = (l, r) => { let k = 0, p = Math.exp(-l), t = p; const u = r(); while (u > t && k < 8) { k++; p *= l / k; t += p; } return k; };
const quick = (a, b, r) => [pois(clamp(1.35 * Math.exp((a - b + 1) * .08), .25, 4), r), pois(clamp(1.35 * Math.exp((b - a - 1) * .08), .25, 4), r)];
const book = (t, h, a, x, y) => { for (const [c, f, g] of [[h, x, y], [a, y, x]]) { const q = t[c]; q[0]++; q[f > g ? 1 : f === g ? 2 : 3]++; q[4] += f; q[5] += g; } };
// info: {f,g,home,fit,reds,scorers,done,target}
function after(s, i, base, mine = true) {
  const w = i.f > i.g || i.pens === true, d = i.f === i.g && i.pens == null, st = s.st; st.p++; st[w ? 'w' : d ? 'd' : 'l']++; st.gf += i.f; st.ga += i.g; st.cs += i.g === 0 ? 1 : 0; st.pass += i.done || 0;
  for (const id in s.bans) if (--s.bans[id] <= 0) delete s.bans[id]; (i.reds || []).forEach(id => { s.bans[id] = 1; });
  for (const id of s.owned) { const u = i.fit && i.fit[id]; s.fit[id] = Math.min(1, (u ?? fitness(s, id)) + (u != null ? .2 + s.fac.medico * .035 : .35)); }
  const win = Math.round((base * (w ? 1 : d ? .5 : .3) + i.f * 25 + (i.g === 0 ? 50 : 0)) / 10) * 10, gate = i.home ? Math.round(seats(s) * (.55 + .4 * (w ? 1 : .6)) / 250 / 5) * 5 : 0, shop = Math.round((win + gate) * (s.fac.comm - 1) * .08 / 5) * 5; s.coins += win + gate + shop; const xp = w ? 100 : d ? 60 : 40; s.xp += xp;
  daily(s); for (const q of s.daily.list) { const v = { play: 1, win: w ? 1 : 0, gol: i.f, clean: i.g === 0 ? 1 : 0, pass: i.done || 0, shots: i.target || 0 }[q.k]; q.v = Math.min(q.t, q.v + v); } const found = mine ? youthMatch(s, i) : 0; refreshMarket(s); return { win, gate, shop, xp, total: win + gate + shop, found };
}
export function leagueResult(s, i) {
  const r = roll(s), out = s.fix[s.round].map(([h, a]) => { const res = h === 0 ? [i.f, i.g] : a === 0 ? [i.g, i.f] : quick(strengthOf(s, h), strengthOf(s, a), r); book(s.table, h, a, ...res); return [h, a, ...res]; }); s.results.push(out); (i.scorers || []).forEach(id => { s.scorers[id] = (s.scorers[id] || 0) + 1; }); s.round++;
  const pay = after(s, i, 260 + s.div * 85); let end = null; if (s.round >= 14) { s.done = true; const pos = standings(s).findIndex(x => x.i === 0) + 1, up = pos <= 2 && s.div < 7, down = pos === 8 && s.div > 0, coins = Math.round((9 - pos) * 180 * (1 + s.div * .4) / 10) * 10, gems = pos === 1 ? 20 : up ? 12 : 0; s.coins += coins; s.gems += gems; if (pos === 1) s.trophies.push(DIVS[s.div].n); end = { pos, up, down, coins, gems, div: s.div }; s.end = end; } return { pay, end };
}
export function nextSeason(s) { if (s.end.up) { s.div++; s.st.promo++; } else if (s.end.down) s.div--; s.season++; s.end = null; s.fit = {}; return startSeason(s); }

/* ---------- coppe e draft ---------- */
export const STAGES = ['Quarti di finale', 'Semifinale', 'Finale'];
export const cupState = (s, id) => s.cups[id]; export const cupOpen = (s, c) => s.div >= c.div;
export function cupStart(s, id) { const r = roll(s); return s.cups[id] = { stage: 0, alive: true, opp: shuffle(CLUBS.map((_, i) => i), r).slice(0, 3), won: false }; }
export function cupResult(s, id, i) { const C = CUPS.find(c => c.id === id), c = s.cups[id], pay = after(s, { ...i, home: false }, 240 + C.div * 80 + c.stage * 90), w = i.f > i.g || i.pens === true; if (!w) { c.alive = false; return { pay, out: true }; } bump(s, 'cup'); c.stage++; if (c.stage < 3) return { pay, stage: c.stage }; c.alive = false; c.won = true; bump(s, 'trophy'); s.st.cup++; s.coins += C.coins; s.gems += C.gems; s.trophies.push(C.n); return { pay, won: C }; }
export const DRAFT_COST = 300, DRAFT_PRIZE = [[150, 0], [500, 3], [1000, 8], [2000, 20], [3500, 40]];
export function draftStart(s) { if (s.coins < DRAFT_COST) return 'Monete insufficienti'; s.coins -= DRAFT_COST; s.draft = { f: '4-3-3', pick: [], round: 0, opp: shuffle(CLUBS.map((_, i) => i), roll(s)).slice(0, 4) }; draftOffer(s); return ''; }
export function draftOffer(s) { const D = s.draft, r = roll(s), pos = FORMATIONS[D.f][D.pick.length][0], c = shuffle(LIST.filter(p => p.p === pos && !D.pick.includes(p.id) && p.o >= 72), r); const hi = c.find(p => p.o >= 84), mid = c.filter(p => p !== hi).slice(0, hi && r() < .7 ? 2 : 3); D.offer = shuffle([...(mid.length < 3 && hi ? [hi] : []), ...mid], r).map(p => p.id); }
export function draftPick(s, id) { const D = s.draft; if (!D.offer.includes(id)) return; D.pick.push(id); if (D.pick.length < 11) draftOffer(s); else D.offer = null; }
export function draftSide(s) { const D = s.draft, r = LIST.filter(p => !D.pick.includes(p.id) && p.o >= 74 && p.o < 82), g = r.find(p => p.p === 'GK'); return { name: 'Squadra Draft', code: 'DRF', formation: D.f, mentality: 0, xi: D.pick.map(i => ALL.get(i)), bench: [g, ...r.filter(p => p !== g && p.id % 5 === D.opp[0] % 5).slice(0, 7)] }; }
export function draftResult(s, i) { const D = s.draft, pay = after(s, { ...i, home: false, fit: null, reds: [] }, 200, false), w = i.f > i.g || i.pens === true; if (w) D.round++; const end = !w || D.round === 4; if (end) { const [c, g] = DRAFT_PRIZE[D.round]; s.coins += c; s.gems += g; if (D.round === 4) { s.st.draft++; s.trophies.push('Draft'); } s.draft = null; return { pay, end: true, wins: D.round, coins: c, gems: g }; } return { pay, end: false, wins: D.round }; }

/* ---------- mercato ---------- */
export function refreshMarket(s) { const r = roll(s), av = squad(s).reduce((a, p) => a + p.o, 0) / s.owned.length, w = shuffle(LIST.filter(p => !s.owned.includes(p.id)), r), near = w.filter(p => Math.abs(p.o - av - 3) < 5).slice(0, 7), hi = w.filter(p => p.o >= av + 6 && !near.includes(p)).slice(0, 5); s.market = [...near, ...hi].map(p => p.id); }
const add = (s, id) => { s.owned.push(id); s.market = s.market.filter(x => x !== id); s.st.sign++; };
export function buy(s, id) { const p = ALL.get(id); if (!p || p.c < 0) return 'Giocatore non disponibile'; const c = price(p); if (s.owned.includes(id)) return 'È già nella tua rosa'; if (s.owned.length >= 32) return 'Rosa al completo: massimo 32 giocatori'; if (s.coins < c) return 'Monete insufficienti'; s.coins -= c; add(s, id); return ''; }
export function sell(s, id) { if (id === s.captain) return 'Il capitano non si vende'; if (s.owned.length <= 16) return 'Servono almeno 16 giocatori'; const p = pl(s, id); if (p.p === 'GK' && squad(s).filter(x => x.p === 'GK').length <= 2) return 'Tieni almeno due portieri'; s.owned = s.owned.filter(x => x !== id); s.coins += sellPrice(p); delete s.up[id]; if (isYoung(s, id)) forget(s, id); repair(s); return ''; }
export function agent(s, t) { const A = AGENT[t]; if (s.offer) return ''; if (s.owned.length >= 32) return 'Rosa al completo: massimo 32 giocatori'; if (s[A.cur] < A.cost) return A.cur === 'gems' ? 'Gemme insufficienti' : 'Monete insufficienti'; const c = shuffle(LIST.filter(p => p.o >= A.lo && p.o <= A.hi && !s.owned.includes(p.id)), roll(s)).slice(0, 3); if (!c.length) return 'Hai già tutti questi giocatori'; s[A.cur] -= A.cost; s.offer = c.map(p => p.id); return ''; }
export function takeOffer(s, id) { if (s.offer && s.offer.includes(id)) { add(s, id); s.offer = null; } }
export function scout(s, pos, t) { if (s.coins < SCOUT[t]) return 'Monete insufficienti'; const c = shuffle(LIST.filter(p => p.p === pos && tier(p) === t && !s.owned.includes(p.id)), roll(s)).slice(0, 5); if (!c.length) return 'Nessun giocatore trovato'; s.coins -= SCOUT[t]; s.market = [...new Set([...c.map(p => p.id), ...s.market])].slice(0, 16); return ''; }

/* ---------- allenatori e strutture ---------- */
export function buyCoach(s, k, t) { if (s.coins < COACH_COST[t]) return 'Monete insufficienti'; s.coins -= COACH_COST[t]; s.coach[k][t]++; return ''; }
export function train(s, id, k, t) {
  const p = pl(s, id), gk = p.p === 'GK'; if (!s.coach[k][t]) return 'Non hai questo allenatore'; if (gk !== (k === 'por')) return gk ? 'Per i portieri serve un allenatore dei portieri' : 'Questo allenatore segue solo i portieri';
  const u = s.up[id] ||= [0, 0, 0, 0, 0, 0, 0], tot = u.reduce((a, b) => a + b, 0), cap = gk ? 8 : CAP; if (tot >= cap || (isYoung(s, id) && pl(s, id).o >= potential(s, id))) return 'Ha già raggiunto il suo massimo'; let n = Math.min(cap - tot, Math.round(COACH_PTS[t] * (gk ? .35 : 1) * (1 + (s.fac.allen - 1) * .12)) || 1); s.coach[k][t]--; s.st.train++; if (gk) { u[6] += n; return ''; } const a = COACH[k].a; for (let i = 0; n > 0; i++, n--) u[a[i % a.length]]++; return '';
}
export function upgrade(s, k) { if (!FAC[k]) return 'Struttura sconosciuta'; const l = s.fac[k]; if (l >= 5) return 'Livello massimo raggiunto'; const c = FAC[k].cost[l - 1]; if (s.coins < c) return 'Monete insufficienti'; s.coins -= c; s.fac[k]++; return ''; }

/* ---------- osservatori in viaggio e giovani ---------- */
// I giovani sono inventati: id da 900000, dati in s.youth, crescita in g, valutazione massima in pot. Non entrano mai nel mercato.
export const YOUTH = 900000, FINDS_MAX = 6;
// o, pot: minimo e massimo; pos: ruoli (ripetuti = più probabili); up: doti in più (velocità, tiro, passaggio, dribbling, difesa, forza)
export const AREAS = [
  { k: 'cortili', n: 'Campetti di quartiere', d: 'Vicino e a buon mercato: ali e attaccanti svelti, bravi nel dribbling', cost: 350, games: 2, o: [55, 62], pot: [70, 83], pos: ['W', 'W', 'W', 'ST', 'CM', 'FB'], up: [3, 0, 0, 6, -3, -4] },
  { k: 'provincia', n: 'Campi di provincia', d: 'Difensori e mediani robusti, abituati al fango', cost: 500, games: 3, o: [57, 64], pot: [71, 84], pos: ['CB', 'CB', 'CB', 'DM', 'DM', 'FB'], up: [-2, 0, 0, -3, 4, 6] },
  { k: 'portieri', n: 'Scuole per portieri', d: 'Quasi solo portieri, e qualche centrale difensivo', cost: 650, games: 3, o: [57, 65], pot: [73, 87], pos: ['GK', 'GK', 'GK', 'CB'], up: [0, 0, 5, 0, 2, 3] },
  { k: 'costa', n: 'Tornei della costa', d: 'Punte e trequartisti che calciano forte', cost: 800, games: 4, o: [58, 65], pot: [73, 87], pos: ['ST', 'ST', 'ST', 'W', 'CM'], up: [0, 7, 0, 2, -4, 0] },
  { k: 'altopiano', n: 'Altopiani', d: 'Viaggio lungo: terzini, ali e centrocampisti dalla gran corsa', cost: 1000, games: 5, o: [59, 66], pot: [74, 89], pos: ['FB', 'FB', 'W', 'CM', 'DM'], up: [6, -2, 1, 0, 1, 4] },
  { k: 'accademie', n: 'Accademie delle capitali', d: 'Costose e lontane: ogni ruolo, piedi educati, i talenti migliori', cost: 2200, games: 6, o: [62, 69], pot: [78, 92], pos: ['CM', 'CM', 'DM', 'W', 'ST', 'CB', 'FB', 'GK'], up: [0, 1, 5, 3, 0, -2] }];
const SHAPE = { GK: [-22, -42, -14, -30, -39, -4], CB: [-9, -32, -9, -16, 3, 4], FB: [4, -22, -2, -2, -2, -5], DM: [-7, -12, 2, -3, 1, 2], CM: [-4, -4, 4, 2, -11, -5], W: [7, 0, 0, 4, -32, -12], ST: [3, 4, -8, -1, -42, 0] };
// Nomi comuni e cognomi di fantasia; quelli che compaiono in data.js vengono esclusi
const FIRST = 'Aldo Amadi Anselm Arvid Bastian Benat Bruno Cosmin Dario Davor Edvin Elio Emeka Enea Eskil Fabrice Falk Felix Gaspar Goran Hamza Idris Ilyas Iker Ivo Jarno Joaquim Jonas Kaito Karim Kasper Kofi Lars Leandro Lior Lorenzo Luan Malik Marek Matteo Milos Moussa Nadir Nico Nils Oleg Omar Osvaldo Pablo Pietro Rafael Rayan Renzo Ruben Samir Sandro Seydou Stefan Tariq Teo Tiago Tomas Vasil Viktor Yannis Youri Zeno'.split(' ');
const LAST = 'Abarrin Adunle Albestri Almoreda Arkvist Azzurlani Balmoric Bardosse Belkhari Bellorto Bremmar Brisante Calvendri Campoforte Castelvero Cordavel Dalmorin Dembrou Derlanti Dorvak Drovic Elmstrand Eskelvik Fagundor Falkenby Feltrani Fornasel Gavrenko Ghiraldo Gorvath Grimalteo Hallvarsen Hazmoud Hollmark Ibarrueta Ilvesko Jarvenko Kamberlu Kanoutel Kassoulé Kervandel Kolvari Kostrani Lagerby Lambrerti Lindqvar Lorvane Maldorè Marchetel Mbakole Medrazo Montalesi Morvidan Nakoura Navarrol Nordvik Obafeni Okandu Olvarez Orsevane Ostrander Pavlenic Pellavigna Pontevar Quirossa Radomek Ravessi Rostavigna Sabournel Salvaterri Serradoni Sidorvak Solberin Tamasek Tavolari Tessaroli Torvald Traorin Ubaldesi Uzelmar Valdarni Vasquelo Verhoven Vesterlind Wendaro Yalmani Yverdal Zampirolo Zarkunic Zubiarra'.split(' ');
export const plain = t => t.normalize('NFD').replace(/[^A-Za-z]+/g, ' ').trim().toLowerCase();
const REAL = new Set(LIST.flatMap(p => plain(p.f + ' ' + p.n).split(' '))), SUR = LAST.filter(n => !REAL.has(plain(n)));
const isYoung = (s, id) => !!(s.youth && s.youth[id]);
// La scheda resta in ALL fino al prossimo caricamento: le schermate possono ancora leggerne il nome
function forget(s, id) { delete s.youth[id]; for (const k of ['up', 'fit', 'bans', 'looks', 'scorers']) if (s[k]) delete s[k][id]; }
function makeYoung(s, A, r) {
  const rnd = (a, b, e = 1) => Math.round(a + (b - a) * Math.pow(r(), e)), pick = a => a[Math.floor(r() * a.length)], ys = Object.values(s.youth), id = s.yid++, p = pick(A.pos), a = rnd(16, 19), o = rnd(...A.o) + (a - 17) + (s.div >> 1), pot = Math.max(o + 5, rnd(A.pot[0], A.pot[1], 1.7)); let n, f, t = 0;
  do { n = pick(SUR); f = pick(FIRST) + ' ' + n; } while (t++ < 40 && ys.some(y => y.n === n)); const nums = new Set([...s.owned.map(i => pl(s, i).num), ...ys.map(y => y.num)]); let num = rnd(30, 79); while (nums.has(num)) num = num % 99 + 1;
  const y = { id, n, f, p, o, num, s: SHAPE[p].map((q, i) => clamp(Math.round(o + q + A.up[i] + r() * 6 - 3), 20, 94)), c: -1, pot, g: 0, age: a, since: s.season }; s.youth[id] = y; ALL.set(id, y); return id;
}
export function sendScout(s, k) { const A = AREAS.find(a => a.k === k); if (!A) return 'Zona sconosciuta'; if (s.trip) return 'Un osservatore è già in viaggio'; if (s.finds.length >= FINDS_MAX) return 'Prima decidi sui giovani già trovati'; if (s.coins < A.cost) return 'Monete insufficienti'; s.coins -= A.cost; s.trip = { k, left: A.games, of: A.games }; return ''; }
export function signYoung(s, id) { if (!s.finds.includes(id) || !isYoung(s, id)) return 'Giocatore non disponibile'; if (s.owned.length >= 32) return 'Rosa al completo: massimo 32 giocatori'; s.finds = s.finds.filter(x => x !== id); add(s, id); bump(s, 'sign'); return ''; }
export function dropYoung(s, id) { if (!s.finds.includes(id)) return 'Giocatore non disponibile'; s.finds = s.finds.filter(x => x !== id); forget(s, id); return ''; }
export const potential = (s, id) => isYoung(s, id) ? s.youth[id].pot : null, growth = (s, id) => isYoung(s, id) ? Math.floor(s.youth[id].g) : 0, age = (s, id) => isYoung(s, id) ? s.youth[id].age + Math.max(0, s.season - s.youth[id].since) : null;
// Dopo ogni partita del club (non nel Draft): crescita, viaggio, ritorno con i giovani. Restituisce quanti ne ha trovati
function youthMatch(s, i) {
  const on = new Set(i.fit ? [...Object.keys(i.fit).map(Number), ...(i.scorers || [])] : s.xi); let used = false;
  if (!i.forfeit) for (const id of s.owned) { const y = s.youth[id]; if (!y) continue; if (on.has(id)) used = true; const left = y.pot - pl(s, id).o; if (left > 0) y.g = Math.min(y.pot - y.o, y.g + (on.has(id) ? 1 : .3) * clamp(left * .03, .15, .55) * (1 + (s.fac.allen - 1) * .15)); }
  if (used) bump(s, 'young'); if (!s.trip || --s.trip.left > 0) return 0;
  const A = AREAS.find(a => a.k === s.trip.k), r = roll(s), n = 2 + Math.floor(r() * 3); s.trip = null; for (let j = 0; j < n; j++) s.finds.push(makeYoung(s, A, r)); return n;
}

/* ---------- obiettivi di stagione ---------- */
// t(goal): testo; v(s, q): avanzamento. Quelli di campionato si leggono dai risultati, gli altri si contano in q.v
const mineOf = s => s.results.flatMap(d => d.filter(m => m[0] === 0 || m[1] === 0).map(m => m[0] === 0 ? { h: true, f: m[2], g: m[3] } : { h: false, f: m[3], g: m[2] }));
const OBJ = {
  pos: { t: g => g === 1 ? 'Vinci il campionato' : g === 7 ? "Evita l'ultimo posto in campionato" : `Chiudi il campionato tra i primi ${g}`, v: (s, q) => s.done && standings(s).findIndex(x => x.i === 0) < q.n ? 1 : 0 },
  win: { t: g => `Vinci ${g} partite di campionato`, v: s => mineOf(s).filter(m => m.f > m.g).length },
  gf: { t: g => `Segna ${g} gol in campionato`, v: s => mineOf(s).reduce((a, m) => a + m.f, 0) },
  cs: { t: g => `Chiudi ${g} partite di campionato senza subire gol`, v: s => mineOf(s).filter(m => !m.g).length },
  home: { t: g => `Vinci ${g} partite di campionato in casa`, v: s => mineOf(s).filter(m => m.h && m.f > m.g).length },
  cup: { t: g => `Vinci ${g} partite di coppa` }, trophy: { t: () => 'Vinci una coppa' }, young: { t: g => `Fai giocare un giovane in ${g} partite` }, sign: { t: () => 'Firma un giovane trovato dagli osservatori' } };
const bump = (s, k) => { const q = s.obj && s.obj.list.find(x => x.k === k); if (q) q.v = Math.min(q.n, q.v + 1); };
// Traguardi secondo la differenza fra la squadra e la divisione; n è il traguardo, w il peso del premio
function makeObjectives(s) {
  const r = roll(s), d = clamp(rating(s) - DIVS[s.div].r, -8, 10), n = (a, k, lo, hi) => clamp(Math.round(a + d * k + r() - .5), lo, hi), young = s.owned.some(id => isYoung(s, id));
  const pos = d >= 5 ? 1 : d >= 1 ? 2 : d >= -2 ? 4 : d >= -5 ? 6 : 7, field = shuffle([['win', n(7, .4, 4, 11), 1], ['gf', n(20, .9, 13, 30), 1], ['cs', n(4, .25, 2, 7), 1], ['home', n(4, .25, 2, 6), .8]], r), side = shuffle([d >= 2 ? ['trophy', 1, 1.2] : ['cup', 2, .7], young ? ['young', 8, .8] : ['sign', 1, .6], field[1]], r);
  const m = 1 + s.div * .4; return { season: s.season, list: [['pos', pos, 1.3], field[0], side[0]].map(([k, n, w]) => ({ k, n, v: 0, got: false, coins: Math.round(400 * w * m / 50) * 50, gems: Math.round(4 * w) })) };
}
const okObj = s => s.obj && s.obj.season === s.season && Array.isArray(s.obj.list) && s.obj.list.length === 3 && new Set(s.obj.list.map(q => q && q.k)).size === 3 && s.obj.list.every(q => OBJ[q.k] && q.n > 0 && Number.isFinite(q.v) && Number.isFinite(q.coins) && Number.isFinite(q.gems));
const view = s => s.obj.list.map(q => { const O = OBJ[q.k], goal = q.k === 'pos' ? 1 : q.n, v = Math.min(goal, O.v ? O.v(s, q) : q.v); return { k: q.k, text: O.t(q.n), v, goal, got: !!q.got, ready: !q.got && v >= goal, coins: q.coins, gems: q.gems }; });
export function objectives(s) { if (!okObj(s)) s.obj = makeObjectives(s); return view(s); }
export function claimObjective(s, k) { const o = objectives(s).find(q => q.k === k); if (!o) return 'Obiettivo sconosciuto'; if (o.got) return 'Premio già riscosso'; if (!o.ready) return 'Obiettivo non ancora raggiunto'; s.obj.list.find(q => q.k === k).got = true; s.coins += o.coins; s.gems += o.gems; return ''; }
// Fine stagione: i premi pronti e non riscossi vanno accreditati
function settle(s) { const out = { n: 0, coins: 0, gems: 0 }; if (s.obj) for (const q of view(s)) if (q.ready) { out.n++; out.coins += q.coins; out.gems += q.gems; } s.coins += out.coins; s.gems += out.gems; return out; }

/* ---------- obiettivi ---------- */
const Q = { play: [2, 'Gioca {} partite'], win: [2, 'Vinci {} partite'], gol: [4, 'Segna {} gol'], clean: [1, 'Non subire gol in una partita'], pass: [60, 'Completa {} passaggi'], shots: [8, 'Fai {} tiri in porta'] };
export const today = () => { const d = new Date(); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };
export function daily(s, day = today()) { if (!s.daily || s.daily.d !== day) { const r = roll(s); s.daily = { d: day, list: shuffle(Object.keys(Q), r).slice(0, 3).map(k => ({ k, t: Q[k][0], v: 0, got: false })) }; } return s.daily; }
export const questText = q => Q[q.k][1].replace('{}', q.t);
export function claimDaily(s, i) { const q = daily(s).list[i]; if (!q || q.got || q.v < q.t) return false; q.got = true; s.coins += 200; s.gems += 2; s.xp += 50; return true; }
export const LOGIN = [[200, 0], [0, 5], [300, 0], [0, 8], [500, 0], [0, 10], [1000, 15]]; export const canLogin = s => s.login.d !== today(); export function claimLogin(s) { if (!canLogin(s)) return null; const g = LOGIN[s.login.n % 7]; s.login = { d: today(), n: s.login.n + 1 }; s.coins += g[0]; s.gems += g[1]; return g; }
export const ACH = [['w', 'Vittorie', [1, 10, 30, 75, 150]], ['gf', 'Gol segnati', [5, 25, 100, 250, 500]], ['cs', 'Partite senza subire gol', [1, 10, 25, 60, 120]], ['cup', 'Coppe vinte', [1, 3, 6, 11, 20]], ['promo', 'Promozioni', [1, 2, 4, 6, 7]], ['sign', 'Acquisti', [1, 5, 15, 30, 60]], ['train', 'Allenamenti', [3, 15, 40, 80, 150]], ['pass', 'Passaggi completati', [50, 500, 2000, 5000, 10000]], ['draft', 'Draft vinti', [1, 3, 6, 10, 20]]].map(([k, n, t]) => ({ k, n, t }));
export const achInfo = (s, a) => { const l = s.ach[a.k] || 0; return { l, goal: a.t[l], v: s.st[a.k], ready: l < 5 && s.st[a.k] >= a.t[l], gems: 5 + l * 5 }; }; export function claimAch(s, k) { const a = ACH.find(x => x.k === k), i = achInfo(s, a); if (!i.ready) return 0; s.ach[k] = i.l + 1; s.gems += i.gems; return i.gems; }
// Percorso stagionale gratuito: un premio ogni 150 punti
export const PATH = Array.from({ length: 30 }, (_, i) => i % 10 === 9 ? ['gems', 25] : i % 5 === 4 ? ['coach', ['tec', 'fis', 'dif'][i % 3], i > 15 ? 2 : 1] : i % 3 === 1 ? ['gems', 4] : ['coins', 200 + i * 25]); export const pathLevel = s => Math.min(30, Math.floor(s.xp / 150));
export function claimPath(s) { if (s.path >= pathLevel(s)) return null; const g = PATH[s.path++]; if (g[0] === 'coach') s.coach[g[1]][g[2]]++; else s[g[0]] += g[1]; if (s.path === 30) { s.path = 0; s.xp -= 4500; } return g; }
export const pending = s => daily(s).list.filter(q => q.v >= q.t && !q.got).length + ACH.filter(a => achInfo(s, a).ready).length + Math.max(0, pathLevel(s) - s.path) + (canLogin(s) ? 1 : 0) + objectives(s).filter(q => q.ready).length;

// Campi nuovi nei salvataggi vecchi, e pulizia di quelli rovinati
function restore(s) {
  const obj = x => x && typeof x === 'object' && !Array.isArray(x) ? x : {}, lv = (x, d) => Number.isFinite(x) ? clamp(Math.floor(x), 1, 5) : d;
  const fc = obj(s.fac); s.fac = Object.fromEntries(Object.keys(FAC).map(k => [k, lv(fc[k], 1)])); const l = lv(fc.stadio, 1), st = obj(s.stands); s.stands = Object.fromEntries(STANDS.map(q => [q.k, lv(st[q.k], l)])); avgStand(s);
  const own = new Set(s.owned), finds = [...new Set(Array.isArray(s.finds) ? s.finds : [])].filter(id => !own.has(id)), y = obj(s.youth), num = (x, a, b) => Number.isFinite(x) && x >= a && x <= b; s.youth = {}; for (const id of ALL.keys()) if (id >= YOUTH) ALL.delete(id);
  for (const id of [...own, ...finds]) { const q = y[id]; if (id >= YOUTH && q && q.id === id && SHAPE[q.p] && typeof q.n === 'string' && typeof q.f === 'string' && num(q.o, 30, 99) && num(q.pot, q.o, 99) && Array.isArray(q.s) && q.s.length === 6 && q.s.every(v => num(v, 0, 99))) { s.youth[id] = { ...q, c: -1, num: num(q.num, 1, 99) ? q.num : 40, g: num(q.g, 0, 99) ? Math.min(q.g, q.pot - q.o) : 0, age: num(q.age, 15, 40) ? q.age : 18, since: num(q.since, 1, 1e6) ? q.since : s.season }; ALL.set(id, s.youth[id]); } }
  s.finds = finds.filter(id => s.youth[id]); s.yid = Math.max(YOUTH, Number.isSafeInteger(s.yid) ? s.yid : 0, ...Object.keys(s.youth).map(id => +id + 1));
  const T = obj(s.trip), A = AREAS.find(a => a.k === T.k); s.trip = A ? { k: A.k, left: num(T.left, 1, A.games) ? Math.ceil(T.left) : A.games, of: A.games } : null;
  if (s.scorers) for (const id in s.scorers) if (!ALL.has(+id)) delete s.scorers[id];
}
// Se dei giocatori sono andati persi, la rosa torna a 16 con due portieri
function refill(s) { const free = LIST.filter(p => p.o <= 71 && !s.owned.includes(p.id)), add = f => { const i = free.findIndex(f); if (i >= 0) s.owned.push(free.splice(i, 1)[0].id); }; for (let n = 2 - s.owned.filter(id => ALL.get(id).p === 'GK').length; n > 0; n--) add(p => p.p === 'GK'); while (s.owned.length < 16) add(p => p.p !== 'GK'); }

export function load(st = globalThis.localStorage) { try { const s = JSON.parse(st.getItem(KEY)); if (s && s.v === 2 && s.owned.length > 10) { restore(s); s.owned = [...new Set(s.owned)].filter(id => ALL.has(id)); s.market = (Array.isArray(s.market) ? s.market : []).filter(id => ALL.has(id)); refill(s); repair(s); objectives(s); return s; } } catch { } return null; }
export function save(s, st = globalThis.localStorage) { try { st.setItem(KEY, JSON.stringify(s)); return true; } catch { return false; } }
export const oldCoins = (st = globalThis.localStorage) => { try { return clamp(JSON.parse(st.getItem(OLD)).coins | 0, 0, 5000); } catch { return 0; } };
