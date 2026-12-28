// Match engine. Pure simulation: no DOM, no graphics, so it runs in Node for tests.
// Pitch: x is length (-52.5..52.5), z is width (-34..34), y is up. Metres, seconds.
export const PX = 52.5, PZ = 34, DT = 1 / 60, GOAL_W = 3.66, GOAL_H = 2.44, BALL_R = 0.11, BOX_X = 36, BOX_Z = 20.16;

const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const hyp = Math.hypot;
const dist = (a, b) => hyp(a.x - b.x, a.z - b.z);
const b0 = (p, v) => p + v * .12;
const sm = (a, b, v) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); };
const wrap = a => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };

// role, depth (0 = back line, 1 = front line), width (-1..1)
export const FORMATIONS = {
  '4-3-3': [['GK', 0, 0], ['FB', .1, -.86], ['CB', 0, -.3], ['CB', 0, .3], ['FB', .1, .86], ['DM', .33, 0], ['CM', .52, -.4], ['CM', .52, .4], ['W', .9, -.82], ['ST', 1, 0], ['W', .9, .82]],
  '4-2-3-1': [['GK', 0, 0], ['FB', .1, -.86], ['CB', 0, -.3], ['CB', 0, .3], ['FB', .1, .86], ['DM', .34, -.28], ['DM', .34, .28], ['W', .78, -.82], ['CM', .7, 0], ['W', .78, .82], ['ST', 1, 0]],
  '4-4-2': [['GK', 0, 0], ['FB', .1, -.86], ['CB', 0, -.3], ['CB', 0, .3], ['FB', .1, .86], ['W', .58, -.86], ['DM', .4, -.25], ['CM', .48, .25], ['W', .58, .86], ['ST', .95, -.24], ['ST', 1, .24]],
  '3-5-2': [['GK', 0, 0], ['CB', 0, -.5], ['CB', 0, 0], ['CB', 0, .5], ['FB', .42, -.92], ['DM', .33, 0], ['CM', .55, -.38], ['CM', .55, .38], ['FB', .42, .92], ['ST', .95, -.24], ['ST', 1, .24]],
  '5-3-2': [['GK', 0, 0], ['FB', .12, -.9], ['CB', 0, -.42], ['CB', 0, 0], ['CB', 0, .42], ['FB', .12, .9], ['DM', .38, 0], ['CM', .5, -.45], ['CM', .5, .45], ['ST', .95, -.24], ['ST', 1, .24]],
};

/* ---------- ball physics ---------- */
// Sfera cava: striscia finché l'attrito non le dà la rotazione giusta, poi rotola. SLIP è quanto scorrimento toglie ogni m/s perso.
const INERT = .42, SLIP = 1 + 1 / INERT, SKID = 3.5;
// Attrito nel punto di contatto con normale n: al massimo dv m/s, mai oltre l'aderenza piena.
function rub(b, nx, ny, nz, dv) {
  const R = BALL_R; let sx = b.vx - R * (b.wy * nz - b.wz * ny), sy = b.vy - R * (b.wz * nx - b.wx * nz), sz = b.vz - R * (b.wx * ny - b.wy * nx);
  const k = sx * nx + sy * ny + sz * nz; sx -= k * nx; sy -= k * ny; sz -= k * nz; const s = hyp(sx, sy, sz); if (s < .001) return;
  sx /= s; sy /= s; sz /= s; const d = Math.min(dv, s / SLIP), w = d / (INERT * R);
  b.vx -= sx * d; b.vy -= sy * d; b.vz -= sz * d; b.wx += (ny * sz - nz * sy) * w; b.wy += (nz * sx - nx * sz) * w; b.wz += (nx * sy - ny * sx) * w;
}
export function stepBall(b, dt) {
  const sp = hyp(b.vx, b.vy, b.vz);
  const air = b.y > BALL_R + .02 || Math.abs(b.vy) > .35;
  if (air) {
    const k = .0125 * sp, m = .0052;
    // Magnus force: spin x velocity
    const ax = -k * b.vx + m * (b.wy * b.vz - b.wz * b.vy);
    const ay = -9.81 - k * b.vy + m * (b.wz * b.vx - b.wx * b.vz);
    const az = -k * b.vz + m * (b.wx * b.vy - b.wy * b.vx);
    b.vx += ax * dt; b.vy += ay * dt; b.vz += az * dt;
    const sd = 1 - .22 * dt; b.wx *= sd; b.wy *= sd; b.wz *= sd;
  } else {
    b.vy = 0; b.y = BALL_R; rub(b, 0, 1, 0, SKID * dt);
    const h = hyp(b.vx, b.vz);
    if (h > 0) {
      const n = Math.max(0, h - (.85 + .2 * h) * dt) / h;
      const curl = b.wy * .0011 * dt * h;            // a spinning ball still bends slightly on grass
      const vx = b.vx * n + b.vz * curl, vz = b.vz * n - b.vx * curl;
      b.vx = vx; b.vz = vz; b.wx *= n; b.wz *= n;
    } else b.wx = b.wz = 0;
    b.wy *= 1 - 1.2 * dt;
  }
  b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
  let bounce = 0;
  if (b.y < BALL_R) {
    b.y = BALL_R;
    if (b.vy < -.6) { // l'erba assorbe di più i colpi forti; radente scivola via, a piombo morde e la rotazione conta
      bounce = -b.vy; const e = clamp(.65 - .009 * bounce, .5, .64); b.vy = bounce * e; rub(b, 0, 1, 0, .4 * (1 + e) * bounce); b.wy *= .85;
    } else b.vy = 0;
  }
  return bounce;
}
// Rotazione di un pallone a terra che rotola per la quota q (0 striscia, 1 rotola)
const spin = (b, q) => { b.wx = b.vz / BALL_R * q; b.wz = -b.vx / BALL_R * q; };
const cloneBall = b => ({ x: b.x, y: b.y, z: b.z, vx: b.vx, vy: b.vy, vz: b.vz, wx: b.wx, wy: b.wy, wz: b.wz });

// Launch velocity so that the ball is at `to` after T seconds, allowing for drag and spin.
export function solveKick(from, to, T, spin) {
  let vx = (to.x - from.x) / T, vz = (to.z - from.z) / T, vy = (to.y - from.y) / T + 4.905 * T;
  for (let i = 0; i < 5; i++) {
    const b = { x: from.x, y: from.y + 50, z: from.z, vx, vy, vz, wx: spin.x, wy: spin.y, wz: spin.z };
    const n = Math.ceil(T / .02), h = T / n;
    for (let j = 0; j < n; j++) stepBall(b, h);
    vx += (to.x - b.x) / T; vy += (to.y + 50 - b.y) / T; vz += (to.z - b.z) / T;
  }
  return { vx, vy, vz };
}
// Rolling pass: speed needed at the foot to arrive at distance d with speed va, and time taken.
// Si risale dal punto d'arrivo rotolando, fino a dove finisce il primo tratto strisciato (la palla parte a mezza rotazione).
const ROLL0 = .6;
export function rollPass(d, va) {
  let v = va, t = 0, x = d, g0 = 0, w0 = 0, u0 = 0; const dx = d / 24;
  for (let i = 0; i < 25; i++) {
    const res = .85 + .22 * v, v0 = v / (1 - (1 - ROLL0) / SLIP * (1 + res / SKID)), ts = (1 - ROLL0) * v0 / (SLIP * SKID), sk = (v0 + v) / 2 * ts;
    if (sk >= x) { const u = i ? g0 / (g0 + sk - x) : 1, k = i ? 1 : x / sk; return { v: i ? w0 + (v0 - w0) * u : v + (v0 - v) * k, t: i ? u0 + (t + ts - u0) * u : ts * k }; }
    g0 = x - sk; w0 = v0; u0 = t + ts; v += (.85 / v + .2) * dx; t += dx / v; x -= dx;
  }
  return { v, t };
}

/* ---------- line-ups ---------- */
const FIT = { GK: {}, CB: { FB: .93, DM: .92 }, FB: { CB: .93, W: .9, DM: .86 }, DM: { CM: .97, CB: .9, W: .84 }, CM: { DM: .97, W: .93, ST: .85 }, W: { CM: .92, ST: .94, FB: .84 }, ST: { W: .94, CM: .84 } };
export const fit = (pos, slot) => pos === slot ? 1 : (FIT[slot][pos] || (pos === 'GK' || slot === 'GK' ? .35 : .76));
export function autoPick(players, formation) {
  const slots = FORMATIONS[formation], left = players.slice(), xi = Array(11).fill(null), pairs = [];
  slots.forEach((s, i) => left.forEach(p => pairs.push([p.o * fit(p.p, s[0]), i, p])));
  pairs.sort((a, b) => b[0] - a[0]);
  const used = new Set();
  for (const [, i, p] of pairs) if (!xi[i] && !used.has(p.id)) { xi[i] = p; used.add(p.id); }
  return xi;
}

/* ---------- match ---------- */
const LEVEL = [
  { name: 'Amateur', speed: .88, noise: .3, think: .62, tackle: .35, gk: -14, press: 3.4, fin: 1.8, help: 14 },
  { name: 'Professional', speed: .985, noise: .13, think: .32, tackle: .85, gk: 0, press: 1.6, fin: 1 },
  { name: 'World class', speed: 1.055, noise: .05, think: .18, tackle: 1.6, gk: 9, press: .9, fin: .7 },
];

// Livello continuo: 0 = facile, 1 = medio, 2 = massimo
export function aiLevel(t) { const a = LEVEL[Math.min(1, Math.floor(t))], b = LEVEL[Math.min(1, Math.floor(t)) + 1], u = clamp(t - Math.min(1, Math.floor(t)), 0, 1.3), o = {}; for (const k in a) if (typeof a[k] === 'number') o[k] = a[k] + ((b[k] || 0) - a[k]) * u; return o; }

export class Sim {
  constructor({ home, away, half = 150, level = 1, user = -1, seed = 1, auto = false, knockout = false }) {
    this.seed = seed >>> 0 || 1; this.half = half; this.level = typeof level === 'object' ? level : LEVEL[level]; this.knockout = knockout; this.so = null; this.user = user; this.auto = auto;
    this.events = []; this.time = 0; this.clock = 0; this.period = 1; this.added = 0; this.stop = 0;
    this.ball = { x: 0, y: BALL_R, z: 0, vx: 0, vy: 0, vz: 0, wx: 0, wy: 0, wz: 0 };
    this.teams = [home, away].map((t, i) => this.makeTeam(t, i));
    this.owner = null; this.holder = null; this.last = null; this.lastKick = null; this.poss = 0; this.pass = null; this.shot = null;
    this.ctrl = null; this.buf = null; this.input = { mx: 0, mz: 0, sprint: false, press: false };
    this.ref = { x: 6, z: 8, vx: 0, vz: 0, face: 0 };
    this.path = []; this.tick = 0; this.switchT = 0; this.goals = []; this.cards = [];
    this.startTeam = this.rnd() < .5 ? 0 : 1;
    this.setPiece('kickoff', this.startTeam, 0, 0);
  }
  rnd() { let t = this.seed += 0x6D2B79F5; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }
  gauss() { return (this.rnd() + this.rnd() + this.rnd() - 1.5) * 1.63; }
  emit(type, d = {}) { this.events.push({ type, ...d }); }

