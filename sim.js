/* Pulverdampf – Spiellogik. Kein DOM, läuft auch in Node (für Tests).
   Zustand S ist reines JSON; Felder mit "_" sind Zwischenspeicher und werden nicht gesichert. */
(function (root) {
'use strict';
const C = 32, HZ = 20, DT = 1 / HZ, SIZES = { normal: 3200, gross: 7840, vier: 5120 }; // groß = sechsfache Fläche
let W = 3200, N = W / C, GN = W / 40;
let NP = 2; // Zahl der Spieler
const setSize = w => { W = w; N = W / C; GN = W / 40; };
const RES = ['food', 'wood', 'gold', 'iron', 'arms', 'horse'];
const STOCK = { arms: 150, horse: 60 }; // Lagergrenzen für Waffen und Pferde

const UNITS = {
  pike: { name: 'Pikemen', n: 36, cost: { food: 280, gold: 200, arms: 36 }, tm: 0.8, hp: 100, sp: 40, dmg: 14, reach: 22, cd: 1.2, gap: 13 },
  musk: { name: 'Musketeers', n: 36, cost: { food: 260, gold: 400, arms: 36 }, tm: 1.0, hp: 75, sp: 38, dmg: 7, reach: 14, cd: 1.3, gap: 13, range: 280, load: 6.5 },
  cav: { name: 'Cavalry', n: 20, cost: { food: 260, gold: 600, arms: 20, horse: 20 }, tm: 1.6, hp: 160, sp: 92, dmg: 15, reach: 19, cd: 1.0, gap: 21, range: 175, load: 3.7 },
  can: { name: 'Cannon', n: 4, w: 5, cost: { food: 160, wood: 200, gold: 800, iron: 250 }, tm: 10, hp: 240, sp: 25, dmg: 4, reach: 13, cd: 1.6, gap: 46, range: 420, load: 8 }, // w: Leute je Geschütz
  // Orks: viele, billig, stark im Nahkampf, kaum Schützen
  ork: { name: 'Orc warriors', n: 48, w: .7, cost: { food: 240, gold: 130, arms: 24 }, tm: .7, hp: 64, sp: 43, dmg: 7.4, reach: 14, cd: 1.15, gap: 14 },
  wurf: { name: 'Spear throwers', n: 30, w: .8, cost: { food: 220, gold: 170, arms: 20 }, tm: .9, hp: 80, sp: 40, dmg: 8, reach: 14, cd: 1.3, gap: 14, range: 165, load: 4 },
  wolf: { name: 'Wolf riders', n: 16, w: 1.1, cost: { food: 260, gold: 300, arms: 12, horse: 16 }, tm: 1.4, hp: 170, sp: 104, dmg: 21, reach: 19, cd: 1.0, gap: 21 },
  troll: { name: 'Trolls', n: 2, w: 9, cost: { food: 500, gold: 450, iron: 120 }, tm: 14, hp: 1250, sp: 33, dmg: 80, reach: 26, cd: 1.9, gap: 52 },
  // Helden: Zauberer so viele, wie das Gold hergibt, Häuptling nur einer je Stamm. aura: eigene Truppen im Umkreis kämpfen stärker und halten mehr aus
  mage: { name: 'Wizard', n: 1, w: 10, held: 1, cost: { food: 600, gold: 2500, iron: 300 }, tm: 90, hp: 460, sp: 78, dmg: 5, reach: 13, cd: 1.6, gap: 24, range: 300, load: 4, aura: 230 },
  chef: { name: 'Warlord', n: 1, w: 10, held: 1, cost: { food: 1200, gold: 2000, iron: 300 }, tm: 110, hp: 5600, sp: 43, dmg: 78, reach: 27, cd: 1.05, gap: 24, aura: 230 },
  scout: { name: 'Scout', n: 1, cost: { food: 60, gold: 20 }, tm: 8, hp: 160, sp: 90, dmg: 6, reach: 12, cd: 1.5, gap: 13 },
};
const BLD = {
  hall: { name: 'Manor', w: 4, h: 3, cost: { wood: 500, gold: 200 }, tm: 80, cap: 40, drop: 1, info: 'Founds a new settlement, far from any other manor' },
  house: { name: 'House', w: 2, h: 2, cost: { wood: 60 }, tm: 14, cap: 40, info: 'Room for 40 people' },
  mill: { name: 'Mill', w: 2, h: 2, res: 2, cost: { wood: 80 }, tm: 16, drop: 1, max: 10, info: 'Fields for 10 peasants, feeds up to 100 people' },
  store: { name: 'Lumber camp', w: 2, h: 2, cost: { wood: 50 }, tm: 10, drop: 1, info: 'Shorter walks for woodcutters' },
  mine: { name: 'Mine', w: 2, h: 2, cost: { wood: 70 }, tm: 16, max: 10, info: 'Only on gold or iron' },
  barr: { name: 'Drill hall', w: 4, h: 3, cost: { wood: 180 }, tm: 28, info: 'Trains all soldiers' },
  smith: { name: 'Forge', w: 3, h: 2, cost: { wood: 140 }, tm: 20, max: 5, info: 'Tools for the fields, arms for the soldiers' },
  stable: { name: 'Stable', w: 4, h: 3, res: 2, cost: { wood: 170 }, tm: 24, max: 5, info: 'Breeds horses for the cavalry' },
  akad: { name: 'Academy of Magic', w: 3, h: 3, cost: { wood: 500, gold: 1200, iron: 200 }, tm: 60, info: 'Trains wizards: costly, slow and mighty' },
  tower: { name: 'Watchtower', w: 2, h: 2, cost: { wood: 110 }, tm: 18, gar: 8, rng: 290, wall: .7, info: 'Eight marksmen protect the mines and buildings around it' },
  post: { name: 'Gatehouse', w: 2, h: 2, cost: { wood: 160 }, tm: 26, gar: 16, rng: 280, wall: 1, info: 'A barrier for narrow passes: your people may pass, the enemy may not' },
  bridge: { name: 'Bridge', w: 2, h: 2, cost: { wood: 110 }, tm: 26, info: 'One bridgehead on each bank, built toward the middle' },
};
const ritt = k => k === 'cav' || k === 'wolf', schuetze = k => k === 'musk' || k === 'wurf', held = k => k === 'mage' || k === 'chef', reihe = k => k === 'can' || k === 'troll' || held(k);
const feind = (a, b) => a !== b && !(S.bund && a && b); // auf Schwer verbünden sich die Übrigen gegen den Sieger
const AURA = { d: 1.3, s: .75, l: 1.2 }; // im Umkreis des Helden: mehr Schaden, weniger eigene Treffer, schnelleres Laden
const hero = o => S.regs.find(r => r.o === o && held(r.k) && (r.men.length || r.rc > 0)), beimHeld = (o, x, y) => { for (const h of S._H || []) if (h.o === o && hyp(h.cx - x, h.cy - y) < UNITS[h.k].aura) return h; return null; };
const fremd = (a, b) => S.race[a] !== S.race[b], wache = o => S.race[o] ? 'wurf' : 'musk'; // verschiedene Völker brennen nieder, statt zu übernehmen
const ISST = .195, NAEHRT = 100; // Nahrung je Mensch und Sekunde · Leute je Mühle
const SOLD = .032, JE = 25; // Gold je Soldat und Sekunde: Ein Bergmann fördert 0,8, zehn tragen 250 Soldaten
const PEAS = { name: 'Peasant', cost: { food: 50 }, tm: 5, sp: 52 };
/* scout: ab wann Späher suchen · lead: Frist nach der Meldung · gap: Abstand der Angriffe · w0/grow: Regimenter je Welle */
const DIFF = {
  peace: { name: 'Peaceful', mult: .6, scout: Infinity, lead: 0, gap: 999, cap: 5, w0: 1, grow: 0, goal: 26 },
  easy: { name: 'Easy', mult: .6, scout: 720, lead: 240, gap: 360, cap: 5, w0: 1, grow: .34, goal: 32 },
  mid: { name: 'Medium', mult: .85, scout: 420, lead: 120, gap: 230, cap: 10, w0: 2, grow: .7, goal: 58 },
  hard: { name: 'Hard', mult: 1.25, scout: 180, lead: 45, gap: 150, cap: 16, w0: 3, grow: 1, goal: 80 },
};

let S = null;
/* Zwischenspeicher zur laufenden Partie */
let who = -1, ghost = false, terr; // who: wessen Leute gerade ziehen · ghost: Schranken probeweise ignorieren
const bl = c => { const v = block[c]; return v !== 0 && !(v >= 10 && (ghost || v === 10 + who)); };
let block, forest, grid, bById, rById, budget, heapF, heapI, gCost, came, stamp, stampNo;

const hyp = (a, b) => Math.sqrt(a * a + b * b);
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const angd = (a, b) => { let d = (b - a) % 6.283185; if (d > Math.PI) d -= 6.283185; if (d < -Math.PI) d += 6.283185; return d; };
function rnd() { S.rs = (S.rs + 0x6D2B79F5) | 0; let t = Math.imul(S.rs ^ S.rs >>> 15, 1 | S.rs); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }
const cell = (x, y) => clamp(y / C | 0, 0, N - 1) * N + clamp(x / C | 0, 0, N - 1);
const ev = (e) => { if (S._ev.length < 4000) S._ev.push(e); };

/* ---------- Karte ---------- */
const autos = on => { on = on ? 1 : 0; return { work: on, peas: on, pike: on, musk: on, cav: on, def: on, guard: on }; };
function newGame(o) {
  o = Object.assign({ seed: Date.now() & 0xfffffff, diff: 'mid', map: 'safe', size: 'normal', ai: [0, 1] }, o); const X = o.map === 'x'; if (X) { o.size = 'vier'; if (o.ai.length < 4) o.ai = [o.ai[0], 1, 1, 1]; } NP = X ? 4 : 2; setSize(SIZES[o.size] || 3200);
  S = { v: 7, W, anz: NP, race: X && o.volk === 'ork' ? [0, 1, 0, 1] : Array(NP).fill(0), out: Array(NP).fill(0), map: o.map, mts: [], river: [], fords: [], roads: [], auto: autos(o.diff !== 'hard'), seed: o.seed, rs: o.seed | 0, t: 0, id: 1, diff: o.diff, ai: o.ai, over: -1,
    pl: Array.from({ length: NP }, () => ({ food: 800, wood: 600, gold: 450, iron: 180, arms: 40, horse: 0, lost: 0, kills: 0 })),
    blds: [], regs: [], peas: [], trees: [], deps: [], lakes: [], seen: null,
    aiS: Array.from({ length: NP }, () => ({})) };
  S._ev = [];
  const big = W > 4000 && !X, D = W - 3200, base = X ? rot4(720, W - 720) : [[600, W - 640], [W - 600, 640]];
  S.base = base; S.pass = [];
  const pt = X ? rot4 : (x, y) => [[x, y], [W - x, W - y]];
  // Seen
  if (X) kreuz(); else if (S.map === 'safe') landscape(pt); else for (const [x, y] of pt(900 + rnd() * 300, 900 + rnd() * 250)) S.lakes.push({ x, y, r: 190, s: rnd() * 6 });
  // Vorkommen
  const dep = (k, x, y) => pt(x, y).forEach(([a, b]) => S.deps.push({ id: S.id++, k, cx: Math.round(a / C) - 1, cy: Math.round(b / C) - 1 }));
  if (X) { const y = W - 720, m = W / 2; dep('gold', 1050, y + 230); dep('iron', 390, y + 190); dep('iron', 620 + rnd() * 60, y - 600); dep('gold', 1320 + rnd() * 50, y - 60 + rnd() * 60); dep('gold', 560, m + 20); dep('iron', 1370, m + 180); }
  else { dep('gold', 600 + 330, D + 2560 + 230); dep('iron', 600 - 330, D + 2560 + 190);
  dep('gold', 1240 + rnd() * 60, D + 2230 + rnd() * 100); dep('iron', 480 + rnd() * 120, D + 1790 + rnd() * 60); }
  if (big) wild(dep, pt);
  S.deps.forEach(d => { d.x = (d.cx + 1) * C; d.y = (d.cy + 1) * C; });
  // Vorkommen liegen in der Nische eines Bergmassivs (d.m: 1 groß, 2 klein, 3 nur Fels), k: 4 sperrt den Boden, gezeichnet wird das Massiv
  for (const d of S.deps) { const passt = L => L.every(([dx, dy, q]) => { const x = d.x + dx, y = d.y + dy; return x > q && y > q && x < W - q && !S.pass.some(p => hyp(p[0] - x, p[1] - y) < q + 115) && !S.fords.some(p => hyp(p[0] - x, p[1] - y) < q + 130) && !base.some(p => hyp(p[0] - x, p[1] - y) < q + 190) && !S.deps.some(e => e !== d && hyp(e.x - x, e.y - y) < q + 95) && !S.lakes.some(l => hyp(l.x - x, l.y - y) < l.r * 1.2 + q) && !(S.river.length && riverD(x, y) < q + 60); }); d.m = passt(MASSIV[1]) ? 1 : passt(MASSIV[2]) ? 2 : 3; d.v = (d.id >> 2) + (d.k === 'gold' ? 1 : 0) & 1; for (const [dx, dy, r] of MASSIV[d.m]) S.mts.push({ x: d.x + dx, y: d.y + dy, r, k: 4 }); }
  // Wälder, punktsymmetrisch
  const blobs = X ? [[-320, -270, 150], [430, -330, 170], [640, 400, 170], [-290, -1290, 140], [170, -1420, 110], [-280, -2300, 150], [160, -2420, 110], [660, -2320, 180], [900, -1480, 110], [760, -2000, 70], [1130, -2020, 70], [1510, -1990, 80]].map(b => [720 + b[0], W - 720 + b[1], b[2]]) : [[600 - 300, 2560 - 250, 150], [600 + 420, 2560 - 260, 170], [1650, 2850, 190], [260, 2000, 160], [1250, 1950, 200], [2050, 2350, 180], [330, 1150, 190], [1600 - 230, 1600 - 40, 120], [2650, 2850, 200]].map(b => [b[0], b[1] + D, b[2]]); if (big) blobs.push(...S.wood); delete S.wood;
  const ok = (x, y) => x > 20 && y > 40 && x < W - 20 && y < W - 20 && !S.lakes.some(l => hyp(x - l.x, y - l.y) < l.r + 40) &&
    !S.deps.some(d => hyp(x - d.x, y - d.y) < 85) && !base.some(b => hyp(x - b[0], y - b[1]) < 215) && !S.mts.some(m => hyp(x - m.x, y - m.y) < m.r + 24) && !S.pass.some(p => hyp(x - p[0], y - p[1]) < 150) && !(S.nest || []).some(p => hyp(x - p[0], y - p[1]) < 215) && riverD(x, y) > 66 && !S.lakes.some(l => hyp(x - l.x, y - l.y) < l.r * 1.25 + 20) && !S.fords.some(p => hyp(x - p[0], y - p[1]) < 130);
  for (const [bx, by, r] of blobs) {
    const jx = bx + (rnd() - .5) * 60, jy = by + (rnd() - .5) * 60, n = r * r / 640;
    for (let i = 0; i < n; i++) {
      const a = rnd() * 6.283, q = r * Math.sqrt(rnd()) * (0.8 + 0.25 * Math.sin(a * 3 + bx)), x = jx + Math.cos(a) * q, y = jy + Math.sin(a) * q;
      if (ok(x, y)) for (const [px, py] of pt(x, y)) S.trees.push({ id: S.id++, x: px, y: py, w: 96, k: rnd() * 4 | 0 });
    }
  }
  S.seen = new Array(N * N).fill(0);
  index();
  base.forEach(([x, y], p) => {
    const b = addBld('hall', p, Math.round(x / C) - 2, Math.round(y / C) - 1); b.done = 1;
    for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283; addPeas(p, b.x + Math.cos(a) * 105, b.y + Math.sin(a) * 95); }
  });
  fog(true);
  return S;
}
/* Vier Völker: Vierteldrehung um die Mitte, 0 unten links, dann im Uhrzeigersinn */
const rot4 = (x, y) => [[x, y], [W - y, x], [W - x, W - y], [y, W - x]];
/* X-Karte: jedes Dorf im Bergkessel mit drei Toren. Eines führt zur Kreuzung in der Mitte, zwei am Rand entlang zu den Nachbarn.
   Zwischen Rand- und Kreuzweg liegt je ein Waldkessel mit einem Nest (für die späteren Drachen). */
const HORT = { r: 150, hp: 60000, gold: 8000 };
const MASSIV = { 1: [[-66, -100, 60], [62, -106, 64], [0, -160, 72], [0, -84, 42], [-94, -42, 42], [94, -44, 42], [-96, -4, 28], [96, -8, 26]], 2: [[-44, -78, 44], [44, -80, 46], [0, -84, 42], [-68, -30, 26], [68, -32, 26]], 3: [[0, -72, 34], [-40, -56, 20], [40, -56, 20]] };
function kreuz() {
  const bx = 720, by = W - 720, m = W / 2, R = 1010, P = (a, q = R) => [bx + Math.cos(a) * q, by + Math.sin(a) * q], ps = [-1.5308, -.7854, -.04].map(a => P(a)), mir = L => L.map(p => [p[0], W - p[1]]);
  for (const p of ps) S.pass.push(...rot4(p[0], p[1]));
  S.mts.push({ x: m, y: m, r: HORT.r, k: 3 }); S.dr = { x: m, y: m, px: m, py: m, h: 0, ph: 0, d: 2.4, pd: 2.4, hp: HORT.hp, st: 'schlaf', nx: 0, wut: [0, 0, 0, 0], by: [0, 0, 0, 0], lh: [-1e9, -1e9, -1e9, -1e9], hort: HORT.gold, wund: 0, n: 0 }; // Drachenberg in der Mitte
  const berg = (x, y, r) => { const k = rnd() * 3 | 0; for (const [u, v] of rot4(x, y)) S.mts.push({ x: Math.round(u), y: Math.round(v), r: Math.round(r), k }); };
  for (const [q, w, st] of [[R, 98, .06], [R + 120, 128, .075]]) for (let a = -2.46; a < .89; a += st) { const e = q + Math.sin(a * 7) * 22 + (rnd() - .5) * 26, [x, y] = P(a, e), t = 62 + rnd() * 30; if (ps.some(p => hyp(p[0] - x, p[1] - y) < w + t) || (q > R && rnd() < .2)) continue; berg(x, y, t); }
  const kette = (L, a, b) => { for (let i = 1; i < L.length; i++) { const [x0, y0] = L[i - 1], [x1, y1] = L[i], n = Math.max(1, Math.round(hyp(x1 - x0, y1 - y0) / 66)); for (let j = 0; j < n; j++) berg(x0 + (x1 - x0) * j / n + (rnd() - .5) * 34, y0 + (y1 - y0) * j / n + (rnd() - .5) * 34, a + rnd() * (b - a)); } };
  const A = [[1130, m + 730], [1105, m + 480], [1150, m + 215]], B = [[1500, m + 630], [1740, m + 410], [1965, m + 215]];
  for (const L of [A, mir(A), B, mir(B)]) kette(L, 64, 94); kette([[1240, m + 640], [1230, m + 420]], 60, 80); kette([[1240, m - 640], [1230, m - 420]], 60, 80); // doppelte Kette
  kette([[30, m + 640], [70, m + 260], [25, m], [70, m - 260], [30, m - 640]], 66, 96);
  for (const [x, y] of rot4(1450, m + 420)) S.lakes.push({ x, y, r: 84, s: 2 }); // kleine Bergseen statt Flüsse
  const rd = L => { const q = L.map(p => rot4(p[0], p[1])); for (let i = 0; i < 4; i++) S.roads.push(q.map(p => p[i])); };
  rd([[bx, by], ps[0], [640, m], [ps[0][0], W - ps[0][1]], [bx, W - by]]); rd([[bx, by], ps[1], [m, m]]);
}
/* Geschützte Lage: Bergkranz mit zwei Pässen um jede Siedlung, dazwischen ein Fluss mit drei Furten (alles punktsymmetrisch) */
function landscape(pt) {
  const [bx, by] = S.base[0], R = 1050, P = a => [bx + Math.cos(a) * R, by + Math.sin(a) * R], ps = [-1.4, -.09].map(P);
  for (const p of ps) S.pass.push(...pt(p[0], p[1]));
  for (let a = -2.26; a < .74; a += .058) { const q = R + Math.sin(a * 7) * 26 + (rnd() - .5) * 26, x = bx + Math.cos(a) * q, y = by + Math.sin(a) * q, r = 62 + rnd() * 26; if (ps.some(p => hyp(p[0] - x, p[1] - y) < 98 + r)) continue; const k = rnd() * 3 | 0; for (const [u, v] of pt(x, y)) S.mts.push({ x: u, y: v, r, k }); }
  const e = W / 3200, riv = t => { const o = 85 * e * Math.sin((t - .5) * 9.4) + 36 * e * Math.sin((t - .5) * 22); return [t * W + o * .707, t * W - o * .707]; };
  const rn = Math.round(40 * e); for (let i = -1; i <= rn + 1; i++) S.river.push(riv(i / rn));
  S.fords.push(riv(.5)); if (e > 1.5) S.fords.push(riv(.2), riv(.8)); // eine einzige Furt, alles andere braucht Brücken
  const l = riv(.32); for (const [x, y] of pt(l[0], l[1])) S.lakes.push({ x, y, r: 135, s: 2 });
  for (const p of ps) { const q = [W - p[0], W - p[1]]; S.roads.push([S.base[0], p, S.fords[0], q, S.base[1]]); }
}
/* Große Karte: Weite zwischen den Siedlungen mit Gebirgszügen, Teichen, Wäldern und weiteren Vorkommen füllen (punktsymmetrisch) */
function wild(dep, pt) {
  S.wood = []; const ring = [], far = (x, y, d) => S.base.every(b => hyp(x - b[0], y - b[1]) > d), free = (x, y, d, rd) => x > 150 && y > 150 && x < W - 150 && y < W - 150 && far(x, y, 1330) && riverD(x, y) > rd && !S.fords.some(f => hyp(x - f[0], y - f[1]) < 420) && !ring.some(q => hyp(x - q[0], y - q[1]) < d + q[2]);
  const spot = (d, rd) => { for (let i = 0; i < 60; i++) { const x = rnd() * W, y = rnd() * W; if (free(x, y, d, rd)) { ring.push([x, y, d], [W - x, W - y, d]); return [x, y]; } } return null; };
  for (let i = 0; i < 7; i++) { const p = spot(420, 260); if (p) dep(i % 2 ? 'iron' : 'gold', p[0], p[1]); }
  for (let i = 0; i < 4; i++) { const p = spot(300, 420), R = 100 + rnd() * 60, q = rnd() * 6; if (p) for (const [x, y] of pt(p[0], p[1])) S.lakes.push({ x, y, r: R, s: q }); }
  for (let i = 0; i < 16; i++) { const p = spot(230, 260); if (!p) continue; let [x, y] = p, a = rnd() * 6.28; for (let j = 0, n = 3 + rnd() * 6 | 0; j < n; j++) { const r = 58 + rnd() * 30, k = rnd() * 3 | 0; if (riverD(x, y) < 190 || !far(x, y, 1300) || x < 60 || y < 60 || x > W - 60 || y > W - 60 || S.deps.some(d => hyp((d.cx + 1) * C - x, (d.cy + 1) * C - y) < 230) || S.lakes.some(l => hyp(l.x - x, l.y - y) < l.r + 150)) break; for (const [u, v] of pt(x, y)) S.mts.push({ x: u, y: v, r, k }); a += (rnd() - .5) * .9; x += Math.cos(a) * 74; y += Math.sin(a) * 74; } }
  for (let i = 0; i < 34; i++) { const x = rnd() * W, y = rnd() * W; if (far(x, y, 1000)) S.wood.push([x, y, 110 + rnd() * 130]); }
}
function riverD(x, y) { let b = 1e9; const V = S.river; for (let i = 1; i < V.length; i++) { const [ax, ay] = V[i - 1], dx = V[i][0] - ax, dy = V[i][1] - ay, t = clamp(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy), 0, 1), d = hyp(x - ax - dx * t, y - ay - dy * t); if (d < b) b = d; } return b; }
/* Umriss der gezeichneten Berge (aus berge.js abgeleitet): Einzelberge als Radien in 24 Richtungen, Massive als Zellen um das Vorkommen */
const BERGM = 78, FUSS = [[75,93,85,75,73,69,76,74,72,72,81,80,83,84,88,96,98,100,101,84,78,84,82,77],[97,92,80,72,65,69,60,64,76,81,78,78,76,78,78,80,87,85,88,85,85,103,103,99],[80,79,69,59,58,66,65,67,77,82,83,80,79,82,78,84,86,89,86,95,94,82,88,89]], FUSSM = {"10":[".....####.....","....######....","...########...","..##########..","..##########..","..##########..","..#########...","...###..###...","...##....#....","..............",".............."],"11":[".....#####....","...#######....","..#########...","..##########..","..##########..","..##########..","...#########..","...###..###...","...##....##...","..............",".............."],"20":["..............","..............","..............",".....#####....","....#######...","....#######...","....#######...","....##..##....","....#.........","..............",".............."],"21":["..............","..............","..............","....###.......","....######....","...########...","....######....","....##..##....","..............","..............",".............."],"30":["..............","..............","..............","..............","......##......",".....####.....",".....####.....",".....#..#.....","..............","..............",".............."],"31":["..............","..............","..............","..............","......##......",".....####.....",".....####.....",".....#..#.....","..............","..............",".............."]};
function bergsperre() {
  const zu = [], frei = c => { const x = (c % N) * C + 16, y = (c / N | 0) * C + 16; return S.pass.some(p => hyp(p[0] - x, p[1] - y) < 84) || S.fords.some(p => hyp(p[0] - x, p[1] - y) < 84) || S.blds.some(b => { const B = BLD[b.k]; return cx(c) >= b.cx - 1 && cx(c) <= b.cx + B.w && cy(c) >= b.cy - 1 && cy(c) <= b.cy + B.h; }); }, cx = c => c % N, cy = c => c / N | 0;
  for (const m of S.mts) if (m.k < 3) { const q = m.r / BERGM, R = 104 * q, F = FUSS[m.k]; for (let y = Math.max(0, (m.y - R) / C | 0); y <= Math.min(N - 1, (m.y + R) / C | 0); y++) for (let x = Math.max(0, (m.x - R) / C | 0); x <= Math.min(N - 1, (m.x + R) / C | 0); x++) { const dx = x * C + 16 - m.x, dy = y * C + 16 - m.y, a = (Math.atan2(dy, dx) / 6.2832 * 24 + 24) % 24, i = a | 0, w = a - i; if (hyp(dx, dy) < (F[i % 24] * (1 - w) + F[(i + 1) % 24] * w) * q + 5) zu.push(y * N + x); } }
  for (const d of S.deps) if (d.m) FUSSM[d.m + '' + d.v].forEach((z, j) => { for (let i = 0; i < z.length; i++) if (z[i] === '#') { const x = d.cx + 1 + i - 7, y = d.cy + 1 + j - 8; if (x >= 0 && y >= 0 && x < N && y < N) zu.push(y * N + x); } });
  for (const c of zu) if (!block[c] && !frei(c)) block[c] = 3;
}
function index() {
  block = new Uint8Array(N * N); forest = new Uint8Array(N * N);
  bById = new Map(); rById = new Map();
  heapF = new Float32Array(N * N * 4); heapI = new Int32Array(N * N * 4); gCost = new Float32Array(N * N); came = new Int32Array(N * N); stamp = new Int32Array(N * N); stampNo = 0;
  grid = Array.from({ length: NP }, () => []); for (let o = 0; o < NP; o++) for (let i = 0; i < GN * GN; i++) grid[o].push([]);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const wx = x * C + 16, wy = y * C + 16;
    if (S.lakes.some(l => hyp(wx - l.x, wy - l.y) < lakeR(l, Math.atan2(wy - l.y, wx - l.x)) - 4)) block[y * N + x] = 2;
    if (S.river.length && Math.abs(wx - wy) < W * .11 && riverD(wx, wy) < 44) block[y * N + x] = 2;
    if (S.fords.some(p => hyp(wx - p[0], wy - p[1]) < 84)) block[y * N + x] = 0;
    if (S.mts.some(m => hyp(wx - m.x, wy - m.y) < m.r - (m.k < 3 ? 8 : 0))) block[y * N + x] = 3;
  }
  bergsperre();
  terr = block.slice(); for (const t of S.trees) forest[cell(t.x, t.y)]++;
  for (const b of S.blds) bById.set(b.id, b); reblock();
  for (const r of S.regs) { rById.set(r.id, r); for (const m of r.men) m._r = r; }
  S._vis = new Uint8Array(N * N); S._ev = S._ev || [];
}
const lakeR = (l, a) => l.r * (1 + .16 * Math.sin(a * 2 + l.s) + .08 * Math.sin(a * 5 + l.s * 2));
/* Sperrkarte neu aufbauen: Gelände, fertige Brücken, Gebäude, Schranken */
function reblock() {
  comp = Array(NP).fill(null);
  block.set(terr);
  for (const b of S.blds) if (b.k === 'bridge' && b.done >= 1 && b.pt) { const q = bById.get(b.pt); if (q && q.done >= 1 && q.id > b.id) for (let c = 0; c < N * N; c++) if (terr[c] === 2 && segD((c % N) * C + 16, (c / N | 0) * C + 16, b, q) < 34) block[c] = 0; }
  for (const b of S.blds) { if (b.k === 'post' && b.done >= 1) for (const c of b.wall) if (!block[c]) block[c] = 10 + b.o; if (b.k !== 'bridge') foot(b, b.k === 'post' && b.done >= 1 ? 10 + b.o : 1); }
}
function segD(x, y, a, b) { const dx = b.x - a.x, dy = b.y - a.y, t = clamp(((x - a.x) * dx + (y - a.y) * dy) / (dx * dx + dy * dy), 0, 1); return hyp(x - a.x - dx * t, y - a.y - dy * t); }
/* Verlauf der Schranke: die kürzeste Richtung, in der beide Enden an ein Hindernis stoßen */
function postWall(cx, cy) {
  const ok = (x, y) => x >= 0 && y >= 0 && x < N && y < N, B = (x, y) => !ok(x, y) || block[y * N + x], R = 8;
  const run = (x, y, st) => { const a = []; for (let i = 0; i < 13; i++) { if (B(x, y)) return [a, true]; if (ok(x, y)) a.push(y * N + x); const q = st[i % st.length]; x += q[0]; y += q[1]; if (a.length >= (st.length > 1 ? 12 : R)) break; } return [a, false]; };
  const D = [[run(cx - 1, cy + 1, [[-1, 0]]), run(cx + 2, cy + 1, [[1, 0]]), 1], [run(cx, cy - 1, [[0, -1]]), run(cx, cy + 2, [[0, 1]]), 1],
    [run(cx + 2, cy, [[0, -1], [1, 0]]), run(cx - 1, cy + 1, [[0, 1], [-1, 0]]), .71], [run(cx - 1, cy, [[0, -1], [-1, 0]]), run(cx + 2, cy + 1, [[0, 1], [1, 0]]), .71]];
  let best = null, bl0 = 1e9; for (const [a, b, f] of D) if (a[1] && b[1]) { const l = (a[0].length + b[0].length) * f; if (l < bl0) { bl0 = l; best = [...a[0].slice().reverse(), ...b[0]]; } }
  if (best) return { cells: best, closed: true }; return { cells: [...D[0][0][0].slice(0, 3).reverse(), ...D[0][1][0].slice(0, 3)], closed: false };
}
/* An Pässen und Furten rastet der Posten dort ein, wo die Schranke am kürzesten ist */
function postSpot(cx, cy, o) {
  if (![...(S.pass || []), ...S.fords].some(p => hyp(p[0] - (cx + 1) * C, p[1] - (cy + 1) * C) < 150)) return [cx, cy];
  let best = [cx, cy], bd = 1e9; for (let j = -4; j <= 4; j++) for (let i = -4; i <= 4; i++) if (canPlace('post', cx + i, cy + j, o)) { const w = postWall(cx + i, cy + j), v = w.cells.length + hyp(i, j) * .6; if (w.closed && v < bd) { bd = v; best = [cx + i, cy + j]; } } return best;
}
/* Platz für einen Brückenkopf am Ufer nahe (x,y); rastet gegenüber einem einzelnen eigenen Kopf ein */
function bridgeSpot(x, y, o) {
  const V = S.river; if (!V.length) return null; let q = null, bd = 1e9, nx = 0, ny = 0;
  for (let i = 1; i < V.length; i++) { const [ax, ay] = V[i - 1], dx = V[i][0] - ax, dy = V[i][1] - ay, L = hyp(dx, dy), t = clamp(((x - ax) * dx + (y - ay) * dy) / (L * L), 0, 1), d = hyp(x - ax - dx * t, y - ay - dy * t); if (d < bd) { bd = d; q = [ax + dx * t, ay + dy * t]; nx = -dy / L; ny = dx / L; } }
  if (bd > 230) return null; if ((x - q[0]) * nx + (y - q[1]) * ny < 0) { nx = -nx; ny = -ny; } let pt = 0;
  for (const b of S.blds) if (b.k === 'bridge' && b.o === o && !b.pt && hyp(b.mx - q[0], b.my - q[1]) < 190 && (b.x - b.mx) * nx + (b.y - b.my) * ny < 0) { q = [b.mx, b.my]; const l = hyp(b.x - b.mx, b.y - b.my); nx = (b.mx - b.x) / l; ny = (b.my - b.y) / l; pt = b.id; }
  return { cx: Math.round((q[0] + nx * 86) / C) - 1, cy: Math.round((q[1] + ny * 86) / C) - 1, mx: q[0], my: q[1], pt, ox: q[0] - nx * 86, oy: q[1] - ny * 86 };
}
function foot(b, v) { const T = BLD[b.k]; for (let y = 0; y < T.h; y++) for (let x = 0; x < T.w; x++) block[(b.cy + y) * N + b.cx + x] = v; }

