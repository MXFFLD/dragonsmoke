/* Pulverdampf – Darstellung, Bedienung, Ton. */
{
'use strict';
const $ = i => document.getElementById(i), K = Art.K, { UNITS, BLD, PEAS, DIFF, hyp, clamp, C, HZ } = Sim; let N = Sim.N, W = Sim.W;
const cvs = $('c'), g = cvs.getContext('2d'), mini = $('mini'), mg = mini.getContext('2d');
const RN = { food: 'Food', wood: 'Wood', gold: 'Gold', iron: 'Iron', arms: 'Arms', horse: 'Horses' }, touch = matchMedia('(pointer:coarse)').matches, tap = touch ? 'tap' : 'right-click';
let S, gr, mode = 'menu', speed = 1, paused = false, acc = 0, last = 0, vw = 0, vh = 0, dpr = 1;
const cam = { x: 0, y: 0, z: 1.25 };
let sel = { p: [], r: [], b: 0 }, groups = {}, placing = null, amode = false, rmode = 0, box = null, rdrag = null, mouse = { x: 0, y: 0, in: false }, keys = {}, lastAlert = null, dead = [], puffs = [], marks = [], flashes = [];
let fogC, fogG, fogI, fogA, fogF = 0, tiles = new Map(), mapT = null, mapTt = -1e9;
function dims() { N = Sim.N; W = Sim.W; fogC = document.createElement('canvas'); fogC.width = fogC.height = N; fogG = fogC.getContext('2d'); fogI = fogG.createImageData(N, N); fogA = new Float32Array(N * N).fill(1); tiles.clear(); mapT = null; mapTt = -1e9; }
dims(); let fogOn = true, mapS = null;

/* ---------- Ton ---------- */
let AC = null, muted = false, noise; try { muted = localStorage.getItem('pd-mute') === '1'; } catch (e) {}
function audio() { if (AC) { if (AC.state === 'suspended') AC.resume().catch(() => {}); return; } try { AC = new (window.AudioContext || window.webkitAudioContext)(); noise = AC.createBuffer(1, AC.sampleRate, AC.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; } catch (e) { AC = null; } }
const vol = (x, y) => { const s = toS(x, y), d = hyp((s[0] - vw / 2) / vw, (s[1] - vh / 2) / vh); return clamp(1.15 - d, .05, 1); };
function burst(t, len, f, q, v, type = 'bandpass') { const n = AC.createBufferSource(), fl = AC.createBiquadFilter(), a = AC.createGain(); n.buffer = noise; n.loop = true; fl.type = type; fl.frequency.value = f; fl.Q.value = q; a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(v, t + .004); a.gain.exponentialRampToValueAtTime(.0005, t + len); n.connect(fl).connect(a).connect(AC.destination); n.start(t, Math.random() * .8); n.stop(t + len + .02); }
function tone(t, f0, f1, len, v, type = 'sine') { const o = AC.createOscillator(), a = AC.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + len); a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(v, t + .008); a.gain.exponentialRampToValueAtTime(.0005, t + len); o.connect(a).connect(AC.destination); o.start(t); o.stop(t + len + .02); }
const snd = {
  volley(n, v) { const t = AC.currentTime, k = Math.min(16, 3 + n / 2 | 0); for (let i = 0; i < k; i++) { const q = t + Math.random() * .5; burst(q, .09 + Math.random() * .16, 900 + Math.random() * 1500, .6, .16 * v); burst(q, .3, 160, .7, .2 * v, 'lowpass'); } },
  clash(v) { const t = AC.currentTime; tone(t, 1700 + Math.random() * 1500, 1200, .13, .035 * v, 'triangle'); burst(t, .05, 4200, 2, .05 * v); },
  drum() { const t = AC.currentTime; [0, .16, .32, .42, .52, .8].forEach((d, i) => { tone(t + d, 170, 85, .16, i % 2 ? .22 : .34); burst(t + d, .07, 1800, .7, .07); }); },
  bell() { const t = AC.currentTime; for (const [f, v] of [[523, .13], [1046, .06], [1396, .04]]) tone(t, f, f * .995, 1.2, v); },
  tick() { const t = AC.currentTime; burst(t, .05, 1500, 1.5, .1); tone(t, 240, 170, .07, .08); },
  bad() { tone(AC.currentTime, 150, 110, .16, .12, 'square'); },
  blitz(v) { const t = AC.currentTime; burst(t, .16, 3200, .8, .5 * v); burst(t + .05, .6, 160, .7, .55 * v, 'lowpass'); tone(t, 1400, 90, .28, .16 * v); },
  roar() { const t = AC.currentTime; for (const [f, g, v, w] of [[150, 52, .3, 'sawtooth'], [97, 38, .34, 'sawtooth'], [231, 70, .12, 'square']]) tone(t, f, g, 1.7, v, w); burst(t, 1.5, 320, .8, .42); burst(t + .25, 1.6, 120, .7, .5, 'lowpass'); },
  feuer(v) { const t = AC.currentTime; burst(t, .9, 520, .5, .42 * v); burst(t + .1, 1.1, 170, .7, .5 * v, 'lowpass'); },
  boom(v) { const t = AC.currentTime; burst(t, .5, 95, .7, .75 * v, 'lowpass'); burst(t, .12, 500, .7, .3 * v); tone(t, 85, 34, .45, .4 * v); },
  chop(v) { burst(AC.currentTime, .06, 700, 3, .1 * v); },
};
let sndT = {}; function play(k, gap, ...a) { if (muted || !AC || AC.state !== 'running') return; const n = performance.now(); if (n - (sndT[k] || 0) < gap) return; sndT[k] = n; try { snd[k](...a); } catch (e) {} }

/* ---------- Kamera ---------- */
const toS = (x, y, h = 0) => [(x - cam.x) * cam.z, (y * K - cam.y - h) * cam.z], toW = (sx, sy) => [sx / cam.z + cam.x, (sy / cam.z + cam.y) / K];
const wide = () => vw >= 700 && vh >= 500, hudH = () => mode === 'play' && !wide() && !$('blatt').hidden ? $('blatt').offsetHeight + 16 : 0;
function limY() { const p = mode === 'play', o = -(p ? 110 : 70) / cam.z; return clamp(cam.y, o, Math.max(o, W * K + 30 + (p ? (wide() ? 200 : hudH() + 64) : 0) / cam.z - vh / cam.z)); }
function clampCam() { cam.x = clamp(cam.x, -80, Math.max(-80, W + 80 - vw / cam.z)); cam.y = limY(); }
function ease(dt) { // Karte sanft nachführen: Rand einhalten, gewähltes Gebäude nicht vom Blatt verdecken lassen
  if (touches.size || mode !== 'play') return; const b = sheet && !wide() && !placing && Sim.bld(sel.b); if (b && fresh) { const s = toS(b.x, b.y)[1] + 46 * cam.z, m = vh - hudH() - 14; if (s > m + 1) cam.y += (s - m) / cam.z * Math.min(1, dt * 10); else fresh = false; } const y = limY(); if (Math.abs(y - cam.y) > .4) cam.y += (y - cam.y) * Math.min(1, dt * 10);
}
let fresh = false;
function look(x, y) { cam.x = x - vw / 2 / cam.z; cam.y = y * K - (vh - hudH()) / 2 / cam.z; clampCam(); }
function zoom(f, sx, sy) { const [x, y] = [sx / cam.z + cam.x, sy / cam.z + cam.y]; cam.z = clamp(cam.z * f, Math.max(N > 150 ? .3 : .4, vw / (W + 160)), 3); cam.x = x - sx / cam.z; cam.y = y - sy / cam.z; clampCam(); }
function size() { dpr = Math.min(2, devicePixelRatio || 1); vw = innerWidth; vh = innerHeight; cvs.width = vw * dpr; cvs.height = vh * dpr; clampCam(); }
addEventListener('resize', size);

/* ---------- Zeichnen ---------- */
const vis = (x, y) => !fogOn || S._vis[clamp(y / C | 0, 0, N - 1) * N + clamp(x / C | 0, 0, N - 1)], seen = (x, y) => !fogOn || S.seen[clamp(y / C | 0, 0, N - 1) * N + clamp(x / C | 0, 0, N - 1)];
let list = [];
function draw(al, dt) {
  const z = cam.z; g.setTransform(dpr, 0, 0, dpr, 0, 0); g.imageSmoothingEnabled = true; g.fillStyle = '#0e1410'; g.fillRect(0, 0, vw, vh);
  { const q = gr.width / W, x0 = Math.max(0, cam.x), y0 = Math.max(0, cam.y), x1 = Math.min(W, cam.x + vw / z), y1 = Math.min(W * K, cam.y + vh / z); if (x1 > x0 && y1 > y0) {
    g.drawImage(gr, x0 * q, y0 * q, (x1 - x0) * q, (y1 - y0) * q, (x0 - cam.x) * z, (y0 - cam.y) * z, (x1 - x0) * z, (y1 - y0) * z);
    if (q < 1 && z >= .7) { let neu = 0; const H = Art.CH; for (let cy = y0 / H | 0; cy * H < y1; cy++) for (let cx = x0 / H | 0; cx * H < x1; cx++) { const k = cx + '/' + cy; let t = tiles.get(k); if (!t) { if (neu++) continue; t = Art.chunk(S, gr, cx, cy); } else tiles.delete(k); tiles.set(k, t); g.drawImage(t, (cx * H - cam.x) * z, (cy * H - cam.y) * z, H * z + .6, H * z + .6); } while (tiles.size > (touch ? 12 : 26)) tiles.delete(tiles.keys().next().value); }
  } }
  const L = cam.x - 90, Rr = cam.x + vw / z + 90, To = cam.y - 60, Bo = cam.y + vh / z + 110, on = (x, y) => x > L && x < Rr && y * K > To && y * K < Bo;
  for (const b of S.blds) if (b.k === 'mill' && b.done >= 1 && on(b.x, b.y) && seen(b.x, b.y)) { const s = toS(b.x, b.y); g.drawImage(S.race[b.o] ? Art.KOBEN : Art.FIELD, s[0] - 104 * z, s[1] - 64 * z, 208 * z, 128 * z); }
  for (const r of S.ruin || []) if (on(r.x, r.y) && seen(r.x, r.y)) ruine(g, r, z);
  for (const b of S.blds) if (b.k === 'stable' && b.done >= 1 && on(b.x, b.y) && seen(b.x, b.y)) { const s = toS(b.x, b.y + 48); g.drawImage(Art.PAD, s[0] - 118 * z, s[1] - 6 * z, 236 * z, 74 * z); }
  for (const b of S.blds) if (b.k === 'bridge' && (b.o === 0 || seen(b.x, b.y))) { const a = toS(b.x, b.y), m = toS(b.mx, b.my); Art.deck(g, b, a[0], a[1], m[0], m[1], z); }
  // Gefallene
  const now = S.t; if (dead.length > 500) dead.splice(0, dead.length - 500); dead = dead.filter(d => now - d.t < 1200);
  for (const d of dead) if (on(d.x, d.y) && vis(d.x, d.y)) { const s = toS(d.x, d.y); g.globalAlpha = Math.min(1, (1200 - now + d.t) / 300) * .9; g.save(); g.translate(s[0], s[1]); g.rotate(d.r); g.scale(1, .62); Art.fig(g, d.k, d.o, 0, 0, 0, 0, 8 * z, z); g.restore(); } g.globalAlpha = 1;
  // Auswahlringe
  g.lineWidth = 1.3; g.strokeStyle = 'rgba(244,241,230,.9)'; g.beginPath();
  const ring = (u, r) => { const x = u.px + (u.x - u.px) * al, y = u.py + (u.y - u.py) * al, s = toS(x, y); g.moveTo(s[0] + r * z, s[1]); g.ellipse(s[0], s[1], r * z, r * .5 * z, 0, 0, 6.3); };
  for (const p of sel.p) if (!p.in) ring(p, 7.5); for (const r of sel.r) for (const m of r.men) if (on(m.x, m.y)) ring(m, r.k === 'scout' ? 15 : r.k === 'mage' ? 17 : Sim.held(r.k) ? 13 : r.k === 'can' ? 20 : r.k === 'cav' ? 11 : 6.5); g.stroke();
  const sb = Sim.bld(sel.b); if (sb) { const T = BLD[sb.k], s = toS(sb.x, sb.y), w = (T.w * 32 + 8) * z, h = (T.h * 32 * K + 6) * z; g.lineWidth = 2; g.strokeRect(s[0] - w / 2, s[1] - h / 2, w, h); if (sb.rally) { const q = toS(sb.rally.x, sb.rally.y); g.setLineDash([5, 5]); g.beginPath(); g.moveTo(s[0], s[1]); g.lineTo(q[0], q[1]); g.stroke(); g.setLineDash([]); g.save(); g.translate(q[0], q[1]); g.scale(z, z); Art.flag(g, 0, 0, 20, Art.TEAM[0]); g.restore(); } }
  for (const b of S.blds) if (b.rally && !b.o && !b.rally.task && b !== sb && on(b.rally.x, b.rally.y)) { const q = toS(b.rally.x, b.rally.y); g.save(); g.globalAlpha = .85; g.translate(q[0], q[1]); g.scale(z * .9, z * .9); Art.flag(g, 0, 0, 20, Art.TEAM[0]); g.restore(); }
  // Wirkungskreis der Helden
  for (const r of S.regs) if (Sim.held(r.k) && r.men.length && (r.o === 0 || vis(r.cx, r.cy))) aura(g, r, al, z);
  // Nach Tiefe sortiert
  list.length = 0;
  for (const t of S.trees) if (on(t.x, t.y)) list.push([t.y, 0, t]);
  for (const d of S.deps) if (!d.b && on(d.x, d.y)) list.push([d.y, 1, d]);
  for (const b of S.blds) if (b.k === 'post' && b.wall && (b.o === 0 || seen(b.x, b.y))) { const L2 = []; for (let i = 0; i < b.wall.length; i++) { const P = c => [(c % N) * C + 16, (c / N | 0) * C + 16], p = P(b.wall[i]), l = L2[L2.length - 1], n = i + 1 < b.wall.length ? P(b.wall[i + 1]) : null; if (l && n && Math.abs(n[0] - l[0]) === 32 && Math.abs(n[1] - l[1]) === 32) continue; L2.push(p); } const f = b.done >= 1 ? L2.length : L2.length * b.done; for (let i = 0; i < f; i++) { const p = L2[i], q = L2[i + 1]; list.push([p[1] + 4, 7, { x: p[0], y: p[1], q: q && Math.abs(q[0] - p[0]) < 40 && Math.abs(q[1] - p[1]) < 40 ? q : null, o: b.o }]); } }
  for (const m of S.mts) if (m.x > L - 120 && m.x < Rr + 120 && m.y * K > To - 80 && m.y * K < Bo + 150) list.push([m.y + 10, 5, m]); if (S.dr && S.dr.st !== 'schau' && Math.abs(W / 2 - cam.x - vw / 2 / z) < vw / 2 / z + 260 && Math.abs(W / 2 * K - cam.y - vh / 2 / z) < vh / 2 / z + 260 && !list.some(q => q[1] === 5 && q[2].k === 3)) list.push([W / 2 + 10, 5, { x: W / 2, y: W / 2, r: 150, k: 3 }]);
  for (const b of S.blds) if (b.k === 'stable' && b.done >= 1 && on(b.x, b.y) && (b.o === 0 || vis(b.x, b.y))) { const n = clamp(Math.ceil(S.pl[b.o].horse / 5), 1, 9); for (let i = 0; i < n; i++) { const c = (S.t + al) / 20 + i * 37 + b.id, q = Math.floor(c / 9), f = clamp((c % 9) / 3, 0, 1), P = (n, m) => { const v = Math.sin(n * 12.9898 + m * 78.233) * 43758.5453; return v - Math.floor(v); }, x0 = P(q - 1, i), x1 = P(q, i), y0 = P(q - 1, i + 50), y1 = P(q, i + 50), x = b.x + (x0 + (x1 - x0) * f - .5) * 180, y = b.y + 70 + (y0 + (y1 - y0) * f) * 62; list.push([y, 6, { x, y, o: S.race[b.o], v: i % 3, d: x1 > x0 ? 0 : 3.14, w: f < 1 }]); } }
  for (const b of S.blds) if (on(b.x, b.y) && (b.o === 0 ? true : seen(b.x, b.y))) list.push([b.y + BLD[b.k].h * 16 - 3, 2, b]);
  for (const p of S.peas) if (!p.in && on(p.x, p.y) && (p.o === 0 || vis(p.x, p.y))) list.push([p.py + (p.y - p.py) * al, 3, p]);
  for (const r of S.regs) for (const m of r.men) if (on(m.x, m.y) && (r.o === 0 || vis(m.x, m.y))) list.push([m.py + (m.y - m.py) * al, 4, m, r]);
  list.sort((a, b) => a[0] - b[0]);
  const T = S.t + al;
  for (const [y, k, u, r] of list) {
    if (k === 0) { const s = toS(u.x, u.y), q = u.g ? z * clamp(.22 + (S.t - u.g) / Sim.WUCHS * .78, .22, 1) : z; g.drawImage(Art.TREE[u.k], s[0] - 26 * q, s[1] - 68 * q, Art.TW * q, Art.TH * q); }
    else if (k === 1) { const s = toS(u.x, u.y); g.drawImage(Art.ROCK[u.k], s[0] - 45 * z, s[1] - 40 * z, 90 * z, 60 * z); }
    else if (k === 2) { const s = toS(u.x, u.y + BLD[u.k].h * 16); Art.bld(g, u, s[0], s[1], z); }
    else if (k === 5 && u.k === 3) horst(g, u, z);
    else if (k === 5) { const s = toS(u.x, u.y), q = z * u.r / 64; g.drawImage(Art.MT[u.k], s[0] - 100 * q, s[1] - 128 * q, Art.MW * q, Art.MH * q); }
    else if (k === 7) { const s = toS(u.x, u.y), q = u.q && toS(u.q[0], u.q[1]); Art.boom(g, s[0], s[1], q ? q[0] : undefined, q ? q[1] : undefined, u.o, z); }
    else if (k === 6) { const s = toS(u.x, u.y); Art.fig(g, u.o ? 'wolf0' : 'horse', 0, u.v, u.d, u.w ? 1 + ((T / 4 | 0) & 1) : 0, s[0], s[1], z * .9); }
    else if (k === 3) { const x = u.px + (u.x - u.px) * al, mv = hyp(u.x - u.px, u.y - u.py) > .3, fr = mv ? 1 + (((T + u.id * 3) / 4 | 0) & 1) : u.w ? (((T + u.id * 5) / 8 | 0) & 1) * 3 : 0, s = toS(x, y); Art.fig(g, 'peas', u.o, 0, u.d, fr, s[0], s[1], z); if (u.c >= 12) { if (u.ck === 'wood') { g.fillStyle = '#7a5430'; g.fillRect(s[0] - 7 * z, s[1] - 15.5 * z, 14 * z, 3.4 * z); g.fillStyle = '#d3a76b'; g.fillRect(s[0] + 5.6 * z, s[1] - 15.5 * z, 1.6 * z, 3.4 * z); } else { g.fillStyle = '#e3c25a'; g.beginPath(); g.ellipse(s[0] - 4 * z, s[1] - 13 * z, 3.8 * z, 4.8 * z, .3, 0, 7); g.fill(); } } if (u.w && !mv && S.t % 16 === u.id % 16 && u.w < 3) play('chop', 160, vol(u.x, u.y) * .5); }
    else { const x = u.px + (u.x - u.px) * al, mv = hyp(u.x - u.px, u.y - u.py) > .25, act = u.at > 0 || u.fd > 0 || u.sh > 0 || (r.k === 'musk' && r.ft && !r.mv && r.st === 'form' && !r.fh && u.ld < 1.2) || ((r.k === 'pike') && r.st === 'melee' && !mv) || (r.k === 'cav' && r.eng && !mv && u.ld < 1) && r.k !== 'can', sp = r.k === 'cav' || r.k === 'wolf' || r.k === 'mage' ? 2.6 : r.k === 'troll' ? 7 : 4, g2 = ((T + (u.sl || 0) * 3) / sp | 0) & 1, fr = act ? (r.k === 'cav' && mv && u.sh > 0 && Math.cos(u.sa - u.d) < 0 ? 4 + g2 : 3) : mv ? 1 + g2 : 0, s = toS(x + ((u.sl || 0) * 7 % 5 - 2) * .8, y + ((u.sl || 0) * 11 % 5 - 2) * .7); if (r.k === 'scout') { Art.fig(g, 'scout', r.o, 0, u.d, mv ? 1 + ((T / 3 | 0) & 1) : ((T / 12 | 0) & 1) * 3, s[0], s[1] - (mv ? Math.abs(Math.sin(T * .6)) * 2 * z : 0), z * 1.6); continue; } Art.fig(g, r.k, r.o, r.k === 'cav' || r.k === 'wolf' ? (u.sl || 0) % 3 : 0, u.d, fr, s[0], s[1] - ((r.k === 'cav' || r.k === 'wolf' || r.k === 'mage') && mv ? Math.abs(Math.sin(T * .6 + u.sl)) * 1.8 * z : 0), r.k === 'troll' || r.k === 'mage' ? z * 1.25 : r.k === 'chef' ? z * 1.12 : z); }
  }
  if (dt && S.t % 7 === 0 && S.t !== puffT) { puffT = S.t; for (const b of S.blds) if (b.k === 'smith' && b.done >= 1 && !b.st && (b.o === 0 || vis(b.x, b.y)) && Sim.inMine(b)) { puffs.push({ x: b.x + 25, y: b.y - 70, vx: 3, vy: -14, s: 4, l: 3.4, m: 3.4 }); if (S.t % 21 === 0) play('clash', 400, vol(b.x, b.y) * .4); } }
  // Mündungsfeuer und Rauch
  for (const f of flashes) { f.a -= dt * 9; if (f.a > 0 && vis(f.x, f.y)) { const s = toS(f.x, f.y, f.hi ? 66 : 13); g.fillStyle = `rgba(255,226,140,${f.a})`; g.beginPath(); g.arc(s[0], s[1], (f.gross ? 8 : 3.4) * z, 0, 7); g.fill(); g.strokeStyle = `rgba(255,240,200,${f.a * .35})`; g.lineWidth = .8; const e = toS(f.tx, f.ty, 10); g.beginPath(); g.moveTo(s[0], s[1]); g.lineTo(e[0], e[1]); g.stroke(); } } flashes = flashes.filter(f => f.a > 0);
  for (const p of puffs) { p.l -= dt; p.x += (p.vx + 7) * dt; p.y += (p.vy - 2) * dt; p.vx *= 1 - dt * 1.8; p.vy *= 1 - dt * 1.8; p.s += dt * (p.m - p.l < 1 ? 11 : 4); if (p.l > 0 && vis(p.x, p.y)) { const s = toS(p.x, p.y, 12 + (p.h || 0) + (p.m - p.l) * 3), r = p.s * z; g.globalAlpha = Math.min(1, p.l / p.m * 1.5) * .86; g.drawImage(Art.SMOKE, s[0] - r, s[1] - r * .8, r * 2, r * 1.6); } } g.globalAlpha = 1; puffs = puffs.filter(p => p.l > 0); if (puffs.length > 900) puffs.splice(0, puffs.length - 900);
  for (const q of speere) { q.t += dt * 2.6; if (q.t >= 1) continue; const P = t => toS(q.x + (q.tx - q.x) * t, q.y + (q.ty - q.y) * t, 14 + (q.hi ? 52 * (1 - t) : 0) + Math.sin(t * 3.14) * 26), a = P(q.t), b = P(Math.min(1, q.t + .02)), l = hyp(b[0] - a[0], b[1] - a[1]) || 1, c = (b[0] - a[0]) / l * 9 * z, d = (b[1] - a[1]) / l * 9 * z; g.lineCap = 'round'; g.strokeStyle = '#4a3220'; g.lineWidth = 1.5 * z; g.beginPath(); g.moveTo(a[0] - c, a[1] - d); g.lineTo(a[0] + c, a[1] + d); g.stroke(); g.strokeStyle = '#dfe6e8'; g.lineWidth = 2 * z; g.beginPath(); g.moveTo(a[0] + c * .7, a[1] + d * .7); g.lineTo(a[0] + c * 1.15, a[1] + d * 1.15); g.stroke(); } speere = speere.filter(q => q.t < 1);
  for (const q of blitze) { q.a -= dt * 1.5; if (q.a > 0 && (vis(q.x, q.y) || vis(q.tx, q.ty))) blitzen(g, q, z); } blitze = blitze.filter(q => q.a > 0);
  for (const b of S.blds) if ((b.br || (b.cap > 0 && b.by >= 0 && Sim.fremd(b.o, b.by))) && on(b.x, b.y) && vis(b.x, b.y)) feuer(g, b.x, b.y, BLD[b.k].w, b.br ? 1 : Math.min(1, b.cap / Sim.capMax(b)), z, dt, b.id);
  for (const b of S.blds) if (b.gl && S.t - b.gt < 400 && on(b.x, b.y) && vis(b.x, b.y)) feuer(g, b.x, b.y, BLD[b.k].w, Math.min(1, .25 + b.gl * .16), z, dt, b.id);
  for (const q of grans) { q.t += dt * 1.5; if (q.t >= 1) { if (vis(q.tx, q.ty) || seen(q.tx, q.ty)) { for (let i = 0; i < 4; i++) { const m = .9 + Math.random(); puffs.push({ x: q.tx + Math.random() * 12 - 6, y: q.ty + Math.random() * 8 - 4, vx: Math.random() * 30 - 15, vy: -10, s: 5 + Math.random() * 6, l: m, m, h: 8 }); } flashes.push({ x: q.tx, y: q.ty, tx: q.tx, ty: q.ty, a: 1.2, gross: 1 }); play('boom', 160, vol(q.tx, q.ty) * .35); } continue; } if (vis(q.x, q.y)) { const p = toS(q.x + (q.tx - q.x) * q.t, q.y + (q.ty - q.y) * q.t, 14 + Math.sin(q.t * 3.14) * 46); g.fillStyle = '#1d1a18'; g.beginPath(); g.arc(p[0], p[1], 2.4 * z, 0, 7); g.fill(); g.fillStyle = '#ffb340'; g.beginPath(); g.arc(p[0] + z, p[1] - 2.2 * z, 1.1 * z, 0, 7); g.fill(); } } grans = grans.filter(q => q.t < 1);
  const DF = S.dr && vis(S.dr.x, S.dr.y); if (!DF) drachenflug(g, al, z, dt);
  // Regimentsfahnen
  for (const r of S.regs) if (r.men.length && r.k !== 'scout' && (r.o === 0 || vis(r.cx, r.cy)) && on(r.cx, r.cy)) {
    const s = toS(r.cx, r.cy), q = Math.max(.8, z * .85), y = s[1] - (r.k === 'mage' ? 58 : Sim.held(r.k) ? 47 : 30) * z, me = sel.r.includes(r); g.save(); g.translate(s[0], y); g.scale(q, q);
    Art.flag(g, 0, 4, 30, Art.TEAM[r.o]);
    const HE = Sim.held(r.k), st = HE ? r.men[0].hp / UNITS[r.k].hp : r.men.length / Math.max(1, r.n0); g.fillStyle = 'rgba(12,24,46,.85)'; g.fillRect(-15, 5, 30, me ? 6 : 4.4); g.fillStyle = st > .6 ? '#9ccf6a' : st > .3 ? '#e8b84a' : '#ea5a45'; g.fillRect(-14, 6, 28 * Math.min(1, st), me ? 4 : 2.4);
    if (HE) { g.fillStyle = '#ffd34d'; g.strokeStyle = '#3b2a08'; g.lineWidth = .8; g.beginPath(); for (const [i, p] of [[-24, 9.5], [-25.5, 1.5], [-21.5, 5], [-19, 0], [-16.5, 5], [-12.5, 1.5], [-14, 9.5]].map(p => [p[0] - 6, p[1]]).entries()) i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]); g.closePath(); g.fill(); g.stroke(); } // Krone
    if (r.fh && r.o === 0) { g.fillStyle = '#d8412f'; g.fillRect(-15, -34, 12, 4); } g.restore();
  }
  // Eroberungsbalken, Ausbildung
  for (const b of S.blds) if (b.cap > 0 && seen(b.x, b.y) && on(b.x, b.y)) { const s = toS(b.x, b.y - BLD[b.k].h * 16, 40), w = 60 * z; g.fillStyle = 'rgba(12,24,46,.9)'; g.fillRect(s[0] - w / 2 - 1, s[1] - 1, w + 2, 8); g.fillStyle = Art.TEAM[b.by >= 0 ? b.by : 1 - Math.min(1, b.o)].l; g.fillRect(s[0] - w / 2, s[1], w * b.cap / Sim.capMax(b), 6); }
  // Nebel
  if (fogOn) { const d = fogI.data, v = S._vis, e = S.seen, f = Math.min(1, dt * (N > 150 ? 18 : 6)); if (N < 150 || ++fogF % 3 === 0) { for (let i = 0; i < N * N; i++) { const t = v[i] ? 0 : e[i] ? .4 : 1; fogA[i] += (t - fogA[i]) * f; } for (let i = 0; i < N * N; i++) { const x = i % N, y = i / N | 0, l = x ? i - 1 : i, q = x < N - 1 ? i + 1 : i, u = y ? -N : 0, w = y < N - 1 ? N : 0; const a = (fogA[i] * 4 + (fogA[l] + fogA[q] + fogA[i + u] + fogA[i + w]) * 2 + fogA[l + u] + fogA[q + u] + fogA[l + w] + fogA[q + w]) / 16; d[i * 4] = 14; d[i * 4 + 1] = 20; d[i * 4 + 2] = 16; d[i * 4 + 3] = clamp(a * 1.25 - .1, 0, 1) * 255; } fogG.putImageData(fogI, 0, 0); } const s = toS(0, 0); g.imageSmoothingQuality = 'high'; g.drawImage(fogC, s[0], s[1], W * z, W * K * z); }
  if (DF) drachenflug(g, al, z, dt); // über dem Nebel, damit Flügel und Schwanz nicht abgeschnitten sind
  // Jenseits der Karte ist alles schwarz, auch Gipfel und Bäume, die über den Rand ragen
  { const a = toS(0, 0), b = toS(W, W), e = 30 * z, X0 = a[0], Y0 = a[1], X1 = b[0], Y1 = b[1], c0 = 'rgba(14,20,16,0)', c1 = '#0e1410'; g.fillStyle = c1;
    if (X0 > 0) g.fillRect(0, 0, X0 + .5, vh); if (X1 < vw) g.fillRect(X1 - .5, 0, vw - X1 + 1, vh); if (Y0 > 0) g.fillRect(0, 0, vw, Y0 + .5); if (Y1 < vh) g.fillRect(0, Y1 - .5, vw, vh - Y1 + 1);
    const fade = (x0, y0, x1, y1, x, y, w, h) => { const q = g.createLinearGradient(x0, y0, x1, y1); q.addColorStop(0, c1); q.addColorStop(1, c0); g.fillStyle = q; g.fillRect(x, y, w, h); };
    if (X0 > -e) fade(X0, 0, X0 + e, 0, X0, 0, e, vh); if (X1 < vw + e) fade(X1, 0, X1 - e, 0, X1 - e, 0, e, vh); if (Y0 > -e) fade(0, Y0, 0, Y0 + e, 0, Y0, vw, e); if (Y1 < vh + e) fade(0, Y1, 0, Y1 - e, 0, Y1 - e, vw, e); }
  // Mauer und Wächter: sichtbar, sobald gekämpft wird, etwas beschädigt ist oder eigene Truppen gewählt sind
  for (const b of S.blds) if (Sim.garCap(b) && b.done >= 1 && seen(b.x, b.y) && on(b.x, b.y)) {
    const hp = b.hp === undefined ? 1 : b.hp; if (!(b.sgn || hp < 1 || sel.b === b.id || (b.o && b.gar > 0 && sel.r.length && sel.r[0].k !== 'scout'))) continue;
    const s = toS(b.x, b.y - BLD[b.k].h * 16, b.k === 'tower' ? 92 : 70), w = 92, x = s[0] - w / 2, y = s[1] - 36; g.save(); g.fillStyle = 'rgba(28,28,30,.9)'; g.beginPath(); g.roundRect(x - 8, y - 5, w + 16, 40, 11); g.fill();
    const row = (yy, t, v, c) => { g.font = '600 11px -apple-system,system-ui,sans-serif'; g.textBaseline = 'middle'; g.fillStyle = '#fff'; g.textAlign = 'left'; g.fillText(t[0], x, yy); g.textAlign = 'right'; g.fillText(t[1], x + w, yy); g.fillStyle = 'rgba(255,255,255,.22)'; g.beginPath(); g.roundRect(x, yy + 7, w, 3.6, 1.8); g.fill(); if (v > 0) { g.fillStyle = c; g.beginPath(); g.roundRect(x, yy + 7, Math.max(3.6, w * v), 3.6, 1.8); g.fill(); } };
    row(y + 3, ['Wall', Math.ceil(hp * 100) + '%'], hp, hp > .5 ? '#d9b46a' : hp > .25 ? '#ff9f0a' : '#ff453a'); row(y + 21, ['Guards', `${b.gar}/${Sim.garCap(b)}`], b.gar / Sim.garCap(b), Art.TEAM[b.o].l); g.restore();
  }
  overlay(z);
}
function overlay(z) {
  if (mode !== 'play') return;
  for (const m of marks) { const s = toS(m.x, m.y), a = m.l; g.strokeStyle = m.c; g.globalAlpha = Math.min(1, a * 2); g.lineWidth = 2; g.beginPath(); g.ellipse(s[0], s[1], (6 + a * 22) * z, (3 + a * 12) * z, 0, 0, 7); g.stroke(); } g.globalAlpha = 1;
  if (placing) { const [cx, cy] = snap(placing.k), T = BLD[placing.k], ok = Sim.canPlace(placing.k, cx, cy, 0), s = toS(cx * C, cy * C); if (T.res) { g.fillStyle = 'rgba(230,200,100,.25)'; g.fillRect(s[0] - 64 * z, s[1] - 64 * K * z, 192 * z, 192 * K * z); } g.fillStyle = ok ? 'rgba(156,207,106,.45)' : 'rgba(216,65,47,.5)'; g.fillRect(s[0], s[1], T.w * 32 * z, T.h * 32 * K * z); g.globalAlpha = .7; Art.bld(g, { k: placing.k, o: 0, id: 0, done: 1, r: (S.deps.find(d => d.cx === cx && d.cy === cy) || { k: 'gold' }).k }, ...toS((cx + T.w / 2) * C, (cy + T.h) * C), z); g.globalAlpha = 1; if (T.gar) { const c = toS((cx + 1) * C, (cy + 1) * C); g.strokeStyle = 'rgba(244,241,230,.7)'; g.setLineDash([7, 7]); g.lineWidth = 1.5; g.beginPath(); g.ellipse(c[0], c[1], T.rng * z, T.rng * K * z, 0, 0, 7); g.stroke(); g.setLineDash([]); }
    if (placing.k === 'post' && ok) { const w = Sim.postWall(cx, cy); g.fillStyle = w.closed ? 'rgba(156,207,106,.6)' : 'rgba(232,184,74,.6)'; for (const c of w.cells) { const q = toS((c % N) * C, (c / N | 0) * C); g.fillRect(q[0], q[1], 32 * z, 32 * K * z); } }
    if (placing.k === 'post') for (const p of [...(S.pass || []), ...S.fords]) if (seen(p[0], p[1])) { const q = toS(p[0], p[1]); g.strokeStyle = '#f4f1e6'; g.lineWidth = 2; g.beginPath(); g.ellipse(q[0], q[1], 95 * z, 58 * z, 0, 0, 7); g.stroke(); }
    if (placing.k === 'bridge') { const w = toW(mouse.x, mouse.y), q = Sim.bridgeSpot(w[0], w[1], 0); if (q) { const a = toS((cx + 1) * C, (cy + 1) * C), m = toS(q.mx, q.my), e = toS(q.ox, q.oy); g.strokeStyle = ok ? 'rgba(156,207,106,.9)' : 'rgba(216,65,47,.9)'; g.lineWidth = 26 * z; g.globalAlpha = .4; g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(m[0], m[1]); g.stroke(); g.globalAlpha = 1; if (!q.pt) { g.strokeStyle = '#f4f1e6'; g.lineWidth = 2; g.beginPath(); g.ellipse(e[0], e[1], 36 * z, 22 * z, 0, 0, 7); g.stroke(); } } }
    if (placing.k === 'mine') for (const d of S.deps) if (!d.b && seen(d.x, d.y)) { const q = toS(d.x, d.y); g.strokeStyle = '#f4f1e6'; g.lineWidth = 2; g.beginPath(); g.ellipse(q[0], q[1], 48 * z, 28 * z, 0, 0, 7); g.stroke(); } }
  if (tstart && !tstart.mv && !tstart.hold && !placing && !boxMode && touches.size === 1) { // Ring füllt sich beim Halten
    const q = (performance.now() - tstart.t) / holdMs, a = Math.max(0, (q * holdMs - 120) / (holdMs - 120)); if (a > 0) { g.lineWidth = 5; g.lineCap = 'round'; g.strokeStyle = 'rgba(255,255,255,.45)'; g.beginPath(); g.arc(tstart.x, tstart.y, 46, 0, 7); g.stroke(); g.strokeStyle = '#0a84ff'; g.beginPath(); g.arc(tstart.x, tstart.y, 46, -1.571, -1.571 + Math.min(1, a) * 6.283); g.stroke(); }
    if (q >= 1) { tstart.hold = true; boxMode = true; box = { x: tstart.x, y: tstart.y }; mouse.x = tstart.x; mouse.y = tstart.y; hudDirty = true; play('tick', 0); }
  }
  if (box) { g.fillStyle = 'rgba(10,132,255,.18)'; g.strokeStyle = '#0a84ff'; g.lineWidth = 1.5; g.fillRect(box.x, box.y, mouse.x - box.x, mouse.y - box.y); g.strokeRect(box.x, box.y, mouse.x - box.x, mouse.y - box.y); }
  if (rdrag && rdrag.go) { const o = dragOrder(); if (o) { g.fillStyle = 'rgba(244,241,230,.85)'; for (const [r, x, y, f] of Sim.cmdMove(sel.r.map(r => Object.assign({}, r)), o.x, o.y, { f: o.f, len: o.len, dry: true })) { r.ax = x; r.ay = y; r.f = f; r._off = null; Sim.offs(r); for (let i = 0; i < r.men.length; i++) { const p = Sim.slot(r, i), s = toS(p[0], p[1]); g.fillRect(s[0] - 1.6 * z, s[1] - 1 * z, 3.2 * z, 2 * z); } const s = toS(x, y), e = toS(x + Math.cos(f) * 46, y + Math.sin(f) * 46); g.strokeStyle = '#f4f1e6'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(s[0], s[1]); g.lineTo(e[0], e[1]); g.stroke(); } } }
}
function drawMini() {
  if (mini.hidden) return;
  const w = mini.width, h = mini.height, k = w / W, ky = h / W; if (!mapS) { mapS = document.createElement('canvas'); mapS.width = w; mapS.height = h; const q = mapS.getContext('2d'); q.drawImage(gr, 0, 0, w, h); q.fillStyle = '#8f8a7c'; for (const m of S.mts) { q.beginPath(); q.arc(m.x * k, m.y * ky, m.r * k * .95, 0, 7); q.fill(); } }
  if (S.t - mapTt > 100 || !mapT) { mapTt = S.t; mapT = mapT || document.createElement('canvas'); mapT.width = w; mapT.height = h; const q = mapT.getContext('2d'), e = N > 150 ? 2.6 : 4; q.drawImage(mapS, 0, 0); q.fillStyle = '#3f5a2a'; for (const t of S.trees) q.fillRect(t.x * k - e / 2, t.y * ky - e / 2, e, e * .75); }
  mg.drawImage(mapT, 0, 0);
  for (const d of S.deps) if (seen(d.x, d.y)) { mg.fillStyle = d.k === 'gold' ? '#f2c53d' : '#c8643a'; mg.beginPath(); mg.arc(d.x * k, d.y * ky, 3.8, 0, 7); mg.fill(); }
  for (const b of S.blds) if (b.o === 0 || seen(b.x, b.y)) { const T = BLD[b.k]; mg.fillStyle = b.o ? '#101010' : '#ffffff'; mg.fillRect(b.cx * C * k - 1, b.cy * C * ky - 1, T.w * C * k + 2, T.h * C * ky + 2); mg.fillStyle = Art.TEAM[b.o].c; mg.fillRect(b.cx * C * k, b.cy * C * ky, T.w * C * k, T.h * C * ky); }
  for (const p of S.peas) if (!p.in && (p.o === 0 || vis(p.x, p.y))) { mg.fillStyle = p.o ? Art.TEAM[p.o].l : '#9db9ff'; mg.fillRect(p.x * k - 1, p.y * ky - 1, 3, 3); }
  for (const r of S.regs) if (r.men.length && (r.o === 0 || vis(r.cx, r.cy))) { mg.fillStyle = r.o ? '#101010' : '#ffffff'; mg.fillRect(r.cx * k - 6, r.cy * ky - 5, 12, 10); mg.fillStyle = Art.TEAM[r.o].c; mg.fillRect(r.cx * k - 4, r.cy * ky - 3, 8, 6); }
  mg.imageSmoothingEnabled = true; mg.drawImage(fogC, 0, 0, w, h); { const D = S.dr; if (D && !['schlaf', 'heiss', 'tot'].includes(D.st) && seen(D.x, D.y)) { const x = D.x * k, y = D.y * ky, p = 9 + Math.sin(performance.now() / 160) * 2; mg.fillStyle = '#ff3b30'; mg.strokeStyle = '#fff'; mg.lineWidth = 2; mg.beginPath(); mg.moveTo(x + p * 1.5, y); mg.lineTo(x - p, y - p * 1.1); mg.lineTo(x - p * .4, y); mg.lineTo(x - p, y + p * 1.1); mg.closePath(); mg.fill(); mg.stroke(); } } mg.strokeStyle = '#f4f1e6'; mg.lineWidth = 3; mg.strokeRect(cam.x * k, cam.y / K * ky, vw / cam.z * k, (vh - hudH()) / cam.z / K * ky);
  if (lastAlert && performance.now() - lastAlert.t < 5000) { mg.strokeStyle = '#ff5a40'; mg.lineWidth = 4; mg.beginPath(); mg.arc(lastAlert.x * k, lastAlert.y * ky, 10 + performance.now() / 18 % 26, 0, 7); mg.stroke(); }
}

