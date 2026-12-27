// Runs one match: input, fixed-step loop, HUD, replays and match panels.
import { Sim, DT, PX } from './sim.js';
import { View, capture, SNAP, colDist, lum, defaultLook } from './view.js';
import * as A from './audio.js';
const $ = s => document.querySelector(s), clamp = (v, a, b) => v < a ? a : v > b ? b : v;
export const rotated = () => document.documentElement.classList.contains('rot');
export const local = e => rotated() ? { x: e.clientY, y: innerWidth - e.clientX } : { x: e.clientX, y: e.clientY };
const GK = [['#e4ee3f', '#1a1a1a'], ['#18a558', '#0c2b19'], ['#ef7a1a', '#1a1a1a'], ['#8f55d6', '#f0e8ff'], ['#25b7cc', '#0a2b33'], ['#f29bc1', '#1a1a1a']];

export function kits(h, a) {
  const H = h.home, B = colDist(H[0], a.home[0]) > 150 && !(H[4] === 'stripes' && a.home[4] === 'stripes' && colDist(H[1], a.home[1]) < 60 && colDist(H[0], a.home[0]) < 220) ? a.home : colDist(H[0], a.away[0]) > 110 ? a.away : [a.home[1], a.home[0], a.home[1], a.home[1], 'plain'];
  const rank = GK.map(k => [Math.min(colDist(k[0], H[0]), colDist(k[0], B[0])), k]).sort((x, y) => y[0] - x[0]).map(x => x[1]), g = k => [k[0], k[1], k[0], k[0], 'plain'];
  return { home: H, away: B, gk: [g(rank[0]), g(rank[1])], ref: lum(H[0]) < .16 || lum(B[0]) < .16 ? ['#f2e14b', '#111111', '#111111', '#111111', 'x'] : ['#17191f', '#f2e14b', '#17191f', '#17191f', 'x'] };
}
export function dressTeams(view, sides, K, looks, clubs) {
  sides.forEach((t, i) => t.forEach((p, k) => { if (p) view.setActor(i * 11 + k, { kit: k === 0 ? K.gk[i] : i ? K.away : K.home, num: p.num, name: p.n, look: looks[p.id] || defaultLook(p.id), gk: k === 0, h: .96 + ((p.id * 37) % 11) * .009 + (k === 0 ? .03 : 0) }); }));
  view.setActor(22, { kit: K.ref, num: 0, look: { skin: 1, hair: 2, style: 0 }, h: .99 }); view.dress(K.home, K.away, clubs);
}