  makeTeam(t, i) {
    const slots = FORMATIONS[t.formation];
    const team = { i, name: t.name, code: t.code, formation: t.formation, dir: i ? -1 : 1, score: 0, subs: 0, mentality: t.mentality || 0, stats: { shots: 0, target: 0, passes: 0, done: 0, corners: 0, fouls: 0, poss: 0, saves: 0, offsides: 0 }, runT: 0 };
    team.players = t.xi.map((p, k) => this.makePlayer(p, team, k, slots[k]));
    team.bench = t.bench.slice();
    return team;
  }
  makePlayer(p, team, k, slot) {
    const f = .82 + .18 * fit(p.p, slot[0]), s = p.s;
    return {
      ref: p, id: p.id, n: p.n, num: p.num, team: team.i, k, role: slot[0], d: slot[1], w: slot[2],
      pac: s[0] * f, sho: s[1] * f, pas: s[2] * f, dri: s[3] * f, def: s[4] * f, phy: s[5] * f, gk: slot[0] === 'GK' ? (p.p === 'GK' ? p.o : 40) : 0,
      x: 0, z: 0, vx: 0, vz: 0, face: 0, dx: 0, dz: 0, st: p.fit ?? 1, en: 1, act: null, actT: 0, actD: 0, actS: 1,
      cool: 0, touchT: 0, decT: this.rnd() * .3, tackT: 0, y: 0, yellow: 0, off: false, it: 9, ix: 0, iz: 0, run: 0, held: 0, skillT: 0, rating: 6.3, lastDir: 0, mark: null, hold: 0, runZ: 0, savedShot: null,
    };
  }
  all() { return this._all && this._allN === this.tick ? this._all : (this._allN = this.tick, this._all = [...this.teams[0].players, ...this.teams[1].players].filter(p => !p.off)); }
  act(p, a, d, s = 1) { p.act = a; p.actT = 0; p.actD = d; p.actS = s; }
  // Caricamento: la gamba parte un attimo prima (tempo negativo) e il calcio avviene quando il piede arriva sulla palla.
  wind(p, a, fn) { const w = clamp(.05 + (dist(p, this.ball) - .5) * .1, .05, a === 'pass' ? .08 : .13); this.act(p, a, { shoot: .62, pass: .38, kick: .5 }[a]); p.actT = -w; p.wind = { t: w, fn }; }
  strike() { const p = this.owner; if (!p || !p.wind || (p.wind.t -= DT) > 0) return; const f = p.wind.fn; p.wind = null; if (this.ball.y < 1.1) f(); }
  level4(p) { return p.team === this.user || this.user < 0 ? LEVEL[1] : this.level; }
  minute() { return (this.period === 1 ? 0 : 45) + Math.min(45 + 9, this.clock / this.half * 45); }
  keeper(t) { return this.teams[t].players.find(p => p.role === 'GK' && !p.off); }
  goalX(t) { return this.teams[t].dir * PX; }     // goal that team t attacks

  /* ----- restarts ----- */
  setPiece(type, team, x, z) {
    const T = this.teams[team], O = this.teams[1 - team], b = this.ball;
    this.owner = this.holder = null; this.pass = null; this.shot = null; this.buf = null; this.poss = team; this.charge = 0;
    Object.assign(b, { x, z, y: BALL_R, vx: 0, vy: 0, vz: 0, wx: 0, wy: 0, wz: 0 });
    const field = T.players.filter(p => !p.off && p.role !== 'GK');
    let taker;
    if (type === 'goalkick') taker = this.keeper(team);
    else if (this.so) taker = field.slice().sort((a, p) => p.sho - a.sho)[this.so.k[team].length % field.length];
    else if (type === 'kickoff') taker = field[field.length - 1];
    else if (type === 'penalty' || type === 'corner' || (type === 'freekick' && Math.abs(x - this.goalX(team)) < 34)) taker = field.reduce((a, p) => (type === 'corner' ? p.pas : p.sho * .7 + p.pas * .3) > (type === 'corner' ? a.pas : a.sho * .7 + a.pas * .3) ? p : a);
    else taker = field.reduce((a, p) => dist(p, b) < dist(a, b) ? p : a);
    this._allN = -1;
    const place = (p, x, z) => { p.x = clamp(x, -PX - .5, PX + .5); p.z = clamp(z, -PZ - .5, PZ + .5); p.vx = p.vz = 0; p.act = null; p.y = 0; p.face = Math.atan2(b.z - p.z, b.x - p.x); };
    const near = x * T.dir > 18, cut = type === 'kickoff' || type === 'corner' || type === 'penalty' || type === 'goalkick' || (type === 'freekick' && near) || dist(taker, b) > 4;
    if (cut) {
      for (const p of this.all()) {
        if (type === 'kickoff') { const own = this.teams[p.team].dir; place(p, p.role === 'GK' ? -own * 50 : own * Math.min(-1.2, -36 + p.d * 34), p.w * 26); }
        else { const s = this.slotTarget(p); place(p, s.x, s.z); }
      }
      if (type === 'kickoff') for (const p of O.players) if (!p.off && hyp(p.x, p.z) < 9.6) p.x = -O.dir * 9.8;
      const g = T.dir;
      if (type === 'corner' || (type === 'freekick' && near)) {
        const spots = [[43.5, -3.5], [45.5, 3], [42, 5], [41, -1], [47.5, -1], [34, 6]];
        const up = field.filter(p => p !== taker).sort((a, c) => (c.phy + c.d * 30) - (a.phy + a.d * 30)).slice(0, 6);
        const line = type === 'freekick' ? Math.max(x * g + 9, 30) : 60;
        up.forEach((p, i) => place(p, g * Math.min(spots[i][0], line), spots[i][1]));
        const marks = O.players.filter(p => !p.off && p.role !== 'GK').sort((a, c) => a.d - c.d);
        marks.slice(0, 7).forEach((p, i) => { const m = up[i]; if (m) place(p, m.x + g * 1.1, m.z + (i % 2 ? .6 : -.6)); else place(p, g * 48, 2.6); });
        place(this.keeper(1 - team), g * 51.3, 0);
        if (type === 'freekick') {
          const dgx = g * PX - x, dgz = -z, dl = hyp(dgx, dgz);
          this.wall = [];
          if (dl < 32) marks.slice(6, 10).forEach((p, i) => { const s = (i - 1.5) * .62; place(p, x + dgx / dl * 9.3 - dgz / dl * s, z + dgz / dl * 9.3 + dgx / dl * s); this.wall.push(p); });
        }
      }
      if (type === 'penalty') {
        for (const p of this.all()) if (p !== taker && p.role !== 'GK') place(p, g * (32.5 - (p.k % 3) * 1.3 - (p.team === team ? 0 : 1)), (p.k - 5) * 2.6);
        if (this.so) { for (const p of this.all()) if (p !== taker && p.role !== 'GK') place(p, g * (p.team ? 3 : -1) , (p.k - 5) * 1.4); place(this.keeper(team), g * 36, -24); }
        place(this.keeper(1 - team), g * 52.2, 0);
      }
      if (type === 'goalkick') for (const p of O.players) if (!p.off && p.x * O.dir > 33) p.x = O.dir * 33;
    }
    const minD = type === 'throwin' ? 2.2 : type === 'goalkick' ? 11 : 9.3;
    if (type !== 'penalty' && type !== 'kickoff') for (const p of O.players) { const d = dist(p, b); if (!p.off && d < minD && !(this.wall || []).includes(p)) { const a = d < .1 ? Math.PI * (O.dir > 0 ? 1 : 0) : Math.atan2(p.z - b.z, p.x - b.x); p.x = clamp(b.x + Math.cos(a) * minD, -PX, PX); p.z = clamp(b.z + Math.sin(a) * minD, -PZ, PZ); } }
    const gx = this.goalX(team), inward = type === 'throwin' ? (z > 0 ? -Math.PI / 2 : Math.PI / 2) : type === 'corner' ? Math.atan2(-z, gx * .86 - x) : type === 'kickoff' ? (T.dir > 0 ? Math.PI : 0) : type === 'goalkick' ? (T.dir > 0 ? 0 : Math.PI) : Math.atan2(-z, gx - x);
    const back = { penalty: 2.6, throwin: .15, kickoff: .75, corner: 1.7 }[type] || 2.1;
    place(taker, x - Math.cos(inward) * back, z - Math.sin(inward) * back); if (type === 'corner') { taker.x = x - Math.cos(inward) * back; taker.z = z - Math.sin(inward) * back; } taker.face = inward;
    if (type === 'throwin') { taker.act = 'throw'; taker.actT = 0; taker.actD = 99; b.y = 2.05; }
    this.set = { type, team, taker, t: 0, wait: 1.1 + this.rnd() * .7, aim: inward }; this.state = 'set';
    if (team === this.user) this.ctrl = taker; else if (this.user >= 0) this.pickCtrl(true);
    if (type === 'corner') T.stats.corners++;
    if (type === 'kickoff') this.emit('whistle', { kind: 'start' });
    this.emit('set', { kind: type, team, cut });
  }
  dead(type, team, x, z, wait = 1.1) { this.state = 'dead'; this.next = { type, team, x, z, t: wait }; this.stop += .4; this.owner = null; this.shot = null; this.pass = null; this.buf = null; }

  takeSet(cmd) {
    const s = this.set, p = s.taker, b = this.ball, T = this.teams[s.team], g = this.goalX(s.team);
    if (!s.go && s.type !== 'throwin' && s.type !== 'kickoff') { s.go = { cmd, mx: this.input.mx, mz: this.input.mz, t: 0, w: 0 }; return; } this.wall = []; // prima la rincorsa
    const human = !!cmd, inp = s.go && s.team === this.user ? s.go : this.input, mag = hyp(inp.mx, inp.mz), aim = human && mag > .25 ? Math.atan2(inp.mz, inp.mx) : human ? s.aim : null;
    this.state = 'play'; this.last = p; p.act = null; this.setTaker = p; this.noOff = s.type === 'throwin' || s.type === 'corner' || s.type === 'goalkick';
    p.cool = .7;
    if (s.type === 'penalty') { this.soT = 0; const k = this.keeper(1 - s.team); this.penT = this.time; // il portiere sceglie l'angolo prima del tiro; il giocatore lo decide con la levetta
      const u = this.rnd(), dir = k && k.team === this.user && Math.abs(inp.mz) > .4 ? Math.sign(inp.mz) : u < .1 ? 0 : u < .55 ? -1 : 1; if (k && dir) { this.act(k, 'dive', 1.35, dir); k.diveY = .4 + this.rnd(); k.vz = dir * 3.9; } }
    if (s.type === 'penalty' || (s.type === 'freekick' && (cmd ? cmd.type === 'shoot' : hyp(g - b.x, b.z) < 27))) {
      const pw = cmd ? cmd.power : .35 + this.rnd() * .3, az = cmd ? (mag > .2 ? clamp(inp.mz * 1.15, -1, 1) : 0) : (this.rnd() < .5 ? -1 : 1) * (.55 + this.rnd() * .4);
      return this.doShot(p, az, pw, s.type === 'freekick' ? (b.z > 0 ? 1 : -1) * T.dir * 55 : 0, s.type);
    }
    if (s.type === 'throwin') {
      const r = this.passTarget(p, aim, 21, cmd ? .4 : 0) || this.nearestMate(p);
      const d = Math.min(20, dist(p, r)), T2 = .45 + d * .045, a = Math.atan2(r.z + r.vz * T2 - b.z, r.x + r.vx * T2 - b.x);
      const v = solveKick(b, { x: b.x + Math.cos(a) * d, y: .5, z: b.z + Math.sin(a) * d }, T2, { x: 0, y: 0, z: 0 });
      Object.assign(b, v); this.act(p, 'throwing', .4); this.markPass(p, r); this.emit('kick', { power: .15 }); return;
    }
    if (s.type === 'corner') {
      const mates = T.players.filter(q => !q.off && q !== p && Math.abs(q.x - g) < 16 && Math.abs(q.z) < 14);
      const want = human && mag > .25 ? aim : null;
      if (cmd && (cmd.type === 'pass' || cmd.type === 'through')) { const r = this.passTarget(p, want ?? s.aim, 30, 0); if (r) return this.doPass(p, r, 'ground'); }
      const r = mates.length ? mates[Math.floor(this.rnd() * mates.length)] : this.nearestMate(p);
      const tx = r.x + T.dir * (1 + this.rnd()), tz = r.z + (cmd ? (cmd.power - .5) * 6 * -Math.sign(b.z) : 0);
      return this.loft(p, r, tx, tz, 2.05, 1.15 + this.rnd() * .2, -Math.sign(b.z) * T.dir * 38);
    }
    if (s.type === 'goalkick') {
      if (cmd ? cmd.type === 'pass' : this.rnd() < .6) { const r = this.passTarget(p, aim, 34, 0); if (r) return this.doPass(p, r, 'ground'); }
      const r = this.passTarget(p, aim, 75, .8) || this.nearestMate(p); return this.loft(p, r, r.x, r.z, 1.2, 2.2, 0);
    }
    if (s.type === 'kickoff') { const r = this.passTarget(p, human && mag > .25 ? aim : (T.dir > 0 ? Math.PI : 0), 30, 0) || this.nearestMate(p); return this.doPass(p, r, 'ground'); }
    if (cmd && cmd.type.startsWith('lob')) { const r = this.passTarget(p, aim, 55, cmd.power); if (r) return this.doPass(p, r, 'lob'); }
    const r = cmd ? this.passTarget(p, aim, 40, 0) : (this.bestPass(p) || {}).r;
    this.doPass(p, r || this.nearestMate(p), r && r.x * T.dir > 34 && dist(p, r) > 18 ? 'lob' : 'ground');
  }
  nearestMate(p) { return this.teams[p.team].players.filter(q => q !== p && !q.off).reduce((a, q) => dist(p, q) < dist(p, a) ? q : a); }

