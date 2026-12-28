// Everything you see on the pitch: stadium, players, ball, cameras. Draws from plain snapshots so live play and replays share one path.
import * as T from './vendor/three.module.min.js';
import { PX, PZ, GOAL_W, GOAL_H } from './sim.js';
import { Actors } from './player.js';
import { Stadium, canvas, tex, lum } from './stadium.js';
export { lum };

export const ACTS = [null, 'pass', 'kick', 'shoot', 'head', 'tackle', 'slide', 'dive', 'catch', 'reach', 'fall', 'stumble', 'throw', 'throwing', 'celebrate', 'sad', 'skill', 'chest', 'stepover', 'roulette', 'drag', 'trap', 'lose'];
const AI = new Map(ACTS.map((a, i) => [a, i]));
export const N = 23, F = 12, SNAP = N * F + 8;
export { SKIN, HAIR } from './player.js';
const lerp = (a, b, t) => a + (b - a) * t, clamp = (v, a, b) => v < a ? a : v > b ? b : v, wrap = a => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };
const hash = n => { let h = n ^ 0x9e3779b9; h = Math.imul(h ^ h >>> 16, 0x45d9f3b); h = Math.imul(h ^ h >>> 16, 0x45d9f3b); return ((h ^ h >>> 16) >>> 0) / 2 ** 32; };
// Neutral default look, varied by id only. It is not a likeness; the squad screen lets you change it.
// I più riconoscibili hanno un aspetto impostato a mano: [pelle, colore capelli, taglio]
const KNOWN = { Rashford: [4, 0, 0], Grealish: [1, 2, 1, 1], 'Van de Ven': [0, 3, 0], 'Ekitiké': [4, 0, 2], Haaland: [0, 4, 1], Saka: [4, 0, 0], 'M.Salah': [2, 0, 2, 2], Palmer: [1, 1, 0], 'Ødegaard': [0, 3, 0], Virgil: [3, 0, 4, 2], 'B.Fernandes': [1, 0, 0], Rice: [1, 1, 0], Donnarumma: [1, 0, 0], Isak: [3, 0, 0] }, known = new Map();
const faceOf = id => Math.floor(hash(id + 53) * 5040); // divisibile per ogni numero di visi fino a 10
export const learnLooks = L => { for (const p of L) if (KNOWN[p.n]) { const [skin, hair, style, beard = 0] = KNOWN[p.n]; known.set(p.id, { skin, hair, style, beard, face: faceOf(p.id) }); } };
export const defaultLook = id => known.get(id) || ({ skin: Math.floor(hash(id) * 6), hair: Math.floor(hash(id + 9) * 5), style: [0, 3, 1, 2, 0, 3, 5, 0, 4, 1][Math.floor(hash(id + 77) * 10)], beard: [0, 0, 1, 0, 2, 1][Math.floor(hash(id + 31) * 6)], face: faceOf(id) });

export function capture(sim, out = new Float32Array(SNAP)) {
  let i = 0;
  const put = (p, off) => { out[i] = p.x; out[i + 1] = off ? 90 : p.z; out[i + 2] = p.y || 0; out[i + 3] = p.face; out[i + 4] = p.vx; out[i + 5] = p.vz; out[i + 6] = AI.get(p.act || null) || 0; out[i + 7] = p.actT || 0; out[i + 8] = p.actD || 1; out[i + 9] = p.actS || 1; out[i + 10] = p.diveY || 0; out[i + 11] = p.gk ? (sim.holder === p ? 2 : 1) : 0; i += F; };
  for (const t of sim.teams) for (const p of t.players) put(p, p.off); put(sim.ref, false);
  const b = sim.ball; out[i++] = b.x; out[i++] = b.y; out[i++] = b.z; out[i++] = b.vx; out[i++] = b.vy; out[i++] = b.vz; out[i++] = b.wy; out[i++] = sim.time; return out;
}

export const colDist = (a, b) => { const x = parseInt(a.slice(1), 16), y = parseInt(b.slice(1), 16); return Math.hypot((x >> 16) - (y >> 16), ((x >> 8 & 255) - (y >> 8 & 255)) * 1.2, (x & 255) - (y & 255)); };