/* ---------- input ---------- */
export class Input {
  constructor() {
    this.x = 0; this.y = 0; this.push = 0; this.keys = {}; this.held = {}; this.sprintBtn = false; this.on = false; this.cb = () => {}; const z = $('#stickzone'), st = $('#stick'), nub = $('#nub'); let id = null, o = null;
    const mv = e => { if (e.pointerId !== id) return; const p = local(e), dx = p.x - o.x, dy = p.y - o.y, d = Math.hypot(dx, dy), R = 46; this.push = d / R; const n = Math.min(1, d / R); this.x = d > 6 ? dx / d * n : 0; this.y = d > 6 ? dy / d * n : 0; nub.style.transform = `translate(${this.x * R}px,${this.y * R}px)`; if (d > R * 1.7) { o.x += dx / d * (d - R * 1.7); o.y += dy / d * (d - R * 1.7); st.style.left = o.x + 'px'; st.style.top = o.y + 'px'; } st.classList.toggle('sprint', this.push > 1.25); };
    const up = e => { if (e.pointerId !== id) return; id = null; this.x = this.y = this.push = 0; nub.style.transform = ''; st.classList.remove('on', 'sprint'); st.style.left = st.style.top = ''; };
    z.addEventListener('pointerdown', e => { if (id !== null || !this.on) return; id = e.pointerId; z.setPointerCapture(id); o = local(e); st.style.left = o.x + 'px'; st.style.top = o.y + 'px'; st.classList.add('on'); e.preventDefault(); }); z.addEventListener('pointermove', mv); z.addEventListener('pointerup', up); z.addEventListener('pointercancel', up);
    document.querySelectorAll('.pad button').forEach(b => { const k = b.dataset.k, pid = new Set(); b.addEventListener('pointerdown', e => { e.preventDefault(); b.setPointerCapture(e.pointerId); pid.add(e.pointerId); this.down(k); }); const u = e => { if (pid.delete(e.pointerId)) this.up(k); }; b.addEventListener('pointerup', u); b.addEventListener('pointercancel', u); b.addEventListener('contextmenu', e => e.preventDefault()); });
    const sw = $('#swipe'); let s0 = null, lastTap = 0; sw.addEventListener('pointerdown', e => { if (!this.on) return; s0 = local(e); sw.setPointerCapture(e.pointerId); e.preventDefault(); }); sw.addEventListener('pointerup', e => { if (!s0 || !this.on) return; const p = local(e), dx = p.x - s0.x, dy = p.y - s0.y, n = performance.now(); s0 = null; if (Math.hypot(dx, dy) > 24) this.cb('swipe', { x: dx, y: dy }); else { if (n - lastTap < 330) this.cb('swipe', null); lastTap = n; } }); sw.addEventListener('pointercancel', () => { s0 = null; });
    const map = { KeyJ: 'pass', KeyK: 'shoot', KeyL: 'through', KeyI: 'lob', KeyU: 'skill', ShiftLeft: 'sprint', ShiftRight: 'sprint', Space: 'sprint' };
    addEventListener('keydown', e => { if (!this.on || e.repeat || /INPUT|SELECT/.test(e.target.tagName)) return; if (map[e.code]) { this.down(map[e.code]); e.preventDefault(); } else if (/Arrow|Key[WASD]/.test(e.code)) { this.keys[e.code] = 1; e.preventDefault(); } else if (e.code === 'Escape' || e.code === 'KeyP') this.cb('pause'); }); addEventListener('keyup', e => { delete this.keys[e.code]; if (map[e.code]) this.up(map[e.code]); }); addEventListener('blur', () => this.reset());
  }
  down(k) { if (!this.on) return; const b = document.querySelector(`.pad [data-k=${k}]`); b && b.classList.add('down'); this.held[k] = performance.now(); this.cb('down', k); }
  up(k) { const b = document.querySelector(`.pad [data-k=${k}]`); b && b.classList.remove('down'); const t = this.held[k]; if (t == null) return; delete this.held[k]; if (this.on) this.cb('up', k, (performance.now() - t) / 1000); }
  reset() { this.keys = {}; for (const k in this.held) { const b = document.querySelector(`.pad [data-k=${k}]`); b && b.classList.remove('down'); } this.held = {}; }
  read() { const k = this.keys; let x = this.x, y = this.y; const kx = (k.ArrowRight || k.KeyD ? 1 : 0) - (k.ArrowLeft || k.KeyA ? 1 : 0), ky = (k.ArrowDown || k.KeyS ? 1 : 0) - (k.ArrowUp || k.KeyW ? 1 : 0); if (kx || ky) { const d = Math.hypot(kx, ky); x = kx / d; y = ky / d; } return { x, y, sprint: this.held.sprint != null || this.push > 1.25 }; }
}