  /* ----- main step ----- */
  cmd(type, power = 0) {
    if (type === 'switch') return this.pickCtrl(false, true);
    if (this.state === 'set') { if (this.set.team === this.user && this.set.t > .35 && !this.set.go) this.takeSet({ type, power }); return; }
    this.buf = { type, power, t: .55 };
  }
  step() {
    this.time += DT; this.tick++;
    const st = this.state;
    if (st === 'end' || st === 'half') { this.motion(); return; }
    if (st === 'sopause') { this.motion(); this.moveBall(); if ((this.soT += DT) > 1.5) this.soNext(); return; }
    if (st === 'goal') { this.goalT += DT; this.celebrate(); this.motion(); this.moveBall(); if (this.auto && this.goalT > 4) this.setPiece('kickoff', this.conceded, 0, 0); return; }
    if (!this.so) this.clock += DT; if (this.owner || this.holder) this.teams[(this.owner || this.holder).team].stats.poss += DT;
    if (this.tick % 5 === 0) this.predict();
    for (const p of this.all()) this.steer(p);
    this.userSteer();
    if (this.owner && st === 'play') { // stay with the ball: check the run when a touch gets away
      const o = this.owner, bx = b0(this.ball.x, this.ball.vx) - o.x, bz = b0(this.ball.z, this.ball.vz) - o.z, d = hyp(bx, bz);
      if (d > .95) { const w = clamp((d - .95) / .7, 0, 1), v = this.maxSpeed(o, true); o.dx = o.dx * (1 - w) + bx / d * v * w; o.dz = o.dz * (1 - w) + bz / d * v * w; }
    }
    this.motion(); if (st === 'play') this.strike();
    if (st === 'dead') { this.moveBall(); this.next.t -= DT; if (this.next.t <= 0) { const n = this.next; if (!this.checkTime(true)) this.setPiece(n.type, n.team, n.x, n.z); } return; }
    if (st === 'set') {
      const s = this.set; s.t += DT;
      if (s.go) { const q = s.go, p = s.taker; q.t += DT; if (!q.w && (dist(p, this.ball) < .5 + hyp(p.vx, p.vz) * .13 || q.t > 1.2)) { q.w = DT; this.act(p, s.type === 'penalty' || s.type === 'freekick' ? 'shoot' : 'kick', .6); p.actT = -.12; } else if (q.w && (q.w += DT) > .12) this.takeSet(q.cmd); return; }
      if (s.type === 'throwin') { this.ball.y = 2.05; this.ball.x = s.taker.x; }
      if (s.team === this.user) { const i = this.input; if (hyp(i.mx, i.mz) > .25) s.aim = Math.atan2(i.mz, i.mx); s.taker.face += wrap(s.aim - s.taker.face) * .12; }
      if (s.t > (s.team === this.user ? 9 : s.type === 'penalty' ? 1.8 : s.wait)) this.takeSet(null);
      return;
    }
    if (this.buf && (this.buf.t -= DT) <= 0) this.buf = null;
    if (this.so) for (const p of this.all()) if (!p.gk || p.team === this.so.turn) p.cool = 1;
    this.contacts();
    if (this.state !== 'play') return;
    this.moveBall();
    if (this.so) { this.soT += DT; if (this.state === 'dead' || (this.state === 'play' && (this.holder || this.soT > 2.4 || (this.soT > .3 && this.ball.vx * this.teams[this.so.turn].dir < 1)))) this.soKick(false); return; }
    if (this.state === 'play') this.checkTime(false);
  }
  checkTime(dead) {
    if (this.clock < this.half) return false;
    if (!this.added) { this.added = this.half / 45 * clamp(Math.round(1 + this.stop / 5), 1, 5); this.emit('added', { min: Math.round(this.added / this.half * 45) }); }
    if (this.clock < this.half + this.added) return false;
    const danger = this.shot || (Math.abs(this.ball.x) > 32 && this.poss === (this.ball.x * this.teams[0].dir > 0 ? 0 : 1));
    if (!dead && danger && this.clock < this.half + this.added + 6) return false;
    if (this.period === 2 && this.knockout && this.teams[0].score === this.teams[1].score) { this.emit('whistle', { kind: 'half' }); this.so = { k: [[], []], turn: this.startTeam }; this.owner = this.holder = null; this.emit('shootout'); this.soSet(); return true; }
    this.state = this.period === 1 ? 'half' : 'end'; this.owner = this.holder = null; this.emit('whistle', { kind: this.state });
    this.emit(this.state); return true;
  }
  // rigori finali: cinque a testa, poi a oltranza
  soSet() { const t = this.so.turn; this.teams[t].dir = 1; this.teams[1 - t].dir = -1; for (const p of this.all()) { p.act = null; p.cool = 0; } this.setPiece('penalty', t, 41.5, 0); }
  soKick(hit) { const o = this.so; o.k[o.turn].push(hit); this.state = 'sopause'; this.soT = 0; this.owner = this.shot = this.pass = null; this.emit('pen', { hit, team: o.turn, n: this.setTaker.n }); }
  soNext() { const o = this.so, n = o.k.map(q => q.length), g = o.k.map(q => q.filter(Boolean).length), left = i => Math.max(0, 5 - n[i]); const over = Math.max(...n) <= 5 ? g[0] > g[1] + left(1) || g[1] > g[0] + left(0) : n[0] === n[1] && g[0] !== g[1]; if (over) { this.pens = g; this.holder = null; this.state = 'end'; this.emit('whistle', { kind: 'end' }); this.emit('end'); return; } this.holder = null; o.turn = 1 - o.turn; this.soSet(); }
  secondHalf() {
    this.period = 2; this.clock = 0; this.added = 0; this.stop = 0;
    for (const t of this.teams) { t.dir *= -1; for (const p of t.players) p.en = 1; }
    this.setPiece('kickoff', 1 - this.startTeam, 0, 0);
  }
  sub(team, k, benchIdx) {
    const T = this.teams[team]; if (T.subs >= 5 || T.players[k].off || !T.bench[benchIdx]) return false;
    const old = T.players[k], inn = T.bench.splice(benchIdx, 1)[0], p = this.makePlayer(inn, T, k, [old.role, old.d, old.w]);
    p.x = old.x; p.z = old.z; p.face = old.face; T.players[k] = p; T.subs++; T.gone = (T.gone || []).concat(old.ref);
    for (const f of ['owner', 'holder', 'ctrl', 'last']) if (this[f] === old) this[f] = p;
    if (this.set && this.set.taker === old) this.set.taker = p;
    this.pass = null; this._allN = -1; this.emit('sub', { on: inn.n, off: old.n, team }); return true;
  }

  /* ----- prediction: where can each player first reach the ball ----- */
  predict() {
    const b = cloneBall(this.ball), path = this.path; path.length = 0;
    for (let i = 0; i < 36; i++) { path.push({ x: b.x, y: b.y, z: b.z }); for (let j = 0; j < 4; j++) stepBall(b, .025); }
    for (const p of this.all()) {
      const v = this.maxSpeed(p, true) * .93; p.it = 9;
      for (let i = 0; i < 36; i++) {
        const q = path[i]; if (q.y > (p.gk ? 2.5 : 2.15)) continue;
        const d = Math.max(0, hyp(q.x - p.x - p.vx * .22, q.z - p.z - p.vz * .22) - .5), t = i * .1;
        if (d <= v * Math.max(0, t - .12) || (i === 0 && d < .2)) { p.it = t; p.ix = q.x; p.iz = q.z; break; }
      }
      if (p.it === 9) { const q = path[35]; p.ix = q.x; p.iz = q.z; p.it = 3.6 + dist(p, q) / v; }
    }
    for (const T of this.teams) {
      const pl = T.players.filter(p => !p.off), f = pl.filter(p => !p.gk);
      T.chaser = f.reduce((a, p) => p.it < a.it ? p : a);
      if (this.pass && this.pass.team === T.i && !this.pass.rec.off && this.pass.rec.it < T.chaser.it + .45) T.chaser = this.pass.rec;
      const xs = pl.map(p => p.x * -T.dir).sort((a, c) => c - a);      // furthest back first, as seen by the opponent
      T.lastLine = xs[1];                                              // offside line in the opponent's attacking direction
      const o = this.owner && this.owner.team !== T.i ? this.owner : null;
      if (o) {
        const gx = -T.dir * PX, score = p => dist(p, o) + (((p.x - o.x) * T.dir > .5) ? 5 : 0);
        const s = f.slice().sort((a, c) => score(a) - score(c)); T.press = s[0]; T.cover = s[1];
      } else T.press = T.cover = null;
      // man-marking inside our half
      const taken = new Set();
      for (const p of f) p.mark = null;
      const opp = this.teams[1 - T.i].players.filter(q => !q.off && !q.gk && q !== this.owner && q.x * T.dir < 5);
      opp.sort((a, c) => a.x * T.dir - c.x * T.dir);
      for (const q of opp) { let best = null, bd = 13; for (const p of f) if (!taken.has(p) && p !== T.press && p.d < .7) { const h = this.slotTarget(p), d = hyp(h.x - q.x, h.z - q.z) * .5 + dist(p, q) * .5; if (d < bd) { bd = d; best = p; } } if (best) { best.mark = q; taken.add(best); } }
    }
  }
  maxSpeed(p, sprint) {
    const tired = .86 + .14 * Math.min(1, p.st * 1.5), lv = this.level4(p).speed;
    const top = (6.9 + p.pac * .026) * tired * lv;
    return sprint ? top * (.88 + .12 * Math.min(1, p.en * 3)) : 5.3 * tired * lv;
  }
  offLine(T) { return Math.max(0, this.teams[1 - T.i].lastLine ?? 30, this.ball.x * T.dir); }
  slotTarget(p) {
    const T = this.teams[p.team], g = T.dir, bx = this.ball.x * g, inP = this.poss === p.team;
    if (p.gk) return { x: -g * 48, z: 0 };
    const late = T.mentality + (this.period === 2 && this.clock > this.half * .75 ? Math.sign(this.teams[1 - T.i].score - T.score) : 0);
    const line = clamp(bx - (inP ? 22 : 15) + late * 4, -41, inP ? 8 : 4), len = inP ? 45 : 36;
    let x = line + p.d * len;
    if (inP && p.d > .65) x = Math.max(x, Math.min(bx + 6, 44));
    if (inP) { const o = this.offLine(T); if (x > o - .5) x = o - .5; }
    x = clamp(x, -46, 46);
    const z = clamp(p.w * (inP ? 31 : 24) + this.ball.z * (inP ? .12 : .4), -32, 32);
    return { x: x * g, z };
  }

