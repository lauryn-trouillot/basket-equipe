'use strict';
/* =========================================================================
   FILM — montre l'action étape par étape, la rejoue, et montre les autres options
   Attaque (entraînement et match) et défense utilisent le même lecteur.

   Un film = une liste d'étapes. Chaque étape a une légende, des déplacements
   (tr), parfois un ballon qui part (fly), une étiquette (tag) ou un chemin
   fermé (block). Les flèches se dessinent toutes seules à partir de là.
   ========================================================================= */
window.Film = (() => {
const KEY_SPEED = 'tm_film_vitesse', KEY_ARROWS = 'tm_fleches';
const SPEEDS = [['lent', 'Lent', 0.5], ['normal', 'Normal', 1], ['vite', 'Vite', 1.9]];
const F = { film: null, main: null, i: 0, t: 0, raf: 0, last: 0, playing: false, one: false, stage: null, cb: null, ctx: null, alt: null, speed: 'normal', arrows: true };

/* ---------- Géométrie ---------- */
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const mix = (a, b, t) => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
const ease = t => (t < 0.5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2);
/** Courbe lisse passant par les points, échantillonnée à pas régulier. */
function curve(pts) {
  const P = pts.filter((p, i) => i === 0 || dist(p, pts[i - 1]) > 0.5);
  if (P.length === 1) return [P[0], P[0]];
  let raw = [];
  for (let i = 0; i < P.length - 1; i++) {
    const a = P[i - 1] || P[i], b = P[i], c = P[i + 1], d = P[i + 2] || c;
    for (let j = 0; j < 14; j++) {
      const t = j / 14, h = (p0, p1, p2, p3) => 0.5 * (2 * p1 + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (3 * p1 - p0 - 3 * p2 + p3) * t * t * t);
      raw.push({ x: h(a.x, b.x, c.x, d.x), y: h(a.y, b.y, c.y, d.y) });
    }
  }
  raw.push(P[P.length - 1]);
  const len = [0]; for (let i = 1; i < raw.length; i++) len.push(len[i - 1] + dist(raw[i], raw[i - 1]));
  const total = len[len.length - 1], out = [], N = 40;
  for (let k = 0, i = 0; k <= N; k++) {
    const want = total * k / N; while (i < raw.length - 2 && len[i + 1] < want) i++;
    out.push(mix(raw[i], raw[i + 1], (want - len[i]) / Math.max(1e-6, len[i + 1] - len[i])));
  }
  return out;
}
const at = (c, t) => { const f = Math.max(0, Math.min(1, t)) * (c.length - 1), i = Math.min(c.length - 2, Math.floor(f)); return mix(c[i], c[i + 1], f - i); };
const length = c => c.reduce((s, p, i) => (i ? s + dist(p, c[i - 1]) : 0), 0);
/** Le début de la course seulement (part = 0 à 1). */
const part = (pts, p) => { const c = curve(pts), n = Math.max(2, Math.round(c.length * p)); return c.slice(0, n); };

/* ---------- Flèches ---------- */
const n1 = v => v.toFixed(1);
const toD = pts => 'M' + pts.map(p => `${n1(p.x)} ${n1(p.y)}`).join('L');
function arrowSVG(pts, kind, cls = '', trimA = 15, trimB = 10) {
  const c = curve(pts), L = length(c);
  if (L < 18) return '';
  const a = Math.min(trimA, L * 0.3) / L, b = 1 - Math.min(trimB, L * 0.25) / L, N = 30, q = [];
  for (let i = 0; i <= N; i++) q.push(at(c, a + (b - a) * i / N));
  let body = q;
  if (kind === 'drib') {   // zigzag, comme sur un schéma de coach
    const M = Math.max(4, Math.round(L * (b - a) / 9));
    body = Array.from({ length: M + 1 }, (_, i) => { const t = a + (b - a) * i / M, p = at(c, t), u = unit(at(c, t - 0.03), at(c, t + 0.03)), o = i === 0 || i >= M - 1 ? 0 : (i % 2 ? 4.5 : -4.5); return { x: p.x - u.y * o, y: p.y + u.x * o }; });
  }
  const e = q[N], u = unit(q[N - 3], e), bk = add(e, u, -9);
  return `<path class="fx-a fx-${kind} ${cls}" d="${toD(body)}"/><path class="fx-a fx-head fx-${kind} ${cls}" d="M${n1(bk.x - u.y * 5.5)} ${n1(bk.y + u.x * 5.5)}L${n1(e.x)} ${n1(e.y)}L${n1(bk.x + u.y * 5.5)} ${n1(bk.y - u.x * 5.5)}"/>`;
}
const escTxt = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
/** Étiquette : o = décalage vu à l'écran (le terrain entier est tourné d'un quart de tour). */
function textSVG(p, txt, cls, o = { x: 0, y: 0 }) {
  const turn = F.stage ? F.stage.turn() : attStage.turn(), q = turn === 1 ? { x: p.x + o.y * 1.3, y: p.y - o.x * 1.3 } : turn === -1 ? { x: p.x - o.y * 1.3, y: p.y + o.x * 1.3 } : add(p, o);
  const half = txt.length * (turn ? 5.4 : 3.9) + 6, c = (v, a, b) => Math.max(a, Math.min(b, v));
  const x = turn ? c(q.x, 16, 384) : c(q.x, half, 400 - half), y = turn ? c(q.y, half - 4, 700 - half) : c(q.y, 16, 292);
  return `<text class="fx-tag ${cls}" x="${n1(x)}" y="${n1(y)}">${escTxt(txt)}</text>`;
}
const crossSVG = p => `<path class="fx-a fx-cross" d="M${n1(p.x - 8)} ${n1(p.y - 8)}L${n1(p.x + 8)} ${n1(p.y + 8)}M${n1(p.x + 8)} ${n1(p.y - 8)}L${n1(p.x - 8)} ${n1(p.y + 8)}"/>`;

/* ---------- Préparation d'un film ---------- */
function compile(film) {
  let pos = {}, ball = film.start.ball, holder = film.holder;
  Object.entries(film.start).forEach(([id, p]) => { if (id !== 'ball' && p) pos[id] = { ...p }; });
  film.phases = film.phases.filter(Boolean);
  film.phases.forEach(ph => {
    if (ph.swap) [pos.def, pos.help] = [pos.help, pos.def];   // après un changement, les deux croix échangent leur rôle
    ph.from = { ...pos }; ph.path = {}; ph.holder = holder; ph.ball0 = ball;
    ph.off = holder && pos[holder] ? { x: ball.x - pos[holder].x, y: ball.y - pos[holder].y } : null;
    Object.entries(ph.tr || {}).forEach(([id, to]) => { if (!pos[id] || !to || !to.length) return; ph.path[id] = curve([pos[id], ...to]); pos[id] = to[to.length - 1]; });
    ph.shown = Object.entries(ph.path).map(([id, c]) => [id, c]);
    if (ph.fly) {
      const to = ph.fly.to, owner = typeof to === 'string' ? to : null;
      ph.dest = owner ? add(pos[owner], ph.fly.off || { x: 9, y: 6 }) : to; ball = ph.dest; holder = owner;
    } else if (holder && ph.off && pos[holder]) ball = add(pos[holder], ph.off);
    ph.dur = ph.dur || 1000;
  });
  film.end = { ...pos, ball };
  return film;
}
function frame(ph, t) {
  const st = F.stage, e = {};
  Object.keys(ph.from).forEach(id => { const d = (ph.late && ph.late[id]) || 0; e[id] = ph.path[id] ? at(ph.path[id], ease(Math.max(0, (t - d) / (1 - d)))) : ph.from[id]; st.set(id, e[id]); });
  let b = ph.ball0, z = 1;
  const hold = () => (ph.holder && ph.off ? add(e[ph.holder], ph.off) : ph.ball0);
  if (ph.fly) {
    const d = ph.fly.delay || 0, u = Math.max(0, (t - d) / (1 - d));
    if (t <= d) b = hold();
    else {
      if (!ph.flyFrom) ph.flyFrom = hold();
      const dest = typeof ph.fly.to === 'string' ? add(e[ph.fly.to], ph.fly.off || { x: 9, y: 6 }) : ph.dest, k = ph.fly.soft ? u : Math.min(1, u * 1.25);
      b = mix(ph.flyFrom, dest, k); z = 1 + (ph.fly.high || 0) * Math.sin(Math.PI * Math.min(1, k));
    }
  } else if (ph.holder) { b = hold(); if (ph.path[ph.holder] && !ph.noDrib) z = 1 + 0.16 * Math.abs(Math.sin(t * Math.PI * 4)); }
  st.ball(b, z);
}
/** Flèches et étiquettes d'une étape ; ghost = étape passée, en plus pâle. */
function drawArrows(ph, ghost) {
  const st = F.stage, out = [], c = ghost ? 'ghost' : '';
  ph.shown.forEach(([id, path]) => { if (length(path) < 20 || (ph.quiet && ph.quiet.includes(id)) || ph.noArrows) return; out.push(arrowSVG(path, st.foe(id) ? 'foe' : id === ph.holder && !ph.noDrib && !ph.fly ? 'drib' : 'run', `${c} ${id === 'me' ? 'mine' : ''}`)); });
  if (ph.fly && !ph.fly.hide) {
    const holderEnd = ph.holder && ph.path[ph.holder] ? ph.path[ph.holder][40] : null, a = holderEnd && ph.off ? add(holderEnd, ph.off) : ph.ball0;
    out.push(arrowSVG([a, ph.dest], ph.fly.shot ? 'shot' : 'pass', c, 8, 8));
  }
  if (ph.block && !ghost) out.push(arrowSVG([ph.block.from, ph.block.to], 'no', '', 10, 6), crossSVG(ph.block.x));
  const top = [];
  if (ph.tag && !ghost) { const p = ph.tag.p || (ph.path[ph.tag.id] ? ph.path[ph.tag.id].slice(-1)[0] : ph.from[ph.tag.id]); top.push(textSVG(p, ph.tag.txt, ph.tag.ok ? 'ok' : 'ko', ph.tag.p ? ph.tag.o : { x: 0, y: ph.tag.dy || -24 })); }
  return [out.join(''), top.join('')];
}
function paint() {
  const { film, i } = F;
  const [low, top] = drawArrows(film.phases[i], false);
  F.stage.fx((i ? drawArrows(film.phases[i - 1], true)[0] : '') + low, top);
  if (F.stage.phase) F.stage.phase(film, i);
}

/* ---------- Lecture ---------- */
const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const rate = () => SPEEDS.find(x => x[0] === F.speed)[2];
function begin(film, stage, ctx, cb) {
  halt();
  Object.assign(F, { film: compile(film), main: null, stage, ctx, cb, alt: null });
  F.main = F.film;
  stage.open(ctx);
  jump(0);
  if (reduced()) { F.i = film.phases.length - 1; F.t = 1; seek(); finish(); } else run(false);
}
function jump(i) { F.i = i; F.t = 0; F.film.phases.forEach(p => { p.flyFrom = null; }); F.stage.filming(true); paint(); frame(F.film.phases[i], 0); bar(); }
function seek() { F.stage.filming(true); paint(); frame(F.film.phases[F.i], F.t); bar(); }
function run(one) { F.one = one; F.playing = true; F.last = performance.now(); cancelAnimationFrame(F.raf); F.raf = requestAnimationFrame(tick); bar(); }
function tick(now) {
  if (!F.playing || !F.film) return;
  const ph = F.film.phases[F.i];
  F.t += Math.min(100, Math.max(0, now - F.last)) / ph.dur * rate(); F.last = now;
  const t = Math.min(1, F.t);
  frame(ph, t);
  if (t >= 1) {
    if (ph.flash) F.stage.flash();
    const pause = (ph.hold || 0) / ph.dur;
    if (F.t < 1 + pause) { F.raf = requestAnimationFrame(tick); return; }
    if (F.one || F.i >= F.film.phases.length - 1) { F.playing = false; if (F.i >= F.film.phases.length - 1) finish(); else bar(); return; }
    F.i++; F.t = 0; paint(); bar();
  }
  F.raf = requestAnimationFrame(tick);
}
function finish() {
  F.playing = false; cancelAnimationFrame(F.raf);
  const all = F.film.phases.map((p, j) => drawArrows(p, !!F.cb || j < F.film.phases.length - 1));   // en direct, le grand texte du terrain remplace l'étiquette
  F.stage.fx(all.map(x => x[0]).join(''), all.map(x => x[1]).join('')); bar();
  const cb = F.cb; F.cb = null;
  if (cb) { cb(); bar(); }
}
function skip() { if (!F.film || !(F.playing || F.cb)) return; F.i = F.film.phases.length - 1; F.t = 1; seek(); finish(); }
function halt() { F.playing = false; cancelAnimationFrame(F.raf); }
/** Arrêt complet : plus de film, plus de flèches. */
function stop() {
  halt();
  if (F.stage) { F.stage.fx(''); F.stage.filming(false); F.stage.close(); }
  Object.assign(F, { film: null, main: null, cb: null, ctx: null, alt: null, stage: null });
}
function replay() { if (!F.film || F.cb) return; F.stage.reset(F.ctx); jump(0); run(false); }
function step(d) {
  if (!F.film || F.cb) return;
  halt(); F.stage.reset(F.ctx);
  jump(Math.max(0, Math.min(F.film.phases.length - 1, d)));
  if (!reduced()) run(true); else { F.t = 1; seek(); }
}
function showAlt(film, title) {
  halt(); F.film = compile(film); F.alt = title;
  F.stage.reset(F.ctx); jump(0);
  if (reduced()) { F.i = film.phases.length - 1; F.t = 1; seek(); finish(); } else run(false);
  const box = F.stage.bar(); if (box) box.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}
function mine() { if (!F.main) return; F.film = F.main; F.alt = null; replay(); }

/* ---------- Barre sous le terrain ---------- */
function bar() {
  const box = F.stage && F.stage.bar();
  if (!box || !F.film) return;
  const P = F.film.phases, live = !!F.cb, atEnd = !F.playing && F.i >= P.length - 1 && F.t >= 1;
  const sig = JSON.stringify([F.i, F.playing, live, atEnd, F.alt, F.speed, P.length, P[F.i].cap]);
  if (box.dataset.sig === sig) return;
  box.dataset.sig = sig; box.hidden = false;
  box.innerHTML = `${F.alt ? `<p class="fb-alt"><b>Et si…</b> ${F.alt} <button class="link" data-film="mine">Revenir à mon action</button></p>` : ''}
    <p class="fb-cap" aria-live="polite"><span class="fb-n">${F.i + 1}/${P.length}</span><span>${P[F.i].cap}</span></p>
    <div class="fb-ctl">${live ? '<button class="fb-b" data-film="skip">Passer</button>'
      : `<button class="fb-b main" data-film="replay">Rejouer</button><button class="fb-b" data-film="prev" ${F.i === 0 ? 'disabled' : ''}>Étape avant</button><button class="fb-b" data-film="next" ${F.i >= P.length - 1 ? 'disabled' : ''}>Étape après</button>`}
      <span class="fb-sp" role="group" aria-label="Vitesse">${SPEEDS.map(([k, l]) => `<button data-film="speed" data-v="${k}" aria-pressed="${F.speed === k}">${l}</button>`).join('')}</span></div>`;
  F.stage.names(box);
}
/** Le déroulé écrit, étape par étape : chaque ligne se rejoue d'un clic. */
function recapHTML() {
  if (!F.main) return '';
  return `<div class="fb film-recap det"><div class="step"><i>C</i>Le film, étape par étape</div><ol>${F.main.phases.map((p, i) => `<li><button data-film="line" data-i="${i}">${p.cap}</button></li>`).join('')}</ol><p class="small muted">Clique sur une ligne pour la revoir.</p></div>`;
}
const KIND = { panier: ['Panier', 'ok'], ok: ['Ça marche', 'ok'], stop: ['Attaque arrêtée', 'ok'], vol: ['Ballon gagné', 'ok'], contre: ['Contre', 'ok'], rebond: ['Rebond', 'ok'], encaisse: ['Panier encaissé', 'ko'], suite: ['L’action continue', ''], ko: ['Ça ne marche pas', 'ko'], rate: ['Tir manqué', 'ko'], perte: ['Balle perdue', 'ko'] };
/** Regroupe les branches d'un choix par type d'issue : { genre: { p, b } } (b = la plus probable). */
function groups(branches, kindOf) {
  const g = {};
  branches.forEach(b => { const k = kindOf(b), x = g[k] || (g[k] = { p: 0, b }); x.p += b.p; if (b.p > x.b.p) x.b = b; });
  return g;
}
function optionsHTML(rows) {
  return `<details class="opts"><summary>Voir toutes les options</summary><p class="small muted">Chaque bouton joue l’action sur le terrain. Le pourcentage dit combien de fois elle se termine comme ça.</p>
    ${rows.map(r => `<div class="opt${r.mine ? ' mine' : ''}"><div class="opt-h"><b>${r.label}</b>${r.mine ? '<span class="pill">ton choix</span>' : ''}<span class="badge v-${r.q}">${r.qLabel}</span><span class="opt-ev">${r.ev}</span></div>
      <div class="opt-b">${Object.entries(r.g).sort((a, b) => b[1].p - a[1].p).filter(([, x]) => x.p > 0.004).map(([k, x]) => `<button data-film="opt" data-a="${r.id}" data-k="${k}" class="${KIND[k][1]}">${KIND[k][0]} <b>${Math.max(1, Math.round(100 * x.p))} %</b></button>`).join('')}</div></div>`).join('')}</details>`;
}

/* =========================================================================
   ATTAQUE
   ========================================================================= */
const EL = { me: '#tokMe', def: '#tokDef', help: '#tokHelp', men: '#mateMen', wing: '#mateWing', int: '#mateInt', x1: '#tok_x1', y1: '#tok_y1', y2: '#tok_y2', y3: '#tok_y3' };
const SLOT = { meneuse: 'men', aile: 'wing', interieure: 'int', extra: 'x1' };
const attStage = {
  set(id, p) { setPos($(EL[id]), p); },
  ball(p, z) { $('#ballTok')._p = p; $('#ballTok').style.transform = `translate(${n1(p.x)}px, ${n1(p.y)}px) scale(${z.toFixed(2)})`; faceFilm(); },
  foe: id => id === 'def' || id === 'help' || id[0] === 'y',
  fx(h, top = '') { $('#fx').innerHTML = h; $('#fxTop').innerHTML = top; },
  turn: () => ($('#court').classList.contains('fullcourt') ? 1 : 0),
  filming(on) { $('#court').classList.toggle('filming', on); if (on) { $('#fxRead').innerHTML = ''; $('#court').classList.remove('courses'); } },
  phase(film, i) { if (film.barUntil !== undefined) $('#screenBar').style.opacity = i <= film.barUntil ? 1 : 0; },
  flash() { if (!$('#rim').classList.contains('flash')) flashRim(); },
  open() {}, close() { const b = $('#filmBar'); b.hidden = true; b.innerHTML = ''; b.dataset.sig = ''; },
  reset(ctx) { $('#floatTxt').classList.remove('go'); $('#rim').classList.remove('flash'); renderCourt(ctx.snap, null, true); this.filming(true); },
  bar: () => $('#filmBar'), names(el) { applyNames(el); }
};
/** Copie d'une situation, avant qu'elle change. */
const snapshot = s => ({ ...s, def: { ...s.def }, history: s.history.length ? s.history.slice() : [], onEnd: null, over: false });
const cloneNext = snap => ({ ...snap, def: { ...snap.def }, history: [...snap.history, { before: snapshotOf(snap) }] });
/** La situation si l'action réussit : sert à connaître la direction de la course. */
function goalOf(snap, action) {
  if (snap.zone === 'reb') return null;
  let b = null;
  try { const br = plan(snap, action).branches.filter(x => !x.end && x.set && x.ok); b = br.sort((x, y) => y.p - x.p)[0] || null; } catch (e) { /* hésitation */ }
  return b ? applySet(cloneNext(snap), b.set) : null;
}
const targetOf = (snap, action) => { const b = MOVES[action] && plan(snap, action).branches.find(x => x.target); return b ? SLOT[b.target] : null; };
/** Par où passe la joueuse, de sa place jusqu'à l'arrivée. */
function wayOf(snap, action, A, goal) {
  const k = snap.wing === 'droite' ? 1 : -1, X = (x, y) => bend(snap, { x: k > 0 ? x : 400 - x, y }), g = goal ? sceneOf(goal).me : A.me, f = unit(A.me, COURT.rim), lat = sideVector(snap.ballSide || 'fort', f);
  const W = { ps: { roll: [X(230, 184), X(214, 98)], slip: [X(268, 168), X(250, 120)], relais: [X(226, 198), X(196, 168)], popout: [X(290, 214), g], sceller: [X(290, 150), g], reposer: [X(288, 226), X(268, 196), A.me] },
    sb: { pop: [X(334, 112), g], curl: [X(334, 118), X(306, 160), g], fade: [X(322, 92), X(352, 92), g], back: [X(326, 82), X(292, 78), g] },
    poste: { dropfond: [X(A.me.x * k + (k < 0 ? 400 : 0) - 6, 64), g], dropmilieu: [X(A.me.x * k + (k < 0 ? 400 : 0) - 22, A.me.y + 14), g], reculer: [g], hook: [X(A.me.x * k + (k < 0 ? 400 : 0) - 12, A.me.y + 8)], upunder: [X(A.me.x * k + (k < 0 ? 400 : 0) - 8, A.me.y + 10), mix(A.me, COURT.rim, 0.45)],
        spin: goal && goal.driveDir === 'milieu' ? [X(A.me.x * k + (k < 0 ? 400 : 0) - 18, A.me.y + 18), g] : [X(A.me.x * k + (k < 0 ? 400 : 0) + 2, 60), g] },
    reb: { foncer: [X(214, 78)], contourner: [X(snap.loin ? 296 : 266, snap.loin ? 112 : 82), X(214, 72)], claquer: [X(snap.loin ? 246 : 226, 86)], replier: [X(230, 270)] },
    coupe: { sceller: [mix(A.me, COURT.rim, 0.2), g], lobcoupe: [mix(A.me, COURT.rim, 0.5), g], back: [add(A.me, unit(A.me, A.men), 8), mix(A.me, COURT.rim, 0.5), g], ecarter: [add(mix(A.me, g, 0.5), lat, 12), g], reposer: [mix(A.me, g, 0.5), g] }, route: { ressortir: [mix(A.me, g, 0.5), g] },
    tete: { ecran: [X(236, 264), X(268, 240), g], sans: [X(152, 226), X(166, 160), g] }, pnr: { tourner: [X(272, 160), g], split: [g] } }[snap.zone];
  if (W && W[action]) return W[action];
  if (SHOT_MOVE[action]) return SHOT_MOVE[action](A.me, f, lat, k, snap).concat();
  if (dist(g, A.me) > 14) return [add(mix(A.me, g, 0.5), lat, 18), g];
  const D = { cross: -1, jambes: -1, dos: -1, spin: -1, dropfond: 1, dropmilieu: 1 }[action];
  return MOVES[action] && (MOVES[action].famille === 'dribble' || D) ? [add(add(A.me, lat, 13 * (D || 1)), f, 6)] : action === 'feinte' || action === 'jab' ? [add(A.me, f, 9), A.me] : [];
}
const SHOT_MOVE = {
  stepback: (m, f) => [add(m, f, -22)], pullup: (m, f, l, k, s) => [add(m, f, s.zone === 'recep' ? 46 : 12)], pasdecote: (m, f, l) => [add(m, l, 30)], layup: m => [mix(m, COURT.rim, 0.72)],
  euro: (m, f, l) => [add(mix(m, COURT.rim, 0.3), l, 18), add(mix(m, COURT.rim, 0.55), l, -18), mix(m, COURT.rim, 0.74)], reverse: (m, f, l, k) => [{ x: 200 + k * 4, y: 64 }, { x: 200 - k * 24, y: 54 }],
  floater: (m, f) => [add(m, f, 16)], hook: (m, f) => [add(m, f, 12)], upunder: (m, f, l) => [add(m, f, 6), add(add(m, f, 24), l, 12)], fadeaway: (m, f) => [add(m, f, -16)], facetir: (m, f) => [add(m, f, -5)]
};
const LBL = { roll: 'roll', popout: 'pop', ressortir: 'ressortir', lobcoupe: 'lob', ecarter: 't’écarter', relais: 'short roll', slip: 'slip', sceller: 'post', reposer: 'reposer', pop: 'pop', curl: 'curl', fade: 'flare (fade)', back: 'backdoor' };

const PS_INTRO = {
  drop: 'La meneuse passe ton écran. Ta défenseuse <b>recule</b> vers le cercle.', sortie: 'Ta défenseuse <b>sort</b> sur la meneuse et la freine : elle te lâche.', trappe: 'Elles sont <b>deux sur la meneuse</b> : elle recule avec le ballon.',
  change: 'Elles <b>changent</b> : la grande prend la meneuse, la petite prend toi.', avance: 'Ta défenseuse est sortie <b>trop tôt</b> : elle n’est plus entre toi et le cercle.' };
const PS_GO = { roll: 'Tu pivotes et tu <b>roules</b> vers le cercle.', slip: 'Tu <b>files</b> au cercle sans finir l’écran (slip).', relais: 'Tu t’arrêtes au lancer franc (<b>short roll</b>).', popout: 'Tu t’<b>écartes</b> derrière la ligne à 3 points (pop).', sceller: 'Tu prends <b>position</b> au poste bas.', reposer: 'Tu changes d’angle et tu <b>reposes</b> ton écran.' };
const PS_NO = { drop: 'Pourquoi ça ne marche pas : elle avait reculé, elle <b>t’attend sur ton chemin</b>.', sortie: 'Pourquoi ça ne marche pas : elle est <b>vite revenue</b> entre la meneuse et toi.', trappe: 'Pourquoi ça ne marche pas : deux défenseuses, bras levés, <b>empêchent la passe</b>.', change: 'Pourquoi ça ne marche pas : après le changement, la <b>ligne de passe</b> est bouchée.', avance: 'Pourquoi ça ne marche pas : elle est <b>revenue à temps</b> sur la ligne de passe.' };
const SB_INTRO = { bloque: 'Tu vas vers l’écran. Ton défenseur est <b>bloqué</b> dedans.', suit: 'Tu vas vers l’écran. Ton défenseur te <b>suit dans le dos</b>.', dessous: 'Tu vas vers l’écran. Ton défenseur <b>coupe dessous</b>.', devant: 'Tu vas vers l’écran. Ton défenseur est <b>au-dessus</b> et t’interdit la sortie.', change: 'Tu vas vers l’écran. Elles <b>changent</b> : la grande sort sur toi.' };
const SB_GO = { pop: 'Tu sors <b>tout droit</b> vers l’aile (pop).', curl: 'Tu <b>enroules</b> l’écran vers le cercle (curl).', fade: 'Tu t’<b>écartes</b> vers le coin (fade, ou flare).', back: 'Tu coupes <b>dans son dos</b> (backdoor).' };
const SB_NO = {
  pop: { x: 'Pourquoi ça ne marche pas : il est <b>au-dessus de toi</b>, sur la ligne de passe.' }, fade: { x: 'Pourquoi ça ne marche pas : il reste <b>sur la ligne de passe</b>.' },
  curl: { dessous: 'Pourquoi ça ne marche pas : il est passé dessous, il <b>t’attend côté cercle</b>.', change: 'Pourquoi ça ne marche pas : la grande <b>t’attend</b> de l’autre côté de l’écran.', x: 'Pourquoi ça ne marche pas : il <b>coupe la ligne de passe</b>.' },
  back: { x: 'Pourquoi ça ne marche pas : il est resté <b>entre toi et le cercle</b>.', devant: 'Pourquoi ça ne marche pas : il s’est <b>retourné à temps</b>.', change: 'Pourquoi ça ne marche pas : la grande est <b>entre toi et le cercle</b>.' } };

/** Déplace tout le monde vers la situation suivante. */
function settle(after, cap, opts = {}) {
  const B = sceneOf(after), tr = {};
  Object.keys(EL).forEach(id => { if (B[id]) tr[id] = [B[id]]; });
  return { cap, tr, dur: opts.dur || 850, noArrows: true, swap: opts.swap, noDrib: opts.noDrib };
}
const nextCap = after => `Nouvelle situation : ${situationText(snapshotOf(after)).split(' · ').join(', ')}.`;
function ending(phases, b, shooter, from) {   // tir : le ballon va au cercle
  const high = b.points === 3 || (b.shot && b.shot.pts === 3) ? 0.9 : 0.6, who = shooter === 'me' ? 'Tu tires' : 'Elle tire';
  if (b.end === 'contre') { phases.push({ cap: `${who}… mais le défenseur <b>contre</b> le ballon.`, tr: { def: [add(from, unit(from, COURT.rim), 13)] }, fly: { to: 'def', delay: 0.35, high: 0.4, shot: true }, tag: { id: 'def', txt: 'contré', dy: -24 }, dur: 900, hold: 300 }); return; }
  phases.push({ cap: `${who} : <b>${b.end === 'panier' ? `panier${b.points ? ` (+${b.points})` : ''}` : 'manqué'}</b>.`, fly: { to: { ...COURT.rim }, high, shot: true }, tag: b.end === 'panier' ? { p: { x: 200, y: 84 }, txt: `+${b.points}`, ok: true } : undefined, flash: b.end === 'panier', dur: 1000, hold: b.end === 'panier' ? 350 : 0 });
  if (b.end === 'rate' && !b.air) phases.push({ cap: 'Le ballon ressort du cercle.', fly: { to: { x: 200 + (from.x < 200 ? 42 : -42), y: 88 }, soft: true, hide: true }, tag: { p: { x: 200, y: 116 }, txt: 'manqué' }, dur: 550 });
}
/** Sans ballon : poseuse d'écran (ps) ou sortie d'écran (sb). La meneuse a le ballon. */
function offBall(snap, action, b, after, A, goal, way) {
  const ps = snap.zone === 'ps', r = snap.read, k = snap.wing === 'droite' ? 1 : -1, X = (x, y) => bend(snap, { x: k > 0 ? x : 400 - x, y });
  const grd = r === 'change' ? 'help' : 'def', swap = r === 'change', ph = [];
  const lost = b.end === 'perte', served = !lost && after.zone !== snap.zone && after.zone !== 'coupe';
  let men = A.men, body = way;
  if (ps) {
    men = r === 'drop' || r === 'change' ? X(294, 240) : X(176, 264);
    const via = r === 'drop' || r === 'change' ? [X(244, 254), men] : [X(222, 256), men];
    const D = { drop: [X(232, 138), X(272, 254)], sortie: [X(200, 252), X(164, 238)], trappe: [X(200, 260), X(168, 238)], change: [X(282, 212), X(236, 192)], avance: [X(202, 254), X(164, 240)] }[r];
    ph.push({ cap: PS_INTRO[r], tr: { men: via, def: [D[0]], help: [D[1]] }, tag: { id: 'def', txt: POSES[r].tag.toLowerCase(), dy: -18 }, dur: 1200, hold: 450 });
    if (action === 'reposer') {
      if (lost) ph.push({ cap: 'Tu bouges encore au moment du contact : <b>écran mobile</b>, faute offensive.', tr: { me: way.slice(0, 2) }, tag: { id: 'me', txt: 'faute', dy: -24 }, dur: 900, hold: 500 });
      else ph.push({ cap: PS_GO.reposer, tr: { me: way, men: [A.men] }, late: { men: 0.4 }, dur: 1300 }, settle(after, nextCap(after), { swap, noDrib: true }));
      return ph;
    }
  } else {
    const D = { bloque: X(310, 112), suit: X(328, 70), dessous: X(264, 124), devant: X(346, 104), change: X(292, 66) }[r];
    ph.push({ cap: SB_INTRO[r], tr: { me: [way[0]], def: [D], ...(r === 'change' ? { help: [X(340, 150)] } : {}) }, tag: { id: 'def', txt: SUIVIS[r].tag.toLowerCase(), dy: -18 }, dur: 900, hold: 350 });
    body = way.slice(1).length ? way.slice(1) : way;
  }
  const start = ps ? A.me : way[0], go = (ps ? PS_GO : SB_GO)[action], end = body[body.length - 1];
  if (served) {
    const B = sceneOf(after), close = after.open === 'ouvert' || (after.zone === 'raquette' && after.def.posture === 'desequilibre');
    const g = B.def, mid = close ? mix(ph[0].tr[grd] ? ph[0].tr[grd][0] : A[grd], g, 0.6) : g;
    ph.push({ cap: go, tr: { me: body, [grd]: [mid] }, late: { [grd]: 0.25 }, dur: 1250, hold: 150 });
    ph.push({ cap: `${b.text}`, tr: { [grd]: [g] }, fly: { to: 'me', high: 0.15 }, quiet: [grd], tag: { p: end, o: { x: 0, y: 34 }, txt: 'servie', ok: true }, dur: 750, hold: 450 });
    ph.push(settle(after, nextCap(after), { swap, noDrib: true }));
    return ph;
  }
  const deep = !lost && ((ps && r === 'drop') || (!ps && (action === 'back' || (action === 'curl' && (r === 'dessous' || r === 'change')))));
  const run = after.zone === 'coupe' && !lost ? part([start, ...body], 0.86) : part([start, ...body], lost ? 0.9 : 0.72), stopAt = run[run.length - 1];
  const block = deep ? at(curve([start, ...body]), 0.93) : mix(men, stopAt, r === 'trappe' ? 0.16 : 0.6);
  ph.push({ cap: go, tr: { me: run.slice(1) , ...(r === 'trappe' && ps ? {} : { [grd]: [block] }) }, late: { [grd]: 0.3 }, dur: 1200, hold: 150 });
  if (lost) {
    ph.push({ cap: `La meneuse tente la passe : <b>interceptée</b>. ${ps ? `La passe était forcée (${POSES[r].label}).` : 'La ligne de passe n’était pas ouverte.'}`, tr: { [grd]: [block] }, fly: { to: grd, high: 0.1 }, tag: { id: grd, txt: 'interceptée', dy: -20 }, dur: 900, hold: 600 });
    return ph;
  }
  if (after.zone === 'coupe') { const C = sceneOf(after); men = C.men; }
  const no = ps ? (action === 'sceller' ? (r === 'change' ? 'Pourquoi ça ne marche pas : la petite se bat et <b>passe devant toi</b>.' : 'Pourquoi ça ne marche pas : ce n’est pas une petite, elle <b>ne te laisse pas la position</b>.') : PS_NO[r]) : SB_NO[action][r] || SB_NO[action].x;
  ph.push({ cap: no, block: { from: men, to: stopAt, x: deep ? mix(men, stopAt, 0.5) : mix(men, stopAt, 0.42) }, tag: { p: deep ? block : mix(men, stopAt, 0.42), o: attStage.turn() ? { x: 0, y: deep ? -22 : 28 } : { x: deep ? 0 : k * 66, y: deep ? -20 : 2 }, txt: deep ? 'chemin fermé' : 'pas de passe' }, dur: 1000, hold: 900 });
  ph.push({ ...settle(after, `${after.zone === 'coupe' ? '<b>L’action continue ici.</b>' : ps ? 'Tu ressors poser un écran.' : 'Tu te replaces.'} ${nextCap(after)}`, { swap, dur: 1100, noDrib: true }) });
  return ph;
}
/** Tir manqué, mais le rebond reste à jouer. */
function toAir(ph, b, after) {
  if (!b.air) return;
  const B = sceneOf(after);
  ph.push({ ...settle(after, `Le ballon rebondit : <b>le rebond est à jouer</b>. Ton défenseur ${BLOCAGES[after.box].label}.`, { dur: 1000 }), fly: { to: B.ball, soft: true, hide: true, high: 0.4 }, tag: { p: B.def, o: { x: 0, y: -22 }, txt: BLOCAGES[after.box].tag.toLowerCase() }, hold: 400 });
}
/** Rebond offensif : la course, le contact, puis qui a le ballon. */
function rebound(ph, snap, action, b, after, A, way) {
  const name = `<b>${MOVES[action].label}</b>`, end = way[way.length - 1], air = A.ball, won = !b.end || b.end === 'violation';
  if (action === 'replier') { ph.push({ cap: `${name} : tu laisses le ballon et tu cours protéger ton panier.`, tr: { me: way, def: [add(air, { x: 4, y: 6 })] }, fly: { to: 'def', soft: true, hide: true, off: { x: 0, y: 6 } }, dur: 1200 }, { cap: b.text, tag: { id: 'me', txt: 'repli', ok: true, dy: -26 }, dur: 400, hold: 400 }); return; }
  if (won) {
    ph.push({ cap: `${name}.`, tr: { me: way, def: [snap.box === 'bloquee' ? mix(A.def, A.me, 0.1) : mix(A.def, air, 0.4)] }, dur: 1000 });
    if (action === 'claquer') ph.push({ cap: b.text, fly: { to: 'men', high: 0.5 }, tag: { id: 'me', txt: 'claqué', ok: true, dy: -26 }, dur: 900, hold: 250 });
    else ph.push({ cap: b.text, fly: { to: 'me', soft: true, hide: true }, tag: { id: 'me', txt: 'rebond', ok: true, dy: -26 }, dur: 600, hold: 350 });
    ph.push({ ...settle(after, nextCap(after), { dur: 900 }), ...(action === 'claquer' ? { fly: { to: 'me', delay: 0.4, high: 0.15 } } : {}) });
    return;
  }
  const run = part([A.me, ...way], b.end === 'perte' ? 0.45 : snap.box === 'bloquee' ? 0.4 : 0.75), tip = run[run.length - 1];
  ph.push({ cap: `${name}.`, tr: { me: run.slice(1), def: [b.end === 'perte' || snap.box === 'bloquee' ? add(tip, unit(tip, air), 20) : mix(A.def, air, 0.75)] }, dur: 900 });
  if (b.end === 'perte') ph.push({ cap: b.text, tag: { id: 'me', txt: 'faute', dy: -26 }, dur: 500, hold: 600 });
  else ph.push({ cap: `Pourquoi ça ne marche pas : ${snap.box === 'bloquee' ? 'son <b>écran retard</b> te barre la route' : snap.box === 'cote' ? 'il a <b>sauté avant toi</b>' : 'le ballon est <b>tombé de l’autre côté</b>'}. ${b.text}`, tr: { def: [add(air, { x: 4, y: 6 })] }, fly: { to: 'def', soft: true, hide: true, delay: 0.3, off: { x: 0, y: 6 } }, tag: { id: 'def', txt: 'rebond pour elles', dy: -24 }, dur: 900, hold: 500 });
}
/** L'action échoue : la suite se joue là où elle s'est arrêtée. On retient la place de chacune. */
const trip = (snap, action, A) => { const goal = goalOf(snap, action); return wayOf(snap, action, A, goal); };
function stopHere(snap, action, after, A) {
  if (after.zone !== 'route' && after.zone !== 'coupe') { after.at = null; return; }
  const M = MOVES[action], way = M ? trip(snap, action, A) : [], last = pts => pts[pts.length - 1];
  if (after.zone === 'route') {
    const still = !M || DRIB.has(action) || !way.length, q = still ? 0 : snap.zone === 'route' ? 0.35 : snap.zone === 'tete' ? 0.6 : 0.5, me = still ? A.me : last(part([A.me, ...way], q));
    const lead = leadRoute(after), int = lead ? mix(A.int, COURT.rim, snap.zone === 'route' ? 0.12 : snap.zone === 'pnr' ? 0.2 : 0.22) : null;
    const clear = int && dist(int, me) < 40 ? add(int, unit(me, int), 40 - dist(int, me)) : int;
    after.at = { zone: 'route', me, int: clear };
  } else {
    const from = snap.zone === 'sb' && way.length ? way : [A.me, ...way], me = !M || !way.length ? A.me : last(part(from, snap.zone === 'coupe' ? 0.7 : 0.86));
    const k = snap.wing === 'droite' ? 1 : -1, X = (x, y) => bend(snap, { x: k > 0 ? x : 400 - x, y });
    after.at = { zone: 'coupe', me, men: snap.zone === 'ps' ? (snap.read === 'drop' || snap.read === 'change' ? X(294, 240) : X(176, 264)) : A.men, int: snap.zone === 'sb' ? A.int : snap.at ? snap.at.int : undefined };
  }
}
const DRIB = new Set(['cross', 'jambes', 'dos', 'spin', 'inout', 'hesi']);
/** Il te coupe la route : il arrive devant toi, et tu t'arrêtes là. */
function routeFilm(ph, snap, action, b, after, A, way, name) {
  const B = sceneOf(after), goal = goalOf(snap, action), run = curve([A.me, B.me]), moved = dist(A.me, B.me) > 12;
  const path = moved && way.length ? part([A.me, ...way], snap.zone === 'route' ? 0.35 : snap.zone === 'tete' ? 0.6 : 0.5).slice(1) : moved ? run.slice(1) : [add(A.me, sideVector(snap.ballSide || 'fort', unit(A.me, COURT.rim)), 9), A.me];
  const face = ROUTES[after.read], others = {}; void goal; ['help', 'men', 'wing', 'int'].forEach(id => { if (A[id] && B[id] && dist(A[id], B[id]) > 4) others[id] = [B[id]]; });
  ph.push({ cap: `${name} : le défenseur <b>glisse devant toi</b>.`, tr: { me: path, def: [add(B.me, unit(B.me, COURT.rim), 21)], ...others }, late: { def: 0.1 }, quiet: Object.keys(others), dur: 1000, hold: 100 });
  const tip = B.me, cut = add(tip, unit(tip, COURT.rim), 24);
  ph.push({ cap: `Pourquoi ça ne marche pas : la <b>route est fermée</b>.`, block: { from: tip, to: add(tip, unit(tip, COURT.rim), 60), x: cut }, tag: { p: cut, o: { x: 0, y: -20 }, txt: 'route fermée' }, dur: 450, hold: 600 });
  ph.push({ ...settle(after, `${b.text} <b>L’action continue ici</b> : il est ${face.label}.`, { dur: 750 }), tag: { p: B.def, o: { x: 0, y: -22 }, txt: face.tag.toLowerCase() }, hold: 350 });
}
const COUPE_GO = { sceller: 'Tu prends <b>position</b>, main tendue.', lobcoupe: 'Tu montres ta main : tu demandes le <b>lob</b>.', back: 'Tu coupes <b>dans son dos</b>.', ecarter: 'Tu t’<b>écartes</b> derrière la ligne à 3 points.', reposer: 'Tu ressors pour <b>rejouer l’écran</b>.' };
/** Sans ballon, après une course ratée : on rejoue de là. */
function coupeFilm(snap, action, b, after, A) {
  const ph = [], M = MOVES[action];
  if (!M) { ph.push(settle(after, `Tu hésites. ${nextCap(after)}`, { dur: 1000, noDrib: true })); return ph; }
  const way = trip(snap, action, A), B = sceneOf(after), go = COUPE_GO[action] || '';
  if (b.end === 'perte') {
    const path = way.length ? part([A.me, ...way], 0.7).slice(1) : [], tip = path.length ? path[path.length - 1] : A.me;
    ph.push({ cap: go, tr: { me: path, def: [add(tip, unit(tip, A.men), 20)] }, late: { def: 0.2 }, dur: 1000, hold: 100 });
    ph.push(b.turnover === 'passage' ? { cap: b.text, tag: { id: 'me', txt: 'faute', dy: -24 }, dur: 500, hold: 600 } : { cap: `La meneuse tente la passe : <b>interceptée</b>.`, fly: { to: 'def', high: action === 'lobcoupe' ? 0.5 : 0.1 }, tag: { id: 'def', txt: 'interceptée', dy: -20 }, dur: 900, hold: 600 });
    return ph;
  }
  if (action === 'reposer') { ph.push({ cap: go, tr: { me: [mix(A.me, B.me, 0.5), B.me], def: [B.def], help: [B.help], men: [B.men], int: [B.int], wing: [B.wing] }, quiet: ['def', 'help', 'men', 'int', 'wing'], dur: 1300, hold: 150 }, settle(after, nextCap(after), { noDrib: true })); return ph; }
  if (['recep', 'poste', 'raquette', 'aile'].includes(after.zone)) {
    ph.push({ cap: go, tr: { me: way.length ? way : [B.me], def: [mix(A.def, B.def, 0.6)] }, late: { def: 0.25 }, dur: 1150, hold: 100 });
    ph.push({ cap: b.text, tr: { me: [B.me], def: [B.def] }, quiet: ['def', 'me'], fly: { to: 'me', high: action === 'lobcoupe' ? 0.8 : 0.15 }, tag: { p: B.me, o: { x: 0, y: 34 }, txt: 'servie', ok: true }, dur: 800, hold: 400 });
    ph.push(settle(after, nextCap(after), { noDrib: true }));
    return ph;
  }
  ph.push({ cap: go, tr: { me: dist(A.me, B.me) > 6 && way.length ? part([A.me, ...way], 0.7).slice(1) : [], def: [B.def] }, late: { def: 0.2 }, dur: 1000, hold: 100 });
  ph.push({ cap: `Pourquoi ça ne marche pas : ${b.text.charAt(0).toLowerCase()}${b.text.slice(1)}`, block: { from: A.men, to: B.me, x: mix(A.men, B.me, 0.55) }, tag: { p: mix(A.men, B.me, 0.45), o: { x: 0, y: -18 }, txt: 'pas de passe' }, dur: 700, hold: 700 });
  ph.push(settle(after, `<b>L’action continue ici.</b> ${nextCap(after)}`, { noDrib: true, dur: 700 }));
  return ph;
}
/** Construit le film d'une décision d'attaque. b = ce qui est arrivé ; after = la situation d'après. */
function attack(snap, action, b, after) {
  if (b.flow) {   // battu, personne n'aide : la même action va jusqu'au panier
    const mid = applySet(cloneNext(snap), b.flow.set); mid.help = 0; mid.par = null;
    const film = attack(snap, action, { ok: true, end: null, text: b.flow.text, points: 0 }, mid), P = film.phases, B = sceneOf(mid), rim = mix(B.me, COURT.rim, 0.55);
    const l = P[P.length - 1]; l.cap = `${b.flow.text} <b>${b.flow.pourquoi || 'Personne ne vient en aide'} : tu vas au bout.</b>`; l.tag = undefined; l.hold = 0; l.dur = Math.min(l.dur || 800, 600);
    P.push({ cap: 'Ton défenseur est <b>battu</b>, la route est libre.', tr: { me: [rim], def: [add(rim, unit(COURT.rim, rim), 22)] }, late: { def: 0.15 }, dur: 520 });
    ending(P, b, 'me', rim); toAir(P, b, after); after.at = null;
    return film;
  }
  const A = sceneOf(snap), z = snap.zone, off = z === 'ps' || z === 'sb', M = MOVES[action], ph = [];
  stopHere(snap, action, after, A);
  const film = { start: A, holder: off ? 'men' : 'me', phases: ph, barUntil: z === 'ps' || z === 'tete' ? 0 : undefined };
  if (z === 'coupe') { film.holder = 'men'; film.phases = coupeFilm(snap, action, b, after, A); if (b.end === 'violation') buzz(film.phases); return film; }
  if (!M) { ph.push(settle(after, `Tu hésites. ${nextCap(after)}`, { dur: 1100, noDrib: off })); return film; }
  const goal = goalOf(snap, action), way = wayOf(snap, action, A, goal), name = `<b>${M.label}</b>`;
  const realEnd = ['panier', 'rate', 'contre', 'perte'].includes(b.end);
  if (off) { film.phases = offBall(snap, action, b, after, A, goal, way); if (z === 'sb') film.barUntil = 1; if (b.end === 'violation') buzz(film.phases); return film; }
  const f = unit(A.me, COURT.rim), tgt = targetOf(snap, action);
  if (z === 'reb') { film.holder = null; rebound(ph, snap, action, b, after, A, way); if (b.end === 'violation') buzz(ph); return film; }
  const stealer = z === 'pnr' && (snap.cover === 'sortie' || snap.cover === 'trappe') ? 'help' : 'def';
  if (tgt) {   // passe
    const roll = z === 'pnr' && tgt === 'int' ? { int: [{ x: A.int.x + (200 - A.int.x) * 0.5, y: action === 'lob' ? 78 : 98 }] } : {};
    const to = roll.int ? roll.int[0] : A[tgt];
    if (b.end === 'perte') {
      const p = mix(A.me, to, 0.5);
      ph.push({ cap: `${name} : elle a <b>lu ta passe</b>, le ballon est intercepté.`.replace('elle a', z === 'ps' ? 'elle a' : 'la défense a'), tr: { ...roll, [stealer]: [p] }, fly: { to: stealer, delay: 0.3, high: action === 'lob' ? 0.6 : 0.1 }, tag: { id: stealer, txt: 'interceptée', dy: -22 }, dur: 1100, hold: 600 });
      return film;
    }
    ph.push({ cap: `${name} : ${{ men: 'la meneuse', wing: 'l’extérieure', int: 'l’intérieure', x1: 'l’autre extérieure' }[tgt]} reçoit${z === 'pnr' && (snap.cover === 'sortie' || snap.cover === 'trappe') ? ', laissée libre' : ''}.`, tr: roll, fly: { to: tgt, delay: 0.2, high: action === 'lob' ? 0.8 : 0.15 }, tag: { p: to, o: { x: 0, y: -22 }, txt: 'reçoit', ok: true }, dur: 1100, hold: 250 });
    ending(ph, b, tgt, to); toAir(ph, b, after);
    return film;
  }
  if (realEnd && b.end !== 'perte') {   // ton tir
    if (way.length) ph.push({ cap: `${name}.`, tr: { me: way, def: [add(way[way.length - 1], f, z === 'raquette' && snap.def.posture === 'desequilibre' ? -20 : b.end === 'contre' ? 14 : 24)] }, late: { def: 0.2 }, dur: 900 });
    else ph.push({ cap: `${name} : tu lèves le ballon.`, tr: { def: [mix(A.def, A.me, 0.15)] }, quiet: ['def'], dur: 450 });
    ending(ph, b, 'me', way.length ? way[way.length - 1] : A.me); toAir(ph, b, after);
    return film;
  }
  if (after.zone === 'route' && !b.ok && !['perte', 'panier', 'rate', 'contre'].includes(b.end)) { routeFilm(ph, snap, action, b, after, A, way, name); if (b.end === 'violation') buzz(ph); return film; }
  const B = sceneOf(after), moved = goal && dist(sceneOf(goal).me, A.me) > 14;
  if (b.end === 'perte') {
    const run = way.length ? part([A.me, ...way], 0.6).slice(1) : [];
    const whistle = b.turnover && b.turnover !== 'interception';
    ph.push({ cap: `${name}…`, tr: { me: run, def: [add(run.length ? run[run.length - 1] : A.me, f, 17)], ...(z === 'tete' ? {} : {}) }, late: { def: 0.25 }, dur: 900 });
    ph.push(whistle ? { cap: b.text, tag: { id: 'me', txt: b.turnover === 'marcher' ? 'marcher' : 'faute', dy: -26 }, dur: 500, hold: 700 } : { cap: b.text, fly: { to: stealer, high: 0.1, off: { x: 0, y: 8 } }, tag: { id: stealer, txt: 'perdu', dy: -24 }, dur: 650, hold: 600 });
    return film;
  }
  if (z === 'tete' && after.zone === 'pnr') {
    ph.push({ cap: 'Tu passes au ras de <b>l’écran</b>, ton défenseur doit choisir son chemin.', tr: { me: way, def: after.cover === 'change' ? [B.def] : after.chase === 'dessous' ? [add(B.def, { x: -(snap.wing === 'droite' ? 1 : -1) * 34, y: 6 }), B.def] : [add(A.me, { x: 0, y: -14 }), B.def] }, late: { def: 0.2 }, dur: 1200, hold: 150 });
    ph.push({ cap: b.text, tr: { help: [B.help], int: [B.int], def: [B.def], y1: [B.y1], y2: [B.y2], y3: [B.y3] }, quiet: ['def', 'y1', 'y2', 'y3'], tag: { p: B.help, o: { x: 0, y: -20 }, txt: COUVERTURES[after.cover].tag.toLowerCase() }, dur: 1000, hold: 400 });
    if (b.end === 'violation') buzz(ph);
    return film;
  }
  if (moved && after.zone === goal.zone && dist(B.me, A.me) > 14) {   // ça passe
    const all = {}, late = { def: 0.3 }, others = ['help', 'men', 'wing', 'int', 'x1', 'y1', 'y2', 'y3']; others.forEach(id => { if (A[id] && B[id] && dist(A[id], B[id]) > 5) { all[id] = [B[id]]; late[id] = 0.35; } });   // tout le monde bouge avec toi
    ph.push({ cap: `${name}.`, tr: { me: way, def: [B.def], ...all }, late, quiet: others, dur: 1150, hold: 100 });
    ph.push({ ...settle(after, `${b.text}${after.help && !/vient en aide/.test(b.text) ? ` La défenseuse de ${parNom(after, after.par)} vient en <b>aide</b> : elle l’a laissée seule.` : ''}`, { dur: 600 }), noArrows: false, quiet: ['men', 'wing', 'int', 'def'] });
  } else if (moved) {   // route fermée
    const run = part([A.me, ...way], 0.5), tip = run[run.length - 1], cut = at(curve([A.me, ...way]), 0.68);
    ph.push({ cap: `${name} : le défenseur <b>glisse devant toi</b>.`, tr: { me: run.slice(1), def: [cut] }, late: { def: 0.1 }, dur: 900 });
    ph.push({ cap: `Pourquoi ça ne marche pas : la <b>route est fermée</b>.`, block: { from: tip, to: cut, x: cut }, tag: { p: cut, o: { x: 0, y: -20 }, txt: 'route fermée' }, dur: 500, hold: 700 });
    ph.push(settle(after, b.text, { dur: 900 }));
  } else {   // feinte, dribble sur place, dos au panier
    const D = after.def.posture, txt = b.ok ? (D === 'feinte' ? 'il mord' : D === 'desequilibre' ? 'déséquilibré' : D === 'retrait' ? 'il recule' : 'réussi') : 'il reste là';
    ph.push({ cap: `${name}.`, tr: { me: way.length ? way : [add(A.me, f, 5), A.me], def: [b.ok ? B.def : mix(A.def, B.def, 0.5)] }, late: { def: 0.3 }, dur: 900, hold: 100 });
    ph.push({ ...settle(after, b.text, { dur: 750 }), tag: { p: B.def, o: { x: 0, y: -24 }, txt, ok: !!b.ok }, hold: 400 });
  }
  if (b.end === 'violation') buzz(ph);
  return film;
}
function buzz(ph) { ph.push({ cap: 'Le buzzer : <b>24 secondes</b>, ballon rendu.', tag: { p: { x: 200, y: 130 }, txt: '24 secondes' }, dur: 500, hold: 400 }); }
const ofEntry = e => ({ air: !!e.exec.rebound, end: e.exec.rebound ? 'rate' : e.exec.end, ok: isPositiveResult(e) || e.exec.success, text: e.exec.text, points: e.exec.points, shot: e.exec.shot, turnover: e.exec.turnover, flow: e.exec.flow || null });
/** Film de la décision que tu viens de prendre. */
function playAttack(snap, entry, s, cb) {
  stop(); $('#floatTxt').classList.remove('go');
  renderCourt(snap, null, true);
  let film;
  try { film = attack(snap, entry.action, ofEntry(entry), s); } catch (err) { console.error(err); renderCourt(s, entry, false); cb(); return; }
  begin(film, attStage, { kind: 'att', snap, entry }, cb);
}
const attKind = b => (b.end === 'perte' ? 'perte' : b.end === 'panier' ? 'panier' : b.end ? 'rate' : b.ok ? 'ok' : 'ko');
function attackOptions(entry) {
  const snap = F.ctx && F.ctx.snap; if (!snap) return '';
  const ev = entry.evaluation.ev || {}, top = Math.max(...Object.values(ev)), q = v => (top - v <= GAME_CONFIG.ecartBon ? 'bon' : top - v <= GAME_CONFIG.ecartMoyen ? 'moyen' : 'mauvais');
  F.ctx.groups = {};
  return optionsHTML(Object.keys(ev).sort((a, b) => ev[b] - ev[a]).map(id => { const g = F.ctx.groups[id] = groups(plan(snap, id).branches, attKind); return { id, label: MOVES[id].label, q: q(ev[id]), qLabel: QUALITY_LABEL[q(ev[id])], ev: `${points(ev[id])} point${ev[id] >= 2 ? 's' : ''} attendu${ev[id] >= 2 ? 's' : ''}`, g, mine: id === entry.action }; }));
}
/* ---------- Avant de choisir : où mène chaque option ---------- */
function coursesOf(s, action) {
  const A = sceneOf(s), M = MOVES[action], goal = goalOf(s, action), tgt = targetOf(s, action);
  if (tgt) return { arrows: [[[A.me, A[tgt]], 'pass']], end: A[tgt] };
  const way = wayOf(s, action, A, goal), end = way.length ? way[way.length - 1] : A.me, shot = plan(s, action).branches.some(b => b.end === 'panier');
  const arrows = [];
  if (way.length && action !== 'feinte') arrows.push([[A.me, ...way], s.zone === 'ps' || s.zone === 'sb' || s.zone === 'coupe' || s.dribble === 'mort' ? 'run' : 'drib']);
  if (shot) arrows.push([[end, COURT.rim], 'shot']);
  return { arrows, end: mix(at(curve([A.me, ...way]), 0.86), end, 0.3), M };
}
function drawCourses(s, hot) {
  const g = $('#fx'); if (!g || F.film) return;
  const off = s.zone === 'ps' || s.zone === 'sb' || s.zone === 'coupe', ids = off && F.arrows ? availableActions(s).filter(id => id !== 'reposer' || hot === id) : hot ? [hot] : [];
  $('#court').classList.toggle('courses', off && F.arrows);
  const out = [], top = [];
  ids.sort((a, b) => (a === hot) - (b === hot)).forEach(id => {
    let c; try { c = coursesOf(s, id); } catch (e) { return; }
    const cls = hot ? (id === hot ? 'hot' : 'cold') : '';
    c.arrows.forEach(([pts, kind]) => out.push(arrowSVG(pts, kind, `mine ${cls}`, 15, kind === 'shot' ? 12 : 4)));
    if (off) { const b = $(`.action[data-action="${id}"]`), key = b && b.getAttribute('aria-keyshortcuts'), p = { ...c.end }; const k = s.wing === 'droite' ? 1 : -1, dx = { popout: 20, pop: 18, fade: -26, sceller: 30, slip: 26, roll: -26, relais: -40, reposer: 34, lobcoupe: 46, ecarter: 8, curl: -26, back: -20 }[id] || 0, dy = { popout: 24, pop: 26, fade: 48, sceller: -6, slip: 2, roll: -12, relais: 0, reposer: 6, lobcoupe: -22, ecarter: -12, curl: -10, back: -14 }[id] || 0;
      const short = attStage.turn() && id !== hot && key;   // terrain entier : le numéro suffit, le nom vient au survol
      top.push(textSVG(short ? add(p, { x: k * dx * 0.4, y: dy * 0.4 }) : { x: p.x + k * dx, y: p.y + dy }, short ? key : `${key ? `${key} ` : ''}${LBL[id] || MOVES[id].label}`, `lab ${cls}`)); }
  });
  g.innerHTML = out.join(''); $('#fxTop').innerHTML = top.join('');
}
/** Nouvelle décision : flèche de lecture (ce que vient de faire la défense) et flèches des options. */
function prepare(s, instant) {
  if (F.film || F.stage) stop();
  const box = $('#filmBar'); box.hidden = false; box.dataset.sig = '';
  const off = s.zone === 'ps' || s.zone === 'sb', run = off || s.zone === 'coupe';
  box.innerHTML = `<p class="fb-cap"><span>${run ? 'Flèches : où mène chaque option. Passe la souris sur une action pour la voir seule.' : 'Passe la souris sur une action pour voir sa flèche.'}</span></p>${run ? `<div class="fb-ctl"><button class="fb-b" data-film="arrows" aria-pressed="${F.arrows}">${F.arrows ? 'Cacher les flèches' : 'Montrer les flèches'}</button></div>` : ''}`;
  $('#fxRead').innerHTML = ''; $('#floatTxt').classList.remove('go');
  if (off) {   // la défense bouge vers sa position : on voit d'où elle vient
    const k = s.wing === 'droite' ? 1 : -1, X = (x, y) => ({ x: k > 0 ? x : 400 - x, y }), A = sceneOf(s), from = s.zone === 'ps' ? bend(s, X(240, 190)) : X(296, 64), el = $('#tokDef');
    el.style.transition = 'none'; setPos(el, from); void el.getBoundingClientRect(); el.style.transition = ''; setPos(el, A.def);
    $('#fxRead').innerHTML = arrowSVG([from, A.def], 'foe', 'read', 4, 14);
  }
  drawCourses(s, null);
}

/* =========================================================================
   DÉFENSE
   ========================================================================= */
const IDS = ['A', 'P', 'B', 'me', 'D1', 'D2', 'E1', 'E2', 'E3', 'E4', 'F1', 'F2', 'F3', 'F4'];
let D = null;   // outils donnés par defense.js : spots, redraw
const defEl = id => $(`#defScene [data-p="${id}"]`);
const defStage = {
  set(id, p) { const el = defEl(id); if (el) { el._p = p; el.style.opacity = 1; el.style.transform = `translate(${n1(p.x)}px, ${n1(p.y)}px)`; } },
  ball(p, z) { const el = defEl('ball'); if (el) { el._p = p; el.style.opacity = 1; el.style.transform = `translate(${n1(p.x)}px, ${n1(p.y)}px) scale(${z.toFixed(2)})`; D.face(); } },
  foe: id => id === 'A' || id === 'P' || id === 'B' || id[0] === 'E',
  fx(h, top = '') { const g = $('#defScene .fxd'), t = $('#defScene .fxt'); if (g) { g.innerHTML = h; t.innerHTML = top; } },
  turn: () => ($('#defScene .fcl') ? -1 : 0),
  filming(on) { const v = $('#defScene svg'); if (v) v.classList.toggle('filming', on); const l = $('#defScene .dlink'); if (on && l) l.setAttribute('d', ''); },
  flash() {}, open() {}, close() { const b = $('#defBar'); if (b) { b.hidden = true; b.innerHTML = ''; b.dataset.sig = ''; } },
  reset(ctx) { D.draw(ctx.snap); this.filming(true); }, bar: () => $('#defBar'), names() {}
};
const DRIM = { x: 200, y: 50 };
/** Où tu vas selon ton choix. */
function defMove(s, a, o, k) {
  const A = o.A, u = p => unit(p, DRIM), lat = { x: -u(A).y * k, y: u(A).x * k }, front = (d, w = 0) => add(add(A, u(A), d), lat, w);
  switch (s.node) {
    case 'loin': return { coller: [add(o.B, unit(o.B, A), 17)], placer: [{ x: o.B.x + (A.x - o.B.x) * (s.loin ? 0.46 : 0.34), y: Math.min(o.B.y, A.y) - (s.loin ? 58 : 38) }], tricher: [mix(o.B, A, 0.42)] }[a];
    case 'porteuse': return { colle: [front(19)], colleFort: [front(19, -9)], bras: [front(30)], brasFort: [front(30, -10)], recule: [front(62)] }[a];
    case 'closeout': return { sprint: [front(17)], pas: [front(44), front(27)], loin: [front(58)] }[a];
    case 'tirfeinte': return { main: [add(o.me, unit(o.me, A), 7)], saute: [mix(o.me, A, 0.55)], reculer: [add(o.me, u(A), 22)] }[a];
    case 'drive': return { glisse: [front(26)], oriente: [front(18, -20)], voler: [add(A, { x: k * 10, y: 6 })], faute: [add(A, u(A), 12)] }[a];
    case 'poste': return { milieu: [add(add(A, u(A), 18), { x: -k * 8, y: 10 })], fond: [add(add(A, u(A), 16), { x: k * 6, y: -14 })], devant: [add(A, { x: k * 8, y: 24 })], reculer: [add(o.me, u(A), 22)] }[a];
    case 'ecran': return { dessus: [{ x: 200 + k * 30, y: 256 }, { x: 200 + k * 66, y: 232 }], dessous: [{ x: 200 + k * 34, y: 196 }, { x: 200 + k * 74, y: 186 }], change: [{ x: 200 + k * 34, y: 206 }], deux: [{ x: 200 + k * 14, y: 238 }] }[a];
    case 'aide': return { aider: [add(A, u(A), 24)], feinter: [mix(o.me, add(A, u(A), 24), 0.45), o.me], rester: [add(o.B, unit(o.B, DRIM), 16)] }[a];
    case 'rebond': return { box: [add(A, u(A), 16), { x: 200 + k * 24, y: 84 }], ballon: [{ x: 206, y: 74 }], partir: [{ x: 200 + k * 40, y: 250 }] }[a];
  }
  return [o.me];
}
const DEF_LBL = { saute: 'saut', main: 'main haute', voler: 'main tendue', faute: 'faute' };
function defence(snap, a, b, after) {
  const S = D.spots(snap), o = S.o, k = S.k, ph = [], film = { start: { ...o, ball: S.ball }, holder: snap.node === 'rebond' ? null : 'A', phases: ph }, name = `<b>${DEF.CHOICES[snap.node][a]}</b>`;
  const go = defMove(snap, a, o, k), txt = b.text, spotM = { x: 200 - k * 116, y: 168 };
  const mate = ['E1', 'E2', 'E3', 'E4'].filter(i => o[i]).sort((x, y) => dist(o[x], spotM) - dist(o[y], spotM))[0] || spotM;   // à cinq, la passe va à une vraie joueuse
  const tr = { me: go };
  if (snap.node === 'ecran') { tr.A = [{ x: 200 + k * 34, y: 258 }, { x: 200 + k * 82, y: a === 'deux' ? 256 : 234 }]; if (a === 'change') tr.D1 = [{ x: 200 + k * 76, y: 204 }]; if (a === 'deux') { tr.A = [{ x: 200 + k * 30, y: 262 }]; tr.D1 = [{ x: 200 + k * 46, y: 246 }]; } if (a === 'dessus') tr.D1 = [{ x: 200 + k * 60, y: 168 }]; tr.P = [{ x: 200 + k * 34, y: 176 }]; }
  ph.push({ cap: snap.node === 'ecran' ? `${name} : ${{ dessus: 'tu suis la porteuse, tu es derrière elle.', dessous: 'tu coupes sous l’écran, tu l’attends de l’autre côté.', change: 'tu prends la poseuse, ta grande prend la porteuse.', deux: 'vous êtes deux sur la porteuse, la poseuse est seule.' }[a]}` : `${name}.`, tr, late: snap.node === 'ecran' ? { P: 0.45, D1: 0.3 } : undefined, tag: DEF_LBL[a] ? { id: 'me', txt: DEF_LBL[a], ok: true, dy: -30 } : undefined, dur: snap.node === 'ecran' ? 1300 : 900, hold: 250, noDrib: snap.node !== 'ecran' });
  const aEnd = tr.A ? tr.A[tr.A.length - 1] : o.A;
  if (snap.node === 'loin' && !b.end && after.node !== 'aide' && after.node !== 'rebond') {   // la passe vient sur ta joueuse
    const n = D.spots(after).o.me;
    ph.push({ cap: txt, tr: { me: [after.node === 'porteuse' ? add(o.B, unit(o.B, DRIM), 24) : n] }, late: { me: 0.35 }, fly: { to: 'B', delay: 0.15 }, dur: 1100, hold: 350 });
    return film;
  }
  if (snap.node === 'loin' && (b.end === 'panier' || b.end === 'stop' || b.end === 'contre' || after.node === 'rebond') && /^A passe/.test(txt)) {   // A a passé ta coéquipière
    const c = { x: 200 + (o.A.x - 200) * 0.16, y: 78 };
    ph.push({ cap: 'A <b>passe ta coéquipière</b> : tu es trop loin pour aider.', tr: { A: [c], D1: [add(c, { x: 12, y: 24 })] }, late: { D1: 0.2 }, dur: 1100 });
    if (!b.end) { ph.push({ cap: txt, fly: { to: DRIM, high: 0.5, shot: true }, dur: 800 }, { cap: 'Le ballon est en l’air : le <b>rebond</b> se joue.', fly: { to: { x: 200 + k * 16, y: 70 }, soft: true, hide: true }, dur: 600 }); return film; }
    ph.push({ cap: txt, fly: { to: b.end === 'panier' ? DRIM : { x: 200 - k * 26, y: 92 }, high: 0.5, shot: true }, tag: { p: { x: 200, y: 120 }, txt: b.points ? `+${b.points}` : b.end === 'contre' ? 'contré' : 'arrêtée', ok: !b.points }, dur: 800, hold: 400 });
    return film;
  }
  if (snap.node === 'loin' && /coupe dans ton dos/.test(txt)) {
    const c = { x: 200 + k * 26, y: 74 };
    ph.push({ cap: 'Ta joueuse <b>coupe dans ton dos</b> pendant que tu regardes la passe.', tr: { B: [{ x: 200 + k * 112, y: 112 }, c], me: [mix(go[go.length - 1], c, 0.35)] }, late: { me: 0.4 }, fly: { to: 'B', delay: 0.5 }, dur: 1300, hold: 150 });
    ph.push({ cap: txt, fly: { to: DRIM, high: 0.4, shot: true }, tag: b.end ? { p: { x: 200, y: 120 }, txt: b.points ? `+${b.points}` : 'contré', ok: !b.points } : undefined, dur: 700, hold: 350 });
    if (!b.end) ph.push({ cap: 'Le ballon est en l’air : le <b>rebond</b> se joue.', fly: { to: { x: 200 + k * 16, y: 70 }, soft: true, hide: true }, dur: 600 });
    return film;
  }
  if (!b.end) {
    const B = D.spots(after), t2 = {};
    IDS.forEach(id => { if (B.o[id] && (o[id])) t2[id] = [B.o[id]]; });
    if (after.node === 'rebond') {
      const reb = B.o.A; ph.push({ cap: txt, tr: t2.A && dist(reb, aEnd) > 60 ? {} : {}, fly: { to: DRIM, high: 0.8, shot: true }, dur: 1000 });
      ph.push({ cap: 'Le ballon est en l’air : le <b>rebond</b> se joue.', tr: t2, fly: { to: { x: 200 + k * 16, y: 70 }, soft: true, hide: true }, noArrows: true, dur: 700 });
    } else ph.push({ cap: txt, tr: t2, dur: 1000, noDrib: after.node === 'tirfeinte', quiet: ['D1', 'D2', 'E1', 'E2', 'E3', 'E4', 'F1', 'F2', 'F3', 'F4'], hold: 250 });
    return film;
  }
  const good = !b.points, tag = { p: { x: 200, y: 120 }, txt: good ? ({ vol: 'volé', contre: 'contré', rebond: 'rebond' }[b.end] || 'arrêtée') : `+${b.points}`, ok: good };
  if (b.end === 'vol') ph.push({ cap: txt, fly: { to: 'me' }, tag, dur: 700, hold: 400 });
  else if (b.end === 'contre') { ph.push({ cap: 'Elle tire…', tr: { me: [mix(go[go.length - 1], aEnd, 0.5)] }, fly: { to: 'me', delay: 0.3, high: 0.4, shot: true }, dur: 900 }); ph.push({ cap: txt, tag, dur: 500, hold: 400 }); }
  else if (b.end === 'rebond') ph.push({ cap: txt, fly: { to: a === 'partir' ? { x: 188, y: 84 } : 'me', soft: true }, tag, dur: 800, hold: 400 });
  else if (b.end === 'lancers') { ph.push({ cap: 'Coup de sifflet : <b>faute</b>.', tag: { id: 'me', txt: 'faute', dy: -30 }, dur: 500, hold: 400 }); ph.push({ cap: txt, tr: { A: [{ x: 200, y: 160 }], me: [{ x: 200 + k * 70, y: 130 }] }, fly: { to: DRIM, delay: 0.55, high: 0.6, shot: true }, tag, dur: 1500, hold: 350 }); }
  else if (snap.node === 'rebond') { ph.push({ cap: 'Elle prend le <b>rebond offensif</b>.', tr: { A: [{ x: 200 + k * 20, y: 78 }] }, fly: { to: 'A', soft: true, hide: true }, dur: 800 }); ph.push({ cap: txt, fly: { to: b.end === 'panier' ? DRIM : { x: 200 + k * 12, y: 64 }, high: 0.4, shot: true }, tag, dur: 800, hold: 400 }); }
  else {
    const toB = o.B && /ta joueuse|elle passe|et passe/i.test(txt), toP = o.P && /rouleuse|poste/i.test(txt), pass = toB || toP || /passe|ressort|coéquipière|tourner|libre|cherche/i.test(txt) && !/lobée/i.test(txt);
    if (pass) {
      const dest = toB ? 'B' : toP ? 'P' : mate;
      const said = txt.split(/(?<=[.!]) /), first = said[0], rest = said.slice(1).join(' ') || txt;
      ph.push({ cap: first, tr: toP ? { P: [{ x: 200 + k * 18, y: 92 }] } : {}, fly: { to: dest, delay: 0.25 }, tag: dest === mate ? { p: typeof mate === 'string' ? o[mate] : mate, o: { x: 0, y: 24 }, txt: 'coéquipière' } : undefined, dur: 1100, hold: 250 });
      ph.push({ cap: rest, fly: { to: b.end === 'panier' ? DRIM : { x: DRIM.x - k * 14, y: DRIM.y + 18 }, high: 0.7, shot: true }, tag, dur: 900, hold: 400 });
    } else {
      const drive = /cercle|finit|lay-up|tourne|approche|marque|panier/i.test(txt) && (snap.node === 'drive' || snap.node === 'aide' || snap.node === 'poste'), c = { x: 200 + k * 22, y: 76 };
      if (drive) ph.push({ cap: 'Elle va au <b>cercle</b>.', tr: { A: [c], ...(snap.node === 'drive' ? { me: [add(c, { x: k * 22, y: 16 })] } : {}) }, dur: 900 });
      ph.push({ cap: txt, fly: { to: b.end === 'panier' ? DRIM : { x: 200 - k * 100, y: 190 }, high: 0.6, shot: b.end === 'panier' }, tag, dur: 900, hold: 400 });
    }
  }
  return film;
}
const snapDef = s => ({ ...s, A: { ...s.A }, history: s.history.slice(), over: false });
function playDefence(snap, entry, s, cb) {
  stop();
  D.draw(snap);
  let film;
  try { film = defence(snap, entry.action, entry, s); } catch (err) { console.error(err); cb(); return; }
  begin(film, defStage, { kind: 'def', snap, entry }, cb);
}
const defKind = b => (!b.end ? 'suite' : b.points ? 'encaisse' : b.end === 'lancers' ? 'stop' : b.end);
function defenceOptions(entry) {
  const snap = F.ctx && F.ctx.snap; if (!snap) return '';
  const ev = entry.evaluation.ev, low = Math.min(...Object.values(ev)), q = v => (v - low <= 0.05 ? 'bon' : v - low <= 0.18 ? 'moyen' : 'mauvais');
  F.ctx.groups = {};
  return optionsHTML(Object.keys(ev).sort((a, b) => ev[a] - ev[b]).map(id => { const g = F.ctx.groups[id] = groups(DEF.defPlan(snap, id).branches, defKind); return { id, label: DEF.CHOICES[snap.node][id], q: q(ev[id]), qLabel: QUALITY_LABEL[q(ev[id])], ev: `${points(ev[id])} encaissé${ev[id] >= 2 ? 's' : ''}`, g, mine: id === entry.action }; }));
}
function drawDefCourse(s, hot) {
  if (F.film || !s) return;
  const S = D.spots(s);
  defStage.fx(hot ? arrowSVG([S.o.me, ...defMove(s, hot, S.o, S.k)], 'run', 'mine hot', 12, 2) : '');
}

/* ---------- Boutons ---------- */
const alternative = (a, k) => {
  const { snap, groups: g, kind } = F.ctx;
  if (!g[a] || !g[a][k]) return;
  const b = g[a][k].b, label = kind === 'att' ? MOVES[a].label : DEF.CHOICES[snap.node][a];
  const title = `${label} : ${KIND[k][0].toLowerCase()} (${Math.max(1, Math.round(100 * g[a][k].p))} %).`;
  if (kind === 'att') { const after = applySet(cloneNext(snap), b.set); if (!b.end) { const hp = helpPlan(after, !!b.enteredLane).sort((x, y) => y.p - x.p)[0]; after.help = hp.help; after.par = hp.par || null; } const alone = !b.end && seuleAuCercle(after); showAlt(attack(snap, a, alone ? { ok: true, flow: { set: b.set, text: b.text }, end: 'panier', points: 2, text: b.text } : { ...b, ok: !!b.ok || !!b.passOk }, after), title); }
  else showAlt(defence(snap, a, b, { ...snap, ...(b.set || {}) }), title);
};
const CMD = {
  skip, replay, mine, prev() { step(F.i - 1); }, next() { step(F.i + 1); },
  line(d) { if (F.cb || !F.main) return; F.film = F.main; F.alt = null; step(+d.i); },
  speed(d) { F.speed = d.v; store.set(KEY_SPEED, d.v); bar(); },
  arrows() { F.arrows = !F.arrows; store.set(KEY_ARROWS, F.arrows); prepare(ui.possession, true); },
  opt(d) { if (F.cb || !F.ctx || !F.ctx.groups) return; alternative(d.a, d.k); }
};
document.addEventListener('click', e => { const t = e.target.closest('[data-film]'); if (t && !t.disabled && CMD[t.dataset.film] && (F.film || t.dataset.film === 'arrows')) CMD[t.dataset.film](t.dataset); });
const hover = (e, on) => {
  const b = e.target.closest && e.target.closest('.action');
  if (!b || b.disabled || (on === false && b.contains(e.relatedTarget))) return;
  if (b.dataset.action) { if (ui.possession && !ui.possession.over) drawCourses(ui.possession, on ? b.dataset.action : null); }
  else if (b.dataset.def === 'act') drawDefCourse(window.Defense.state.s, on ? b.dataset.id : null);
};
document.addEventListener('mouseover', e => hover(e, true));
document.addEventListener('mouseout', e => hover(e, false));
document.addEventListener('focusin', e => hover(e, true));
document.addEventListener('focusout', e => hover(e, false));
document.addEventListener('keydown', e => {
  if (!F.film || !$('#modal').hidden || e.ctrlKey || e.altKey || e.metaKey || e.target.matches('input,select,textarea,button,summary')) return;
  if (e.key === 'Enter' && F.cb) { e.preventDefault(); e.stopImmediatePropagation(); skip(); }
  else if ((e.key === 'r' || e.key === 'R') && !F.cb) replay();
}, true);
document.addEventListener('DOMContentLoaded', () => { const v = store.get(KEY_SPEED, 'normal'); F.speed = SPEEDS.some(x => x[0] === v) ? v : 'normal'; F.arrows = store.get(KEY_ARROWS, true) !== false; });

return { get snap() { return F.ctx ? F.ctx.snap : null; }, stop, prepare, snapshot, playAttack, attackOptions, recapHTML, playDefence, defenceOptions, snapDef, setDefence(x) { D = x; }, get busy() { return !!F.cb; }, _test: { F, show(i, t) { halt(); F.film.phases.forEach(p => { p.flyFrom = null; }); F.i = i; F.t = t; seek(); }, finish: skip, attack, defence, compile, goalOf, applySet: (s, b) => applySet(cloneNext(s), b.set) } };
})();