/* ---------- match ---------- */
const RB = 600, ZOOM = .74;
export class Match {
  constructor({ view, input, home, away, clubs, user, opts, looks, level, knockout, stadium, title, done }) {
    this.v = view; this.in = input; this.clubs = clubs; this.user = user; this.opts = opts; this.looks = looks; this.done = done; this.K = kits(clubs[0], clubs[1]);
    this.sim = new Sim({ home, away, half: opts.length * 30, level, knockout, user, seed: (Math.random() * 1e9) | 0 }); view.stadiumLevel(stadium); this.refreshActors(); view.men.reset();
    this.buf = Array.from({ length: RB }, () => new Float32Array(SNAP)); this.bi = 0; this.a = capture(this.sim); this.b = capture(this.sim); this.acc = 0; this.mode = 'intro'; this.mt = 0; this.cam = { mode: 'intro', t: 0, cut: true }; this.capT = 0; this.excite = .3; this.paused = false; this.hidden = false;
    input.cb = (e, k, t) => this.key(e, k, t); input.on = true; this.hud(true); $('#sb-h').textContent = clubs[0].code; $('#sb-a').textContent = clubs[1].code; $('#sb').style.cssText = `--h:${this.K.home[0]};--a:${this.K.away[0]}`; this.score(); this.caption(clubs[0].name + ' v ' + clubs[1].name, title || '', 3); $('#skip').hidden = true; $('#so').hidden = true; $('#hud').classList.remove('rig', 'para'); $('.pad').classList.toggle('tre', opts.controls === 'tre'); this.frameHUD(true); A.play('roar', .3); A.say([`Benvenuti! Si gioca ${clubs[0].name} contro ${clubs[1].name}.`, `Tutto pronto per ${clubs[0].name}, ${clubs[1].name}.`], true);
  }
  refreshActors() { dressTeams(this.v, this.sim.teams.map(t => t.players.map(p => p.ref)), this.K, this.looks, this.clubs.map(c => c.name)); }
  hud(on) { $('#hud').hidden = !on; document.documentElement.classList.toggle('playing', on); }
  score() { $('#sb-s').textContent = this.sim.teams[0].score + '–' + this.sim.teams[1].score; }
  caption(t, s = '', d = 2.2) { const c = $('#cap'); c.innerHTML = ''; const b = document.createElement('b'); b.textContent = t; c.append(b); if (s) { const i = document.createElement('span'); i.textContent = s; c.append(i); } c.classList.add('on'); this.capT = d; }
  buzz(p) { if (this.opts.vibrate && navigator.vibrate) try { navigator.vibrate(p); } catch { } }
  dip() { const d = $('#dip'); d.classList.remove('go'); void d.offsetWidth; d.classList.add('go'); }
  attacking() { const s = this.sim, o = s.owner || s.holder; return s.state === 'set' ? s.set.team === this.user : o ? o.team === this.user : s.pass ? s.pass.team === this.user : s.poss === this.user; }
  key(e, k, t) {
    const s = this.sim; if (e === 'pause') return this.pause(); if (this.mode === 'intro' && e === 'down') { this.mt = 9; return; } if (this.mode === 'replay' && e === 'down') { this.endReplay(); return; } if (this.mode !== 'play' || this.paused) return;
    const att = this.attacking(), chase = !s.owner && !s.holder && s.state === 'play', tre = this.opts.controls === 'tre', D = this.downAtt ||= {};
    if (e === 'swipe') { if (!att) return; s.cmd('skill'); if (k && s.ctrl && s.buf) { const w = this.world(k.x, k.y), a = Math.atan2(w[1], w[0]) - s.ctrl.face; s.buf.side = Math.sin(a) >= 0 ? 1 : -1; } return; }
    if (e === 'down') { D[k] = att || (chase && s.ctrl && s.ctrl.it < 1); if (!D[k]) { if (k === 'shoot') s.cmd('tackle'); else if (k === 'through') s.cmd('slide'); else if (k === 'pass' && !tre) { s.cmd('switch'); A.play('tick'); } } else if (k === 'skill') s.cmd('skill'); return; }
    if (k === 'sprint' || k === 'skill') return; if (!D[k]) { if (tre && k === 'pass' && t < .25) { s.cmd('switch'); A.play('tick'); } return; }
    if (k === 'shoot') return s.cmd(k, clamp(.06 + t / .8, .06, 1)); if (!tre) return s.cmd(k, clamp(t / .7, .12, 1));
    const long = t > .24; s.cmd(long ? (k === 'pass' ? 'lob' : 'lobthrough') : k, clamp(long ? .2 + (t - .24) / .6 : .3, .12, 1));
  }
  world(x, y) { const flat = this.cam.mode === 'tv' || this.cam.mode === 'corner', fx = this.v.look.x - this.v.camPos.x, fz = this.v.look.z - this.v.camPos.z, l = Math.hypot(fx, fz) || 1, ux = flat ? 0 : fx / l, uz = flat ? -1 : fz / l; return [-uz * x - ux * y, ux * x - uz * y]; }
  pause() { if (this.mode === 'over' || this.paused) return; this.paused = true; this.in.reset(); this.panel('pause'); }
  resume() { this.paused = false; $('#panel').hidden = true; this.last = 0; if (this.sim.state === 'half') { this.sim.secondHalf(); this.mode = 'play'; this.snapNow(); this.camCut(); } }
  quit() { this.over = true; this.finish(true); }
  finish(forfeit) { this.hud(false); this.in.on = false; this.in.reset(); $('#panel').hidden = true; const s = this.sim, sc = s.teams.map(t => t.score), me = s.teams[this.user]; const fit = {}; me.players.forEach(p => { fit[p.id] = p.st; }); const u = this.user, st = s.teams[u].stats; A.hush(); this.done({ f: forfeit ? 0 : sc[u], g: forfeit ? 3 : sc[1 - u], pens: !forfeit && s.pens ? s.pens[u] > s.pens[1 - u] : undefined, so: s.pens, forfeit, scorers: forfeit ? [] : s.goals.filter(g => !g.own && g.p && g.team === u).map(g => g.p.id), fit, reds: s.cards.filter(c => c.c === 'red' && c.team === u).map(c => c.p.id), done: st.done, target: st.target }); }
  snapNow() { capture(this.sim, this.a); this.b.set(this.a); }

