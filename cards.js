// Disegni dei menu: ritratti dei giocatori, trofei, pianta dello stadio, strada degli osservatori.
import { SKIN, HAIR, FACES } from './player.js';
const hex = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)), mix = (a, b, t) => { const p = hex(a), q = hex(b); return '#' + p.map((v, i) => Math.round(v + (q[i] - v) * t).toString(16).padStart(2, '0')).join(''); };
const hash = n => { let h = n ^ 0x9e3779b9; h = Math.imul(h ^ h >>> 16, 0x45d9f3b); h = Math.imul(h ^ h >>> 16, 0x45d9f3b); return ((h ^ h >>> 16) >>> 0) / 2 ** 32; };

/* ---------- ritratti ---------- */
// gli stessi volti di player.js: mezza larghezza di zigomi, mascella e mento, altezza del mento, narici, naso lungo, sopracciglia folte e arcuate, bocca, labbra, distanza degli occhi, orecchie, età, lentiggini
const FORM = [[20, 16, 7, 70, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0], [20.3, 17.5, 8.5, 70, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0], [21.4, 20.4, 10.6, 69.4, 1.19, 0.3, 1, -1, 0, 0, 0, 0, 0.35, 0], [18.6, 13.4, 4.8, 75.3, 0.93, 1.8, 0.2, 0, 0, 0, 0, 0.6, 0.15, 0], [22, 17.8, 7.6, 66.9, 1.15, -1, 0.3, 0.8, 0, 0, 0, 0, 0, 0.5], [20.3, 14.7, 5.9, 71.2, 1.15, 0.3, 0, 0.6, 1, 3, 0, 0, 0, 0], [19.7, 16.8, 7.6, 71.6, 1.07, 1.8, 1.1, -0.5, 0, 0, -1, 1.2, 0.8, 0], [20.8, 12.4, 3.9, 70.6, 1, -0.7, -0.4, 1.1, -1, 1, 1.5, 0, 0, 0], [21.4, 19.1, 8.7, 70, 1.38, 0.3, 0.7, 0, 1.2, 3.5, 0, 0, 0.55, 0], [19.2, 18, 9, 73.3, 0.89, 0, 0.6, 0, 0.7, 0, 0, 0, 0.1, 0], [18.9, 15, 6.2, 74.2, 1.11, 0.7, 0, 0.5, 0, 2, 1, 1.8, 0, 0], [22.2, 19.3, 8.1, 70.9, 1.26, 1, 0.9, 0.2, 0.5, 0, 0, 0, 1, 0]];
const SZ = 200, done = new Map();
export const faceOf = (look, id) => Math.floor(look.face ?? id) % FACES;
function draw(look, kit, id) {
  const c = document.createElement('canvas'); c.width = c.height = SZ; const x = c.getContext('2d'); x.scale(SZ / 100, SZ / 100); x.lineCap = x.lineJoin = 'round';
  const [w, j, m, my, nz, nl, bt, ba, mw, lp, es, er, ag, fk] = FORM[faceOf(look, id) % FORM.length], sk = SKIN[look.skin] || SKIN[0], hr = HAIR[look.hair] || HAIR[0], sh = mix(sk, '#2a1420', .26), dk = mix(sk, '#1a0f16', .55), hl = mix(hr, '#ffffff', .16), v = hash(id + 5), v2 = hash(id + 17), st = look.style || 0, bd = look.beard || 0;
  const P = (d, f) => { x.fillStyle = f; x.fill(new Path2D(d)); }, L = (d, s, k) => { x.strokeStyle = s; x.lineWidth = k; x.stroke(new Path2D(d)); }, l = 50 - w, r = 50 + w, clip = (d, f) => { x.save(); x.clip(new Path2D(d)); f(); x.restore(); };
  const head = `M${l} 36C${l} 12 ${r} 12 ${r} 36L${r - .4} 47C${r - 1} 57 ${50 + j} 62 ${50 + m} ${my}Q50 ${my + 3} ${50 - m} ${my}C${50 - j} 62 ${l + 1} 57 ${l + .4} 47Z`;
  // capelli dietro la testa
  if (st === 1) P(`M${l - 3} 34C${l - 4} 52 ${l - 1} 60 ${l + 5} 62H${r - 5}C${r + 1} 60 ${r + 4} 52 ${r + 3} 34Z`, mix(hr, '#000000', .25));
  if (st === 4) { P('M56 12C58 0 74 0 74 10 74 17 64 19 58 17Z', hr); L('M58 13Q64 6 70 8', hl, 1.6); }
  if (st === 2) for (const [a, b, q] of [[50, 16, 15], [36, 19, 12], [64, 19, 12], [l, 30, 9.5], [r, 30, 9.5], [l - 1, 40, 7], [r + 1, 40, 7]]) { x.fillStyle = hr; x.beginPath(); x.arc(a, b, q, 0, 7); x.fill(); }
  // collo e maglia
  P(`M${50 - w * .58} 54H${50 + w * .58}V84L50 92 ${50 - w * .58} 84Z`, sh); P(`M${50 - w * .58} 60Q50 ${my + 12} ${50 + w * .58} 60V70Q50 ${my + 14} ${50 - w * .58} 70Z`, mix(sh, '#1a0f16', .25));
  const body = 'M4 101C5 88 16 82 37 76L50 88 63 76C84 82 95 88 96 101Z'; P(body, kit[0]);
  clip(body, () => { if (kit[4] === 'stripes') for (const a of [12, 31, 50, 69, 88]) { x.fillStyle = kit[1]; x.fillRect(a - 4.5, 70, 9, 40); } if (kit[4] === 'sash') P('M10 74 26 70 84 104 60 104Z', kit[1]); if (kit[4] === 'sleeves') P('M0 70H21L15 104H0ZM100 70H79L85 104H100Z', kit[1]); P('M62 70 100 78V104H70Z', '#0000002b'); });
  L('M37 76 50 88 63 76', kit[1], 3.4);
  // orecchie e testa
  for (const s of [-1, 1]) { x.fillStyle = s < 0 ? sk : sh; x.beginPath(); x.ellipse(50 + s * (w + .8 + er * .4), 45, 3.6 + er * .4, 6 + er * .4, s * .12, 0, 7); x.fill(); }
  P(head, sk); clip(head, () => { P(`M${56 + v * 3} 8C${52 + v * 3} 30 62 40 ${59 + v2 * 2} 52 57 60 60 66 54 80H90V8Z`, sh); });
  // barba
  if (bd) clip(`M0 0H100V${my + (bd === 2 ? 6 : 2)}H0Z`, () => { const g = bd === 2 ? 2.2 : 0, B = `M${l - g * .3} 44L${l - g * .3 + 3.5} 45C${l + 4} 56 ${l + 8} 58 ${l + 11} 57.500Q50 53.500 ${r - 11} 57.500C${r - 8} 58 ${r - 4} 56 ${r + g * .3 - 3.5} 45L${r + g * .3} 44C${r - .4 + g * .4} 58 ${50 + j + g} 63 ${50 + m + g} ${my + g}Q50 ${my + 3 + g * 1.4} ${50 - m - g} ${my + g}C${50 - j - g} 63 ${l + .4 - g * .4} 58 ${l - g * .3} 44Z`; x.globalAlpha = bd === 2 ? 1 : .42; P(B, mix(hr, '#1a120d', .35)); x.globalAlpha = 1; });
  // occhi, sopracciglia, naso, bocca
  if (fk) { x.fillStyle = mix(sk, '#8a3f1d', .45); for (const [a, b] of [[37, 49], [40, 51.500], [43, 49.500], [57, 49.500], [60, 51.500], [63, 49], [39, 47.500], [61, 47.500]]) { x.beginPath(); x.arc(a, b, .75, 0, 7); x.fill(); } }
  const e = 43.500, d = 8.6 + (w - 20) * .35 + es * .5, bw = 2 + v2 * .5 + bt, br = look.hair === 4 ? mix(hr, '#5a3a1a', .45) : mix(hr, '#17130f', .3);
  for (const s of [-1, 1]) { const a = 50 + s * d; x.fillStyle = '#f4efe8'; x.beginPath(); x.ellipse(a, e, 3.5, 1.9, 0, 0, 7); x.fill(); x.fillStyle = v > .8 && look.skin < 3 ? '#3f5f6b' : '#23160f'; x.beginPath(); x.arc(a + .3, e, 1.75, 0, 7); x.fill(); L(`M${a - 3.8} ${e - .7}Q${a} ${e - 3} ${a + 3.8} ${e - .7}`, dk, 1.1); L(`M${a - s * 4.2} ${e - 5}Q${a + s} ${e - 7 - ba} ${a + s * 5} ${e - 4.8}`, br, bw); }
  L(`M${51.2} ${e + 2}L${52.6 * nz ** .06} ${52.5 + nl}Q50.500 ${54.8 + nl} ${50 - 2.7 * nz} ${53 + nl}`, mix(sh, dk, .35), 1.5); if (nz > 1.1) L(`M${50 + 3.2 * nz} ${52.2 + nl}q.8 -1.400 -.4 -2.200`, mix(sh, dk, .35), 1.2);
  if (ag > .3) L(`M${50 - 5.5 * nz} ${54 + nl}Q${40 - mw} 57 ${41.5 - mw} 60.500M${50 + 5.5 * nz} ${54 + nl}Q${60 + mw} 57 ${58.5 + mw} 60.500${ag > .7 ? 'M43 33.500Q50 32.300 57 33.500' : ''}`, mix(sk, dk, .3), 1);
  if (bd === 2) P('M42.500 58.500Q50 56 57.500 58.500 57 64 50 64.500 43 64 42.500 58.500Z', mix(hr, sk, .28)); if (lp > 1.5) P(`M${44.6 - mw} 60.300Q50 ${57.4 - lp * .3} ${55.4 + mw} 60.300 50 ${63.4 + lp * .5} ${44.6 - mw} 60.300Z`, mix(sk, '#8a2f30', .38)); L(`M${44.2 - mw} ${60.2 - v2 * .8}Q50 ${61.4 + v * 1.4} ${55.8 + mw} ${60 - v * .8}`, mix(dk, '#7a1f22', .25), 1.7);
  // capelli davanti
  const cap = (h, t) => `M${l - 1.2} 41C${l - 4} ${t} ${r + 4} ${t} ${r + 1.2} 41L${r - 2.5} 38C${r - 2} 32 ${r - 4} ${h + 2} ${r - 8} ${h}Q50 ${h - 3} ${l + 8} ${h}C${l + 4} ${h + 2} ${l + 2} 32 ${l + 2.5} 38Z`;
  if (st === 0) { P(cap(28, 5), hr); L(`M${l + 5} 23Q42 13.500 54 14`, hl, 1.8); }
  if (st === 1) { P(`M${l - 3} 46C${l - 7} 2 ${r + 7} 0 ${r + 3} 46L${r - 2} 42C${r - 1} 33 ${r - 6} 29 ${r - 9} 24 ${r - 18} 31 ${l + 12} 32 ${l + 5} 28 ${l + 2} 33 ${l + 2} 37 ${l + 2} 42Z`, hr); L(`M${l + 3} 22C38 10 48 9 58 12M${l + 8} 26Q46 24 56 17`, hl, 1.6); }
  if (st === 2) { for (const [a, b, q] of [[36, 25, 6.5], [44, 22, 7], [53, 21.5, 7], [62, 24, 6.5], [32, 31, 4.5], [67, 31, 4.5]]) { x.fillStyle = hr; x.beginPath(); x.arc(a, b, q, 0, 7); x.fill(); } for (const [a, b] of [[34, 15], [43, 10], [53, 9], [48, 18], [38, 22]]) L(`M${a - 3} ${b + 1}Q${a} ${b - 3} ${a + 3} ${b}`, hl, 1.4); }
  if (st === 3) { x.globalAlpha = .62; P(cap(28.500, 9), hr); x.globalAlpha = 1; }
  if (st === 4) { P(cap(25, 6), hr); for (const a of [40, 48, 56]) L(`M${a} 22Q${a + 5} 14 ${a + 9} 12`, hl, 1.1); }
  if (st === 5) { x.globalAlpha = .5; P(cap(29, 9), hr); x.globalAlpha = 1; P('M39 27C36 10 41 2 50 1 60 2 64 10 61 27Q50 22 39 27Z', hr); L('M43 20Q42 9 48 5M50 20Q49 11 53 6', hl, 1.5); }
  return c;
}
// segnaposto nel testo HTML: dopo ogni schermata «ritratti» lo sostituisce con il disegno già pronto
export const portrait = (look, kit, id) => `<canvas class="vis" data-r="${[id, look.skin, look.hair, look.style || 0, look.beard || 0, faceOf(look, id), kit[0], kit[1], kit[4]].join()}"></canvas>`;
export function fillPortraits(root) {
  for (const e of root.querySelectorAll('canvas[data-r]')) {
    const k = e.dataset.r, [id, skin, hair, style, beard, face, a, b, pat] = k.split(','); let c = done.get(k); done.delete(k);
    if (!c) c = draw({ skin: +skin, hair: +hair, style: +style, beard: +beard, face: +face }, [a, b, a, a, pat], +id); else if (root.contains(c)) { const n = document.createElement('canvas'); n.width = n.height = SZ; n.getContext('2d').drawImage(c, 0, 0); done.set(k, c); n.className = 'vis'; e.replaceWith(n); continue; }
    done.set(k, c); c.className = 'vis'; e.replaceWith(c);
  }
  while (done.size > 90) done.delete(done.keys().next().value);
}