/* ---------- Wegfindung ---------- */
function clear(x0, y0, x1, y1, avoidF) {
  const d = hyp(x1 - x0, y1 - y0), n = Math.ceil(d / 12);
  for (let i = 1; i <= n; i++) { const c = cell(x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n); if (bl(c) || (avoidF && forest[c])) return false; }
  return true;
}
function freeNear(x, y) {
  if (!bl(cell(x, y))) return [clamp(x, 8, W - 8), clamp(y, 8, W - 8)];
  const cx = clamp(x / C | 0, 0, N - 1), cy = clamp(y / C | 0, 0, N - 1);
  let best = null, bd = 1e9;
  for (let r = 1; r < 14; r++) {
    for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) {
      if (Math.max(Math.abs(i), Math.abs(j)) !== r) continue;
      const a = cx + i, b = cy + j; if (a < 0 || b < 0 || a >= N || b >= N || bl(b * N + a)) continue;
      const d = hyp(a * C + 16 - x, b * C + 16 - y); if (d < bd) { bd = d; best = [a * C + 16, b * C + 16]; }
    }
    if (best) return best;
  }
  return [x, y];
}
/* Zusammenhängende Gebiete je Besitzer: unerreichbare Ziele sofort erkennen, statt die ganze Karte abzusuchen */
let comp = [null, null];
function regions(o) { if (comp[o]) return comp[o]; const w0 = who; who = o; const L = new Int32Array(N * N), q = new Int32Array(N * N); let n = 0; for (let s = 0; s < N * N; s++) { if (L[s] || bl(s)) continue; n++; let a = 0, b = 0; q[b++] = s; L[s] = n; while (a < b) { const c = q[a++], x = c % N; if (x && !L[c - 1] && !bl(c - 1)) { L[c - 1] = n; q[b++] = c - 1; } if (x < N - 1 && !L[c + 1] && !bl(c + 1)) { L[c + 1] = n; q[b++] = c + 1; } if (c >= N && !L[c - N] && !bl(c - N)) { L[c - N] = n; q[b++] = c - N; } if (c < N * N - N && !L[c + N] && !bl(c + N)) { L[c + N] = n; q[b++] = c + N; } } } who = w0; return comp[o] = L; }
let pathN = 0; // Aufwand der letzten Wegsuche in Feldern
function path(x0, y0, x1, y1, avoidF) {
  pathN = 0;
  [x1, y1] = freeNear(x1, y1);
  if (clear(x0, y0, x1, y1, avoidF)) return [[x1, y1]];
  const s = cell(...freeNear(x0, y0)); let g = cell(x1, y1);
  if (!ghost && who >= 0) { const L = regions(who); if (L[s] && L[g] !== L[s]) { const ax = g % N, ay = g / N | 0; let b = s, bd = 1e12; for (let c = 0; c < N * N; c++) if (L[c] === L[s]) { const dx = c % N - ax, dy = (c / N | 0) - ay, d = dx * dx + dy * dy; if (d < bd) { bd = d; b = c; } } g = b; x1 = (g % N) * C + 16; y1 = (g / N | 0) * C + 16; if (clear(x0, y0, x1, y1, avoidF)) return [[x1, y1]]; } }
  const gx = g % N, gy = g / N | 0;
  stampNo++; let hn = 0; const hw = hyp(s % N - gx, (s / N | 0) - gy) > 55 ? 1.25 : 1;
  const push = (f, i) => { let k = hn++; while (k) { const p = (k - 1) >> 1; if (heapF[p] <= f) break; heapF[k] = heapF[p]; heapI[k] = heapI[p]; k = p; } heapF[k] = f; heapI[k] = i; };
  const pop = () => { const r = heapI[0], f = heapF[--hn], i = heapI[hn]; let k = 0; for (;;) { let c = 2 * k + 1; if (c >= hn) break; if (c + 1 < hn && heapF[c + 1] < heapF[c]) c++; if (heapF[c] >= f) break; heapF[k] = heapF[c]; heapI[k] = heapI[c]; k = c; } heapF[k] = f; heapI[k] = i; return r; };
  gCost[s] = 0; stamp[s] = stampNo; came[s] = -1; push(0, s);
  let best = s, bh = 1e9, it = 0;
  while (hn && it++ < N * N * 1.4) {
    const c = pop(); if (c === g) { best = g; break; }
    const cx = c % N, cy = c / N | 0, h0 = hyp(cx - gx, cy - gy); if (h0 < bh) { bh = h0; best = c; }
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
      if (!i && !j) continue; const a = cx + i, b = cy + j; if (a < 0 || b < 0 || a >= N || b >= N) continue;
      const k = b * N + a; if (bl(k)) continue;
      if (i && j && (bl(cy * N + a) || bl(b * N + cx))) continue;
      let w = (i && j ? 1.414 : 1) * (forest[k] ? (avoidF ? 3 : 1.3) : 1);
      if ((a && bl(k - 1)) || (a < N - 1 && bl(k + 1)) || (b && bl(k - N)) || (b < N - 1 && bl(k + N))) w += .5;
      const q = gCost[c] + w; if (stamp[k] === stampNo && gCost[k] <= q) continue;
      stamp[k] = stampNo; gCost[k] = q; came[k] = c; if (hn < heapF.length - 1) push(q + hyp(a - gx, b - gy) * hw, k);
    }
  }
  pathN = it; const pts = []; for (let c = best; c !== -1; c = came[c]) pts.push([(c % N) * C + 16, (c / N | 0) * C + 16]);
  pts.reverse(); if (best === g) pts[pts.length - 1] = [x1, y1];
  const out = []; let ax = x0, ay = y0, i = 0;
  while (i < pts.length) { let j = Math.min(pts.length - 1, i + 24); while (j > i && !clear(ax, ay, pts[j][0], pts[j][1], avoidF)) j--; out.push(pts[j]); ax = pts[j][0]; ay = pts[j][1]; i = j + 1; }
  return out;
}

/* ---------- Bausteine ---------- */
function addPeas(o, x, y) { const p = { id: S.id++, o, x, y, px: x, py: y, task: null, c: 0, ck: '', tm: 0, in: 0, d: 1.57 }; S.peas.push(p); return p; }
function addBld(k, o, cx, cy) {
  const T = BLD[k], b = { id: S.id++, k, o, cx, cy, x: (cx + T.w / 2) * C, y: (cy + T.h / 2) * C, done: 0, q: [], cap: 0, rally: null };
  if (k === 'mine') { const d = S.deps.find(d => d.cx === cx && d.cy === cy); b.r = d.k; d.b = b.id; }
  if (T.gar) b.gar = 0; if (k === 'post') b.wall = postWall(cx, cy).cells;
  if (k === 'bridge') { const q = bridgeSpot(b.x, b.y, o); b.mx = q.mx; b.my = q.my; if (q.pt) { b.pt = q.pt; bById.get(q.pt).pt = b.id; } }
  S.blds.push(b); bById.set(b.id, b); reblock();
  for (const p of S.peas) if (!p.in && block[cell(p.x, p.y)] === 1) { [p.x, p.y] = freeNear(p.x, p.y); p.px = p.x; p.py = p.y; }
  return b;
}
function rmBld(b) {
  bById.delete(b.id); S.blds.splice(S.blds.indexOf(b), 1); if (b.pt && bById.get(b.pt)) bById.get(b.pt).pt = 0; reblock();
  if (b.gar) spawnReg(b.o, wache(b.o), b.x, b.y + 20, 1.57, b.gar);
  const d = S.deps.find(d => d.b === b.id); if (d) d.b = 0;
  for (const p of S.peas) if (p.in === b.id) { p.in = 0; p.task = null; }
  for (const r of S.regs) if (r.src === b.id) r.rc = 0;
}
function bdist(b, x, y) { const T = BLD[b.k], hx = T.w * C / 2, hy = T.h * C / 2; return hyp(Math.max(0, Math.abs(x - b.x) - hx), Math.max(0, Math.abs(y - b.y) - hy)); }
function canPay(o, c, m = 1) { for (const k in c) if (S.pl[o][k] < c[k] * m) return false; return true; }
function pay(o, c, m = 1) { for (const k in c) S.pl[o][k] -= c[k] * m; }
const wt = k => UNITS[k].w || 1;
/* Soldaten im Sold (ohne Späher) und wie viele die besetzten Goldminen tragen */
const paid = o => { let n = 0; for (const r of S.regs) if (r.o === o && r.k !== 'scout') n += (r.men.length + (r.rc || 0)) * wt(r.k); for (const b of S.blds) if (b.o === o && b.gar) n += b.gar; return n; };
const payCap = o => { let n = 0; for (const p of S.peas) if (p.o === o && p.task && p.task.k === 'mine') { const b = bById.get(p.task.b); if (b && b.r === 'gold' && b.done >= 1) n++; } return n * JE; };
const afford = (o, n) => { const d = paid(o) + n - payCap(o); return d <= 0 || S.pl[o].gold > d * SOLD * 1200; }; // sonst muss der Vorrat 20 Minuten reichen
function popOf(o) {
  let n = 0; for (const p of S.peas) if (p.o === o) n++;
  for (const r of S.regs) if (r.o === o) n += (r.men.length + (r.rc || 0)) * wt(r.k);
  for (const b of S.blds) if (b.o === o) for (const q of b.q) if (!q.reg) n += q.k === 'peas' ? 1 : (q.n || UNITS[q.k].n) * wt(q.k);
  for (const b of S.blds) if (b.o === o && b.gar) n += b.gar; return n;
}
function capOf(o) { let n = 0; for (const b of S.blds) if (b.o === o && b.done >= 1) n += BLD[b.k].cap || 0; return n; }

/* Vier Völker: Im Dorfkessel eines anderen lässt sich nutzen, was dort steht, aber nichts dazubauen */
const fremdLand = (o, x, y) => NP > 2 && S.base.some((b, i) => i !== o && hyp(b[0] - x, b[1] - y) < 1130 && !S.out[i] && S.blds.some(q => q.o === i && q.k === 'hall')); // ist der Gegner besiegt oder sein Rathaus gefallen, ist das Land frei
function canPlace(k, cx, cy, o) {
  if (fremdLand(o, (cx + 1) * C, (cy + 1) * C)) return false; if (k === 'hall' && S.blds.some(b => b.o === o && b.k === 'hall')) return false;
  const T = BLD[k]; if (cx < 1 || cy < 2 || cx + T.w > N - 1 || cy + T.h > N - 1) return false;
  if (k === 'mine') { const d = S.deps.find(d => d.cx === cx && d.cy === cy); return !!d && !d.b && !(o === 0 && S.plan && S.plan.some(q => q !== planJetzt && q.cx === cx && q.cy === cy)); }
  if (k === 'hall' && (NP < 3 || S.blds.some(b => b.k === 'hall' && hyp(b.cx - cx, b.cy - cy) * C < 1000))) return false;
  for (let y = 0; y < T.h; y++) for (let x = 0; x < T.w; x++) { const c = (cy + y) * N + cx + x; if (block[c] || forest[c] || (o === 0 && !S.seen[c])) return false; }
  if (k === 'post') for (let y = 0; y < 2; y++) for (let x = 0; x < 2; x++) if (terr[(cy + y) * N + cx + x]) return false;
  if (k === 'bridge') { const q = bridgeSpot((cx + 1) * C, (cy + 1) * C, o); if (!q || hyp(q.cx - cx, q.cy - cy) > 1.5 || S.lakes.some(l => hyp(q.mx - l.x, q.my - l.y) < l.r * 1.3 + 40) || S.fords.some(f => hyp(q.mx - f[0], q.my - f[1]) < 170)) return false; }
  const m = T.res || 0; if (o === 0 && S.plan) for (const q of S.plan) if (q !== planJetzt) { const B = BLD[q.k], g = Math.max(1, m + (B.res || 0)); if (cx < q.cx + B.w + g && cx + T.w + g > q.cx && cy < q.cy + B.h + g && cy + T.h + g > q.cy) return false; }
  for (const b of S.blds) { const B = BLD[b.k], g = Math.max(1, m + (B.res || 0)); if (cx < b.cx + B.w + g && cx + T.w + g > b.cx && cy < b.cy + B.h + g && cy + T.h + g > b.cy) return false; }
  for (const d of S.deps) if (cx < d.cx + 3 && cx + T.w + 1 > d.cx && cy < d.cy + 3 && cy + T.h + 1 > d.cy) return false;
  return true;
}
/* Das Rathaus der Siedlung, in der (x,y) liegt; ohne Ort das älteste. Wer keines mehr hat, gründet das nächste umsonst. */
const halls = o => S.blds.filter(b => b.o === o && b.k === 'hall' && b.done >= 1);
const hallOf = (o, x, y) => { let q = null, bd = 1e9; for (const b of S.blds) if (b.o === o && b.k === 'hall' && b.done >= 1) { if (x === undefined) return b; const d = hyp(b.x - x, b.y - y); if (d < bd) { bd = d; q = b; } } return q; };
const costOf = (o, k) => k === 'hall' && !S.blds.some(b => b.o === o && b.k === 'hall') ? {} : BLD[k].cost;
/* Geplante Gebäude des Spielers: warten der Reihe nach, bis die Rohstoffe reichen. Der Autopilot spart dafür, neue Bauern gehen immer. */
let planJetzt = null;
function planen(k, cx, cy) { S.plan = S.plan || []; if (S.plan.length >= 20 || k === 'bridge' || !canPlace(k, cx, cy, 0)) return null; const T = BLD[k], q = { id: S.id++, k, cx, cy, x: (cx + T.w / 2) * C, y: (cy + T.h / 2) * C }; S.plan.push(q); return q; }
const drachennah = (x, y) => S.dr && S.dr.st === 'raub' && hyp(S.dr.x - x, S.dr.y - y) < 800; // unter dem Drachen fängt niemand an zu bauen
function plane() {
  const q = S.plan[0]; if (drachennah(q.x, q.y) || !canPay(0, costOf(0, q.k)) || foeAt(q.x, q.y, 0, 260, 4) >= 0) return; planJetzt = q; const ok = canPlace(q.k, q.cx, q.cy, 0); let b = null;
  if (ok) { const nah = (a, b) => hyp(a.x - q.x, a.y - q.y) - hyp(b.x - q.x, b.y - q.y), L = S.peas.filter(p => p.o === 0 && !p.in); let ps = L.filter(p => !p.task).sort(nah).slice(0, 3); if (!ps.length) ps = L.filter(p => p.task && p.task.k === 'wood').sort(nah).slice(0, 2); b = build(0, q.k, q.cx, q.cy, ps); }
  planJetzt = null; S.plan.shift(); ev({ e: b ? 'planbau' : 'planweg', k: q.k, x: q.x, y: q.y });
}
/* Was der Spieler ansparen will: das nächste geplante Gebäude und wartende Ausbildungen */
function reicht(c) { const n = {}, zu = c => { for (const k in c) n[k] = (n[k] || 0) + c[k]; }; if (S.plan && S.plan[0]) zu(costOf(0, S.plan[0].k)); for (const b of S.blds) if (b.o === 0) for (const q of b.q) if (q.w) zu(UNITS[q.k] ? UNITS[q.k].cost : PEAS.cost); for (const k in c) if (n[k] && S.pl[0][k] - c[k] < n[k]) return false; return true; }
function build(o, k, cx, cy, ps) {
  const c = costOf(o, k); if (!canPlace(k, cx, cy, o)) return null; if (!canPay(o, c)) return null;
  if (S.ai[o] && (drachennah((cx + 1) * C, (cy + 1) * C) || (S.t > 100 && foeAt((cx + 1) * C, (cy + 1) * C, o, 420, 4) >= 0))) return null; pay(o, c); const b = addBld(k, o, cx, cy); cmdPeas(ps, { k: 'build', b: b.id }); return b;
}
function train(b, k, warte) { // warte: ohne Rohstoffe trotzdem anstellen, bezahlt wird bei Beginn
  if (b.done < 1 || b.q.length >= 7) return 'full';
  const T = k === 'peas' ? PEAS : UNITS[k]; if (k === 'chef' && (hero(b.o) || S.blds.some(q => q.o === b.o && q.q.some(j => j.k === k)))) return 'held'; const arm = !canPay(b.o, T.cost); if (arm && !warte) return 'res';
  if (popOf(b.o) + (T.n || 1) * (T.w || 1) > capOf(b.o)) return 'pop';
  if (arm) { b.q.push({ k, t: T.tm, left: T.n || 1, w: 1 }); return 'warte'; } pay(b.o, T.cost); b.q.push({ k, t: T.tm, left: T.n || 1 }); return '';
}
function cancel(b) { const q = b.q[b.q.length - 1]; if (!q || q.reg) return; const T = q.k === 'peas' ? PEAS : UNITS[q.k]; if (!q.w) for (const k in T.cost) S.pl[b.o][k] += Math.ceil(T.cost[k] * (q.n ? q.n / T.n : 1)); b.q.pop(); }

