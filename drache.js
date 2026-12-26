/* Dragonsmoke – der Drache als kleines 3D-Modell: Das Netz entsteht je Bild aus einer Haltung, WebGL malt es mit Schuppen, Licht und Umriss, das Ergebnis kommt als Bild ins Spielfeld. */
(function () {
'use strict';
const KY = .62, KZ = .785, R0 = 262; // Blickwinkel wie das Spielfeld · halbe Bildbreite in Spieleinheiten
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], len = a => Math.hypot(a[0], a[1], a[2]) || 1, nrm = a => mul(a, 1 / len(a)), mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const cl = (v, a, b) => v < a ? a : v > b ? b : v, sm = (a, b, v) => { const t = cl((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
/* ---------- Netz ---------- */
const FL = 9, V = new Float32Array(24000 * FL), I = new Uint16Array(90000); let nv = 0, ni = 0, skin = 0; // je Ecke: Ort, Normale, Stoff, u, v
const punkt = (p, m, u, v) => { const o = nv * FL; V[o] = p[0]; V[o + 1] = p[1]; V[o + 2] = p[2]; V[o + 3] = V[o + 4] = V[o + 5] = 0; V[o + 6] = m; V[o + 7] = u; V[o + 8] = v; return nv++; };
function normalen(i0, v0) { for (let i = i0; i < ni; i += 3) { const a = I[i] * FL, b = I[i + 1] * FL, c = I[i + 2] * FL, x1 = V[b] - V[a], y1 = V[b + 1] - V[a + 1], z1 = V[b + 2] - V[a + 2], x2 = V[c] - V[a], y2 = V[c + 1] - V[a + 1], z2 = V[c + 2] - V[a + 2], x = y1 * z2 - z1 * y2, y = z1 * x2 - x1 * z2, z = x1 * y2 - y1 * x2; for (const o of [a, b, c]) { V[o + 3] += x; V[o + 4] += y; V[o + 5] += z; } } for (let i = v0; i < nv; i++) { const o = i * FL, l = Math.hypot(V[o + 3], V[o + 4], V[o + 5]) || 1; V[o + 3] /= l; V[o + 4] /= l; V[o + 5] /= l; } }
/* Schlauch entlang P (Orte), R (Radien [seitlich, hoch]), up je Punkt; Stoff m */
function schlauch(P, R, m, seg = 12, up = [0, 0, 1], F) {
  const v0 = nv, i0 = ni, n = P.length; let u = 0;
  for (let i = 0; i < n; i++) {
    const T = nrm(sub(P[Math.min(n - 1, i + 1)], P[Math.max(0, i - 1)])), S = nrm(cross(up, T)), N = cross(T, S), [a, b] = R[i]; if (i) u += len(sub(P[i], P[i - 1])) / ((a + b) * .19 + 1.1); if (F) F.push({ p: P[i], T, S, N, a, b });
    for (let j = 0; j <= seg; j++) { const w = j / seg * 6.28319 + Math.PI, c = Math.cos(w), s = Math.sin(w); punkt(add(add(P[i], S, a * s), N, b * c), m, u, w - Math.PI * 2); }
  }
  const q = seg + 1; for (let i = 0; i < n - 1; i++) for (let j = 0; j < seg; j++) { const a = v0 + i * q + j, b = a + q; I[ni++] = a; I[ni++] = a + 1; I[ni++] = b; I[ni++] = b; I[ni++] = a + 1; I[ni++] = b + 1; }
  normalen(i0, v0); for (let i = 0; i < n; i++) { const a = (v0 + i * q) * FL, b = a + seg * FL, x = V[a + 3] + V[b + 3], y = V[a + 4] + V[b + 4], z = V[a + 5] + V[b + 5], l = Math.hypot(x, y, z) || 1; V[a + 3] = V[b + 3] = x / l; V[a + 4] = V[b + 4] = y / l; V[a + 5] = V[b + 5] = z / l; } // Naht glätten
}
const bogen = (a, b, c, n) => Array.from({ length: n + 1 }, (_, i) => { const t = i / n; return mix(mix(a, b, t), mix(b, c, t), t); });
const kegel = (a, b, c, r, m, n = 6, seg = 7) => { const P = bogen(a, b, c, n); schlauch(P, P.map((_, i) => { const k = r * (1 - i / n * .97); return [k, k]; }), m, seg, Math.abs(nrm(sub(c, a))[2]) > .9 ? [1, 0, 0] : [0, 0, 1]); };
const kugel = (c, a, b, d, m) => { const P = [], R = []; for (let i = 0; i <= 8; i++) { const w = i / 8 * Math.PI; P.push([c[0] - Math.cos(w) * a, c[1], c[2]]); R.push([Math.max(.02, Math.sin(w) * b), Math.max(.02, Math.sin(w) * d)]); } schlauch(P, R, m, 10); };
function flaeche(f, a, b, m) { const v0 = nv, i0 = ni; for (let i = 0; i <= a; i++) for (let j = 0; j <= b; j++) punkt(f(i / a, j / b), m, i / a, j / b); for (let i = 0; i < a; i++) for (let j = 0; j < b; j++) { const p = v0 + i * (b + 1) + j; I[ni++] = p; I[ni++] = p + 1; I[ni++] = p + b + 1; I[ni++] = p + b + 1; I[ni++] = p + 1; I[ni++] = p + b + 2; } normalen(i0, v0); }
const spline = (L, n) => { const o = []; for (let i = 0; i < L.length - 1; i++) { const a = L[Math.max(0, i - 1)], b = L[i], c = L[i + 1], d = L[Math.min(L.length - 1, i + 2)]; for (let k = 0; k < n; k++) { const t = k / n, t2 = t * t, t3 = t2 * t; o.push(b.map((_, q) => .5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t2 + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t3))); } } o.push(L[L.length - 1].slice()); return o; };
/* ---------- Haltung ---------- Stoffe: 0 Schuppen · 1 Horn · 2 Flughaut · 3 Auge · 4 Rachen · 5 Dunkles */
let maul = [0, 0, 0];
function bauen(o) {
  nv = ni = 0; const t = o.t, w = o.w, ruh = o.schlaf ? 1 : 0, B = o.bend || 0, fire = o.fire || 0, aim = o.aim || 0; let L;
  // Rückgrat: x, y, z, Radius seitlich, Radius hoch
  if (ruh) { const at = Math.sin(t * 1.1) * .9; L = []; for (let i = 0; i <= 17; i++) { const u = i / 17, q = 2.5 + u * 6.35, r = 60 - 9 * sm(.55, 1, u) + (u < .3 ? 10 * (1 - u / .3) : 0), rr = u < .5 ? 2 + 21 * sm(0, .5, u) : u < .78 ? 23 + 9 * sm(.5, .64, u) - 9 * sm(.66, .78, u) : 23 - 10 * sm(.78, 1, u); L.push([Math.cos(q) * r, Math.sin(q) * r * 1.0, rr * .8 + (u > .8 ? (u - .8) * 58 : 0), rr * 1.06, rr + (u > .4 && u < .8 ? at : 0)]); } }
  else { const s = Math.sin(t * 1.9), c = Math.sin(t * 1.9 - .9), d = Math.sin(t * 1.9 - 1.8), h = -Math.sin(w) * 5, k = fire * 9; L = [[-214, 26 * d - B * 78, 4 + 11 * d, 1.1, 1.1], [-186, 22 * d - B * 58, -3 + 9 * d, 3.2, 3.4], [-152, 15 * c - B * 36, -9 + 6 * c, 6, 6.6], [-116, 9 * c - B * 18, -10 + 4 * c, 9.6, 10.6], [-82, 4 * s - B * 6, -6 + 2 * s, 15, 16.6], [-48, 0, h * .6 - 1, 30, 31], [-14, 0, h - 3, 41, 40], [20, 0, h - 1, 40, 38], [48, 0, h + 5, 28, 29], [70 - k, aim * 5 + B * 3, h + 19, 17, 19], [86 - k, aim * 15 + B * 8, h + 38, 13, 14.4], [101 - k, aim * 28 + B * 13, h + 53, 11.4, 12.4], [119 - k * .6, aim * 42 + B * 18, h + 59 - fire * 6, 11, 11.6]]; }
  const Q = spline(L, 6), F = []; schlauch(Q.map(q => [q[0], q[1], q[2]]), Q.map(q => [q[3], q[4]]), 0, 22, [0, 0, 1], F); const nF = F.length, am = i => F[cl(Math.round(i * (nF - 1)), 0, nF - 1)];
  // Zackenkamm vom Nacken bis zum Schwanz
  for (let i = 0; i < 27; i++) { const u = .975 - i * .0345; if (u < .06) break; const f = am(u), h = (ruh ? 8 : 10.5) * (.35 + .8 * Math.sin(Math.min(1, (f.b + 4) / 34) * 1.57)) + 3, p = add(f.p, f.N, f.b - 1.5); kegel(add(p, f.T, 3), add(add(p, f.N, h * .62), f.T, -1), add(add(p, f.N, h), f.T, -h * .85), h * .3 + .6, 1, 3, 5); }
  if (!ruh) { const f = am(0), e = f.p, r = mul(f.T, -1), S = f.S, a = add(e, r, -8), sp = add(e, r, 26); flaeche((x, y) => { const g = y * 2 - 1, k = x < .4 ? x / .4 : (1 - x) / .6; return add(add(mix(a, sp, x), S, g * 15 * Math.pow(k, .8)), f.N, (1 - Math.abs(g)) * 2.4); }, 6, 6, 2); }
  // Beine
  const M = ruh ? null : F[Math.round(nF * .52)], P3 = (x, y, z) => add(add(add([-14, 0, L[6][2]], [1, 0, 0], x + 14), [0, 1, 0], y), [0, 0, 1], z), bein = (P, R, z) => { const q = spline(P, 4), n = q.length - 1; schlauch(q, q.map((_, i) => { const t = i / n * (R.length - 1), j = Math.min(R.length - 2, t | 0), r = R[j] + (R[j + 1] - R[j]) * (t - j); return [r, r * 1.08]; }), 0, 10); const e = P[P.length - 1], d = nrm(sub(e, P[P.length - 2])), S = nrm(cross([0, 0, 1], d)); for (const k of [-1, 0, 1]) { const a = add(add(e, S, k * 3.4), d, -2), b = add(add(a, d, z * .62), S, k * 3); kegel(a, b, add(add(b, d, z * .35), [0, 0, -1], z * .5), 2.7, 1, 4, 6); } };
  if (M) for (const s of [-1, 1]) { const g = Math.sin(t * 1.9 + s) * 1.5; bein([P3(-46, s * 20, -14), P3(-38, s * 33, -34), P3(-64, s * 33, -48 + g), P3(-86, s * 30, -49 + g)], [16, 14.5, 7.5, 5], 12); bein([P3(34, s * 24, -16), P3(27, s * 34, -36), P3(45, s * 33, -51 - g), P3(58, s * 29, -56 - g)], [11, 9.5, 5.6, 4.4], 10); }
  else { bein([[50, 34, 20], [40, 62, 14], [14, 74, 7], [2, 77, 5]], [11, 9, 6, 5], 10); }
  // Flügel
  const sch = ruh ? am(.7) : am(.6), wing = s => {
    const f = ruh ? sch : { p: [22, 0, L[7][2]], T: [1, 0, 0], S: [0, 1, 0], N: [0, 0, 1], a: 40, b: 38 }, sh = add(add(f.p, f.S, s * f.a * (ruh ? .55 : .62)), f.N, f.b * (ruh ? .74 : .66)), roll = s * B * .16;
    const a1 = ruh ? (s > 0 ? -.5 : -.62) : .2 + .56 * Math.sin(w) + roll, a2 = ruh ? a1 - .25 : a1 + .5 * Math.sin(w - 1.25) - .1, dir = a => add(mul(f.S, s * Math.cos(a)), f.N, Math.sin(a)), D1 = dir(a1), D2 = dir(a2), zu = ruh ? 0 : .5 + .5 * Math.sin(w - 1.57), G = 1 - .17 * zu;
    const X = (p, q) => add(add(add(sh, D1, Math.min(p, 78)), D2, Math.max(0, p - 78) * G), f.T, q), nn = nrm(cross(D2, f.T)), un = mul(nn, nn[2] > 0 ? -1 : 1);
    const pt = ruh ? { e: X(24, -34), h: X(17, 26), T: [X(38, -72), X(42, -68), X(44, -60), X(40, -52)], b: X(4, -62) } : { e: X(38, -16), h: X(82, 26), T: [X(222, -12 - 26 * zu), X(196, -78), X(150, -112), X(98, -112)], b: add(add([-52, 0, L[5][2]], [0, s, 0], 24), [0, 0, 1], 9) };
    schlauch(bogen(sh, add(mix(sh, pt.e, .5), un, -2), pt.e, 5), [10.5, 10, 9, 8, 7, 6.4].map(r => [r, r]), 0, 9); schlauch(bogen(pt.e, add(mix(pt.e, pt.h, .5), un, -1), pt.h, 5), [6.6, 6.8, 6.2, 5.4, 4.8, 4.6].map(r => [r, r]), 0, 9); kugel(pt.h, 5.2, 5.2, 5.2, 0);
    kegel(pt.h, add(add(pt.h, f.T, 11), D2, 2), add(add(pt.h, f.T, 17), un, 7), 3, 1, 4, 6);
    const fi = pt.T.map((e, i) => { const m = add(add(mix(pt.h, e, .5), f.T, ruh ? 0 : [20, 11, 2, -4][i]), un, ruh ? 0 : -9), K = bogen(pt.h, m, e, 8); schlauch(K, K.map((_, j) => { const r = 3.7 - j * .36; return [r, r]; }), 0, 7); return u => { const x = cl(u, 0, 1); return mix(mix(pt.h, m, x), mix(m, e, x), x); }; });
    for (let i = 0; i < 3; i++) flaeche((x, y) => { const k = Math.sin(y * Math.PI), z = x * (1 - k * (ruh ? .1 : .2)); return add(mix(fi[i](z), fi[i + 1](z), y), un, k * x * (ruh ? 2 : 11)); }, 9, 7, 2);
    const arm = y => y < .5 ? mix(pt.h, pt.e, y * 2) : mix(pt.e, sh, y * 2 - 1), end = y => { const k = Math.sin(y * Math.PI), e = mix(pt.T[3], pt.b, y); return add(mix(e, arm(y), k * .2), un, k * 9); }; flaeche((x, y) => { const a = y < .02 ? fi[3](x) : null; return a || add(mix(arm(y), end(y), x), un, Math.sin(y * Math.PI) * Math.sin(x * Math.PI) * (ruh ? 2 : 7)); }, 9, 9, 2);
    flaeche((x, y) => mix(arm(1 - y), add(mix(sh, pt.h, y), f.T, 3 * (1 - y)), x), 3, 6, 2);
  }; wing(-1); wing(1);
  // Kopf
  const e = am(1), kz = 1.32, hd = ruh ? nrm([e.T[0], e.T[1], -.42]) : nrm([Math.cos(aim * .9 + B * .35), Math.sin(aim * .9 + B * .35), -.26 - fire * .5]), hs = nrm(cross([0, 0, 1], hd)), hu = cross(hd, hs), H = (x, y, z) => add(add(add(e.p, hd, x * kz + 5), hs, y * kz), hu, z * kz), rohr = (A, m, seg = 14) => { const S = spline(A, 3); schlauch(S.map(q => H(q[0], 0, q[1])), S.map(q => [q[2] * kz, q[3] * kz]), m, seg, hu); };
  const J = .1 + fire * .62 + (ruh ? -.07 : .05 * Math.max(0, Math.sin(t * .7))), cj = Math.cos(J), sj = Math.sin(J), Kf = (x, z) => [x * cj - 0 + (z + 4) * sj * .0, -4 - x * sj + (z + 4) * cj];
  rohr([[-15, -1, 8.6, 9], [-8, .8, 11, 10.2], [0, 2.2, 12.2, 9.8], [8, 2.6, 11.4, 8.4], [15, 1.4, 8.2, 6.6], [24, -.2, 6.9, 5.2], [33, -.6, 6.6, 5], [39, -.8, 5.6, 4.6], [43, -1.6, 3, 2.6], [44.4, -2, .4, .4]], 0); // Schädel mit Schnauze
  { const S = spline([[-8, -4, 8.6, 4.4], [2, -4.6, 9, 3.8], [12, -4.8, 7, 3], [24, -4.6, 5.6, 2.5], [34, -4.4, 4.6, 2.2], [40, -4, 1.6, 1.2]], 3); schlauch(S.map(q => { const [a, b] = Kf(q[0] + 8, q[1]); return H(a - 8, 0, b - 1.4); }), S.map(q => [q[2] * kz, q[3] * kz]), 0, 12, hu); } // Unterkiefer
  if (J > .16) { const [a, b] = Kf(26, -2.5); kugel(H(9, 0, -5), 1, 1, 1, 4); flaeche((x, y) => { const X = x * 34, g = (y * 2 - 1) * (7.4 - x * 3), [q, z] = Kf(X, -1.6); return H(q - 6, g, z); }, 5, 4, 4); flaeche((x, y) => H(-4 + x * 40, (y * 2 - 1) * (7.6 - x * 2.8), -3.8), 5, 4, 4); }
  for (const s of [-1, 1]) {
    kegel(H(-6, s * 6.6, 8), H(-26, s * 15, 21), H(-49, s * 13.5, 19), 4.9 * kz, 1, 9, 9); kegel(H(-9, s * 9.6, 1.5), H(-22, s * 19, 3), H(-34, s * 19, 6), 3 * kz, 1, 6, 7); kegel(H(-9, s * 8, -5), H(-17, s * 14, -7), H(-25, s * 14, -8), 2.2 * kz, 1, 5, 6); // Hörner
    kegel(H(13, s * 7.4, 6.4), H(6, s * 11.6, 10.4), H(-4, s * 13, 12), 2.7 * kz, 0, 5, 7); // Brauenwulst
    if (ruh && !o.wach) kegel(H(13, s * 9.6, 3.4), H(9, s * 11.6, 3), H(4, s * 11.4, 4), 1.1, 5, 3, 5); else { kugel(H(8.6, s * 9.8, 4), 4.2, 3.1, 3.5, 3); kugel(H(10, s * 11.9, 4), 1.3, .9, 3, 5); }
    kugel(H(39.4, s * 3.7, 2.2), 1.8, 1.4, 1.5, 5); kegel(H(36, s * 3.4, 3.4), H(34, s * 4.2, 6.4), H(30, s * 4.4, 7.6), 1.9, 0, 3, 6);
    for (let i = 0; i < 5; i++) { const x = 39 - i * 6, a = H(x, s * (4.3 + i * .55), -3.6), g = i ? 3.4 : 5.2; kegel(a, add(a, hu, -g * .6), add(a, hu, -g * kz), 1.35, 1, 2, 5); if (J > .16 && i < 4) { const [q, z] = Kf(x + 3, -2), b = H(q - 8, s * (3.8 + i * .5), z); kegel(b, add(b, hu, 2), add(b, hu, 4), 1.1, 1, 2, 5); } }
  }
  kegel(H(34, 0, 3.6), H(33, 0, 8), H(28, 0, 11), 2.4 * kz, 1, 4, 6); kegel(H(20, 0, -8), H(18, 0, -11), H(13, 0, -13), 1.8 * kz, 1, 3, 5); maul = H(44, 0, -5);
}
/* ---------- WebGL ---------- */
let cvs, gl, prog, U = {}, tot = false, vb, ib, mm = [], sil;
const VS = `#version 300 es
in vec3 p;in vec3 n;in vec3 q;uniform vec4 R;uniform vec4 B;uniform float hull;uniform float fl;out vec3 N;out vec3 Q;out vec3 P;
void main(){vec3 a=p+n*hull*(q.x>.5&&q.x<1.5?.35:1.);vec3 b=vec3(a.x,a.y*B.x-a.z*B.y,a.y*B.y+a.z*B.x);vec3 m=vec3(n.x,n.y*B.x-n.z*B.y,n.y*B.y+n.z*B.x);
vec3 w=vec3(b.x*R.x-b.y*R.y,b.x*R.y+b.y*R.x,b.z);N=vec3(m.x*R.x-m.y*R.y,m.x*R.y+m.y*R.x,m.z);Q=q;P=p;
float sy=w.y*${KY}-w.z*${KZ}*(1.-fl);gl_Position=vec4(w.x*R.z,-sy*R.z,-(w.y*${KZ}+w.z*${KY})/900.,1.);}`;
const FS = `#version 300 es
precision highp float;in vec3 N;in vec3 Q;in vec3 P;uniform float mode;uniform float fire;uniform float zeit;out vec4 O;
void main(){if(mode>1.5){O=vec4(0.,0.,0.,1.);return;}if(mode>.5){O=vec4(.075,.03,.035,1.);return;}
vec3 n=normalize(N),L=normalize(vec3(-.52,.22,.83)),E=vec3(0.,${KZ},${KY});if(dot(n,E)<0.)n=-n;float d=dot(n,L),li=smoothstep(-.35,.95,d),m=Q.x;vec3 c,H=normalize(L+E);float sp=0.,gl=0.;
if(m<.5){float cs=cos(Q.z),bauch=smoothstep(.52,.72,-cs);float a=Q.y*1.55,b=Q.z*4.2;float row=floor(a);vec2 f=vec2(fract(b+.5*mod(row,2.))-.5,fract(a));float fw=max(fwidth(a),fwidth(b));float det=1.-smoothstep(.32,.75,fw);float r=length(vec2(f.x*1.15,f.y*.86));float rand=smoothstep(.42,.6,r),glanz=smoothstep(.5,.05,length(vec2(f.x,f.y-.38)));
vec3 rueck=vec3(.20,.045,.055),seite=vec3(.60,.10,.065),hell=vec3(.83,.25,.10);vec3 s=mix(seite,rueck,smoothstep(-.05,.95,cs));s=mix(s,hell,smoothstep(-.1,-.6,cs)*.75);s*=mix(1.,mix(1.12,.66,rand),det);s+=vec3(.16,.07,.04)*glanz*det*(.4+.6*li);
float pl=fract(Q.y*.85),pr=smoothstep(.0,.16,pl)*smoothstep(1.,.9,pl);vec3 g=mix(vec3(.62,.33,.12),vec3(.98,.76,.38),pr*.75+.25*pl);c=mix(s,g,bauch);sp=mix(.28,.12,bauch)*pow(max(dot(n,H),0.),18.);float nah=smoothstep(30.,120.,P.x);gl=fire*nah*(bauch*.95+.32*rand*det+.12);}
else if(m<1.5){float k=clamp(Q.y*.06,0.,1.);c=mix(vec3(.34,.25,.19),vec3(.93,.86,.70),smoothstep(0.,.6,k));c*=.9+.1*sin(Q.y*2.4);sp=.4*pow(max(dot(n,H),0.),26.);}
else if(m<2.5){float v=Q.z,u=Q.y;float knoch=smoothstep(.16,0.,min(v,1.-v));c=mix(vec3(.45,.075,.06),vec3(.80,.31,.13),smoothstep(.05,1.,u)*.85);c=mix(c,vec3(.33,.05,.05),knoch*.55);float ad=abs(fract(v*4.+.22*sin(u*7.+v*9.))-.5);c*=1.-.2*smoothstep(.07,.0,ad)*smoothstep(1.,.4,u);c*=1.-.45*smoothstep(.955,1.,u);li=mix(li,1.,.22);}
else if(m<3.5){O=vec4(mix(vec3(1.,.82,.18),vec3(1.,.96,.6),max(d,0.)),1.);return;}
else if(m<4.5){O=vec4(mix(vec3(.45,.05,.05),vec3(1.,.72,.25),clamp(fire*1.2,0.,1.)),1.);return;}
else c=vec3(.05,.02,.02);
float rim=pow(1.-max(dot(n,E),0.),3.);vec3 col=c*(vec3(.34,.33,.42)+vec3(1.02,.96,.84)*li)+vec3(1.,.93,.8)*sp+vec3(.55,.62,.75)*rim*.16*max(n.z,0.);col+=vec3(1.,.42,.08)*gl*(.75+.25*sin(zeit*21.));O=vec4(col,1.);}`;
function start() {
  cvs = document.createElement('canvas'); gl = cvs.getContext('webgl2', { alpha: true, antialias: true, premultipliedAlpha: true }); if (!gl) { tot = true; return; }
  const S = (t, s) => { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS) && !gl.isContextLost()) { console.warn(gl.getShaderInfoLog(h)); tot = true; } return h; };
  prog = gl.createProgram(); gl.attachShader(prog, S(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, S(gl.FRAGMENT_SHADER, FS)); ['p', 'n', 'q'].forEach((n, i) => gl.bindAttribLocation(prog, i, n)); gl.linkProgram(prog); if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { tot = true; return; }
  gl.useProgram(prog); for (const n of ['R', 'B', 'hull', 'fl', 'mode', 'fire', 'zeit']) U[n] = gl.getUniformLocation(prog, n); vb = gl.createBuffer(); ib = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); for (let i = 0; i < 3; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 3, gl.FLOAT, false, FL * 4, i * 12); } gl.enable(gl.DEPTH_TEST);
  cvs.addEventListener('webglcontextlost', e => { e.preventDefault(); cvs = null; }); // beim nächsten Bild neu anlegen
}
/* o: d Richtung, w Flügelschlag, t Zeit, fire 0–1, aim Kopfdrehung, bend Kurvenlage, schlaf, wach, sx/sy Ort des Schattens. Liefert die Lage des Mauls oder null, wenn der Browser kein WebGL kann. */
function zeichne(g, x, y, z, o) {
  if (tot) return null; if (!cvs) start(); if (tot || !cvs || gl.isContextLost()) return null; const px = g.getTransform().a || 1, n = Math.min(1500, Math.ceil(R0 * 2 * z * px)); if (cvs.width < n || cvs.width > n * 1.6) cvs.width = cvs.height = n; const N = cvs.width;
  bauen(o); gl.bufferData(gl.ARRAY_BUFFER, V.subarray(0, nv * FL), gl.DYNAMIC_DRAW); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, I.subarray(0, ni), gl.DYNAMIC_DRAW); gl.viewport(0, 0, N, N); gl.clearColor(0, 0, 0, 0);
  const c = Math.cos(o.d), s = Math.sin(o.d), ro = (o.bend || 0) * .42; gl.uniform4f(U.R, c, s, 1 / R0, 0); gl.uniform4f(U.B, Math.cos(ro), Math.sin(ro), 0, 0); gl.uniform1f(U.fire, o.fire || 0); gl.uniform1f(U.zeit, o.t || 0); gl.disable(gl.CULL_FACE);
  const R = R0 * z; if (o.sx !== undefined) { gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.uniform1f(U.fl, 1); gl.uniform1f(U.hull, 0); gl.uniform1f(U.mode, 2); gl.drawElements(gl.TRIANGLES, ni, gl.UNSIGNED_SHORT, 0); const a = g.globalAlpha; g.globalAlpha = a * (o.sa || .3); g.drawImage(cvs, o.sx - R, o.sy - R, R * 2, R * 2); g.globalAlpha = a; }
  gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.uniform1f(U.fl, 0); gl.uniform1f(U.hull, 0); gl.uniform1f(U.mode, 0); gl.drawElements(gl.TRIANGLES, ni, gl.UNSIGNED_SHORT, 0);
  gl.enable(gl.CULL_FACE); gl.cullFace(gl.BACK); gl.uniform1f(U.hull, Math.min(2.4, 1.15 / z + .35)); gl.uniform1f(U.mode, 1); gl.drawElements(gl.TRIANGLES, ni, gl.UNSIGNED_SHORT, 0); // dunkler Umriss: aufgeblasene Rückseiten
  g.drawImage(cvs, x - R, y - R, R * 2, R * 2); const m = maul, by = m[1] * Math.cos(ro) - m[2] * Math.sin(ro), bz = m[1] * Math.sin(ro) + m[2] * Math.cos(ro), X = m[0] * c - by * s, Y = m[0] * s + by * c; return [x + X * z, y + (Y * KY - bz * KZ) * z];
}
window.Drache = { zeichne, bauen, stat: () => [nv, ni] };
})();