/* ---------- Auswahl ---------- */
const mineP = () => sel.p, clean = () => { sel.p = sel.p.filter(p => p.o === 0 && S.peas.includes(p)); sel.r = sel.r.filter(r => r.men.length && S.regs.includes(r)); const b = Sim.bld(sel.b); if (!b) sel.b = 0; };
let sheet = false; // Blatt unten ausgeklappt? Gebäude öffnen es, Leute nur auf großen Schirmen, ein Tipp ins Leere schließt es
function setSel(o) { sel = Object.assign({ p: [], r: [], b: 0 }, o); amode = false; rmode = 0; raze = 0; fresh = !!sel.b; sheet = !!sel.b || (wide() && !!(sel.p.length || sel.r.length)); burger(false); hudDirty = true; }
function pick(sx, sy) { // was liegt unter dem Zeiger?
  const Z = cam.z, z = touch ? Math.max(Z, 1.5) : Z, pad = touch ? 5 : 0; let best = null, bd = 1e9;
  for (const r of S.regs) if (r.o === 0 || vis(r.cx, r.cy)) { const f = toS(r.cx, r.cy); if (r.men.length && Math.abs(sx - f[0] - 5 * Z) < 15 * Z + pad && sy > f[1] - 60 * Z - pad && sy < f[1] - 18 * Z) { best = { r }; bd = 3; } for (const m of r.men) { const s = toS(m.x, m.y), d = hyp(sx - s[0], (sy - s[1] + 9 * z) * .7); if (d < 12 * z && d < bd) { bd = d; best = { r }; } } }
  for (const p of S.peas) if (!p.in && (p.o === 0 || vis(p.x, p.y))) { const s = toS(p.x, p.y), d = hyp(sx - s[0], (sy - s[1] + 9 * z) * .7); if (d < 10 * z && d < bd) { bd = d; best = { p }; } }
  if (best) return best; const [x, y] = toW(sx, sy);
  for (const b of S.blds) if (b.o === 0 || seen(b.x, b.y)) { const T = BLD[b.k], s = toS(b.x, b.y), w = T.w * 16 * Z + pad, h = T.h * 16 * K * Z + pad; if (Math.abs(sx - s[0]) < w && sy < s[1] + h && sy > s[1] - h - 26 * Z) return { b }; }
  for (const b of S.blds) if (b.o && b.k === 'post' && b.wall && b.done >= 1 && seen(b.x, b.y)) for (const c of b.wall) if (hyp((c % N) * C + 16 - x, (c / N | 0) * C + 8 - y) < 26 + pad * 2) return { b };
  for (const d of S.deps) if (!d.b && hyp(d.x - x, d.y - y) < 46) return { d };
  let t = null, td = 26; for (const q of S.trees) { const d = Math.min(hyp(q.x - x, q.y - y), hyp(q.x - x, q.y - y - 34)); if (d < td) { td = d; t = q; } } if (t && seen(t.x, t.y)) return { t };
  return { x, y };
}
function boxSel(x0, y0, x1, y1, add) {
  const a = Math.min(x0, x1), b = Math.max(x0, x1), c = Math.min(y0, y1), d = Math.max(y0, y1), inb = (u) => { const s = toS(u.x, u.y, 8); return s[0] > a && s[0] < b && s[1] > c && s[1] < d; };
  const r = S.regs.filter(r => r.o === 0 && r.men.some(inb)), p = r.length ? [] : S.peas.filter(p => p.o === 0 && !p.in && inb(p));
  if (r.length) setSel({ r: add ? [...new Set([...sel.r, ...r])] : r }); else if (p.length) setSel({ p: add ? [...new Set([...sel.p, ...p])] : p }); else if (!add) setSel({});
}
function click(sx, sy, add, dbl) {
  const h = pick(sx, sy);
  if (h.r && h.r.o === 0) { if (dbl) setSel({ r: S.regs.filter(r => r.o === 0 && r.k === h.r.k && onScr(r.cx, r.cy)) }); else setSel({ r: add ? (sel.r.includes(h.r) ? sel.r.filter(r => r !== h.r) : [...sel.r, h.r]) : [h.r] }); }
  else if (h.p && h.p.o === 0) { if (dbl) setSel({ p: S.peas.filter(p => p.o === 0 && !p.in && onScr(p.x, p.y)) }); else setSel({ p: add ? [...new Set([...sel.p, h.p])] : [h.p] }); }
  else if (h.r) { setSel({}); hint(Sim.held(h.r.k) ? `${heldN(h.r)}, ${von(h.r.o)} ${UNITS[h.r.k].name.toLowerCase()}, ${FEIND[h.r.k]}` : `${Von(h.r.o)} ${UNITS[h.r.k].name.toLowerCase()} ${FEIND[h.r.k]}`); }
  else if (h.b) setSel({ b: h.b.id }); else if (!add) setSel({});
}
const onScr = (x, y) => { const s = toS(x, y); return s[0] > 0 && s[0] < vw && s[1] > 0 && s[1] < vh - hudH(); };
const mark = (x, y, c = '#9ccf6a') => { marks.push({ x, y, l: .6, c }); play('tick', 60); };
function order(sx, sy) {
  if (!wide() && sheet && !sel.b) { sheet = false; hudDirty = true; }
  const h = pick(sx, sy), [x, y] = toW(sx, sy);
  if (sel.p.length) {
    if (h.t) { Sim.cmdPeas(sel.p, { k: 'wood', t: h.t.id }); mark(h.t.x, h.t.y); }
    else if (h.b && h.b.o === 0 && h.b.done < 1) { Sim.cmdPeas(sel.p, { k: 'build', b: h.b.id }); mark(h.b.x, h.b.y); }
    else if (h.b && h.b.o === 0 && BLD[h.b.k].max && h.b.k !== 'mill') { const fr = BLD[h.b.k].max - Sim.staff(h.b); if (fr <= 0) return hint(`Every place is taken: ${BLD[h.b.k].max} peasants at most.`); Sim.cmdPeas(sel.p.slice(0, fr), { k: 'mine', b: h.b.id }); mark(h.b.x, h.b.y); }
    else if (h.b && h.b.o === 0 && h.b.k === 'mill') { const fr = BLD.mill.max - Sim.staff(h.b); if (fr <= 0) return hint('Every field of this mill is taken. Build a second mill.'); Sim.cmdPeas(sel.p.slice(0, fr), { k: 'farm', b: h.b.id }); mark(h.b.x, h.b.y); }
    else if (h.d) { hint(`There is ${h.d.k} here. Build a mine on it.`); Sim.cmdPeas(sel.p, { k: 'move', x, y: y + 50 }); }
    else { Sim.cmdPeas(sel.p, { k: 'move', x, y }); sel.p.forEach(p => p.gr = S.t + 1200); mark(x, y); }
  } else if (sel.r.length) {
    for (const q of sel.r) if (q.k === 'scout') { q.xp = 0; q.hm = 0; }
    if (aufDrache(sx, sy) && sel.r.some(q => q.k !== 'scout')) { hint(drachenrat()); Sim.cmdDrache(sel.r); mark(S.dr.x, S.dr.y, '#ff5a40'); }
    else if (h.r && h.r.o) { Sim.cmdAttack(sel.r, h.r); mark(h.r.cx, h.r.cy, '#ff5a40'); }
    else if (h.b && h.b.o) { const t = h.b.gar > 0 ? h.b : Sim.guardOf(h.b); if (t) { if (Sim.cmdSiege(sel.r, t)) { mark(t.x, t.y, '#ff5a40'); hint((t === h.b ? '' : 'First the tower, then the rest. ') + rat(t)); } else hint(sel.r.some(q => q.k !== 'scout') ? 'These troops have no way to get there.' : 'Scouts cannot attack gates.'); } else conquer(h.b); }
    else if (h.b && h.b.o === 0 && Sim.garCap(h.b) > h.b.gar && h.b.done >= 1 && sel.r.some(r => r.k === 'musk')) { Sim.cmdGarrison(sel.r, h.b); mark(h.b.x, h.b.y); hint('Musketeers are manning the tower.'); }
    else { const V = sel.r[0].k !== 'scout' && Sim.umweg(sel.r[0], x, y); Sim.cmdMove(sel.r, x, y, { am: amode }); mark(x, y, amode ? '#ff5a40' : undefined); if (V && seen(V.x, V.y)) hint(`${Von(V.o)} gatehouse blocks the short way. ${touch ? 'Tap' : 'Right-click'} the gate to storm it, or your troops will march around.`); }
    amode = false; hudDirty = true;
  } else { const b = Sim.bld(sel.b); if (b && b.o === 0 && ['hall', 'barr', 'akad'].includes(b.k)) { let task = null; if (b.k === 'hall') { if (h.t) task = { k: 'wood', t: h.t.id }; else if (h.b && h.b.o === 0 && h.b.k === 'mill') task = { k: 'farm', b: h.b.id }; else if (h.b && h.b.o === 0 && BLD[h.b.k].max) task = { k: 'mine', b: h.b.id }; } b.rally = { x: h.t ? h.t.x : h.b ? h.b.x : x, y: h.t ? h.t.y : h.b ? h.b.y : y, task }; mark(b.rally.x, b.rally.y); hudDirty = true; hint(task ? 'New peasants will start work there at once.' : b.k === 'hall' ? 'New peasants will gather here.' : 'All new soldiers will march here at once.'); } }
}
function rat(b) { // ehrliche Einschätzung vor dem Sturm
  const n = sel.r.reduce((a, q) => a + (q.k === 'musk' ? q.men.length : q.k === 'cav' ? q.men.length * 1.3 : q.k === 'pike' ? q.men.length * .5 : 0), 0), c = sel.r.filter(q => q.k === 'can').length, v = n / Math.max(1, b.gar), T = nb(b.k, b.o);
  if (c) return `The cannon fire from beyond its range. In about ${Math.max(10, Math.round(60 * BLD[b.k].wall * (b.hp === undefined ? 1 : b.hp) / c / 10) * 10)} seconds the wall will fall.${sel.r.length > c ? '' : ' Bring troops along: the guards will then come out.'}`;
  if (sel.r.every(q => q.k === 'mage')) return 'The wizard strikes at the gate from a distance.';
  return v < 2.4 ? `Too few men against ${b.gar} guards: this will probably cost you the whole force. Bring at least two full companies.` : v < 5.5 ? `Assault with shot, grenades and pikes. It mostly works in under a minute, but it costs many men.` : `Assault with shot, grenades and pikes. With this many men it will be quick.`;
}
/* ---------- Drache ---------- */
let gluten = [], schilde = [];
function horst(g, u, z) { // der Berg in der Mitte, darin der Schlafende oder das blanke Gold
  const s = toS(u.x, u.y), D = S.dr; g.drawImage(Art.HORST, s[0] - Art.HX * z, s[1] - Art.HY * z, 420 * z, 290 * z); if (!D) return; const t = performance.now() / 1000;
  if (D.st === 'schlaf' || D.st === 'heiss') { Art.schlaefer(g, s[0] - 2 * z, s[1] - 92 * z, z * .98, D.st === 'heiss' ? t * 3 : t, D.st === 'heiss'); if (vis(u.x, u.y) && Math.random() < (D.st === 'heiss' ? .16 : .035)) { const m = 2.4; puffs.push({ x: u.x - 60, y: u.y + 4, vx: -8, vy: -10, s: D.st === 'heiss' ? 9 : 5, l: m, m, h: 66 }); } }
}
function drachenflug(g, al, z, dt) {
  gluten = gluten.filter(q => S.t - q.t < 60); for (const q of gluten) if (vis(q.x, q.y)) { const a = (S.t - q.t + al) / 60, s = toS(q.x, q.y), R = q.r * z; g.save(); g.globalAlpha = Math.min(1, (1 - a) * 2); g.fillStyle = 'rgba(30,16,8,.5)'; g.beginPath(); g.ellipse(s[0], s[1], R * .9, R * .56, 0, 0, 7); g.fill(); if (a > .12) for (let i = 0; i < 13; i++) { const w = i * 2.4 + q.x, d = Math.sqrt((i + .5) / 13) * R * .85; flamme(g, s[0] + Math.cos(w) * d, s[1] + Math.sin(w) * d * K, (15 + i % 4 * 5) * z * (1.15 - a), i * 1.7); } g.restore(); }
  const D = S.dr; if (!D) return; const T = S.t + al, lebt = D.st !== 'tot'; if (D.st === 'schlaf' || D.st === 'heiss' || (!lebt && T - D.tt > 700)) return;
  const x = D.px + (D.x - D.px) * al, y = D.py + (D.y - D.py) * al, h = (lebt ? D.ph + (D.h - D.ph) * al : Math.max(0, D.h - Math.pow((T - D.tt) / 26, 2))), da = Math.atan2(Math.sin(D.d - D.pd), Math.cos(D.d - D.pd)), t = T / 20, hor = hyp(x - W / 2, y - W / 2) < 95 ? 84 * (1 - h) : 0, s = toS(x, y, 118 * h + hor), b = toS(x, y);
  let d = D.pd + da * al, fire = 0; const e = (T - (D.at === undefined ? -999 : D.at)) / 20; if (lebt && D.fx !== undefined && e < 1.3) { const f = toS(D.fx, D.fy), w = Math.atan2((f[1] - s[1]) / .8, f[0] - s[0]), k = clamp(Math.min(e * 5, (1.3 - e) * 2.5), 0, 1); d += Math.atan2(Math.sin(w - d), Math.cos(w - d)) * k; fire = e < .8 ? k : 0; }
  g.save(); g.globalAlpha = lebt ? .3 : .3; g.fillStyle = '#0d1408'; g.translate(b[0] + 26 * z * h, b[1] + 8 * z * h); g.scale(1, K); g.rotate(d); g.beginPath(); g.ellipse(0, 0, 92 * z, 34 * z, 0, 0, 7); g.fill(); g.beginPath(); g.ellipse(-12 * z, 0, 44 * z, 150 * z * (.7 + .3 * Math.cos(t * 5)), 0, 0, 7); g.fill(); g.restore();
  if (!lebt) g.globalAlpha = clamp((700 - T + D.tt) / 100, 0, 1); Art.drache(g, s[0], s[1], z * .98, { d, w: t * (D.st === 'raub' || D.st === 'wehr' ? 7 : 5), fire, bend: clamp(da * 14, -1, 1), t, tot: !lebt }); g.globalAlpha = 1; if (!lebt) return;
  if (fire > 0) { // Feuerstrahl vom Maul bis zum Ziel
    const f = toS(D.fx, D.fy), m = [s[0] + Math.cos(d) * 148 * z, s[1] + Math.sin(d) * 148 * z * .8], v = clamp(e * 3.2, 0, 1), n = 34; g.save(); g.globalCompositeOperation = 'lighter'; for (let i = 0; i < n; i++) { const u = ((i / n + t * 2.3) % 1) * v, w = (5 + u * 52) * z, j = Math.sin(i * 12.9 + t * 9) * w * .32, X = m[0] + (f[0] - m[0]) * u + j, Y = m[1] + (f[1] - m[1]) * u + j * .5, q = g.createRadialGradient(X, Y, 0, X, Y, w); q.addColorStop(0, `rgba(255,${240 - u * 90 | 0},${170 - u * 140 | 0},${.62 - u * .2})`); q.addColorStop(.5, `rgba(255,${130 - u * 50 | 0},20,${.34 - u * .1})`); q.addColorStop(1, 'rgba(180,30,0,0)'); g.fillStyle = q; g.beginPath(); g.arc(X, Y, w, 0, 7); g.fill(); } g.restore(); if (dt && Math.random() < .5) { const k = 1.6 + Math.random(); puffs.push({ x: D.fx + Math.random() * 80 - 40, y: D.fy + Math.random() * 50 - 25, vx: 4, vy: -16, s: 9 + Math.random() * 8, l: k, m: k }); } }
  schilde = schilde.filter(q => S.t - q.t < 22); for (const q of schilde) { const a = 1 - (S.t - q.t + al) / 22, c = toS(q.x, q.y), R = UNITS.mage.aura * z; if (a <= 0) continue; g.save(); g.translate(c[0], c[1]); g.beginPath(); g.ellipse(0, 0, R, R * .86, 0, Math.PI, 0); g.ellipse(0, 0, R, R * K, 0, 0, Math.PI); const k = g.createRadialGradient(-R * .2, -R * .3, R * .2, 0, 0, R); k.addColorStop(0, `rgba(170,230,255,${a * .08})`); k.addColorStop(1, `rgba(130,215,255,${a * .42})`); g.fillStyle = k; g.fill(); g.strokeStyle = `rgba(230,250,255,${a})`; g.lineWidth = 2.6 * z; g.stroke(); g.restore(); }
  if (D.st === 'wehr' || D.st === 'raub' || (D.hp < Sim.HORT.hp * .98 && D.st !== 'schlaf')) { const w = 150, X = s[0] - w / 2, Y = s[1] - 92 * z - 40, p = D.hp / Sim.HORT.hp, q = D.st === 'raub' ? clamp(Sim.mut(D), 0, 1) : -1; g.save(); g.fillStyle = 'rgba(28,28,30,.88)'; g.beginPath(); g.roundRect(X - 9, Y - 7, w + 18, q >= 0 ? 41 : 26, 11); g.fill(); g.font = '600 11px -apple-system,system-ui,sans-serif'; g.textBaseline = 'middle'; const row = (yy, a, v, c) => { g.fillStyle = '#fff'; g.textAlign = 'left'; g.fillText(a, X, yy); g.textAlign = 'right'; g.fillText(Math.ceil(v * 100) + '%', X + w, yy); g.fillStyle = 'rgba(255,255,255,.22)'; g.beginPath(); g.roundRect(X, yy + 7, w, 3.6, 1.8); g.fill(); g.fillStyle = c; g.beginPath(); g.roundRect(X, yy + 7, Math.max(3.6, w * v), 3.6, 1.8); g.fill(); }; row(Y + 3, 'Dragon', p, '#ff453a'); if (q >= 0) row(Y + 19, 'Resolve', q, '#ffb340'); g.restore(); }
}
const aufDrache = (sx, sy) => { const D = S.dr; if (!D || D.st === 'tot' || !seen(D.x, D.y)) return false; const n = D.st === 'schlaf' || D.st === 'heiss', s = toS(D.x, D.y, n ? 90 : 118 * D.h); return hyp(sx - s[0], (sy - s[1]) * 1.3) < (n ? 84 : 78) * cam.z; };
function drachenrat() { const n = sel.r.reduce((a, q) => a + (q.k === 'musk' || q.k === 'cav' ? q.men.length : 0), 0), g = S.regs.reduce((a, q) => a + (q.o || q.gd || q.sc ? 0 : q.men.length), 0), D = S.dr; if (D.st === 'raub' || D.st === 'flug') return 'Muskets and towers will drive him off.'; return n < 1 ? 'Only muskets, carbines and cannon reach the dragon.' : g < 1300 ? `Fire on the dragon! With fewer than 1,500 men you will hardly kill him, and he will pay your town a visit.` : 'Fire on the dragon! It will be a slaughter either way.'; }
function aura(g, r, al, z) { // Kuppelrand: gefüllte Scheibe, heller Doppelring, umlaufende Runen
  const R = UNITS[r.k].aura * z, m = r.men[0], s = toS(m.px + (m.x - m.px) * al, m.py + (m.y - m.py) * al), me = sel.r.includes(r), t = performance.now() / 1000, w = r.k === 'mage' ? '110,215,255' : '255,120,60', hell = r.k === 'mage' ? '225,248,255' : '255,214,150', p = .5 + Math.sin(t * 2) * .5;
  g.save(); g.translate(s[0], s[1]); g.scale(1, K); const q = g.createRadialGradient(0, 0, R * .3, 0, 0, R); q.addColorStop(0, `rgba(${w},${me ? .07 : .04})`); q.addColorStop(.8, `rgba(${w},${me ? .15 : .1})`); q.addColorStop(1, `rgba(${w},${me ? .42 : .3})`); g.fillStyle = q; g.beginPath(); g.arc(0, 0, R, 0, 7); g.fill();
  g.strokeStyle = `rgba(${w},${(me ? .4 : .28) + p * .14})`; g.lineWidth = 7 * z; g.beginPath(); g.arc(0, 0, R, 0, 7); g.stroke(); g.strokeStyle = `rgba(${hell},${me ? .95 : .75})`; g.lineWidth = Math.max(1.4, 1.7 * z); g.beginPath(); g.arc(0, 0, R, 0, 7); g.stroke();
  g.rotate(t * .16); g.strokeStyle = `rgba(${hell},${me ? .8 : .5})`; g.lineWidth = Math.max(1, 1.2 * z); g.setLineDash([R * .1, R * .0745]); g.beginPath(); g.arc(0, 0, R * .93, 0, 6.2832); g.stroke(); g.setLineDash([]);
  for (let i = 0; i < 12; i++) { g.save(); g.rotate(i * .5236); g.translate(R * .965, 0); g.rotate(-t * .5 + i); g.beginPath(); for (const [i, v] of [[0, 6], [2.09, 6], [4.19, 6]].entries()) { const X = Math.cos(v[0]) * v[1] * z, Y = Math.sin(v[0]) * v[1] * z; i ? g.lineTo(X, Y) : g.moveTo(X, Y); } g.closePath(); g.fillStyle = `rgba(${hell},${me ? .9 : .65})`; g.fill(); g.restore(); } g.restore();
}
/* Blitz: heller Hauptstrahl aus den Wolken und vom Stab, verästelt, mit Druckwelle, Funken und kurzem Nachglühen */
function blitzstrahl(g, a, b, sd, amp, w, z) {
  const P = [a]; for (let i = 1; i < 12; i++) { const t = i / 12, k = Math.sin(t * 3.14) * amp * z; P.push([a[0] + (b[0] - a[0]) * t + Math.sin(i * 12.9898 + sd) * k, a[1] + (b[1] - a[1]) * t + Math.cos(i * 78.233 + sd * 1.7) * k * .6]); } P.push(b);
  const L = (Q, W) => { for (const [k, c] of [[7, 'rgba(70,120,255,.28)'], [3.4, 'rgba(130,205,255,.7)'], [1.5, '#fff']]) { g.strokeStyle = c; g.lineWidth = k * W * z; g.beginPath(); Q.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.stroke(); } }; L(P, w);
  for (let i = 3; i < 11; i += 2) { const p = P[i], v = Math.sin(i * 5.7 + sd * 2.3), l = (16 + 14 * Math.abs(v)) * z; L([p, [p[0] + v * l * .7, p[1] + l * .3], [p[0] + v * l * 1.5, p[1] + l * .5 + 4 * z], [p[0] + v * l * 1.8, p[1] + l * 1.1]], w * .42); }
}
function blitzen(g, q, z) {
  const a = toS(q.x, q.y, 52), b = toS(q.tx, q.ty, q.b ? 30 : 6), rad = 46 * z, f = 1 - q.a, sd = q.s + (q.a * 14 | 0) * 3.7, an = q.a > .3; g.save(); g.lineCap = g.lineJoin = 'round';
  g.save(); g.translate(b[0], b[1]); g.scale(1, K); let gr = g.createRadialGradient(0, 0, 2, 0, 0, rad * 2.6); gr.addColorStop(0, `rgba(255,255,255,${.95 * q.a})`); gr.addColorStop(.25, `rgba(150,220,255,${.8 * q.a})`); gr.addColorStop(1, 'rgba(70,110,255,0)'); g.fillStyle = gr; g.beginPath(); g.arc(0, 0, rad * 2.6, 0, 7); g.fill();
  g.strokeStyle = `rgba(215,243,255,${q.a * .95})`; g.lineWidth = 5 * z * q.a; g.beginPath(); g.arc(0, 0, rad * (.5 + f * 2.1), 0, 7); g.stroke(); g.strokeStyle = `rgba(110,170,255,${q.a * .7})`; g.lineWidth = 3 * z * q.a; g.beginPath(); g.arc(0, 0, rad * (.2 + f * 1.4), 0, 7); g.stroke(); g.restore();
  if (an) { g.globalAlpha = Math.min(1, (q.a - .3) * 3); blitzstrahl(g, [b[0] + 60 * z * Math.sin(q.s), b[1] - 330 * z], b, sd, 34, 1.5, z); blitzstrahl(g, a, b, sd + 4, 24, 1, z); }
  g.globalAlpha = q.a; for (let i = 0; i < 9; i++) { const w = i * .698 + q.s, l = rad * (.5 + f * 1.7) * (.7 + (i % 3) * .25), x = b[0] + Math.cos(w) * l, y = b[1] + Math.sin(w) * l * K - Math.sin(f * 3.1) * 26 * z * (.5 + i % 2 * .5); g.strokeStyle = i % 3 ? 'rgba(190,236,255,.95)' : '#fff'; g.lineWidth = 1.8 * z; g.beginPath(); g.moveTo(x, y); g.lineTo(x - Math.cos(w) * 9 * z, y - Math.sin(w) * 6 * z); g.stroke(); }
  g.restore();
}
function flagge(sx, sy) { const b = Sim.bld(rmode); rmode = 0; hudDirty = true; if (!b || b.o) return; const [x, y] = toW(sx, sy); b.rally = { x: clamp(x, 40, W - 40), y: clamp(y, 40, W - 40), task: null }; mark(x, y); hint(b.k === 'hall' ? 'New peasants will gather here.' : 'All new soldiers will march here at once.'); if (touch) sheet = true; }
function conquer(b) { let cx = 0, cy = 0; sel.r.forEach(r => { cx += r.cx; cy += r.cy; }); const a = Math.atan2(cy / sel.r.length - b.y, cx / sel.r.length - b.x); Sim.cmdMove(sel.r, b.x + Math.cos(a) * (BLD[b.k].w * 16 + 14), b.y + Math.sin(a) * (BLD[b.k].h * 16 + 14), { am: true, f: a + Math.PI }); mark(b.x, b.y, '#ff5a40'); hint(`Taking the ${BLD[b.k].name.toLowerCase()}: no enemy soldier may be left nearby.`); }
function dragOrder() { const a = toW(rdrag.x, rdrag.y), b = toW(mouse.x, mouse.y), dx = b[0] - a[0], dy = b[1] - a[1], len = hyp(dx, dy); return len < 20 ? null : { x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2, len, f: Math.atan2(dy, dx) - Math.PI / 2 }; }
function snap(k) { const T = BLD[k], [x, y] = toW(mouse.x, mouse.y); if (k === 'bridge') { const q = Sim.bridgeSpot(x, y, 0); if (q) return [q.cx, q.cy]; } if (k === 'mine') { const d = S.deps.filter(d => !d.b).sort((a, b) => hyp(a.x - x, a.y - y) - hyp(b.x - x, b.y - y))[0]; if (d && hyp(d.x - x, d.y - y) < 90) return [d.cx, d.cy]; } const c = [Math.round(x / C - T.w / 2), Math.round(y / C - T.h / 2)]; if (k !== 'post') return c; const id = c.join(); if (snapC.id !== id || S.t - snapC.t > 40 || snapC.t > S.t) snapC = { id, t: S.t, v: Sim.postSpot(c[0], c[1], 0) }; return snapC.v; }
let snapC = { id: '', t: 0, v: null };
function place(keep) { const k = placing.k, [cx, cy] = snap(k); if (!Sim.canPlace(k, cx, cy, 0)) { play('bad', 100); return hint(k === 'mine' ? 'Mines belong on a gold or iron deposit.' : k === 'bridge' ? 'Bridgeheads belong on the river bank, not on a lake, and only in explored country.' : Sim.fremdLand(0, (cx + 1) * C, (cy + 1) * C) ? 'This is foreign land. Use what stands here, but build only on your own.' : k === 'hall' && S.blds.some(b => b.k === 'hall' && hyp(b.cx - cx, b.cy - cy) * C < 1000) ? 'Too close to another manor. Settle further out.' : 'There is no room here.'); } if (!Sim.canPay(0, Sim.costOf(0, k))) { play('bad', 100); return hint('You lack the resources for that.'); } const dicht = k !== 'post' || Sim.postWall(cx, cy).closed; let ps = sel.p; if (!ps.length && !S.auto.work) { ps = S.peas.filter(p => p.o === 0 && !p.task && !p.in).sort((a, b) => hyp(a.x - cx * C, a.y - cy * C) - hyp(b.x - cx * C, b.y - cy * C)).slice(0, 3); if (!ps.length) hint('No idle peasant around: send someone to the site or switch on the autopilot.'); }
  const nb = Sim.build(0, k, cx, cy, ps); play('tick', 0); const back = placing.menu; if (!keep) { placing = null; if (back) sheet = true; } // Baumenü geht für das nächste Haus wieder auf
  if (!dicht) hint('There is still a gap beside the barrier here.'); if (k === 'bridge' && nb && !nb.pt) { placing = { k, menu: back }; sheet = false; if (touch) { const q = Sim.bridgeSpot(nb.x, nb.y, 0); look(2 * nb.mx - nb.x, 2 * nb.my - nb.y); mouse.x = vw / 2; mouse.y = (vh - hudH()) / 2; } hint('Now place the bridgehead on the far bank. Peasants are needed there too.'); } hudDirty = true; }