/* ---------- Bauern ---------- */
function cmdPeas(ps, task) {
  for (const p of ps) {
    if (p.in) p.in = 0;
    p.prev = task.k === 'build' && p.task && p.task.k !== 'move' && p.task.k !== 'build' ? p.task : task.k === 'build' ? p.prev : null;
    p.task = Object.assign({}, task); p.tm = 0; p._p = null;
  }
  if (task.k === 'move' && ps.length > 1) { const w = Math.ceil(Math.sqrt(ps.length)); ps.forEach((p, i) => { p.task.x += (i % w - (w - 1) / 2) * 18; p.task.y += ((i / w | 0) - (w - 1) / 2) * 18; }); }
}
function step(u, tx, ty, sp) { // Schritt mit Ausweichen
  const dx = tx - u.x, dy = ty - u.y, d = hyp(dx, dy); if (d < .5) return;
  const s = Math.min(d, sp * DT), nx = u.x + dx / d * s, ny = u.y + dy / d * s, here = bl(cell(u.x, u.y));
  u.d = Math.atan2(dy, dx);
  if (here || !bl(cell(nx, ny))) { u.x = nx; u.y = ny; }
  else if (!bl(cell(nx, u.y)) && Math.abs(dx) > 1) u.x += Math.sign(dx) * s;
  else if (!bl(cell(u.x, ny)) && Math.abs(dy) > 1) u.y += Math.sign(dy) * s;
  else u._p = null, u._sk = 0;
  u.x = clamp(u.x, 6, W - 6); u.y = clamp(u.y, 6, W - 6);
}
function go(u, x, y, sp) { // mit Weg um Hindernisse
  if (u._gx === undefined || hyp(u._gx - x, u._gy - y) > (u._p ? Math.max(20, hyp(x - u.x, y - u.y) * .2) : 20)) { /* fernes Ziel leicht verschoben: alten Weg behalten */ u._gx = x; u._gy = y; u._p = null; u._sk = 0; }
  if (!u._p && !(u._sk > 0)) {
    if (clear(u.x, u.y, x, y)) u._sk = 12;
    else if (budget > 0) { u._p = path(u.x, u.y, x, y); budget -= 1 + pathN / 1500; u._sk = pathN > 4000 ? 90 : 40; } else u._sk = 2 + (u.sl || 0) % 5;
  }
  u._sk--;
  if (u._p && u._p.length) { const q = u._p[0]; if (hyp(q[0] - u.x, q[1] - u.y) < 9) { u._p.shift(); if (!u._p.length) u._p = null; } step(u, q[0], q[1], sp); }
  else { u._p = null; step(u, x, y, sp); }
}
function goB(p, b, sp) { // zum Rand eines Gebäudes
  if (bdist(b, p.x, p.y) < 15) return true;
  const T = BLD[b.k], hx = T.w * C / 2 + 10, hy = T.h * C / 2 + 10; const x = clamp(p.x, b.x - hx, b.x + hx), y = clamp(p.y, b.y - hy, b.y + hy);
  go(p, x, y, sp); return false;
}
const WUCHS = 1500; // so lange braucht ein Setzling
function nachwuchs() { if (!S.nach || !S.nach.length) return; S.nach = S.nach.filter(q => { if (S.t < q[3]) return true; const c = cell(q[0], q[1]); if (S.plan && S.plan.some(p => hyp(p.x - q[0], p.y - q[1]) < BLD[p.k].w * 16 + 40)) return false; if (block[c]) return !S.blds.some(b => bdist(b, q[0], q[1]) < 40); /* wo gebaut wurde, bleibt es frei */ if (S.blds.some(b => bdist(b, q[0], q[1]) < 26)) return false; S.trees.push({ id: S.id++, x: q[0], y: q[1], w: 96, k: q[2], g: S.t }); forest[c]++; return false; }); }
function nearTree(x, y, max, busy) { let b = null, bd = max; for (const t of S.trees) { if (t.g && S.t - t.g < WUCHS) continue; const d = hyp(t.x - x, t.y - y) + (busy ? (t._n || 0) * 25 : 0); if (d < bd) { bd = d; b = t; } } return b; }
function nearDrop(p, kinds) { let b = null, bd = 1e9; for (const q of S.blds) if (q.o === p.o && q.done >= 1 && kinds.includes(q.k)) { const d = bdist(q, p.x, p.y); if (d < bd) { bd = d; b = q; } } return b; }
const inMine = b => { let n = 0; for (const p of S.peas) if (p.in === b.id) n++; return n; };
const workers = b => { let n = 0; for (const p of S.peas) if (p.task && p.task.b === b.id && p.o === b.o) n++; return n; };
const staff = b => { let n = 0; for (const p of S.peas) if (p.o === b.o && p.task && p.task.b === b.id && (p.task.k === 'mine' || p.task.k === 'farm')) n++; return n; };
function mulOf(o) { return S.ai[o] ? DIFF[S.diff].mult : 1; }

function peasant(p) {
  who = p.o;  p.px = p.x; p.py = p.y; p.w = 0;
  if (p.in) { const b = bById.get(p.in); if (!b) p.in = 0; else { if (b.k === 'mine') S.pl[p.o][b.r] += .8 * mulOf(p.o) * DT; p.x = b.x; p.y = b.y + 34; return; } }
  const T = p.task; if (!T) { p._idle = (p._idle || 0) + 1; return; } p._idle = 0;
  const sp = PEAS.sp * (forest[cell(p.x, p.y)] ? .8 : 1);
  if (T.k === 'move') { if (hyp(T.x - p.x, T.y - p.y) < 6 || (p._st = p.x === p.ox && p.y === p.oy ? (p._st || 0) + 1 : 0) > 30) p.task = null; else { p.ox = p.x; p.oy = p.y; go(p, T.x, T.y, sp); } return; }
  if (T.k === 'build') {
    const b = bById.get(T.b); if (!b || b.o !== p.o) { p.task = p.prev || null; return; }
    if (b.done >= 1) {
      const nx = S.blds.find(q => q.o === p.o && q.done < 1 && hyp(q.x - p.x, q.y - p.y) < 420);
      if (nx) { T.b = nx.id; return; }
      if (BLD[b.k].max && staff(b) < BLD[b.k].max) { p.task = { k: b.k === 'mill' ? 'farm' : 'mine', b: b.id }; return; }
      if (b.k === 'store') { const t = nearTree(p.x, p.y, 400, 1); if (t) { p.task = { k: 'wood', t: t.id }; return; } }
      p.task = p.prev || null; return;
    }
    if (S.t - (b._kt || -99) >= 20) { b._kt = S.t; b._kf = foeAt(b.x, b.y, p.o, 260, 4) >= 0; } if (b._kf) { const h = hallOf(p.o, p.x, p.y); if (h && hyp(h.x - p.x, h.y - p.y) > 170) go(p, h.x, h.y + 90, sp); return; } // mitten in der Schlacht baut niemand
    if (goB(p, b, sp)) { p.w = 2; p.d = Math.atan2(b.y - p.y, b.x - p.x); b.done += DT / BLD[b.k].tm / 2; if (b.done >= 1) { b.done = 1; if (b.k === 'post' || b.k === 'bridge') reblock(); ev({ e: 'built', o: p.o, k: b.k, x: b.x, y: b.y }); } }
    return;
  }
  if (p.c > 0 && (T.k === 'wood' || T.k === 'farm') && p.c >= 12) {
    const b = nearDrop(p, T.k === 'wood' ? ['hall', 'store'] : ['mill', 'hall']); if (!b) { p.task = null; return; }
    if (goB(p, b, sp)) { S.pl[p.o][p.ck] += p.c * mulOf(p.o); p.c = 0; }
    return;
  }
  if (T.k === 'wood') {
    let t = p._tr && p._tr.id === T.t && p._tr.w > 0 ? p._tr : S.trees.find(q => q.id === T.t);
    if (!t) { t = nearTree(p.x, p.y, 520, 1); if (!t) { p.task = null; return; } T.t = t.id; p.tm = 0; }
    if (p._tr !== t) { p._tr = t; t._n = (t._n || 0) + 1; }
    if (hyp(t.x - p.x, t.y - p.y) > 15) { go(p, t.x + ((p.id % 3) - 1) * 8, t.y + 9, sp); if (hyp(t.x - p.x, t.y - p.y) > 15) return; }
    p.w = 1; p.d = Math.atan2(t.y - p.y, t.x - p.x) || 0; p.tm += DT;
    if (p.tm > 6.5) { p.tm = 0; p.c = 12; p.ck = 'wood'; t.w -= 12; if (t.w <= 0) { forest[cell(t.x, t.y)]--; S.trees.splice(S.trees.indexOf(t), 1); (S.nach = S.nach || []).push([Math.round(t.x), Math.round(t.y), t.k, S.t + 2600 + (rnd() * 1400 | 0)]); ev({ e: 'tree', x: t.x, y: t.y }); } }
    return;
  }
  const b = bById.get(T.b); if (!b || b.o !== p.o) { p.task = null; return; }
  if (T.k === 'farm') {
    if (b.done < 1) { p.task = { k: 'build', b: b.id }; return; }
    const i = p.id % 12, a = i / 12 * 6.283, x = b.x + Math.cos(a) * 74, y = b.y + Math.sin(a) * 70 + 4;
    if (hyp(x - p.x, y - p.y) > 9) { go(p, x, y, sp); if (hyp(x - p.x, y - p.y) > 9) return; }
    p.w = 3; p.tm += DT; if (p.tm > (p.tl ? 5 : 8)) { p.tm = 0; p.c = 12; p.ck = 'food'; }
    return;
  }
  if (T.k === 'mine') {
    if (b.done < 1) { p.task = { k: 'build', b: b.id }; return; }
    if (goB(p, b, sp)) { if (inMine(b) < BLD[b.k].max) { p.in = b.id; p._p = null; } else p.task = null; }
  }
}

/* ---------- Regimenter ---------- */
function newReg(o, k, x, y, f) { const r = { id: S.id++, o, k, men: [], n0: 0, rc: 0, ax: x, ay: y, f, form: 'line', files: 0, ord: null, st: 'form', eng: 0, hold: false, fh: false, hit: -999 }; if (k === 'cav') r.ks = o ? S.diff === 'hard' : !!S.ks; /* ks: weicht Piken selbst aus */ r.cx = x; r.cy = y; S.regs.push(r); rById.set(r.id, r); return r; }
function addMan(r, x, y) { const m = { x, y, px: x, py: y, hp: UNITS[r.k].hp, sl: r.men.length, cd: 0, ld: 0, d: r.f, run: 0 }; m._r = r; r.men.push(m); r._off = null; return m; }
function spawnReg(o, k, x, y, f, n) { const r = newReg(o, k, x, y, f); n = n || UNITS[k].n; r.n0 = n; r.files = reihe(k) ? n : Math.ceil(n / 3); for (let i = 0; i < n; i++) addMan(r, x, y); offs(r); r.men.forEach((m, i) => { [m.x, m.y] = slot(r, i); m.px = m.x; m.py = m.y; }); return r; }
function offs(r) { // Plätze in der Formation: [seitlich, Tiefe, Reihe, Blickwinkel]
  const n = r.men.length, g = UNITS[r.k].gap, key = r.form + n + '/' + r.files; if (r._off && r._ok === key) return r._off;
  const a = [];
  if (r.form === 'square' && n >= 12) {
    let left = n, ring = 0; const side = Math.max(3, Math.ceil(n / 8) + 1);
    while (left > 0 && ring < 6) {
      const k = Math.max(1, side - ring * 2), h = (k - 1) / 2; const per = [];
      for (let i = 0; i < k - 1; i++) { per.push([i - h, -h, -1.57], [h, i - h, 0], [h - i, h, 1.57], [-h, h - i, 3.14]); }
      if (k === 1) per.push([0, 0, 0]);
      for (const p of per) if (left > 0) { a.push([p[0] * g, p[1] * g, 0, p[2]]); left--; }
      ring++; if (k <= 1) break;
    }
    while (left-- > 0) a.push([0, 0, 0, 0]);
  } else {
    const F = r.form === 'column' ? (ritt(r.k) ? 3 : 4) : clamp(r.files || Math.ceil(n / 3), 2, 60);
    for (let i = 0; i < n; i++) { const row = i / F | 0, inRow = Math.min(F, n - row * F); a.push([(i % F - (inRow - 1) / 2) * g, row * g, row, 0]); }
  }
  r._ok = key; r._off = a; return a;
}
function slot(r, i) {
  const o = r._off[i] || [0, 0]; if (r.form === 'square') return [r.ax + o[0], r.ay + o[1]];
  const c = Math.cos(r.f), s = Math.sin(r.f); return [r.ax - s * o[0] - c * o[1], r.ay + c * o[0] - s * o[1]];
}
function reslot(r) {
  const a = offs(r), c = Math.cos(r.f), s = Math.sin(r.f), M = r.men;
  if (r.form === 'square') { const sl = a.map((o, i) => [i, Math.atan2(o[1], o[0])]).sort((p, q) => p[1] - q[1]); const ms = M.map(m => [m, Math.atan2(m.y - r.cy, m.x - r.cx)]).sort((p, q) => p[1] - q[1]); ms.forEach((m, i) => m[0].sl = sl[i][0]); return; }
  const ms = M.map(m => ({ m, d: -(m.x * c + m.y * s), l: -m.x * s + m.y * c })).sort((p, q) => p.d - q.d);
  const F = r.form === 'column' ? (ritt(r.k) ? 3 : 4) : clamp(r.files || Math.ceil(M.length / 3), 2, 60);
  for (let i = 0; i < ms.length; i += F) ms.slice(i, i + F).sort((p, q) => p.l - q.l).forEach((e, j) => e.m.sl = i + j);
}

function setForm(r, f) { r.form = f; r._off = null; reslot(r); }
function halt(r) { r.kt = r.nx = null; r.sg = r.gd = r.dz = 0; r.back = null; r.ord = null; r.eng = 0; if (r.st === 'melee') { r.st = 'form'; r.ax = r.cx; r.ay = r.cy; reslot(r); } r.pth = null; }

function cmdMove(rs, x, y, o = {}) { // o: f (Blick), len (gezogene Breite), am (Angriffsmarsch)
  rs = rs.filter(r => r.men.length); if (!rs.length) return []; who = rs[0].o;
  let mx = 0, my = 0; rs.forEach(r => { mx += r.cx; my += r.cy; }); mx /= rs.length; my /= rs.length;
  const f = o.f !== undefined ? o.f : hyp(x - mx, y - my) > 60 ? Math.atan2(y - my, x - mx) : rs[0].f, c = Math.cos(f), s = Math.sin(f);
  const per = o.len ? rs.length : Math.min(4, Math.ceil(rs.length / (rs.length > 8 ? 3 : rs.length > 4 ? 2 : 1)));
  const rank = { pike: 0, musk: 0, cav: 1, can: 2, mage: 2, scout: 3, ork: 0, wurf: 1, wolf: 1, troll: 0, chef: 0 };
  rs = rs.slice().sort((a, b) => rs.length > 4 ? rank[a.k] - rank[b.k] : 0);
  const sp = rs.length > 1 ? Math.min(...rs.map(r => UNITS[r.k].sp)) : 0, res = [];
  for (let i = 0, row = 0; i < rs.length; i += per, row++) {
    const g = rs.slice(i, i + per).sort((a, b) => (-a.cx * s + a.cy * c) - (-b.cx * s + b.cy * c));
    if (o.len) { const w = Math.max(40, (o.len - 16 * (g.length - 1)) / g.length); g.forEach(r => { r.form = 'line'; r.files = clamp(Math.round(w / UNITS[r.k].gap) + 1, 3, Math.max(3, r.men.length)); r._off = null; }); }
    const wd = g.map(r => { const a = offs(r); let m = 0; for (const q of a) m = Math.max(m, Math.abs(q[0])); return m * 2 + 24; });
    let p = -wd.reduce((a, b) => a + b, 0) / 2;
    g.forEach((r, j) => {
      const l = p + wd[j] / 2; p += wd[j]; const [tx, ty] = freeNear(x - s * l - c * row * 80, y + c * l - s * row * 80); res.push([r, tx, ty, f]);
      if (o.dry) return;
      if (r.st === 'melee') { r.st = 'form'; r.ax = r.cx; r.ay = r.cy; }
      r.kt = r.nx = null; r.sg = r.gd = r.rl = r.dz = 0; r.back = null; r.eng = 0; r.ord = { k: o.am ? 'amove' : 'move', x: tx, y: ty, f, sp }; r.pth = path(r.ax, r.ay, tx, ty, true); reslot(r);
    });
  }
  return res;
}
/* Sturm auf einen besetzten Turm oder Wachposten. Jede Truppe sucht sich auf ihrer Seite den nächsten passenden Platz:
   Schützen nah heran (Schüsse auf die Wächter, Granaten auf die Mauer), Kanonen außer Reichweite, Pikeniere und Orks hacken das Tor auf. */
const PLATZ = { musk: [95, 185, 130], cav: [110, 170, 140], can: [330, 398, 385], pike: [30, 120, 70], ork: [30, 120, 66], troll: [30, 110, 52], wurf: [95, 165, 135], wolf: [305, 400, 340], mage: [215, 290, 250], chef: [30, 110, 52] };
function cmdSiege(rs, b) {
  rs = rs.filter(r => r.men.length && PLATZ[r.k]); if (!rs.length) return false; const o = rs[0].o; let ok = false; const taken = [];
  const D = dists(rs[0].cx, rs[0].cy, o), q = Math.ceil(400 / C), cx = b.x / C | 0, cy = b.y / C | 0, L = [];
  for (let j = -q; j <= q; j++) for (let i = -q; i <= q; i++) { const x = cx + i, y = cy + j; if (x < 1 || y < 1 || x >= N - 1 || y >= N - 1 || D[y * N + x] < 0) continue; const X = x * C + 16, Y = y * C + 16, d = hyp(X - b.x, Y - b.y); if (d > 400) continue; let v = 0; for (let t = 1; t < 12; t++) if (terr[cell(X + (b.x - X) * t / 12, Y + (b.y - Y) * t / 12)] === 3) v = 420; L.push([X, Y, d, D[y * N + x] * C * .8 + v]); }
  for (const r of rs.sort((a, c) => PLATZ[a.k][2] - PLATZ[c.k][2])) {
    const [a, c, m] = PLATZ[r.k]; let best = null, bd = 1e9; for (const p of L) { if (p[2] < a || p[2] > c) continue; let v = p[3] + Math.abs(p[2] - m) * 1.5; for (const t of taken) { const d = hyp(t[0] - p[0], t[1] - p[1]); if (d < 100) v += (100 - d) * 4; } if (v < bd) { bd = v; best = p; } }
    if (!best) continue; ok = true; taken.push(best); const nx = r.ord && r.ord.k === 'amove' ? [r.ord.x, r.ord.y] : r.nx; halt(r); r.nx = nx || null; r.sg = b.id; r.ap = [best[0], best[1]]; r.pth = path(r.ax, r.ay, best[0], best[1], true);
  } return ok;
}
const siegers = b => { let n = 0; for (const r of S.regs) if (r.sg === b.id && r.men.length && hyp(r.cx - b.x, r.cy - b.y) < 430) n++; return n; };
function mauer(b, d, by) { // Schaden an der Mauer; ist sie weg, ist der Durchgang frei und die übrigen Wächter kommen heraus
  b.hp = (b.hp === undefined ? 1 : b.hp) - d / BLD[b.k].wall; b.ht = S.t; if (b.hp > 0) return false;
  grudge(b.o, by); ev({ e: 'bruch', o: b.o, by, k: b.k, id: b.id, x: b.x, y: b.y, gar: b.gar }); rmBld(b); return true;
}
function waechter(b, by) { b.gar--; b.ht = S.t; S.pl[b.o].lost++; S.pl[by].kills++; grudge(b.o, by); if (b.gar > 0) return false; b.tg = 0; b._t = null; ev({ e: 'leer', o: b.o, by, k: b.k, x: b.x, y: b.y }); return true; }
const DECKUNG = .16; // Anteil der Treffer, der durch die Schießscharten geht
function sturm(r, b) { // Schüsse und Granaten einer Kompanie am Tor
  const U = UNITS[r.k], a = Math.atan2(b.y - r.cy, b.x - r.cx), df = Math.abs(angd(r.f, a)); if (df > .08) turn(r, a); if (df > .6 || S.t % 5 !== r.id % 5 || r.fh) return;
  const d = hyp(b.x - r.cx, b.y - r.cy); let n = 0;
  for (const m of r.men) { if (hyp(b.x - m.x, b.y - m.y) < 230) n++; if (m.ld > 0 || S.pl[r.o].iron < 1 || rnd() < .5) continue; m.ld = U.load * (.9 + rnd() * .2); m.d = m.sa = a; m.sh = 8; S.pl[r.o].iron -= .12; const h = rnd() < clamp(.74 - .58 * d / UNITS.musk.range, .1, .74) * DECKUNG * (r.k === 'cav' ? .65 : 1) * (b.gar < 5 ? 2.2 : 1) * weak(r.o); /* die letzten Wächter decken nicht mehr alle Scharten */ ev({ e: 'shot', x: m.x, y: m.y, tx: b.x + (rnd() - .5) * 50, ty: b.y, a, h }); if (h && waechter(b, r.o)) return; }
  if ((r.k === 'musk' || r.k === 'cav') && n && d < 215) { if (rnd() < n / 60) { const m = r.men[rnd() * r.men.length | 0]; ev({ e: 'gran', x: m.x, y: m.y, tx: b.x + (rnd() - .5) * 56, ty: b.y + 14 }); } mauer(b, n / (r.k === 'cav' ? 20 * 95 : 36 * 60) * .25 * weak(r.o), r.o); } // volle Kompanie: 60 Sekunden, Reiter 95
}
function haue(r, b) { // Orks hacken das Tor auf: eine volle Schar in 75 Sekunden, zwei Trolle in gut 20
  const a = Math.atan2(b.y - r.cy, b.x - r.cx); if (Math.abs(angd(r.f, a)) > .08) turn(r, a); if (S.t % 5 !== r.id % 5) return;
  let n = 0; for (const m of r.men) if (hyp(b.x - m.x, b.y - m.y) < 175) { n++; if (rnd() < (reihe(r.k) ? .14 : .2)) { m.at = 6; m.d = Math.atan2(b.y - m.y, b.x - m.x); } } if (!n) return;
  if (reihe(r.k) ? rnd() < .25 : rnd() < .2) ev({ e: reihe(r.k) ? 'wucht' : 'clash', x: b.x + (rnd() - .5) * 60, y: b.y + (r.cy > b.y ? 18 : -14) });
  mauer(b, n * (r.k === 'chef' ? 1 / 22 : r.k === 'troll' ? 1 / 44 : r.k === 'pike' ? 1 / 36 / 80 : 1 / 48 / 75) * .25 * weak(r.o), r.o);
}
/* Lohnt der Weg zu diesem Feind, oder steht er hinter Tor und Berg? */
function wayOk(r, q) {
  if (clear(r.cx, r.cy, q.cx, q.cy)) return true; if (r._no === q.id && r._nt > S.t) return false; const p = path(r.cx, r.cy, q.cx, q.cy), d = hyp(q.cx - r.cx, q.cy - r.cy); let l = 0, x = r.cx, y = r.cy; for (const [a, b] of p) { l += hyp(a - x, b - y); x = a; y = b; }
  if (l < d * 2.2 + 200 && hyp(x - q.cx, y - q.cy) < 120) return true; r._no = q.id; r._nt = S.t + 120; return false;
}
/* Führt der kurze Weg durch einen fremden Posten? Dann diesen liefern, sonst null */
function umweg(r, x, y) {
  const w0 = who, L = p => { let l = 0, a = r.cx, b = r.cy; for (const [c, d] of p) { l += hyp(c - a, d - b); a = c; b = d; } return l; }; who = r.o; const p = path(r.cx, r.cy, x, y), e = p[p.length - 1], zu = hyp(e[0] - x, e[1] - y) > 90; ghost = true; const q = path(r.cx, r.cy, x, y); ghost = false; let hit = null;
  if (zu || L(p) > L(q) * 1.4 + 150) { let a = r.cx, b = r.cy; for (const [c, d] of q) { const n = Math.ceil(hyp(c - a, d - b) / 12); for (let i = 1; i <= n && !hit; i++) { const k = cell(a + (c - a) * i / n, b + (d - b) * i / n); if (block[k] >= 10 && block[k] !== 10 + r.o) hit = S.blds.find(t => t.k === 'post' && t.o !== r.o && t.done >= 1 && (t.wall.includes(k) || (k % N >= t.cx && k % N < t.cx + 2 && (k / N | 0) >= t.cy && (k / N | 0) < t.cy + 2))); } a = c; b = d; } }
  who = w0; return hit || null;
}
/* Musketiere als Besatzung in einen Turm schicken */
function cmdGarrison(rs, b) { for (const r of rs) if (schuetze(r.k)) { cmdMove([r], b.x, b.y + 48, {}); r.gd = b.id; } }
const garCap = b => BLD[b.k].gar || 0;
const guardOf = b => S.blds.find(t => t !== b && t.o === b.o && t.gar > 0 && hyp(t.x - b.x, t.y - b.y) < 300);
const capMax = b => b.k === 'hall' ? 20 : 8;
function cmdAttack(rs, e) { for (const r of rs) { r.kt = r.nx = null; r.sg = r.gd = r.rl = r.dz = 0; r.back = null; r.ord = { k: 'attack', id: e.id }; r.eng = e.id; r.pth = null; if (r.st === 'melee') { r.st = 'form'; r.ax = r.cx; r.ay = r.cy; } } }
/* Dezimierte Kompanien füllen sich auf: die kleinere gibt Leute an die größere ab, bei Gleichstand entscheidet der Zufall */
function fillUp() {
  const ok = r => r.k !== 'scout' && r.st === 'form' && !r.rc && !r.gd && r.men.length && r.men.length < UNITS[r.k].n;
  const same = (a, b) => (a.sg || 0) === (b.sg || 0) && (!a.ord && !b.ord || (a.ord && b.ord && a.ord.x !== undefined && b.ord.x !== undefined && hyp(a.ord.x - b.ord.x, a.ord.y - b.ord.y) < 280)); // nicht mitten aus einem anderen Marsch heraus
  const L = S.regs.filter(ok).sort((a, b) => a.men.length - b.men.length);
  for (let s of L) {
    if (!ok(s)) continue; let t = null, bd = 240; for (const q of L) if (q !== s && q.o === s.o && q.k === s.k && ok(q) && q.men.length >= s.men.length && same(s, q)) { const d = hyp(q.cx - s.cx, q.cy - s.cy); if (d < bd) { bd = d; t = q; } } if (!t) continue;
    if (t.men.length === s.men.length && rnd() < .5) [s, t] = [t, s];
    const n = UNITS[t.k].n; while (s.men.length && t.men.length < n) { const m = s.men.pop(); m._r = t; m.fd = 0; t.men.push(m); }
    t.n0 = n; t._off = s._off = null; reslot(t); if (s.men.length) reslot(s); ev({ e: 'fill', o: t.o, from: s.id, to: t.id, gone: !s.men.length, x: t.cx, y: t.cy });
  }
}