  step() {
    const s = this.sim, i = this.in.read(), h = this.in.held, w = this.world(i.x, i.y), hold = this.opts.controls === 'tre' ? h.pass : h.lob; s.input.mx = w[0]; s.input.mz = w[1]; s.input.sprint = i.sprint; s.input.press = hold != null && performance.now() - hold > 240 && !this.attacking();
    this.a.set(this.b); s.step(); capture(s, this.b); this.buf[this.bi % RB].set(this.b); this.bi++; for (const e of s.events) this.event(e); s.events.length = 0;
  }
  event(e) {
    const s = this.sim, me = e.team === this.user; switch (e.type) {
      case 'kick': A.play('kick', e.power); if (e.shot && s.last && s.last.team === this.user) this.buzz(18); break; case 'touch': A.play('touch'); break; case 'dribble': A.play('touch'); break; case 'bounce': A.play('bounce', e.v); break;
      case 'whistle': A.play('whistle', e.kind === 'end' ? 3 : e.kind === 'half' || e.kind === 'goal' ? 1 : 0); break; case 'post': A.play('post'); A.play('ooh'); this.caption('Palo!'); A.say(['Palo! Che sfortuna!', 'Il legno dice di no!'], true); this.buzz(40); break;
      case 'save': A.play('ooh'); if (e.big) { this.caption('Che parata!', e.n); A.say([`Grande parata di ${e.n}!`, `${e.n} dice di no!`]); } break; case 'miss': if (e.close) { A.play('ooh'); this.caption('Fuori di poco', e.n); A.say([`${e.n}, fuori di poco!`, 'Che occasione!']); } break; case 'tackle': A.play('kick', .3); if (s.ctrl && s.last === s.ctrl) this.buzz(15); break;
      case 'goal': this.v.netHit(s.ball); A.play('net'); A.play('roar'); this.score(); this.excite = 1; this.v.shake = .5; this.buzz([60, 40, 120]); this.caption(e.own ? 'Autogol' : 'GOL!', `${e.n} ${e.min}'` + (e.an ? `, assist di ${e.an}` : ''), 5); A.say(e.own ? [`Autogol di ${e.n}!`] : [`Gol! Gol di ${e.n}!`, `${e.n}! Rete! Che gol!`, `La mette dentro ${e.n}!`], true); this.goalAt = this.bi; this.mt = 0; this.mode = 'goal'; this.cam = { mode: 'tv', zoom: .7 }; break;
      case 'offside': this.caption('Fuorigioco', e.n); A.say(['Fuorigioco.', `${e.n} era oltre la linea.`]); break; case 'foul': this.caption(e.pen ? 'Rigore!' : 'Punizione', 'Fallo di ' + e.by); A.say(e.pen ? ['Calcio di rigore!'] : [`Fallo di ${e.by}.`, 'Punizione.'], e.pen); this.buzz(30); if (e.pen) A.play('roar', .4); break;
      case 'card': this.caption(e.card === 'red' ? 'Espulso' : 'Ammonito', e.n + (e.second && e.card === 'red' ? ', doppio giallo' : '')); $('#cap').dataset.card = e.card; A.say([e.card === 'red' ? `Rosso per ${e.n}!` : `Giallo per ${e.n}.`]); break;
      case 'set': if (e.cut) { this.dip(); this.camCut(); this.snapNow(); } if (e.kind !== 'kickoff') { const n = { corner: "Calcio d'angolo", throwin: 'Rimessa laterale', goalkick: 'Rinvio dal fondo' }[e.kind]; if (n && this.capT < .6) this.caption(n, this.clubs[e.team].name, 1.3); } this.setCam(); break;
      case 'added': this.caption(e.min > 1 ? `${e.min} minuti di recupero` : 'Un minuto di recupero'); break; case 'half': this.mode = 'break'; this.mt = 0; break; case 'shootout': this.caption('Calci di rigore', 'Cinque tiri a testa', 3); A.say(['Si va ai calci di rigore!'], true); $('#so').hidden = false; $('#hud').classList.add('rig'); this.soHUD(); break; case 'net': this.v.netHit(s.ball); A.play('net'); break;
      case 'pen': this.soHUD(); A.play(e.hit ? 'roar' : 'ooh', .7); this.caption(e.hit ? 'Gol!' : 'Sbagliato!', e.n, 1.4); A.say([e.hit ? `Segna ${e.n}!` : `${e.n} sbaglia!`], true); this.buzz(40); break;
      case 'end': A.say(['È finita!', 'Fischio finale!'], true); this.mode = 'break'; this.mt = 0; this.isEnd = true; break;
    }
  }
  soHUD() { const o = this.sim.so; $('#so').innerHTML = [0, 1].map(i => `<div><b>${this.clubs[i].code}</b>${Array.from({ length: Math.max(5, o.k[i].length) }, (_, j) => `<i class="${o.k[i][j] == null ? '' : o.k[i][j] ? 'si' : 'no'}"></i>`).join('')}</div>`).join(''); }
  camCut() { this.cam.cut = true; }
  setCam() { const s = this.sim, st = s.set; if (s.state !== 'set') { return; } const near = Math.abs(s.goalX(st.team) - s.ball.x) < 30; let m = 'tv'; if (s.so) m = 'shoot'; else if (st.type === 'penalty' || (st.type === 'freekick' && near && Math.abs(s.ball.z) < 22)) m = 'behind'; else if (st.type === 'corner') m = 'corner'; if (m !== this.cam.mode) this.cam = { mode: m, zoom: ZOOM, cut: true, gx: s.goalX(st.team) }; else this.cam.gx = s.goalX(st.team); this.setHold = m === 'tv' ? 0 : 1.1; }
  startReplay() { const n = Math.min(this.bi, 270 + 40), end = this.goalAt + 34; this.rp = { i: Math.max(this.bi - RB + 2, end - n, 0), end: Math.min(end, this.bi - 1), v: Math.floor(Math.random() * 3) }; this.mode = 'replay'; this.cam = { mode: 'replay', v: this.rp.v, gx: this.sim.ball.x > 0 ? PX : -PX, cut: true }; this.dip(); $('#skip').hidden = false; $('#cap').classList.remove('on'); this.excite = .5; }
  endReplay() { $('#skip').hidden = true; this.sim.kickoffAfterGoal(); this.mode = 'play'; this.cam = { mode: 'tv', zoom: ZOOM, cut: true }; this.snapNow(); this.dip(); }