  /* ----- steering for every AI player ----- */
  go(p, x, z, sprint, stop = 1.2) {
    const dx = x - p.x, dz = z - p.z, d = hyp(dx, dz); if (d < .25) { p.dx = p.dz = 0; return; }
    const v = this.maxSpeed(p, sprint) * Math.min(1, d / stop); p.dx = dx / d * v; p.dz = dz / d * v; p.sprint = sprint && d > 2;
  }
  steer(p) {
    p.sprint = false;
    const T = this.teams[p.team], b = this.ball, g = T.dir;
    if (this.state === 'set') {
      if (p === this.set.taker && this.set.go) return this.go(p, b.x, b.z, false, .3);
      if (p === this.set.taker || this.set.type === 'penalty' || (this.wall && this.wall.includes(p))) { p.dx = p.dz = 0; return; }
      if (this.set.type === 'throwin' && this.set.team === p.team && dist(p, b) < 24 && !p.gk) return this.go(p, b.x + (p.x - b.x) * .75 + Math.sin(this.time * .8 + p.k) * 3, b.z * .72 + (p.z) * .2 + Math.cos(this.time + p.k) * 2, false);
      if (this.set.type === 'corner' || (this.set.type === 'freekick' && Math.abs(b.x) > 18)) { p.dx = Math.sin(this.time * 2.2 + p.k * 2) * .7; p.dz = Math.cos(this.time * 1.9 + p.k) * .7; return; }
      const s = this.slotTarget(p); const far = hyp(s.x - b.x, s.z - b.z) > 10;
      if (this.set.type === 'kickoff' || !far) { p.dx = p.dz = 0; return; }
      return this.go(p, s.x, s.z, false, 3);
    }
    if (p.gk) return this.steerKeeper(p);
    if (this.state === 'dead') { const s = this.slotTarget(p); this.go(p, s.x, s.z, false, 4); p.dx *= .6; p.dz *= .6; return; }
    if (this.owner === p) return this.carry(p);
    const loose = !this.owner && !this.holder;
    if (loose && T.chaser === p) {
      // attack the ball: run through the meeting point
      const tight = p.it < .35; return this.go(p, tight ? b.x + b.vx * .12 : p.ix, tight ? b.z + b.vz * .12 : p.iz, dist(p, { x: p.ix, z: p.iz }) > 1.2 * Math.max(.4, p.it) * 4 || p.it > .5, .5);
    }
    const s = this.slotTarget(p);
    if (this.poss !== p.team) {
      const o = this.owner, gx = -g * PX;
      if (o && (T.press === p || (T.cover === p && (this.input.press && p.team === this.user)))) {
        const dgx = gx - o.x, dgz = -o.z, dl = hyp(dgx, dgz) || 1, d = dist(p, o), lv = this.level4(p);
        const depth = o.x * g, hunt = Math.sin(this.time * .9 + p.k * 1.7 + T.i * 2) > .55 - (p.team === this.user && this.input.press ? 2 : 0);
        // contain in midfield, hunt in bursts, get tight near our own goal
        const gap = hunt && depth < 30 ? .5 * lv.press : depth > 14 ? 6 : depth > -14 ? 3 : depth > -30 ? 1.9 * lv.press ** .5 : 1.35 * lv.press ** .5, lead = clamp(d * .09, 0, .6);
        this.go(p, o.x + o.vx * lead + dgx / dl * gap, o.z + o.vz * lead + dgz / dl * gap, d > gap + 3 || (hyp(o.vx, o.vz) > 5 && d < gap + 1.5), .7);
        if (p !== this.ctrl) this.tryTackle(p, o, lv);
        return;
      }
      if (o && T.cover === p) { const dgx = gx - o.x, dgz = -o.z, dl = hyp(dgx, dgz) || 1; return this.go(p, o.x + dgx / dl * 6, o.z + dgz / dl * 6, dist(p, o) > 11, 2); }
      if (p.mark) {
        const m = p.mark, dgx = gx - m.x, dgz = -m.z, dl = hyp(dgx, dgz) || 1, close = m.x * g < -20 ? 1.2 : 2.6, w = m.x * g < -22 ? .85 : .5;
        const tx = m.x + m.vx * .25 + dgx / dl * close, tz = m.z + m.vz * .25 + dgz / dl * close;
        return this.go(p, tx * w + s.x * (1 - w), tz * w + s.z * (1 - w), hyp(m.vx, m.vz) > 5.5 || dist(p, m) > 5, 1.5);
      }
      const back = (p.x - s.x) * g > 9; return this.go(p, s.x, s.z, back, 2.5);
    }
    // in possession: support, overlap or run in behind
    const o = this.owner || (this.pass && this.pass.rec) || b, od = dist(p, o);
    p.run -= DT;
    if (p.run <= 0 && p.run > -DT * 1.5) p.run = -2 - this.rnd() * 3;
    if (p.run < -3 && p.d > .5 && this.owner && this.owner !== p && this.owner.x * g > -18 && T.runT <= 0 && this.rnd() < .035 * (p.role === 'ST' ? 1.5 : 1)) { p.run = 1.6 + this.rnd(); T.runT = 1.1; p.runZ = clamp(p.z * .55 + (this.rnd() - .5) * 8, -24, 24); }
    if (p.k === 1) T.runT -= DT;
    if (p.run > 0) {
      const line = this.offLine(T), ahead = p.x * g;
      const passed = this.pass && this.pass.rec === p;
      const tx = passed ? 50 : Math.min(line - .3 + Math.sin(this.time * 1.3 + p.k * 5) * .75, 49);
      return this.go(p, tx * g, ahead > line - 2.5 && !passed ? p.z + Math.sign(p.runZ - p.z || 1) * 3 : p.runZ, true, .8);
    }
    if (od < 21 && p.d > .05) {
      // open an angle: step away from the closest marker, keep passing distance
      let nx = s.x, nz = s.z, m = null, md = 6;
      for (const q of this.teams[1 - p.team].players) { if (q.off) continue; const d = dist(q, p); if (d < md) { md = d; m = q; } }
      if (m) { nx += (p.x - m.x) / (md + .5) * 3.5; nz += (p.z - m.z) / (md + .5) * 6; }
      if (od < 9) { nx += (p.x - o.x) / (od + .1) * 6; nz += (p.z - o.z) / (od + .1) * 6; }
      const line = this.offLine(T); if (nx * g > line - .4) nx = g * (line - .4);
      return this.go(p, clamp(nx, -50, 50), clamp(nz, -32.5, 32.5), false, 2.5);
    }
    this.go(p, s.x, s.z, (s.x - p.x) * g > 10 && b.x * g > 0, 2.5);
  }

  steerKeeper(p) {
    const g = this.teams[p.team].dir, b = this.ball, gx = -g * PX;
    if (this.holder === p) {
      p.hold += DT; p.dx = p.dz = 0; const mine = p.team === this.user;
      if (p.hold < .8) this.go(p, clamp(p.x + g * 3, -48, 48), p.z, false);
      if (this.buf && mine && p.hold > .3) { const c = this.buf; this.buf = null; return this.release(p, c); }
      if (p.hold > (mine ? 4 : 1.6)) this.release(p, null);
      return;
    }
    if (this.owner === p) { if ((p.held += DT) > .45 && dist(p, b) < 1.4) { const o = this.bestPass(p); if (o && o.v > .5) this.doPass(p, o.r, o.type); else this.release(p, null); } else this.go(p, p.x + g * 2, p.z, false); return; }
    if (p.act === 'dive' && p.actT < .95) { return; } if (this.time - (this.penT ?? -9) < .8) { p.dx = p.dz = 0; return; }
    const sp = hyp(b.vx, b.vz), toward = b.vx * -g > 6;
    if (toward && sp > 9 && !this.owner) {
      const t = (p.x - b.x) / b.vx;
      if (t > 0 && t < 1.6) {
        const f = cloneBall(b); for (let i = 0, n = Math.ceil(t / .02); i < n; i++) stepBall(f, t / n);
        const goalZ = f.z + f.vz * Math.max(0, (gx - f.x) / (f.vx || 1));
        if (Math.abs(goalZ) < 5.2 && f.y < 3.4) {
          const since = this.shot ? this.time - this.shot.t : 1, react = .13 + (95 - p.gk - this.gkBonus(p)) * .0045, dz = f.z - p.z;
          if (since > react) {
            const need = Math.abs(dz);
            if (need > .7 && t < .24 + need * .15) { this.act(p, 'dive', 1.35, Math.sign(dz)); p.diveY = clamp(f.y, .15, 2.3); p.dx = 0; p.dz = 0; p.vz = Math.sign(dz) * clamp(need / Math.max(t, .16) * .45, 1.5, 4.6); p.vx *= .3; return; }
            if (need <= .7 && t < .22 && !p.act) this.act(p, f.y > 1.7 ? 'reach' : 'catch', .5);
            p.dx = 0; p.dz = clamp(dz * 5, -4.3, 4.3); p.shuffle = true; return;
          }
          p.dx = p.dz = 0; return;
        }
      }
    }
    const inBox = q => Math.abs(q.z) < BOX_Z - 1 && q.x * -g > BOX_X + 1;
    let best = 9; for (const q of this.teams[1 - p.team].players) if (!q.off && q.it < best) best = q.it;
    if (!this.owner && !this.holder && inBox({ x: p.ix, z: p.iz }) && p.it < best - .1 && p.it < 2.2 && !(this.shot && sp > 14)) return this.go(p, p.ix, p.iz, true, .3);
    const o = this.owner;
    if (o && o.team !== p.team && inBox(o)) {
      const d = hyp(o.x - gx, o.z); const cover = this.teams[p.team].players.some(q => !q.off && !q.gk && (q.x - o.x) * -g > 0 && dist(q, o) < 7 && Math.abs(q.z - o.z) < 4);
      if (!cover && d < 17) return this.go(p, o.x + (gx - o.x) * .3, o.z * .72, true, 1);
    }
    const d = hyp(b.x - gx, b.z), out = d > 45 ? 9 : clamp(1 + d * .1, 1, 5), a = Math.atan2(b.z, b.x - gx);
    this.go(p, gx + Math.cos(a) * out, clamp(Math.sin(a) * out, -3.2, 3.2), false, 1.2); p.shuffle = d < 40;
  }
  gkBonus(p) { return this.user < 0 ? 0 : p.team !== this.user ? this.level.gk : this.level.help || 0; }
  release(p, c) {
    this.holder = null; p.hold = 0; p.cool = .8; const b = this.ball; b.y = .9; b.x = p.x + Math.cos(p.face) * .6; b.z = p.z + Math.sin(p.face) * .6; this.last = p; this.poss = p.team; this.noOff = false;
    const i = this.input, aim = c && hyp(i.mx, i.mz) > .25 ? Math.atan2(i.mz, i.mx) : null;
    if (!c || c.type === 'pass') { b.y = BALL_R; const o = c ? { r: this.passTarget(p, aim, 38, 0), type: 'ground', v: 1 } : this.bestPass(p); if (o && o.r && o.v > .35) return this.doPass(p, o.r, o.type); }
    const r = this.passTarget(p, aim, 72, .85) || this.nearestMate(p); this.loft(p, r, r.x, r.z, 1.2, 2.2, 0);
  }