function edge(r, e, max) { if (hyp(r.cx - e.cx, r.cy - e.cy) > max + 260) return 1e9; let b = 1e9; for (const m of e.men) { const d = hyp(m.x - r.cx, m.y - r.cy); if (d < b) b = d; } return b; }
function nearReg(r, max) { let b = null, bd = max; for (const e of S.regs) if (feind(e.o, r.o) && e.men.length) { const d = edge(r, e, bd); if (d < bd) { bd = d; b = e; } } if (b) b._ed = bd; return b; }
function nearMan(x, y, o, max) { // nächster Feind von o
  let b = null, bd = max; const r = Math.ceil(max / 40), cx = x / 40 | 0, cy = y / 40 | 0;
  for (let f = 0; f < NP; f++) { if (!feind(f, o)) continue; const G = grid[f]; for (let j = Math.max(0, cy - r); j <= Math.min(GN - 1, cy + r); j++) for (let i = Math.max(0, cx - r); i <= Math.min(GN - 1, cx + r); i++) for (const m of G[j * GN + i]) { if (m.hp <= 0) continue; const d = hyp(m.x - x, m.y - y); if (d < bd) { bd = d; b = m; } } }
  return b;
}
/* Welcher Feind von o steht mit mindestens lim Leuten hier? (-1: keiner) */
const foeAt = (x, y, o, max, lim) => { let q = -1, n = 0; for (let f = 0; f < NP; f++) if (feind(f, o)) { const c = men4(x, y, f, max, 99); if (c >= lim && c > n) { n = c; q = f; } } return q; };
const men4 = (x, y, o, max, lim) => { let n = 0; const G = grid[o], r = Math.ceil(max / 40), cx = x / 40 | 0, cy = y / 40 | 0; for (let j = Math.max(0, cy - r); j <= Math.min(GN - 1, cy + r); j++) for (let i = Math.max(0, cx - r); i <= Math.min(GN - 1, cx + r); i++) for (const m of G[j * GN + i]) if (!m._r.sc && hyp(m.x - x, m.y - y) < max && ++n >= lim) return n; return n; };

const weak = o => (S.pl[o].food > 0 ? 1 : .7) * (S.pl[o].np ? .7 : 1);
function hurt(m, dmg, by, flank, ko = by ? by.o : -1) {
  if (m.hp <= 0) return; const r = m._r; if (S._H && S._H.length && !held(r.k)) { if (by && !held(by.k) && beimHeld(by.o, by.cx, by.cy)) dmg *= AURA.d; if (beimHeld(r.o, m.x, m.y)) dmg *= AURA.s; } m.hp -= dmg; r.hit = S.t; r.hb = ko;
  if (r.st === 'form' && !r.eng && !r.hold && !r.ord && !schuetze(r.k) && r.k !== 'can' && r.k !== 'mage' && by && !r.kt) r.eng = by.id;
  if (m.hp > 0) return;
  r.men.splice(r.men.indexOf(m), 1); r._ds = 1; S.pl[r.o].lost++; if (ko >= 0) S.pl[ko].kills++;
  ev({ e: 'die', x: m.x, y: m.y, d: m.d, o: r.o, k: r.k }); if (held(r.k)) ev({ e: 'heldtot', x: m.x, y: m.y, o: r.o, k: r.k, id: r.id, by: ko });
}
function shoot(m, r) {
  const U = UNITS[r.k], e = rById.get(m.ft); m.ld = U.load * (.9 + rnd() * .2); S.pl[r.o].iron = Math.max(0, S.pl[r.o].iron - .12);
  if (!e || !e.men.length) return;
  let t = null, bd = 1e9; for (let i = 0; i < 4; i++) { const q = e.men[rnd() * e.men.length | 0], d = hyp(q.x - m.x, q.y - m.y); if (d < bd) { bd = d; t = q; } }
  const a = Math.atan2(t.y - m.y, t.x - m.x); m.sa = a; m.sh = r.k === 'cav' ? 10 : 8; if (r.k !== 'cav' || !r.mv) m.d = a;
  let p = clamp(.74 - .58 * bd / UNITS.musk.range, .08, .74) * (r.k === 'cav' && r.mv ? .85 : 1); if (ritt(e.k)) p *= e.mv ? .7 : 1.4; if (e.k === 'troll' || e.k === 'chef') p = Math.min(.95, p * 1.6); /* reitende Ziele sind schwer zu treffen, stehende leicht */ if (forest[cell(t.x, t.y)]) p *= .5; if (e.form !== 'line' && e.st !== 'melee') p = Math.min(.75, p * 1.25);
  const h = bd < U.range * 1.25 && rnd() < p; ev({ e: 'shot', x: m.x, y: m.y, tx: t.x, ty: t.y, a, h, sp: r.k === 'wurf' ? 1 : undefined });
  if (h) hurt(t, (70 + rnd() * 50) * (e.k === 'chef' ? .5 : 1), r, e.form !== 'square' && Math.abs(angd(e.f, a)) < 1.1);
}
function strike(m, r, t) {
  const U = UNITS[r.k], e = t._r, a = Math.atan2(t.y - m.y, t.x - m.x); m.cd = U.cd * (.85 + rnd() * .3); m.d = a; m.at = 6;
  const back = e.form !== 'square' && Math.abs(angd(t.d, a)) < 1.05;
  let d = U.dmg * (.7 + rnd() * .6) * weak(r.o); // hungrige und unbezahlte Truppen kämpfen schwächer
  if (r.k === 'pike') d *= ritt(e.k) ? 2.8 : e.k === 'troll' || e.k === 'chef' ? 1.5 : 1; if (r.k === 'wolf' && e.k === 'cav') d *= 1.5;
  if (r.k === 'troll' || r.k === 'chef') { // Keulenschlag trifft alles im Umkreis, die Axt des Häuptlings noch mehr
    const L = [], ch = r.k === 'chef'; for (const q of e.men) if (q !== t && hyp(q.x - t.x, q.y - t.y) < (ch ? 27 : 21)) L.push(q); for (const q of L.slice(0, ch ? 7 : 5)) hurt(q, d * .8, r); ev({ e: 'wucht', x: t.x, y: t.y });
  }
  if (ritt(r.k) && m.run > 1.2) {
    if (e.k === 'pike' && !back) { hurt(m, 45, e); m.run = 0; ev({ e: 'clash', x: m.x, y: m.y }); return; }
    d *= e.form === 'square' ? 1 : 2.2;
  }
  if (e.form === 'square' && ritt(r.k)) d *= .45; if (r.form === 'square' && ritt(e.k)) d *= 2.6;
  m.run = 0; if (back) d *= 1.6; hurt(t, d, r, back); if (rnd() < .25) ev({ e: 'clash', x: m.x, y: m.y });
}

function moveAnchor(r, x, y, sp, face) {
  const d = hyp(x - r.ax, y - r.ay), U = UNITS[r.k]; if (d > 1) turn(r, face !== undefined ? face : Math.atan2(y - r.ay, x - r.ax));
  const lag = r._lag || 0; let v = sp * (lag > 46 ? .15 : lag > 26 ? .55 : .94) * (r.form === 'square' ? .5 : r.form === 'column' ? 1.12 : 1); if (forest[cell(r.ax, r.ay)]) v *= r.k === 'cav' ? .5 : r.k === 'wolf' ? .85 : .75;
  const s = Math.min(d, v * DT); if (d > 0) { r.ax += (x - r.ax) / d * s; r.ay += (y - r.ay) / d * s; } r.mv = 1; return d - s < 1.5;
}
function turn(r, f) { const d = angd(r.f, f); if (Math.abs(d) > 1.75 && r.form !== 'square') { r.f = f; reslot(r); } else r.f += clamp(d, -1.5 * DT, 1.5 * DT); }

/* Reiter schießen vom Pferd: ran bis auf kurze Distanz, nie hinein. Ohne Eisen für Kugeln bleibt nur der Säbel. */
const gun = r => schuetze(r.k) || r.k === 'can' || r.k === 'mage' || (r.k === 'cav' && S.pl[r.o].iron > 1);
function fallBack(r, q) { const a = Math.atan2(r.cy - q.cy, r.cx - q.cx); for (const e of [0, .5, -.5, 1, -1, 1.5, -1.5]) { const x = r.cx + Math.cos(a + e) * 150, y = r.cy + Math.sin(a + e) * 150; if (x < 50 || y < 50 || x > W - 50 || y > W - 50 || bl(cell(x, y)) || bl(cell((x + r.cx) / 2, (y + r.cy) / 2))) continue; r.kt = [x, y]; r.pth = null; if (r.st === 'melee') { r.st = 'form'; reslot(r); } r.ax = r.cx; r.ay = r.cy; return; } }
function regiment(r) {
  who = r.o; const M = r.men, n = M.length, U = UNITS[r.k]; if (!n) return;
  let x = 0, y = 0; for (const m of M) { x += m.x; y += m.y; } r.cx = x / n; r.cy = y / n; r.mv = 0;
  if (r._ds && S.t % 10 === r.id % 10) { r._ds = 0; r._off = null; reslot(r); } offs(r);
  const slow = S.t % 10 === r.id % 10;
  if (r.gd && !r.rc && r.st === 'form') {
    const b = bById.get(r.gd); if (!b || b.o !== r.o || b.done < 1) r.gd = 0;
    else if (bdist(b, r.cx, r.cy) < 50) { while (M.length && b.gar < garCap(b)) { const m = M.pop(); m.hp = 0; b.gar++; } r.n0 = M.length; r.gd = 0; r._off = null; if (M.length) reslot(r); else return; }
    else if (!r.ord && slow) { const g = r.gd; cmdMove([r], b.x, b.y + 48, {}); r.gd = g; }
  }
  let e = r.eng ? rById.get(r.eng) : null;
  if (r.eng && (!e || !e.men.length)) { r.eng = 0; e = null; if (r.ord && r.ord.k === 'attack') r.ord = null; }
  if (r.st === 'melee') {
    r.ax = r.cx; r.ay = r.cy;
    if (slow && (!e || edge(r, e, 320) > 300)) {
      const o = nearReg(r, 110); if (o) r.eng = o.id; else { r.st = 'form'; r.eng = 0; r.f = e ? Math.atan2(e.cy - r.cy, e.cx - r.cx) : r.f; reslot(r); if (r.ord && r.ord.k === 'attack') r.ord = null; if (r.ord) r.pth = path(r.ax, r.ay, r.ord.x, r.ord.y, true); }
    }
    return;
  }
  if (r.ks && r.k === 'cav' && !r.kt && !r.hold && gun(r) && (!r.ord || r.ord.k !== 'move') && S.t % 5 === r.id % 5) { let q = null, bd = 95; for (const f of S.regs) if (feind(f.o, r.o) && (f.k === 'pike' || f.k === 'ork' || f.k === 'troll') && f.men.length) { const d = edge(r, f, bd); if (d < bd) { bd = d; q = f; } } if (q) fallBack(r, q); }
  if (r.kt) { if (moveAnchor(r, r.kt[0], r.kt[1], U.sp * 1.05)) { r.kt = null; if (r.ord && r.ord.x !== undefined) r.pth = path(r.ax, r.ay, r.ord.x, r.ord.y, true); } salvo(r, e); return; }
  if (r.nx && !r.sg && !r.ord && !r.eng && S.t % 20 === r.id % 20 && !S.blds.some(b => feind(b.o, r.o) && b.k === 'post' && hyp(b.x - r.cx, b.y - r.cy) < 170)) { const q = r.nx; cmdMove([r], q[0], q[1], { am: true }); } // Tor genommen: weiter zum alten Ziel
  if (r.sg) {
    const b = bById.get(r.sg);
    if (!b || b.o === r.o) { r.sg = 0; if (r.nx) { cmdMove([r], r.nx[0], r.nx[1], { am: true }); return; } } // Tor ist weg: weiter zum alten Ziel
    else if (!(b.gar > 0)) { r.sg = 0; if (r.k !== 'can') { const nx = r.nx; cmdMove([r], b.x, b.y + BLD[b.k].h * 16 + 16, { am: true }); r.nx = nx; return; } } // Wächter tot: einnehmen
    else {
      if (slow && !e && r.k !== 'can') { const q = nearReg(r, gun(r) ? 130 : 240); if (q && q.k !== 'scout' && wayOk(r, q)) { r.eng = q.id; e = q; } }
      if (!e) {
        const A = r.ap || [r.cx, r.cy]; if (hyp(A[0] - r.ax, A[1] - r.ay) > 14) { if (!r.pth || !r.pth.length) r.pth = path(r.ax, r.ay, A[0], A[1], true); const p = r.pth[0]; if (p && moveAnchor(r, p[0], p[1], U.sp)) r.pth.shift(); if (r.k === 'cav') salvo(r, null); else if (r.k === 'can') cannon(r, null); }
        else if (r.k === 'can') cannon(r, null); else if (r.k === 'mage') zauber(r, null); else if (r.k === 'ork' || r.k === 'pike' || r.k === 'troll' || r.k === 'chef') haue(r, b); else if (!gun(r)) turn(r, Math.atan2(b.y - r.cy, b.x - r.cx)); else sturm(r, b);
        return;
      }
    }
  }
  const O = r.ord;
  if (slow && !e && (!O || O.k === 'amove') && !r.hold) {
    const q = nearReg(r, O ? (r.k === 'musk' || r.k === 'can' || r.k === 'mage' ? U.range * .85 : 230) : gun(r) ? 0 : 150); if (q && (gun(r) && !O || wayOk(r, q))) { r.eng = q.id; e = q; }
  }
  if (e) {
    if (slow || r._d === undefined || r._di !== e.id) { r._d = edge(r, e, 1500); if (r._d > 1e8) r._d = hyp(r.cx - e.cx, r.cy - e.cy); r._di = e.id; }
    if (!gun(r) && r._d < (ritt(r.k) ? 130 : 78)) { r.st = 'melee'; if (!gun(e) && e.st === 'form') { e.st = 'melee'; e.eng = r.id; } return; }
    if (!gun(r) || r._d > U.range * .82) {
      if (O && O.k !== 'attack' && r._d > 420) { r.eng = 0; r.pth = path(r.ax, r.ay, O.x, O.y, true); return; }
      if (!r.pth || !r.pth.length || S.t % 40 === r.id % 40) r.pth = path(r.ax, r.ay, e.cx, e.cy, false);
      const p = r.pth[0]; if (p && moveAnchor(r, p[0], p[1], U.sp * (ritt(r.k) ? 1.1 : 1.05))) r.pth.shift();
    }
  } else if (O && O.k !== 'attack') {
    const p = r.pth && r.pth[0];
    if (p) { const last = r.pth.length === 1, near = last && hyp(p[0] - r.ax, p[1] - r.ay) < 50; if (moveAnchor(r, p[0], p[1], O.sp || U.sp, near ? O.f : undefined)) r.pth.shift(); }
    else { const d = angd(r.f, O.f); if (Math.abs(d) < .03) { r.f = O.f; r.ord = null; } else turn(r, O.f); }
  }
  salvo(r, e);
}
/* Kanonen: weit, langsam, wehrlos im Nahkampf. Gegen Truppen Flächentreffer, gegen Türme fällt die Besatzung. */
function cannon(r, e) {
  if (r.mv) { for (const m of r.men) m.ld = Math.max(m.ld, 1.5); return; } if (S.t % 5 !== r.id % 5) return;
  const U = UNITS.can; let b = r.sg ? bById.get(r.sg) : null, q = null; if (b && hyp(b.x - r.cx, b.y - r.cy) > U.range + 40) b = null;
  if (!b) { q = e && r._d < U.range ? e : nearReg(r, U.range); if (q && q.k === 'scout') q = null; if (!q) { let bd = U.range; for (const t of S.blds) if (feind(t.o, r.o) && t.gar > 0 && t.done >= 1) { const d = hyp(t.x - r.cx, t.y - r.cy); if (d < bd) { bd = d; b = t; } } } }
  r.ft = q ? q.id : 0; if (!q && !b) return; const tx = q ? q.cx : b.x, ty = q ? q.cy : b.y, a = Math.atan2(ty - r.cy, tx - r.cx), df = Math.abs(angd(r.f, a)); if (df > .08) { turn(r, a); r.f += clamp(angd(r.f, a), -.2, .2); } if (df > .4 || (r.fh && !r.sv)) return;
  for (const m of r.men) if (m.ld <= 0 && S.pl[r.o].iron > 2 && rnd() < .5) {
    m.ld = U.load * (.9 + rnd() * .2); m.sh = 9; m.sa = m.d = a; S.pl[r.o].iron -= 2;
    if (q) { if (!q.men.length) return; const t = q.men[rnd() * q.men.length | 0], d = hyp(t.x - m.x, t.y - m.y), s = 6 + d * .06, x = t.x + (rnd() - .5) * 2 * s, y = t.y + (rnd() - .5) * 2 * s; ev({ e: 'boom', x: m.x, y: m.y, tx: x, ty: y, a }); blast(x, y, r); }
    else { ev({ e: 'boom', x: m.x, y: m.y, tx: b.x + (rnd() - .5) * 40, ty: b.y, a, b: 1 }); if (rnd() < .75) { if (b.gar > 1 && rnd() < .3 && waechter(b, r.o)) return; if (mauer(b, 1 / 25, r.o)) return; } }
  } r.sv = false;
}
/* Zauberer: ein Kugelblitz trifft alles im Umkreis des Ziels. Im Nahkampf hat er dafür keine Zeit. */
function zauber(r, e) {
  const m = r.men[0], U = UNITS.mage; if (!m || m.ld > 0 || S.t % 5 !== r.id % 5 || (r.fh && !r.sv) || (m._t && m._t.hp > 0 && hyp(m._t.x - m.x, m._t.y - m.y) < 24)) return; let b = r.sg ? bById.get(r.sg) : null, q = null; if (b && hyp(b.x - r.cx, b.y - r.cy) > U.range + 20) b = null;
  if (!b) { q = e && r._d < U.range ? e : nearReg(r, U.range); if (q && (q.k === 'scout' || (r.mv && !r.eng))) q = null; if (!q) return; }
  let x, y; if (b) { x = b.x; y = b.y; } else { // die dichteste Stelle suchen
    let bn = -1; for (let i = 0; i < 6; i++) { const t = q.men[rnd() * q.men.length | 0]; if (hyp(t.x - m.x, t.y - m.y) > U.range + 30) continue; let n = 0; for (const c of q.men) if (hyp(c.x - t.x, c.y - t.y) < 38) n++; if (n > bn) { bn = n; x = t.x; y = t.y; } } if (bn < 0) return; }
  const a = Math.atan2(y - m.y, x - m.x); turn(r, a); m.d = m.sa = a; m.sh = 12; m.ld = U.load * (.9 + rnd() * .2); r.sv = false; ev({ e: 'blitz', x: m.x, y: m.y, tx: x, ty: y, b: b ? 1 : 0 });
  if (b) { if (rnd() < .55 && waechter(b, r.o)) return; mauer(b, 1 / 16, r.o); return; }
  const L = []; for (let f = 0; f < NP; f++) if (feind(f, r.o)) for (let j = Math.max(0, (y - 44) / 40 | 0); j <= Math.min(GN - 1, (y + 44) / 40 | 0); j++) for (let i = Math.max(0, (x - 44) / 40 | 0); i <= Math.min(GN - 1, (x + 44) / 40 | 0); i++) for (const c of grid[f][j * GN + i]) { const d = hyp(c.x - x, c.y - y); if (c.hp > 0 && d < 44) L.push([d, c]); }
  L.sort((p, q) => p[0] - q[0]); for (const [d, c] of L.slice(0, 18)) hurt(c, (155 - d * 1.4) * (.85 + rnd() * .3) * (reihe(c._r.k) ? 1.7 : 1), r);
}
function blast(x, y, r) { const L = []; for (let f = 0; f < NP; f++) if (f !== r.o) for (let j = Math.max(0, (y - 17) / 40 | 0); j <= Math.min(GN - 1, (y + 17) / 40 | 0); j++) for (let i = Math.max(0, (x - 17) / 40 | 0); i <= Math.min(GN - 1, (x + 17) / 40 | 0); i++) for (const m of grid[f][j * GN + i]) if (m.hp > 0 && hyp(m.x - x, m.y - y) < 17) L.push(m); for (const m of L) hurt(m, (85 + rnd() * 60) * (m._r.k === 'troll' || m._r.k === 'chef' ? 3 : 1), r); }
function salvo(r, e) { // Musketiere schießen im Stehen, Reiter auch im Reiten und nach hinten
  if (r.k === 'can') return cannon(r, e); if (r.k === 'mage') return zauber(r, e); const M = r.men, n = M.length, U = UNITS[r.k], cav = r.k === 'cav', O = r.ord;
  if (gun(r) && (cav || !r.mv) && S.t % 5 === r.id % 5) {
    const q = e && r._d < U.range ? e : nearReg(r, U.range); r.ft = q ? q.id : 0;
    if (q) {
      const a = Math.atan2(q.cy - r.cy, q.cx - r.cx), df = Math.abs(angd(r.f, a)); if (!r.mv && df > .3 && r.form !== 'square' && !O) turn(r, a), r.f += clamp(angd(r.f, a), -.3, .3) * .6;
      if (!r.mv && e && df > .1) turn(r, a);
      if ((!r.fh || r.sv) && S.pl[r.o].iron > 1 && (cav || df < .75 || r.form === 'square')) {
        const rd = M.filter(m => m.ld <= 0 && !m.fd && r._off[m.sl] && (cav || r._off[m.sl][2] < 3) && (cav || r.form !== 'square' || Math.abs(angd(r._off[m.sl][3], a)) < .95));
        if (rd.length >= Math.max(1, (r.form === 'square' ? .12 : r.sv ? .3 : .55) * Math.min(n, r.form === 'column' ? 12 : n))) { for (const m of rd) { m.fd = 1 + (rnd() * 11 | 0); m.ft = q.id; } r.sv = false; ev({ e: 'volley', o: r.o, x: r.cx, y: r.cy, n: rd.length }); }
      }
    } else r.sv = false;
  }
}
function soldiers(r) {
  who = r.o;
  const M = r.men.slice(), U = UNITS[r.k], foe = r.o; let lag = 0;
  for (let i = 0; i < M.length; i++) {
    const m = M[i]; if (m.hp <= 0) continue; m.px = m.x; m.py = m.y; if (m.cd > 0) m.cd -= DT; if (m.at > 0) m.at--; if (m.sh > 0) m.sh--;
    const fr = forest[cell(m.x, m.y)] ? (r.k === 'cav' ? .55 : r.k === 'wolf' ? .85 : .78) : 1;
    if (m.ld > 0) m.ld -= DT * (r.k !== 'cav' && r.mv || r.st === 'melee' ? (r.k === 'can' ? 0 : .4) : 1) * weak(r.o) * (S._H && S._H.length && beimHeld(r.o, r.cx, r.cy) ? AURA.l : 1);
    if (m.fd > 0) { if (--m.fd === 0) shoot(m, r); if (!(r.k === 'cav' && r.mv)) continue; }
    const mel = r.st === 'melee';
    if ((S.t + i) % 7 === 0 || (m._t && (m._t.hp <= 0 || m._t._r.o === r.o))) m._t = nearMan(m.x, m.y, foe, mel ? 170 : schuetze(r.k) ? 18 : r.mv ? 24 : 38);
    const t = r.k === 'scout' && m._t && m._t._r.k === 'scout' ? null : m._t; // Späher gehen einander aus dem Weg, statt sich festzuhalten
    if (t && t.hp > 0) {
      const d = hyp(t.x - m.x, t.y - m.y);
      if (d < U.reach) { if (m.cd <= 0) strike(m, r, t); else m.d = Math.atan2(t.y - m.y, t.x - m.x); push(m, r.o); continue; }
      if (mel) { const v = U.sp * (ritt(r.k) ? 1.25 : 1.15) * fr; step(m, t.x, t.y, v); if (ritt(r.k)) m.run += DT; push(m, r.o); continue; }
    }
    if (mel) { const e = rById.get(r.eng); if (e) { go(m, e.cx, e.cy, U.sp * 1.15 * fr); if (ritt(r.k)) m.run += DT; push(m, r.o); } continue; }
    let [sx, sy] = slot(r, m.sl), d = hyp(sx - m.x, sy - m.y); lag += d;

    if (d > 1.2) { const v = Math.min(U.sp * 1.4 * fr, Math.max(U.sp * .5, d * 2.6)); if (d > 40) go(m, sx, sy, v); else { step(m, sx, sy, v); } if (ritt(r.k)) m.run = r.mv ? Math.min(3, m.run + DT) : 0; }
    if (d < 5) { const f = r.form === 'square' && r._off[m.sl] ? r._off[m.sl][3] : r.f; if (!r.mv || d < 3) m.d = f; if (!r.mv) m.run = 0; }
  }
  r._lag = lag / Math.max(1, M.length);
}
function push(m) { // Gedränge
  const g = reihe(m._r.k) ? 18 : ritt(m._r.k) ? 13 : 9, x0 = clamp((m.x - g) / 40 | 0, 0, GN - 1), x1 = clamp((m.x + g) / 40 | 0, 0, GN - 1), y0 = clamp((m.y - g) / 40 | 0, 0, GN - 1), y1 = clamp((m.y + g) / 40 | 0, 0, GN - 1);
  for (let o = 0; o < NP; o++) for (let cy = y0; cy <= y1; cy++) for (let cx = x0; cx <= x1; cx++) for (const q of grid[o][cy * GN + cx]) {
    if (q === m || q.hp <= 0) continue; const dx = m.x - q.x, dy = m.y - q.y, d = hyp(dx, dy);
    if (d < g && d > .01) { const nx = m.x + dx / d * (g - d) * .3, ny = m.y + dy / d * (g - d) * .3; if (!bl(cell(nx, ny))) { m.x = nx; m.y = ny; } }
  }
}

