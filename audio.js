// All sound is synthesised, so there is nothing to download.
let C, master, crowdG, crowdF, noise, choir, choirG, on = true, next = 0;
export function start() {
  if (C) { if (C.state === 'suspended') C.resume().catch(() => {}); return; }
  try {
    C = new (window.AudioContext || window.webkitAudioContext)(); master = C.createGain(); master.gain.value = on ? .8 : 0; master.connect(C.destination);
    noise = C.createBuffer(1, C.sampleRate * 4, C.sampleRate); const d = noise.getChannelData(0); let a = 0, b = 0, c = 0; for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; a = .997 * a + w * .03; b = .96 * b + w * .1; c = .6 * c + w * .2; d[i] = (a * 2 + b + c * .4) * .5; }
    crowdG = C.createGain(); crowdG.gain.value = 0; crowdF = C.createBiquadFilter(); crowdF.type = 'bandpass'; crowdF.frequency.value = 520; crowdF.Q.value = .5; for (const r of [1, .73]) { const s = C.createBufferSource(); s.buffer = noise; s.loop = true; s.playbackRate.value = r; s.connect(crowdF); s.start(0, r * 1.7); } crowdF.connect(crowdG); crowdG.connect(master);
    // coro: 26 voci stonate fra loro sulla vocale «o», senza melodia. Ogni voce è una piccola onda ripetuta con vibrato
    const R = 16000, L = R * 3 | 0, W = 512; choir = C.createBuffer(1, L, R); const o = choir.getChannelData(0), tab = new Float32Array(W); for (let v = 0; v < 26; v++) { const f = (v % 3 ? 118 : 236) * (1 + (Math.random() - .5) * .16), ph = Math.random() * 6; tab.fill(0); for (let h = 1; h * f < 3200; h++) { const q = h * f, F = Math.exp(-(((q - 430) / 130) ** 2)) + .55 * Math.exp(-(((q - 820) / 150) ** 2)) + .1 * Math.exp(-(((q - 2500) / 350) ** 2)) + .02, p = Math.random() * 6; for (let i = 0; i < W; i++) tab[i] += Math.sin(i / W * h * 6.28318 + p) * F / Math.sqrt(h); } let x = Math.random() * W; const n = Math.max(1, Math.round(4 + Math.random() * 3)), k = Math.round(f * 3) / 3 * W / R; let w = k; for (let i = 0; i < L; i++) { if (!(i & 63)) w = k * (1 + .012 * Math.sin(i / L * 6.28318 * n * 3 + ph)); x += w; o[i] += tab[x & W - 1] * .055; } } for (let i = 0, m = R * .08 | 0; i < m; i++) { const u = i / m; o[i] = o[i] * u + o[L - m + i] * (1 - u); }
    choirG = C.createGain(); choirG.gain.value = 0; { const c = C.createBufferSource(); c.buffer = choir; c.loop = true; c.loopEnd = 2.92; c.playbackRate.value = .94; c.connect(choirG); choirG.connect(master); c.start(); }
    C.resume().catch(() => {});
  } catch { C = null; }
}
export function enable(v) { on = v; if (C) master.gain.setTargetAtTime(v ? .8 : 0, C.currentTime, .05); }
// Il pubblico segue il gioco: fruscio di fondo, coro che sale con le occasioni, tamburi e battimani a ritmo variabile nei momenti calmi
export function crowd(level) {
  if (!C) return; const t = C.currentTime; crowdG.gain.setTargetAtTime(level * .5, t, .4); crowdF.frequency.setTargetAtTime(420 + level * 520, t, .5); choirG.gain.setTargetAtTime(Math.max(0, level - .34) * .5, t, .7); if (!level) next = Math.max(next, t + 4);
  if (on && level > .2 && level < .62 && t > next) { const beat = .5 + Math.random() * .12, bars = 3 + (Math.random() * 3 | 0), hit = Array.from({ length: 8 }, (_, i) => i % 4 === 0 || Math.random() < .3), voice = hit.map((h, i) => h && Math.random() < (i ? .6 : 1)), t0 = t + .15; next = t0 + bars * 4 * beat + 7 + Math.random() * 12;
    for (let b = 0; b < bars; b++) for (let i = 0; i < 8; i++) { const at = t0 + (b * 8 + i) * beat / 2, a = b === 0 ? .6 : 1; if (hit[i]) { drum(at, .2 * a); for (let k = 0; k < 3; k++) burst(at + Math.random() * .05, 1400 + Math.random() * 800, .03 * a, .05); } if (b && voice[i]) sing(at, .2 * a, beat * .42, 1, 1.02); } }
}
function drum(t, v) { tone(t, 98, 54, v, .22); burst(t, 240, v * .5, .08, .8); }
function sing(t, v, d, r0, r1, a = .05) { const s = C.createBufferSource(), g = C.createGain(); s.buffer = choir; s.loop = true; s.loopEnd = 2.92; s.playbackRate.setValueAtTime(r0, t); s.playbackRate.linearRampToValueAtTime(r1, t + d); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.setValueAtTime(v, t + Math.max(a, d * .6)); g.gain.linearRampToValueAtTime(0, t + d); s.connect(g); g.connect(master); s.start(t, Math.random() * 2); s.stop(t + d + .05); }
const env = (g, t, v, a, d) => { g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(.0008, t + a + d); };
function burst(t, f, v, d, q = 1.2, type = 'bandpass') { const s = C.createBufferSource(), g = C.createGain(), b = C.createBiquadFilter(); s.buffer = noise; b.type = type; b.frequency.value = f; b.Q.value = q; env(g, t, v, .004, d); s.connect(b); b.connect(g); g.connect(master); s.start(t, Math.random() * 3, d + .1); }
function tone(t, f0, f1, v, d, type = 'sine') { const o = C.createOscillator(), g = C.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + d); env(g, t, v, .003, d); o.connect(g); g.connect(master); o.start(t); o.stop(t + d + .05); }
export function play(n, v = .5) {
  if (!C || !on) return; const t = C.currentTime;
  if (n === 'kick') { tone(t, 150 + v * 60, 52, .25 + v * .55, .1); burst(t, 1900, .12 + v * .4, .035); }
  else if (n === 'touch') { tone(t, 170, 90, .12, .05); burst(t, 1200, .07, .02); }
  else if (n === 'bounce') tone(t, 120, 60, Math.min(.25, v * .04), .07);
  else if (n === 'post') { for (const [f, v, d] of [[318, .2, .9], [866, .14, .7], [1693, .07, .45], [2790, .035, .25]]) tone(t, f, f * .992, v, d, 'triangle'); tone(t, 120, 70, .3, .08); burst(t, 2400, .5, .05); }
  else if (n === 'net') { burst(t, 3400, .34, .28, .6); burst(t + .05, 5200, .16, .4, .8); tone(t, 95, 60, .16, .12); }
  else if (n === 'whistle') { const long = v; let at = t; for (const d of long === 3 ? [.25, .25, .9] : [long === 1 ? .5 : .28]) { const o = C.createOscillator(), o2 = C.createOscillator(), l = C.createOscillator(), lg = C.createGain(), g = C.createGain(); o.frequency.value = 2850; o2.frequency.value = 2990; l.frequency.value = 34; lg.gain.value = 95; l.connect(lg); lg.connect(o.frequency); lg.connect(o2.frequency); g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(.11, at + .02); g.gain.setValueAtTime(.11, at + d - .04); g.gain.linearRampToValueAtTime(0, at + d); [o, o2].forEach(x => { x.connect(g); x.start(at); x.stop(at + d); }); l.start(at); l.stop(at + d); g.connect(master); at += d + .1; } }
  else if (n === 'roar') { for (const [f, g, d] of [[600, 1.6, 4.5], [1100, .8, 3], [300, 1.2, 5]]) burst(t, f, g * (.5 + v * .5), d, .5); sing(t, .3 + v * .4, 3.6, 1.02, 1.2, .18); sing(t + .12, .2 + v * .25, 4.6, 1.42, 1.3, .3); for (let i = 0; i < 8; i++) drum(t + 1.6 + i * .32 + (i % 4 === 3 ? .08 : 0), .13); }
  else if (n === 'groan') { burst(t, 420, .6 + v * .4, 1.8, .9); sing(t, .85, 1.9, 1.05, .74, .12); burst(t + 1.2, 1900, .1, 1.6, .7); }
  else if (n === 'ooh') { burst(t, 480, .9, 1.3, 1.1); burst(t + .1, 760, .4, .9, 1.4); sing(t, .7, 1.15, 1.12, .88, .09); }
  else if (n === 'tick') burst(t, 2600, .1, .018);
}

// Telecronaca con la voce italiana del telefono, se c'è.
let voice, talk = true, busy = 0; const SS = globalThis.speechSynthesis; export const setTalk = v => { talk = v; if (!v) try { SS?.cancel(); } catch { } };
export const hush = () => { try { SS?.cancel(); } catch { } };
export function say(list, big) { if (!SS || !talk || !on) return; try { voice ||= SS.getVoices().find(v => /^it/i.test(v.lang)); if (!voice || (!big && (SS.speaking || performance.now() < busy))) return; if (big) SS.cancel(); const u = new SpeechSynthesisUtterance(list[Math.floor(Math.random() * list.length)]); u.voice = voice; u.lang = 'it-IT'; u.rate = big ? 1.15 : 1.08; u.pitch = big ? 1.2 : 1; u.volume = .9; busy = performance.now() + 5000; SS.speak(u); } catch { } }
