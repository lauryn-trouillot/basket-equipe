'use strict';
/* =========================================================================
   VUE DU TERRAIN — les systèmes en perspective, sans bibliothèque

   Le tableau (vu du dessus) reste la seule source : à chaque fois qu'il place
   ses jetons, il donne les mêmes positions ici. Cette vue ne calcule rien du
   jeu, elle le regarde seulement depuis un autre endroit.

   Repère : celui du tableau (x = largeur, y = longueur, cercle en haut), plus
   z = hauteur. 25,6 unités = 1 mètre.
   ========================================================================= */
window.Vue3D = (() => {
const KEY = 'tm_vue', KEY_PLAN = 'tm_vue_plan', KEY_ARR = 'tm_vue_fleches', KEY_ZOOM = 'tm_vue_zoom', M = 25.6;
const MODES = [['haut', 'Tableau'], ['dos', 'Derrière moi'], ['tribune', 'Tribune']];
const RIM = { x: 200, y: 46, z: 3.05 * M };
const S = { mode: 'haut', plan: true, pos: null, ball: null, me: 5, names: {}, prev: {}, phase: {}, cam: null, yaw: 0, pitch: 0, raf: 0, last: 0, col: null, arr: '', floor: [], holder: 0, dir: null, arrows: false, broken: '', zoom: 1, vel: {}, mv: {}, at: {}, screen: {}, step: null, gest: {}, live: null, meDef: false, camp: 'att', look: null, face: null, drib: false, tags: [], said: null, body: {}, cues: [], next: [] };

/* ---------- Outils ---------- */
const mix = (a, b, t) => a + (b - a) * t, clamp1 = (v, a, b) => Math.max(a, Math.min(b, v));
const ring = (cx, cy, r, n = 32, a0 = 0, a1 = Math.PI * 2) => Array.from({ length: n + 1 }, (_, i) => { const a = a0 + (a1 - a0) * i / n; return { x: cx + r * Math.cos(a), y: cy + r * Math.sin(a) }; });
/* ---------- Caméra ---------- */
let C = null;
function setCamera(p, look, w, h, fov) {
  let f = { x: look.x - p.x, y: look.y - p.y, z: look.z - p.z };
  const n = Math.hypot(f.x, f.y, f.z) || 1; f = { x: f.x / n, y: f.y / n, z: f.z / n };
  const c = Math.max(0.05, Math.hypot(f.x, f.y)), r = { x: -f.y / c, y: f.x / c }, u = { x: -f.x * f.z / c, y: -f.y * f.z / c, z: c };
  C = { p, f, r, u, w, h, k: (w / 2) / Math.tan(fov * Math.PI / 360), near: 6 };
}
const camOf = q => { const dx = q.x - C.p.x, dy = q.y - C.p.y, dz = (q.z || 0) - C.p.z; return { a: dx * C.r.x + dy * C.r.y, b: dx * C.u.x + dy * C.u.y + dz * C.u.z, d: dx * C.f.x + dy * C.f.y + dz * C.f.z }; };
const scr = v => ({ x: C.w / 2 + v.a / v.d * C.k, y: C.h * 0.5 - v.b / v.d * C.k, s: C.k / v.d, d: v.d });
const project = q => { const v = camOf(q); return v.d < C.near ? null : scr(v); };
const meSpot = () => (S.meDef ? S.pos.d && S.pos.d[S.me] : S.pos[S.me]) || S.pos[S.me] || S.ball;
/** Où se placer et où regarder. */
function wanted() {
  const me = meSpot(), b = S.ball, mine = !S.meDef && S.holder === S.me;
  if (S.mode === 'tribune') return { p: { x: 200, y: Math.max(530, b.y + 320), z: 10 * M }, look: { x: mix(200, b.x, 0.12), y: Math.max(150, b.y - 60), z: 0 } };
  // Balle en main, elle regarde le cercle ; sinon elle regarde le ballon, un peu tournée vers le jeu
  const aim = S.meDef ? (Math.hypot(b.x - me.x, b.y - me.y) < 12 && S.pos[S.me] ? S.pos[S.me] : b) : mine || Math.hypot(b.x - me.x, b.y - me.y) < 26 ? RIM : { x: mix(b.x, RIM.x, 0.42), y: mix(b.y, RIM.y, 0.42) };
  let a = Math.atan2(aim.y - me.y, aim.x - me.x) + S.yaw;
  if (S.dir === null) S.dir = a;
  return { a, me };
}
function aimCamera(w, h, dt) {
  const t = wanted();
  if (S.mode === 'tribune') {
    const q = S.cam && S.cam.mode === 'tribune' ? S.cam : { mode: 'tribune', p: t.p, look: t.look }, k = 1 - Math.exp(-dt / 350), l = (a, b) => ({ x: mix(a.x, b.x, k), y: mix(a.y, b.y, k), z: mix(a.z, b.z, k) });
    S.cam = { mode: 'tribune', p: l(q.p, t.p), look: l(q.look, t.look) };
    const still = Math.hypot(S.cam.p.y - t.p.y, S.cam.look.x - t.look.x, S.cam.look.y - t.look.y) < 0.5, o = S.cam, dx = o.look.x - o.p.x, dy = o.look.y - o.p.y, c = Math.cos(S.yaw), s = Math.sin(S.yaw);
    setCamera(o.p, { x: o.p.x + dx * c - dy * s, y: o.p.y + dx * s + dy * c, z: o.look.z + S.pitch * 200 }, w, h, 2 * Math.atan(Math.tan(31 * Math.PI / 180) / S.zoom) * 180 / Math.PI);
    return still;
  }
  let d = t.a - S.dir; d = Math.atan2(Math.sin(d), Math.cos(d));   // la tête tourne, elle ne saute pas
  S.dir += d * (1 - Math.exp(-dt / 170));
  const ux = Math.cos(S.dir), uy = Math.sin(S.dir), me = t.me;
  const far = 138 / S.zoom;
  const sh = S.meDef ? 52 / Math.sqrt(S.zoom) : 0;   // en défense, par-dessus l'épaule : on voit l'attaquante devant soi
  setCamera({ x: me.x - ux * far - uy * sh, y: me.y - uy * far + ux * sh, z: (2.3 + 1.9 / S.zoom) * M }, { x: me.x + ux * 80 / S.zoom, y: me.y + uy * 80 / S.zoom, z: 10 + S.pitch * 160 }, w, h, 70);
  return Math.abs(d) < 0.004;
}

/* ---------- Dessin ---------- */
function colors() {
  const c = getComputedStyle(document.documentElement), v = n => c.getPropertyValue(n).trim();
  S.col = { ink: v('--ink') || '#222', paper: v('--paper') || '#fff', white: v('--white') || '#fff', red: v('--red') || '#c22', blue: v('--blue') || '#15b', amber: v('--amber') || '#a60', grey: v('--grey') || '#555', hand: v('--hand') || 'cursive', ui: v('--ui') || 'sans-serif' };
  S.col.p = [0, 1, 2, 3, 4, 5].map(r => v(`--p${r}`) || S.col.blue);
}
/** Les flèches du temps en cours, relues sur le tableau et posées au sol. */
function readFloor() {
  const src = S.live, layers = [...document.querySelectorAll(src === 'att' ? '#fx, #fxRead' : src === 'def' ? '#defScene .fxd' : '#sxBoard .layer-arrows')], gh = src ? null : document.querySelector('#sxBoard .layer-ghosts');
  const sig = layers.map(l => l.innerHTML).join('') + (gh ? gh.innerHTML : '');
  if (sig === S.arr) return;
  S.arr = sig; S.floor = [];
  layers.flatMap(l => [...l.querySelectorAll('path')]).forEach(p => {
    const st = getComputedStyle(p), alt = p.closest('.alt');
    (p.getAttribute('d') || '').split('M').filter(Boolean).forEach(part => {
      const pts = part.split('L').map(q => q.trim().split(/[ ,]+/).map(Number)).filter(q => q.length >= 2 && q.every(Number.isFinite)).map(q => ({ x: q[0], y: q[1] }));
      if (pts.length > 1) S.floor.push({ pts, stroke: st.stroke, dash: st.strokeDasharray !== 'none' && !p.classList.contains('head') && !p.classList.contains('fx-head'), w: parseFloat(st.strokeWidth) || 2.6, alpha: alt ? 0.45 : src ? +st.opacity || 1 : 1 });
    });
  });
  if (gh) gh.querySelectorAll('.ghost').forEach(g => {
    const m = /translate\(([-\d.]+)[ ,]+([-\d.]+)\)/.exec(g.getAttribute('transform') || ''), c = g.querySelector('circle');
    if (m && c) S.floor.push({ pts: ring(+m[1], +m[2], 12), stroke: getComputedStyle(c).stroke, dash: !g.classList.contains('ok'), w: 2.6, alpha: 1 });
  });
}
const ang = (p, q) => Math.atan2(q.y - p.y, q.x - p.x);
/* ---------- Corps : on ne se traverse pas ----------
   Le tableau dit où chacune doit être. Ici, chaque corps y va sans passer à travers les autres : il contourne,
   glisse le long d'une joueuse, et une défenseuse qui rencontre un écran y reste prise un instant. Seule l'image
   change : le tableau, les réponses et les flèches gardent leurs places exactes. */
const KEYS = [1, 2, 3, 4, 5].flatMap(n => [String(n), `d${n}`]);
const isDef = k => k[0] === 'd', num = k => (isDef(k) ? +k[1] : +k);
const posOf = k => (isDef(k) ? S.pos.d && S.pos.d[k[1]] : S.pos[k]) || null;
const unwrap = a => Math.atan2(Math.sin(a), Math.cos(a));
/** Qui s'écarte : 0 = ne bouge pas (écran posé, tir), 1 = c'est elle qui fait le tour. */
function yields(k) {
  const n = num(k), b = S.body[k];
  if (!isDef(k)) {
    if (S.screen[n] && b.sp < 22) return 0;
    if (S.gest[n] || S.cues.some(c => c.by === n && isShot(c) && c.left < 650 && c.left > -900)) return 0.06;
    return b.sp > 14 ? (S.holder === n ? 0.32 : 0.5) : 0.12;
  }
  return b.sp > 14 ? 1 : 0.55;
}
/** Écart à garder entre deux corps, en unités du tableau (25,6 = 1 m). */
function room(a, b) {
  if (isDef(a) !== isDef(b)) return S.holder === num(isDef(a) ? b : a) && !S.cues.some(c => isShot(c) && c.left < 700) ? 23.5 : 18.5;   // plus d'espace devant le ballon
  if (S.cues.some(c => c.type === 'main' && [a, b].includes(String(c.by)) && [a, b].includes(String(c.to)))) return 15;
  return 17;
}
function bodies(dt) {
  const s = Math.max(0.001, dt / 1000), here = KEYS.filter(posOf), B = S.body;
  Object.keys(B).forEach(k => { if (!here.includes(k)) delete B[k]; });
  here.forEach(k => {
    const t = posOf(k), b = B[k];
    if (!b || Math.hypot(t.x - b.tx, t.y - b.ty) > 40 || Math.hypot(t.x - b.x, t.y - b.y) > 130) { B[k] = { x: t.x, y: t.y, tx: t.x, ty: t.y, ox: t.x, oy: t.y, vx: 0, vy: 0, hx: 0, hy: 0, sp: 0, v: 0, mv: null, stuck: 0, free: 0, touch: 0, side: {}, fresh: true }; return; }
    b.fresh = false; b.ox = b.x; b.oy = b.y;
    const ux = (t.x - b.tx) / s, uy = (t.y - b.ty) / s, e = 1 - Math.exp(-dt / 70);   // vitesse voulue
    b.vx = mix(b.vx, ux, e); b.vy = mix(b.vy, uy, e); b.sp = Math.hypot(b.vx, b.vy); if (b.sp > 10) { b.hx = b.vx / b.sp; b.hy = b.vy / b.sp; }
    b.stuck = Math.hypot(t.x - b.x, t.y - b.y) > 46 ? 0 : Math.max(0, b.stuck - dt); b.free = Math.max(0, b.free - dt); b.touch = Math.max(0, b.touch - dt);
    const dx = t.x - b.tx, dy = t.y - b.ty, slow = b.stuck > 0 ? 0.12 : 1;
    b.x += dx * slow; b.y += dy * slow;
    // elle revient vers sa place, sans dépasser une vitesse humaine
    const gx = t.x - b.x, gy = t.y - b.y, g = Math.hypot(gx, gy);
    if (g > 0.01 && !b.stuck) { const go = Math.min(g, Math.max(g * (1 - Math.exp(-dt / 300)), Math.min(g, 3 * s)), (125 + Math.max(0, g - 30) * 2) * s); b.x += gx / g * go; b.y += gy / g * go; }
    b.tx = t.x; b.ty = t.y;
  });
  // On voit venir : un pas de côté avant le contact
  here.forEach(k => {
    const b = B[k]; if (b.fresh || b.sp < 22 || b.stuck) return;
    here.forEach(q => {
      if (q === k) return;
      const o = B[q], n = num(q);
      if (isDef(k) && !isDef(q) && S.screen[n]) return;   // un écran se prend, il ne s'évite pas
      if (isDef(k) && !isDef(q) && n === num(k)) return;  // sa joueuse : elle reste devant
      const rx = o.x - b.x, ry = o.y - b.y, wx = b.vx - o.vx, wy = b.vy - o.vy, w = Math.hypot(wx, wy); if (w < 20) return;
      const al = (rx * wx + ry * wy) / w, sd = (rx * wy - ry * wx) / w, r = room(k, q) + 2;   // sd > 0 : l'autre est d'un côté, < 0 : de l'autre
      if (al < 2 || al > 60 || Math.abs(sd) > r) { if (al < -10) delete b.side[q]; return; }
      const gl = Math.hypot(b.tx - b.x, b.ty - b.y), ya = yields(k), yb = yields(q), sh = ya / (ya + yb || 1);
      if (!b.side[q]) b.side[q] = Math.abs(sd) > 1.5 ? Math.sign(sd) : (num(k) + n) % 2 ? 1 : -1;
      if (gl > 26) return;
      const need = r - sd * b.side[q], t = Math.max(0.12, al / w), st = Math.min(need / t, 85) * sh * s, nx = -wy / w * b.side[q], ny = wx / w * b.side[q];
      b.x += nx * st; b.y += ny * st;
    });
  });
  // Contact : on glisse autour, on ne traverse pas
  for (let it = 0; it < 4; it++) for (let i = 0; i < here.length; i++) for (let j = i + 1; j < here.length; j++) {
    const a = B[here[i]], b = B[here[j]], r = room(here[i], here[j]); let dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy);
    if (d >= r) continue;
    if (d < 0.4) { const z = (i * 7 + j * 3) % 6; dx = Math.cos(z); dy = Math.sin(z); d = 1; }
    const ya = yields(here[i]), yb = yields(here[j]), pa = ya / (ya + yb || 1), soft = Math.max(0, r - 18.5), pen = Math.max(0, r - soft - d) + (soft > 0 ? Math.min(soft, r - d) * (1 - Math.exp(-dt / 160)) / 4 : 0);
    a.x -= dx / d * pen * pa; a.y -= dy / d * pen * pa; b.x += dx / d * pen * (1 - pa); b.y += dy / d * pen * (1 - pa);
    if (it === 0) { slide(here[i], here[j], pa, s, dt); slide(here[j], here[i], 1 - pa, s, dt); }
  }
  // Vitesse et direction vraiment vues : les jambes suivent le corps, pas le tableau
  here.forEach(k => {
    const b = B[k]; if (b.fresh) return;
    let dx = b.x - b.ox, dy = b.y - b.oy, d = Math.hypot(dx, dy); const max = Math.max(230, b.sp + 80) * s;
    if (d > max && d > 0) { b.x = b.ox + dx / d * max; b.y = b.oy + dy / d * max; dx *= max / d; dy *= max / d; d = max; }
    b.v = mix(b.v, Math.min(170, d / s), 1 - Math.exp(-dt / 80)); if (b.v < 1) b.v = 0;
    if (d / s > 8) { const e = 1 - Math.exp(-dt / 90), m = b.mv || { x: dx / d, y: dy / d }; b.mv = { x: mix(m.x, dx / d, e), y: mix(m.y, dy / d, e) }; }
    if (Math.hypot(b.tx - b.x, b.ty - b.y) > 0.4 && d / s > 1.5) S.moved = performance.now();
  });
}
/** k touche q et veut passer : elle tourne autour. Contre un écran, une défenseuse reste d'abord bloquée. */
function slide(k, q, part, s, dt) {
  const b = B_(k), o = B_(q); if (part < 0.2 || b.fresh) return;
  b.touch = 160;
  const gx = b.tx - b.x, gy = b.ty - b.y, g = Math.hypot(gx, gy), px = b.x - o.x, py = b.y - o.y, push = -(b.vx * px + b.vy * py) / (Math.hypot(px, py) || 1);
  if (isDef(k) && !isDef(q) && num(q) !== num(k) && !b.stuck && !b.free && push > 18 && o.sp < 22) { const set = !!S.screen[num(q)]; b.stuck = set ? 420 : 200; b.free = set ? 1500 : 1100; }
  if (b.stuck || g < 3) return;
  const th = Math.atan2(py, px), far = Math.hypot(b.tx - o.x, b.ty - o.y), goal = far > 6 ? Math.atan2(b.ty - o.y, b.tx - o.x) : Math.atan2(b.hy, b.hx);
  let da = unwrap(goal - th); if (Math.abs(da) > 2.3 && b.side[q]) { const c = -b.side[q]; if (Math.sign(da) !== c) da += c * 2 * Math.PI; }
  if (Math.abs(da) < 0.1) return;
  const r = Math.hypot(px, py), m = Math.min(Math.abs(da), Math.min(130, 45 + g * 2.5 + b.sp * 0.4) * s / r) * Math.sign(da) * Math.min(1, part + 0.25), c = Math.cos(m), n = Math.sin(m);
  if (!b.side[q]) b.side[q] = -Math.sign(da);
  b.x = o.x + px * c - py * n; b.y = o.y + px * n + py * c;
}
const B_ = k => S.body[k];
/** Le temps d'une image, les places vues remplacent celles du tableau. */
function seen(dt, f) {
  const p0 = S.pos, v0 = S.vel, m0 = S.mv; bodies(dt);
  const pos = { ...p0, d: p0.d ? { ...p0.d } : p0.d }, vel = {}, mv = {};
  Object.entries(S.body).forEach(([k, b]) => { const q = { x: b.x, y: b.y }; if (isDef(k)) pos.d[k[1]] = q; else pos[k] = q; vel[k] = b.v; mv[k] = b.mv; });
  S.pos = pos; S.vel = vel; S.mv = mv;
  try { return f(); } finally { S.pos = p0; S.vel = v0; S.mv = m0; }
}
/* ---------- Gestes calés sur le ballon ----------
   Le tableau annonce chaque passe et chaque tir (cue) : left = temps avant que le ballon quitte les mains
   (négatif après), fly = durée du vol. Le geste se lit à partir de là, jamais l'inverse.
   rel = image du geste où les mains lâchent, arm = début du geste, end = fin (30 images par seconde). */
const GEST = { tir: { clip: 'tir', rel: 28, arm: 10, end: 42 }, layup: { clip: 'layup', rel: 55, arm: 34, end: 71 }, floater: { clip: 'layup', rel: 53, arm: 34, end: 71 }, hook: { clip: 'tir', rel: 28, arm: 10, end: 42 }, passe: { clip: 'passe2', rel: 17, arm: 6, end: 27 }, lob: { clip: 'passe0', rel: 16, arm: 0, end: 27 } };
const armMs = g => (g.rel - g.arm) / 0.03;
const isShot = c => c.to === 'rim';
const gestFrame = c => GEST[c.type].rel - c.left * 0.03;
/** L'annonce en cours pour ce ballon, celle qui vole ou va voler. */
const flyCue = () => S.cues.filter(c => c.left <= 0).slice(-1)[0] || null;
/** Le geste d'une joueuse à cet instant : { g, f, c }. */
function gestureOf(n) {
  for (const c of S.cues) { const g = GEST[c.type]; if (!g || c.by !== n) continue; const f = gestFrame(c); if (f >= g.arm && f < g.end) return { g, f, c }; }
  const G = S.gest[n]; if (G) { const f = G.f + (performance.now() - G.t) * 0.03; if (f < GEST[G.c.type].end) return { g: GEST[G.c.type], f, c: G.c }; delete S.gest[n]; }
  return null;
}
const place = k => (typeof k === 'string' && k[0] === 'd' ? S.pos.d && S.pos.d[k[1]] : S.pos[k]);
const target = c => (isShot(c) ? RIM : typeof c.to === 'object' ? c.to : place(c.to) || S.ball);
/** Bras et jambes d'un tir, d'une passe, d'une réception. */
function ballAct(key, p) {
  const G = gestureOf(key);
  if (G) {
    const a = ang(p, G.c.type === 'hook' ? RIM : G.c.aim || target(G.c));
    return { act: 'geste', clip: G.g.clip, f: G.f, kind: G.c.type, a: G.c.type === 'hook' ? a + Math.PI / 2 * 0.85 : a, rel: (G.f - G.g.rel) / 30 };
  }
  for (const c of S.cues) {
    if (c.type === 'main' && c.by === key && c.left < 420 && -c.left < c.fly + 160) return { act: 'donne', a: ang(p, target(c)) };
    if (c.to === key && c.left < 260 && -c.left < c.fly + 170) { const u = clamp1(-c.left / c.fly, 0, 1.2), away = (S.vel[key] || 0) > 24; const see = ang(p, c.by && place(c.by) ? place(c.by) : S.ball), a = away && S.mv[key] ? ang({ x: 0, y: 0 }, S.mv[key]) : see, tw = a - see; return { act: c.type === 'soft' || c.block ? 'rebond' : 'recoit', u, a, tw: Math.atan2(Math.sin(tw), Math.cos(tw)) }; }
  }
  return null;
}
/** Quel geste, et dans quelle direction, pour une attaquante. */
function attacker(n, now) {
  const p = S.pos[n], v = S.vel[n] || 0, hold = S.holder === n;
  const face = { x: S.ball.x, y: S.ball.y }, mv = S.mv[n], go = v > 9;
  const B = ballAct(n, p); if (B) return B;
  if (hold) {
    if (go) return { act: 'dribble', a: mv ? ang({ x: 0, y: 0 }, mv) : ang(p, RIM) };
    const fa = S.face && S.face[n] !== undefined ? S.face[n] : ang(p, RIM);
    if (S.drib) return { act: 'dribble', a: fa };
    return { act: 'tient', a: fa };
  }
  const scr = S.screen[n];
  if (scr && !go) return { act: 'ecran', a: ang(p, scr.at()) };
  if (go) return { act: 'course', a: mv ? ang({ x: 0, y: 0 }, mv) : 0 };
  return { act: 'course', a: ang(p, face) };
}
/** Une défenseuse : elle glisse face à sa joueuse, court si elle est en retard, et se fait prendre dans les écrans. */
function defender(n) {
  const key = `d${n}`, p = S.pos.d[n], v = S.vel[key] || 0, man = S.pos[n] || S.ball, b = S.ball, on = S.holder === n || (S.flight && S.flight.to === n);
  const look = on ? man : { x: man.x * 0.45 + b.x * 0.55, y: man.y * 0.45 + b.y * 0.55 }, a = ang(p, look), mv = S.mv[key];
  const B = ballAct(key, p); if (B) return B;
  const sh = S.cues.find(c => isShot(c) && c.by && S.pos[c.by] && c.left < 330 && c.left > -260);   // elle gêne le tir, main haute
  if (sh && S.pos.d) { const q = S.pos[sh.by], best = [1, 2, 3, 4, 5].filter(k => S.pos.d[k]).sort((x, y) => Math.hypot(S.pos.d[x].x - q.x, S.pos.d[x].y - q.y) - Math.hypot(S.pos.d[y].x - q.x, S.pos.d[y].y - q.y))[0]; if (best === n && Math.hypot(p.x - q.x, p.y - q.y) < 48) return { act: 'conteste', u: clamp1((330 - sh.left) / 590, 0, 1), a: ang(p, q) }; }
  const hit = [1, 2, 3, 4, 5].some(k => k !== n && S.screen[k] && S.pos[k] && (S.vel[k] || 0) < 9 && Math.hypot(S.pos[k].x - p.x, S.pos[k].y - p.y) < 25 && S.screen[k].who === n) || (S.body[key] && S.body[key].stuck > 0);
  if (hit && v < 62) return { act: 'prise', a };
  if (v > 12 && mv) {
    const m = ang({ x: 0, y: 0 }, mv), d = Math.cos(m - a);
    if (v > 62 || (d > 0.75 && v > 30)) return { act: 'course', a: m };
    return { act: 'glisse', side: Math.sin(a) * Math.cos(m) - Math.cos(a) * Math.sin(m), a };
  }
  return { act: 'garde', a };
}
/** Le ballon en vol, décrit pour la 3D : il part des mains, il arrive dans des mains ou dans le cercle. */
function flightState() {
  const c = flyCue(); if (!c) return null;
  const el = -c.left, s = c.by ? place(c.by) : null, src = s ? { x: s.x, y: s.y, z: 1.4 * M } : null, t = target(c), key = `${S.camp}${c.by}>${typeof c.to === 'object' ? 'sol' : c.to}${c.type}`;
  if (el <= c.fly) {
    const d = s && t ? Math.hypot(s.x - t.x, s.y - t.y) / M : 2, u = el / c.fly;
    const arc = c.block ? 0.12 : { layup: 0.32, floater: 1.05, hook: 0.75, tir: 0.75 + d * 0.15, lob: 0.9 + d * 0.06, passe: 0.06 + d * 0.025, main: 0.02, soft: 0.45 }[c.type] || 0.1;
    return { key, u, arc, src, to: isShot(c) ? { x: RIM.x, y: RIM.y, z: RIM.z } : typeof c.to === 'object' ? { x: c.to.x, y: c.to.y, z: c.low ? 4 : 24 } : { id: S.camp + c.to } };
  }
  if (typeof c.to === 'object') return { x: c.to.x, y: c.to.y, z: c.low ? 4 : 24 };
  if (!isShot(c)) return null;
  if (c.made === false) return { x: RIM.x, y: RIM.y, z: RIM.z + 4 };
  const s1 = (el - c.fly) / 1000, t1 = 0.61, z = s1 < t1 ? 3.05 - 1.6 * s1 - 5 * s1 * s1 : 0.13 + Math.abs(Math.sin((s1 - t1) * 6.41)) * 0.75 * Math.exp(-(s1 - t1) * 2.2);   // filet, sol, rebonds
  return { x: RIM.x, y: RIM.y + Math.min(30, 14 * s1), z: Math.max(0.12, z) * M, net: s1 < 0.3 ? Math.sin(s1 / 0.3 * Math.PI) : 0 };
}
/** Hauteur du ballon quand personne ne l'a. */
function ballZ(now) {
  const b = S.ball, F = S.flight;
  if (!F) return 27;
  const t = S.pos[F.to], d = t ? Math.hypot(t.x - F.x, t.y - F.y) : 100, u = clamp1(Math.hypot(b.x - F.x, b.y - F.y) / Math.max(20, d), 0, 1);
  return 31 + Math.min(9, d * 0.05) * Math.sin(Math.PI * u);
}
function draw(cv, dt) {
  const w = cv.clientWidth, h = cv.clientHeight, r = Math.min(2, window.devicePixelRatio || 1);
  if (!w || !h || !S.pos) return true;
  if (cv.width !== Math.round(w * r) || cv.height !== Math.round(h * r)) { cv.width = Math.round(w * r); cv.height = Math.round(h * r); }
  const g = cv.getContext('2d'); g.setTransform(r, 0, 0, r, 0, 0);
  if (!S.col) colors();
  const [still, ok] = seen(dt, () => [aimCamera(w, h, dt), realDraw(g, cv, w, h, r, dt)]);
  if (ok) return false;
  g.fillStyle = '#e9ebe6'; g.fillRect(0, 0, w, h); g.fillStyle = S.col.grey; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `600 16px ${S.col.ui}`; g.fillText('Les joueuses arrivent…', w / 2, h / 2);
  return still;
}
/** Qui porte quoi : en défense, c'est ton équipe qui défend et les adversaires qui attaquent. */
function look(n, def) {
  if (S.camp === 'att') return def ? { opp: true, num: String(n), color: S.col.red, label: '', me: false } : { opp: false, num: String(n), color: S.col.p[n], label: n === S.me && !S.meDef ? 'Toi' : S.names[n] || '', me: n === S.me && !S.meDef };
  const L = S.look || { a: {}, d: {} };
  if (!def) return { opp: true, num: L.a[n] || '', color: S.col.red, label: L.a[n] || '', me: false };
  const r = L.d[n] || n, me = S.meDef && n === S.me; return { opp: false, num: String(r), color: S.col.p[r], label: me ? 'Toi' : S.names[r] || '', me };
}
/** Étiquettes du terrain (recule, change, servie…) et grand mot de la fin. */
function marks(g, w, h) {
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
  S.tags.forEach(t => { const p = project({ x: t.x, y: t.y, z: t.z === undefined ? 8 : t.z }); if (!p) return; g.font = `700 ${clamp1(7.5 * p.s, 14, 22)}px ${S.col.hand}`; g.lineWidth = 5; g.strokeStyle = S.col.paper; g.strokeText(t.txt, p.x, p.y); g.fillStyle = t.color; g.fillText(t.txt, p.x, p.y); });
  if (S.said && performance.now() - S.said.t < 1500) { const u = (performance.now() - S.said.t) / 1500; g.globalAlpha = u > 0.75 ? (1 - u) * 4 : 1; g.font = `700 ${Math.round(h * 0.13)}px ${S.col.hand}`; g.lineWidth = 9; g.strokeStyle = S.col.paper; g.strokeText(S.said.txt, w / 2, h * 0.2); g.fillStyle = S.said.color; g.fillText(S.said.txt, w / 2, h * 0.2); g.globalAlpha = 1; }
}
/* ---------- Joueuses réalistes (joueuses3d.js, chargé seulement quand on en a besoin) ---------- */
let loading = false;
function loadReal() {
  if (loading || window.Joueuses3D) return;
  loading = true;
  const el = document.createElement('script'); el.src = 'joueuses3d.js'; el.onload = () => { S.moved = performance.now(); refresh(); }; el.onerror = () => broken('Le fichier joueuses3d.js est introuvable : vue du dessus seulement.');
  document.head.appendChild(el);
}
/** Pas de 3D possible : on revient au tableau et on le dit. */
function broken(t) { S.broken = t; S.mode = 'haut'; document.querySelectorAll('.v3').forEach(el => { if (!el.classList.contains('v3-flat')) MODES.forEach(([k]) => el.classList.toggle(`v3-${k}`, k === 'haut')); const b = el.querySelector('.v3-bar'); if (b) b.outerHTML = bar(); }); }
const SKIN = ['#e8c9a6', '#b97a50', '#f0d0b0', '#7d4e33', '#d9a679', '#99623f'], HAIR = ['#2a211c', '#35241a', '#6b4526', '#17120f', '#8a5f34', '#221a15'], TALL = [0, 1.70, 1.75, 1.80, 1.86, 1.91], PONY = [1, 1, 0.75, 1, 0.85, 0.6];
/** Dessine avec les vraies joueuses. Renvoie faux si ce n'est pas (encore) possible. */
function realDraw(g, cv, w, h, dpr, dt) {
  const J = window.Joueuses3D;
  if (!J) { loadReal(); return false; }
  if (!J.init()) { broken('La 3D n’est pas disponible dans ce navigateur : vue du dessus seulement.'); return false; }
  const now = performance.now(), list = [], mk = (id, n, p, w2, def) => { const k = look(n, def); list.push({ id: S.camp + id, x: p.x, y: p.y, a: w2.a, act: w2.act, clip: w2.clip || '', f: w2.f || 0, kind: w2.kind || '', rel: w2.rel || 0, tw: w2.tw || 0, u: w2.u || 0, side: w2.side || 0, v: S.vel[def ? id : n] || 0, num: k.num, name: k.opp || k.label === 'Toi' ? '' : k.label, label: k.label, color: k.color, def: k.opp, me: k.me, ball: S.holder === (def ? id : n), h: TALL[n], skin: SKIN[(n + (def ? 2 : 0)) % 6], hair: HAIR[(n + (def ? 3 : 0)) % 6], pony: PONY[(n + (def ? 2 : 0)) % 6], sig: `${k.num}|${k.opp}|${k.color}|${k.opp || k.label === 'Toi' ? '' : k.label}` }); };
  [1, 2, 3, 4, 5].forEach(n => { if (S.pos[n]) mk(String(n), n, S.pos[n], attacker(n, now), false); if (S.pos.d && S.pos.d[n]) mk(`d${n}`, n, S.pos.d[n], defender(n), true); });
  if (S.arrows) readFloor();
  const img = J.render(w, h, dpr, C, list, S.holder ? null : flightState() || { ...S.ball, z: ballZ(now) }, { snap: false, floor: S.arrows ? floorPaint : null, floorSig: S.arr }, dt);
  if (!img) return false;
  g.drawImage(img, 0, 0, w, h);
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
  list.forEach(o => { const t = project({ x: o.x, y: o.y, z: o.h * M + 7 }), l = o.label; if (!t || !l) return; g.font = `700 ${clamp1(6 * t.s, 11, 17)}px ${S.col.ui}`; g.lineWidth = 4; g.strokeStyle = S.col.paper; g.strokeText(l, t.x, t.y); g.fillStyle = o.color; g.fillText(l, t.x, t.y); });
  marks(g, w, h);
  if (S.mode !== 'tribune') hint(g, { ...S.ball, z: 27 }, w, h);
  return true;
}
/** Les flèches du système, peintes sur le parquet. */
function floorPaint(g, X, Y, k) {
  S.floor.forEach(o => { g.strokeStyle = o.stroke; g.globalAlpha = o.alpha; g.lineWidth = o.w * k * 0.95; g.lineCap = 'round'; g.lineJoin = 'round'; g.setLineDash(o.dash ? [7 * k, 7 * k] : []); g.beginPath(); o.pts.forEach((p, i) => (i ? g.lineTo(X(p.x), Y(p.y)) : g.moveTo(X(p.x), Y(p.y)))); g.stroke(); });
  g.setLineDash([]); g.globalAlpha = 1;
}
/** Le ballon est hors de l'image : une flèche indique le côté. */
function hint(g, b, w, h) {
  const v = camOf(b), p = v.d >= C.near ? scr(v) : null;
  if (p && p.x > 12 && p.x < w - 12) return;
  const left = v.a < 0, x = left ? 20 : w - 20, y = h * 0.45;
  g.fillStyle = S.col.amber; g.beginPath(); g.moveTo(x + (left ? -12 : 12), y); g.lineTo(x + (left ? 8 : -8), y - 13); g.lineTo(x + (left ? 8 : -8), y + 13); g.closePath(); g.fill();
  g.font = `700 13px ${S.col.ui}`; g.textAlign = left ? 'left' : 'right'; g.textBaseline = 'middle'; g.fillStyle = S.col.ink; g.fillText('ballon', x + (left ? 14 : -14), y);
}

/* ---------- Branchement ---------- */
const canvas = () => [...document.querySelectorAll('.v3:not(.v3-flat) canvas')].find(c => c.offsetParent || S.mode === 'haut') || null;
function loop(now) {
  S.raf = 0;
  const cv = canvas();
  if (!cv || S.mode === 'haut' || !cv.offsetParent) { S.last = 0; return; }
  const dt = S.last ? clamp1(now - S.last, 0, 100) : 1000, t = performance.now();
  S.last = now;
  Object.keys(S.vel).forEach(k => { if (t - (S.at[k] || 0) > 130) S.vel[k] = 0; });
  const still = draw(cv, dt), idle = t - S.moved > 900;   // le temps de finir les gestes
  if (S.raf) return;
  if (!still || !idle) S.raf = requestAnimationFrame(loop); else S.last = 0;
}
function refresh() { if (S.mode !== 'haut' && !S.raf && canvas()) S.raf = requestAnimationFrame(loop); }
/** Appelé par le tableau à chaque placement des jetons. */
function update(pos, ball, me, names, opt = null) {
  const now = performance.now(), board = document.getElementById('sxBoard'), fresh = board !== S.board, jump = !S.pos;
  S.board = board;
  const step = (key, p) => {
    const q = S.prev[key]; S.prev[key] = { x: p.x, y: p.y, t: now };
    if (!q) return;
    const dx = p.x - q.x, dy = p.y - q.y, d = Math.hypot(dx, dy), el = Math.max(8, now - q.t);
    if (d >= 40 || (fresh && d > 3)) { S.vel[key] = 0; S.screen[key] = null; S.mv[key] = null; return; }   // saut d'un temps à l'autre : pas de course
    if (d < 0.05) { if (el > 130) S.vel[key] = 0; return; }
    S.vel[key] = mix(S.vel[key] || 0, Math.min(160, d / el * 1000), 0.35); S.phase[key] = (S.phase[key] || 0) + d * 0.2; S.at[key] = now; S.moved = now;
    const m = S.mv[key] || { x: dx / d, y: dy / d }; S.mv[key] = { x: mix(m.x, dx / d, 0.35), y: mix(m.y, dy / d, 0.35) };
    if (S.screen[key] && Math.hypot(p.x - S.screen[key].x, p.y - S.screen[key].y) > 9) S.screen[key] = null;   // elle quitte son écran
  };
  const was = S.holder, ob = S.ball;
  [1, 2, 3, 4, 5].forEach(r => { if (pos[r]) step(r, pos[r]); if (pos.d && pos.d[r]) step(`d${r}`, pos.d[r]); });
  if (ob && Math.hypot(ob.x - ball.x, ob.y - ball.y) > 0.25) S.moved = now;
  S.moved = S.moved || now;
  S.step = S.pend || null; S.pend = null;
  if (opt) S.next = opt.cue ? [opt.cue] : [];
  setCues(now);
  const st = S.step;
  if (st) [1, 2, 3, 4, 5].forEach(r => { const k = st.kinds[r]; if (k && st.t > 0.72 && Math.hypot(pos[r].x - st.f.to[r].x, pos[r].y - st.f.to[r].y) < 14 && !S.screen[r]) { const q = pos.d && pos.d[k] ? pos.d[k] : pos[k], fix = { x: q.x, y: q.y }; S.screen[r] = { x: st.f.to[r].x, y: st.f.to[r].y, who: k, at: () => fix }; } });   // l'écran se pose
  const near = [1, 2, 3, 4, 5].filter(r => pos[r]).map(r => [r, Math.hypot(pos[r].x - ball.x, pos[r].y - ball.y)]).sort((a, b) => a[1] - b[1])[0];
  const fc = flyCue(), prev = S.cues.find(c => c.left > 0);
  const held = opt && opt.holder !== undefined ? opt.holder : fc ? (-fc.left <= fc.fly || isShot(fc) || typeof fc.to === 'object' ? 0 : fc.to) : prev && prev.by ? prev.by : near[1] < 23 ? near[0] : 0;
  // Ballon lâché sans annonce : on devine vers qui il va
  if (held) S.flight = null;
  else if (!fc && (!S.flight || S.flight.to === 0)) {
    const from = was || near[0], pb = ob || ball, vx = ball.x - pb.x, vy = ball.y - pb.y, n = Math.hypot(vx, vy) || 1, toward = q => ((q.x - ball.x) * vx + (q.y - ball.y) * vy) / (n * (Math.hypot(q.x - ball.x, q.y - ball.y) || 1));
    const to = n > 0.2 ? [1, 2, 3, 4, 5].filter(r => r !== from && pos[r]).map(r => [r, toward(pos[r])]).sort((a, b) => b[1] - a[1])[0] : null, id = to && to[1] > 0.97 ? to[0] : 0;
    S.flight = { to: id, x: ball.x, y: ball.y };
  }
  S.holder = held;
  if (me && me !== S.me) { S.me = me; S.dir = null; }
  S.ball = { x: ball.x, y: ball.y };
  if (jump) S.dir = null;
  S.pos = pos; S.ball = { x: ball.x, y: ball.y }; S.names = names || {};
  refresh();
}
const isBig = () => document.body.classList.contains('grand');
const fullLabel = () => (isBig() ? 'Quitter le grand écran' : 'Grand écran');
/** Le temps en cours, donné par le film juste avant de placer les jetons. kinds = qui pose un écran, sur qui. */
function frame(f, t, kinds) { S.pend = f ? { f, t, kinds } : null; }
/** Les passes et les tirs annoncés par le tableau, juste avant de placer les jetons. */
function cue(c) { S.next = c ? (Array.isArray(c) ? c : [c]) : []; }
function setCues(now) {
  const list = S.next || [], same = (a, b) => a.by === b.by && a.to === b.to && a.type === b.type;
  S.cues.forEach(c => { if (GEST[c.type] && c.by && c.left <= 120 && !list.some(x => same(x, c))) S.gest[c.by] = { c: { ...c, aim: S.pos ? { ...target(c) } : RIM }, f: gestFrame(c), t: now }; });   // le geste lancé se termine
  list.forEach(c => { if (c.left > 0 && S.gest[c.by] && S.gest[c.by].c.type === c.type) delete S.gest[c.by]; });
  S.cues = list;
}
const bar = () => `<div class="v3-bar"><div class="seg" role="group" aria-label="Vue" style="grid-template-columns:repeat(3,minmax(0,1fr))">${MODES.map(([k, l]) => `<button data-v3="${k}" aria-pressed="${S.mode === k}" ${S.broken && k !== 'haut' ? 'disabled' : ''}>${l}</button>`).join('')}</div>${S.broken ? `<p class="small muted">${S.broken}</p>` : ''}<button class="v3-full" data-v3="full">${fullLabel()}</button></div>`;
/** Entoure un tableau : choix de la vue, image en perspective, et le tableau en petit dans le coin. */
const tools = () => `<button class="link" data-v3="arr">${S.arrows ? 'Masquer les flèches' : 'Afficher les flèches'}</button><button class="link v3-planbtn" data-v3="plan">${S.plan ? 'Masquer le plan' : 'Afficher le plan'}</button><span class="v3-zoom"><button data-v3="zin" aria-label="Rapprocher">+</button><button data-v3="zout" aria-label="Éloigner">−</button></span>`;
const wrap = (svg, drag, src = '') => `<div ${src ? `data-src="${src}" ` : ''}class="v3 v3-${S.mode}${drag ? ' v3-drag' : ''}${S.plan ? '' : ' v3-noplan'}${S.arrows ? '' : ' v3-noarr'}">${bar()}<div class="v3-stage"><canvas role="img" aria-label="Le système en perspective"></canvas>${svg}</div><div class="v3-help small muted"><span>Glisse l’image pour tourner, double clic pour revenir.</span><span class="v3-tools">${tools()}</span></div></div>`;
function setMode(m) {
  if (S.broken && m !== 'haut') return;
  S.mode = m; S.cam = null; S.dir = null; S.yaw = S.pitch = 0; S.col = null; S.arr = ''; S.last = 0;
  store.set(KEY, m);
  document.querySelectorAll('.v3').forEach(el => { if (el.classList.contains('v3-flat')) return; MODES.forEach(([k]) => el.classList.toggle(`v3-${k}`, k === m)); el.querySelectorAll('[data-v3]').forEach(b => { if (b.hasAttribute('aria-pressed')) b.setAttribute('aria-pressed', String(b.dataset.v3 === m)); }); });
  S.moved = performance.now(); refresh();
}
document.addEventListener('click', e => {
  const t = e.target.closest('[data-v3]'); if (!t) return;
  const k = t.dataset.v3;
  if (k === 'full') { big(!isBig()); return; }
  if (k === 'plan' || k === 'arr' || k === 'zin' || k === 'zout') {
    if (k === 'plan') { S.plan = !S.plan; store.set(KEY_PLAN, S.plan); }
    else if (k === 'arr') { S.arrows = !S.arrows; store.set(KEY_ARR, S.arrows); }
    else { S.zoom = clamp1(S.zoom * (k === 'zin' ? 1.18 : 1 / 1.18), 0.55, 1.9); store.set(KEY_ZOOM, S.zoom); }
    document.querySelectorAll('.v3').forEach(el => { el.classList.toggle('v3-noplan', !S.plan); el.classList.toggle('v3-noarr', !S.arrows); el.querySelector('.v3-tools').innerHTML = tools(); });
    S.moved = performance.now(); refresh(); return;
  }
  setMode(t.dataset.v3);
});
/** Grand écran : le film remplit la fenêtre, et l'écran entier si le navigateur l'accepte. */
function big(on) {
  document.body.classList.toggle('grand', !!on);
  if (on && !document.getElementById('bigExit')) document.body.insertAdjacentHTML('beforeend', '<button id="bigExit" class="v3-full" data-v3="full">Quitter le grand écran</button>');
  if (on) { const r = document.documentElement; if (r.requestFullscreen && !document.fullscreenElement) { try { const p = r.requestFullscreen(); if (p && p.catch) p.catch(() => {}); } catch (e) { /* refusé : la fenêtre suffit */ } } }
  else if (document.fullscreenElement) document.exitFullscreen();
  document.querySelectorAll('[data-v3="full"]').forEach(b => { b.textContent = fullLabel(); });
  S.moved = performance.now(); refresh();
}
document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement && isBig()) big(false); S.moved = performance.now(); refresh(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && isBig() && document.getElementById('modal').hidden) big(false); });
let drag = null;
document.addEventListener('pointerdown', e => { if (e.target.matches('.v3 canvas')) { drag = { x: e.clientX, y: e.clientY, yaw: S.yaw, pitch: S.pitch, w: e.target.clientWidth }; e.preventDefault(); } });
document.addEventListener('pointermove', e => { if (!drag) return; S.yaw = clamp1(drag.yaw - (e.clientX - drag.x) / drag.w * 1.6, -Math.PI, Math.PI); S.pitch = clamp1(drag.pitch + (e.clientY - drag.y) / drag.w, -0.6, 0.6); S.moved = performance.now(); refresh(); });
['pointerup', 'pointercancel'].forEach(t => document.addEventListener(t, () => { drag = null; }));
document.addEventListener('dblclick', e => { if (e.target.matches('.v3 canvas')) { S.yaw = S.pitch = 0; S.moved = performance.now(); refresh(); } });
window.addEventListener('resize', () => { S.moved = performance.now(); refresh(); });
document.addEventListener('DOMContentLoaded', () => { const m = store.get(KEY, 'haut'), zz = store.get(KEY_ZOOM, 1); S.mode = m === 'yeux' ? 'dos' : MODES.some(x => x[0] === m) ? m : 'haut'; S.arrows = store.get(KEY_ARR, false) === true; S.zoom = Number.isFinite(zz) ? clamp1(zz, 0.55, 1.9) : 1; S.plan = store.get(KEY_PLAN, true) !== false; });
return { fullBtn: () => `<button class="v3-full" data-v3="full">${fullLabel()}</button>`, cue, update, frame, wrap, leave() { if (isBig()) big(false); }, touch() { S.moved = performance.now(); refresh(); }, _test: { S, draw, setMode, project, canvas } };
})();