/* ---------- Gebäude, Eroberung, Sicht ---------- */
function freeRally(b) {
  const z = NP > 2 ? [W / 2, W / 2] : S.base[1 - b.o];
  const bx = b.rally ? b.rally.x : b.x + (z[0] > b.x ? 40 : -40), by = b.rally ? b.rally.y : b.y + (z[1] > b.y ? 150 : -150), f = Math.atan2(z[1] - by, z[0] - bx), c = Math.cos(f), s = Math.sin(f);
  for (let k = 0; k < 40; k++) { const row = k / 5 | 0, l = ((k % 5) % 2 ? 1 : -1) * Math.ceil((k % 5) / 2) * 180, x = bx - s * l - c * row * 75, y = by + c * l - s * row * 75; if (x < 60 || y < 60 || x > W - 60 || y > W - 60 || block[cell(x, y)]) continue; if (!S.regs.some(r => r.o === b.o && hyp((r.ord && r.ord.x || r.ax) - x, (r.ord && r.ord.y || r.ay) - y) < 70)) return [x, y, f]; }
  return [bx, by, f];
}
const PAUSE = 90 * HZ, DORF = 950; // übernommene Gebäude bilden erst nach 90 s wieder aus · Umkreis eines Dorfes
/* Fremde Völker übernehmen nichts: Das Gebäude brennt nieder, der Boden wird frei. Mit dem Rathaus geht das ganze Dorf in Flammen auf. */
function brand(b, foe, leise) {
  const was = b.o, P = S.pl[foe], c = BLD[b.k].cost; if (!leise) ev({ e: 'brand', o: foe, was, k: b.k, x: b.x, y: b.y }); grudge(was, foe);
  for (const k in c) P[k] += Math.round(c[k] * .4); b.gar = 0; rmBld(b); (S.ruin = S.ruin || []).push({ x: b.x, y: b.y, w: BLD[b.k].w, h: BLD[b.k].h, t: S.t, v: b.id % 3 });  if (b.k !== 'hall') return;
  const Q = S.pl[was]; let g = 0; for (const k of ['gold', 'food', 'wood', 'iron']) { const v = Math.round(Q[k] * .25); Q[k] -= v; P[k] += v; if (k === 'gold') g = v + Math.round(c.gold * .4); }
  for (const q of S.blds) if (q.o === was && !(q.gar > 0) && !q.br && hyp(q.x - b.x, q.y - b.y) < DORF && !halls(was).some(h => hyp(h.x - q.x, h.y - q.y) < hyp(b.x - q.x, b.y - q.y))) { q.br = S.t + 40 + Math.round(hyp(q.x - b.x, q.y - b.y) / DORF * 300 + rnd() * 80); q.bb = foe; q.q = []; }
  let n = 0; for (const p of S.peas) if (p.o === was && hyp(p.x - b.x, p.y - b.y) < DORF) { p.tot = 1; n++; ev({ e: 'die', x: p.x, y: p.y, d: p.d, o: was, k: 'peas' }); } S.peas = S.peas.filter(p => !p.tot); S.by = S.by || []; S.by[was] = foe;
  ev({ e: 'dorf', o: foe, was, x: b.x, y: b.y, n, brand: 1, g });
}
function flip(b, foe, leise) { // Besitzerwechsel samt Leuten
  if (fremd(b.o, foe)) return brand(b, foe, leise);
  const was = b.o; if (!leise) ev({ e: 'cap', o: foe, was, k: b.k, x: b.x, y: b.y, gar: b.gar || 0 }); grudge(was, foe); for (const p of S.peas) if (p.in === b.id) p.o = foe; for (const r of S.regs) { if (r.src === b.id) r.rc = 0; if (r.gd === b.id && r.o === was) r.gd = 0; }
  b.o = foe; b.q = []; b.rally = null; b.cap = 0; b.sgn = 0; b._t = null; if (b.k === 'post') reblock(); if (NP > 2) b.hs = S.t + PAUSE; if (b.k !== 'hall') return;
  if (NP < 3) { S.over = foe; ev({ e: 'over', o: foe }); return; }
  // Mit dem Rathaus geht das ganze Dorf über: Gebäude ohne Besatzung und die Bauern, die gleich weiterarbeiten
  for (const q of S.blds) if (q.o === was && !(q.gar > 0) && hyp(q.x - b.x, q.y - b.y) < DORF) flip(q, foe, true);
  let n = 0; for (const p of S.peas) if (p.o === was && hyp(p.x - b.x, p.y - b.y) < DORF) { p.o = foe; p.au = 0; n++; } S.by = S.by || []; S.by[was] = foe;
  ev({ e: 'dorf', o: foe, was, x: b.x, y: b.y, n });
}
/* Wer weder Rathaus noch Bauern hat, ist raus. Seine Truppen lösen sich auf, leere Gebäude bleiben zum Übernehmen stehen. */
function checkOut() {
  for (let o = 0; o < NP; o++) if (!S.out[o] && !hallOf(o) && !S.peas.some(p => p.o === o)) {
    S.out[o] = 1; for (const r of S.regs) if (r.o === o) { for (const m of r.men) m.hp = 0; r.men = []; r.rc = 0; } for (const b of S.blds) if (b.o === o) { if (b.gar) b.gar = 0; b.q = []; }
    ev({ e: 'out', o }); if (!o) { S.over = (S.by && S.by[0]) || 1; ev({ e: 'over', o: S.over }); return; }
  }
  if (S.out.every((v, o) => !o || v)) { S.over = 0; ev({ e: 'over', o: 0 }); }
}
function craft(b) { // Schmiede und Pferdefarm: Fortschritt je anwesendem Bauern
  const P = S.pl[b.o]; b.st = ''; const n = inMine(b); if (!n) return; const add = n * DT * mulOf(b.o);
  if (b.k === 'stable') { if (P.horse >= STOCK.horse) { b.st = 'full'; return; } if (P.food < 8) { b.st = 'food'; return; } b.wk = (b.wk || 0) + add; if (b.wk >= 12) { b.wk = 0; P.food -= 8; P.horse++; } return; }
  const need = P.arms >= STOCK.arms || !b.af ? S.peas.find(p => p.o === b.o && !p.tl && p.task && p.task.k === 'farm') : null;
  if (need) { if (P.wood < 4 || P.iron < 4) { b.st = 'iron'; return; } b.mk = 'tool'; b.wk = (b.wk || 0) + add; if (b.wk >= 4) { b.wk = 0; P.wood -= 4; P.iron -= 4; need.tl = 1; } return; }
  if (P.arms >= STOCK.arms) { b.st = 'full'; return; } if (!S.ai[b.o] && P.wood < 60) { b.st = 'iron'; return; } if (P.iron < 2 || P.wood < 1) { b.st = 'iron'; return; }
  b.mk = 'arms'; b.wk = (b.wk || 0) + add; if (b.wk >= 3) { b.wk -= 3; P.iron -= 2; P.wood -= 1; P.arms++; }
}
function building(b) {
  who = b.o; if (b.br) { if (S.t >= b.br) brand(b, b.bb, true); return; } // steht in Flammen
  if (b.done >= 1 && (b.k === 'smith' || b.k === 'stable')) craft(b);
  if (b.sh > 0) b.sh--;
  if (b.gar > 0 && b.done >= 1) { // Schüsse von oben: jeder Mann etwa alle sechs Sekunden
    if (S.t % 10 === b.id % 10) { const t = nearMan(b.x, b.y, b.o, BLD[b.k].rng); b.tg = t ? 1 : 0; b._t = t; }
    if (b._t && b._t.hp > 0 && S.t % 20 === b.id % 20) { const e = b._t._r; if (PLATZ[e.k] && !e.sc && !e.sg && !e.dz && !e.gd && !e.hold && !e.eng && !e.rc && e.st === 'form' && (!e.ord || e.ord.k === 'amove' || (!e.mv && S.t - (e._mt || 0) > 40))) { const G = S.regs.filter(q => q === e || (q.o === e.o && PLATZ[q.k] && !q.sc && !q.sg && !q.dz && !q.gd && !q.hold && !q.eng && !q.rc && q.st === 'form' && (!q.ord || q.ord.k === 'amove') && hyp(q.cx - b.x, q.cy - b.y) < 480)); cmdSiege(G, b); } if (e.mv) e._mt = S.t; }
    if (b._t && b._t.hp > 0 && S.pl[b.o].iron > .2 && rnd() < b.gar / 120) {
      const e = b._t._r, t = e.men[rnd() * e.men.length | 0]; if (t && hyp(t.x - b.x, t.y - b.y) < BLD[b.k].rng + 10) { const a = Math.atan2(t.y - b.y, t.x - b.x), d = hyp(t.x - b.x, t.y - b.y); b.ga = a; b.sh = 12; S.pl[b.o].iron -= .12; const h = rnd() < clamp(.8 - .4 * d / BLD[b.k].rng, .2, .8) * (forest[cell(t.x, t.y)] ? .6 : 1); ev({ e: 'shot', hi: 1, x: b.x + (rnd() - .5) * 30, y: b.y, tx: t.x, ty: t.y, a, h, sp: S.race[b.o] ? 1 : undefined }); ev({ e: 'volley', o: b.o, x: b.x, y: b.y, n: 1 }); if (h) hurt(t, (70 + rnd() * 50) * (e.k === 'pike' ? .6 : 1), null, false, b.o) /* Kürass */; }
    }
  }
  if (b.done >= 1 && b.q.length && !(b.hs > S.t) && !(NP > 2 && b.q[0].k === 'peas' && foeAt(b.x, b.y, b.o, 200, 6) >= 0)) {
    if (b.q[0].w) { const i = b.q.findIndex(q => !q.w); if (i > 0) b.q.unshift(...b.q.splice(i, 1)); else if (S.t % 10 === b.id % 10) { const c = b.q[0].k === 'peas' ? PEAS.cost : UNITS[b.q[0].k].cost; if (canPay(b.o, c)) { pay(b.o, c); delete b.q[0].w; } } } // Bezahltes geht vor, Wartendes beginnt, sobald es reicht
    const q = b.q[0]; if (!q.w) q.t -= DT * (S.ai[b.o] ? .5 + mulOf(b.o) / 2 : 1);
    if (q.t <= 0) {
      const T = BLD[b.k], ox = b.x + (rnd() - .5) * 40, oy = b.y + T.h * C / 2 + 8, [x, y] = freeNear(ox, oy);
      if (q.k === 'peas') { const p = addPeas(b.o, x, y), R = b.rally; if (q.au) p.au = 1; ev({ e: 'born', o: b.o }); if (R) cmdPeas([p], R.task ? R.task : { k: 'move', x: R.x + rnd() * 30 - 15, y: R.y + rnd() * 30 - 15 }); b.q.shift(); }
      else {
        let r = q.reg && rById.get(q.reg); if (!r && !q.reg) { const [rx, ry, f] = freeRally(b); r = newReg(b.o, q.k, rx, ry, f); r.src = b.id; r.rc = q.left; r.files = reihe(q.k) ? q.left : Math.ceil(q.left / 3); r.gd = q.gd || 0; q.reg = r.id; if (q.k === 'scout') { r.sc = 1; r.hold = true; sendScout(r); } }
        if (r) { addMan(r, x, y); r.n0 = Math.max(r.n0, r.men.length); r.rc--; r.men[r.men.length - 1].sl = r.men.length - 1; offs(r); }
        q.t += UNITS[q.k].tm; if (--q.left <= 0) { b.q.shift(); if (r) { r.rc = 0; ev({ e: 'reg', id: r.id, gd: r.gd, o: b.o, k: q.k, x: r.ax, y: r.ay }); } }
      }
    }
  }
  if (S.t % 10 === b.id % 10) {
    const T = BLD[b.k];
    if (b.gar > 0) { // bemannt: nur durch Belagerung zu nehmen
      const n = siegers(b); if (n && !b.sgn) ev({ e: 'siege', o: b.o, k: b.k, id: b.id, x: b.x, y: b.y }); b.sgn = n; b.cap = 0;
      if (b.hp < 1 && S.t - (b.ht || 0) > 40 * HZ) b.hp = Math.min(1, b.hp + 1 / 240); // nach dem Angriff wird ausgebessert
    } else {
      b.sgn = 0; const rad = Math.max(T.w, T.h) * 16 + (NP > 2 ? 100 : 46);
      // Der Balken läuft, sobald Angreifer da sind. Starke Verteidiger halten ihn an, zurück fällt er erst, wenn alle Angreifer weg sind.
      let f = b.cap > 0 && b.by >= 0 && feind(b.by, b.o) && men4(b.x, b.y, b.by, rad + 70, 1) ? b.by : -1; if (f < 0) { b.cap = 0; f = foeAt(b.x, b.y, b.o, rad, 6); }
      if (f >= 0 && !guardOf(b) && men4(b.x, b.y, b.o, rad + 60, 60) * 2 <= men4(b.x, b.y, f, rad + 60, 120)) { if (!b.cap) ev({ e: 'cap0', o: b.o, k: b.k, x: b.x, y: b.y }); b.cap += .5; b.by = f; if (b.cap >= capMax(b)) flip(b, f); }
    }
  }
}
function fog(all) {
  const v = S._vis; v.fill(0); const see = (x, y, r) => { const cx = x / C | 0, cy = y / C | 0, q = Math.ceil(r / C); for (let j = -q; j <= q; j++) for (let i = -q; i <= q; i++) { const a = cx + i, b = cy + j; if (a < 0 || b < 0 || a >= N || b >= N || i * i + j * j > (r / C) * (r / C)) continue; v[b * N + a] = 1; S.seen[b * N + a] = 1; } };
  for (const b of S.blds) if (b.o === 0) see(b.x, b.y, b.k === 'hall' ? 400 : 270); for (const p of S.peas) if (p.o === 0 && !p.in) see(p.x, p.y, 190);
  for (const r of S.regs) if (r.o === 0 && r.men.length) { see(r.cx, r.cy, r.k === 'scout' ? 440 : r.k === 'cav' ? 400 : 330); const a = r.men[0], z = r.men[r.men.length - 1]; see(a.x, a.y, 240); see(z.x, z.y, 240); }
}