  frame(now) {
    $('#hud').classList.toggle('cine', this.mode !== 'play'); if (!this.last) this.last = now; let dt = Math.min(.1, (now - this.last) / 1000); this.last = now; const s = this.sim, v = this.v; if (this.paused) { v.draw(this.b, this.b, 1, 0, this.cam, {}); return; } this.mt += dt; const ui = {};
    if (this.capT > 0 && (this.capT -= dt) <= 0) { $('#cap').classList.remove('on'); delete $('#cap').dataset.card; }
    if (this.mode === 'intro') { this.cam.t = clamp(this.mt / 3.4, 0, 1); this.cam.t = this.cam.t * this.cam.t * (3 - 2 * this.cam.t); if (this.mt > 3.4) { this.mode = 'play'; this.cam = { mode: 'tv', zoom: ZOOM }; } v.excite = .6; v.draw(this.b, this.b, 1, dt, this.cam, ui); return; }
    if (this.mode === 'replay') { const r = this.rp, near = r.i > r.end - 70 ? .4 : .75; r.i += dt * 60 * near; if (r.i >= r.end) { this.endReplay(); return; } const f = Math.floor(r.i); v.draw(this.buf[f % RB], this.buf[(f + 1) % RB], r.i - f, dt * near, this.cam, ui); if (f === this.goalAt && !r.net) { r.net = 1; v.netHit({ x: this.cam.gx, y: this.buf[f % RB][23 * 12 + 1], z: this.buf[f % RB][23 * 12 + 2], vx: 18, vy: 0, vz: 0 }); } return; }
    this.acc += dt; let n = 0; while (this.acc >= DT && n++ < 7) { this.acc -= DT; this.step(); if (this.mode === 'replay') return; } if (n > 7) this.acc = 0;
    if (this.mode === 'goal') { if (this.mt > 1.3 && s.scorer && this.cam.mode !== 'hero') { const p = s.scorer.team === s.scoreTeam ? s.scorer : s.teams[s.scoreTeam].players[9]; this.cam = { mode: 'hero', i: p.team * 11 + p.k, cut: true, a0: Math.random() * 6 }; } if (this.mt > 4.6) this.startReplay(); }
    if (this.mode === 'break' && this.mt > 1.6) { if (this.isEnd) { this.mode = 'over'; this.hud(false); this.panel('end'); this.paused = true; } else { this.paused = true; this.in.reset(); this.panel('half'); } }
    if (this.cam.mode !== 'tv' && this.mode === 'play' && s.state !== 'set') { this.setHold -= dt; if (this.setHold <= 0) this.cam = { mode: 'tv', zoom: ZOOM }; }
    const c = s.ctrl; if (c && !c.off && this.mode === 'play') { ui.ctrl = c.team * 11 + c.k; ui.col = '#fff'; } if (s.state === 'set' && s.set.team === this.user) { ui.aim = s.set.aim; ui.ctrl = null; } const h = this.in.held, tr = this.opts.controls === 'tre', long = [h.pass, h.through].find(t => tr && t != null && performance.now() - t > 240), ch = h.shoot ?? h.lob ?? long; ui.pow = ch != null && this.downAtt && this.downAtt[h.shoot != null ? 'shoot' : h.lob != null ? 'lob' : h.pass === long ? 'pass' : 'through'] ? clamp((performance.now() - ch) / 1000 / .8, 0, 1) : 0; this.pow = ui.pow;
    if (s.ball.y > 1.3 && s.path.length && !s.owner) { ui.land = s.path.find((p, i) => p.y < .3 && i > 1) || null; }
    const near = clamp((Math.abs(s.ball.x) - 18) / 30, 0, 1); if (this.mode !== 'goal') this.excite += (.24 + near * .32 + (s.shot ? .25 : 0) - this.excite) * Math.min(1, dt * 1.5); v.excite = this.excite; A.crowd(this.excite); v.draw(this.a, this.b, clamp(this.acc / DT, 0, 1), dt, this.cam, ui); this.frameHUD();
  }
  frameHUD(force) {
    this.ht = (this.ht || 0) + 1; const s = this.sim; $('#pow i').style.transform = `scaleX(${this.pow || 0})`; $('#pow').classList.toggle('on', !!this.pow); if (!force && this.ht % 6) return; const m = s.minute(), base = s.period === 1 ? 45 : 90, t = Math.min(m, base), mm = Math.floor(t), ss = Math.floor((t - mm) * 60); $('#sb-t').textContent = s.so ? 'Rigori' : m > base ? `${base}+${Math.max(1, Math.ceil(m - base))}` : `${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}`;
    const att = this.attacking(), pad = $('.pad'); if (force || att !== this.wasAtt) { this.wasAtt = att; pad.classList.toggle('def', !att); if (s.so) $('#hud').classList.toggle('para', s.so.turn !== this.user); $('#hud').classList.toggle('vic', this.cam.mode === 'behind'); const L = att ? { pass: 'Passa', shoot: 'Tira', through: 'Filtra', lob: 'Lancio', skill: 'Finta', sprint: 'Scatto' } : { pass: 'Cambia', shoot: 'Contrasta', through: 'Scivola', lob: 'Pressa', skill: 'Finta', sprint: 'Scatto' }; for (const k in L) pad.querySelector(`[data-k=${k}] span`).textContent = L[k]; }
    const c = s.ctrl; if (c) { $('#who b').textContent = c.num + '  ' + c.n; $('#who i').style.width = Math.round(c.st * 100) + '%'; $('#who u').style.width = Math.round(c.en * 100) + '%'; }
    const r = $('#radar'), x = r.getContext('2d'), W = r.width, H = r.height, X = q => (q / 105 + .5) * (W - 8) + 4, Z = q => (q / 68 + .5) * (H - 8) + 4; x.clearRect(0, 0, W, H); x.strokeStyle = 'rgba(255,255,255,.4)'; x.lineWidth = 1.5; x.strokeRect(4, 4, W - 8, H - 8); x.beginPath(); x.moveTo(W / 2, 4); x.lineTo(W / 2, H - 4); x.stroke(); for (const p of s.all()) { x.fillStyle = p.team ? this.K.away[0] : this.K.home[0]; x.strokeStyle = p === c ? '#fff' : 'rgba(255,255,255,.55)'; x.lineWidth = p === c ? 3 : 1; x.beginPath(); x.arc(X(p.x), Z(p.z), p === c ? 6 : 4.5, 0, 7); x.fill(); x.stroke(); } x.fillStyle = '#fff'; x.beginPath(); x.arc(X(s.ball.x), Z(s.ball.z), 3.2, 0, 7); x.fill();
  }
  panel(kind) { this.onPanel(kind, this); }
}