/* ---------- trofei ---------- */
const METAL = [['#b87546', '#7d4a28', '#e0a77c'], ['#aab4c0', '#6d7886', '#e4e9ee'], ['#e3b23c', '#9a6f13', '#ffe08a']];
const CUP = ['<path d="M18 8H46C46 26 41 34 35 37V46H29V37C23 34 18 26 18 8Z"/>', '<path d="M20 10C20 30 24 36 29 38V46H35V38C40 36 44 30 44 10Z"/><path d="M20 14C8 12 9 28 24 29M44 14C56 12 55 28 40 29" fill="none" stroke="currentColor" stroke-width="3.500"/>', '<path d="M24 4H40L38 13C47 17 47 31 35 38V46H29V38C17 31 17 17 26 13Z"/><path d="M19 20C10 20 12 34 24 34M45 20C54 20 52 34 40 34" fill="none" stroke="currentColor" stroke-width="3"/>', '<path d="M32 4A14 14 0 1 1 31.900 4Z"/><path d="M26 30 22 46H42L38 30Z"/>'];
export const trophy = (i, s = 52, off) => { const [a, b, c] = METAL[i < 3 ? 0 : i < 6 ? 1 : 2], q = CUP[i % 4]; return `<svg class="tro" width="${s}" height="${s}" viewBox="0 0 64 64" aria-hidden="true">${off ? `<g fill="none" stroke="#5d6a80" stroke-width="1.600" stroke-dasharray="3 3">${q.replaceAll(/ (fill|stroke|stroke-width)="[^"]*"/g, '')}<path d="M20 46H44V58H20Z"/></g>` : `<g fill="${a}" color="${b}">${q}</g><path d="M36 9H42C42 24 39 31 35 34Z" fill="${c}" opacity=".7"/><path d="M22 46H42L45 52H19Z" fill="${b}"/><path d="M17 52H47V60H17Z" fill="#2a2320"/><path d="M26 54.500H38V57.500H26Z" fill="${a}"/>`}</svg>`; };

/* ---------- stadio visto dall'alto ---------- */
// nord a destra, sud a sinistra, ovest (tribuna) in alto, est in basso; ogni livello è un anello di gradinata
const ROW = { ovest: i => [84 - i * 3, 57 - i * 9 - 8, 132 + i * 6, 8], est: i => [84 - i * 3, 153 + i * 9, 132 + i * 6, 8], sud: i => [82 - i * 9 - 8, 63 - i * 3, 8, 84 + i * 6], nord: i => [218 + i * 9, 63 - i * 3, 8, 84 + i * 6] };
export const HIT = { ovest: [23, 2, 54, 27], est: [23, 71, 54, 27], sud: [9, 29, 19, 42], nord: [72, 29, 19, 42] };
export function stadiumPlan(stands, on, fresh) {
  const seats = Object.entries(ROW).map(([k, f]) => [0, 1, 2, 3, 4].map(i => { const [a, b, w, h] = f(i), ok = i < stands[k]; return `<rect x="${a}" y="${b}" width="${w}" height="${h}" ${ok ? `class="gr ${fresh === k && i === stands[k] - 1 ? 'new' : ''}" ${k === on ? 'fill="#f3f5f8"' : 'fill="var(--b1)"'} stroke="#ffffff80" stroke-width=".7"` : 'fill="none" stroke="#5d6a80" stroke-width=".8" stroke-dasharray="2.500 3"'}/>`; }).join('')).join('');
  const lamp = (x, y) => `<g transform="translate(${x} ${y})"><path d="M-9-6H9V6H-9Z" fill="#05080e" stroke="#5d6a80" stroke-width=".8"/>${[-6, 0, 6].map(a => `<circle cx="${a}" cy="-2.500" r="2" fill="#ffe9a8"/><circle cx="${a}" cy="3" r="2" fill="#ffe9a8"/>`).join('')}</g>`;
  return `<svg viewBox="0 0 300 210" aria-hidden="true"><path d="M90 63H210V147H90Z" fill="#2a7d32"/>${[0, 2, 4, 6].map(i => `<path d="M${90 + i * 17.15} 63h17.150v84h-17.150Z" fill="#24702c"/>`).join('')}<g fill="none" stroke="#ffffffb3" stroke-width="1"><path d="M94 67H206V143H94ZM150 67V143M94 88H110V122H94M206 88H190V122H206"/><circle cx="150" cy="105" r="11"/></g>${seats}${lamp(30, 18)}${lamp(270, 18)}${lamp(30, 192)}${lamp(270, 192)}</svg>`;
}

/* ---------- viaggio dell'osservatore ---------- */
export function route(left, of) {
  const p = i => { const t = of ? i / of : 0; return [22 + t * 256, 56 - Math.sin(t * Math.PI * 1.5) * 22]; }, k = of - left, all = Array.from({ length: 41 }, (_, i) => p(i / 40 * of).map(v => v.toFixed(1)).join(' ')).join('L'), [a, b] = p(k);
  return `<svg class="via" viewBox="0 0 300 92" aria-hidden="true"><path d="M${all}" fill="none" stroke="#5d6a80" stroke-width="2.500" stroke-dasharray="2 7" stroke-linecap="round"/>${k ? `<path d="M${Array.from({ length: 21 }, (_, i) => p(i / 20 * k).map(v => v.toFixed(1)).join(' ')).join('L')}" fill="none" stroke="#f3f5f8" stroke-width="3" stroke-linecap="round"/>` : ''}${Array.from({ length: of + 1 }, (_, i) => { const [q, r] = p(i); return `<circle cx="${q}" cy="${r}" r="5" fill="${i <= k ? '#f3f5f8' : '#161d2b'}" stroke="${i <= k ? '#f3f5f8' : '#5d6a80'}" stroke-width="2"/>`; }).join('')}<path d="M${a - 13} ${b - 24}h26v15h-9l-4 5-4-5h-9Z" fill="var(--c1)" stroke="#ffffffb3" stroke-width="1"/><circle cx="${a}" cy="${b - 16.500}" r="3.500" fill="var(--on1)"/></svg>`;
}
