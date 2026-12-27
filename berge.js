/* Dragonsmoke – Berge als gerechnetes Relief: Höhenfeld aus gratigem Rauschen, Felsschichten, Licht und Schlagschatten, projiziert in die Schrägansicht des Spielfelds. */
(function () {
'use strict';
const K = .62, KH = .95;
const hash = (x, y, s) => { let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(s, 1274126177) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
const noise = (x, y, s) => { const X = Math.floor(x), Y = Math.floor(y); let u = x - X, v = y - Y; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); const a = hash(X, Y, s), b = hash(X + 1, Y, s), c = hash(X, Y + 1, s), d = hash(X + 1, Y + 1, s); return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v; };
const fbm = (x, y, s, n) => { let a = .5, o = 0; for (let i = 0; i < n; i++) { o += a * noise(x, y, s + i); x = x * 2.03 + 7.1; y = y * 2.03 + 3.7; a *= .5; } return o; };
const grat = (x, y, s, n) => { let a = .5, o = 0, w = 1; for (let i = 0; i < n; i++) { let v = 1 - Math.abs(noise(x, y, s + i) * 2 - 1); v *= v * w; w = Math.min(1, v * 1.6); o += a * v; x = x * 2.1 + 5.3; y = y * 2.1 + 9.1; a *= .5; } return o; };
const cl = (v, a, b) => v < a ? a : v > b ? b : v, sm = (a, b, v) => { const t = cl((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
/* o: x0,x1,y0,y1 Weltausschnitt um den Fußpunkt · top größte Höhe · S Bildpunkte je Einheit · h(x,y) Höhe · ader(x,y,h,steil) → [Farbe, Stärke] oder null · schnee Höhe der Schneegrenze · baum Anzahl Nadelbäume */
function relief(o) {
  const { x0, x1, y0, y1, top, S } = o, W = x1 - x0, D = y1 - y0, G = 2, gw = W * 1 + 1, gd = D * 1 + 1, H = new Float32Array(gw * gd); // Höhen im Einheitsraster
  for (let j = 0; j < gd; j++) for (let i = 0; i < gw; i++) H[j * gw + i] = Math.max(0, o.h(x0 + i, y0 + j));
  const at = (x, y) => { x = cl(x - x0, 0, gw - 1.01); y = cl(y - y0, 0, gd - 1.01); const i = x | 0, j = y | 0, u = x - i, v = y - j, k = j * gw + i; return (H[k] * (1 - u) + H[k + 1] * u) * (1 - v) + (H[k + gw] * (1 - u) + H[k + gw + 1] * u) * v; };
  const B = new Float32Array(gw * gd), T = new Float32Array(gw * gd), rad = 9; // unscharfe Höhe für Mulden und Kanten
  for (let j = 0; j < gd; j++) { let s = 0; for (let i = -rad; i < gw; i++) { s += H[j * gw + Math.min(gw - 1, i + rad)]; if (i - rad - 1 >= 0) s -= H[j * gw + i - rad - 1]; if (i >= 0) T[j * gw + i] = s / Math.min(2 * rad + 1, i + rad + 1); } }
  for (let i = 0; i < gw; i++) { let s = 0; for (let j = -rad; j < gd; j++) { s += T[Math.min(gd - 1, j + rad) * gw + i]; if (j - rad - 1 >= 0) s -= T[(j - rad - 1) * gw + i]; if (j >= 0) B[j * gw + i] = s / Math.min(2 * rad + 1, j + rad + 1); } }
  const Sh = new Float32Array(gw * gd); { const lx = -.80, ly = -.42, lz = .84; for (let j = 0; j < gd; j++) for (let i = 0; i < gw; i++) { const h = H[j * gw + i]; let m = 0; for (let t = 5; t < 190; t += 5 + t * .06) { const X = i + lx * t, Y = j + ly * t; if (X < 0 || Y < 0) break; const q = H[(Y | 0) * gw + (X | 0)] - h - t * lz; if (q > m) m = q; if (h + t * lz > top) break; } Sh[j * gw + i] = sm(0, 7, m) * sm(0, 16, gw - i) * sm(0, 8, gd - j); } } // Schlagschatten von links oben
  const cw = Math.round(W * S), oy = top * KH - y0 * K, ch = Math.round((oy + y1 * K) * S), c = document.createElement('canvas'); c.width = cw; c.height = ch; const g = c.getContext('2d'), I = g.createImageData(cw, ch), P = I.data, tief = new Float32Array(cw * ch).fill(-1e9), st = 1 / (S * 1.15);
  const lum = (x, y) => { const e = 1.3, dx = (at(x + e, y) - at(x - e, y)) / (2 * e), dy = (at(x, y + e) - at(x, y - e)) / (2 * e), l = Math.hypot(dx, dy, 1); return [-dx / l, -dy / l, 1 / l]; };
  for (let px = 0; px < cw; px++) { const x = x0 + (px + .5) / S; let hor = ch;
    for (let y = y1 - .5; y > y0; y -= st) {
      const h = at(x, y), sy = (y * K - h * KH + oy) * S, q = Math.max(0, Math.floor(sy)); if (q >= hor) continue;
      const sh = Sh[(Math.min(gd - 1, y - y0) | 0) * gw + (Math.min(gw - 1, x - x0) | 0)];
      if (h < .6) { for (let p = q; p < hor; p++) { const k = (p * cw + px) * 4; P[k] = 24; P[k + 1] = 30; P[k + 2] = 14; P[k + 3] = Math.max(P[k + 3], 105 * sh); tief[p * cw + px] = y; } hor = q; continue; }
      const n = lum(x, y), steil = 1 - n[2], f1 = fbm(x * .05, y * .05, 71, 3), f2 = noise(x * .42, y * .42, 5), f3 = noise(x * 1.3, h * 1.3 + y, 9), li = cl(n[0] * -.62 + n[1] * .30 + n[2] * .72, 0, 1), mul = cl(.5 + (h - B[(Math.min(gd - 1, y - y0) | 0) * gw + (Math.min(gw - 1, x - x0) | 0)]) * .045, 0, 1);
      const sch = (h + f1 * 26 + x * .10) * .115, sb = sch - Math.floor(sch), lage = hash(Math.floor(sch), 3, 8); // Gesteinsschichten
      let r = 132 + lage * 26 + f1 * 22, gg = 121 + lage * 22 + f1 * 18, b = 101 + lage * 15 + f1 * 12; const fu = steil > .28 ? 1 - .17 * sm(.3, 0, sb) * sm(.46, .74, f3 * .5 + f1 * .8) + .08 * sm(.6, .95, sb) : 1; r *= fu; gg *= fu; b *= fu;
      const gras = sm(.34, .16, steil + (f2 - .5) * .22) * sm(o.gras || 52, 14, h + (f1 - .5) * 40); r += (104 - r) * gras; gg += (120 - gg) * gras; b += (62 - b) * gras;
      if (o.schnee) { const w = sm(o.schnee - 6, o.schnee + 9, h + (f1 - .5) * 34 + (f2 - .5) * 9 - steil * 20); r += (243 - r) * w; gg += (246 - gg) * w; b += (250 - b) * w; }
      if (o.ader) { const a = o.ader(x, y, h, steil); if (a) { r += (a[0] - r) * a[3]; gg += (a[1] - gg) * a[3]; b += (a[2] - b) * a[3]; } }
      const d = .92 + f2 * .10 + f3 * .10, L = (.47 + .90 * li * (1 - sh * .62)) * (.62 + .56 * mul) * d, kalt = 1 - li; r *= L; gg *= L * (1 + kalt * .012); b *= L * (1 + kalt * .10); const al = sm(.6, o.weich || 5, h) * 255;
      for (let p = q; p < hor; p++) { const k = (p * cw + px) * 4, A = P[k + 3] ? 1 : 1; P[k] = r; P[k + 1] = gg; P[k + 2] = b; P[k + 3] = Math.max(al, 105 * sh); tief[p * cw + px] = y; } hor = q; if (hor <= 0) break;
    } }
  g.putImageData(I, 0, 0); g.save(); g.scale(S, S); g.translate(-x0, oy);
  if (o.baum) { const L = []; let i = 0; for (let n = 0; n < 4000 && L.length < o.baum; n++) { const x = x0 + 12 + hash(n, 1, o.s) * (W - 24), y = y0 + 10 + hash(n, 2, o.s) * (D - 20), h = at(x, y); if (h < 2 || h > (o.gras || 52) * 1.05 || 1 - lum(x, y)[2] > .33 || noise(x * .03, y * .03, o.s + 3) < .46 || (o.frei && o.frei(x, y))) continue; const X = Math.round((x - x0) * S), Y = Math.round((y * K - h * KH + oy) * S); if (Y < 2 || Y >= ch || Math.abs(tief[Y * cw + X] - y) > 6) continue; L.push([x, y * K - h * KH, y, 11 + hash(n, 4, o.s) * 8, hash(n, 5, o.s)]); i++; }
    L.sort((a, b) => a[2] - b[2]); for (const [x, y, , h, q] of L) tanne(g, x, y, h, q); }
  g.restore(); return { c, ox: -x0, oy, w: W, h: ch / S, at };
}
const poly = (g, P, c) => { g.fillStyle = c; g.beginPath(); P.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.closePath(); g.fill(); };
function tanne(g, x, y, h, q) { g.fillStyle = 'rgba(16,22,10,.35)'; g.beginPath(); g.ellipse(x + h * .2, y + .6, h * .36, h * .14, 0, 0, 7); g.fill(); for (let i = 0; i < 3; i++) { const b = y - h * (.08 + i * .25), w = h * (.34 - i * .075), t = b - h * .44, c = q < .5 ? ['#27401f', '#3f5f30'] : ['#2b4526', '#486a38']; poly(g, [[x - w, b], [x + w, b], [x, t]], c[0]); poly(g, [[x - w, b], [x - w * .1, b + .8], [x, t]], c[1]); } }
const kegel = (x, y, a, b, h, r) => { const d = Math.hypot(x - a, (y - b)) / r; return d >= 1 ? 0 : h * Math.pow(1 - d, 1.12); };
const weichmax = (a, b, k) => { const h = Math.max(0, k - Math.abs(a - b)) / k; return Math.max(a, b) + h * h * k * .25 * Math.min(1, Math.min(a, b) / 10); };
function form(L, s, kr = 1) { return (x, y) => { const wx = x + (fbm(x * .022, y * .022, s + 40, 3) - .44) * 46, wy = y + (fbm(x * .022 + 9, y * .022, s + 50, 3) - .44) * 46; let h = 0; for (const p of L) h = weichmax(h, kegel(wx, wy, ...p), 14); if (h <= 0) return 0; const g = grat(x * .021, y * .021, s, 5); return h * (.66 + g * .78 * kr) + (fbm(x * .11, y * .11, s + 9, 3) - .44) * Math.min(h, 26) * .5; }; }
/* Einzelberg, Fußkreis 60 um den Ursprung */
const EIN = [[[-8, -10, 104, 84], [34, 6, 62, 56]], [[14, -12, 92, 82], [-32, 4, 66, 58]], [[-2, -14, 98, 86], [-38, 12, 44, 46], [36, 12, 46, 46]]];
const berg = v => relief({ x0: -104, x1: 112, y0: -98, y1: 84, top: 124, S: 3, h: form(EIN[v], 100 + v * 31), schnee: 66, gras: 30, baum: 26, s: v + 1 });
/* Massiv mit Erznische: Der Fels umschließt den Bauplatz (|x| ≤ 36, −34 ≤ y ≤ 32) von drei Seiten, nach vorn ist er offen */
const FORM = { 1: [[[-66, -112, 104, 104], [60, -124, 118, 112], [2, -166, 126, 112], [0, -66, 96, 92], [-86, -48, 70, 66], [84, -50, 66, 64], [-92, -4, 42, 50], [92, -10, 34, 44]], [-176, 206, -262, 72, 158]], 2: [[[-46, -76, 82, 74], [42, -84, 94, 78], [0, -54, 84, 74], [-62, -28, 44, 44], [62, -32, 40, 42]], [-122, 142, -176, 66, 124]], 3: [[[0, -52, 74, 68], [-44, -24, 40, 36], [44, -28, 38, 36]], [-92, 104, -126, 60, 92]] };
function massiv(v, erz, gr, nur) {
  const m = v ? -1 : 1, [L0, [x0, x1, y0, y1, top]] = FORM[gr], L = L0.map(p => [p[0] * m, ...p.slice(1)]), f = form(L, 300 + v * 47 + gr * 11, .9), F = erz === 'gold' ? [255, 206, 74] : [190, 84, 44];
  const rand = (x, y) => { const w = (fbm(x * .07, y * .07, 17 + v, 3) - .44) * 18, k = sm(15, 38, Math.abs(x)), dx = Math.abs(x) - 45 - Math.max(0, y) * .22 + w, dy = -(y + 5 + 30 * k) + w * (.15 + .6 * k); return dx > 0 && dy > 0 ? Math.hypot(dx, dy) : Math.max(dx, dy); }; // die Wand springt in der Mitte bis ans Mundloch vor
  const o = { x0, x1, y0, y1, top, S: 2.5, schnee: gr === 1 ? 96 : 84, gras: 44, baum: [0, 60, 34, 14][gr], s: 20 + v, weich: 3, frei: (x, y) => rand(x, y) < 9,
    h: (x, y) => { const d = rand(x, y); if (d <= 0) return 0; const h = f(x, y) * sm(58, 32, y); return Math.min(h, d * 5.4 + (d > 6 ? 9 * noise(x * .1, y * .1, 3) : 0)); },
    ader: (x, y, h, steil) => { const r = rand(x, y); if (r > 24 || h > 76 || y > 4) return null; const mit = sm(46, 14, Math.abs(x)), u = noise(x * .055 + 3, (h - x * .35 * m) * .085, 61 + v), u2 = noise(x * .06 + 40, (h + x * .5 * m) * .075, 91 + v), a = Math.max(sm(.085 + mit * .03, .02, Math.abs(u - .5)), mit * sm(.09, .02, Math.abs(u2 - .5))), k = noise(x * .8, h * .8, 4), l = .8 + .5 * k; return a > .02 ? [F[0] * l, F[1] * l, F[2] * l, a * (.5 + .5 * sm(.35, .7, k)) * sm(24, 15, r)] : null; } }; return nur ? o : relief(o);
}
/* Drachenberg: breiter Stumpf mit Krater */
const horst = () => { const n = form([[0, 0, 200, 260]], 777, .7); return relief({ x0: -206, x1: 214, y0: -190, y1: 178, top: 128, S: 2, gras: 26, baum: 16, s: 9, weich: 4, h: (x, y) => { const a = Math.atan2(y, x), w = 1 + (fbm(Math.cos(a) * 2 + 5, Math.sin(a) * 2 + 5, 31, 3) - .44) * .34, d = Math.hypot(x, y) / w; if (d > 172) return 0; const auss = 92 * Math.pow(cl((172 - d) / 78, 0, 1), .9), r = grat(x * .02, y * .02, 700, 4), innen = 78 + 26 * sm(70, 92, d); return d < 94 ? innen + (r - .3) * 9 * sm(64, 90, d) : (104 + (r - .3) * 9) * (1 - sm(93, 118, d)) + auss * (.86 + r * .5) * sm(93, 118, d); } }); };
const M = {}; window.Berge = { hBerg: v => form(EIN[v], 100 + v * 31), hMassiv: (v, g) => massiv(v, 'gold', g, 1).h, berg: v => M['b' + v] || (M['b' + v] = berg(v)), massiv: (v, e, g) => M[v + e + g] || (M[v + e + g] = massiv(v, e, g)), horst: () => M.h || (M.h = horst()) };
})();