/* ---------- Arbeitsverteilung (Autopilot des Spielers und Computergegner) ---------- */
const JOBS = ['food', 'wood', 'gold', 'iron', 'craft', 'breed'];
function jobCount(o) { const j = { food: 0, wood: 0, gold: 0, iron: 0, craft: 0, breed: 0 }; for (const p of S.peas) { if (p.o !== o || !p.task) continue; const t = p.task; if (t.k === 'wood') j.wood++; else if (t.k === 'farm') j.food++; else if (t.k === 'mine') { const b = bById.get(t.b); if (b) j[b.k === 'smith' ? 'craft' : b.k === 'stable' ? 'breed' : b.r]++; } } return j; }
function openJob(o, k, p) { const K = { food: 'mill', craft: 'smith', breed: 'stable' }[k]; const ok = b => b.o === o && b.done >= 1 && (K ? b.k === K : b.k === 'mine' && b.r === k) && staff(b) < (S.ai[o] && K !== 'mill' && K ? 3 : BLD[b.k].max); if (NP < 3 || !p) return S.blds.find(ok); let q = null, bd = 2100; for (const b of S.blds) if (b.o === o) { const d = hyp(b.x - p.x, b.y - p.y); if (d < bd && ok(b)) { bd = d; q = b; } } return q; }
const mills = o => S.blds.reduce((n, b) => n + (b.o === o && b.k === 'mill' && b.done >= 1 ? 1 : 0), 0);
function wants(o) { // mehr Leute dorthin, wo der Vorrat knapp ist; auf die Felder so viele, wie das Volk braucht
  let tot = 0; for (const p of S.peas) if (p.o === o) tot++; const P = S.pl[o], mg = NP > 2 && S.ai[o] && (S.diff === 'mid' || S.diff === 'hard') ? S.blds.filter(b => b.o === o && b.k === 'mine' && b.r === 'gold' && b.done >= 1).length * 10 : 0, w = { food: clamp(popOf(o) / 7 / Math.max(1, tot), .3, .62), wood: .24, gold: clamp(Math.max((paid(o) + 60) / JE, mg) / Math.max(1, tot), .2, .42), iron: .1, craft: .07, breed: .05 };
  for (const k of ['food', 'wood', 'gold', 'iron']) w[k] *= P[k] < 120 ? 1.7 : P[k] < 350 ? 1.2 : P[k] > 2500 ? .3 : P[k] > 1200 ? .6 : 1; return w;
}
function assign(p, j, w, tot) {
  const o = p.o; if (!S.ai[o]) { const site = S.blds.filter(b => b.o === o && b.done < 1 && builders(b) < 3 && (NP < 3 || hyp(b.x - p.x, b.y - p.y) < 2200)).sort((a, b) => hyp(a.x - p.x, a.y - p.y) - hyp(b.x - p.x, b.y - p.y))[0]; if (site) { cmdPeas([p], { k: 'build', b: site.id }); return true; } }
  for (const k of JOBS.slice().sort((a, b) => (j[a] / tot - w[a]) / w[a] - (j[b] / tot - w[b]) / w[b])) {
    if (k === 'wood') { const s = nearDrop(p, ['store', 'hall']) || p, t = nearTree(s.x, s.y, 900, 1); if (t && (o || S.seen[cell(t.x, t.y)])) { cmdPeas([p], { k: 'wood', t: t.id }); j.wood++; return true; } }
    else { const b = openJob(o, k, p); if (b) { cmdPeas([p], { k: k === 'food' ? 'farm' : 'mine', b: b.id }); j[k]++; return true; } }
  } return false;
}
const builders = b => { let n = 0; for (const p of S.peas) if (p.o === b.o && p.task && p.task.k === 'build' && p.task.b === b.id) n++; return n; };
/* Türme und Posten aus der Kaserne bemannen (Spieler mit Automatik und Computergegner) */
function guards(o) {
  for (const b of S.blds) if (b.o === o && b.done >= 1 && garCap(b) && !b.sgn) {
    let need = garCap(b) - b.gar; for (const r of S.regs) if (r.gd === b.id && r.o === o) need -= r.men.length + (r.rc || 0); for (const q of S.blds) if (q.o === o) for (const j of q.q) if (j.gd === b.id && !j.reg) need -= j.left; if (need < 1) continue;
    const h = S.blds.filter(q => q.o === o && q.k === 'barr' && q.done >= 1 && q.q.length < 6).sort((p, q) => hyp(p.x - b.x, p.y - b.y) - hyp(q.x - b.x, q.y - b.y))[0]; if (!h) return;
    const wk = wache(o), U = UNITS[wk], c = {}; for (const k in U.cost) c[k] = Math.ceil(U.cost[k] * need / U.n); if (!canPay(o, c) || (S.ai[o] && !afford(o, need))) return; if (popOf(o) + need > capOf(o)) { if (!o) ev({ e: 'nopop' }); return; }
    pay(o, c); h.q.splice(h.q.length && h.q[0].reg ? 1 : 0, 0, { k: wk, t: U.tm, left: need, n: need, gd: b.id });
  }
}
/* Engpässe erkennen: höchstens ein Hinweis alle 45 s, derselbe frühestens nach 5 Minuten */
function advise(ps, j) {
  const P = S.pl[0], sec = S.t / HZ, L = S.tips = S.tips || {}; if (sec < 50 || sec - (L.at || 0) < 45) return;
  const mine = S.blds.filter(b => b.o === 0), n = k => mine.filter(b => b.k === k).length, coming = k => mine.some(b => b.k === k && b.done < 1), full = k => mine.filter(b => b.done >= 1 && (k === 'gold' || k === 'iron' ? b.r === k : b.k === k)).every(b => staff(b) >= BLD[b.k].max - 1), dep = k => S.deps.some(d => d.k === k && !d.b && S.seen[cell(d.x, d.y)]), hall = mine.find(b => b.k === 'hall');
  const T = []; if (sec > 100 && !S.regs.some(r => r.o === 0 && r.k === 'scout') && !L.scouted) { L.scouted = 1; T.push(['hall', 'Train a scout at the manor: he explores the map on his own.']); }
  if (capOf(0) - popOf(0) < 8) T.push(['house', 'Build houses: there is no room for newcomers.']);
  if (n('mill') && popOf(0) > mills(0) * NAEHRT * .9 && P.food < 4000) T.push(['mill', `Build another mill: yours feed ${mills(0) * NAEHRT} people at most, and you have ${Math.round(popOf(0))}.`]);
  { const c = payCap(0), z = paid(0); if (z > c * .92 && z > 30 && P.gold < 3000) T.push(['mine', !full('gold') ? `Send more peasants to the gold mines: they pay for ${c} soldiers, and you have ${Math.round(z)}.` : dep('gold') ? `Build a gold mine: yours pay for ${c} soldiers, and you have ${Math.round(z)}.` : `Your gold mines pay for only ${c} of ${Math.round(z)} soldiers: look for new gold further out.`, 'sold']); }
  if (P.food < 220 && full('mill')) T.push(['mill', n('mill') ? 'Build another mill: food is short and every field is taken.' : 'Build a mill: without fields you will run out of food.']);
  for (const k of ['gold', 'iron']) if (P[k] < (k === 'gold' && n('barr') ? 400 : 130) && full(k) && sec > 80) T.push(['mine', dep(k) ? `Build another mine: ${k} is running short.` : `${k === 'gold' ? 'Gold' : 'Iron'} is running short: explore the map for a new deposit.`, k]);
  if (P.wood < 70) { let d = 0, c = 0; for (const p of ps) if (p.task && p.task.k === 'wood') { const h = nearDrop(p, ['hall', 'store']); if (h) { d += bdist(h, p.x, p.y); c++; } } if (c > 3 && d / c > 190) T.push(['store', 'Build a lumber camp by the forest: your woodcutters walk too far.']); }
  if (n('barr') && P.arms < 20 && full('smith') && P.iron > 60) T.push(['smith', n('smith') ? 'Build a second forge: you are short of arms.' : 'Build a forge: no arms, no soldiers.']);
  if (n('barr') && S.auto.cav && !n('stable') && sec > 300) T.push(['stable', 'Build a stable: the cavalry has no horses.']);
  if (P.food > 1600 && P.gold > 1800 && P.arms > 70 && n('barr') < 3 * halls(0).length && capOf(0) - popOf(0) > 40 && mine.filter(b => b.k === 'barr').every(b => b.q.length)) T.push(['barr', 'Build another drill hall: your stores can carry more troops.']);
  if (!n('barr') && sec > 240) T.push(['barr', 'Build a drill hall: your town has no soldiers yet.']);
  const bare = mine.find(b => b.k === 'mine' && b.done >= 1 && hall && hyp(b.x - hall.x, b.y - hall.y) > 640 && !S.blds.some(t => t.o === 0 && garCap(t) && hyp(t.x - b.x, t.y - b.y) < 300)); if (bare && n('barr')) T.push(['tower', 'Build a watchtower: a remote mine stands unguarded.', '', bare.x, bare.y]);
  if (n('barr') && sec > 420 && S.pass.length && !n('post')) T.push(['post', 'Build a gatehouse: the mountain passes lie open.']);
  for (const t of T) { const k = t[0] + (t[2] || ''); if (coming(t[0]) || sec - (L[k] || -999) < 330) continue; L[k] = sec; L.at = sec; ev({ e: 'tip', k: t[0], m: t[1], x: t[3], y: t[4] }); return; }
}
function autopilot() { // Schalter des Spielers
  who = 0; const A = S.auto, o = 0, P = S.pl[0], ps = S.peas.filter(p => p.o === 0); const j = jobCount(0), hall = hallOf(0);
  if (A.work && P.food < 150 && S.t % 60 < 20) for (const p of ps) { // Hunger: Holzfäller helfen auf den Feldern aus
    if (!p.task || p.task.k !== 'wood' || j.wood < 4) continue; const b = openJob(0, 'food', p); if (b) { cmdPeas([p], { k: 'farm', b: b.id }); j.wood--; j.food++; } break; }
  if (A.work || ps.some(p => p.au)) {
    const w = wants(0); let i = 0; for (const p of ps) if (!p.task && !p.in && ((A.work && p._idle > 50 && !(p.gr > S.t)) || p.au)) {
      p.au = 0; if (!assign(p, j, w, Math.max(1, ps.length))) { const h = hallOf(0, p.x, p.y); if (h && hyp(p.x - h.x, p.y - h.y - 105) > 110) cmdPeas([p], { k: 'move', x: h.x + (i % 8 - 3.5) * 17, y: h.y + 88 + (i / 8 | 0) * 17 }); } i++;
    }
    if (A.work) for (const b of S.blds) if (b.o === 0 && b.done < 1) { b.wt = builders(b) ? 0 : (b.wt || 0) + 1; if (b.wt > 25) { b.wt = 0; const q = ps.filter(p => p.task && p.task.k === 'wood').sort((a, c) => hyp(a.x - b.x, a.y - b.y) - hyp(c.x - b.x, c.y - b.y)).slice(0, 2); if (q.length) cmdPeas(q, { k: 'build', b: b.id }); } }
  }
  if (S.t % 200 < 20) advise(ps, j);
  if (A.guard) guards(0);
  if (A.def) { // freie Regimenter (stehen bei Kaserne oder Rathaus) verteidigen Dorf und Türme und kehren danach zurück
    const homes = S.blds.filter(b => b.o === 0 && b.done >= 1 && (b.k === 'barr' || b.k === 'hall')), foes = S.regs.filter(e => e.o && !e.sc && e.men.length), cnt = L => L.reduce((a, r) => a + r.men.length, 0);
    const mine = S.regs.filter(r => r.o === 0 && !r.gd && !r.sc && r.k !== 'can' && r.men.length), free = mine.filter(r => r.st === 'form' && !r.eng && !r.hold && !r.rc && !r.rl && !r.sg && (!r.ord || r.back) && (r.back || homes.some(b => hyp(b.x - r.cx, b.y - r.cy) < 620)));
    const send = (r, e, rl) => { if (r.ord && hyp(r.ord.x - e.cx, r.ord.y - e.cy) < 90) return; const q = r.back || [r.ax, r.ay, r.f]; let x = e.cx, y = e.cy; if (e.sg && e.men[0]) { let m = e.men[0]; for (const c of e.men) if (hyp(c.x - r.cx, c.y - r.cy) < hyp(m.x - r.cx, m.y - r.cy)) m = c; x = m.x; y = m.y; } cmdMove([r], x, y, { am: true }); r.back = q; r.rl = rl; };
    for (const b of S.blds) if (b.o === 0 && b.sgn) {
      const F = foes.filter(e => e.sg === b.id || hyp(e.cx - b.x, e.cy - b.y) < 480); if (!F.length) continue; const need = cnt(F) * 1.3; let have = cnt(mine.filter(r => r.rl === b.id)), first = !have;
      for (const r of free.sort((p, q) => hyp(p.cx - b.x, p.cy - b.y) - hyp(q.cx - b.x, q.cy - b.y))) { if (have >= need) break; if (r.rl) continue; send(r, F[0], b.id); have += r.men.length; if (first) { ev({ e: 'relief', x: b.x, y: b.y, k: b.k }); first = false; } }
      if (have < need) { let c = have; for (const h of homes) for (const q of h.q) if (q.em) c += q.left; const zu = { ork: 'pike', troll: 'pike', wolf: 'cav', wurf: 'musk' }, n = k => cnt(F.filter(e => (zu[e.k] || e.k) === k)), k0 = n('cav') > n('musk') && n('cav') >= n('pike') ? 'musk' : n('pike') > n('musk') ? 'cav' : 'pike'; if (c < need) for (const h of homes) if (h.k === 'barr' && h.done >= 1 && !h.q.some(q => q.em) && c < need) for (const k of [k0, 'musk', 'pike']) if (!train(h, k)) { const q = h.q.pop(); q.em = 1; h.q.splice(h.q.length && h.q[0].reg ? 1 : 0, 0, q); c += UNITS[k].n; ev({ e: 'levy', k }); break; } }
      for (const r of mine) if (r.rl === b.id && !r.ord && !r.eng && r.st === 'form') send(r, F[0], b.id);
    }
    const T = foes.filter(e => !e.sg && S.blds.some(b => b.o === 0 && hyp(b.x - e.cx, b.y - e.cy) < 460));
    for (const r of free) if (!r.rl) {
      const e = T.slice().sort((a, b) => hyp(a.cx - r.cx, a.cy - r.cy) - hyp(b.cx - r.cx, b.cy - r.cy))[0], d = e ? hyp(e.cx - r.cx, e.cy - r.cy) : 1e9; if (d < 1100 && !(d < (r.k === 'musk' ? 215 : r.k === 'cav' ? 140 : 0))) send(r, e, 0);
    }
    const spy = S.regs.find(e => e.o && e.sc && e.men.length && S._vis[cell(e.cx, e.cy)] && S.blds.some(b => b.o === 0 && hyp(b.x - e.cx, b.y - e.cy) < 800)); // freie Reiter jagen feindliche Späher
    if (spy && !mine.some(r => r.eng === spy.id)) { const r = free.filter(r => r.k === 'cav' && !r.rl).sort((a, b) => hyp(a.cx - spy.cx, a.cy - spy.cy) - hyp(b.cx - spy.cx, b.cy - spy.cy))[0]; if (r) { const q = r.back || [r.ax, r.ay, r.f]; cmdAttack([r], spy); r.back = q; ev({ e: 'hunt', x: spy.cx, y: spy.cy }); } }
    for (const r of mine) if (r.k === 'cav' && r.back && r.eng && r.ord && r.ord.k === 'attack' && !homes.some(b => hyp(b.x - r.cx, b.y - r.cy) < 1700)) { const q = r.back; cmdMove([r], q[0], q[1], { f: q[2] }); }
    for (const r of mine) if (r.back && !r.ord && !r.eng && r.st === 'form' && !r.sg) { const b = r.rl && bById.get(r.rl); if (r.rl ? !b || b.o !== 0 || !b.sgn : !T.length) { const q = r.back; r.rl = 0; cmdMove([r], q[0], q[1], { f: q[2] }); } }
  }
  const full = popOf(0) >= capOf(0);
  if (A.peas) for (const h of halls(0)) { const da = b => NP < 3 || hallOf(0, b.x, b.y) === h, free = ps.filter(p => !p.task && !p.in && da(p)).length; let need = Math.max(0, 12 - (NP < 3 ? j.wood : ps.filter(p => p.task && p.task.k === 'wood' && da(p)).length)) - free; for (const b of S.blds) if (b.o === 0 && da(b) && b.done >= 1 && BLD[b.k].max) need += BLD[b.k].max - staff(b); if (A.work) for (const b of S.blds) if (b.o === 0 && b.done < 1 && da(b) && !builders(b)) need += 2; if (h && need > 0 && P.food > 60 && !h.q.some(q => !q.w)) { const e = train(h, 'peas'); if (!e) h.q[h.q.length - 1].au = 1; else if (e === 'pop') ev({ e: 'nopop' }); } }
  const ks = ['pike', 'musk', 'cav'].filter(k => A[k]); if (ks.length) for (const b of S.blds) if (b.o === 0 && b.k === 'barr' && b.done >= 1 && !b.q.some(q => !q.w)) {
    if ((A.peas && P.food < 330) || !afford(0, 36)) break; if (popOf(0) > mills(0) * NAEHRT && P.food < 1500) break; if (popOf(0) > capOf(0) - 44) { ev({ e: 'nopop' }); break; } const n = k => S.regs.filter(r => r.o === 0 && r.k === k).length; let pop = false;
    for (const k of ks.slice().sort((a, b) => n(a) - n(b))) { if (!reicht(UNITS[k].cost)) continue; const e = train(b, k); if (!e) break; if (e === 'pop') pop = true; if (e === 'res' && P.gold < UNITS[k].cost.gold && P.arms >= UNITS[k].cost.arms) break; /* auf Gold sparen, statt nur Billiges zu nehmen */ } if (pop && !b.q.length) ev({ e: 'nopop' });
  }
}

/* ---------- Späher ---------- */
function threat(r) { // nächste Gefahr: bemannter Turm oder Soldaten in Schussnähe, frischer Treffer
  let q = null, bd = 1e9; for (const b of S.blds) if (feind(b.o, r.o) && b.gar > 0) { const d = hyp(b.x - r.cx, b.y - r.cy) - BLD[b.k].rng; if (d < 45 && d < bd) { bd = d; q = b; } }
  if (q) return { x: q.x, y: q.y }; for (const e of S.regs) if (feind(e.o, r.o) && !e.sc && e.men.length && hyp(e.cx - r.cx, e.cy - r.cy) < 460) { const d = edge(r, e, 320); if (d < bd && d < 320) { bd = d; q = e; } } return q ? { x: q.cx, y: q.cy } : null;
}
function evade(r, T) { who = r.o; const a = Math.atan2(r.cy - T.y, r.cx - T.x); for (const e of [0, .6, -.6, 1.2, -1.2, 1.8, -1.8]) { const x = r.cx + Math.cos(a + e) * 430, y = r.cy + Math.sin(a + e) * 430; if (x < 40 || y < 40 || x > W - 40 || y > W - 40 || bl(cell(x, y))) continue; const p = path(r.cx, r.cy, x, y); if (p.length < 5) { cmdMove([r], x, y); return; } } r.ord = null; }
function dists(x, y, o) { const w0 = who; who = o; const m = new Int32Array(N * N).fill(-1), [fx, fy] = freeNear(x, y), q = [cell(fx, fy)]; m[q[0]] = 0; for (let i = 0; i < q.length; i++) { const c = q[i], cx = c % N, cy = c / N | 0, d = m[c] + 1; for (let k = 0; k < 4; k++) { const a = cx + (k === 0) - (k === 1), b = cy + (k === 2) - (k === 3), n = b * N + a; if (a < 0 || b < 0 || a >= N || b >= N || m[n] >= 0 || bl(n)) continue; m[n] = d; q.push(n); } } who = w0; return m; }
function sendScout(r, neu) { if (neu || !S.av) S.av = []; r.xp = 1; r.hm = 0; r.up = 0; // S.av: gemiedene Orte, auch für den nächsten Späher
  r.sk = {}; r.tb = -1; }
function homeScout(r) { r.xp = 0; r.hm = 1; r.ord = null; }
/* Eigener Späher: erst so weit wie möglich nach oben, dann im Uhrzeigersinn von außen nach innen, am Ende heim */
const BK = 4; // Suchfeld: 4 × 4 Zellen
function explore(r) {
  if (r.st !== 'form' || r.rc || !r.men.length) return; const h = hallOf(r.o) || { x: S.base[r.o][0], y: S.base[r.o][1] };
  if (r.hm) { if (hyp(r.cx - h.x, r.cy - h.y) < 230) { r.hm = 0; r.ord = null; ev({ e: 'scouthome', x: r.cx, y: r.cy }); } else if (!r.ord) cmdMove([r], h.x + 60, h.y + 120); return; }
  if (!r.xp) return; const T = threat(r); if (T && !(r.fl > S.t)) { r.fl = S.t + 130; (S.av = S.av || []).push({ x: Math.round(T.x), y: Math.round(T.y) }); if (S.av.length > 24) S.av.shift(); r.tb = -1; evade(r, T); return; }
  const M = Math.ceil(N / BK), dark = b => { let n = 0; const bx = (b % M) * BK, by = (b / M | 0) * BK; for (let y = by; y < Math.min(N, by + BK); y++) for (let x = bx; x < Math.min(N, bx + BK); x++) if (!S.seen[y * N + x]) n++; return n; };
  if (r.ord) { if (r.tb < 0 || dark(r.tb)) return; } else if (r.tb >= 0 && dark(r.tb)) r.sk[r.tb] = 1; // angekommen und trotzdem dunkel: nicht einsehbar
  const D = dists(r.cx, r.cy, r.o);
  if (!r.up) { r.up = 1; let b = -1, by = r.cy; const c0 = r.cx / C | 0; for (let y = 1; y < N; y++) for (let x = Math.max(1, c0 - 7); x < Math.min(N - 1, c0 + 8); x++) { const d = D[y * N + x], wy = y * C + 16; if (d >= 0 && wy < by && d * C <= (r.cy - wy) * 1.45 + 260) { by = wy; b = y * N + x; } } if (b >= 0 && r.cy - by > 260) { r.tb = -1; cmdMove([r], (b % N) * C + 16, Math.max(60, by)); return; } }
  const a0 = Math.atan2(r.cy - W / 2, r.cx - W / 2); let left = 0;
  for (const min of [5, 1]) {
    let best = null, bd = 1e12;
    for (let b = 0; b < M * M; b++) {
      if (r.sk[b] || dark(b) < min) continue; left++; const x = ((b % M) + .5) * BK * C, y = ((b / M | 0) + .5) * BK * C; if ((S.av || []).some(q => hyp(q.x - x, q.y - y) < 640)) continue; if (S.regs.some(q => q !== r && q.k === 'scout' && q.o === r.o && q.xp && q.tb >= 0 && hyp(((q.tb % M) + .5) * BK * C - x, ((q.tb / M | 0) + .5) * BK * C - y) < 900)) continue; // mehrere Späher teilen sich auf
      let v = -1; const cx = Math.min(N - 1, x / C | 0), cy = Math.min(N - 1, y / C | 0); for (let q = 0; q <= 10 && v < 0; q++) for (let j = -q; j <= q && v < 0; j++) for (let i = -q; i <= q; i++) { if (Math.max(Math.abs(i), Math.abs(j)) !== q) continue; const u = cx + i, w = cy + j; if (u < 1 || w < 1 || u >= N - 1 || w >= N - 1 || D[w * N + u] < 0) continue; v = w * N + u; break; }
      if (v < 0) { r.sk[b] = 1; continue; }
      let cw = (Math.atan2(y - W / 2, x - W / 2) - a0) % 6.2832; if (cw < 0) cw += 6.2832; if (cw > 5.7) cw = 6.2832 - cw; const ring = Math.floor(Math.min(x, y, W - x, W - y) / 700), sc = D[v] * C + cw * W * .16 + ring * W * .22; if (sc < bd) { bd = sc; best = [v, b]; }
    }
    if (best) { r.tb = best[1]; cmdMove([r], (best[0] % N) * C + 16, (best[0] / N | 0) * C + 16); return; }
  }
  ev({ e: 'scoutdone', x: r.cx, y: r.cy, left }); homeScout(r);
}

