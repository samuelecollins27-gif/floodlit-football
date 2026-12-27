// Everything you see on the pitch: stadium, players, ball, cameras. Draws from plain snapshots so live play and replays share one path.
import * as T from './vendor/three.module.min.js';
import { PX, PZ, GOAL_W, GOAL_H } from './sim.js';
import { Actors } from './player.js';

export const ACTS = [null, 'pass', 'kick', 'shoot', 'head', 'tackle', 'slide', 'dive', 'catch', 'reach', 'fall', 'stumble', 'throw', 'throwing', 'celebrate', 'sad', 'skill', 'chest'];
const AI = new Map(ACTS.map((a, i) => [a, i]));
export const N = 23, F = 12, SNAP = N * F + 8;
export { SKIN, HAIR } from './player.js';
const lerp = (a, b, t) => a + (b - a) * t, clamp = (v, a, b) => v < a ? a : v > b ? b : v, wrap = a => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };
const hash = n => { let h = n ^ 0x9e3779b9; h = Math.imul(h ^ h >>> 16, 0x45d9f3b); h = Math.imul(h ^ h >>> 16, 0x45d9f3b); return ((h ^ h >>> 16) >>> 0) / 2 ** 32; };
// Neutral default look, varied by id only. It is not a likeness; the squad screen lets you change it.
// I più riconoscibili hanno un aspetto impostato a mano: [pelle, colore capelli, taglio]
const KNOWN = { Rashford: [4, 0, 0], Grealish: [1, 2, 1, 1], 'Van de Ven': [0, 3, 0], 'Ekitiké': [4, 0, 2], Haaland: [0, 4, 1], Saka: [4, 0, 0], 'M.Salah': [2, 0, 2, 2], Palmer: [1, 1, 0], 'Ødegaard': [0, 3, 0], Virgil: [3, 0, 4, 2], 'B.Fernandes': [1, 0, 0], Rice: [1, 1, 0], Donnarumma: [1, 0, 0], Isak: [3, 0, 0] }, known = new Map();
export const learnLooks = L => { for (const p of L) if (KNOWN[p.n]) { const [skin, hair, style, beard = 0] = KNOWN[p.n]; known.set(p.id, { skin, hair, style, beard }); } };
export const defaultLook = id => known.get(id) || ({ skin: Math.floor(hash(id) * 6), hair: Math.floor(hash(id + 9) * 5), style: [0, 3, 1, 2, 0, 3, 5, 0, 4, 1][Math.floor(hash(id + 77) * 10)], beard: [0, 0, 1, 0, 2, 1][Math.floor(hash(id + 31) * 6)] });

export function capture(sim, out = new Float32Array(SNAP)) {
  let i = 0;
  const put = (p, off) => { out[i] = p.x; out[i + 1] = off ? 90 : p.z; out[i + 2] = p.y || 0; out[i + 3] = p.face; out[i + 4] = p.vx; out[i + 5] = p.vz; out[i + 6] = AI.get(p.act || null) || 0; out[i + 7] = p.actT || 0; out[i + 8] = p.actD || 1; out[i + 9] = p.actS || 1; out[i + 10] = p.diveY || 0; out[i + 11] = p.gk ? (sim.holder === p ? 2 : 1) : 0; i += F; };
  for (const t of sim.teams) for (const p of t.players) put(p, p.off); put(sim.ref, false);
  const b = sim.ball; out[i++] = b.x; out[i++] = b.y; out[i++] = b.z; out[i++] = b.vx; out[i++] = b.vy; out[i++] = b.vz; out[i++] = b.wy; out[i++] = sim.time; return out;
}

const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
const tex = (c, srgb = true) => { const t = new T.CanvasTexture(c); if (srgb) t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t; };
export const lum = h => { const n = parseInt(h.slice(1), 16); return ((n >> 16) * .3 + (n >> 8 & 255) * .59 + (n & 255) * .11) / 255; };
export const colDist = (a, b) => { const x = parseInt(a.slice(1), 16), y = parseInt(b.slice(1), 16); return Math.hypot((x >> 16) - (y >> 16), ((x >> 8 & 255) - (y >> 8 & 255)) * 1.2, (x & 255) - (y & 255)); };