  /* ----- on-ball decisions ----- */
  xg(x, z, t) { const gx = this.goalX(t), dx = Math.abs(gx - x), a = Math.atan2(GOAL_W - z, dx) - Math.atan2(-GOAL_W - z, dx), d = hyp(dx, z); return clamp(a * .62 - .03, 0, .8) * (d > 27 ? .45 : 1); }
  threat(x, z, g) { const u = (x * g + PX) / 105, d = hyp(PX - x * g, z); return .04 + u * .26 + u * u * .16 + clamp((30 - d) / 30, 0, 1) * .75; }
  laneOpen(p, tx, tz, v, loft) {
    const dx = tx - p.x, dz = tz - p.z, L = hyp(dx, dz) || 1; let pr = 1;
    for (const q of this.teams[1 - p.team].players) {
      if (q.off) continue; const u = clamp(((q.x - p.x) * dx + (q.z - p.z) * dz) / (L * L), 0, 1.05), s = u * L;
      if (loft && s > 4 && u < .82) continue;
      const lat = hyp(p.x + dx * u - q.x, p.z + dz * u - q.z), reach = .75 + s / v * 5; const m = (lat - reach) / 1;
      pr *= 1 / (1 + Math.exp(-2.4 * m - .5)); if (pr < .02) return .02;
    }
    return pr;
  }
  bestPass(p) {
    const T = this.teams[p.team], g = T.dir; let best = null; const line = this.offLine(T);
    for (const q of T.players) {
      if (q === p || q.off) continue; const d0 = dist(p, q); if (d0 < 5 || d0 > 48 || (q.gk && (p.x * g > -15))) continue;
      const off = q.x * g > line + .2 && !this.noOff;
      const opts = [['ground', q.x + q.vx * d0 / 15, q.z + q.vz * d0 / 15, 15]];
      if (q.run > 0 || (q.d > .7 && this.level4(p).noise < .2)) opts.push(['through', q.x + g * (7 + d0 * .12), q.z * .93, 15]);
      if (d0 > 17) opts.push(['lob', q.x + q.vx, q.z + q.vz, 19]);
      for (const [type, tx, tz, v] of opts) {
        if (Math.abs(tx) > PX - 2 || Math.abs(tz) > PZ - 1) continue; if (type === 'ground' && d0 > 34) continue;
        let pr = this.laneOpen(p, tx, tz, v, type === 'lob'); if (off) pr *= .05; if (type === 'lob') pr *= .45 + (p.pas - 75) * .008; if (type === 'through') pr *= .68 + (p.pas - 75) * .006; if (q.gk) pr *= .55;
        const fa = Math.abs(wrap(Math.atan2(tz - p.z, tx - p.x) - p.face)); if (fa > 2) pr *= .8;
        const v2 = this.threat(tx, tz, g) * pr - (1 - pr) * (.17 + this.threat(tx, tz, -g) * .5) + (tx - p.x) * g * .0052 * pr + this.gauss() * this.level4(p).noise * .28;
        if (!best || v2 > best.raw) best = { raw: v2, v: pr, r: q, type, tx, tz };
      }
    }
    return best;
  }
  pressure(p) { let m = 9; for (const q of this.teams[1 - p.team].players) if (!q.off) m = Math.min(m, dist(p, q)); return clamp(1 - (m - .7) / 3.2, 0, 1); }
  carry(p) {
    if (p === this.ctrl && this.user >= 0) return;
    if (p.wind) return; const g = this.teams[p.team].dir, b = this.ball, lv = this.level4(p); p.held += DT; p.decT -= DT;
    if (p.decT <= 0 && dist(p, b) < 1.35) {
      p.decT = lv.think * (.7 + this.rnd() * .6);
      const press = this.pressure(p), xg = this.xg(p.x, p.z, p.team), gx = this.goalX(p.team);
      const lane = this.laneOpen(p, gx - g * 2, p.z * .15, 25, false), facing = Math.cos(wrap(Math.atan2(-p.z, gx - p.x) - p.face));
      const shotV = xg * (.45 + .55 * lane) * (facing > .1 ? 1 : .3) * (.7 + p.sho / 260) * (1 + this.gauss() * lv.noise);
      const o = this.bestPass(p), passV = o ? o.raw + press * .07 + Math.min(.14, Math.max(0, p.held - .8) * .05) : -1;
      const carryV = .035 + this.threat(p.x + g * 5, p.z * .95, g) * (.97 - press * .4) + (p.dri - 75) * .001;
      if (xg > .085 && shotV > .062 && shotV * 6.5 > Math.max(passV, carryV * .8)) { const far = p.z > 0 ? -1 : 1, az = clamp((this.rnd() < .65 ? far : -far) * (.45 + this.rnd() * .5), -1, 1), pw = .12 + this.rnd() * .45 + (xg < .16 ? .1 : 0), cu = (this.rnd() < .35 ? 1 : 0) * -far * g * 40; return this.wind(p, 'shoot', () => this.doShot(p, az, pw, cu)); }
      if (o && passV > carryV && p.held > .18) return this.wind(p, o.type === 'lob' ? 'kick' : 'pass', () => this.doPass(p, o.r, o.type, o.tx, o.tz));
      if (press > .85 && p.x * g < -28 && (!o || o.v < .45)) return this.wind(p, 'kick', () => this.clear(p));
      if (press > .6 && p.dri > 78 && this.rnd() < .22 && p.skillT <= 0) this.skill(p, p.z > 0 ? -1 : 1);
      // choose a dribbling lane
      const ga = Math.atan2((Math.abs(p.z) > 14 && p.x * g < 34 ? p.z : 0) - p.z, gx - p.x); let bs = -9, ba = ga;
      for (let i = -4; i <= 4; i++) {
        const a = ga + i * .42, ex = p.x + Math.cos(a) * 5, ez = p.z + Math.sin(a) * 5; let s = Math.cos(i * .42) * 1.7 - Math.abs(wrap(a - p.face)) * .3;
        if (Math.abs(ez) > 32.5 || Math.abs(ex) > 51.5) s -= 3;
        for (const q of this.teams[1 - p.team].players) { if (q.off) continue; const d = Math.min(hyp(ex - q.x, ez - q.z), hyp((ex + p.x) / 2 - q.x, (ez + p.z) / 2 - q.z)); if (d < 4) s -= (4 - d) * .42; }
        if (s > bs) { bs = s; ba = a; }
      }
      p.carryA = ba;
    }
    const a = p.carryA ?? (g > 0 ? 0 : Math.PI), sprint = this.pressure(p) < .35, v = this.maxSpeed(p, sprint) * .92;
    p.dx = Math.cos(a) * v; p.dz = Math.sin(a) * v; p.sprint = sprint;
  }
  passTarget(p, aim, maxD, power) {
    const T = this.teams[p.team], a = aim ?? p.face; let best = null, bs = 1e9;
    for (const q of T.players) {
      if (q === p || q.off) continue; const d = dist(p, q); if (d < 2.5 || d > maxD) continue;
      const da = Math.abs(wrap(Math.atan2(q.z + q.vz * .4 - p.z, q.x + q.vx * .4 - p.x) - a)); if (aim != null && da > 1.05) continue;
      const lane = this.laneOpen(p, q.x, q.z, 15, power > .3), want = power ? 12 + power * 38 : 13;
      const s = da * 1.7 + Math.abs(d - want) * .021 + (1 - lane) * .45 + (q.gk ? .5 : 0) + (q.x * T.dir > this.offLine(T) + .3 ? .3 : 0);
      if (s < bs) { bs = s; best = q; }
    }
    return best;
  }

  /* ----- kicks ----- */
  markPass(p, r) {
    const T = this.teams[p.team]; this.pass = { team: p.team, from: p, rec: r, t: this.time }; this.last = p; this.lastKick = p; T.stats.passes++;
    const line = this.offLine(T); this.offs = this.noOff ? [] : T.players.filter(q => q !== p && !q.off && q.x * T.dir > line + .25); this.noOff = false;
    this.owner = null; p.cool = .45; p.held = 0; if (p.team === this.user && !r.gk) this.ctrl = r;
  }
  kickErr(p, tx, tz) { const fa = Math.abs(wrap(Math.atan2(tz - p.z, tx - p.x) - p.face)); return (.012 + (100 - p.pas) * .0011) * (1 + this.pressure(p) * .9 + Math.max(0, fa - 1) * .7 + (1 - p.st) * .4); }
  doPass(p, r, type, tx, tz) {
    const b = this.ball, T = this.teams[p.team], d0 = dist(b, r); if (type === 'lob') { const t = 1 + d0 * .028; return this.loft(p, r, r.x + r.vx * t * .8, r.z + r.vz * t * .8, 1.1, t, 0); }
    if (type === 'through') { if (tx == null) { tx = r.x + T.dir * (7 + d0 * .14) + r.vx * .4; tz = r.z + r.vz * .7; } }
    else { let t = d0 / 14; for (let i = 0; i < 3; i++) { tx = r.x + r.vx * t * .85; tz = r.z + r.vz * t * .85; t = rollPass(hyp(tx - b.x, tz - b.z), 9).t; } }
    tx = clamp(tx, -PX + 1, PX - 1); tz = clamp(tz, -PZ + .8, PZ - .8);
    const d = Math.max(2, hyp(tx - b.x, tz - b.z)), k = rollPass(d, type === 'through' ? 4.2 : 8.2 + d * .07), a = Math.atan2(tz - b.z, tx - b.x) + this.gauss() * this.kickErr(p, tx, tz), v = Math.min(27, k.v * (1 + this.gauss() * .04));
    b.y = BALL_R; b.vx = Math.cos(a) * v; b.vz = Math.sin(a) * v; b.vy = v > 17 ? .9 : 0; spin(b, ROLL0); b.wy = this.gauss() * 6;
    this.act(p, 'pass', .38); this.markPass(p, r); if (type === 'through') { r.run = Math.max(r.run, 1.8); r.runZ = tz; } this.emit('kick', { power: v / 32 });
  }
  loft(p, r, tx, tz, ty, T, curl) {
    const b = this.ball, e = this.kickErr(p, tx, tz) * dist(b, { x: tx, z: tz }) * 1.25; tx += this.gauss() * e; tz += this.gauss() * e; if (b.y < BALL_R) b.y = BALL_R;
    const L = hyp(tx - b.x, tz - b.z) || 1, back = 22, sp = { x: -(tz - b.z) / L * back, y: curl, z: (tx - b.x) / L * back };
    Object.assign(b, solveKick(b, { x: clamp(tx, -PX, PX), y: ty, z: clamp(tz, -PZ, PZ) }, T, sp)); b.wx = sp.x; b.wy = sp.y; b.wz = sp.z;
    this.act(p, 'kick', .5); this.markPass(p, r); this.pass.air = true; this.emit('kick', { power: .55 });
  }
  clear(p) { const g = this.teams[p.team].dir, r = this.passTarget(p, g > 0 ? 0 : Math.PI, 70, .7) || this.nearestMate(p); this.loft(p, r, clamp(p.x + g * 38, -48, 48), clamp(p.z * 1.2 + this.gauss() * 6, -30, 30), .3, 1.9, 0); }
  doShot(p, aimZ, power, curl = 0, kind = 'open') {
    const b = this.ball, gx = this.goalX(p.team), g = this.teams[p.team].dir, dx = gx - b.x, d = hyp(dx, b.z), head = kind === 'head';
    const speed = head ? 13 + power * 4 : 18.5 + power * 9 + (p.sho - 60) * .1;
    const fa = Math.abs(wrap(Math.atan2(-b.z, dx) - p.face)), run = hyp(p.vx, p.vz) / 9;
    const sig = this.level4(p).fin * d * (.05 + (100 - p.sho) * .0024) * (kind === 'penalty' ? .55 : 1 + this.pressure(p) * .55 + run * .35 + Math.max(0, fa - .8) * .6 + (1 - p.st) * .35 + (head ? .7 : 0));
    const ty = clamp(.2 + Math.pow(power, 1.55) * 2.75 + this.gauss() * sig * .62, .11, 7), tz = aimZ * 3.25 + this.gauss() * sig;
    const T = Math.max(.12, d / speed * 1.06), sp = { x: 0, y: curl, z: g * (6 - power * 26) };
    if (!head && b.y < .2) b.y = BALL_R + .02;
    Object.assign(b, solveKick(b, { x: gx, y: ty, z: tz }, T, sp)); b.wx = sp.x; b.wy = sp.y; b.wz = sp.z;
    this.owner = null; p.cool = .5; p.held = 0; this.last = p; this.lastKick = p; this.pass = null; this.offs = []; this.noOff = false;
    this.act(p, head ? 'head' : 'shoot', head ? .5 : .62); this.shot = { p, team: p.team, t: this.time, target: Math.abs(tz) < GOAL_W && ty < GOAL_H, curlT: .5 };
    this.teams[p.team].stats.shots++; if (this.shot.target) this.teams[p.team].stats.target++; this.emit('kick', { power: speed / 30, shot: true, d });
  }
  // finta di corpo, doppio passo o giravolta; con la levetta all'indietro tira la palla con la suola e si gira
  skill(p, side, back = false) {
    if (p.skillT > 0 || p.en < .15 || p.wind) return; const r = this.rnd(), k = back ? 'drag' : r < .36 ? 'skill' : r < .72 ? 'stepover' : 'roulette'; p.skillT = 1.5; p.en -= .12; this.act(p, k, { skill: .42, stepover: .5, roulette: .6, drag: .5 }[k], side); const a = p.face + side * (back ? 2.5 : .95), v = back ? 4.4 : 6.2 + p.dri * .012;
    p.burst = { x: Math.cos(a) * v, z: Math.sin(a) * v, n: 7 }; if (this.owner === p) { const b = this.ball; b.vx = Math.cos(a) * (v + .8); b.vz = Math.sin(a) * (v + .8); p.touchT = .3; p.lastDir = a; } this.emit('skill');
    for (const q of this.teams[1 - p.team].players) if (!q.off && dist(q, p) < 2.6 && this.rnd() < .35 + (p.dri - q.def) * .012) { q.cool = Math.max(q.cool, .55); q.stun = .4; }
  }