/* ---------- Maus, Tasten, Finger ---------- */
const holdMs = 500; // so lange halten, bis der Rahmen startet
let lastClick = 0, pan = null, touches = new Map(), tstart = null;
cvs.addEventListener('contextmenu', e => e.preventDefault()); $('ui').addEventListener('contextmenu', e => e.preventDefault());
cvs.addEventListener('touchstart', e => e.preventDefault(), { passive: false });
cvs.addEventListener('pointerdown', e => {
  if (mode !== 'play') return; audio(); burger(false); mouse.x = e.clientX; mouse.y = e.clientY; try { cvs.setPointerCapture(e.pointerId); } catch (x) {}
  if (e.pointerType === 'touch') { touches.set(e.pointerId, [e.clientX, e.clientY]); if (touches.size === 1) { tstart = { x: e.clientX, y: e.clientY, mv: false, t: performance.now() }; if (boxMode) box = { x: e.clientX, y: e.clientY }; } else { box = null; if (tstart) tstart.mv = true; } return; }
  const right = e.button === 2 || (e.button === 0 && e.ctrlKey);
  if (e.button === 1) { pan = { x: e.clientX, y: e.clientY }; e.preventDefault(); return; }
  if (right) { if (rmode) { rmode = 0; hudDirty = true; return; } if (placing) { placing = null; hudDirty = true; return; } rdrag = { x: e.clientX, y: e.clientY, go: false }; }
  else if (rmode) { flagge(e.clientX, e.clientY); return; }
  else if (placing) place(e.shiftKey);
  else if (amode && sel.r.length) order(e.clientX, e.clientY);
  else box = { x: e.clientX, y: e.clientY };
});
addEventListener('pointermove', e => {
  if (e.pointerType === 'touch') { const p = touches.get(e.pointerId); if (!p) return; if (!placing) { mouse.x = e.clientX; mouse.y = e.clientY; } if (box) { touches.set(e.pointerId, [e.clientX, e.clientY]); return; } if (touches.size === 1) { if (tstart && hyp(e.clientX - tstart.x, e.clientY - tstart.y) > 9) tstart.mv = true; if (tstart && tstart.mv) { cam.x -= (e.clientX - p[0]) / cam.z; cam.y -= (e.clientY - p[1]) / cam.z; clampCam(); } } else if (touches.size === 2) { const o = [...touches.entries()].find(q => q[0] !== e.pointerId)[1], d0 = hyp(p[0] - o[0], p[1] - o[1]), d1 = hyp(e.clientX - o[0], e.clientY - o[1]); zoom(d1 / Math.max(20, d0), (e.clientX + o[0]) / 2, (e.clientY + o[1]) / 2); } touches.set(e.pointerId, [e.clientX, e.clientY]); return; }
  mouse.x = e.clientX; mouse.y = e.clientY; mouse.in = mouse.on = true; mouse.ui = e.target !== cvs; if (pan) { cam.x -= (e.clientX - pan.x) / cam.z; cam.y -= (e.clientY - pan.y) / cam.z; pan = { x: e.clientX, y: e.clientY }; clampCam(); }
  if (rdrag && sel.r.length && hyp(e.clientX - rdrag.x, e.clientY - rdrag.y) > 22) rdrag.go = true;
});
addEventListener('pointerup', e => {
  if (e.pointerType === 'touch') { if (!touches.delete(e.pointerId)) return; audio(); if (box) { const b = box, h = tstart && tstart.hold; box = null; tstart = null; hudDirty = true; if (hyp(e.clientX - b.x, e.clientY - b.y) > 12) { boxSel(b.x, b.y, e.clientX, e.clientY); boxMode = false; } else if (!h) boxMode = false; return; } if (tstart && !tstart.mv && mode === 'play') { mouse.x = e.clientX; mouse.y = e.clientY; if (rmode) flagge(mouse.x, mouse.y); else if (placing) hudDirty = true; else { const h = pick(mouse.x, mouse.y), own = (h.r && h.r.o === 0) || (h.p && h.p.o === 0) || (h.b && h.b.o === 0 && !((sel.p.length && (h.b.done < 1 || BLD[h.b.k].max)) || (sel.r.some(r => r.k === 'musk') && Sim.garCap(h.b) > h.b.gar))); if (own || !(sel.p.length || sel.r.length)) { const dbl = performance.now() - lastClick < 350; lastClick = performance.now(); click(mouse.x, mouse.y, false, dbl); } else order(mouse.x, mouse.y); } } if (!touches.size) tstart = null; return; }
  if (pan && e.button === 1) { pan = null; return; }
  if (rdrag) { const d = rdrag; if (mode === 'play') { const o = d.go && dragOrder(); if (o && sel.r.length) { Sim.cmdMove(sel.r, o.x, o.y, { f: o.f, len: o.len, am: amode }); amode = false; hudDirty = true; mark(o.x, o.y); } else order(e.clientX, e.clientY); } rdrag = null; return; }
  if (box) { const b = box; box = null; if (hyp(e.clientX - b.x, e.clientY - b.y) > 6) boxSel(b.x, b.y, e.clientX, e.clientY, e.shiftKey); else { const n = performance.now(), dbl = n - lastClick < 330; lastClick = n; click(e.clientX, e.clientY, e.shiftKey, dbl); } }
});
addEventListener('pointercancel', e => { touches.delete(e.pointerId); box = rdrag = pan = null; });
document.documentElement.addEventListener('pointerleave', e => { if (e.pointerType === 'touch') return; mouse.in = false; mouse.out = performance.now(); mouse.x = e.clientX; mouse.y = e.clientY; }); addEventListener('blur', () => { keys = {}; mouse.on = false; });
cvs.addEventListener('wheel', e => { e.preventDefault(); if (mode !== 'play') return; if (Math.abs(e.deltaX) > Math.abs(e.deltaY) || e.shiftKey) { cam.x += (e.deltaX || e.deltaY) / cam.z; clampCam(); } else zoom(Math.exp(-clamp(e.deltaY, -90, 90) * (e.ctrlKey ? .012 : .0032)), e.clientX, e.clientY); }, { passive: false });
let mdown = false; const mgo = e => { const b = mini.getBoundingClientRect(); look((e.clientX - b.left) / b.width * W, (e.clientY - b.top) / b.height * W); };
mini.addEventListener('pointerdown', e => { const b = mini.getBoundingClientRect(); if (e.button === 2 || e.ctrlKey) { const x = (e.clientX - b.left) / b.width * W, y = (e.clientY - b.top) / b.height * W; if (sel.r.length) { Sim.cmdMove(sel.r, x, y, { am: amode }); mark(x, y); amode = false; hudDirty = true; } else if (sel.p.length) { Sim.cmdPeas(sel.p, { k: 'move', x, y }); mark(x, y); } return; } mdown = true; mini.setPointerCapture(e.pointerId); mgo(e); }); mini.addEventListener('pointermove', e => mdown && mgo(e)); mini.addEventListener('pointerup', () => mdown = false);
addEventListener('keydown', e => {
  if (mode !== 'play' || e.metaKey) return; if (e.target.tagName === 'INPUT') return; audio(); const c = e.code;
  if (c.startsWith('Arrow')) { keys[c] = 1; e.preventDefault(); return; } if (e.repeat && !/Key|Period/.test(c)) return;
  const dg = /^Digit([1-9])$/.exec(c); if (dg) { const n = dg[1]; e.preventDefault(); if (e.shiftKey || e.ctrlKey) { groups[n] = { p: sel.p.slice(), r: sel.r.slice(), b: sel.b }; hint(`Group ${n} saved.`); } else if (groups[n]) { const q = groups[n], again = sel.r[0] === q.r[0] && sel.p[0] === q.p[0] && sel.b === q.b; setSel({ p: q.p.slice(), r: q.r.slice(), b: q.b }); clean(); if (again) { const t = sel.r[0] ? { x: sel.r[0].cx, y: sel.r[0].cy } : sel.p[0] || Sim.bld(sel.b); if (t) look(t.x, t.y); } } return; }
  if (c === 'Space') { e.preventDefault(); if (lastAlert) look(lastAlert.x, lastAlert.y); return; } if (c === 'Escape') { if (placing || amode || rmode) { placing = null; amode = false; rmode = 0; hudDirty = true; } else if (!$('burger').hidden) burger(false); else if (sel.p.length || sel.r.length || sel.b || sheet) setSel({}); else burger(true); return; }
  if (c === 'Period') return idle(); if (c === 'KeyH') { const h = nextHall(); if (h) { setSel({ b: h.id }); look(h.x, h.y); } return; }
  if (c === 'KeyO') return togAuto(); if (c === 'KeyP') return togPause(); if (c === 'KeyM') return togMute(); if (e.key === '+') return setSpeed(speed + 1); if (e.key === '-') return setSpeed(speed - 1);
  const q = cmds.find(q => q && 'Key' + q.key === c); if (q) { if (!e.repeat || q.rep) q.go(e.shiftKey); }
});
addEventListener('keyup', e => { delete keys[e.code]; });
const nextHall = () => { const L = S.blds.filter(b => b.k === 'hall' && b.o === 0), i = L.findIndex(b => b.id === sel.b); return L[(i + 1) % L.length]; };
let idleI = 0; function idle() { const L = S.peas.filter(p => p.o === 0 && !p.task && !p.in); if (!L.length) return hint('Every peasant has work.'); const p = L[idleI++ % L.length]; setSel({ p: L.filter(q => hyp(q.x - p.x, q.y - p.y) < 160) }); look(p.x, p.y); }

