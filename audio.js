// All sound is synthesised, so there is nothing to download.
let C, master, crowdG, crowdF, noise, on = true, next = 0;
export function start() {
  if (C) { if (C.state === 'suspended') C.resume().catch(() => {}); return; }
  try {
    C = new (window.AudioContext || window.webkitAudioContext)(); master = C.createGain(); master.gain.value = on ? .8 : 0; master.connect(C.destination);
    noise = C.createBuffer(1, C.sampleRate * 4, C.sampleRate); const d = noise.getChannelData(0); let a = 0, b = 0, c = 0; for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; a = .997 * a + w * .03; b = .96 * b + w * .1; c = .6 * c + w * .2; d[i] = (a * 2 + b + c * .4) * .5; }
    crowdG = C.createGain(); crowdG.gain.value = 0; crowdF = C.createBiquadFilter(); crowdF.type = 'bandpass'; crowdF.frequency.value = 520; crowdF.Q.value = .5; for (const r of [1, .73]) { const s = C.createBufferSource(); s.buffer = noise; s.loop = true; s.playbackRate.value = r; s.connect(crowdF); s.start(0, r * 1.7); } crowdF.connect(crowdG); crowdG.connect(master);
    C.resume().catch(() => {});
  } catch { C = null; }
}
export function enable(v) { on = v; if (C) master.gain.setTargetAtTime(v ? .8 : 0, C.currentTime, .05); }
export function crowd(level) { if (!C) return; crowdG.gain.setTargetAtTime(level * .55, C.currentTime, .4); crowdF.frequency.setTargetAtTime(420 + level * 520, C.currentTime, .5); if (level > .22 && level < .6 && C.currentTime > next) { next = C.currentTime + 9 + Math.random() * 14; const t = C.currentTime + .2; [0, .5, 1, 1.25, 1.5, 2, 2.25, 2.5, 2.75, 3.25].forEach(b => { for (let k = 0; k < 5; k++) burst(t + b * .62 + Math.random() * .045, 1500 + Math.random() * 700, .035, .05); }); } }
const env = (g, t, v, a, d) => { g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(.0008, t + a + d); };
function burst(t, f, v, d, q = 1.2, type = 'bandpass') { const s = C.createBufferSource(), g = C.createGain(), b = C.createBiquadFilter(); s.buffer = noise; b.type = type; b.frequency.value = f; b.Q.value = q; env(g, t, v, .004, d); s.connect(b); b.connect(g); g.connect(master); s.start(t, Math.random() * 3, d + .1); }
function tone(t, f0, f1, v, d, type = 'sine') { const o = C.createOscillator(), g = C.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + d); env(g, t, v, .003, d); o.connect(g); g.connect(master); o.start(t); o.stop(t + d + .05); }
export function play(n, v = .5) {
  if (!C || !on) return; const t = C.currentTime;
  if (n === 'kick') { tone(t, 150 + v * 60, 52, .25 + v * .55, .1); burst(t, 1900, .12 + v * .4, .035); }
  else if (n === 'touch') { tone(t, 170, 90, .12, .05); burst(t, 1200, .07, .02); }
  else if (n === 'bounce') tone(t, 120, 60, Math.min(.25, v * .04), .07);
  else if (n === 'post') { for (const f of [410, 987, 1530]) tone(t, f, f * .985, .16, .6, 'triangle'); burst(t, 2400, .5, .05); }
  else if (n === 'net') burst(t, 3200, .35, .3, .6);
  else if (n === 'whistle') { const long = v; let at = t; for (const d of long === 3 ? [.25, .25, .9] : [long === 1 ? .5 : .28]) { const o = C.createOscillator(), o2 = C.createOscillator(), l = C.createOscillator(), lg = C.createGain(), g = C.createGain(); o.frequency.value = 2850; o2.frequency.value = 2990; l.frequency.value = 34; lg.gain.value = 95; l.connect(lg); lg.connect(o.frequency); lg.connect(o2.frequency); g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(.11, at + .02); g.gain.setValueAtTime(.11, at + d - .04); g.gain.linearRampToValueAtTime(0, at + d); [o, o2].forEach(x => { x.connect(g); x.start(at); x.stop(at + d); }); l.start(at); l.stop(at + d); g.connect(master); at += d + .1; } }
  else if (n === 'roar') { for (const [f, g, d] of [[600, 1.6, 4.5], [1100, .8, 3], [300, 1.2, 5]]) burst(t, f, g, d, .5); }
  else if (n === 'ooh') { burst(t, 480, .9, 1.3, 1.1); burst(t + .1, 760, .4, .9, 1.4); }
  else if (n === 'tick') burst(t, 2600, .1, .018);
}

// Telecronaca con la voce italiana del telefono, se c'è.
let voice, talk = true, busy = 0; const SS = globalThis.speechSynthesis; export const setTalk = v => { talk = v; if (!v) try { SS?.cancel(); } catch { } };
export const hush = () => { try { SS?.cancel(); } catch { } };
export function say(list, big) { if (!SS || !talk || !on) return; try { voice ||= SS.getVoices().find(v => /^it/i.test(v.lang)); if (!voice || (!big && (SS.speaking || performance.now() < busy))) return; if (big) SS.cancel(); const u = new SpeechSynthesisUtterance(list[Math.floor(Math.random() * list.length)]); u.voice = voice; u.lang = 'it-IT'; u.rate = big ? 1.15 : 1.08; u.pitch = big ? 1.2 : 1; u.volume = .9; busy = performance.now() + 5000; SS.speak(u); } catch { } }