  /* ----- challenges ----- */
  tryTackle(p, o, lv) { if (p.tackT > 0 || p.act || p.cool > 0 || dist(p, this.ball) > 1.75) return; const behind = this.behind(p, o); if (this.rnd() < DT * 1.7 * lv.tackle * (behind ? .3 : 1)) this.tackle(p, dist(p, this.ball) > 1.5 && this.rnd() < .3); }
  behind(p, o) { return Math.cos(wrap(Math.atan2(p.z - o.z, p.x - o.x) - o.face)) < -.45; }
  tackle(p, slide) {
    if (p.tackT > 0 || p.act === 'slide' || p.act === 'fall') return;
    const b = this.ball, o = this.owner, a = Math.atan2(b.z - p.z, b.x - p.x), reach = slide ? 2.7 : 1.7; p.tackT = slide ? 1.6 : .85; p.face = a;
    if (slide) { this.act(p, 'slide', 1.05); const v = Math.max(6.5, hyp(p.vx, p.vz)); p.vx = Math.cos(a) * v; p.vz = Math.sin(a) * v; } else { this.act(p, 'tackle', .4); p.vx += Math.cos(a) * 1.8; p.vz += Math.sin(a) * 1.8; }
    if (!o || o.team === p.team) return; const d = dist(p, b); if (d > reach) return;
    const behind = this.behind(p, o), sep = dist(o, b);
    const pr = clamp(.44 + (p.def - o.dri) * .011 + (sep - .7) * .35 - (behind ? .28 : 0) - (o.skillT > 1.05 ? .4 : 0) + (slide ? .08 : 0) - (o.phy - p.phy) * .003, .08, .92);
    if (this.rnd() < pr) { // clean
      const k = slide ? 7 : 4.5, aa = a + this.gauss() * .5; b.vx = Math.cos(aa) * k; b.vz = Math.sin(aa) * k; b.vy = slide ? .8 : 0; this.owner = null; this.last = p; o.cool = .7; p.cool = slide ? .5 : .08; o.stun = .3; p.rating += .12; if (slide) this.act(o, 'stumble', .6); else this.act(o, 'lose', .45); this.emit('tackle'); return;
    }
    const fp = (slide ? .5 : .16) + (behind ? .3 : 0); if (this.rnd() < fp && dist(p, o) < (slide ? 2.6 : 1.6)) return this.foul(p, o, slide, behind); p.cool = .5; p.stun = .35;
  }
  foul(p, o, slide, behind) {
    this.act(o, 'fall', 1.5); o.vx *= .5; o.vz *= .5; this.teams[p.team].stats.fouls++; const g = this.teams[o.team].dir, bx = clamp(o.x, -PX + .5, PX - .5), bz = clamp(o.z, -PZ + .5, PZ - .5);
    const pen = bx * g > BOX_X && Math.abs(bz) < BOX_Z; this.emit('whistle', { kind: 'foul' }); this.emit('foul', { by: p.n, on: o.n, pen, team: p.team });
    const last = bx * g > 25 && !this.teams[p.team].players.some(q => !q.off && !q.gk && q !== p && q.x * g > bx * g); const r = this.rnd();
    if ((last && r < .55) || (slide && behind && r < .14)) this.card(p, 'red'); else if (r < (slide ? .42 : .14) + (behind ? .15 : 0)) this.card(p, 'yellow');
    this.dead(pen ? 'penalty' : 'freekick', o.team, pen ? g * 41.5 : bx, pen ? 0 : bz, 1.7);
  }
  card(p, c) {
    if (c === 'yellow') { p.yellow++; if (p.yellow > 1) c = 'red'; } this.cards.push({ p: p.ref, team: p.team, c, min: Math.ceil(this.minute()) }); this.stop += 2; p.rating -= c === 'red' ? 2 : .4;
    if (c === 'red') { if (p.gk) c = 'yellow'; else { p.off = true; p.x = 0; p.z = 60; this._allN = -1; if (this.ctrl === p) this.ctrl = null; } } this.emit('card', { card: c, n: p.n, team: p.team, second: p.yellow > 1 });
  }

  /* ----- user control ----- */
  pickCtrl(force, manual) {
    if (this.user < 0) return; const T = this.teams[this.user], b = this.ball; if (this.owner && this.owner.team === this.user) return;
    if (manual) this.switchT = 1.1; const o = this.owner, g = T.dir;
    const c = T.players.filter(p => !p.off && !p.gk && (!manual || p !== this.ctrl)), sc = p => (o ? dist(p, o) : p.it * 6) + ((p.x - b.x) * g > 1 ? 6 : 0); this.ctrl = c.reduce((a, p) => sc(p) < sc(a) ? p : a);
  }
  userSteer() {
    if (this.user < 0) return; const i = this.input, T = this.teams[this.user], b = this.ball; this.switchT -= DT;
    if (this.owner && this.owner.team === this.user) { if (!this.owner.gk) this.ctrl = this.owner; }
    else if (this.state === 'play' && !this.holder) {
      if (!this.ctrl || this.ctrl.off) this.pickCtrl(true);
      else if (this.pass && this.pass.team === this.user) { if (T.chaser && T.chaser.it < this.ctrl.it - .5) this.ctrl = T.chaser; }
      else if (this.switchT <= 0 && this.tick % 10 === 0) { const c = this.owner ? T.press : T.chaser; if (c && c !== this.ctrl && (this.owner ? dist(c, b) + 5 < dist(this.ctrl, b) : c.it + .35 < this.ctrl.it)) { this.ctrl = c; this.switchT = .5; } }
    }
    const p = this.ctrl; if (!p || p.off || p.gk || this.state !== 'play') return; const m = Math.min(1, hyp(i.mx, i.mz));
    const own = this.owner === p; p.sprint = false;
    if (m > .15) {
      const v = this.maxSpeed(p, i.sprint) * (i.sprint ? 1 : Math.max(.35, m)) * (own ? .94 : 1); p.dx = i.mx / m * v; p.dz = i.mz / m * v; p.sprint = i.sprint;
      // a light pull towards an arriving ball so receiving feels natural
      if (!this.owner && this.pass && this.pass.rec === p && p.it < 1.4) { const dx = p.ix - p.x, dz = p.iz - p.z, d = hyp(dx, dz); if (d > .3) { const w = .55, vv = this.maxSpeed(p, true) * Math.min(1, d); p.dx = p.dx * (1 - w) + dx / d * vv * w; p.dz = p.dz * (1 - w) + dz / d * vv * w; } }
    } else if (own) { p.dx = p.vx * .5; p.dz = p.vz * .5; }
    if (own) p.held += DT;
    const c = this.buf; if (!c || own && p.wind) return; const aim = m > .2 ? Math.atan2(i.mz, i.mx) : null;
    if (c.type === 'tackle' || c.type === 'slide') { this.buf = null; if (!own) this.tackle(p, c.type === 'slide'); return; }
    if (c.type === 'skill') { this.buf = null; const da = aim != null ? wrap(aim - p.face) : 0; if (own) this.skill(p, c.side || (Math.abs(da) > .25 ? Math.sign(da) : (this.tick & 1 ? 1 : -1)), !c.side && Math.abs(da) > 2); return; }
    if (own && dist(p, b) < 1.5 && b.y < 1) { this.buf = null; const I = { ...i }; this.wind(p, c.type === 'shoot' ? 'shoot' : c.type.startsWith('lob') ? 'kick' : 'pass', () => { const now = this.input; this.input = I; this.userKick(p, c, aim, m); this.input = now; }); }
  }
  userKick(p, c, aim, m) {
    const i = this.input, g = this.teams[p.team].dir;
    if (c.type === 'shoot') { const az = m > .2 ? clamp(i.mz * 1.2, -1, 1) : (p.z > 0 ? -.6 : .6); return this.doShot(p, az, c.power, 0); }
    const r = this.passTarget(p, aim, c.type === 'pass' ? 42 : 60, c.type === 'lob' ? c.power : c.power * .8);
    if (!r) { const a = aim ?? p.face, d = 14 + c.power * 20; const f = this.nearestMate(p); const tx = clamp(p.x + Math.cos(a) * d, -50, 50), tz = clamp(p.z + Math.sin(a) * d, -32, 32); return c.type === 'lob' ? this.loft(p, f, tx, tz, .4, 1.2 + d * .02, 0) : this.doPass(p, f, 'through', tx, tz); }
    if (c.type === 'lobthrough') { const t = 1.05 + dist(p, r) * .024; return this.loft(p, r, r.x + g * (8 + dist(p, r) * .1) + r.vx * t * .3, r.z * .95 + r.vz * t * .4, .4, t, 0); }
    if (c.type === 'lob') { const cross = p.x * g > 28 && Math.abs(p.z) > 12; if (cross) return this.loft(p, r, r.x + r.vx * .9, r.z + r.vz * .9, 1.75, 1.05 + dist(p, r) * .012, -Math.sign(p.z) * g * 30); return this.doPass(p, r, 'lob'); }
    this.doPass(p, r, c.type === 'through' ? 'through' : 'ground');
  }