/* ---------- Bedienleiste ---------- */
let puffT = 0, hudDirty = true, cmds = [], raze = 0, hintT = 0, sig = '';
function hint(t) { $('hint').textContent = t; $('hint').hidden = false; clearTimeout(hintT); hintT = setTimeout(() => $('hint').hidden = true, 3200); }
const icon = { food: '<path d="M10 19V6M10 9C5 9 5 4 6 2c3 1 4 4 4 7Zm0 0c5 0 5-5 4-7-3 1-4 4-4 7Zm0 5c-5 0-5-4-5-6 3 0 5 3 5 6Zm0 0c5 0 5-4 5-6-3 0-5 3-5 6Z" fill="#e8c45a" stroke="#e8c45a"/>', wood: '<path d="M3 13 14 5l4 3L7 17Z" fill="#8a5c33"/><ellipse cx="5" cy="15" rx="3" ry="3.4" fill="#d9ae74"/>', gold: '<path d="M3 15 6 7h8l3 8Z" fill="#f2c53d"/><path d="M6 7h8l1 3H5Z" fill="#fbe08a"/>', iron: '<path d="M2 15 5 8h10l3 7Z" fill="#98a4ae"/><path d="M5 8h10l1 3H4Z" fill="#cdd6dc"/>', arms: '<path d="M3 17 14 4M6 13l4 4M17 17 6 4M14 13l-4 4" stroke="currentColor" stroke-width="2.2" fill="none"/>', horse: '<path d="M5 18c0-6 0-8 3-11l1-4 2 2c4 1 6 4 7 8l-3 2-4-3c0 3 1 4 1 6Z" fill="#b98457"/>', pop: '<circle cx="10" cy="6" r="4" fill="currentColor"/><path d="M2 19c0-6 4-8 8-8s8 2 8 8Z" fill="currentColor"/>' };
const svg = k => `<svg viewBox="0 0 20 20">${icon[k]}</svg>`;
$('res').innerHTML = ['food', 'wood', 'gold', 'iron', 'pop', 'arms', 'horse'].map(k => `<div id="r-${k}" title="${RN[k] || 'People and housing'}">${svg(k)}<span></span></div>`).join('');
const num = n => { n |= 0; return wide() ? n.toLocaleString('en-US') : n < 1000 ? n : n < 10000 ? String(Math.floor(n / 100) / 10) + 'k' : (n / 1000 | 0) + 'k'; };
const price = c => Object.entries(c).map(([k, v]) => `<span class="${S.pl[0][k] < v ? 'fehlt' : ''}" title="${RN[k]}">${svg(k)}${v}</span>`);
function trainB(b, k, m) { for (let i = 0; i < m; i++) { const r = Sim.train(b, k); if (r) { if (!i) { play('bad', 100); hint(r === 'held' ? 'There is only ever one warlord.' : r === 'res' ? 'You lack the resources for that.' : r === 'pop' ? 'No room left: build houses.' : 'The queue is full.'); } break; } play('tick', 40); } hudDirty = true; }
function startPlace(t, at) {
  placing = { k: t, menu: touch || sheet }; sheet = false; $('blatt').hidden = true; hudDirty = true; if (at) look(at[0], at[1]);
  if (touch) { mouse.x = vw / 2; mouse.y = (vh - hudH()) * .5; if (t === 'mine' && !at) { const c = toW(vw / 2, vh / 2), d = S.deps.filter(d => !d.b && seen(d.x, d.y)).sort((a, b) => hyp(a.x - c[0], a.y - c[1]) - hyp(b.x - c[0], b.y - c[1]))[0]; if (d) look(d.x, d.y); } }
}
function mkCmds() {
  const p = sel.p, r = sel.r, b = Sim.bld(sel.b), o = Array(13).fill(null), KEYS = 'QWERTASDFGXZB';
  const put = (key, name, go, x = {}) => { o[KEYS.indexOf(key)] = Object.assign({ key, name, go }, x); };
  if (p.length || (!r.length && !b)) [['Q', 'house'], ['W', 'mill'], ['E', 'store'], ['R', 'mine'], ['T', 'barr'], ['A', 'smith'], ['S', 'stable'], ['D', 'tower'], ['F', 'post'], ...(!vier() ? [['G', 'bridge']] : S.blds.some(q => q.o === 0 && q.k === 'hall') ? [] : [['G', 'hall']]), ['X', 'akad']].forEach(([k, t]) => put(k, BLD[t].name, () => startPlace(t), { cost: Sim.costOf(0, t), b: t, on: placing && placing.k === t }));
  else if (r.length && r.every(q => q.k === 'scout')) {
    put('Q', 'Explore map', () => { r.forEach(q => Sim.sendScout(q, true)); hint('North first, then clockwise. He steers clear of danger.'); }, { on: r.every(q => q.xp) }); put('W', 'Return home', () => r.forEach(Sim.homeScout), { on: r.every(q => q.hm) }); put('S', 'Stop', () => r.forEach(q => { q.xp = q.hm = 0; Sim.halt(q); }));
  }
  else if (r.length) {
    const all = f => r.every(f), mus = r.filter(q => q.k === 'musk' || q.k === 'cav' || q.k === 'can' || q.k === 'mage'), cav = r.filter(q => q.k === 'cav'), fm = (k, n, f) => put(k, n, () => { r.forEach(q => Sim.setForm(q, f)); hudDirty = true; }, { on: all(q => q.form === f), f });
    if (!all(q => q.k === 'can' || Sim.held(q.k))) { fm('Q', 'Line', 'line'); fm('W', 'Column', 'column'); fm('E', 'Square', 'square'); }
    put('A', 'Attack march', () => { amode = !amode; hudDirty = true; if (amode) hint((touch ? 'Tap' : 'Click') + ' a target: the regiment attacks everything on its way.'); }, { on: amode }); put('S', 'Stop', () => r.forEach(Sim.halt));
    put('D', 'Hold position', () => { const v = !all(q => q.hold); r.forEach(q => q.hold = v); hudDirty = true; }, { on: all(q => q.hold) });
    if (cav.length) put('R', 'Keep distance', () => { const v = !cav.every(q => q.ks); cav.forEach(q => q.ks = v); hudDirty = true; hint(v ? 'The cavalry backs away from close combat on its own and keeps firing.' : 'The cavalry stands its ground until you pull it back.'); }, { on: cav.every(q => q.ks) });
    if (mus.length) { put('F', 'Hold fire', () => { const v = !mus.every(q => q.fh); mus.forEach(q => q.fh = v); hudDirty = true; hint(v ? 'Fire on command only. Volleys hit far better at close range.' : 'Fire at will.'); }, { on: mus.every(q => q.fh) }); if (mus.some(q => q.k !== 'mage')) put('G', 'Volley!', () => { mus.forEach(q => q.sv = true); }); }
  } else if (b && b.o === 0) {
    if (b.done >= 1) {
      const au = (key, k, name, tip, unit) => put(key, name, () => { S.auto[k] = S.auto[k] ? 0 : 1; hudDirty = true; hint(S.auto[k] ? tip : 'Switched off.'); }, { on: !!S.auto[k], sw: 1, unit });
      if (b.k === 'hall') { put('Q', 'Peasant', s => trainB(b, 'peas', s ? 5 : 1), { cost: PEAS.cost, u: 'peas', rep: 1 }); put('W', 'Scout', () => trainB(b, 'scout', 1), { cost: UNITS.scout.cost, u: 'scout' }); au('A', 'peas', 'Auto-recruit', 'The manor trains peasants as long as fields, forest, mines or workshops need hands.'); au('S', 'work', 'Auto-work', 'Idle peasants find work on their own, first wherever stores run low.'); }
      if (b.k === 'barr') [['Q', 'A', 'pike'], ['W', 'S', 'musk'], ['E', 'D', 'cav']].forEach(([x, y, k]) => { put(x, UNITS[k].name, () => trainB(b, k, 1), { cost: UNITS[k].cost, u: k }); au(y, k, 'Auto', `${UNITS[k].name} are raised as soon as resources allow.`, k); });
      if (b.k === 'barr') put('X', UNITS.can.name, () => trainB(b, 'can', 1), { cost: UNITS.can.cost, u: 'can' });
      if (b.k === 'barr') au('R', 'def', 'Defend town', 'Regiments near drill hall and manor rush to the town and its towers; under attack, more are raised.');
      if (b.k === 'barr') au('T', 'guard', 'Man towers', 'The drill hall sends marksmen to empty watchtowers and gatehouses.');
      if (b.k === 'barr' || b.k === 'akad') { put('F', b.rally ? 'Move rally flag' : 'Set rally flag', () => { rmode = rmode ? 0 : b.id; hudDirty = true; if (rmode) { if (touch) sheet = false; hint(`${touch ? 'Tap' : 'Click'} the spot where new soldiers should gather.`); } }, { on: !!rmode }); if (b.rally) put('G', 'Remove flag', () => { b.rally = null; hudDirty = true; }); }
      if (b.k === 'akad') put('Q', UNITS.mage.name, () => trainB(b, 'mage', 1), { cost: UNITS.mage.cost, u: 'mage' });
      if (BLD[b.k].max) put('Q', 'Withdraw peasants', () => { S.peas.filter(q => q.o === 0 && q.task && q.task.b === b.id).forEach(q => { q.in = 0; q.task = null; }); hudDirty = true; });
      if (b.k === 'smith') put('A', 'Arms first', () => { b.af = b.af ? 0 : 1; hudDirty = true; hint(b.af ? 'Arms first, then tools.' : 'Tools for every field hand first, then arms.'); }, { on: !!b.af, sw: 1 });
      if (b.q.length && !b.q[b.q.length - 1].reg) put(b.k === 'barr' || b.k === 'akad' ? 'Z' : 'F', 'Cancel last', () => { Sim.cancel(b); hudDirty = true; });
    }
    if (b.k !== 'hall') put('B', raze === b.id ? 'Really demolish?' : 'Demolish', () => { if (raze === b.id) { Sim.rmBld(b); setSel({}); } else raze = b.id; hudDirty = true; }, { on: raze === b.id, raze: 1 });
  }
  return o;
}
const formIco = { line: [9, 3], column: [3, 8], square: 0 };
const cmdBtn = (c, i, cl, inner) => `<button data-i="${i}" class="${cl}"${c.sw ? ` role="switch" aria-checked="${c.on}"` : ''}>${inner}</button>`, ico = '<canvas width="124" height="100"></canvas>';
function drawCmd() {
  const L = cmds.map((c, i) => c && [c, i]).filter(Boolean), cards = L.filter(([c]) => c.cost), free = !sel.b, sw = L.filter(([c]) => c.sw && !c.unit), seg = L.filter(([c]) => c.f), pills = L.filter(([c]) => !c.cost && !c.sw && !c.f && !c.raze), rz = L.find(([c]) => c.raze);
  $('cmd').innerHTML = (cards.length ? `<div class="cards ${free ? 'frei' + (cards.length === 10 ? ' zehn' : '') : 'k' + cards.length}">${cards.map(([c, i]) => { const a = L.find(([q]) => q.sw && q.unit === c.u); return `<div class="card${c.on ? ' on' : ''}${Sim.canPay(0, c.cost) ? '' : ' no'}">${cmdBtn(c, i, '', `<kbd>${c.key}</kbd>${ico}${c.name}<span class="preis">${price(c.cost).join('')}</span>`)}${a ? cmdBtn(a[0], a[1], 'sw', 'Auto') : ''}</div>`; }).join('')}</div>` : '')
    + (seg.length ? `<div class="seg">${seg.map(([c, i]) => cmdBtn(c, i, c.on ? 'on' : '', ico + c.name)).join('')}</div>` : '')
    + (sw.length ? `<div class="paar">${sw.map(([c, i]) => cmdBtn(c, i, 'sw', c.name)).join('')}</div>` : '')
    + (pills.length ? `<div class="pills">${pills.map(([c, i]) => cmdBtn(c, i, c.on ? 'on' : '', c.name + `<kbd>${c.key}</kbd>`)).join('')}</div>` : '');
  $('raze').hidden = !rz; if (rz) { $('raze').className = rz[0].on ? 'on' : ''; $('raze').setAttribute('aria-label', rz[0].name); $('raze').innerHTML = rz[0].on ? 'Demolish?' : '<svg viewBox="0 0 24 24"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5"/></svg>'; $('raze').onclick = () => { rz[0].go(); hudDirty = true; }; }
  $('cmd').querySelectorAll('canvas').forEach(q => {
    const c = cmds[+q.parentNode.dataset.i], x = q.getContext('2d');
    if (c.u) { for (const [dx, dy] of c.u === 'scout' ? [[50, 94]] : c.u === 'peas' || c.u === 'cav' || c.u === 'can' || c.u === 'mage' ? [[62, 88]] : [[36, 76], [88, 76], [62, 92]]) Art.fig(x, c.u, 0, 0, c.u === 'cav' || c.u === 'can' || c.u === 'mage' || c.u === 'scout' ? 0 : 1.57, 0, dx, dy, c.u === 'peas' ? 3.4 : c.u === 'mage' ? 2.3 : 2.2); }
    else if (c.b) { const T = BLD[c.b], d = T.h * 32 * K, im = Art.bsprite(c.b, 0, 0, c.b === 'mine' ? 'gold' : undefined), k = Math.min(118 / (T.w * 32 + 12), 94 / (d + (c.b === 'tower' || c.b === 'post' ? 72 : c.b === 'mill' ? 62 : c.b === 'akad' ? 140 : 46))) / 3; x.drawImage(im, 62 - (T.w * 16 + 20) * 3 * k, 96 - (d + Art.pad(c.b)) * 3 * k, im.width * k, im.height * k); }
    else { x.fillStyle = getComputedStyle(q).color; x.scale(1.19, 1.19); if (c.f === 'square') for (let i = 0; i < 7; i++) for (let j = 0; j < 6; j++) { if (i < 1 || j < 1 || i > 5 || j > 4) x.fillRect(16 + i * 10, 14 + j * 10, 7, 7); } else { const [n, m] = formIco[c.f]; for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) x.fillRect(51 - n * 5 + i * 10, 42 - m * 4.4 + j * 9, 7, 7); } }
  });
}
const setSw = (id, v) => $(id).setAttribute('aria-checked', !!v), show = (id, v) => { if ($(id).hidden === !!v) $(id).hidden = !v; };
function hud() {
  clean(); const P = S.pl[0]; for (const k of Sim.RES) { const e = $('r-' + k); e.lastChild.textContent = num(P[k]); e.classList.toggle('low', P[k] < (k === 'food' ? 30 : 1) && k !== 'horse' && k !== 'arms'); }
  const pop = Sim.popOf(0), cap = Sim.capOf(0), ph = `${pop}<small>/${cap}</small>`; if ($('r-pop').lastChild.innerHTML !== ph) $('r-pop').lastChild.innerHTML = ph; $('r-pop').classList.toggle('low', pop >= cap);
  fit(); const t = S.t / HZ | 0; $('uhr').textContent = `${t / 60 | 0}:${String(t % 60).padStart(2, '0')}`; setSw('bauto', S.auto.work); setSw('bpause', paused); setSw('bmute', !muted);
  document.querySelectorAll('#bsp button').forEach(b => b.classList.toggle('on', +b.dataset.v === speed));
  cmds = mkCmds(); const b = Sim.bld(sel.b), units = sel.p.length || sel.r.length, open = sheet && !placing && !boxMode;
  show('blatt', open); show('ok', !!placing && touch); show('leiste', !placing && (wide() || !open)); show('chip', !!units && !open); show('bbuild', !open); show('mini', wide() || (mapOn && !open && !placing)); $('bmap').style.color = mapOn ? 'var(--blue)' : '';
  if (wide()) { const n = S.peas.filter(p => p.o === 0 && !p.task && !p.in).length, a = S.regs.filter(r => r.o === 0 && r.men.length && !r.gd && !r.sc).length, q = $('quick').querySelectorAll('b'); q[0].textContent = n; q[1].textContent = a; }
  show('status', paused || boxMode); if (paused || boxMode) { $('status').firstChild.textContent = boxMode ? 'Draw a box' : 'Paused'; $('status').lastChild.textContent = boxMode ? 'Cancel' : 'Resume'; }
  if (open) { const s2 = cmds.map(c => c && [c.name, !!c.on, c.cost && price(c.cost).join()].join()).join('|') + sel.b; if (s2 !== sig || hudDirty) { sig = s2; drawCmd(); } info(b); }
  else if (units) chip();
  hudDirty = false; steps();
}
let fitS = ''; function fit() { // Rohstoffzeile immer einzeilig: Schrift schrumpft, bis alles passt
  const e = $('res'), k = vw + e.textContent.replace(/\d/g, '0'); if (k === fitS) return; fitS = k; if (vw >= 500) return e.style.removeProperty('--fs'); let f = 14; do e.style.setProperty('--fs', f + 'px'); while (e.lastElementChild.getBoundingClientRect().right > e.getBoundingClientRect().right - 11 && (f -= .5) >= 9);
}
function chip() {
  const r = sel.r, p = sel.p; let a, c; if (r.length === 1) { const h = Sim.held(r[0].k); a = h ? heldN(r[0]) : UNITS[r[0].k].name; c = h ? `${leben(r[0])}% health, ${state(r[0])}` : `${r[0].men.length} men, ${state(r[0])}`; } else if (r.length) { a = `${r.length} regiments`; c = `${r.reduce((n, q) => n + q.men.length, 0)} men`; } else { a = p.length === 1 ? 'One peasant' : `${p.length} peasants`; c = jobs(p); }
  const h = `<b>${a}</b><small>${c}</small>`, e = $('chip').querySelector('span'); if (e.innerHTML !== h) e.innerHTML = h;
}
$('cmd').addEventListener('click', e => { const q = e.target.closest('button'); if (!q) return; audio(); const c = cmds[+q.dataset.i]; if (c) { c.go(e.shiftKey); hudDirty = true; } q.blur(); });
const bar = (v, c = '') => `<div class="bar"><i class="${c}" style="width:${clamp(v * 100, 0, 100)}%"></i></div>`;
let infoS = ''; function setInfo(h) { if (h !== infoS) { infoS = h; $('info').innerHTML = h; } }
const state = q => q.k === 'scout' && q.hm ? 'heading home' : q.k === 'scout' && q.xp ? 'exploring the map' : q.st === 'melee' ? 'in close combat' : q.sg ? 'attacking a gate' : q.gd ? 'manning a tower' : q.rl ? 'rushing to relief' : q.rc ? 'gathering' : q.ord || q.eng ? 'marching' : q.fh ? 'holding fire' : 'standing by';
const jobs = p => { const n = {}; p.forEach(q => { const k = q.task ? { wood: 'cutting wood', farm: 'in the fields', mine: q.task.k === 'mine' ? { mine: 'in the mine', smith: 'at the forge', stable: 'at the stable' }[(Sim.bld(q.task.b) || { k: 'mine' }).k] : '', build: 'building', move: 'on the move' }[q.task.k] : 'idle'; n[k] = (n[k] || 0) + 1; }); return Object.entries(n).map(([k, v]) => p.length === 1 ? k : `${v} ${k}`).join(', '); };
function manning(b, T) { // ehrlich sagen, woran die Besatzung hängt
  if (!S.auto.guard) return ' Send musketeers in.'; const P = S.pl[0], n = T.gar - b.gar; if (S.regs.some(r => r.gd === b.id)) return ' The garrison is on its way.'; if (!has('barr')) return ' That takes a drill hall.'; if (S.blds.some(q => q.o === 0 && q.q.some(j => j.gd === b.id))) return ' The drill hall is training the garrison.';
  if (P.arms < n) return has('smith') ? ` Short of arms: ${P.arms} of ${n}. The forge is making more.` : ` Short of arms: ${P.arms} of ${n}. Build a forge.`; if (Sim.popOf(0) + n > Sim.capOf(0)) return ' Housing is short.'; return ' The drill hall is sending reinforcements.';
}
const HN = { mage: ['Magister Aldemar', 'Magister Quirin', 'Magister Eusebius', 'Magister Cornelius', 'Magister Lorentz'], chef: ['Brakka Irontooth', 'Crookfang', 'Thornfist', 'Notchclaw', 'Morrgrim Bonecleaver'] };
const heldN = r => HN[r.k][r.id % 5], leben = r => r.men[0] ? Math.max(1, Math.ceil(r.men[0].hp / UNITS[r.k].hp * 100)) : 0;
function info(b) {
  const r = sel.r, p = sel.p;
  if (r.length === 1 && Sim.held(r[0].k)) return setInfo(`<h2>${heldN(r[0])}</h2><p>Your wizard. Within his circle your troops hit harder, reload faster and endure more. His lightning sweeps whole ranks away, and dragon fire hardly gets through. In close combat he is lost: keep pikemen in front of him, above all against riders.</p><div><div class="lab"><span>Health</span><span>${leben(r[0])}%</span></div>${bar(leben(r[0]) / 100, 'w')}</div>`);
  if (r.length === 1) { const q = r[0], N0 = Math.max(1, q.n0 + (q.rc || 0)); setInfo(`<h2>${UNITS[q.k].name}</h2><p>${{ pike: 'Win every close fight, but have to get there first.', musk: 'Shoot far and storm gates with grenades. Weak at close quarters: keep pikemen in front.', cav: 'Fire from the saddle: ride up, volley, ride back. Never into pikes.', can: 'Break walls from a safe distance. Helpless at close quarters: keep troops in front.', scout: 'Explores the map and avoids danger.' }[q.k]}</p><div><div class="lab"><span>Strength</span><span>${q.men.length} of ${N0}</span></div>${bar(q.men.length / N0, 'w')}</div>`); }
  else if (r.length) { const n = r.reduce((a, q) => a + q.men.length, 0); setInfo(`<h2>${r.length} regiments, ${n} men</h2><div id="regs">${r.slice(0, 24).map((q, i) => `<button data-r="${q.id}">${{ pike: 'Pikes', musk: 'Muskets', cav: 'Cavalry', can: 'Cannon', scout: 'Scout', mage: 'Wizard' }[q.k]} ${q.k === 'mage' ? '' : q.men.length}<span><i style="width:${q.k === 'mage' ? leben(q) : clamp(q.men.length / Math.max(1, q.n0) * 100, 0, 100) | 0}%"></i></span></button>`).join('')}</div>`); }
  else if (p.length) setInfo(`<h2>${p.length === 1 ? 'One peasant' : p.length + ' peasants'}</h2><p>${jobs(p)}</p>`);
  else if (b) {
    const T = BLD[b.k], hp = b.hp === undefined ? 1 : b.hp; if (b.o && b.gar) return setInfo(`<h2>${Von(b.o)} ${nb(b.k, b.o).toLowerCase()}</h2><p>Wall ${Math.ceil(hp * 100)}%, ${b.gar} of ${T.gar} guards. Marksmen storm it with grenades and lose many men, best with two companies or more. Cannon break the wall from beyond its range.</p>${bar(hp, 'w')}`); if (b.o && Sim.guardOf(b)) return setInfo(`<h2>${Von(b.o)} ${nb(b.k, b.o).toLowerCase()}</h2><p>A watchtower protects this building. Take the tower first.</p>`); if (b.o) return setInfo(`<h2>${Von(b.o)} ${nb(b.k, b.o).toLowerCase()}</h2><p>Stand beside it with at least six soldiers and drive off the defenders, then ${Sim.fremd(0, b.o) ? 'it burns down. You take nothing over from orcs, but you win loot and open land.' : 'it is yours.'}${b.k === 'hall' ? Sim.fremd(0, b.o) ? ' When the warlord’s hall falls, the whole village goes up in flames.' : vier() ? ' With the manor you gain the whole town, peasants included.' : ' Take the manor and you win the game.' : ''}</p>`);
    let h = `<h2>${T.name}${b.r ? ` (${RN[b.r]})` : ''}</h2>`; if (b.done < 1) h += `<p>Under construction. More peasants build faster.</p>${bar(Math.floor(b.done * 100) / 100, 'w')}`;
    else if (T.gar) h += `<p>${b.gar} of ${T.gar} marksmen at their posts.${b.sgn ? ` <b>Under attack!</b> The wall still stands at ${Math.ceil(hp * 100)}%. March out, or it will fall.` : b.gar < T.gar ? manning(b, T) : b.k === 'post' ? ' Your people may pass, the enemy may not.' : ' Nothing near it can be taken until the tower falls.'}</p>${b.sgn || hp < 1 ? bar(hp, 'r') : bar(b.gar / T.gar, 'w')}`;
    else if (b.k === 'bridge') { const q = b.pt && Sim.bld(b.pt); h += `<p>${!q ? 'The second bridgehead is still missing on the far bank.' : q.done < 1 ? 'This half stands. The far side is still being built.' : 'The bridge is open, to the enemy as well. A gatehouse in front will close it.'}</p>`; }
    else { if (T.max) { const n = Sim.staff(b), tl = b.k === 'mill' ? S.peas.filter(p => p.o === 0 && p.tl && p.task && p.task.b === b.id).length : 0; h += `<p>${n} of ${T.max} peasants work here.${{ smith: b.st === 'full' ? ` The armory is full (${Sim.STOCK.arms}).` : b.st === 'iron' ? ' Iron or wood is missing.' : n ? ` In the making: ${b.mk === 'tool' ? 'tools, with which peasants harvest faster.' : 'a weapon.'}` : ' Without peasants the forge stays cold.', stable: b.st === 'full' ? ` The paddock is full (${Sim.STOCK.horse}).` : b.st === 'food' ? ' Fodder is missing.' : ` ${S.pl[0].horse} horses stand ready; a regiment needs 20.`, mill: ` Fully staffed and with tools from the forge it feeds ${Sim.NAEHRT} people.${tl ? ` ${tl} have tools.` : ''}` }[b.k] || ''}</p>${bar(n / T.max, 'w')}`; } else if (b.hs > S.t) h += `<p>Just taken over. Work resumes in ${Math.ceil((b.hs - S.t) / HZ)} seconds.</p>`; else if (!b.q.length || b.k === 'hall') h += `<p>${b.k === 'hall' ? `${S.peas.filter(p => p.o === 0 && (!vier() || Sim.hallOf(0, p.x, p.y) === b)).length} peasants in town. ${Sim.mills(0) === 1 ? 'Your mill feeds' : `Your ${Sim.mills(0)} mills feed`} up to ${Sim.mills(0) * Sim.NAEHRT} people; you have ${Math.round(Sim.popOf(0))}. Your gold mines pay for ${Sim.payCap(0)} soldiers; you have ${Math.round(Sim.paid(0))}.${S.pl[0].np ? ' <b>Wages are unpaid, and your troops fight worse for it.</b>' : ''}` : b.k === 'barr' ? '36 men on foot or 20 on horseback. The forge supplies the arms, the stable the horses.' : T.info + '.'}</p>`; if (b.q.length) { const q = b.q[0], n = q.k === 'peas' ? 1 : q.n || UNITS[q.k].n, tm = q.k === 'peas' ? PEAS.tm : UNITS[q.k].tm; h += `<div class="lab"><span>${q.k === 'peas' ? 'Peasant' : q.gd ? 'Tower garrison' : q.em ? UNITS[q.k].name + ' for the relief' : UNITS[q.k].name}</span><span>${b.q.length > 1 ? `${b.q.length - 1} more` : ''}</span></div>${bar(Math.round((n - q.left + 1 - Math.max(0, q.t) / tm) / n * 60) / 60, 'w')}`; } } setInfo(h);
  } else setInfo('<h2>Build</h2>');
}
$('info').addEventListener('click', e => { const q = e.target.closest('[data-r]'); if (q) { const r = Sim.reg(+q.dataset.r); if (r) setSel({ r: [r] }); } });
const FARBE = ['Blue', 'Red', 'Yellow', 'White'], vier = () => S.anz > 2, wer = o => vier() ? FARBE[o] : 'The enemy', von = o => vier() ? FARBE[o] + '’s' : 'the enemy’s', Von = o => vier() ? FARBE[o] + '’s' : 'The enemy’s';
const ORKB = { hall: 'Warlord’s hall', house: 'Orc hut', mill: 'Pigsty', store: 'Log pile', mine: 'Orc mine', barr: 'War camp', smith: 'Orc forge', stable: 'Wolf den', tower: 'Bone tower', post: 'Palisade gate' };
const nb = (k, o) => S.race[o] && ORKB[k] || BLD[k].name, FEIND = { pike: 'win at close quarters. Keep your distance and shoot.', musk: 'shoot far but are weak at close quarters.', cav: 'fires from the saddle and slips away.', can: 'break your walls. March out: they are helpless at close quarters.', ork: 'are many and cheap. Shoot while they run, then let pikemen stop them.', wurf: 'throw only half as far as your musketeers shoot.', wolf: 'outrun your cavalry. Against pikemen they stand no chance.', troll: 'endure a great deal and smash gates. Cannon hit them threefold.', scout: 'is looking for towns.', mage: 'strengthens all troops around him. Cavalry makes short work of him.', chef: 'drives his orcs on and is a monster at close quarters. Shoot him down from afar, with three companies or more.' };
const has = k => S.blds.some(b => b.o === 0 && b.k === k && b.done >= 1);
const GOALS = [['Send peasants to cut wood', () => S.peas.some(p => p.o === 0 && p.task && p.task.k === 'wood')], ['Train peasants', () => S.peas.filter(p => p.o === 0).length > 12, 'hall'], ['Build a mill', () => has('mill'), 'mill'], ['Build a house', () => has('house'), 'house'], ['Set mines on gold and iron', () => ['gold', 'iron'].every(k => S.blds.some(b => b.o === 0 && b.r === k && b.done >= 1)), 'mine'], ['Build a forge for arms', () => has('smith'), 'smith'], ['Build a drill hall, raise a regiment', () => S.regs.some(r => r.o === 0 && r.men.length > 20), 'barr'], ['Build a stable', () => has('stable'), 'stable'], ['Put a watchtower by a mine', () => has('tower'), 'tower'], ['Close a pass with a gatehouse', () => has('post'), 'post']];
function steps() { // nächster Schritt als eine Zeile, Tippen führt gleich hin
  if (!S.gd || S.gd.length !== GOALS.length) S.gd = GOALS.map(() => 0); GOALS.forEach((q, i) => { if (!S.gd[i] && q[1]()) { S.gd[i] = 1; play('bell', 500); } });
  const i = S.gd.findIndex(v => !v), on = !S.zx && i >= 0 && !placing && (wide() || !sheet); show('ziel', on); if (on) { const h = `<b>Next step</b>${GOALS[i][0]}`, e = $('ziel').firstChild; if (e.innerHTML !== h) e.innerHTML = h; }
}
const goBld = b => { setSel({ b: b.id }); look(b.x, b.y); };
$('ziel').firstChild.onclick = () => { const a = (GOALS[S.gd.findIndex(v => !v)] || [])[2], own = a && S.blds.find(b => b.o === 0 && b.k === a); if (!a) hint(`Select peasants or draw a box around them, then ${tap} a tree.`); else if ((a === 'hall' || a === 'barr') && own) goBld(own); else { setSel({}); startPlace(a); } };
$('ziel').lastChild.onclick = () => { S.zx = 1; hudDirty = true; };
function note(t, x, y, red, fn) { const b = document.createElement('button'); b.textContent = t; b.className = red ? 'mat rot' : 'mat'; if (fn) { b.className = /^Build |: build /.test(t) ? 'mat rat' : 'mat'; b.onclick = () => { fn(); b.remove(); }; } else if (x) { b.onclick = () => look(x, y); if (red) lastAlert = { x, y, t: performance.now() }; } $('meld').append(b); while ($('meld').children.length > (wide() ? 4 : 2)) $('meld').firstChild.remove(); setTimeout(() => b.remove(), fn ? 12000 : wide() ? 7000 : 4500); }
let sieges = {}, atk = -1e9; function events() {
  for (const e of S._ev) {
    if (e.e === 'boom') { const c = Math.cos(e.a), n = Math.sin(e.a); flashes.push({ x: e.x + c * 20, y: e.y + n * 20, tx: e.tx, ty: e.ty, a: 1.5, gross: 1 }); for (let i = 0; i < 5; i++) { const m = 4 + Math.random() * 5; puffs.push({ x: e.x + c * (22 + i * 5), y: e.y + n * (22 + i * 5), vx: c * (70 - i * 6) + Math.random() * 16 - 8, vy: n * (70 - i * 6) + Math.random() * 16 - 8, s: 12 + Math.random() * 9, l: m, m }); } for (let i = 0; i < 3; i++) puffs.push({ x: e.tx + Math.random() * 14 - 7, y: e.ty + Math.random() * 14 - 7, vx: Math.random() * 20 - 10, vy: -8, s: 5 + Math.random() * 5, l: 1.4, m: 1.4, h: e.b ? 20 + Math.random() * 30 : 0 }); play('boom', 90, vol(e.x, e.y)); }
    else if (e.e === 'dfeuer') { gluten.push({ x: e.tx, y: e.ty, r: e.r, t: S.t + 8 }); if (vis(e.tx, e.ty)) play('feuer', 200, Math.max(.35, vol(e.tx, e.ty))); }
    else if (e.e === 'schild') { schilde.push({ x: e.x, y: e.y, t: S.t }); if (vis(e.x, e.y)) play('blitz', 300, vol(e.x, e.y) * .4); }
    else if (e.e === 'dheiss') { play('roar', 0); note(e.o ? `The dragon is after the gold of ${FARBE[e.o]}` : e.w ? 'The dragon remembers you. He is coming for your town!' : 'A roar from the mountain: the dragon wants your gold!', e.x, e.y, !e.o); }
    else if (e.e === 'dda') { if (!e.o) { play('roar', 0); note(e.w ? 'The dragon is over your town!' : 'The dragon is over your mine!', e.x, e.y, true); } }
    else if (e.e === 'dbrand') { play('boom', 200, vol(e.x, e.y)); if (!e.o) note(`The dragon has burned your ${BLD[e.k].name.toLowerCase()}${e.g ? ` and taken ${num(e.g)} gold` : ''}`, e.x, e.y, true); hudDirty = true; }
    else if (e.e === 'dflucht') { play('roar', 0); note(e.o ? `${FARBE[e.o]} has driven off the dragon` : 'The dragon has had enough and flies home!', e.o ? 0 : e.x, e.o ? 0 : e.y); if (!e.o) play('bell', 0); }
    else if (e.e === 'dsatt') { if (!e.o) note('The dragon returns to his hoard', 0, 0); }
    else if (e.e === 'dwach') { play('roar', 0); if (!e.o) note('The dragon is awake!', e.x, e.y, true); }
    else if (e.e === 'dzorn') { if (!e.o) note('The dragon survived and will not forget this. Guard your town!', 0, 0, true); }
    else if (e.e === 'dtot') { play('roar', 0); play('bell', 400); note(e.o ? `${FARBE[e.o]} has slain the dragon` : `You have slain the dragon! His hoard is yours: ${num(e.g)} gold`, e.x, e.y); hudDirty = true; }
    else if (e.e === 'blitz') { blitze.push({ x: e.x, y: e.y, tx: e.tx, ty: e.ty, b: e.b, a: 1, s: Math.random() * 9 }); for (let i = 0; i < 4; i++) { const m = 1 + Math.random(); puffs.push({ x: e.tx + Math.random() * 40 - 20, y: e.ty + Math.random() * 24 - 12, vx: Math.random() * 30 - 15, vy: -10, s: 6 + Math.random() * 6, l: m, m }); } play('blitz', 120, vol(e.x, e.y)); }
    else if (e.e === 'gran') grans.push({ x: e.x, y: e.y, tx: e.tx, ty: e.ty, t: 0 });
    else if (e.e === 'leer') { if (!e.by) note(`${nb(e.k, e.o)}: every guard has fallen`, e.x, e.y); else if (!e.o) { note(`${BLD[e.k].name}: your guards have fallen!`, e.x, e.y, true); play('drum', 0); } hudDirty = true; }
    else if (e.e === 'bruch') { for (let i = 0; i < 26; i++) { const m = 2 + Math.random() * 3; puffs.push({ x: e.x + Math.random() * 90 - 45, y: e.y + Math.random() * 40 - 20, vx: Math.random() * 60 - 30, vy: Math.random() * 20 - 22, s: 12 + Math.random() * 14, l: m, m, h: Math.random() * 30 }); } if (seen(e.x, e.y)) play('boom', 0, vol(e.x, e.y) + .2); if (!e.by) note(`${nb(e.k, e.o)} breached, the way is clear`, e.x, e.y); else if (!e.o) { note(`Your ${BLD[e.k].name.toLowerCase()} has fallen!`, e.x, e.y, true); play('drum', 0); } hudDirty = true; }
    else if (e.e === 'shot' && e.sp) { if (vis(e.x, e.y) || vis(e.tx, e.ty)) speere.push({ x: e.x, y: e.y, tx: e.tx, ty: e.ty, t: 0, hi: e.hi, h: e.h }); if (Math.random() < .2) play('chop', 120, vol(e.x, e.y) * .5); }
    else if (e.e === 'wucht') { for (let i = 0; i < 5; i++) { const m = .8 + Math.random() * .8; puffs.push({ x: e.x + Math.random() * 22 - 11, y: e.y + Math.random() * 12 - 6, vx: Math.random() * 40 - 20, vy: Math.random() * 14 - 7, s: 4 + Math.random() * 5, l: m, m }); } play('boom', 140, vol(e.x, e.y) * .4); }
    else if (e.e === 'shot') { flashes.push({ x: e.x + Math.cos(e.a) * 12, y: e.y + Math.sin(e.a) * 12, tx: e.tx, ty: e.ty, a: 1, hi: e.hi }); const m = 4 + Math.random() * 6; puffs.push({ x: e.x + Math.cos(e.a) * 16, y: e.y + Math.sin(e.a) * 16, vx: Math.cos(e.a) * 42 + Math.random() * 10, vy: Math.sin(e.a) * 42 + Math.random() * 10, s: (8 + Math.random() * 7) * (e.hi ? .6 : 1), l: m, m, h: e.hi ? 54 : 0 }); }
    else if (e.e === 'volley') { if (vis(e.x, e.y)) play('volley', 90, e.n, vol(e.x, e.y)); } else if (e.e === 'clash') { if (vis(e.x, e.y)) play('clash', 70, vol(e.x, e.y)); }
    else if (e.e === 'die') { dead.push({ x: e.x, y: e.y, o: e.o, k: e.k, r: (Math.random() < .5 ? 1 : -1) * (1.3 + Math.random() * .5), t: S.t }); if (e.k === 'scout') { if (mode === 'play') note(e.o ? 'Enemy scout eliminated' : 'Your scout has fallen', e.x, e.y, !e.o); continue; } if (e.o === 0 && mode === 'play' && S.t - atk > 500) { note('Your troops are in battle!', e.x, e.y, true); play('drum', 3000); } if (e.o === 0) atk = S.t; }
    if (mode !== 'play') continue;
    if (e.e === 'built' && !e.o) { note(`${BLD[e.k].name} finished`, e.x, e.y); play('bell', 300); hudDirty = true; } else if (e.e === 'reg' && e.gd) { if (!e.o) note('Tower garrison marching out', e.x, e.y); } else if (e.e === 'reg' && Sim.held(e.k)) { const h = Sim.reg(e.id) || S.regs.find(r => r.o === e.o && r.k === e.k); note(!e.o ? `${heldN(h)}, your wizard, steps out of the Academy` : `${wer(e.o)} has a ${UNITS[e.k].name.toLowerCase()}: ${heldN(h)}`, e.o ? 0 : e.x, e.o ? 0 : e.y, !!e.o); play(e.o ? 'drum' : 'bell', 0); } else if (e.e === 'heldtot') { const n = heldN(e); note(!e.o ? `${n} has fallen! The Academy can train a new wizard.` : `${n}, ${von(e.o)} ${UNITS[e.k].name.toLowerCase()}, has fallen!`, e.x, e.y, !e.o); play(e.o ? 'bell' : 'drum', 0); hudDirty = true; } else if (e.e === 'reg' && !e.o) { note(e.k === 'scout' ? 'Your scout sets out' : `${UNITS[e.k].name} ready for duty`, e.x, e.y); play('drum', 1500); }
    else if (e.e === 'cap0' && !e.o) { note(`Your ${BLD[e.k].name.toLowerCase()} is being ${S.race.some(v => v) && S.blds.some(b => !b.o && b.x === e.x && b.y === e.y && b.by >= 0 && Sim.fremd(0, b.by)) ? 'set on fire' : 'captured'}!`, e.x, e.y, true); play('drum', 1500); }
    else if (e.e === 'brand') { if (e.o && e.was) continue; note(e.o ? `Your ${BLD[e.k].name.toLowerCase()} has burned down` : `${nb(e.k, e.was)} burned down`, e.x, e.y, !!e.o); play('boom', 300); hudDirty = true; } else if (e.e === 'siedelt') { if (e.o) note(`${FARBE[e.o]} is settling on scorched land`, 0, 0); } else if (e.e === 'cap') { if (e.o && e.was) continue; note(e.gar ? (e.o ? `Your ${BLD[e.k].name.toLowerCase()} has defected to ${vier() ? FARBE[e.o] : 'the enemy'}` : `${BLD[e.k].name} defects to you`) : e.o ? `${BLD[e.k].name} lost` : `${BLD[e.k].name} captured`, e.x, e.y, !!e.o); play('bell', 300); hudDirty = true; }
    else if (e.e === 'tip') { note(e.m, 0, 0, false, () => { if (e.k === 'hall') { const h = S.blds.find(b => b.k === 'hall' && b.o === 0); if (h) goBld(h); } else if (/^Build/.test(e.m)) { setSel({}); startPlace(e.k, e.x ? [e.x, e.y] : null); } }); }
    else if (e.e === 'siege') { if (!e.o && S.t - (sieges[e.id] || -9e9) > 1400) { note(`Your ${BLD[e.k].name.toLowerCase()} is under attack!`, e.x, e.y, true); play('drum', 0); } sieges[e.id] = S.t; } else if (e.e === 'relief') note('A free regiment rushes to the relief', e.x, e.y); else if (e.e === 'levy') note(`${UNITS[e.k].name} are being raised for the relief`, 0, 0);
    else if (e.e === 'hunt') note('Your cavalry is hunting the scout', e.x, e.y); else if (e.e === 'scoutdone') { note(e.left ? 'Explored as far as possible: your scout is heading home' : 'Map explored: your scout is heading home', e.x, e.y); play('bell', 300); } else if (e.e === 'scouthome') note('Your scout is back', e.x, e.y); else if (e.e === 'scoutflee') note('The scout has turned back to report you!', e.x, e.y, true);
    else if (e.e === 'spotted') { if (e.foe) continue; note(`${vier() ? 'A scout from ' + FARBE[e.o] : 'An enemy scout'} has spotted you! Cut him off.`, e.x, e.y, true); play('drum', 0); } else if (e.e === 'dorf') { if (e.brand && !e.o) { note(`${Von(e.was)} orc village is destroyed: ${num(e.g)} gold in loot`, e.x, e.y); play('bell', 0); } else if (!e.o) { note(`${Von(e.was)} town is yours${e.n ? `, ${e.n} peasants keep working` : ''}`, e.x, e.y); play('bell', 0); } else if (!e.was) { const n = S.peas.filter(p => !p.o).length; if (n) hint(`Your town has fallen. ${n === 1 ? 'One peasant has' : n + ' peasants have'} escaped: found a new manor, the first one is free.`); play('drum', 0); } else note(`${FARBE[e.o]} has ${e.brand ? 'burned down' : 'taken over'} ${FARBE[e.was]}’s town`, 0, 0); hudDirty = true; }
    else if (e.e === 'out') { if (e.o) note(`${FARBE[e.o]} is defeated`, 0, 0); play('bell', 0); } else if (e.e === 'neu') note(`${FARBE[e.o]} is founding a new town`, 0, 0, true); else if (e.e === 'bund') { const L = e.L.map(o => FARBE[o]); note(L.length > 1 ? `${L.slice(0, -1).join(', ')} and ${L[L.length - 1]} fear you: they are arming and joining forces against you!` : `${L[0]} fears you and is arming!`, 0, 0, true); play('drum', 0); } else if (e.e === 'goldweg') { if (!e.was) note(`${FARBE[e.o]} has taken a gold mine from you`, e.x, e.y, true); } else if (e.e === 'rache') { if (!e.foe) { note(`${FARBE[e.o]} is turning against you!`, 0, 0, true); play('drum', 0); } else if (!e.was) note(`${FARBE[e.o]} leaves you alone and fights ${FARBE[e.foe]}`, 0, 0); }
    else if (e.e === 'found') { if (e.foe || (vier() && e.self)) continue; note(e.self ? 'Your attack tells the enemy where you are.' : vier() ? `${FARBE[e.o]} now knows where your town lies.` : 'The enemy now knows where your town lies.', 0, 0, true); play('drum', 0); } else if (e.e === 'nopop') { if (S.t - (S.npt || -9e9) > 1200) { S.npt = S.t; note('No room left: build a house.', 0, 0, false, () => { setSel({}); startPlace('house'); }); } }
    else if (e.e === 'grab') { if (e.o && e.by) continue; if (!e.o) { note('Peasants captured!', e.x, e.y, true); play('drum', 3000); } else note('Enemy peasants are joining you', e.x, e.y); } else if (e.e === 'fill') { if (e.gone && !e.o) { const t = Sim.reg(e.to), f = L => { const i = L.findIndex(q => q.id === e.from); if (i >= 0 && t) L.includes(t) ? L.splice(i, 1) : L[i] = t; }; f(sel.r); for (const n in groups) f(groups[n].r); hudDirty = true; } } else if (e.e === 'over') finish(e.o === 0);
  } S._ev.length = 0;
}
let foeSeen = 0; function scout() { if (S.t - foeSeen < 1800) return; const h = S.regs.find(r => r.o && r.men.length > 5 && vis(r.cx, r.cy) && S.blds.some(b => b.o === 0 && hyp(b.x - r.cx, b.y - r.cy) < 620)); if (h) { foeSeen = S.t; note(`${wer(h.o)} is advancing!`, h.cx, h.cy, true); play('drum', 1000); } }