/* ---------- Computergegner (spielt nach denselben Regeln) ---------- */
const grudge = (o, f) => { if (NP > 2 && S.ai[o] && f >= 0) { const A = S.aiS[o]; (A.gr = A.gr || []).includes(f) || A.gr.push(f); } };
/* Vier Völker: Jeder Gegner sucht sich per Zufall ein Opfer. Greift ihn jemand anderes an, will er erst den Angreifer vernichten. */
function focus(o, A, sec, D, mine, regs) {
  if (S.bund) { A.foe = 0; A.found = 1; if (A.next === undefined) A.next = sec + 60; return; }
  const alive = f => f !== o && !S.out[f], pick = L => L[rnd() * L.length | 0], was = A.foe;
  if (A.foe === undefined) A.foe = pick([...Array(NP).keys()].filter(alive));
  for (const r of regs) if (S.t - r.hit < 30 && r.hb >= 0 && r.hb !== o && mine.some(b => hyp(b.x - r.cx, b.y - r.cy) < 650)) grudge(o, r.hb); // im eigenen Dorf beschossen
  for (const b of mine) if (b.by >= 0 && b.cap > 3) grudge(o, b.by);
  // Ab Mittel verbeißt sich keiner auf ewig: Nach einigen Minuten sucht er sich ein neues Opfer
  if (S.diff === 'mid' || S.diff === 'hard') { const z = S.diff === 'hard' ? 330 : 540; if (!A.fz) A.fz = 780 + o * 70; if (sec > A.fz) { A.fz = sec + z; const f = pick([...Array(NP).keys()].filter(q => alive(q) && q !== was)); if (f !== undefined && !regs.some(r => r.wv && r.wv !== GZ && r.eng)) { A.foe = f; A.gr = []; A.rev = 0; for (const r of regs) if (r.wv !== GZ) { if (r.wv) { const h = hallOf(o); r.sg = 0; if (h) cmdMove([r], h.x, h.y + (h.y < W / 2 ? 190 : -190)); } r.wv = 0; } report(o, A, sec, D, 1); return; } } }
  const G = (A.gr || []).filter(alive);
  if (S.out[A.foe] || (!A.rev && G.length)) { A.rev = G.length ? 1 : 0; A.foe = G.length ? G[0] : pick([...Array(NP).keys()].filter(alive)); if (A.foe === undefined) return; A.found = 0; A.ex = null; A.w = 0; for (const r of regs) if (r.wv !== GZ) r.wv = 0; if (A.rev) { if (G[0] !== was) ev({ e: 'rache', o, foe: A.foe, was }); report(o, A, sec, D, 1); } else A.ns = sec + 20; }
}
/* Schwer: Hat der Spieler ein Dorf vernichtet, bekommen die Übrigen Angst, rüsten auf und greifen ihn gemeinsam an */
function buendnis(sec) {
  const L = [...Array(NP).keys()].filter(f => f && !S.out[f] && hallOf(f)); S.bund = 1; if (!L.length) return;
  for (const f of L) { const A = S.aiS[f]; A.foe = 0; A.gr = [0]; A.rev = A.found = 1; A.ex = null; A.next = sec + 150; A.w = Math.max(A.w || 0, 3); A.rdy = 0; }
  for (const r of S.regs) if (r.o && !r.gd && !r.sc) { if (r.wv || r.sg) { const h = hallOf(r.o); r.wv = 0; if (h) cmdMove([r], h.x, h.y + (h.y < W / 2 ? 190 : -190)); } r.eng = 0; }
  ev({ e: 'bund', L });
}
/* Ohne Rathaus: übrige Bauern gründen abseits der Feinde neu */
function refound(o) {
  const ps = S.peas.filter(p => p.o === o); if (NP < 3 || !ps.length) return; for (const p of ps) p.in = 0;
  const h = S.blds.find(b => b.o === o && b.k === 'hall'); if (h) { cmdPeas(ps.filter(p => !p.task || p.task.k !== 'build'), { k: 'build', b: h.id }); return; }
  if ((S.t / 20 | 0) % 4) return; const L = S.deps.filter(d => !S.blds.some(b => b.o !== o && hyp(b.x - d.x, b.y - d.y) < 800)).sort((a, b) => hyp(a.x - ps[0].x, a.y - ps[0].y) - hyp(b.x - ps[0].x, b.y - ps[0].y));
  for (const d of [...L, { cx: ps[0].x / C | 0, cy: ps[0].y / C | 0 }]) for (let r = 4; r < 13; r++) for (let i = -r; i <= r; i++) for (const [x, y] of [[i, -r], [i, r], [-r, i], [r, i]]) if (canPlace('hall', d.cx + x, d.cy + y, o)) { const b = build(o, 'hall', d.cx + x, d.cy + y, ps); if (b) { ev({ e: 'neu', o, x: b.x, y: b.y }); return; } }
}
const GZ = 999; // Kennung des Trupps, der fremde Goldminen angreift
const kraft = r => r.k === 'mage' ? 25 : r.k === 'pike' ? r.men.length * .6 : r.k === 'musk' || r.k === 'cav' ? r.men.length : reihe(r.k) ? 99 : r.k === 'ork' || r.k === 'wurf' ? r.men.length * .7 : 0; // Wert beim Sturm auf ein Tor
function ai(o) {
  who = o; const A = S.aiS[o], D = DIFF[S.diff], P = S.pl[o], sec = S.t / HZ, hall = hallOf(o); if (S.out[o]) return; const mid = S.diff === 'mid', hart = S.diff === 'hard'; if (hart && NP > 2 && !S.bund && S.by && S.by.some(v => v === 0)) { buendnis(sec); who = o; } if (!hall) return refound(o);
  const mine = S.blds.filter(b => b.o === o), ps = S.peas.filter(p => p.o === o), cnt = k => mine.filter(b => b.k === k).length, pop = popOf(o), cap = capOf(o);
  const H = halls(o), HN = H.length; const goal = D.goal * HN + Math.max(0, pop - ps.length) / 9; for (const h of H) if (ps.length < goal && h.q.length < 2) train(h, 'peas');
  const j = jobCount(o), want = wants(o), tot = Math.max(1, ps.length);
  for (const p of ps) if (!p.task && !p.in) assign(p, j, want, tot);
  if ((S.t / 20 | 0) % 6 === 0) for (const k of ['craft', 'food', 'gold', 'iron', 'breed']) if (j[k] / tot < want[k] * .7) { const p = ps.find(p => p.task && p.task.k === 'wood'), b = p && openJob(o, k, p); if (b) { cmdPeas([p], { k: k === 'food' ? 'farm' : 'mine', b: b.id }); j[k]++; } }
  // Bauen
  const busy = mine.filter(b => b.done < 1), kampf = S.regs.some(r => feind(r.o, o) && !r.sc && r.men.length > 5 && hyp(r.cx - hall.x, r.cy - hall.y) < 850); if (kampf) busy.push(0, 0, 0); // Feind im Dorf: kein neuer Bau
  for (const b of busy) if (b && !ps.some(p => p.task && p.task.k === 'build' && p.task.b === b.id)) cmdPeas(ps.filter(p => !p.in).sort((a, c) => hyp(a.x - b.x, a.y - b.y) - hyp(c.x - b.x, c.y - b.y)).slice(0, 2), { k: 'build', b: b.id });
  if (busy.length < 2) {
    let k = null, dep = null;
    const wide = sec > 420 && (S.diff === 'mid' || S.diff === 'hard'), dk = r => S.deps.filter(d => d.k === r && !d.b && (NP < 3 || H.some(h => hyp(d.x - h.x, d.y - h.y) < (r === 'gold' && wide ? (hart ? 2700 : 2000) : 1100))) && !(wide && S.blds.some(b => feind(b.o, o) && (b.gar > 0 || b.k === 'hall') && hyp(b.x - d.x, b.y - d.y) < 420))).sort((a, b) => hyp(a.x - hall.x, a.y - hall.y) - hyp(b.x - hall.x, b.y - hall.y))[0], mines = r => mine.filter(b => b.k === 'mine' && b.r === r).length;
    if (!cnt('mill')) k = 'mill'; else if (!cnt('store')) k = 'store'; else if (cap - pop < 14 + cnt('barr') * 30 && cap < (hart ? 1200 : 800) * HN) k = 'house'; else if (A.gz && A.gz.h && S.deps.some(d => !d.b && hyp(d.x - A.gz.x, d.y - A.gz.y) < 60)) { k = 'mine'; dep = S.deps.find(d => !d.b && hyp(d.x - A.gz.x, d.y - A.gz.y) < 60); } else if (!mines('gold')) { k = 'mine'; dep = dk('gold'); } else if (!mines('iron')) { k = 'mine'; dep = dk('iron'); }
    else if (!cnt('smith')) k = 'smith'; else if (!cnt('barr')) k = 'barr'; else if (cnt('mill') < Math.ceil(pop / 75)) k = 'mill'; else if ((mines('gold') * 250 < paid(o) + 80 || (NP > 2 && (hart || mid) && mines('gold') < 2 + (sec - 240) / (hart ? 200 : 420))) && sec > 240 && dk('gold')) { k = 'mine'; dep = dk('gold'); } else if (!cnt('stable') && sec > 260) k = 'stable'; else if (cnt('barr') < 2 && sec > 420 && S.diff !== 'peace') k = 'barr'; else if (NP > 2 && (hart || mid) && cnt('barr') < Math.min(hart ? 4 + (S.bund || 0) : 3, 2 + (sec - (hart ? 300 : 600)) / 400)) k = 'barr';
    if (k && canPay(o, BLD[k].cost) && (k !== 'mine' || dep)) {
      let pos = null; if (dep) pos = [dep.cx, dep.cy]; else {
        let cx = hall.cx + 1, cy = hall.cy + 1; if (k === 'store') { const t = nearTree(hall.x, hall.y, 1200); if (t) { cx = t.x / C | 0; cy = t.y / C | 0; } }
        for (let r = k === 'store' ? 1 : 4; r < 18 && !pos; r++) { const c = []; for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) if (Math.max(Math.abs(x), Math.abs(y)) === r && canPlace(k, cx + x, cy + y, o)) c.push([cx + x, cy + y]); if (c.length) pos = c[rnd() * c.length | 0]; }
      }
      if (pos) { const x = pos[0] * C, y = pos[1] * C; build(o, k, pos[0], pos[1], ps.filter(p => !p.in).sort((a, c) => hyp(a.x - x, a.y - y) - hyp(c.x - x, c.y - y)).slice(0, 3)); }
    }
  }
  guards(o);
  // Ab Mittel: jedes Tor ins eigene Dorf bekommt einen Wachposten
  if ((S.diff === 'mid' || S.diff === 'hard') && busy.length < 2 && cnt('barr') && sec > (S.diff === 'hard' ? 200 : 300) && canPay(o, BLD.post.cost)) for (const g of S.pass) {
    if (!H.some(h => hyp(h.x - g[0], h.y - g[1]) < 1150) || S.blds.some(b => b.k === 'post' && hyp(b.x - g[0], b.y - g[1]) < 230)) continue; const q = postSpot(Math.round(g[0] / C) - 1, Math.round(g[1] / C) - 1, o);
    if (canPlace('post', q[0], q[1], o) && build(o, 'post', q[0], q[1], ps.filter(p => !p.in).sort((a, c) => hyp(a.x - g[0], a.y - g[1]) - hyp(c.x - g[0], c.y - g[1])).slice(0, 3))) break;
  }
  const innen = b => H.some(h => hyp(h.x - b.x, h.y - b.y) < 480);
  if (busy.length < 2 && cnt('barr') && sec > 480 && (NP > 2 ? mine.filter(b => b.k === 'tower' && !innen(b)).length < (hart ? 1 + mine.filter(b => b.k === 'mine' && b.r === 'gold').length : mid ? 2 : 0) : cnt('tower') < (hart ? 2 : mid ? 1 : 0)) && canPay(o, BLD.tower.cost)) { const m = mine.filter(b => b.k === 'mine' && b.done >= 1 && !mine.some(t => t.k === 'tower' && hyp(t.x - b.x, t.y - b.y) < 300)).sort((a, b) => (b.r === 'gold') - (a.r === 'gold'))[0]; if (m) for (let r = 2; r < 7; r++) { const c = []; for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) if (Math.max(Math.abs(x), Math.abs(y)) === r && canPlace('tower', m.cx + x, m.cy + y, o)) c.push([m.cx + x, m.cy + y]); if (c.length) { const q = c[rnd() * c.length | 0]; build(o, 'tower', q[0], q[1], ps.filter(p => !p.in).slice(0, 2)); break; } } }
  // Innere Verteidigung: Türme ums Rathaus, jeweils in Richtung der Eingänge
  if (NP > 2 && (hart || mid) && busy.length < 2 && cnt('barr') && sec > (hart ? 420 : 600) && canPay(o, BLD.tower.cost)) for (const h of H) {
    const T = mine.filter(b => b.k === 'tower' && hyp(h.x - b.x, h.y - b.y) < 480), soll = hart ? (sec > 1100 || S.bund ? 5 : 3) : 2; if (T.length >= soll) continue;
    const G = S.pass.filter(g => hyp(g[0] - h.x, g[1] - h.y) < 1250), R = (G.length ? G : [[W / 2, W / 2]]).map(g => Math.atan2(g[1] - h.y, g[0] - h.x)); if (R.length > 2) { R.sort((a, b) => Math.abs(angd(a, Math.atan2(W / 2 - h.y, W / 2 - h.x))) - Math.abs(angd(b, Math.atan2(W / 2 - h.y, W / 2 - h.x)))); R.push((R[0] + R[1]) / 2, (R[0] + R[2]) / 2); }
    let q = null; for (const a of R) { const x = h.x + Math.cos(a) * 330, y = h.y + Math.sin(a) * 330; if (T.some(t => hyp(t.x - x, t.y - y) < 150)) continue; for (let r = 0; r < 5 && !q; r++) for (let j = -r; j <= r && !q; j++) for (let i = -r; i <= r && !q; i++) if (Math.max(Math.abs(i), Math.abs(j)) === r && canPlace('tower', (x / C | 0) + i, (y / C | 0) + j, o)) q = [(x / C | 0) + i, (y / C | 0) + j]; if (q) break; }
    if (q) { build(o, 'tower', q[0], q[1], ps.filter(p => !p.in).sort((a, c) => hyp(a.x - h.x, a.y - h.y) - hyp(c.x - h.x, c.y - h.y)).slice(0, 3)); break; }
  }
  // Truppen
  // Held: ab Mittel spart jedes Volk irgendwann auf Zauberer oder Häuptling
  let spart = false; if (NP > 2 && (hart || mid) && !hero(o)) {
    if (A.hh) { A.hh = 0; A.hn = sec + 420; } const orc = S.race[o], wo = orc ? hall : mine.find(b => b.k === 'akad' && b.done >= 1), kosten = UNITS[orc ? 'chef' : 'mage'].cost;
    if (sec > (A.hn || (hart ? 840 : 1200)) + o * 40 && !wo && !cnt('akad') && busy.length < 2) { spart = true; if (canPay(o, BLD.akad.cost)) for (let r = 4; r < 16 && spart; r++) for (let j = -r; j <= r && spart; j++) for (let i = -r; i <= r; i++) if (Math.max(Math.abs(i), Math.abs(j)) === r && canPlace('akad', hall.cx + i, hall.cy + j, o)) { build(o, 'akad', hall.cx + i, hall.cy + j, ps.filter(p => !p.in).slice(0, 4)); spart = false; break; } }
    else if (wo && sec > (A.hn || (hart ? 840 : 1200)) + o * 40 && !wo.q.some(q => UNITS[q.k] && UNITS[q.k].held)) { spart = true; if (canPay(o, kosten)) { train(wo, orc ? 'chef' : 'mage'); spart = false; } }
  } else if (hero(o)) A.hh = 1;
  const regs = S.regs.filter(r => r.o === o && !r.sc && !r.gd), foe = S.regs.filter(r => feind(r.o, o) && r.men.length && !r.sc), num = k => regs.filter(r => r.k === k).length;
  const raid = foe.filter(r => mine.some(b => hyp(b.x - r.cx, b.y - r.cy) < 420)), home = regs.filter(r => !r.wv && r.st === 'form' && !r.rc);
  if (!(spart && regs.length > 6 && !S.regs.some(r => feind(r.o, o) && !r.sc && r.men.length && hyp(r.cx - hall.x, r.cy - hall.y) < 1100)) && regs.length < Math.min((NP > 2 ? Math.ceil(D.cap * .75) : D.cap) * HN + (hart ? sec / (NP > 2 ? 80 : 300) + (S.bund ? 8 : 0) : mid ? sec / (NP > 2 ? 200 : 480) : 0) + (S.race[o] ? 2 : 0), D.w0 + 1 + sec / 90 * D.mult)) for (const b of mine) if (b.k === 'barr' && b.done >= 1 && !b.q.length && (afford(o, 36) || (S.bund && P.gold > 900))) { const guns = S.diff === 'hard' ? (sec > 480) + (sec > 1200) : S.diff === 'mid' && sec > 660 ? 1 : 0, k = S.race[o] ? (num('troll') < guns + (S.diff === 'hard' ? 1 : 0) && regs.length > 1 && P.gold > 200 && P.iron > 60 ? 'troll' : P.horse >= 16 && num('wolf') <= regs.length / 4 ? 'wolf' : num('wurf') < num('ork') / 3 ? 'wurf' : 'ork') : num('can') < guns && regs.length > 2 && P.gold > 350 && P.iron > 120 ? 'can' : P.horse >= 20 && num('cav') <= regs.length / 4 ? 'cav' : num('musk') <= num('pike') ? 'musk' : 'pike'; train(b, k); }
  // Reserve: bleibt immer im Dorf und läuft Angreifern draußen nicht nach
  const res = NP > 2 ? (hart ? Math.min(4, 1 + (sec / 500 | 0)) : mid ? Math.min(2, sec / 500 | 0) : 0) : 0, RS = home.filter(r => r.k !== 'can').sort((a, b) => (b.k === 'mage') - (a.k === 'mage') || (a.k === 'chef') - (b.k === 'chef') || a.id - b.id).slice(0, Math.min(res, Math.max(0, home.length - 1))), fern = e => !H.some(h => hyp(e.cx - h.x, e.cy - h.y) < 1000);
  // Verteidigen
  let zug = 5; // höchstens fünf neue Wege je Sekunde, sonst ruckelt es
  if (raid.length) for (const r of regs) if (zug > 0 && r.st === 'form' && !r.eng && (!r.wv || hyp(r.cx - hall.x, r.cy - hall.y) < 900)) { const e = raid.slice().sort((a, b) => hyp(a.cx - r.cx, a.cy - r.cy) - hyp(b.cx - r.cx, b.cy - r.cy))[0]; if ((r.ord && hyp(r.ord.x - e.cx, r.ord.y - e.cy) < 130) || (RS.includes(r) && fern(e))) continue; zug--; cmdMove([r], e.cx, e.cy, { am: true }); }
  if (S.diff === 'peace') return;
  if (NP > 2) { focus(o, A, sec, D, mine, regs); if (A.foe === undefined) return; } const X = NP > 2 ? A.foe : 1 - o, theirs = b => b.o === X;
  const frei = home.filter(r => !RS.includes(r) && (r.men.length > 12 || reihe(r.k)));
  if (S.diff === 'hard' && NP > 2) goldzug(o, A, sec, regs, frei, H, raid.length, welle);
  // Spähen: Der Gegner kennt die Siedlung erst, wenn ein Späher sie sieht UND heil nach Hause kommt
  if (!A.found) {
    if (raid.some(theirs)) report(o, A, sec, D, 1);
    const spies = S.regs.filter(r => r.o === o && r.sc && r.men.length), big = W > 7000, ns = big ? { mid: 2, hard: 3 }[S.diff] || 1 : 1, q = 400, M = Math.ceil(W / q), hy = hall.y + (hall.y < W / 2 ? 130 : -130);
    if (!A.ex || A.ex.length !== M * M) A.ex = new Array(M * M).fill(0);
    if (spies.length >= ns) A.ns = sec + 170;
    else { if (sec > (A.ns || D.scout * (big ? .5 : 1)) && canPay(o, UNITS.scout.cost)) { pay(o, UNITS.scout.cost); const [x, y] = freeNear(hall.x, hy), r = spawnReg(o, 'scout', x, y, o ? 1.57 : -1.57, 1); r.sc = 1; r.hold = true; A.ns = sec + 25; } }
    for (const sc of spies) {
      if (A.found) break; const T = threat(sc);
      for (let y = 0; y < M; y++) for (let x = 0; x < M; x++) if (hyp((x + .5) * q - sc.cx, (y + .5) * q - sc.cy) < 330) A.ex[y * M + x] = 1;
      const near = S.blds.filter(b => theirs(b) && hyp(b.x - sc.cx, b.y - sc.cy) < 380); if (!sc.rep && near.length) { sc.rep = 1; sc.rt = S.t; sc.ord = null; ev({ e: 'spotted', o, foe: X, x: sc.cx, y: sc.cy }); }
      if (sc.rep && !sc.hm && (T || S.t - sc.rt > 50 * HZ)) { sc.hm = 1; sc.ord = null; if (T) ev({ e: 'scoutflee', o, x: sc.cx, y: sc.cy }); } // Widerstand: sofort umkehren
      if (sc.st === 'form') {
        if (sc.hm) { if (hyp(sc.cx - hall.x, sc.cy - hall.y) < 260) { sc.men = []; report(o, A, sec, D, 0); } else if (!sc.ord) cmdMove([sc], hall.x, hy); }
        else if (T && !(sc.fl > S.t)) { sc.fl = S.t + 160; A.ex[clamp(T.y / q | 0, 0, M - 1) * M + clamp(T.x / q | 0, 0, M - 1)] = 1; evade(sc, T); }
        else if (!sc.ord && sc.rep) { const b = S.blds.filter(b => theirs(b) && hyp(b.x - sc.cx, b.y - sc.cy) < 1100)[rnd() * 6 | 0] || near[0]; if (b) { const a = rnd() * 6.28; cmdMove([sc], b.x + Math.cos(a) * 190, b.y + Math.sin(a) * 190); } }
        else if (!sc.ord) { let b = -1, bd = 1e9; for (let i = 0; i < M * M; i++) if (!A.ex[i]) { const x = (i % M + .5) * q, y = ((i / M | 0) + .5) * q, d = hyp(x - sc.cx, y - sc.cy) + hyp(x - hall.x, y - hall.y) * .8 + rnd() * 250; if (d < bd) { bd = d; b = i; } } if (b < 0) A.ex.fill(0); else { A.ex[b] = 1; cmdMove([sc], (b % M + .5) * q, ((b / M | 0) + .5) * q); } }
      }
    }
    if (!A.found) return;
  }
  // Angreifen
  function welle(g, ziel) {
    if (g.every(r => r.k === 'can')) { g.forEach(r => r.wv = 0); cmdMove(g, hall.x, hall.y + (hall.y < W / 2 ? 170 : -170)); return; } // Geschütze ohne Deckung kehren um
    if (g.some(r => r.eng)) return; let cx = 0, cy = 0; g.forEach(r => { cx += r.cx; cy += r.cy; }); cx /= g.length; cy /= g.length;
    const hv = NP > 2 ? 700 : 250, T = ziel || S.blds.filter(theirs).sort((a, b) => hyp(a.x - cx, a.y - cy) - (a.k === 'hall' ? hv : 0) - hyp(b.x - cx, b.y - cy) + (b.k === 'hall' ? hv : 0))[0]; if (!T) return;
    if (g.every(r => r.sg)) { const V = bById.get(g[0].sg), n = g.reduce((a, r) => a + kraft(r), 0); if (V && n < V.gar) { A.mehr = Math.min(6, (A.mehr || 0) + 1); A.next = sec + 40; g.forEach(r => r.wv = 0); cmdMove(g, hall.x, hall.y + (hall.y < W / 2 ? 190 : -190)); } return; } // Sturm gescheitert: zurück und stärker wiederkommen
    let V = guardOf(T); if (T.gar) V = T; if (!V) V = barrier(o, cx, cy, T.x, T.y); if (V && V.gar) { const n = g.reduce((a, r) => a + kraft(r), 0); if (n >= V.gar * 2.4) { if (cmdSiege(g, V)) return; } else { A.mehr = Math.min(6, (A.mehr || 0) + 1); A.next = sec + 40; g.forEach(r => r.wv = 0); cmdMove(g, hall.x, hall.y + (hall.y < W / 2 ? 190 : -190)); return; } } else if (V && !V.gar) { const a = Math.atan2(cy - V.y, cx - V.x); if (!g.every(r => r.ord)) cmdMove(g, V.x + Math.cos(a) * 58, V.y + Math.sin(a) * 58, { am: true }); return; }
    const near = g.filter(r => bdist(T, r.cx, r.cy) < 60); if (near.length === g.length) return;
    if (g.every(r => r.ord && hyp(r.ord.tx - T.x, r.ord.ty - T.y) < 1)) return;
    const a = Math.atan2(cy - T.y, cx - T.x); cmdMove(g, T.x + Math.cos(a) * 62, T.y + Math.sin(a) * 58, { am: true }); g.forEach(r => { if (r.ord) { r.ord.tx = T.x; r.ord.ty = T.y; } });
  }
  if (sec > A.next && !raid.length) {
    const g = frei.filter(r => !r.wv).sort((a, b) => (a.k === 'can') - (b.k === 'can') || (b.k === 'chef') - (a.k === 'chef')), w = A.w || 0, viel = NP > 2 && (hart || mid), need = viel ? Math.min(Math.floor(D.w0 + sec / (hart ? 200 : 330)) + (A.mehr || 0), hart ? 14 : 9) : Math.min(Math.floor(D.w0 + w * D.grow) + (A.mehr || 0), 9); // mit der Zeit seltener kleine, dafür große Angriffe
    let los = g.length >= need || (sec > A.next + (viel ? 150 : 60) && g.some(r => r.k !== 'can') && (!viel || g.length >= need * .6));
    if (S.bund && g.some(r => r.k !== 'can')) { if (los && !A.rdy) A.rdy = sec; los = los && (sec - (S.bl || -999) < 30 || sec - A.rdy > 60 || S.aiS.every((a, f) => !f || S.out[f] || !hallOf(f) || a.rdy)); if (los) { if (sec - (S.bl || -999) > 30) S.bl = sec; A.rdy = 0; } } // Verbündete warten aufeinander
    if (los) { const send = g.filter(r => r.k !== 'can').slice(0, need); if (need > 1) send.push(...g.filter(r => r.k === 'can')); send.forEach(r => r.wv = w + 1); A.w = w + 1; A.next = sec + D.gap * (viel ? 1 + Math.min(1, sec / 1500) : 1); }
  }
  if ((S.t / 20 | 0) % 3 === 0) for (let w = Math.max(1, (A.w || 0) - 3); w <= (A.w || 0); w++) { const g = regs.filter(r => r.wv === w && r.st === 'form'); if (g.length) welle(g); }
}
/* Schwer: Ein eigener Trupp nimmt anderen die Goldminen ab und sichert den Platz, bis dort die eigene Mine steht */
function goldzug(o, A, sec, regs, frei, H, raid, welle) {
  const g = regs.filter(r => r.wv === GZ), Z = A.gz, heim = () => { g.forEach(r => { r.wv = 0; cmdMove([r], H[0].x, H[0].y + (H[0].y < W / 2 ? 190 : -190)); }); A.gz = null; A.gn = sec + 150; };
  if (Z) {
    const b = S.blds.find(b => b.k === 'mine' && hyp(b.x - Z.x, b.y - Z.y) < 60), G = g.filter(r => r.st === 'form'); if (!g.length) { A.gz = null; A.gn = sec + 210; return; }
    if (b && feind(b.o, o)) { if (sec - Z.t > 260 || (S.bund && b.o)) return heim(); if (G.length && (S.t / 20 | 0) % 3 === 0) welle(G, b); return; }
    if (!Z.h) { Z.h = sec; ev({ e: 'goldweg', o, was: Z.o, x: Z.x, y: Z.y }); }
    if (sec - Z.h > 110 || (b && b.o === o && b.done >= 1 && guardOf(b))) return heim();
    for (const r of G) if (!r.ord && !r.eng && hyp(r.cx - Z.x, r.cy - Z.y) > 170) cmdMove([r], Z.x + 70, Z.y + 70, { am: true }); return;
  }
  if (raid || sec < 540 || sec < (A.gn || 0)) return; const L = frei.filter(r => r.k !== 'can' && !held(r.k) && !r.wv); if (L.length < 3) return;
  const M = S.blds.filter(b => b.k === 'mine' && b.r === 'gold' && b.done >= 1 && !b.br && feind(b.o, o) && (!S.bund || !b.o)).map(b => { const w = guardOf(b); return [b, Math.min(...H.map(h => hyp(h.x - b.x, h.y - b.y))) + (w ? 500 : 0) + (S.blds.some(h => h.k === 'hall' && h.o === b.o && hyp(h.x - b.x, h.y - b.y) < 950) ? 900 : 0) + rnd() * 500, w]; }).filter(q => q[1] < 4200).sort((a, b) => a[1] - b[1])[0]; if (!M) { A.gn = sec + 60; return; }
  const n = M[2] ? 4 : 3; if (L.length < n) return; A.gz = { x: M[0].x, y: M[0].y, o: M[0].o, t: sec }; L.slice(0, n).forEach(r => r.wv = GZ);
}
/* Versperrt eine Schranke den Weg? Dann den zugehörigen Posten liefern */
function barrier(o, x0, y0, x1, y1) {
  who = o; const p = path(x0, y0, x1, y1), e = p[p.length - 1], [fx, fy] = freeNear(x1, y1); if (hyp(e[0] - fx, e[1] - fy) < 60) return null;
  ghost = true; const q = path(x0, y0, x1, y1); ghost = false; let x = x0, y = y0;
  for (const [a, b] of q) { const n = Math.ceil(hyp(a - x, b - y) / 10); for (let i = 1; i <= n; i++) { const c = cell(x + (a - x) * i / n, y + (b - y) * i / n); if (block[c] >= 10 && block[c] !== 10 + o) { const cx = c % N, cy = c / N | 0; return S.blds.find(t => t.k === 'post' && t.o !== o && t.done >= 1 && (t.wall.includes(c) || (cx >= t.cx && cx < t.cx + 2 && cy >= t.cy && cy < t.cy + 2))) || null; } } x = a; y = b; }
  return null;
}
function report(o, A, sec, D, self) { A.found = 1; A.next = sec + D.lead; ev({ e: 'found', o, self, foe: NP > 2 ? A.foe : 1 - o }); }

/* ---------- Der Drache ----------
   Er schläft auf seinem Berg in der Kartenmitte. Ab einer bestimmten Zeit lockt ihn das Gold: Er fliegt bevorzugt zu dem, der am meisten fördert, und brennt eine Mine nieder.
   Schüsse vertreiben ihn recht schnell, töten kann ihn nur ein riesiges Heer. Wer es an seinem Horst versucht und scheitert, bekommt Besuch in der Stadt. Wunden heilen langsam. */