/* ---------- geometry helpers ---------- */
function quads(list, y, mat) { // list of [x1,z1,x2,z2,x3,z3,x4,z4]
  const p = [], ix = []; list.forEach((q, i) => { for (let k = 0; k < 4; k++) p.push(q[k * 2], y, q[k * 2 + 1]); const o = i * 4; ix.push(o, o + 1, o + 2, o, o + 2, o + 3); });
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(p.map((_, i) => i % 3 === 1 ? 1 : 0), 3)); g.setIndex(ix); return new T.Mesh(g, mat);
}

export class View {
  constructor(cv, quality) {
    this.cv = cv; this.q = quality; const r = this.r = new T.WebGLRenderer({ canvas: cv, antialias: quality > 0, powerPreference: 'high-performance' });
    r.toneMapping = T.ACESFilmicToneMapping; r.toneMappingExposure = 1.12; r.shadowMap.enabled = quality > 0; r.shadowMap.type = T.PCFSoftShadowMap;
    const s = this.scene = new T.Scene(); s.fog = new T.Fog('#22344f', 90, 300);
    this.cam = new T.PerspectiveCamera(30, 2, .3, 420); this.look = new T.Vector3(); this.camPos = new T.Vector3(0, 20, 50); this.time = 0; this.excite = .25; this.shake = 0;
    s.add(this.hemi = new T.HemisphereLight('#f1f5ff', '#6b7d58', 2.0));
    const key = this.key = new T.DirectionalLight('#fff7ea', 2.1); key.position.set(-30, 48, 34); s.add(key, key.target);
    const rim = new T.DirectionalLight('#dfe9ff', .9); rim.position.set(35, 36, -50); s.add(rim);
    if (quality > 0) { key.castShadow = true; key.shadow.mapSize.set(quality > 1 ? 2048 : 1024, quality > 1 ? 2048 : 1024); key.shadow.intensity = .8; key.shadow.radius = 3; const c = key.shadow.camera; c.left = -30; c.right = 30; c.top = 26; c.bottom = -26; c.near = 5; c.far = 130; key.shadow.bias = -.0006; key.shadow.normalBias = .03; }
    this.pitch(); this.goals = [this.goal(-1), this.goal(1)]; this.std = new Stadium(s, quality); this.near = this.std.near; this.crowds = this.std.crowds; s.fog.color = this.std.fogC.value; this.setTime(.55); this.people(); this.ballMesh(); this.markers();
  }