  /* ----- movement ----- */
  motion() {
    const A = this.all(), b = this.ball;
    for (const p of A) {
      p.cool -= DT; p.tackT -= DT; p.skillT -= DT; p.touchT -= DT; if (p.stun > 0) p.stun -= DT;
      if (p.act) { p.actT += DT; if (p.actT > p.actD) p.act = null; }
      const lock = p.act === 'dive' && p.actT < .95 || p.act === 'slide' || p.act === 'fall', sp = hyp(p.vx, p.vz);
      if (p.wind && this.owner !== p) { p.wind = null; if (p.actT < 0) p.act = null; }
      if (p.burst && !lock) { const q = p.burst; p.vx += (q.x - p.vx) / q.n; p.vz += (q.z - p.vz) / q.n; if (--q.n <= 0) p.burst = null; p.face = wrap(p.face + clamp(wrap(Math.atan2(p.vz, p.vx) - p.face), -9 * DT, 9 * DT)); }
      else if (lock) { const f = 1 - (p.act === 'dive' ? 1.6 : 2.6) * DT; p.vx *= f; p.vz *= f; }
      else {
        let dx = p.dx, dz = p.dz; if (p.stun > 0 || p.act === 'stumble' || p.act === 'dive') { dx *= .3; dz *= .3; }
        const ex = dx - p.vx, ez = dz - p.vz, e = hyp(ex, ez);
        // momentum: quick from a standstill, laboured at full speed, sharper braking than turning
        const along = sp > .5 ? (ex * p.vx + ez * p.vz) / (e * sp + 1e-6) : 1, agil = .8 + p.dri * .0025 + p.pac * .001;
        const acc = (sp < .5 ? 9.5 : along > .3 ? 8.6 - sp * .72 : 12.5 - sp * .55) * agil * (.8 + .2 * p.st);
        const n = Math.min(1, Math.max(2.2, acc) * DT / (e + 1e-6)); p.vx += ex * n; p.vz += ez * n;
        const nv = hyp(p.vx, p.vz); let want = nv > 1.2 && !p.shuffle ? Math.atan2(p.vz, p.vx) : Math.atan2(b.z - p.z, b.x - p.x);
        if (this.state === 'set' && p === this.set.taker) want = this.set.go && dist(p, b) > .4 ? Math.atan2(b.z - p.z, b.x - p.x) : p.face; if (this.state !== 'goal' || nv > 1) p.face = wrap(p.face + clamp(wrap(want - p.face), -11 * DT, 11 * DT)); p.shuffle = false;
      }
      p.x = clamp(p.x + p.vx * DT, -PX - 3, PX + 3); p.z = clamp(p.z + p.vz * DT, -PZ - 3, PZ + 3);
      const s2 = hyp(p.vx, p.vz), k = 150 / this.half;
      p.st = clamp(p.st - (s2 > 6.6 ? .0046 : s2 > 3.5 ? .0016 : .0004) * k * DT * (1.45 - p.phy * .006), .15, 1); p.en = clamp(p.en + (s2 > 6.6 ? -.1 : .075) * DT, 0, 1);
    }
    for (let i = 0; i < A.length; i++) for (let j = i + 1; j < A.length; j++) {
      const p = A[i], q = A[j], dx = q.x - p.x, dz = q.z - p.z; if (dx > .8 || dx < -.8 || dz > .8 || dz < -.8) continue; const d = hyp(dx, dz) || .01; if (d >= .74 || p.act === 'fall' || q.act === 'fall') continue;
      const o = (.74 - d) * .5, w = clamp(.5 + (p.phy - q.phy) * .008, .2, .8), nx = dx / d, nz = dz / d; p.x -= nx * o * 2 * (1 - w); p.z -= nz * o * 2 * (1 - w); q.x += nx * o * 2 * w; q.z += nz * o * 2 * w;
      const rv = (q.vx - p.vx) * nx + (q.vz - p.vz) * nz; if (rv < 0) { p.vx += nx * rv * (1 - w); p.vz += nz * rv * (1 - w); q.vx -= nx * rv * w; q.vz -= nz * rv * w; }
    }
    const r = this.ref, tx = b.x * .85 - 7, tz = b.z * .5 + (b.z > 0 ? -9 : 9), rx = tx - r.x, rz = tz - r.z, rd = hyp(rx, rz), rv = Math.min(6.2, rd * .8); r.vx += ((rd > 1.5 ? rx / rd * rv : 0) - r.vx) * .06; r.vz += ((rd > 1.5 ? rz / rd * rv : 0) - r.vz) * .06; r.x += r.vx * DT; r.z += r.vz * DT; { const w = hyp(r.vx, r.vz) > 1 ? Math.atan2(r.vz, r.vx) : Math.atan2(b.z - r.z, b.x - r.x), q = Math.atan2(Math.sin(w - r.face), Math.cos(w - r.face)); r.face += Math.max(-.16, Math.min(.16, q * .2)); }
  }