/* ---------- geometry helpers ---------- */
const lathe = (pts, seg, sx = 1, sz = 1) => { const g = new T.LatheGeometry(pts.map(p => new T.Vector2(p[0], p[1])), seg); g.scale(sx, 1, sz); g.computeVertexNormals(); return g; };
function merge(list) {
  let n = 0, m = 0; list.forEach(g => { n += g.attributes.position.count; m += g.index.count; }); const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2), idx = []; let o = 0;
  list.forEach(g => { pos.set(g.attributes.position.array, o * 3); nor.set(g.attributes.normal.array, o * 3); if (g.attributes.uv) uv.set(g.attributes.uv.array, o * 2); for (const k of g.index.array) idx.push(k + o); o += g.attributes.position.count; });
  const r = new T.BufferGeometry(); r.setAttribute('position', new T.BufferAttribute(pos, 3)); r.setAttribute('normal', new T.BufferAttribute(nor, 3)); r.setAttribute('uv', new T.BufferAttribute(uv, 2)); r.setIndex(idx); return r;
}
function quads(list, y, mat) { // list of [x1,z1,x2,z2,x3,z3,x4,z4]
  const p = [], ix = []; list.forEach((q, i) => { for (let k = 0; k < 4; k++) p.push(q[k * 2], y, q[k * 2 + 1]); const o = i * 4; ix.push(o, o + 1, o + 2, o, o + 2, o + 3); });
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(p.map((_, i) => i % 3 === 1 ? 1 : 0), 3)); g.setIndex(ix); return new T.Mesh(g, mat);
}

export class View {
  constructor(cv, quality) {
    this.cv = cv; this.q = quality; const r = this.r = new T.WebGLRenderer({ canvas: cv, antialias: quality > 0, powerPreference: 'high-performance' });
    r.toneMapping = T.ACESFilmicToneMapping; r.toneMappingExposure = 1.12; r.shadowMap.enabled = quality > 0; r.shadowMap.type = T.PCFSoftShadowMap;
    const s = this.scene = new T.Scene(); s.background = new T.Color('#1a2b47'); s.fog = new T.Fog('#22344f', 90, 300);
    this.cam = new T.PerspectiveCamera(30, 2, .3, 420); this.look = new T.Vector3(); this.camPos = new T.Vector3(0, 20, 50); this.time = 0; this.excite = .25; this.shake = 0;
    s.add(new T.HemisphereLight('#f1f5ff', '#6b7d58', 2.0));
    const key = this.key = new T.DirectionalLight('#fff7ea', 2.1); key.position.set(-30, 48, 34); s.add(key, key.target);
    const rim = new T.DirectionalLight('#dfe9ff', .9); rim.position.set(35, 36, -50); s.add(rim);
    if (quality > 0) { key.castShadow = true; key.shadow.mapSize.set(quality > 1 ? 2048 : 1024, quality > 1 ? 2048 : 1024); key.shadow.intensity = .8; key.shadow.radius = 3; const c = key.shadow.camera; c.left = -30; c.right = 30; c.top = 26; c.bottom = -26; c.near = 5; c.far = 130; key.shadow.bias = -.0006; key.shadow.normalBias = .03; }
    this.pitch(); this.goals = [this.goal(-1), this.goal(1)]; this.stadium(); this.people(); this.ballMesh(); this.markers();
  }