/* ---------- Ablauf ---------- */
const SAVE = 'pulverdampf-1'; const store = () => { if (mode === 'play' && S.over < 0) try { localStorage.setItem(SAVE, Sim.save()); } catch (e) {} };
const saved = () => { try { return localStorage.getItem(SAVE); } catch (e) { return null; } };
let speere = [], blitze = [];
function flamme(g, x, y, h, p) { const t = performance.now() / 130 + p, q = Math.sin(t) * h * .14; for (const [k, c] of [[1, 'rgba(226,88,30,.9)'], [.66, 'rgba(250,160,50,.95)'], [.34, 'rgba(255,236,150,.95)']]) { const H = h * k * (1 + Math.sin(t * 1.7) * .13), w = h * .3 * k; g.fillStyle = c; g.beginPath(); g.moveTo(x - w, y); g.quadraticCurveTo(x - w * 1.2, y - H * .5, x + q * k, y - H); g.quadraticCurveTo(x + w * 1.2, y - H * .45, x + w, y); g.fill(); } }
function feuer(g, x, y, w, f, z, dt, id) { const n = Math.ceil(w * 2.4 * f); for (let i = 0; i < n; i++) { const a = Math.sin(id * 7.3 + i * 12.9) * .5, b = Math.cos(id * 3.1 + i * 7.7) * .5, s = toS(x + a * w * 26, y + b * w * 16 + 8, 6 + (i % 3) * 13); flamme(g, s[0], s[1], (15 + (i % 3) * 6) * z * (.55 + f * .45), i * 2.1); } if (dt && Math.random() < dt * 5 * f) { const m = 3 + Math.random() * 2; puffs.push({ x: x + Math.random() * w * 26 - w * 13, y: y - 6, vx: 5, vy: -14, s: 9 + Math.random() * 8, l: m, m, h: 34, k: 1 }); } }
function ruine(g, r, z) { // verbrannter Boden mit verkohlten Balken; die ersten Sekunden brennt es noch
  const s = toS(r.x, r.y), w = r.w * 16 * z, h = r.h * 16 * K * z, al = (S.t - r.t) / HZ; if (al > 11) return; g.save(); g.globalAlpha = clamp((11 - al) / 6, 0, 1); g.save(); g.translate(s[0], s[1]); g.scale(1, h / w); const q = g.createRadialGradient(0, 0, w * .2, 0, 0, w * 1.25); q.addColorStop(0, 'rgba(30,24,18,.78)'); q.addColorStop(.6, 'rgba(44,36,24,.55)'); q.addColorStop(1, 'rgba(60,50,30,0)'); g.fillStyle = q; g.beginPath(); g.arc(0, 0, w * 1.25, 0, 7); g.fill(); g.restore();
  g.lineCap = 'round'; for (let i = 0; i < r.w * 3; i++) { const a = Math.sin(i * 12.98 + r.v * 4) * w * .8, b = Math.cos(i * 7.31 + r.v) * h * .7, t = i * 2.4 + r.v, L = (9 + i % 3 * 4) * z; g.strokeStyle = i % 2 ? '#1c1612' : '#2f261e'; g.lineWidth = (2.2 + i % 3) * z; g.beginPath(); g.moveTo(s[0] + a - Math.cos(t) * L, s[1] + b - Math.sin(t) * L * .5); g.lineTo(s[0] + a + Math.cos(t) * L, s[1] + b + Math.sin(t) * L * .5); g.stroke(); }
  if (al < 7) { const f = 1 - al / 7; for (let i = 0; i < r.w * 2; i++) flamme(g, s[0] + Math.sin(i * 9.1 + r.v) * w * .7, s[1] + Math.cos(i * 5.3) * h * .6, (8 + 12 * f) * z, i * 1.9); } g.restore();
}
let grans = []; function reset() { Art.volk(S.race); gluten = []; schilde = []; speere = []; blitze = []; grans = []; dead = []; puffs = []; flashes = []; marks = []; sel = { p: [], r: [], b: 0 }; groups = {}; sieges = {}; placing = box = rdrag = null; amode = false; mapS = null; lastAlert = null; atk = foeSeen = -1e9; hudDirty = true; sheet = boxMode = false; acc = 0; $('meld').innerHTML = ''; dims(); gr = Art.ground(S); }
function enter() { mode = 'play'; fogOn = true; reset(); $('menu').hidden = true; $('ende').hidden = true; $('ui').hidden = false; paused = false; burger(false); cam.z = vw < 700 ? .9 : clamp(vh / 760, 1.1, 1.7); const h = S.blds.find(b => b.o === 0 && b.k === 'hall'); if (h) look(h.x, h.y); hud(); if (S.orkhint) { S.orkhint = 0; hint('Red and White are orcs: their villages can only be burned. Yellow lives in the opposite corner and can be taken over.'); } }
function start() { audio(); const d = document.querySelector('[name=diff]:checked').value; const m = document.querySelector('[name=map]:checked').value, z = document.querySelector('[name=size]:checked').value; try { localStorage.setItem('pd-diff', d); localStorage.setItem('pd-karte', m); localStorage.setItem('pd-size', z); } catch (e) {} const v = document.querySelector('[name=volk]:checked').value; try { localStorage.setItem('pd-volk', v); } catch (e) {} S = Sim.newGame({ diff: d, map: m, size: z, volk: v }); if (S.race.some(v => v)) S.orkhint = 1; S.ks = touch ? 1 : 0; enter(); store(); }
function resume(s) { try { S = Sim.load(s); S.ks = touch ? 1 : 0; for (const r of S.regs) if (r.k === 'cav' && r.ks === undefined) r.ks = r.o ? S.diff === 'hard' : !!S.ks; } catch (e) { hint('The saved game could not be loaded.'); return false; } enter(); return true; }
function menu() { store(); mode = 'menu'; $('ui').hidden = true; $('ende').hidden = true; $('menu').hidden = false; $('weiter').hidden = !saved(); demo(); }
function finish(win) { try { localStorage.removeItem(SAVE); } catch (e) {} mode = 'end'; const P = S.pl[0], t = S.t / HZ | 0; $('ende').querySelector('h2').textContent = win ? 'Victory!' : 'Defeat'; $('ende').querySelector('p').textContent = `${win ? vier() ? 'All three opponents are defeated.' : 'The enemy’s manor is yours.' : vier() ? `${wer(S.over)} has defeated you.` : 'The enemy has taken your manor.'} The game lasted ${t / 60 | 0} minutes and ${t % 60} seconds. Enemies fallen: ${P.kills}, own losses: ${P.lost}.`; $('ende').hidden = false; play(win ? 'bell' : 'drum', 0); }
function demo() { // Schlachtbild hinter dem Menü
  S = Sim.newGame({ seed: 11, ai: [0, 0], map: 'open' }); S.peas = []; S.trees = S.trees.filter(t => hyp(t.x - 1600, (t.y - 1600)) > 330 || t.x < 1400).filter(t => hyp(t.x - 1905, t.y - 1345) > 190); S.lakes = []; S.blds = S.blds.filter(() => false); S.deps = []; S.mts = [{ x: 1905, y: 1345, r: 150, k: 3 }]; S.dr = { x: 1900, y: 1400, px: 1900, py: 1400, h: 1, ph: 1, d: 3, pd: 3, hp: Sim.HORT.hp, st: 'schau', wund: 0, n: 0, hort: 0 }; Sim.index(); fogOn = false;
  const f = -.95, c = Math.cos(f), n = Math.sin(f), at = (l, d) => [1650 + c * d - n * l, 1600 + n * d + c * l], foes = [];
  ['musk', 'musk', 'musk', 'pike'].forEach((k, i) => { const l = (i - 1.5) * 185, a = at(l, -95), b = at(l + 12, 135 + i % 2 * 24), r = Sim.spawnReg(0, k, a[0], a[1], f); r.hold = true; const q = Sim.spawnReg(1, i === 3 ? 'pike' : 'musk', b[0], b[1], f + Math.PI); foes.push(q); });
  const h = at(-480, -150), e = at(-430, 330), A = Sim.spawnReg(0, 'cav', h[0], h[1], f), B = Sim.spawnReg(1, 'cav', e[0], e[1], f + Math.PI); B.eng = A.id; B.ord = { k: 'attack', id: A.id };
  reset(); for (let i = 0; i < 190; i++) { Sim.tick(); schaudrache(); events(); if (i % 2) { for (const p of puffs) { p.l -= .1; p.x += p.vx * .1 + .7; p.y += p.vy * .1; p.vx *= .82; p.vy *= .82; p.s += p.m - p.l < 1 ? 1.1 : .4; } puffs = puffs.filter(p => p.l > 0); } }
  demoCam();
}
function schaudrache() { // kreist über dem Schlachtfeld, alle paar Sekunden trifft sein Feuer mal die eine, mal die andere Seite
  const D = S.dr, w = -.5 - (S.t - 190) * .0155, x = 1715 + Math.cos(w) * 200, y = 1585 + Math.sin(w) * 125; D.px = D.x; D.py = D.y; D.pd = D.d; D.x = x; D.y = y; D.d = Math.atan2(-Math.cos(w) * 135, Math.sin(w) * 205); D.ph = D.h;
  if (S.t % 92 === 1) { const o = (S.t / 92 | 0) % 3 === 1 ? 0 : 1, L = S.regs.filter(r => r.o === o && r.men.length > 5 && r.k !== 'cav').sort((a, b) => hyp(a.cx - x, a.cy - y) - hyp(b.cx - x, b.cy - y)), r = L.find(r => hyp(r.cx - x, r.cy - y) > 130) || L[0]; if (r) Sim.feuerstoss(D, r.cx, r.cy, 46); }
}
function demoCam() { const m = vw < 700; cam.z = m ? .8 : clamp(vw / 1000, 1.15, 1.9); cam.x = m ? 1725 - vw / 2 / cam.z : 1650 - (vw * .5 + 220) / cam.z; cam.y = m ? 868 - vh * .095 / cam.z : 1535 * K - vh * .5 / cam.z; }
function togAuto() { S.auto.work = S.auto.work ? 0 : 1; hudDirty = true; hint(S.auto.work ? 'Autopilot on: idle peasants find work on their own.' : 'Autopilot off: peasants await your orders.'); }
let boxMode = false, mapOn = false; try { mapOn = localStorage.getItem('pd-map-on') === '1'; } catch (e) {}
function burger(v) { $('burger').hidden = !v; $('bburger').setAttribute('aria-expanded', !!v); }
$('ok').addEventListener('click', e => { const q = e.target.closest('button'); if (!q) return; audio(); if (q.dataset.q === 'ok') place(); else placing = null; hudDirty = true; });
$('quick').addEventListener('click', e => { const q = e.target.closest('button'); if (!q) return; audio(); const k = q.dataset.q; q.blur();
  if (k === 'idle') idle(); else if (k === 'army') { const L = S.regs.filter(r => r.o === 0 && r.men.length && !r.gd && !r.sc), v = L.filter(r => onScr(r.cx, r.cy)); setSel({ r: v.length && sel.r.length !== v.length ? v : L }); if (!v.length && L[0]) look(L[0].cx, L[0].cy); } else { const h = nextHall(); if (h) goBld(h); } });