const DRA = { peace: [Infinity, 420, 1700, 60, 2, 40], easy: [840, 340, 1500, 80, 2, 45], mid: [600, 230, 2000, 65, 4, 70], hard: [480, 170, 3800, 50, 6, 90] }; // erster Flug (s), Abstand (s), Schreckschwelle je Angriff, Vorwarnung (s), Gebäude je Raubzug, Dauer (s)
const zorn = D => Math.min(.6, (D.fl || 0) * .08); // mit jedem Raubzug wird er dreister
const waehle = L => L[rnd() * L.length | 0];
const umkreis = (x, y, R, f) => { const q = Math.ceil(R / 40), cx = x / 40 | 0, cy = y / 40 | 0; for (let o = 0; o < NP; o++) for (let j = Math.max(0, cy - q); j <= Math.min(GN - 1, cy + q); j++) for (let i = Math.max(0, cx - q); i <= Math.min(GN - 1, cx + q); i++) for (const m of grid[o][j * GN + i]) if (m.hp > 0) { const d = hyp(m.x - x, m.y - y); if (d < R) f(m, d, o); } };
const kuppel = (o, x, y) => { for (const h of S._H || []) if (h.o === o && h.k === 'mage' && hyp(h.cx - x, h.cy - y) < UNITS.mage.aura) return h; return null; };
function feuerstoss(D, x, y, R) { // ein Atemzug: alles im Umkreis verbrennt, unter der Kuppel eines Zauberers kommt fast nichts an
  D.at = S.t; D.fx = x; D.fy = y; ev({ e: 'dfeuer', x: D.x, y: D.y, tx: x, ty: y, r: R }); const L = [], K = {}; umkreis(x, y, R, (m, d, o) => L.push([m, d, o]));
  for (const [m, d, o] of L) { const k = kuppel(o, m.x, m.y); if (k) K[k.id] = k; hurt(m, (125 - 80 * d / R) * (k ? .1 : 1) * (m._r.k === 'chef' || m._r.k === 'troll' ? 1.6 : 1), null, false, -1); }
  let tote = 0; for (const p of S.peas) if (!p.in && hyp(p.x - x, p.y - y) < R) { const k = kuppel(p.o, p.x, p.y); if (k) K[k.id] = k; else { p.tot = tote = 1; ev({ e: 'die', x: p.x, y: p.y, d: p.d, o: p.o, k: 'peas' }); } } if (tote) S.peas = S.peas.filter(p => !p.tot);
  for (const b of S.blds.slice()) if (hyp(b.x - x, b.y - y) < R * .75 + 16) { const k = kuppel(b.o, b.x, b.y); if (k) K[k.id] = k; else sengen(D, b); }
  for (const i in K) ev({ e: 'schild', x: K[i].cx, y: K[i].cy, tx: x, ty: y, o: K[i].o });
}
function sengen(D, b) { // Gebäude fangen Feuer und fallen nach mehreren Treffern; Rathäuser halten stand
  if (b.k === 'hall') { b.gl = 2; b.gt = S.t; b.hs = Math.max(b.hs || 0, S.t + 8 * HZ); return; } if (b.k === 'bridge') return; if (S.t - (b.gt || -999) > 400) b.gl = 0; b.gt = S.t; b.gl = (b.gl || 0) + 1; if (b.gl < (b.k === 'post' || b.k === 'tower' ? 5 : b.k === 'mine' ? 6 : b.k === 'house' ? 4 : 6) && b.done >= 1) return;
  const g = b.k === 'mine' && b.r === 'gold' ? Math.round(Math.min(2500, S.pl[b.o].gold * .25)) : 0; S.pl[b.o].gold -= g; D.hort += g; D.n++; if (b.gar) b.gar = Math.ceil(b.gar / 2);
  ev({ e: 'dbrand', o: b.o, k: b.k, r: b.r, x: b.x, y: b.y, g }); rmBld(b); (S.ruin = S.ruin || []).push({ x: b.x, y: b.y, w: BLD[b.k].w, h: BLD[b.k].h, t: S.t, v: b.id % 3 });
}
function treffer(D, o, x, y, dmg, k, d) { // ein Schuss auf den Drachen
  const a = Math.atan2(D.y - y, D.x - x), h = rnd() < clamp(.62 - .4 * d / 300, .2, .62); if (rnd() < .4) ev({ e: 'shot', x, y, tx: D.x + (rnd() - .5) * 60, ty: D.y - 110 * D.h + (rnd() - .5) * 30, a, h, hi: k, sp: S.race[o] ? 1 : undefined });
  if (h) { D.hp -= dmg; D.wund += dmg; D.by[o] += dmg; D.lh[o] = S.t; }
}
function beschuss(D) { // wer ihn in Reichweite hat, schießt; den Schlafenden stört nur, wer den Befehl dazu hat
  const ruhe = D.st === 'schlaf' || D.st === 'heiss';
  for (const r of S.regs) { if (!gun(r) || !r.men.length || (r.fh && !r.dz) || (ruhe && !r.dz) || (r.k === 'can' && D.st !== 'wehr' && !ruhe)) continue; const U = UNITS[r.k], d0 = hyp(r.cx - D.x, r.cy - D.y); if (d0 > U.range + 170 || (r.mv && r.k !== 'cav') || S.pl[r.o].iron < 1) continue;
    const g = beimHeld(r.o, r.cx, r.cy) ? AURA.d : 1; for (const m of r.men) { if (m.ld > 0 || m.fd || rnd() < .8) continue; const d = hyp(m.x - D.x, m.y - D.y); if (d > U.range + 20) continue; m.ld = U.load * (.9 + rnd() * .2); m.sh = 8; m.sa = m.d = Math.atan2(D.y - m.y, D.x - m.x); S.pl[r.o].iron -= .12; treffer(D, r.o, m.x, m.y, (r.k === 'can' ? 420 : r.k === 'mage' ? 60 : r.k === 'wurf' ? 45 : 60) * g, undefined, r.k === 'can' ? 120 : d); } }
  if (!ruhe) for (const b of S.blds) if (b.gar > 0 && rnd() < b.gar / 120 && S.pl[b.o].iron > .2) { const d = hyp(b.x - D.x, b.y - D.y); if (d < BLD[b.k].rng + 60) { b.sh = 12; b.ga = Math.atan2(D.y - b.y, D.x - b.x); S.pl[b.o].iron -= .12; treffer(D, b.o, b.x, b.y, 90, 1, d); } }
}
function fliege(D, x, y, v, h) { // weiche Kurven statt Knicke
  const a = Math.atan2(y - D.y, x - D.x), w = clamp(angd(D.d, a), -2.6 * DT, 2.6 * DT); D.d = angd(0, D.d + w); const d = hyp(x - D.x, y - D.y), t = d < 160 ? .35 + d / 260 : 1, q = Math.abs(angd(D.d, a)) > 1.2 ? .55 : 1; D.x += Math.cos(D.d) * v * t * q * DT; D.y += Math.sin(D.d) * v * t * q * DT; D.h += clamp(h - D.h, -.5 * DT, .5 * DT); return d;
}
function beute(D, ohne) { // Ziel aussuchen: erst Rache, dann Gold
  const lebt = o => !S.out[o] && S.blds.some(b => b.o === o && b.k === 'hall'), R = [0, 1, 2, 3].filter(o => D.wut[o] && lebt(o)); if (R.length && ohne === undefined) { const o = waehle(R), h = hallOf(o); D.wut[o] = 0; return h && { o, w: 1, x: h.x, y: h.y }; }
  if (DRA[S.diff][0] === Infinity) return null; const M = S.blds.filter(b => b.k === 'mine' && b.r === 'gold' && b.done >= 1), G = [0, 1, 2, 3].map(o => M.filter(b => b.o === o).reduce((a, b) => a + staff(b), 0) + (M.some(b => b.o === o) ? 1 : 0)); if (!M.length) return null;
  D.seit = D.seit || [0, 0, 0, 0]; G.forEach((v, o) => { G[o] = v * (1 + .7 * D.seit[o]); }); if (ohne !== undefined) { G[ohne] = 0; G[0] = 0; } if (!Math.max(...G)) return null; // wer lange verschont blieb, rückt nach vorn
  let o = G.indexOf(Math.max(...G)); if (rnd() < .4) { let q = rnd() * G.reduce((a, b) => a + b, 0); for (o = 0; o < 3 && (q -= G[o]) > 0; o++); if (!G[o]) o = G.indexOf(Math.max(...G)); } D.seit = D.seit.map((v, i) => i === o ? 0 : v + 1);
  const b = M.filter(b => b.o === o).sort((a, b) => staff(b) - staff(a))[0]; return { o, w: 0, b: b.id, x: b.x, y: b.y };
}
function brennpunkt(D, R, o) { // wohin der nächste Feuerstoß geht: dichtester Haufen unter ein paar Stichproben
  let q = null, bn = 3; const L = []; for (const r of S.regs) if (r.men.length && (o === undefined || r.o === o || S.t - D.lh[r.o] < 200) && hyp(r.cx - D.x, r.cy - D.y) < R + 60) L.push(r);
  for (let i = 0; i < 9 && L.length; i++) { const r = waehle(L), m = r.men[rnd() * r.men.length | 0], d = hyp(m.x - D.x, m.y - D.y); if (d > R) continue; let n = men4(m.x, m.y, r.o, 60, 40) * (kuppel(r.o, m.x, m.y) ? .3 : 1); if (S.t - D.lh[r.o] < 160) n *= 1.4; if (n > bn) { bn = n; q = m; } } return q;
}
const schreck = D => (DRA[S.diff] || DRA.mid)[2] * (1 + zorn(D)) * (D.T && D.T.w ? 1.4 : 1);
function heim(D) { D.st = 'heim'; D.T = null; }
function drache() {
  const D = S.dr; if (!D || D.st === 'tot' || D.st === 'schau') return; const M = W / 2, Z = DRA[S.diff] || DRA.mid; D.px = D.x; D.py = D.y; D.ph = D.h; D.pd = D.d; if (!D.nx) D.nx = Z[0] === Infinity ? 1e9 : Math.round(Z[0] * (.9 + rnd() * .25)) * HZ;
  beschuss(D); if (D.hp <= 0) return drachentod(D);
  if (S.t % 20 === 0 && D.st !== 'wehr' && D.st !== 'raub') D.hp = Math.min(HORT.hp, D.hp + HORT.hp / 600); // zehn Minuten bis zur vollen Gesundheit
  if (D.st === 'schlaf' || D.st === 'heiss') {
    D.x += (M - D.x) * .1; D.y += (M - D.y) * .1; D.h = Math.max(0, D.h - DT * .5); const q = D.lh.findIndex(t => S.t - t < 5);
    if (q >= 0) { D.st = 'wehr'; D.T = null; D.wund = 0; D.by = D.by.map((v, o) => o === q ? v : 0); ev({ e: 'dwach', o: q, x: M, y: M }); return; }
    if (D.st === 'schlaf' && S.t >= D.nx) { D.T = beute(D); if (!D.T) { D.nx = S.t + 60 * HZ; return; } D.st = 'heiss'; D.bis = S.t + Z[3] * HZ; ev({ e: 'dheiss', o: D.T.o, w: D.T.w, x: D.T.x, y: D.T.y }); }
    if (D.st === 'heiss' && S.t >= D.bis) { D.st = 'flug'; D.wund = 0; D.n = 0; D.kette = 0; D.fl = (D.fl || 0) + 1; } return;
  }
  if (D.st === 'flug') { const T = D.T; if (T.b && !bById.get(T.b)) { const h = hallOf(T.o); T.b = 0; if (!h) return heim(D); } if (fliege(D, T.x, T.y, 185, 1) < 130) { D.st = 'raub'; D.bis = S.t + Z[5] * HZ; D.wa = D.d; ev({ e: 'dda', o: T.o, w: T.w, x: T.x, y: T.y }); } if (D.wund > schreck(D)) { ev({ e: 'dflucht', o: T.o, x: D.x, y: D.y }); heim(D); } return; }
  if (D.st === 'raub') {
    const T = D.T; D.wa += DT * .8; fliege(D, T.x + Math.cos(D.wa) * 105, T.y + Math.sin(D.wa) * 90, 105, .8);
    if (S.t - (D.at || 0) > (T.w ? 24 : 32)) { // mal auf Truppen, sonst auf das Ziel, danach auf alles in der Nähe, Minen zuerst
      let q = rnd() < .38 ? brennpunkt(D, 300, T.o) : null, b = null; if (!q) { b = T.b && bById.get(T.b); if (!b) { let bd = 640; for (const c of S.blds) if (c.o === T.o && c.k !== 'hall' && c.k !== 'bridge') { const d = hyp(c.x - T.x, c.y - T.y) - (c.gl && S.t - c.gt < 400 ? 300 : 0) - (c.k === 'mine' ? 160 : 0) + (kuppel(c.o, c.x, c.y) ? 500 : 0); if (d < bd) { bd = d; b = c; } } } q = b || brennpunkt(D, 300, T.o); }
      if (q) { if (hyp(q.x - D.x, q.y - D.y) < 330) feuerstoss(D, q.x, q.y, T.w ? 70 : 60); if (b && hyp(b.x - T.x, b.y - T.y) > 60) { T.x += (b.x - T.x) * .4; T.y += (b.y - T.y) * .4; } } else D.at = S.t; }
    if (D.wund > schreck(D)) { ev({ e: 'dflucht', o: T.o, x: D.x, y: D.y }); return heim(D); }
    if (S.t >= D.bis || (D.n >= Z[4] + (T.w ? 2 : 0) + ((D.fl || 0) / 4 | 0) && S.t - D.at > 25)) { ev({ e: 'dsatt', o: T.o, n: D.n, x: D.x, y: D.y }); // unbehelligt geblieben: oft gleich weiter zum Nächsten
      if (!T.w && !D.kette && D.hp > HORT.hp * .5 && D.wund < schreck(D) * .4 && rnd() < ({ easy: .2, mid: .5, hard: .75 }[S.diff] || 0)) { const q = beute(D, T.o); if (q) { D.T = q; D.kette = 1; D.st = 'flug'; D.wund = 0; D.n = 0; return; } } return heim(D); } return;
  }
  if (D.st === 'wehr') { // am Horst angegriffen: Er kreist um den Berg und verbrennt den dichtesten Haufen
    D.wa = (D.wa || 0) + DT * .75; fliege(D, M + Math.cos(D.wa) * 100, M + Math.sin(D.wa) * 95, 125, .75);
    if (S.t - (D.at || 0) > 27) { const q = brennpunkt(D, 430); if (q) feuerstoss(D, q.x, q.y, 68); else D.at = S.t; }
    const f = [0, 1, 2, 3].filter(o => D.by[o] > 0); if (S.t - Math.max(...D.lh) > 8 * HZ && !f.some(o => men4(M, M, o, 460, 1))) { for (const o of f) { D.wut[o] = 1; D.by[o] = 0; ev({ e: 'dzorn', o }); } D.nx = Math.min(D.nx, S.t + 75 * HZ); heim(D); } return;
  }
  if (D.st === 'heim' && fliege(D, M, M, 165, 1) < 70) { D.st = 'schlaf'; D.wund = 0; if (!D.wut.some(v => v)) D.by = [0, 0, 0, 0]; if (!(D.nx > S.t && D.wut.some(v => v))) D.nx = Z[0] === Infinity ? 1e9 : S.t + Math.round(Z[1] * (1 - zorn(D) * .7) * (.8 + rnd() * .4)) * HZ; }
}
function drachentod(D) { D.st = 'tot'; D.hp = 0; D.tt = S.t; D.h = Math.min(D.h, .9); const o = D.by.indexOf(Math.max(...D.by)); S.pl[o].gold += D.hort; for (const r of S.regs) r.dz = 0; ev({ e: 'dtot', o, g: D.hort, x: D.x, y: D.y }); D.hort = 0; }
/* Befehl: rund um den Berg verteilen und auf den Drachen schießen */
function cmdDrache(rs) {
  const D = S.dr; if (!D || D.st === 'tot') return false; rs = rs.filter(r => r.men.length && r.k !== 'scout'); if (!rs.length) return false; if (D.st === 'flug' || D.st === 'raub' || D.st === 'heim') { const T = D.T || D; cmdMove(rs, T.x, T.y, {}); return true; }
  const M = W / 2, L = []; for (let i = 0; i < rs.length; i++) { const r = rs[i], a0 = Math.atan2(r.cy - M, r.cx - M); let b = null, bd = 1e9; for (let q = HORT.r + 34; q < 420; q += 34) for (let j = 0; j < 40; j++) { const a = a0 + j / 40 * 6.283, x = M + Math.cos(a) * q, y = M + Math.sin(a) * q; if (block[cell(x, y)]) continue; let v = Math.abs(q - (r.k === 'can' ? 350 : r.k === 'mage' ? 260 : gun(r) ? 200 : 300)) * 1.6 + hyp(x - r.cx, y - r.cy) * .5; for (const t of L) { const d = hyp(t[0] - x, t[1] - y); if (d < 105) v += (105 - d) * 9; } if (v < bd) { bd = v; b = [x, y]; } } if (b) { L.push(b); cmdMove([r], b[0], b[1], { f: Math.atan2(M - b[1], M - b[0]) }); r.dz = 1; } } return true;
}

/* Bauern ohne Schutz laufen sofort zum Feind über, auch Orks und auch mitten im Dorf. Steht noch ein Verteidiger in der Nähe, geraten sie zwischen die Fronten. */
function bauernlos() {
  let tote = 0; const nah = NP > 2 ? 190 : 34, frei = []; // frei: Dörfer ohne einen einzigen Soldaten, in deren Mitte der Feind steht
  if (NP > 2) for (const h of S.blds) if (h.k === 'hall') { const f = foeAt(h.x, h.y, h.o, 340, 12); if (f >= 0 && !men4(h.x, h.y, h.o, DORF, 1) && !S.blds.some(b => b.o === h.o && b.gar > 0 && hyp(b.x - h.x, b.y - h.y) < 420)) frei.push([h.o, h.x, h.y, f]); }
  for (const p of S.peas) {
    const F = frei.find(q => q[0] === p.o && hyp(q[1] - p.x, q[2] - p.y) < DORF), f = F ? F[3] : foeAt(p.x, p.y, p.o, nah, NP > 2 ? 5 : 1); if (f < 0) { if (NP > 2 && !p.in && foeAt(p.x, p.y, p.o, 30, 1) >= 0 && rnd() < .3) { p.tot = tote = 1; ev({ e: 'die', x: p.x, y: p.y, d: p.d, o: p.o, k: 'peas' }); } continue; }
    if (NP < 3 && p.in) continue; const schutz = !F && (men4(p.x, p.y, p.o, NP > 2 ? 230 : 110, 3) > (NP > 2 ? 2 : 0) || (NP > 2 && S.blds.some(b => b.o === p.o && b.gar > 0 && hyp(b.x - p.x, b.y - p.y) < 260)));
    if (schutz) { if (!p.in && foeAt(p.x, p.y, p.o, 34, 1) >= 0 && rnd() < .3) { p.tot = tote = 1; grudge(p.o, f); ev({ e: 'die', x: p.x, y: p.y, d: p.d, o: p.o, k: 'peas' }); } continue; }
    ev({ e: 'grab', o: p.o, by: f, x: p.x, y: p.y }); grudge(p.o, f); if (p.in) { const b = bById.get(p.in); p.in = 0; if (b) { [p.x, p.y] = freeNear(b.x, b.y + BLD[b.k].h * 16 + 14); p.px = p.x; p.py = p.y; } } p.o = f; p.task = null; p._p = null; p.prev = null; p.au = 0;
  }
  if (tote) S.peas = S.peas.filter(p => !p.tot);
}

/* ---------- Takt ---------- */
function tick() {
  if (S.over >= 0) return; S.t++; budget = 8; S._H = S.regs.filter(r => held(r.k) && r.men.length);
  if (S.t % 20 === 0) for (const h of S._H) if (S.t - h.hit > 200) { const m = h.men[0], U = UNITS[h.k]; m.hp = Math.min(U.hp, m.hp + U.hp * .006); } // erholt sich nach dem Kampf
  for (let o = 0; o < NP; o++) for (const g of grid[o]) if (g.length) g.length = 0;
  for (const r of S.regs) for (const m of r.men) grid[r.o][clamp(m.y / 40 | 0, 0, GN - 1) * GN + clamp(m.x / 40 | 0, 0, GN - 1)].push(m);
  for (const p of S.peas) peasant(p);
  for (const r of S.regs) regiment(r);
  { const L = S.regs.slice(); if (S.t & 1) L.reverse(); for (const r of L) soldiers(r); }
  if (S.t % 20 === 0) {
    const E = Array(NP).fill(0); for (const r of S.regs) E[r.o] += r.men.length * wt(r.k); for (const p of S.peas) E[p.o]++; for (const b of S.blds) E[b.o] += b.gar || 0;
    for (let o = 0; o < NP; o++) S.pl[o].food = Math.max(0, S.pl[o].food - E[o] * ISST * mulOf(o));
    for (let o = 0; o < NP; o++) { const P = S.pl[o], c = paid(o) * SOLD * mulOf(o); P.np = P.gold < c ? 1 : 0; P.gold = Math.max(0, P.gold - c); }
    if (S.regs.some(r => !r.men.length && !r.rc)) { S.regs = S.regs.filter(r => r.men.length || r.rc > 0 || (rById.delete(r.id), false)); }
  }
  for (const b of S.blds.slice()) building(b);
  drache(); if (S.plan && S.plan.length && S.t % 10 === 4) plane(); if (S.t % 10 === 5) bauernlos();
  if (S.t % 20 === 11) fillUp(); if (S.t % 40 === 17) nachwuchs(); if (S.ruin && S.ruin.length && S.t % 20 === 3) S.ruin = S.ruin.filter(q => S.t - q.t < 240); // Brandstellen verschwinden nach zwölf Sekunden
  if (S.t % 5 === 0) fog();
  for (let o = 0; o < NP; o++) if (S.ai[o] && S.t % 20 === (7 + o * 5 - (NP < 3 ? 5 : 0)) % 20) ai(o); // reihum, damit kein Takt lang wird
  if (NP > 2 && S.t % 20 === 9) checkOut();
  if (S.t % 20 === 13 && !S.ai[0]) autopilot();
  if (S.t % 10 === 3 && !S.ai[0]) for (const r of S.regs) if (r.o === 0 && r.k === 'scout') explore(r);
}
const save = () => JSON.stringify(S, (k, v) => k[0] === '_' ? undefined : k === 'seen' ? v.join('') : typeof v === 'number' ? Math.round(v * 100) / 100 : v);
function load(s) { // Spielstand lesen, ältere Fassungen anpassen
  S = JSON.parse(s); NP = S.anz = S.anz || 2; S.out = S.out || Array(NP).fill(0); S.race = S.race || Array(NP).fill(0); setSize(S.W || 3200); S.seen = Array.from(S.seen, Number); S._ev = [];
  for (const r of S.regs) { delete r.morale; if (r.st === 'flee') { r.st = 'form'; r.ord = null; r.ax = r.cx; r.ay = r.cy; } } // ältere Stände kannten Moral und Flucht
  for (const r of S.regs) { if (r.form === 'ring') { r.form = 'line'; r.ax = r.cx; r.ay = r.cy; r.files = Math.ceil(r.men.length / 3); r.sl = 0; } if (S.v < 6) r.sg = 0; delete r.rp; delete r.rk; delete r.sp; delete r.bt; }
  if (S.v < 3 && S.auto) S.auto.guard = S.auto.def ? 1 : 0;
  if (S.v < 2) { S.map = 'open'; S.mts = []; S.river = []; S.fords = []; S.roads = []; S.pass = []; S.auto = autos(0); S.gd = null; S.pl.forEach(p => { p.arms = 72; p.horse = 20; }); S.blds.forEach(b => { if (b.k === 'stable') b.q = []; }); }
  for (const d of S.deps) if (!d.m) { // Stände vor den Massiven: die drei Kegel hinter der Mine werden zum Massiv, gesperrt bleibt, was gesperrt war
    const L = S.mts.filter(m => [[-48, -86, 52], [46, -92, 57], [4, -140, 60]].some(p => Math.abs(d.x + p[0] - m.x) < 1 && Math.abs(d.y + p[1] - m.y) < 1 && m.r === p[2])), frei = R => !S.blds.some(b => b.id !== d.b && hyp(b.x - d.x, b.y - d.y + 60) < R); for (const m of L) m.k = 4; d.m = L.length > 2 && frei(215) ? 1 : L.length && frei(140) ? 2 : 3; }
  for (const d of S.deps) if (d.v === undefined) d.v = (d.id >> 2) + (d.k === 'gold' ? 1 : 0) & 1;
  S.v = 7; S.W = W; index(); S.trees = S.trees.filter(t => terr[cell(t.x, t.y)] !== 3 || (forest[cell(t.x, t.y)]--, false)); fog();
  for (const p of S.peas) if (!p.in && terr[cell(p.x, p.y)] === 3) { [p.x, p.y] = freeNear(p.x, p.y); p.px = p.x; p.py = p.y; } // wer im Fels steht, tritt heraus
  for (const r of S.regs) for (const m of r.men) if (terr[cell(m.x, m.y)] === 3) { [m.x, m.y] = freeNear(m.x, m.y); m.px = m.x; m.py = m.y; }
  return S; }

root.Sim = { feuerstoss, mut: D => 1 - D.wund / schreck(D), frist: D => D.T ? (D.st === 'heiss' ? Math.max(0, D.bis - S.t) / HZ : 0) + (D.st === 'heiss' || D.st === 'flug' ? Math.max(0, hyp(D.T.x - D.x, D.T.y - D.y) - 130) / 178 : 0) : 0, planen, reicht, cmdDrache, HORT, fremdLand, WUCHS, hero, held, AURA, fremd, feind, paid, payCap, umweg, mills, NAEHRT, hallOf, costOf, postSpot, postWall, bridgeSpot, cmdSiege, cmdGarrison, garCap, guardOf, capMax, autos, builders, STOCK, staff, jobCount, riverD, SIZES, sendScout, homeScout, get W() { return W; }, C, get N() { return N; }, HZ, RES, UNITS, BLD, PEAS, DIFF, newGame, tick, save, load, get S() { return S; }, build, canPlace, canPay, train, cancel, rmBld, cmdPeas, cmdMove, cmdAttack, setForm, halt, spawnReg, slot, offs, popOf, capOf, inMine, workers, bdist, lakeR, index, isForest: (x, y) => forest[cell(x, y)] > 0, hyp, clamp, bld: id => bById.get(id), reg: id => rById.get(id), rnd };
})(typeof window !== 'undefined' ? window : globalThis);