  pitch() {
    const [c, g] = canvas(256, 256); g.fillStyle = '#fff'; g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 5200; i++) { const v = 150 + Math.random() * 105 | 0; g.strokeStyle = `rgba(${v - 14},${v},${v - 24},.55)`; const x = Math.random() * 256, y = Math.random() * 256; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.random() * 3 - 1.5, y - 3 - Math.random() * 7); g.stroke(); }
    const t = tex(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = this.q ? 8 : 2; const mat = new T.MeshLambertMaterial({ map: t, vertexColors: true });
    const pos = [], col = [], uv = [], nor = [], A = new T.Color('#4a7f34'), B = new T.Color('#568c3d'), D = new T.Color('#3c6b2c'), k = new T.Color(), xs = [-64, -PX]; for (let i = 1; i <= 18; i++) xs.push(-PX + i * 105 / 18); xs.push(64); const zs = [-44, -PZ]; for (let i = 1; i <= 8; i++) zs.push(-PZ + i * 8.5); zs.push(44);
    for (let i = 0; i < xs.length - 1; i++) for (let j = 0; j < zs.length - 1; j++) {
      const x0 = xs[i], x1 = xs[i + 1], z0 = zs[j], z1 = zs[j + 1], out = i === 0 || j === 0 || i === xs.length - 2 || j === zs.length - 2; k.copy(out ? D : i % 2 ? A : B); if (!out && j % 2) k.multiplyScalar(.94);
      for (const [x, z] of [[x0, z0], [x0, z1], [x1, z1], [x0, z0], [x1, z1], [x1, z0]]) { pos.push(x, 0, z); nor.push(0, 1, 0); uv.push(x / 3.2, z / 3.2); col.push(k.r, k.g, k.b); }
    }
    const G = new T.BufferGeometry(); G.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); G.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); G.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); G.setAttribute('color', new T.Float32BufferAttribute(col, 3)); const m = new T.Mesh(G, mat); m.receiveShadow = true; this.scene.add(m);
    const L = [], w = .07, line = (x1, z1, x2, z2) => { const l = Math.hypot(x2 - x1, z2 - z1), nx = -(z2 - z1) / l * w, nz = (x2 - x1) / l * w; L.push([x1 + nx, z1 + nz, x2 + nx, z2 + nz, x2 - nx, z2 - nz, x1 - nx, z1 - nz]); }, arc = (x, z, r, a, b, n = 40) => { for (let i = 0; i < n; i++) { const p = a + (b - a) * i / n, q = a + (b - a) * (i + 1) / n; line(x + Math.cos(p) * r, z + Math.sin(p) * r, x + Math.cos(q) * r, z + Math.sin(q) * r); } };
    const dot = x => { for (let i = 0; i < 12; i++) { const p = i * .5236, q = p + .5236; L.push([x, 0, x + Math.cos(q) * .13, Math.sin(q) * .13, x + Math.cos(p) * .13, Math.sin(p) * .13, x, 0]); } };
    for (const s of [-1, 1]) { line(-PX, s * PZ, PX, s * PZ); line(s * PX, -PZ, s * PX, PZ); for (const [d, h] of [[16.5, 20.16], [5.5, 9.16]]) { line(s * (PX - d), -h, s * (PX - d), h); for (const q of [-1, 1]) line(s * PX, q * h, s * (PX - d), q * h); } const a = Math.acos(5.5 / 9.15), c0 = s > 0 ? Math.PI : 0; arc(s * (PX - 11), 0, 9.15, c0 - a, c0 + a, 18); dot(s * (PX - 11)); for (const q of [-1, 1]) arc(s * PX, q * PZ, 1, s > 0 ? (q > 0 ? Math.PI : Math.PI / 2) : (q > 0 ? -Math.PI / 2 : 0), s > 0 ? (q > 0 ? Math.PI * 1.5 : Math.PI) : (q > 0 ? 0 : Math.PI / 2), 6); }
    line(0, -PZ, 0, PZ); arc(0, 0, 9.15, 0, Math.PI * 2, 56); dot(0);
    const lines = quads(L, .012, new T.MeshLambertMaterial({ color: '#f4f7f1', side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); lines.receiveShadow = true; this.scene.add(lines);
    const pole = new T.CylinderGeometry(.02, .02, 1.5, 6), pm = new T.MeshLambertMaterial({ color: '#f5f5f5' }), fm = this.flagMat = new T.MeshLambertMaterial({ color: '#e33', side: T.DoubleSide });
    for (const x of [-1, 1]) for (const z of [-1, 1]) { const a = new T.Mesh(pole, pm); a.position.set(x * PX, .75, z * PZ); const f = new T.Mesh(new T.PlaneGeometry(.42, .3), fm); f.position.set(x * PX + .22, 1.33, z * PZ); this.scene.add(a, f); }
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

  stadium() {
    const G = this.stands = new T.Group(); this.near = new T.Group(); this.scene.add(G, this.near);
    const conc = new T.MeshLambertMaterial({ color: '#28313f' }), roof = new T.MeshLambertMaterial({ color: '#131a26', side: T.DoubleSide }), edge = new T.MeshBasicMaterial({ color: '#dbe7ff' }); this.seatMat = new T.MeshLambertMaterial({ color: '#7a1420' });
    this.parts = []; const add = (grp, cx, cz, rot, len, kind) => { const seats = [[], []], root = new T.Group(), up = new T.Group(), rfg = new T.Group(); let g = root; root.position.set(cx, 0, cz); root.rotation.y = rot; grp.add(root); root.add(up, rfg); this.parts.push({ kind, root, up, rfg, seats, grp });
      // local: +z points away from the pitch
      const slab = (z0, y0, z1, y1, m) => { const l = Math.hypot(z1 - z0, y1 - y0), a = new T.Mesh(new T.PlaneGeometry(len, l), m); a.rotation.x = -Math.PI / 2 + Math.atan2(y1 - y0, z1 - z0); a.position.set(0, (y0 + y1) / 2, (z0 + z1) / 2); a.rotation.z = 0; a.material.side = T.DoubleSide; g.add(a); };
      slab(0, 1.1, 15, 8.4, this.seatMat); g = up; slab(14, 11.4, 29, 23, this.seatMat); g = root; const face = (y0, y1, z, m) => { const a = new T.Mesh(new T.PlaneGeometry(len, y1 - y0), m); a.position.set(0, (y0 + y1) / 2, z); a.rotation.y = Math.PI; g.add(a); };
      face(0, 1.1, 0, conc); g = up; face(8.4, 11.4, 14, conc); const led = new T.Mesh(new T.PlaneGeometry(len, .22), edge); led.position.set(0, 11.2, 13.94); led.rotation.y = Math.PI; g.add(led); g = rfg; face(23, 30, 29, conc);
      const rf = new T.Mesh(new T.PlaneGeometry(len, 24), roof); rf.rotation.x = Math.PI / 2 - .09; rf.position.set(0, 29.5, 18); g.add(rf); const strip = new T.Mesh(new T.BoxGeometry(len, .5, .3), edge); strip.position.set(0, 28.35, 6); g.add(strip);
      g = root; g.updateMatrixWorld(true); const v = new T.Vector3();
      for (const [z0, y0, z1, y1, rows, tr] of [[.6, 1.5, 14.6, 8.4, 15, 0], [14.8, 12, 28.4, 22.6, 14, 1]]) for (let r = 0; r < rows; r++) { const u = r / rows, n = Math.floor(len / .72); for (let i = 0; i < n; i++) { v.set(-len / 2 + (i + .5 + Math.random() * .3) * len / n, lerp(y0, y1, u), lerp(z0, z1, u)).applyMatrix4(g.matrixWorld); seats[tr].push([v.x, v.y, v.z, rot]); } } };
    add(G, 0, -39.5, Math.PI, 104, 'side'); add(this.near, 0, 39.5, 0, 104, 'side'); add(G, 58.5, 0, Math.PI / 2, 66, 'end'); add(G, -58.5, 0, -Math.PI / 2, 66, 'end');
    for (const x of [-1, 1]) for (const z of [-1, 1]) add(z > 0 ? this.near : G, x * 56.5, z * 37.5, Math.atan2(x, z), 13, 'corner');
    // crowd: instanced cards shaped into head and shoulders in the shader
    const make = (list, grp, frac) => { const pick = list.filter(() => Math.random() < frac), n = pick.length, off = new Float32Array(n * 4), col = new Float32Array(n * 3), ph = new Float32Array(n * 2); pick.forEach((p, i) => { off.set(p.slice(0, 4), i * 4); ph[i * 2] = Math.random(); ph[i * 2 + 1] = Math.random(); }); const q = new T.PlaneGeometry(.62, .95), g = new T.InstancedBufferGeometry(); g.index = q.index; g.setAttribute('position', q.attributes.position); g.setAttribute('uv', q.attributes.uv); g.setAttribute('off', new T.InstancedBufferAttribute(off, 4)); g.setAttribute('col', new T.InstancedBufferAttribute(col, 3)); g.setAttribute('ph', new T.InstancedBufferAttribute(ph, 2)); g.instanceCount = n; const m = new T.Mesh(g, this.crowdMat); m.frustumCulled = false; grp.add(m); return { m, pick, n }; };
    this.crowdMat = new T.ShaderMaterial({ uniforms: { t: { value: 0 }, ex: { value: .2 }, flash: { value: 0 } }, vertexShader: `attribute vec4 off;attribute vec3 col;attribute vec2 ph;uniform float t,ex,flash;varying vec2 u;varying vec3 c;varying float f,s;void main(){u=uv;c=col;s=ph.y;float up=max(0.,sin(t*(5.+ph.x*4.)+ph.x*40.));float stand=step(ph.y,ex);vec3 p=position;p.y+=.35+up*ex*.42*stand+stand*.12;float a=off.w;vec3 q=vec3(p.x*cos(a)+p.z*sin(a),p.y,-p.x*sin(a)+p.z*cos(a))+off.xyz;f=step(.9985,fract(sin(floor(t*9.)*ph.x*91.7+ph.y*47.3)*4375.5))*flash;vec4 mv=viewMatrix*vec4(q,1.);gl_Position=projectionMatrix*mv;}`,
      fragmentShader: `varying vec2 u;varying vec3 c;varying float f,s;void main(){vec2 p=u-.5;float head=length((p-vec2(0.,.3))*vec2(1.15,1.5));float body=step(abs(p.x),.36-max(0.,p.y)*.5)*step(p.y,.16);if(head>.17&&body<.5)discard;vec3 k=head<.17?mix(vec3(.62,.42,.3),vec3(.25,.15,.1),s):c;gl_FragColor=vec4(k*(.42+.35*u.y)+f*3.*step(length(p-vec2(.1,.12)),.09),1.);}`, side: T.DoubleSide });
    const fr = [.28, .6, .92][this.q]; this.crowds = this.parts.flatMap(p => p.seats.map((q, i) => { const c = make(q, p.grp, p.grp === this.near ? fr * .7 : fr); if (i) p.crowdUp = c.m; else p.crowd = c.m; return c; }));
    { // alberi e cielo dietro il campo, visibili finché lo stadio è piccolo
      const [sc, sx] = canvas(2048, 128); for (const [n, base, col] of [[150, 62, '#1b2c33'], [190, 84, '#12211d']]) for (let i = 0; i < n; i++) { const X = Math.random() * 2048, w = 14 + Math.random() * 26, h = 16 + Math.random() * 30; sx.fillStyle = col; for (const d of [-2048, 0, 2048]) { for (let j = 0; j < 6; j++) { sx.beginPath(); sx.ellipse(X + d + (Math.random() - .5) * w, base - h * .4 + (Math.random() - .5) * h, w * .36, h * .34, 0, 0, 7); sx.fill(); } sx.fillRect(X + d - w, base, w * 2, 128 - base); } } const t = tex(sc); t.wrapS = T.RepeatWrapping; t.repeat.x = 2; const sky = new T.Mesh(new T.CylinderGeometry(150, 150, 34, 48, 1, true), new T.MeshBasicMaterial({ map: t, side: T.BackSide, transparent: true, fog: false })); sky.position.y = 13; this.scene.add(sky); const gd = new T.Mesh(new T.CircleGeometry(170, 40), new T.MeshLambertMaterial({ color: '#142018' })); gd.rotation.x = -Math.PI / 2; gd.position.y = -.06; this.scene.add(gd); }
    // LED boards
    const [c, x] = canvas(2048, 64); this.ledC = x; this.ledT = tex(c); this.ledT.wrapS = T.RepeatWrapping; const lm = new T.MeshBasicMaterial({ map: this.ledT }), bk = new T.MeshLambertMaterial({ color: '#10151d' }), board = (w, X, Z, r, grp) => { const g = new T.PlaneGeometry(w, .95), a = g.attributes.uv; for (let i = 0; i < a.count; i++) a.setX(i, a.getX(i) * w / 34); const m = new T.Mesh(g, lm); m.position.set(X, .5, Z); m.rotation.y = r; const h = new T.Mesh(new T.BoxGeometry(w, .95, .12), bk); h.position.set(X - Math.sin(r) * .08, .49, Z - Math.cos(r) * .08); h.rotation.y = r; grp.add(m, h); };
    board(102, 0, -37.6, 0, G); board(102, 0, 38.2, Math.PI, this.near); for (const s of [-1, 1]) for (const z of [-1, 1]) board(24, s * 57, z * 20, -s * Math.PI / 2, G);
    // floodlights: glow cards along the roof line and corner masts
    const [gc, gx] = canvas(128, 128), gr = gx.createRadialGradient(64, 64, 2, 64, 64, 64); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.12, 'rgba(235,243,255,.75)'); gr.addColorStop(.4, 'rgba(160,195,255,.14)'); gr.addColorStop(1, 'rgba(120,160,255,0)'); gx.fillStyle = gr; gx.fillRect(0, 0, 128, 128);
    const sm = new T.SpriteMaterial({ map: tex(gc), blending: T.AdditiveBlending, depthWrite: false, fog: false, transparent: true }); const lamp = (X, Y, Z, s) => { const p = new T.Sprite(sm); p.position.set(X, Y, Z); p.scale.setScalar(s); this.scene.add(p); return p; }; this.roofLamps = [];
    for (let i = -3; i <= 3; i++) this.roofLamps.push(lamp(i * 14, 28.6, -45, 9)); for (const s of [-1, 1]) for (const z of [-20, 0, 20]) this.roofLamps.push(lamp(s * 64.5, 28.6, z, 9)); const mast = new T.MeshLambertMaterial({ color: '#3a4454' }); for (const X of [-1, 1]) for (const Z of [-1, 1]) { const m = new T.Mesh(new T.CylinderGeometry(.35, .7, 42, 6), mast); m.position.set(X * 74.5, 21, Z * 56.5); this.scene.add(m); } for (const X of [-1, 1]) for (const Z of [-1, 1]) lamp(X * 74, 42, Z * 56, 26);
  }
  // Lo stadio cresce con il livello del club: 1 tribune basse, 5 impianto completo
  stadiumLevel(l) { for (const p of this.parts) { const lower = l >= { side: 1, end: 2, corner: 3 }[p.kind], upper = l >= { side: 3, end: 4, corner: 5 }[p.kind], roof = upper && l >= 4; p.root.visible = lower; p.crowd.visible = lower; p.up.visible = upper; p.crowdUp.visible = upper; p.rfg.visible = roof; } this.roofLamps.forEach(m => { m.visible = l >= 4; }); }
  dress(home, away, text) { // crowd, boards and seats in club colours
    this.seatMat.color.set(home[0]).multiplyScalar(lum(home[0]) > .7 ? .35 : .5); this.flagMat.color.set(home[0]); const H = home.slice(0, 2).map(c => new T.Color(c)), A = away.slice(0, 2).map(c => new T.Color(c)), O = ['#20242c', '#39404d', '#c9ccd2', '#4d3b32', '#253a5c'].map(c => new T.Color(c));
    for (const { m, pick, n } of this.crowds) { const a = m.geometry.attributes.col; for (let i = 0; i < n; i++) { const p = pick[i], r = Math.random(), isA = p[0] > 40 && p[2] < -12, c = r < .5 ? (isA ? A : H)[0] : r < .66 ? (isA ? A : H)[1] : O[Math.random() * 5 | 0]; a.setXYZ(i, c.r, c.g, c.b); } a.needsUpdate = true; }
    const x = this.ledC; x.fillStyle = home[0]; x.fillRect(0, 0, 2048, 64); x.fillStyle = away[0]; x.fillRect(1024, 0, 1024, 64); x.font = '800 44px Archivo, Arial, sans-serif'; x.textBaseline = 'middle'; x.textAlign = 'center'; text.forEach((t, i) => { x.fillStyle = lum(i ? away[0] : home[0]) > .55 ? '#101318' : '#ffffff'; x.fillText(t.toUpperCase(), 512 + i * 1024, 35, 980); }); this.ledT.needsUpdate = true;
  }

  people() {
    this.men = new Actors(this.scene, N, this.q); this.actors = this.men.a; this.tm = new T.Matrix4();
    const [sc, sx] = canvas(64, 64), g = sx.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(0,0,0,.9)'); g.addColorStop(.6, 'rgba(0,0,0,.35)'); g.addColorStop(1, 'rgba(0,0,0,0)'); sx.fillStyle = g; sx.fillRect(0, 0, 64, 64); const pg = new T.PlaneGeometry(1, 1); pg.rotateX(-Math.PI / 2); this.sh = new T.InstancedMesh(pg, new T.MeshBasicMaterial({ map: tex(sc), transparent: true, opacity: this.q ? .13 : .3, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }), (N + 1) * 5); this.sh.frustumCulled = false; this.sh.renderOrder = 1; this.scene.add(this.sh);
  }
  // actors: [{kit:[shirt,trim,shorts,socks,pattern], num, look, gk}]
  setActor(i, a) { this.men.set(i, a); }
  ballMesh() {
    const [c, x] = canvas(256, 128); x.fillStyle = '#fbfbfb'; x.fillRect(0, 0, 256, 128); x.fillStyle = '#1b2230'; for (const [u, v, r] of [[20, 64, 13], [84, 40, 12], [84, 92, 12], [148, 64, 13], [212, 40, 12], [212, 92, 12], [52, 14, 14], [180, 14, 14], [116, 114, 14], [244, 114, 14]]) { x.beginPath(); for (let i = 0; i < 5; i++) x.lineTo(u + Math.cos(i * 1.257) * r, v + Math.sin(i * 1.257) * r); x.fill(); } x.strokeStyle = '#ff4b2e'; x.lineWidth = 2.5; for (let i = 0; i < 8; i++) { x.beginPath(); x.moveTo(i * 36, 0); x.bezierCurveTo(i * 36 + 30, 40, i * 36 - 30, 90, i * 36, 128); x.stroke(); }
    this.ball = new T.Mesh(new T.SphereGeometry(.125, 18, 14), new T.MeshStandardMaterial({ map: tex(c), roughness: .35 })); this.ball.castShadow = true; this.scene.add(this.ball); this.bq = new T.Quaternion(); this.trail = Array.from({ length: 10 }, (_, i) => { const m = new T.Mesh(new T.SphereGeometry(.1, 8, 6), new T.MeshBasicMaterial({ color: '#fff', transparent: true, opacity: .16 * (1 - i / 10), depthWrite: false })); m.visible = false; this.scene.add(m); return m; }); this.hist = [];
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
    this.animateNet(dt); this.ledT.offset.x = (this.time * .025) % 1; const U = this.crowdMat.uniforms; U.t.value = this.time; U.ex.value += (this.excite - U.ex.value) * .05; U.flash.value = this.excite > .7 ? 1 : .35;
    this.camera(cam, bx, by, bz, vx, vz, b, dt); this.r.render(this.scene, this.cam);
  }
  /* ---------- cameras ---------- */
  camera(c, bx, by, bz, vx, vz, s, dt) {
    const C = this.cam, P = TP, L = TL, asp = C.aspect; let fov = 30, k = 3.2, cut = c.cut; c.cut = false;
    if (c.mode === 'shoot') { const g = Math.sign(c.gx); P.set(c.gx - g * 21.5, 3.1, 1.6); L.set(c.gx, 1.25, 0); fov = 36; k = 6; }
    else if (c.mode === 'tv') { const zoom = c.zoom || 1, ax = clamp(bx + clamp(vx * .35, -5, 5), -44, 44), az = clamp(bz, -30, 30); P.set(ax * .93, 15.5 * zoom, 35 * zoom + az * .62); L.set(ax, .6, az * .8 - 1.2); fov = clamp(29 * 1.9 / asp, 25, 36); }
    else if (c.mode === 'behind') { const d = Math.atan2(-bz, c.gx - bx), r = 9.6, o = 1.5; P.set(bx - Math.cos(d) * r - Math.sin(d) * o, 3.5, bz - Math.sin(d) * r + Math.cos(d) * o); L.set(lerp(bx, c.gx, .42) - Math.sin(d) * .9, .55, lerp(bz, 0, .42) + Math.cos(d) * .9); fov = 32; k = 5; }
    else if (c.mode === 'corner') { P.set(bx * .96, 18, 57); L.set(bx * .92, .5, bz > 0 ? 18 : -8); fov = clamp(34 * 1.9 / asp, 30, 44); }
    else if (c.mode === 'hero') { const o = c.i * F, x = s[o], z = s[o + 1], a = this.time * .35 + (c.a0 || 0); P.set(x + Math.cos(a) * 5.4, 1.5, z + Math.sin(a) * 5.4); L.set(x, 1.25, z); fov = 34; k = 4; }
    else if (c.mode === 'replay') { const g = Math.sign(c.gx); if (c.v === 0) { P.set(c.gx - g * 13, 2.6, bz > 0 ? 21 : -21); L.set(bx, by * .8 + .5, bz); fov = 30; } else if (c.v === 1) { P.set(c.gx + g * 7.5, 4.2, bz * .3); L.set(bx, by * .7 + .3, bz); fov = 42; } else { P.set(bx - g * 9, 5, bz + 9); L.set(bx, by * .7 + .6, bz); fov = 36; } k = 6; }
    else if (c.mode === 'intro') { const u = c.t; P.set(lerp(-46, -8, u), lerp(24, 9, u), lerp(30, 27, u)); L.set(lerp(10, 0, u), lerp(8, 1, u), lerp(-20, 0, u)); fov = 44; k = 30; }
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
const TV = new T.Vector3(), TP = new T.Vector3(), TL = new T.Vector3();