$('bbuild').onclick = () => { audio(); if (!sel.p.length) setSel({}); sheet = true; hudDirty = true; $('bbuild').blur(); };
$('bzu').onclick = () => { if (sel.b || !(sel.p.length || sel.r.length)) setSel({}); else { sheet = false; hudDirty = true; } };
$('chip').firstChild.onclick = () => { sheet = true; hudDirty = true; }; $('chip').lastChild.onclick = () => setSel({});
$('bmap').onclick = () => { mapOn = !mapOn; try { localStorage.setItem('pd-map-on', mapOn ? '1' : '0'); } catch (e) {} hudDirty = true; };
{ let y0 = null; const k = $('kopf'); k.addEventListener('pointerdown', e => { y0 = e.target.closest('button') ? null : e.clientY; }); addEventListener('pointerup', e => { if (y0 !== null && e.clientY - y0 > 30) $('bzu').onclick(); y0 = null; }); } // nach unten wischen klappt ein
$('status').lastChild.onclick = () => { if (boxMode) { boxMode = false; box = null; hudDirty = true; } else togPause(); };
function togPause() { paused = !paused; burger(false); hudDirty = true; }
function togMute() { muted = !muted; hudDirty = true; try { localStorage.setItem('pd-mute', muted ? '1' : '0'); } catch (e) {} }
function setSpeed(v) { speed = clamp(v, 1, 3); hudDirty = true; }
$('bburger').onclick = () => { audio(); burger($('burger').hidden); hudDirty = true; }; $('bpause').onclick = togPause; $('bmute').onclick = togMute; $('bmenu').onclick = () => menu(); $('bauto').onclick = togAuto; $('go').onclick = start; $('weiter').onclick = () => { audio(); resume(saved()); }; $('nochmal').onclick = menu;
$('bsp').onclick = e => { const q = e.target.closest('button'); if (q) setSpeed(+q.dataset.v); };
$('voll').onclick = () => { const d = document; (d.fullscreenElement ? d.exitFullscreen() : d.documentElement.requestFullscreen ? d.documentElement.requestFullscreen() : Promise.reject()).catch(() => { $('voll').textContent = 'Full screen is not available here'; }); };
const descr = () => document.querySelectorAll('#karte fieldset').forEach(f => { f.lastElementChild.textContent = f.querySelector('label:has(:checked)').dataset.d; }) || ($('groesse').hidden = $('k0').checked, $('volk').hidden = !$('k0').checked); $('karte').addEventListener('change', descr);
document.querySelectorAll('#ui button').forEach(b => b.addEventListener('click', () => b.blur()));
let hudT = 0, saveT = 0;
function frame(t) {
  const dt = Math.min(.1, (t - last) / 1000 || 0); last = t; window.__t = (window.__t || 0) + (paused ? 0 : dt);
  if (mode === 'play') {
    const v = 720 / cam.z * dt, e = 7; let dx = 0, dy = 0; if (keys.ArrowLeft) dx--; if (keys.ArrowRight) dx++; if (keys.ArrowUp) dy--; if (keys.ArrowDown) dy++;
    if (mouse.on && !box && !touch) { // Rand: je näher, desto schneller. Verlässt die Maus das Fenster, zieht die Kamera noch vier Sekunden in diese Richtung weiter
      const Z = mouse.in ? mouse.ui ? e : 34 : 60, R = (a, m) => a < Z ? -Math.min(1.35, .4 + (Z - a) / Z * 1.1) : a > m - Z ? Math.min(1.35, .4 + (a - m + Z) / Z * 1.1) : 0;
      if (mouse.in || t - mouse.out < 4000) { dx += R(mouse.x, vw); dy += R(mouse.y, vh); }
    } if (dx || dy) { cam.x += dx * v; cam.y += dy * v; clampCam(); }
    if (!paused) { acc += dt * speed; let n = 0; while (acc >= 1 / HZ && n++ < 8 && S.over < 0) { acc -= 1 / HZ; Sim.tick(); events(); if (mode !== 'play') break; } if (n >= 8) acc = 0; if (S.t % 10 === 0) scout(); }
    if ((hudT += dt) > .16 || hudDirty) { hudT = 0; if (mode === 'play') { hud(); drawMini(); } } if ((saveT += dt) > 30) { saveT = 0; store(); }
  } else if (mode === 'menu' && !matchMedia('(prefers-reduced-motion:reduce)').matches) { acc += dt * .7; while (acc >= 1 / HZ) { acc -= 1 / HZ; Sim.tick(); schaudrache(); events(); } if (S.t > 1100 || !S.regs.some(r => r.o && r.men.length)) demo(); }
  ease(dt); for (const m of marks) m.l -= dt * 1.4; marks = marks.filter(m => m.l > 0);
  draw(paused ? 1 : clamp(acc * HZ, 0, 1), paused ? 0 : mode === 'play' ? dt * speed : dt); requestAnimationFrame(frame);
}
addEventListener('resize', () => mode === 'menu' && demoCam()); addEventListener('pagehide', store); document.addEventListener('visibilitychange', () => document.hidden && store());
Art.init(); size(); try { const d = localStorage.getItem('pd-diff'); if (d) document.querySelector(`[value=${d}]`).checked = true; const m = localStorage.getItem('pd-karte'); if (m) document.querySelector(`[value=${m}]`).checked = true; const v = localStorage.getItem('pd-volk'); if (v) document.querySelector(`[value=${v}]`).checked = true; const z = localStorage.getItem('pd-size'); if (z) document.querySelector(`[value=${z}]`).checked = true; } catch (e) {}
$('phone').hidden = !touch; $('tasten').hidden = touch; $('voll').hidden = touch || !document.documentElement.requestFullscreen; descr(); window.PD = { pick, get S() { return S; }, cam, look, setSel, get sel() { return sel; }, toS, get mode() { return mode; }, set speed(v) { speed = v; }, hud };
const boot = d => { if (!(d && d.save && resume(d.save))) menu(); requestAnimationFrame(frame); };
window.claude?.hot?.snapshot?.(() => mode === 'play' && S.over < 0 ? { save: Sim.save() } : {});
if (window.claude?.hot?.ready) window.claude.hot.ready(boot); else boot(window.claude?.hot?.data ?? {});
}