  /* ----- ball and players ----- */
  gain(p) {
    if (this.checkOffside(p)) return false;
    if (this.pass && this.pass.team === p.team && this.pass.from !== p) { this.teams[p.team].stats.done++; this.pass.from.rating += .015; p.assist = this.pass.from; p.assistT = this.time; }
    if (this.shot && this.shot.team !== p.team) this.shot = null;
    this.owner = p; this.last = p; this.pass = null; this.poss = p.team; p.held = 0; p.touchT = 0; p.decT = (p.team === this.user ? .1 : this.level4(p).think * .9 + this.rnd() * .35); p.lastDir = p.face; return true;
  }
  checkOffside(p) {
    if (!this.pass || this.pass.team !== p.team || !this.offs || !this.offs.includes(p)) { if (this.last !== p) this.offs = []; return false; }
    this.offs = []; this.teams[p.team].stats.offsides++; this.emit('whistle', { kind: 'offside' }); this.emit('offside', { n: p.n, team: p.team }); this.dead('freekick', 1 - p.team, clamp(p.x, -PX + 6, PX - 6), p.z, 1.4); return true;
  }
  contacts() {
    const b = this.ball, A = this.all();
    if (this.holder) { const h = this.holder, u = h.act === 'dive' ? sm(.12, .32, h.actT) * (1 - sm(.85, 1.25, h.actT)) : 0; Object.assign(b, { x: h.x + Math.cos(h.face) * .42, z: h.z + Math.sin(h.face) * .42 + u * .8 * h.actS, y: 1.15 - .85 * u * sm(.3, .62, h.actT), vx: 0, vy: 0, vz: 0 }); return; }
    const sp = hyp(b.vx, b.vy, b.vz), o = this.owner;
    // keepers use their hands
    for (const T of this.teams) {
      const k = this.keeper(T.i); if (!k || k.cool > 0 || o === k) continue; const g = T.dir; if (k.x * -g < BOX_X - .5 || Math.abs(k.z) > BOX_Z) continue;
      const rx = (b.x - k.x) * g, lat = b.z - k.z, al = Math.abs(lat), coming = b.vx * -g > 5;
      if (coming && sp > 9) {
        if (rx > .55 || rx < -.6 || k.savedShot === this.shotKey()) continue; const div = k.act === 'dive' && k.actT < .95 && Math.sign(lat) === k.actS ? Math.min(1, k.actT / .3) * (1.3 + k.gk * .004) : 0, reach = .72 + div;
        if (al < reach && b.y < 2.55 + (div ? 0 : .1)) {
          k.savedShot = this.shotKey(); const pr = clamp(.95 - (al / reach) ** 2 * .5 - Math.max(0, sp - 21) * .016 - (b.y > 1.9 ? .08 : 0) + (k.gk + this.gkBonus(k) - 78) * .011, .2, .98) * (this.time - (this.penT ?? -9) < .8 && al > .5 ? .6 : 1);
          if (this.rnd() < pr) {
            if (this.shot) { T.stats.saves++; k.rating += .3; this.emit('save', { n: k.n, team: T.i, big: al > 1.1 || sp > 23 }); if (!this.shot.target) { this.teams[1 - T.i].stats.target++; } }
            if (sp < 21 && al < 1 && this.rnd() < .75) this.catchBall(k); else { b.vx = g * (2 + this.rnd() * 3.5); b.vz = (Math.sign(lat) || 1) * (5 + this.rnd() * 5); b.vy = 1.5 + this.rnd() * 3; b.wy = 0; this.last = k; k.cool = .55; this.shot = null; this.pass = null; this.poss = T.i; }
            return;
          }
        }
      } else if (dist(k, b) < 1.05 && b.y < 2.4 && k.act !== 'fall') {
        if (o && o.team !== T.i) { if (dist(o, b) < .75 && this.rnd() > .09) continue; o.cool = .6; }
        if (o && o.team === T.i) continue; if (this.lastKick && this.lastKick.team === T.i && this.pass && this.pass.team === T.i && !this.pass.air) { if (this.gain(k)) this.owner = k; return; } this.catchBall(k); return;
      }
    }
    if (o) {
      const d = dist(o, b);
      if (d > 2.9 || b.y > 1.6 || o.act === 'fall') { this.owner = null; }
      else {
        // nicking the ball off a loose touch
        for (const q of this.teams[1 - o.team].players) if (!q.off && !q.gk && q.cool <= 0 && !(q.stun > 0) && !q.act) { const dq = dist(q, b); if (dq < .68 && dq < d - .22 && this.rnd() < .16 + (q.def - o.dri) * .003) { o.cool = .5; o.stun = .2; this.act(o, 'lose', .45); this.gain(q); q.rating += .08; this.emit('touch'); return; } }
        this.dribble(o, d); return;
      }
    }
    // loose ball: closest reachable player
    let c = null, cd = .82; for (const p of A) { if (p.cool > 0 || p.act === 'fall' || p.act === 'slide' && p.actT > .5 || b.y > 2.35 || p.gk && this.inHands(p)) continue; const d = dist(p, b), rr = b.y > 1.2 ? .75 : p.gk ? .7 : .82; if (d < rr && d < cd) { cd = d; c = p; } }
    if (!c) return; if (this.shot && this.shot.team === c.team && sp > 14) return; // team mates get out of the way
    const T = this.teams[c.team], rel = hyp(b.vx - c.vx, b.vz - c.vz), mine = c === this.ctrl && c.team === this.user, cmd = mine ? this.buf : null;
    if (sp > 17 && this.lastKick && this.lastKick.team !== c.team) { c.cool = .35; if (cd < .5 && this.rnd() < .62) { b.vx = -b.vx * .18 + this.gauss() * 5; b.vz = b.vz * .3 + this.gauss() * 5; b.vy = this.rnd() * 4; b.wy = 0; this.last = c; this.pass = null; if (this.shot) { this.shot = null; c.rating += .1; } this.emit('block'); } return; }
    const g = T.dir, gd = hyp(this.goalX(c.team) - c.x, c.z);
    if (b.y > 1.25) {
      // let a friendly ball drop to feet when there is time
      if (this.pass && this.pass.team === c.team && !cmd && gd > 15 && this.pressure(c) < .72) return;
      return this.header(c, cmd, gd);
    }
    if (cmd && ['shoot', 'pass', 'through', 'lob', 'lobthrough'].includes(cmd.type) && b.y < 1.1) { // first-time ball
      if (this.checkOffside(c)) return; this.buf = null; const i = this.input, m = hyp(i.mx, i.mz); this.last = c; if (this.pass) this.teams[c.team].stats.done++; if (cmd.type === 'shoot' && this.pass) { c.assist = this.pass.from; c.assistT = this.time; } this.userKick(c, cmd, m > .2 ? Math.atan2(i.mz, i.mx) : null, m); return;
    }
    if (!mine && gd < 15 && sp > 5 && this.pass && this.pass.team === c.team && this.xg(c.x, c.z, c.team) > .2 && this.rnd() < .7) { if (this.checkOffside(c)) return; c.assist = this.pass.from; c.assistT = this.time; T.stats.done++; return this.doShot(c, (c.z > 0 ? -1 : 1) * (.3 + this.rnd() * .6), .1 + this.rnd() * .35); }
    const diff = .05 + Math.max(0, rel - 7) / 26 + b.y * .16 + this.pressure(c) * .08;
    if (this.rnd() < diff * (1.32 - c.dri * .0105)) { if (this.checkOffside(c)) return; const a = Math.atan2(b.vz, b.vx) + this.gauss() * .9; b.vx = c.vx * .7 + Math.cos(a) * rel * .3; b.vz = c.vz * .7 + Math.sin(a) * rel * .3; b.vy = .6 + this.rnd(); c.cool = .32; this.last = c; if (this.pass) { this.pass = null; } this.emit('touch'); return; }
    if (this.gain(c)) { b.vx = c.vx + (b.vx - c.vx) * .12; b.vz = c.vz + (b.vz - c.vz) * .12; b.vy = Math.min(0, b.vy) * .2; b.wx = b.wy = b.wz = 0; if (rel > 4.5 && b.y < .6 && !c.act) this.act(c, 'trap', .34); this.emit('touch'); }
  }
  inHands(p) { return p.x * -this.teams[p.team].dir > BOX_X - .5 && Math.abs(p.z) < BOX_Z && hyp(this.ball.vx, this.ball.vz) > 9; }
  shotKey() { return this.shot ? this.shot.t : this.lastKick ? this.lastKick.id + (this.pass ? this.pass.t : 0) : 0; }
  catchBall(k) { this.holder = k; this.owner = null; k.hold = 0; k.vx *= .2; k.vz *= .2; this.last = k; this.shot = null; this.pass = null; this.offs = []; this.poss = k.team; if (!k.act) this.act(k, 'catch', .4); this.emit('catch'); }
  dribble(p, d) {
    const b = this.ball, v = hyp(p.dx, p.dz), sp = hyp(p.vx, p.vz), a = v > .6 ? Math.atan2(p.dz, p.dx) : p.face, turn = Math.abs(wrap(a - p.lastDir));
    if (b.y > .5 || p.wind) return; if (d > 1.05 || (p.touchT > 0 && !(turn > .45 && p.touchT < .22))) return;
    const fast = p.sprint && sp > 5.5, T = fast ? .5 : .32, q = 1 - p.dri / 100, lead = v < .8 ? .42 : fast ? 1 + q * 1.4 : .52 + sp * .05, e = this.gauss() * (.05 + q * .55) * (fast ? 1.5 : .8) * (1 + (1 - p.st) * .5);
    const mx = p.vx * .55 + p.dx * .45, mz = p.vz * .55 + p.dz * .45, aa = a + e * .5; let tx = p.x + mx * T + Math.cos(aa) * lead * (1 + e * .5), tz = p.z + mz * T + Math.sin(aa) * lead * (1 + e * .5);
    // never carry it into our own net: hook the ball away along the line
    const own = -this.teams[p.team].dir; if (tx * own > PX - 1.1 && Math.abs(tz) < GOAL_W + 1.5) { tx = own * (PX - 1.1); tz += Math.sign(tz || 1) * .5; }
    b.vx = (tx - b.x) / T; b.vz = (tz - b.z) / T; const s = hyp(b.vx, b.vz), mxs = sp + 4.5; if (s > mxs) { b.vx *= mxs / s; b.vz *= mxs / s; }
    // il tocco parte più svelto e l'erba lo frena: la palla scappa avanti e il giocatore la raggiunge
    const u = Math.min(s, mxs), ts = Math.min(T, .8 * u / (SLIP * SKID)), more = SKID * ts * (1 - ts / (2 * T)) / (u + .01); b.vx *= 1 + more; b.vz *= 1 + more; b.vy = 0; b.wy = 0; spin(b, .2); p.touchT = T; p.lastDir = a; p.foot = -(p.foot || 1); if (v > 1) this.emit('dribble');
  }
  header(p, cmd, gd) {
    const b = this.ball, T = this.teams[p.team], g = T.dir; if (this.checkOffside(p)) return;
    // aerial duel
    const rival = this.teams[1 - p.team].players.find(q => !q.off && q.cool <= 0 && dist(q, b) < 1); if (rival && this.rnd() > .5 + (p.phy - rival.phy) * .012) { rival.cool = Math.max(rival.cool, 0); p.cool = .5; this.act(p, 'head', .5); if (!rival.gk) p = rival; else return; return this.header2(p, null, hyp(this.goalX(p.team) - p.x, p.z)); } this.header2(p, cmd, gd);
  }
  header2(p, cmd, gd) {
    const b = this.ball, T = this.teams[p.team], g = T.dir, was = this.pass && this.pass.team === p.team ? this.pass.from : null; if (was && this.offs && this.offs.includes(p)) { this.checkOffside(p); return; }
    if (cmd) this.buf = null; if (was) { T.stats.done++; p.assist = was; p.assistT = this.time; }
    if (cmd ? cmd.type === 'shoot' : gd < 13 && this.rnd() < .9) return this.doShot(p, clamp(this.gauss() * .7, -1, 1), .08 + this.rnd() * .3, 0, 'head');
    this.poss = p.team;
    if (b.y < 1.95 && !cmd && gd > 13 && (this.pressure(p) < .7 || b.y < 1.5)) { this.act(p, 'chest', .4); if (this.gain(p)) { b.vx = p.vx * .9 + Math.cos(p.face) * .8; b.vz = p.vz * .9 + Math.sin(p.face) * .8; b.vy = -1.5; } return; }
    this.act(p, 'head', .5); const r = cmd || p.x * g > -20 ? this.passTarget(p, null, 20, 0) : null, d = r ? dist(p, r) : 17, a = r ? Math.atan2(r.z - p.z, r.x - p.x) : Math.atan2(p.z * .5, g * 20), tt = .5 + d * .035;
    Object.assign(b, solveKick(b, { x: b.x + Math.cos(a) * d + this.gauss(), y: .2, z: b.z + Math.sin(a) * d + this.gauss() }, tt, { x: 0, y: 0, z: 0 })); b.wx = b.wy = b.wz = 0; if (r) this.markPass(p, r); else { this.last = p; this.lastKick = p; this.pass = null; this.shot = null; this.offs = []; } p.cool = .5; this.emit('kick', { power: .25 });
  }
  moveBall() {
    const b = this.ball; if (this.holder) return;
    if (this.shot && this.shot.team === this.user && (this.shot.curlT -= DT) > 0) { const h = hyp(b.vx, b.vz) || 1, i = this.input, side = (i.mx * -b.vz + i.mz * b.vx) / h; b.wy += -side * 95 * DT; } // aftertouch
    const n = 4, dt = DT / n;
    for (let i = 0; i < n; i++) {
      const px = b.x, py = b.y, pz = b.z, k = stepBall(b, dt); if (k > 1.5) this.emit('bounce', { v: k });
      // woodwork
      for (const s of [-1, 1]) if (Math.abs(b.x - s * PX) < .35) {
        for (const q of [-1, 1]) { const dx = b.x - s * PX, dz = b.z - q * (GOAL_W + .06), d = hyp(dx, dz); if (d < .17 && b.y < GOAL_H + .1) this.wood(dx / d, 0, dz / d, .17 - d); }
        const dx = b.x - s * PX, dy = b.y - (GOAL_H + .06), d = hyp(dx, dy); if (d < .17 && Math.abs(b.z) < GOAL_W + .1) this.wood(dx / d, dy / d, 0, .17 - d);
      }
      const s = Math.sign(b.x);
      if (this.netted) { // caught by the net
        const X = Math.abs(b.x) - PX, Z = Math.abs(b.z), q = Math.sign(b.z) || 1; let hold = 0;
        if (X > 1.7) { b.vx = s * this.net(X - 1.7, b.vx * s, dt); hold = 1; } if (Z > GOAL_W - .3) { b.vz = q * this.net(Z - GOAL_W + .3, b.vz * q, dt); hold = 1; } if (b.y > GOAL_H - .3) { b.vy = this.net(b.y - GOAL_H + .3, b.vy, dt); hold = 1; }
        if (hold) { const f = 1 - 3.5 * dt; b.vx *= f; b.vz *= f; b.vy *= f; b.wx *= f; b.wy *= f; b.wz *= f; }
        if (X > 2.25) { b.x = s * (PX + 2.25); b.vx = Math.min(0, b.vx * s) * s; } if (Z > GOAL_W + .1) { b.z = q * (GOAL_W + .1); b.vz = Math.min(0, b.vz * q) * q; } if (X < .15) { b.x = s * (PX + .15); b.vx = s * Math.max(.2, Math.abs(b.vx) * .3); } continue;
      }
      if (this.state === 'play') {
        if (Math.abs(b.x) > PX + BALL_R) { if (Math.abs(b.z) < GOAL_W && b.y < GOAL_H) { this.goal(s); continue; } return this.outEnd(s); }
        if (Math.abs(b.z) > PZ + BALL_R) return this.outSide();
      } else if (Math.abs(b.x) > PX && Math.abs(b.x) < PX + 2.1 && Math.abs(b.z) < GOAL_W + BALL_R && b.y < GOAL_H + BALL_R) { // rete toccata da fuori: di lato, da dietro, sul tetto; da davanti entra
        if (Math.abs(pz) >= GOAL_W + BALL_R - .02) { const q = Math.sign(b.z); b.z = q * (GOAL_W + BALL_R); b.vz *= -.15; b.vx *= .55; } else if (Math.abs(px) >= PX + 2.08) { b.x = s * (PX + 2.1); b.vx *= -.12; b.vz *= .6; } else if (py >= GOAL_H + BALL_R - .02) { b.y = GOAL_H + BALL_R; b.vy = Math.abs(b.vy) > 1.2 ? b.vy * -.2 : 0; b.vx += s * 3 * dt; b.vz *= .99; } else if (Math.abs(px) <= PX + .02) this.netted = true;
      }
      if (Math.abs(b.x) > PX + 6.5) { b.x = s * (PX + 6.5); b.vx *= -.35; } if (Math.abs(b.z) > PZ + 5) { b.z = Math.sign(b.z) * (PZ + 5); b.vz *= -.35; }
    }
  }
  wood(nx, ny, nz, pen) { const b = this.ball; b.x += nx * pen; b.y += ny * pen; b.z += nz * pen; const v = b.vx * nx + b.vy * ny + b.vz * nz; if (v < 0) { const e = clamp(.8 + v * .008, .55, .8); b.vx -= (1 + e) * v * nx; b.vy -= (1 + e) * v * ny; b.vz -= (1 + e) * v * nz; rub(b, nx, ny, nz, .25 * (1 + e) * -v); if (-v > 3) this.emit('post', { v: -v }); this.stop += .1; } }
  // la rete cede e trattiene: p = quanto è entrata nella maglia, v = velocità verso fuori
  net(p, v, dt) { return v - (Math.max(0, v) * Math.abs(v) * 4.5 + v * 6 + p * 34) * dt; }
  goal(side) {
    if (this.so) { this.netted = true; this.emit('net'); return this.soKick(true); }
    const team = this.teams[0].dir === side ? 0 : 1, T = this.teams[team], b = this.ball; this.netted = true; let who = this.last, own = false;
    if (who && who.team !== team) { if (this.lastKick && this.lastKick.team === team) who = this.lastKick; else own = true; }
    T.score++; this.conceded = 1 - team; this.scorer = who; this.scoreTeam = team; const as = !own && who && who.assist && this.time - who.assistT < 9 && who.assist !== who ? who.assist : null; if (who) who.rating += own ? -1 : 1.1; if (as) as.rating += .6;
    if (this.shot && !this.shot.target) T.stats.target++;
    const g = { team, p: who && who.ref, n: who ? who.n : '', own, assist: as && as.ref, an: as && as.n, min: Math.max(1, Math.ceil(this.minute())), speed: Math.round(hyp(b.vx, b.vz) * 3.6) }; this.goals.push(g); this.stop += 3; this.state = 'goal'; this.goalT = 0; this.owner = this.holder = null; this.shot = null; this.pass = null; this.emit('goal', g); this.emit('whistle', { kind: 'goal' });
  }
  celebrate() {
    const g = this.teams[this.scoreTeam].dir, s = this.scorer && this.scorer.team === this.scoreTeam ? this.scorer : this.teams[this.scoreTeam].players[9], cz = (this.cz ??= s.z >= 0 ? 1 : -1);
    for (const p of this.all()) {
      p.sprint = false; if (p === s) { this.go(p, g * 47, cz * 31, true, 3); if (this.goalT > .4 && !p.act) this.act(p, 'celebrate', 9); }
      else if (p.team === this.scoreTeam && !p.gk) { const a = p.k * .9; if (this.goalT > .5) this.go(p, s.x + Math.cos(a) * 1.7, s.z + Math.sin(a) * 1.7, dist(p, s) > 6, 2); if (dist(p, s) < 3.5 && !p.act) this.act(p, 'celebrate', 6); } else { p.dx = p.dz = 0; if (!p.act && p.team !== this.scoreTeam && this.goalT > .8) this.act(p, 'sad', 9); }
    }
  }
  outEnd(s) {
    const b = this.ball, att = this.teams[0].dir === s ? 0 : 1, lt = this.last ? this.last.team : att; if (this.shot && this.shot.team === att) this.emit('miss', { n: this.shot.p.n, close: Math.abs(b.z) < 5.5 && b.y < 3.8 });
    if (lt === att) this.dead('goalkick', 1 - att, s * 47, b.z > 0 ? 5 : -5, 1.2); else this.dead('corner', att, s * (PX - .3), Math.sign(b.z || 1) * (PZ - .3), 1.2);
  }
  outSide() { const b = this.ball; this.dead('throwin', 1 - (this.last ? this.last.team : 0), clamp(b.x, -PX + 1, PX - 1), Math.sign(b.z) * (PZ + .05), .9); }
  kickoffAfterGoal() { this.setPiece('kickoff', this.conceded, 0, 0); }
}
const _sp = Sim.prototype.setPiece; Sim.prototype.setPiece = function (...a) { this.netted = false; this.cz = undefined; this.wall = []; return _sp.apply(this, a); };