  pitch() { // prato: trama dei fili, tagli incrociati e zone consumate dal gioco
    const [c, g] = canvas(256, 256); g.fillStyle = '#d2d2d2'; g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 6400; i++) { const v = 120 + Math.random() * 135 | 0; g.strokeStyle = `rgba(${v - 6},${v},${v - 26},.6)`; const x = Math.random() * 256, y = Math.random() * 256, a = Math.random() * 3 - 1.5, b = -3 - Math.random() * 6; for (const [X, Y] of [[x, y], [x, y + 256]]) { g.beginPath(); g.moveTo(X, Y); g.lineTo(X + a, Y + b); g.stroke(); } }
    const t = tex(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = this.q ? 8 : 2;
    this.mow = { value: 0 }; // disegno del taglio: 0 fasce, 1 quadri, 2 cerchi
    const [wc, wx] = canvas(512, 352), blot = (x, z, rx, rz, a) => { wx.save(); wx.translate((x + 64) * 4, (z + 44) * 4); wx.scale(rx * 4, rz * 4); const q = wx.createRadialGradient(0, 0, 0, 0, 0, 1); q.addColorStop(0, `rgba(255,0,0,${a})`); q.addColorStop(1, 'rgba(255,0,0,0)'); wx.fillStyle = q; wx.beginPath(); wx.arc(0, 0, 1, 0, 7); wx.fill(); wx.restore(); }; wx.fillStyle = '#000'; wx.fillRect(0, 0, 512, 352);
    for (const s of [-1, 1]) { for (let i = 0; i < 26; i++) { const u = Math.random(), v = Math.random() + Math.random() - 1; blot(s * (52 - u * u * 7), v * 5.5, 1 + Math.random() * 1.6, .8 + Math.random() * 1.5, .16); } blot(s * 50.4, 0, 2.2, 3.4, .5); blot(s * 41.5, 0, 1.1, 1, .45); for (let i = 0; i < 40; i++) blot(s * (18 + Math.random() * 32), (Math.random() + Math.random() - 1) * 24, .5 + Math.random() * 1.6, .4 + Math.random(), .1); for (let i = 0; i < 16; i++) blot(Math.random() * 104 - 52, s * (35.2 + Math.random() * .8), 2.5, .5, .16); } blot(0, 0, 1.6, 1.6, .4); for (let i = 0; i < 70; i++) blot(Math.random() * 60 - 30, Math.random() * 56 - 28, .6 + Math.random() * 2, .5 + Math.random() * 1.4, .07);
    const wt = tex(wc, false), mat = new T.MeshLambertMaterial({ map: t }); mat.onBeforeCompile = s => { s.uniforms.wear = { value: wt }; s.uniforms.mow = this.mow;
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 P;').replace('#include <begin_vertex>', '#include <begin_vertex>\nP=position.xz;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 P;uniform sampler2D wear;uniform float mow;float band(float x,float w){float f=abs(fract(x/w/2.)-.5)*2.,e=fwidth(x/w)+.012;return smoothstep(.5-e,.5+e,f);}').replace('#include <map_fragment>', `
vec3 dt=texture2D(map,P/3.1).rgb*texture2D(map,P.yx/7.7+.37).rgb*1.55;vec2 ip=step(abs(P),vec2(52.5,34.));float in1=ip.x*ip.y,b1=band(P.x+52.5+2.9167,5.8333),b2=band(P.y+34.+4.25,8.5);if(mow>1.5)b1=band(length(P)+3.,6.);else if(mow>.5)b1=b1*.62+b2*.38;
vec3 V=normalize(cameraPosition-vec3(P.x,0.,P.y));float ct=.55+.45*abs(V.z);vec3 gr=mix(vec3(.062,.165,.034),vec3(.098,.235,.05),mix(.5,b1,ct));gr*=.965+.07*b2*step(mow,.5);gr=mix(vec3(.05,.135,.032),gr,in1);
float wr=texture2D(wear,(P+vec2(64.,44.))/vec2(128.,88.)*vec2(1.,-1.)+vec2(0.,1.)).r,ns=texture2D(map,P/13.).g;wr=clamp(wr*(.35+1.3*smoothstep(.55,.85,ns+dt.g*.12)),0.,.85);gr=mix(gr,gr*vec3(1.75,1.12,1.25),min(1.,wr*1.7));gr=mix(gr,vec3(.17,.125,.06),wr*wr*.9);
float fr=1.-.2*smoothstep(26.,62.,length(P*vec2(.8,1.15)));diffuseColor.rgb=gr*dt*1.42*fr;`); };
    const pg = new T.PlaneGeometry(128, 88); pg.rotateX(-Math.PI / 2); const m = new T.Mesh(pg, mat); m.receiveShadow = true; this.scene.add(m);
    const L = [], w = .07, line = (x1, z1, x2, z2) => { const l = Math.hypot(x2 - x1, z2 - z1), nx = -(z2 - z1) / l * w, nz = (x2 - x1) / l * w; L.push([x1 + nx, z1 + nz, x2 + nx, z2 + nz, x2 - nx, z2 - nz, x1 - nx, z1 - nz]); }, arc = (x, z, r, a, b, n = 40) => { for (let i = 0; i < n; i++) { const p = a + (b - a) * i / n, q = a + (b - a) * (i + 1) / n; line(x + Math.cos(p) * r, z + Math.sin(p) * r, x + Math.cos(q) * r, z + Math.sin(q) * r); } };
    const dot = x => { for (let i = 0; i < 24; i++) { const p = i * .2618, q = p + .2618; L.push([x, 0, x + Math.cos(q) * .13, Math.sin(q) * .13, x + Math.cos(p) * .13, Math.sin(p) * .13, x, 0]); } };
    for (const s of [-1, 1]) { line(-PX, s * PZ, PX, s * PZ); line(s * PX, -PZ, s * PX, PZ); for (const [d, h] of [[16.5, 20.16], [5.5, 9.16]]) { line(s * (PX - d), -h, s * (PX - d), h); for (const q of [-1, 1]) line(s * PX, q * h, s * (PX - d), q * h); } const a = Math.acos(5.5 / 9.15), c0 = s > 0 ? Math.PI : 0; arc(s * (PX - 11), 0, 9.15, c0 - a, c0 + a, 18); dot(s * (PX - 11)); for (const q of [-1, 1]) arc(s * PX, q * PZ, 1, s > 0 ? (q > 0 ? Math.PI : Math.PI / 2) : (q > 0 ? -Math.PI / 2 : 0), s > 0 ? (q > 0 ? Math.PI * 1.5 : Math.PI) : (q > 0 ? 0 : Math.PI / 2), 6); }
    line(0, -PZ, 0, PZ); arc(0, 0, 9.15, 0, Math.PI * 2, 56); dot(0);
    const lines = quads(L, .012, new T.MeshLambertMaterial({ color: '#f4f7f1', side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); lines.receiveShadow = true; this.scene.add(lines);
  }
  goal(s) {
    const g = new T.Group(), m = new T.MeshStandardMaterial({ color: '#ffffff', roughness: .35 }), post = new T.CylinderGeometry(.06, .06, GOAL_H + .06, 10), D = 1.9;
    for (const z of [-1, 1]) { const p = new T.Mesh(post, m); p.position.set(0, (GOAL_H + .06) / 2, z * (GOAL_W + .06)); p.castShadow = true; g.add(p); } const bar = new T.Mesh(new T.CylinderGeometry(.06, .06, GOAL_W * 2 + .24, 10), m); bar.rotation.x = Math.PI / 2; bar.position.y = GOAL_H + .06; bar.castShadow = true; g.add(bar);
    const [c, x] = canvas(64, 64); x.clearRect(0, 0, 64, 64); x.strokeStyle = 'rgba(255,255,255,.95)'; x.lineWidth = 5; x.strokeRect(0, 0, 64, 64); const net = (w, h, sw, sh) => { const t = tex(c.cloneNode()); t.image = c; t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(w / .16, h / .16); t.needsUpdate = true; return new T.Mesh(new T.PlaneGeometry(w, h, sw, sh), new T.MeshBasicMaterial({ map: t, transparent: true, opacity: .5, side: T.DoubleSide, depthWrite: false })); };
    const back = net(GOAL_W * 2, GOAL_H, 20, 8); back.rotation.y = s * Math.PI / 2; back.position.set(s * D, GOAL_H / 2, 0); back.userData.rest = back.geometry.attributes.position.array.slice(); g.add(back);
    for (const z of [-1, 1]) { const e = net(D, GOAL_H, 4, 4); e.position.set(s * D / 2, GOAL_H / 2, z * GOAL_W); g.add(e); } const top = net(D, GOAL_W * 2, 4, 10); top.rotation.x = Math.PI / 2; top.position.set(s * D / 2, GOAL_H, 0); g.add(top); g.position.x = s * PX; this.scene.add(g); return { s, back, hit: 0, hz: 0, hy: 1, t: 9 };
  }
  netHit(b) { const g = this.goals[b.x > 0 ? 1 : 0]; g.t = 0; g.hit = clamp(Math.hypot(b.vx, b.vz) * .035, .2, 1); g.hz = b.z; g.hy = b.y; }
  animateNet(dt) { for (const g of this.goals) { if (g.t > 2.5) continue; g.t += dt; const p = g.back.geometry.attributes.position, r = g.back.userData.rest, amp = g.hit * Math.exp(-g.t * 1.9) * Math.cos(g.t * 9) * (1 - Math.exp(-g.t * 40)); for (let i = 0; i < p.count; i++) { const z = -g.s * r[i * 3], y = r[i * 3 + 1] + GOAL_H / 2, d = (z - g.hz) ** 2 + (y - g.hy) ** 2; p.array[i * 3 + 2] = amp * Math.exp(-d * .7) * 1.1; } p.needsUpdate = true; } }

  // Lo stadio cresce con il club: x è un livello 1–5 oppure { nord, sud, est, ovest }
  stadiumLevel(x) { this.std.level(x); }
  dress(home, away, text, codes) { this.std.dress(home, away, text, codes); }
  // ora della partita: 1 tramonto, 0 notte
  setTime(d) { this.std.setTime(d); this.hemi.color.set('#e6edff').lerp(TC.set('#ffeadb'), d); this.hemi.intensity = 1.9 + d * .15; }

  people() {
    this.men = new Actors(this.scene, N, this.q); this.actors = this.men.a; this.tm = new T.Matrix4();
    const [sc, sx] = canvas(64, 64), g = sx.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(0,0,0,.9)'); g.addColorStop(.6, 'rgba(0,0,0,.35)'); g.addColorStop(1, 'rgba(0,0,0,0)'); sx.fillStyle = g; sx.fillRect(0, 0, 64, 64); const pg = new T.PlaneGeometry(1, 1); pg.rotateX(-Math.PI / 2); this.sh = new T.InstancedMesh(pg, new T.MeshBasicMaterial({ map: tex(sc), transparent: true, opacity: this.q ? .13 : .3, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }), (N + 1) * 5); this.sh.frustumCulled = false; this.sh.renderOrder = 1; this.scene.add(this.sh);
  }
  // actors: [{kit:[shirt,trim,shorts,socks,pattern], num, look, gk}]
  setActor(i, a) { this.men.set(i, a); }
  ballMesh() {
    // disegno originale: sei anelli aperti, uno per faccia, in tre colori, con cuciture sottili; l'apertura fa leggere anche il giro su sé stesso
    const W = this.q ? 512 : 256, H = W / 2, [c, x] = canvas(W, H), im = x.createImageData(W, H), R3 = [[222, 72, 46], [26, 48, 104], [240, 178, 44]];
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const th = (j + .5) / H * Math.PI, ph = i / W * 2 * Math.PI, p = [-Math.cos(ph) * Math.sin(th), Math.cos(th), Math.sin(ph) * Math.sin(th)], q = p.map(Math.abs), f = q[0] > q[1] && q[0] > q[2] ? 0 : q[1] > q[2] ? 1 : 2, a = p[(f + 1) % 3], b = p[(f + 2) % 3], r = Math.acos(Math.min(1, q[f])), an = Math.abs(Math.atan2(a * Math.sign(p[f]), b)), s = [...q].sort((m, n) => n - m); let k = [248, 248, 244]; if (r > .3 && r < .56 && an > .5) k = R3[f]; if (r < .1) k = R3[(f + 1) % 3]; if (s[0] - s[1] < .022) k = [104, 110, 120]; im.data.set([...k, 255], (j * W + i) * 4); } x.putImageData(im, 0, 0);
    this.ball = new T.Mesh(new T.SphereGeometry(.125, 24, 16), new T.MeshStandardMaterial({ map: tex(c), roughness: .38 })); this.ball.castShadow = true; this.scene.add(this.ball); this.bq = new T.Quaternion(); this.trail = Array.from({ length: 10 }, (_, i) => { const m = new T.Mesh(new T.SphereGeometry(.1, 8, 6), new T.MeshBasicMaterial({ color: '#fff', transparent: true, opacity: .16 * (1 - i / 10), depthWrite: false })); m.visible = false; this.scene.add(m); return m; }); this.hist = [];
  }
  markers() {
    const ring = (r0, r1, col, op) => { const m = new T.Mesh(new T.RingGeometry(r0, r1, 32), new T.MeshBasicMaterial({ color: col, transparent: true, opacity: op, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 })); m.rotation.x = -Math.PI / 2; m.position.y = .03; m.visible = false; m.renderOrder = 2; this.scene.add(m); return m; };
    this.ring = ring(.5, .62, '#fff', .95); this.ring2 = ring(.46, .54, '#fff', .5); this.land = ring(.24, .34, '#fff', .55); const s = new T.Shape(); s.moveTo(0, .28); s.lineTo(.3, -.2); s.lineTo(-.3, -.2); const a = this.arrow = new T.Mesh(new T.ConeGeometry(.2, .34, 4), new T.MeshBasicMaterial({ color: '#fff' })); a.rotation.x = Math.PI; a.visible = false; this.scene.add(a);
    const ag = new T.PlaneGeometry(1, .28); ag.rotateX(-Math.PI / 2); ag.translate(.5, 0, 0); this.aim = new T.Mesh(ag, new T.MeshBasicMaterial({ color: '#fff', transparent: true, opacity: .5, depthWrite: false })); this.aim.position.y = .04; this.aim.visible = false; this.scene.add(this.aim);
  }

  // Draw a frame between two snapshots.
  draw(a, b, al, dt, cam, ui = {}) {
    this.time += dt; const sh = this.sh, m = this.tm; let k = 0; const bo = N * F, lights = [[-1, -1], [1, -1], [-1, 1], [1, 1]];
    const blob = (x, z, y) => { for (const [lx, lz] of lights) { const dx = x - lx * 74, dz = z - lz * 56, d = Math.hypot(dx, dz), len = clamp(1.8 * d / 46, .9, 3.2), an = Math.atan2(dz, dx); const s = 1 / (1 + y * .6); m.makeRotationY(-an); m.setPosition(x + dx / d * (len * .5 + y), .02, z + dz / d * (len * .5 + y)); m.scale(TV.set(len * s, 1, .55 * s)); sh.setMatrixAt(k++, m); } m.makeScale(.95, 1, .95); m.setPosition(x, .021, z); sh.setMatrixAt(k++, m); };
    let bx = lerp(a[bo], b[bo], al), by = lerp(a[bo + 1], b[bo + 1], al), bz = lerp(a[bo + 2], b[bo + 2], al); if (Math.abs(a[bo] - b[bo]) > 3 || Math.abs(a[bo + 2] - b[bo + 2]) > 3) { bx = b[bo]; by = b[bo + 1]; bz = b[bo + 2]; }
    this.men.eye = cam.mode === 'menu' ? this.camPos : null; const S = this.pst ||= {}; for (let i = 0; i < N; i++) { const o = i * F; if (!this.actors[i]) continue; let x = lerp(a[o], b[o], al), z = lerp(a[o + 1], b[o + 1], al); if (Math.abs(a[o] - b[o]) > 2 || Math.abs(a[o + 1] - b[o + 1]) > 2) { x = b[o]; z = b[o + 1]; } const f = a[o + 3] + wrap(b[o + 3] - a[o + 3]) * al; S.vx = b[o + 4]; S.vz = b[o + 5]; S.act = ACTS[b[o + 6]]; S.t = a[o + 6] === b[o + 6] && b[o + 7] >= a[o + 7] ? lerp(a[o + 7], b[o + 7], al) : b[o + 7]; S.D = b[o + 8]; S.sg = b[o + 9]; S.dy = b[o + 10]; S.gk = b[o + 11]; S.face = f; this.men.near(i, .9 / (Math.max(.5, Math.hypot(x - this.cam.position.x, this.cam.position.y - 1, z - this.cam.position.z)) * Math.tan(this.cam.fov * .00872665))); const ps = this.men.pose(i, S, x, z, bx, by, bz, dt, this.time); this.men.place(i, x, z, f, ps); blob(x, z, Math.max(0, ps.y)); }
    this.ball.position.set(bx, by + .015, bz); const vx = b[bo + 3], vz = b[bo + 5], sp = Math.hypot(vx, b[bo + 4], vz), w = Math.hypot(vx, vz) / .11 * Math.min(1, dt); if (w > .001) { this.bq.setFromAxisAngle(TV.set(vz, b[bo + 6] * .1, -vx).normalize(), Math.min(w, 1.2)); this.ball.quaternion.premultiply(this.bq); }
    m.makeScale(.34, 1, .34); m.setPosition(bx, .022, bz); sh.setMatrixAt(k++, m); while (k < sh.count) { m.makeScale(0, 0, 0); sh.setMatrixAt(k++, m); } sh.instanceMatrix.needsUpdate = true;
    if (dt > 0) { this.hist.unshift([bx, by, bz]); this.hist.length = Math.min(this.hist.length, 11); } this.trail.forEach((t, i) => { const h = this.hist[i + 1]; t.visible = !!h && sp > 17 && Math.hypot(h[0] - bx, h[2] - bz) < 8; if (t.visible) t.position.set(...h); });
    const c = ui.ctrl, on = c != null && c >= 0; this.ring.visible = this.arrow.visible = on; if (on) { const o = c * F, x = lerp(a[o], b[o], al), z = lerp(a[o + 1], b[o + 1], al); this.ring.position.set(x, .03, z); this.arrow.position.set(x, 2.35 + Math.sin(this.time * 5) * .06, z); this.arrow.rotation.y = this.time * 2; this.ring.material.color.set(ui.col || '#fff'); this.arrow.material.color.set(ui.col || '#fff'); } this.ring2.visible = ui.ctrl2 != null; if (ui.ctrl2 != null) this.ring2.position.set(b[ui.ctrl2 * F], .03, b[ui.ctrl2 * F + 1]);
    this.land.visible = by > 1.4 && !!ui.land; if (this.land.visible) this.land.position.set(ui.land.x, .03, ui.land.z); this.aim.visible = ui.aim != null; if (ui.aim != null) { this.aim.position.set(bx, .04, bz); this.aim.rotation.y = -ui.aim; this.aim.scale.x = 3.2 + (ui.pow || 0) * 5; }
    this.animateNet(dt); this.std.update(this.time, dt, this.excite);
    this.camera(cam, bx, by, bz, vx, vz, b, dt); this.r.render(this.scene, this.cam);
  }
  /* ---------- cameras ---------- */
  camera(c, bx, by, bz, vx, vz, s, dt) {
    const C = this.cam, P = TP, L = TL, asp = C.aspect; let fov = 30, k = 3.2, cut = c.cut; c.cut = false;
    if (c.mode === 'shoot') { const g = Math.sign(c.gx); P.set(c.gx - g * 21.5, 3.1, 1.6); L.set(c.gx, 1.25, 0); fov = 36; k = 6; }
    else if (c.mode === 'tv') { const zoom = c.zoom || 1, ax = clamp(bx + clamp(vx * .35, -5, 5), -44, 44), az = clamp(bz, -30, 30); P.set(ax * .93, 15.5 * zoom, 35 * zoom + az * .62); L.set(ax, .6, az * .8 - 1.2); fov = clamp(29 * 1.9 / asp, 25, 36); }
    else if (c.mode === 'behind') { const d = Math.atan2(-bz, c.gx - bx), r = 9.6, o = 1.5; P.set(bx - Math.cos(d) * r - Math.sin(d) * o, 3.5, bz - Math.sin(d) * r + Math.cos(d) * o); L.set(lerp(bx, c.gx, .42) - Math.sin(d) * .9, .55, lerp(bz, 0, .42) + Math.cos(d) * .9); fov = 32; k = 5; }
    else if (c.mode === 'corner') { P.set(bx * .96, 18, 57); L.set(bx * .92, .5, bz > 0 ? 18 : -8); fov = clamp(34 * 1.9 / asp, 30, 44); }
    else if (c.mode === 'hero') { // davanti al marcatore, girandogli piano intorno
      const o = c.i * F, x = s[o], z = s[o + 1]; c.t = (c.t || 0) + dt; c.f = c.f == null ? s[o + 3] : c.f + wrap(s[o + 3] - c.f) * (1 - Math.exp(-dt * 1.6)); const a = c.f + (c.side || 1) * (.75 - c.t * .16), r = 6.6 - Math.min(c.t, 3) * .3; P.set(clamp(x + Math.cos(a) * r, -55.6, 55.6), 1.25 + c.t * .12, clamp(z + Math.sin(a) * r, -36.4, 36.8)); L.set(x, 1.05, z); fov = clamp(35 * 1.9 / asp, 30, 46); k = 5; }
    else if (c.mode === 'replay') { const g = Math.sign(c.gx), d = c.side || (bz > 0 ? 1 : -1);
      if (c.v === 0) { P.set(c.gx - g * 11, 5.2, d * 26); L.set(bx, by * .6 + .2, bz); fov = 25; } // bordo campo
      else if (c.v === 1) { P.set(c.gx + g * 3.5, 3.1, -(c.z || 0) * .5 + d * 1.2); L.set(lerp(bx, c.gx - g * 10, .4), by * .6 + .6, bz * .9); fov = 46; } // dietro la porta
      else if (c.v === 2) { const X = c.sx ?? bx, Z = c.sz ?? bz, q = Math.atan2(-Z, c.gx - X); P.set(X - Math.cos(q) * 6.5 - Math.sin(q) * 1.6 * d, 2.3, Z - Math.sin(q) * 6.5 + Math.cos(q) * 1.6 * d); L.set(lerp(bx, c.gx, .3), by * .6 + .7, bz * .75); fov = 34; } // alle spalle del tiratore
      else if (c.v === 3) { P.set(c.gx - g * 8, 19, 5); L.set(lerp(clamp(bx, c.gx - 17, c.gx + 17), c.gx, .3), 0, bz * .7); fov = 40; } // dall'alto
      else { P.set(c.gx - g * .8, 1.7, d * 9.5); L.set(bx, by * .6 + .3, bz); fov = 34; } // raso terra, vicino al palo
      k = 9; }
    else if (c.mode === 'intro') { const u = c.t; if (c.v === 1) { P.set(lerp(3.6, 2.6, u), lerp(1.35, 1.9, u), lerp(-29.5, -27, u)); L.set(0, 1.25, lerp(-38, -36, u)); fov = 42; } // uscita dal tunnel
      else if (c.v > 1) { const d = c.v === 2 ? -1 : 1; P.set(d * lerp(11.5, 5, u), 1.5, -6.3 - .4 * u); L.set(d * lerp(9.6, 5.2, u), 1.22, -12); fov = 38; } // squadre schierate
      else { P.set(lerp(34, 22, u), lerp(17, 9, u), lerp(26, 20, u)); L.set(lerp(-34, -30, u), lerp(6.5, 7.5, u), lerp(-20, -14, u)); fov = 50; } k = 30; }
    else if (c.mode === 'menu') { const a = Math.sin(this.time * .18) * .09; P.set(c.dist || 4.7, 1.25, a * 3 + .1 + (c.shift ?? 0) * .4); L.set(0, 1, (c.shift ?? 0)); fov = clamp(33 * 2.16 / asp, 27, 58); k = 5; }
    const near = !(c.mode === 'tv' || c.mode === 'corner' || (P.z > 34)); this.near.visible = near;
    if (cut) { this.camPos.copy(P); this.look.copy(L); C.fov = fov; } else { const e = 1 - Math.exp(-dt * k); this.camPos.lerp(P, e); this.look.lerp(L, e); C.fov += (fov - C.fov) * e; }
    C.position.copy(this.camPos); if (this.shake > 0) { this.shake -= dt; C.position.y += Math.sin(this.time * 60) * this.shake * .12; } C.lookAt(this.look); C.updateProjectionMatrix(); this.key.target.position.set(bx * .9, 0, bz * .8); if (c.mode === 'menu') this.key.position.set(26, 22, 24); else this.key.position.set(bx * .9 - 26, 44, bz * .8 + 30);
  }
  size(w, h) { this.r.setPixelRatio(Math.min(devicePixelRatio || 1, [1, 1.5, 2][this.q]) * (this.res || 1)); this.r.setSize(w, h, false); this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); }
  // Lower the internal resolution when frames run slow, raise it again when there is headroom.
  // Abbassa la risoluzione solo se serve davvero: se i fotogrammi non aumentano (telefono in risparmio energetico) torna com'era.
  pace(dt, w, h) { this.ft = (this.ft || .016) * .97 + dt * .03; this.pt = (this.pt || 0) + dt; if (this.pt < 2.5 || this.capped) return; this.pt = 0; const o = this.res || 1; let n = o; if (this.try) { if (this.ft > this.try.ft * .9) { n = this.try.res; this.capped = true; } this.try = null; } else if (this.ft > .023 && o > .55) { this.try = { ft: this.ft, res: o }; n = Math.max(.55, o - .15); } if (n !== o) { this.res = n; this.size(w, h); } }
  dispose() { this.scene.traverse(o => { if (o.geometry) o.geometry.dispose(); const m = o.material; if (m) (Array.isArray(m) ? m : [m]).forEach(x => { if (x.map) x.map.dispose(); x.dispose(); }); }); this.r.dispose(); }
}
const TC = new T.Color(), TV = new T.Vector3(), TP = new T.Vector3(), TL = new T.Vector3();
