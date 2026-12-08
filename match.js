'use strict';
/* =========================================================================
   MATCH — tes systèmes en attaque, tes lectures en défense
   Une possession d'attaque : la meneuse appelle un système, tu retrouves ton
   rôle, tu choisis la suite aux options, puis l'action se conclut (par toi
   avec ton personnage, ou par une coéquipière). Ensuite, tu défends.
   Utilise Systemes.kit, le moteur d'attaque et DEF, sans les modifier.
   ========================================================================= */
window.Match = (() => {
const KEY = 'tm_match', KEY_SET = 'tm_match_set', KEY_HIST = 'tm_match_hist';
const K = () => window.Systemes.kit;
const esc = t => K().esc(t);
const SET = { total: 24, sec: 8, niveau: 'normal', libre: 'parfois', style: 'hasard', terrain: 'entier', miroir: 'parfois', exclus: [] };
const LIBRE = { jamais: 0, parfois: 0.3, souvent: 0.6 };
const NIVEAUX_ADV = { facile: { nom: 'Facile', k: 0.90, d: -0.06 }, normal: { nom: 'Normal', k: 1, d: 0 }, fort: { nom: 'Fort', k: 1.07, d: 0.05 } };
/* Styles d'adversaires : ce qu'ils font, ce que le coach conseille, et les effets réels. */
const STYLES = {
  equilibre: { nom: 'Équilibrée', desc: 'Pas de point faible évident.', conseil: 'Joue tes systèmes et lis.', att: '', def: 'normal' },
  tireuses:  { nom: 'Tireuses', desc: 'Très adroites à 3 points, peu dangereuses au cercle.', conseil: 'En défense, monte sur les tireuses : leur drive est moins dangereux.', att: '', def: 'monter' },
  pressing:  { nom: 'Pressing', desc: 'Défendent sur tout le terrain, provoquent des pertes de balle et fatiguent.', conseil: 'Sors le ballon par la passe, garde de l’énergie, pense aux remplaçantes.', att: 'calme', def: 'normal' },
  zone:      { nom: 'Défense de zone', desc: 'Ferment la raquette et laissent des tirs dehors.', conseil: 'Fais circuler et tire de loin : la raquette est fermée.', att: 'dehors', def: 'normal' },
  geante:    { nom: 'Grande sous le cercle', desc: 'Une très grande protège le panier et marque au poste bas.', conseil: 'Évite le lay-up direct : tire ou fais-la sortir. En défense, protège le cercle.', att: 'dehors', def: 'proteger' }
};
const ADJ_ATT = { normal: ['Équilibre', 'Pas de consigne.'], dehors: ['Chercher dehors', 'Plus de tirs à 3 points, moins d’attaques au cercle.'], dedans: ['Chercher dedans', 'Plus d’attaques au cercle, moins de tirs de loin.'], rythme: ['Courir', 'Plus de contre-attaques, mais plus de fatigue.'], calme: ['Garder le ballon', 'Moins de pertes de balle, moins de contre-attaques.'] };
const ADJ_DEF = { normal: ['Équilibre', 'Pas de consigne.'], monter: ['Monter sur les tireuses', 'Elles tirent moins bien à 3 points, mais passent plus facilement.'], proteger: ['Protéger le cercle', 'Elles finissent moins bien près du panier, mais tirent plus librement.'] };
let M = null;          // match en cours
let sit = null;        // possession d'attaque en cours (moteur)
const blankStats = () => ({ ca: 0, pts: 0, tirs: 0, reussis: 0, trois: 0, troisR: 0, pd: 0, bp: 0, stops: 0, def: 0 });
const tally = () => ({ bon: 0, moyen: 0, mauvais: 0 });
const role = () => PLAYER_STATS.poste;
const usable = () => K().systems().filter(s => s.steps.length && !SET.exclus.includes(s.id));
const p100 = (a, b) => (b ? `${Math.round(100 * a / b)} %` : '—');
const isActive = () => $('#screenMatch').classList.contains('active');

/* ---------- Déroulé ---------- */
function newMatch() {
  M = { total: SET.total, sec: SET.sec, niveau: SET.niveau, libre: SET.libre, poste: role(), n: 0, us: 0, them: 0, camp: 'att', perte: false, phase: 'ready', log: [], stats: blankStats(),
    style: SET.style === 'hasard' ? pickRandom(Object.keys(STYLES)) : SET.style, adj: { att: 'normal', def: 'normal' }, quarts: [[0, 0]], mom: 0, to: 2, en: {}, five: {}, bench: 0, brk: null, updatedAt: Date.now(),
    att: tally(), def: tally(), mem: { n: 0, ok: 0 }, read: { n: 0, ok: 0 }, sys: {}, last: null, a: null };
  for (const r of [1, 2, 3, 4, 5]) { const j = K().basePlayer(r); if (j) M.five[r] = j.id; }
  M.phase = 'scout';
  sit = null;
  saveMatch(); render();
}
function saveMatch() {
  if (M) M.updatedAt = Date.now();
  store.set(KEY, M && M.phase !== 'end' ? { ...M, a: null, phase: M.phase === 'quart' || M.phase === 'scout' ? M.phase : 'ready' } : null);
  stamp();
}
/* ---------- Fichier du dossier : historique et match en cours ---------- */
const KEY_AT = 'tm_match_at';
let fileAt = 0;
function stamp() { store.set(KEY_AT, Date.now()); if (window.Systemes) window.Systemes.changed(); }
const exportData = () => ({ updatedAt: store.get(KEY_AT, 0) || 0, hist: store.get(KEY_HIST, []) || [], cours: store.get(KEY, null) });
const dirty = () => (store.get(KEY_AT, 0) || 0) !== fileAt && (store.get(KEY_AT, 0) || 0) > 0;
const num = (v, d) => (Number.isFinite(v) ? v : d);
/** Contrôle d'un match lu dans le fichier : null s'il est inutilisable. */
function cleanMatch(x) {
  if (!x || typeof x !== 'object' || !Array.isArray(x.log) || !Number.isFinite(x.n) || !Number.isFinite(x.total) || x.n >= x.total) return null;
  const tl = t => ({ bon: num(t && t.bon, 0), moyen: num(t && t.moyen, 0), mauvais: num(t && t.mauvais, 0) }), pair = t => ({ n: num(t && t.n, 0), ok: num(t && t.ok, 0) }), stats = blankStats();
  Object.keys(stats).forEach(k => { stats[k] = num(x.stats && x.stats[k], 0); });
  const five = {}, en = {}, sys = {};
  [1, 2, 3, 4, 5].forEach(r => { const id = x.five && x.five[r]; if (typeof id === 'string' && /^j[a-z0-9]{2,30}$/.test(id)) five[r] = id; });
  Object.entries(x.en || {}).slice(0, 60).forEach(([k, v]) => { if (/^[a-z0-9]{2,40}$/.test(k) && Number.isFinite(v)) en[k] = Math.max(0, Math.min(100, v)); });
  Object.entries(x.sys || {}).slice(0, 200).forEach(([k, v]) => { if (/^[a-z0-9]{3,40}$/.test(k)) sys[k] = { n: num(v && v.n, 0), mem: num(v && v.mem, 0), ok: num(v && v.ok, 0), pts: num(v && v.pts, 0) }; });
  return { total: x.total, sec: num(x.sec, 8), niveau: NIVEAUX_ADV[x.niveau] ? x.niveau : 'normal', libre: LIBRE[x.libre] !== undefined ? x.libre : 'parfois', poste: num(x.poste, 3), n: x.n, us: num(x.us, 0), them: num(x.them, 0), camp: x.camp === 'def' ? 'def' : 'att', perte: !!x.perte, phase: x.phase === 'quart' || x.phase === 'scout' ? x.phase : 'ready',
    log: x.log.slice(-100).map(l => ({ n: num(l && l.n, 0), camp: l && l.camp === 'def' ? 'def' : 'att', text: String((l && l.text) || '').slice(0, 240), pts: num(l && l.pts, 0) })), stats, att: tl(x.att), def: tl(x.def), mem: pair(x.mem), read: pair(x.read), sys, last: typeof x.last === 'string' ? x.last : null, a: null,
    style: STYLES[x.style] ? x.style : 'equilibre', adj: { att: ADJ_ATT[x.adj && x.adj.att] ? x.adj.att : 'normal', def: ADJ_DEF[x.adj && x.adj.def] ? x.adj.def : 'normal' },
    quarts: (Array.isArray(x.quarts) ? x.quarts : [[0, 0]]).slice(0, 4).map(q => [num(q && q[0], 0), num(q && q[1], 0)]), mom: Math.max(-3, Math.min(3, num(x.mom, 0))), to: Math.max(0, Math.min(2, num(x.to, 0))), en, five, bench: Math.max(0, Math.min(8, num(x.bench, 0))), brk: ['vol', 'rebond', 'contre'].includes(x.brk) ? x.brk : null, updatedAt: num(x.updatedAt, 0) };
}
function mergeData(d) {
  fileAt = d && Number.isFinite(d.updatedAt) ? d.updatedAt : 0;
  if (!d || fileAt <= (store.get(KEY_AT, 0) || 0) || M) return;
  const h = (Array.isArray(d.hist) ? d.hist : []).slice(0, 12).filter(x => x && Number.isFinite(x.us) && Number.isFinite(x.them)).map(x => ({ at: num(x.at, 0), us: x.us, them: x.them, poste: num(x.poste, 3), att: String(x.att || '—').slice(0, 8), def: String(x.def || '—').slice(0, 8), mem: String(x.mem || '—').slice(0, 8), style: STYLES[x.style] ? x.style : 'equilibre' }));
  store.set(KEY_HIST, h); store.set(KEY, cleanMatch(d.cours)); store.set(KEY_AT, fileAt);
}
/* ---------- Fatigue, élan, remplacements ---------- */
const qLen = () => Math.max(1, Math.round(M.total / 4));
const keyOf = r => M.five[r] || `r${r}`;
const energy = r => (M.en[keyOf(r)] === undefined ? 100 : M.en[keyOf(r)]);
const eff = r => 0.84 + 0.16 * energy(r) / 100;
const mine = () => energy(role());
function tickEnergy() {
  const cost = (4.6 + (M.adj.att === 'rythme' ? 1.5 : 0) + (M.style === 'pressing' ? 1.0 : 0) - (M.adj.att === 'calme' ? 0.8 : 0)) * 24 / M.total, on = [1, 2, 3, 4, 5].map(keyOf);
  [1, 2, 3, 4, 5].forEach(r => { const rest = r === role() && M.bench > 0; M.en[keyOf(r)] = Math.max(0, Math.min(100, energy(r) + (rest ? 12 * 24 / M.total : -cost))); });
  K().roster().forEach(j => { if (!on.includes(j.id) && M.en[j.id] !== undefined) M.en[j.id] = Math.min(100, M.en[j.id] + 8 * 24 / M.total); });
}
/** Confiance transmise au moteur : élan de l'équipe et fatigue. */
const confidence = () => Math.max(-2, Math.min(2, Math.round(M.mom / 1.5) - (mine() < 35 ? 2 : mine() < 60 ? 1 : 0)));
function log(camp, text, pts) { M.log.push({ n: M.n + 1, camp, text, pts }); }
function endPossession(text, pts, lost, outcome) {
  log(M.camp, text, pts);
  const q = M.quarts[M.quarts.length - 1];
  if (M.camp === 'att') { M.us += pts; q[0] += pts; } else { M.them += pts; q[1] += pts; }
  if (pts) M.mom = Math.max(-3, Math.min(3, M.mom + (M.camp === 'att' ? 1 : -1)));
  // Une défense réussie peut lancer la contre-attaque
  const chance = { vol: 0.90, contre: 0.55, rebond: 0.48 }[outcome] || 0;
  M.brk = M.camp === 'def' && Math.random() < chance * (M.adj.att === 'rythme' ? 1.4 : M.adj.att === 'calme' ? 0.5 : 1) ? outcome : null;
  tickEnergy();
  if (M.bench > 0) M.bench--;
  M.perte = M.camp === 'att' && !!lost;
  M.camp = M.camp === 'att' ? 'def' : 'att';
  M.n++; M.a = null; sit = null;
  M.phase = M.n >= M.total ? 'end' : M.n % qLen() === 0 ? 'quart' : 'ready';
  if (M.phase === 'quart') { M.quarts.push([0, 0]); [1, 2, 3, 4, 5].forEach(r => { M.en[keyOf(r)] = Math.min(100, energy(r) + 10); }); K().roster().forEach(j => { if (M.en[j.id] !== undefined) M.en[j.id] = Math.min(100, M.en[j.id] + 6); }); }
  if (M.phase === 'end') archive();
  saveMatch();
  showScreen('screenMatch'); render();
}
function archive() {
  const h = store.get(KEY_HIST, []) || [];
  h.unshift({ at: Date.now(), us: M.us, them: M.them, poste: M.poste, att: p100(M.att.bon, sum(M.att)), def: p100(M.def.bon, sum(M.def)), mem: p100(M.mem.ok, M.mem.n), style: M.style });
  store.set(KEY_HIST, h.slice(0, 12));
}
const sum = t => t.bon + t.moyen + t.mauvais;

/* ---------- Attaque : le système ---------- */
/** Système appelé : plutôt ceux qu'on connaît le moins bien ou qu'on a peu joués. */
function callable() {
  const w = s => { const x = M.sys[s.id]; return (x ? 1 / (1 + x.n) : 1.2) * (x && x.mem ? 1.6 - x.ok / x.mem : 1); };
  const pool = usable().map(s => ({ s, w: w(s) * (M.last === s.id ? 0.4 : 1) })), out = [];
  while (pool.length && out.length < 3) {
    let r = Math.random() * pool.reduce((t, x) => t + x.w, 0), i = pool.findIndex(x => { r -= x.w; return r <= 0; });
    if (i < 0) i = pool.length - 1;
    out.push(pool.splice(i, 1)[0].s);
  }
  return out;
}
/** Effets du style adverse et de ta fatigue sur une situation. */
function styleSit(s) {
  s.habitude = M.style === 'pressing' ? 'pressing' : M.style === 'zone' || M.style === 'geante' ? 'repli' : s.habitude; if (s.habitude) s.off = null;
  if (M.style === 'pressing') s.def.anticipation = clamp01(s.def.anticipation + 0.06);
  if (M.style === 'zone') { if (s.zone === 'raquette') s.help = Math.max(1, s.help); if (s.open === 'controle') { s.open = 'sprint'; s.def.posture = 'desequilibre'; } }
  if (M.style === 'geante') { s.aide.longueur = Math.min(1, s.aide.longueur + 0.35); if (s.zone === 'raquette') s.def.longueur = Math.min(1, s.def.longueur + 0.15); }
  s.def.jambes = clamp01(s.def.jambes + (mine() < 35 ? 0.09 : mine() < 60 ? 0.04 : 0));
}

/* ---------- Petites décisions : contre-attaque et pressing ---------- */
const MINI = {
  break: {
    stances: { toi: 'La défenseuse vient sur toi.', passe: 'La défenseuse reste sur ta ligne de passe.', recule: 'Elles reculent jusque sous le cercle.', retour: 'Elles sont déjà revenues à quatre.' },
    labels: { finir: 'Aller finir au cercle', passe: 'Passer à ta coéquipière', tir: 'Tirer à 3 points', temps: 'Ralentir et jouer placé' },
    why: (id, st, good) => (good ? { finir: st === 'passe' ? 'Elle protège la passe : le cercle est pour toi.' : 'Tu as l’avantage : va au bout.', passe: 'Elle vient sur toi : ta coéquipière est seule.', tir: 'Elles protègent toutes le cercle : ton tir est ouvert.', temps: 'Elles sont revenues : l’avantage n’existe plus, jouer placé est juste.' }[id]
      : { finir: st === 'toi' ? 'Elle venait sur toi : tu finis contre elle alors que ta coéquipière était seule.' : 'Elles t’attendaient au cercle.', passe: st === 'passe' ? 'Elle était justement sur la passe.' : 'Tu avais mieux toi-même.', tir: 'En surnombre, il y avait plus près.', temps: 'Tu avais le surnombre : ralentir le gâche.' }[id])
  },
  press: {
    stances: { deux: 'Elles sont deux sur la porteuse.', indiv: 'Chacune la sienne, très serrées.', ligne: 'Elles coupent les longues passes.' },
    labels: { courte: 'Passe courte en retrait', milieu: 'Passe au milieu du terrain', dribble: 'Sortir en dribble', longue: 'Longue passe devant' },
    why: (id, st, good) => (good ? { courte: 'Simple et sûr : le ballon ressort.', milieu: 'Deux sur le ballon : le milieu est libre.', dribble: 'En individuelle serrée, un bon dribble suffit à passer.', longue: 'Personne derrière : tu passes par-dessus la pression.' }[id]
      : { courte: 'Trop prudent : la pression continue.', milieu: 'Le milieu était surveillé.', dribble: st === 'deux' ? 'Dribbler contre deux, c’est leur donner le ballon.' : 'Il y avait plus sûr.', longue: 'Elles attendaient cette longue passe.' }[id])
  }
};
/** Branches et valeur de chaque choix (points attendus). */
function miniPlan(q, id) {
  const P = PLAYER_STATS, e = eff(role()), mt = mateSkill(q.mate), st = q.st;
  if (q.kind === 'press') {
    const hold = M.adj.att === 'calme' ? 0.03 : 0;
    const loss = Math.max(0.02, { courte: { deux: 0.12, indiv: 0.08, ligne: 0.07 }, milieu: { deux: 0.09, indiv: 0.17, ligne: 0.13 }, dribble: { deux: 0.36, indiv: 0.30 - P.dribble * 0.24, ligne: 0.20 - P.dribble * 0.12 }, longue: { deux: 0.22, indiv: 0.20, ligne: 0.34 } }[id][st] - hold - (mt.passe - 0.7) * 0.06);
    const adv = { courte: { deux: 0.1, indiv: 0.1, ligne: 0.15 }, milieu: { deux: 0.75, indiv: 0.3, ligne: 0.35 }, dribble: { deux: 0.5, indiv: 0.55, ligne: 0.4 }, longue: { deux: 0.6, indiv: 0.7, ligne: 0.4 } }[id][st];
    return { ev: (1 - loss) * (0.82 + 0.30 * adv), prob: 1 - loss, label: 'Chance de sortir le ballon', loss, adv };
  }
  const tall = M.style === 'geante' ? 0.94 : 1;
  if (id === 'finir') { const p = Math.max(0.05, Math.min(0.95, P.reussite.layup * e * tall * { toi: 0.66, passe: 1.14, recule: 0.84, retour: 0.52 }[st])); return { ev: 2 * p, prob: p, label: 'Chance de marquer', pts: 2, me: true }; }
  if (id === 'tir') { const p = Math.max(0.05, Math.min(0.9, P.reussite.troisPoints * e * { toi: 0.8, passe: 0.85, recule: 1.1, retour: 0.8 }[st])); return { ev: 3 * p, prob: p, label: 'Chance de marquer', pts: 3, me: true }; }
  if (id === 'passe') { const loss = Math.max(0.02, { toi: 0.06, passe: 0.28, recule: 0.08, retour: 0.15 }[st] - (P.passe - 0.65) * 0.12), p = Math.max(0.05, Math.min(0.95, mt.lay * eff(q.mate) * tall * { toi: 1.18, passe: 0.8, recule: 0.95, retour: 0.6 }[st])); return { ev: (1 - loss) * 2 * p, prob: p, label: `Tir de ${mt.nom}`, pts: 2, loss }; }
  return { ev: 0.92, prob: 0, label: '' };
}
function startMini(kind, why) {
  const T = MINI[kind], me = role();
  const st = kind === 'press' ? pickRandom(Object.keys(T.stances)) : pickRandom(['toi', 'toi', 'passe', 'passe', 'recule', 'retour']);
  const three = kind === 'break' && Math.random() < (why === 'vol' ? 0.35 : 0.55);
  const q = { kind, st, mate: pickRandom([1, 2, 3, 4, 5].filter(r => r !== me)), three, ids: shuffle(Object.keys(T.labels).filter(id => id !== 'tir' || three)), done: null };
  M.a = { mini: q, sys: null, st: breakSpots(q, 1) };
  M.phase = kind === 'break' ? 'breakrun' : 'mini';
  render();
  if (kind === 'break') runBreak();
}
/** Places de la contre-attaque : u = 0 au départ, 1 à l'arrivée en surnombre. */
function breakSpots(q, u) {
  if (q.kind === 'press') {   // sortie de balle dans notre moitié : la meneuse a le ballon
    const at = (x, y) => ({ x, y }), pos = { 1: at(190, 620), 2: at(300, 590), 3: at(84, 560), 4: at(210, 480), 5: at(260, 400) };
    const d = q.st === 'deux' ? { 1: at(174, 598), 2: at(212, 600), 3: at(110, 530), 4: at(250, 470), 5: at(262, 372) }
      : q.st === 'indiv' ? { 1: at(192, 594), 2: at(292, 566), 3: at(94, 536), 4: at(208, 454), 5: at(258, 376) }
        : { 1: at(192, 580), 2: at(270, 500), 3: at(130, 470), 4: at(206, 420), 5: at(240, 330) };
    return { pos, d, ball: K().ballSpot(pos[1]) };
  }
  const me = role(), others = [1, 2, 3, 4, 5].filter(r => r !== me && r !== q.mate), lp = (a, b) => ({ x: a[0] + (b[0] - a[0]) * u, y: a[1] + (b[1] - a[1]) * u }), pos = { [me]: lp([180, 560], [180, 168]), [q.mate]: lp([300, 540], [292, 150]) }, d = {};
  const ends = q.three ? [[84, 176], [150, 340], [250, 360]] : [[110, 380], [160, 400], [250, 410]];
  others.forEach((r, i) => { pos[r] = lp([90 + i * 90, 620 + i * 12], ends[i]); });
  const front = { toi: [180, 138], passe: [244, 128], recule: [204, 84], retour: [190, 136] }[q.st], back = q.st === 'retour' ? [[250, 120], [140, 120], [200, 80], [290, 180]] : q.three ? [[q.st === 'recule' ? 170 : 130, q.st === 'recule' ? 92 : 128], [190, 380], [120, 430], [270, 440]] : [[190, 350], [120, 400], [260, 430], [220, 460]];
  [1, 2, 3, 4, 5].forEach((r, i) => { d[r] = i ? lp([100 + i * 50, 500 + i * 14], back[i - 1]) : lp([200, 360], front); });
  return { pos, d, ball: K().ballSpot(pos[me]) };
}
function runBreak() {
  const a = M.a, t0 = performance.now();
  const tick = now => {
    if (!M || M.phase !== 'breakrun' || M.a !== a || home || !isActive()) return;
    const u = Math.min(1, Math.max(0, (now - t0) / 1300));
    a.st = breakSpots(a.mini, u * u * (3 - 2 * u));
    K().placeTokens({ ...a.st.pos, d: a.st.d }, a.st.ball, { me: role() });
    if (u < 1) requestAnimationFrame(tick); else { M.phase = 'mini'; $('#mPanel').innerHTML = panelHTML(); }
  };
  requestAnimationFrame(tick);
}
function answerMini(id) {
  if (!M || M.phase !== 'mini') return;
  const a = M.a, q = a.mini, ev = Object.fromEntries(q.ids.map(x => [x, miniPlan(q, x).ev])), best = q.ids.reduce((x, y) => (ev[y] > ev[x] + 1e-9 ? y : x)), gap = ev[best] - ev[id], quality = gap <= 0.06 ? 'bon' : gap <= 0.22 ? 'moyen' : 'mauvais';
  q.done = { id, best, quality, ev: ev[id], evBest: ev[best], why: MINI[q.kind].why(id, q.st, quality === 'bon') };
  M.att[quality]++;
  M.phase = 'minires'; render();
}
/** Après le verdict : on joue le choix jusqu'au bout. */
function playMini() {
  const a = M.a, q = a.mini, id = q.done.id, pl = miniPlan(q, id), mt = mateSkill(q.mate);
  if (q.kind === 'press') {
    if (Math.random() < pl.loss) { if (id === 'dribble') M.stats.bp++; endPossession('Pressing : le ballon est perdu avant la ligne médiane.', 0, true); return; }
    const adv = Math.random() < pl.adv;
    M.notice = adv ? 'Pressing passé : on attaque avec de l’avance !' : 'Le ballon est sorti, on joue placé.';
    startAttack(adv ? -0.06 : 0); return;
  }
  if (id === 'temps') { M.notice = 'On ralentit : jeu placé.'; startAttack(0); return; }
  const me = role(), st = a.st, RIM = { x: 200, y: 48 }, lp = (p, r, u) => ({ x: p.x + (r.x - p.x) * u, y: p.y + (r.y - p.y) * u }), acts = [], shooter = id === 'passe' ? q.mate : me;
  const lost = id === 'passe' && Math.random() < pl.loss, made = !lost && Math.random() < pl.prob;
  if (id === 'passe') { const p0 = { ...st.ball }; acts.push({ ms: 520, run: u => { st.ball = lp(p0, lost ? st.d[1] : K().ballSpot(st.pos[q.mate]), u); }, say: lost ? 'PERDU' : '' }); }
  if (!lost) {
    if (id !== 'tir') { const p0 = { ...st.pos[shooter] }, spot = { x: shooter === me ? 186 : 222, y: 74 }, d0 = { ...st.d[1] }; acts.push({ ms: 700, run: u => { st.pos[shooter] = lp(p0, spot, u); st.ball = K().ballSpot(st.pos[shooter]); if (q.st === 'toi' && shooter === me) st.d[1] = lp(d0, { x: 196, y: 66 }, u); } }); }
    acts.push({ ms: 600, run: u => { st.ball = lp(K().ballSpot(st.pos[shooter]), RIM, u); }, say: made ? `PANIER +${pl.pts}` : 'RATÉ' });
  }
  const text = lost ? 'Contre-attaque : passe interceptée.' : `Contre-attaque : ${shooter === me ? 'tu' : mt.nom} ${id === 'tir' ? (shooter === me ? 'tires' : 'tire') : shooter === me ? 'finis' : 'finit'}… ${made ? 'panier !' : 'manqué.'}`;
  if (pl.me) { M.stats.tirs++; if (id === 'tir') M.stats.trois++; if (made) { M.stats.reussis++; M.stats.pts += pl.pts; if (id === 'tir') M.stats.troisR++; } }
  if (id === 'passe' && made) M.stats.pd++;
  if (lost) M.stats.bp++;
  M.stats.ca = (M.stats.ca || 0) + 1;
  M.phase = 'finale'; a.result = { text, pts: made ? pl.pts : 0, lost, prob: pl.prob, label: pl.label, malus: 0, brk: true };
  render();
  runActs(acts, st);
}
/** Déroule une suite d'animations, puis affiche le résultat. */
function runActs(acts, st) {
  const a = M.a, kit = K();
  if (!acts.length) { M.phase = 'result'; render(); return; }
  let i = 0, t0 = performance.now();
  const say = txt => kit.setLayer('top', `<g transform="translate(200 ${full() ? 212 : 130})${full() ? ' rotate(-90)' : ''}"><text class="mfloat ${/PANIER/.test(txt) ? 'ok' : 'ko'}">${txt}</text></g>`);
  kit.setLayer('arrows', '');
  const tick = now => {
    if (!M || M.phase !== 'finale' || M.a !== a || home || !isActive()) return;
    const x = acts[i], u = Math.min(1, Math.max(0, (now - t0) / x.ms));
    x.run(u);
    kit.placeTokens({ ...st.pos, d: st.d }, st.ball, { me: role() });
    if (u >= 1) { if (x.say) say(x.say); i++; t0 = now; }
    if (i < acts.length) requestAnimationFrame(tick);
    else setTimeout(() => { if (M && M.phase === 'finale' && M.a === a) { a.endPos = st; M.phase = 'result'; if (!home && isActive()) $('#mPanel').innerHTML = panelHTML(); } }, 650);
  };
  requestAnimationFrame(tick);
}
/** Jeu libre : pas de système, une situation de ton poste avec tout le chrono. */
function startFree() {
  M.phase = 'free'; M.a = null; render();
}
function playFree() {
  const s = newPossession({ depart: 'auto', wing: 'hasard', profile: 'hasard', confiance: confidence() }), lv = NIVEAUX_ADV[M.niveau];
  ['jambes', 'anticipation', 'morde'].forEach(k => { s.def[k] = clamp01(s.def[k] + (k === 'morde' ? -lv.d : lv.d)); });
  styleSit(s);
  Object.assign(s, { match: true, titre: 'Jeu libre' });
  playSit(s, 'Jeu libre', null);
}
function startAttack(bonus = 0) {
  if (!usable().length || Math.random() < (LIBRE[M.libre] || 0)) { startFree(); return; }
  M.phase = 'call';
  M.a = { choices: callable().map(s => s.id), sys: null, line: K().MAIN, k: 0, malus: bonus, read: -1, asked: -1, ask: null, hist: [] };
  if (role() !== 1 || M.a.choices.length < 2) pickSys(M.a.choices[0]);
  render();
}
/** Choisit le système et tire au sort les postes interchangeables. */
function pickSys(id) { M.a.sys = id; const s = K().systems().find(x => x.id === id); M.a.perm = s ? K().drawPerm(s) : null; M.a.mir = SET.miroir === 'parfois' && Math.random() < 0.4; }
/** Le système joué, toujours avec une défense : celle que tu as dessinée, sinon une individuelle automatique. */
function curSys() {
  const raw = K().systems().find(x => x.id === M.a.sys), t = raw && K().permute(raw, M.a.perm), m = t && M.a.mir ? K().mirror(t) : t, s = m && K().named(m);   // postes et côté tirés au sort, prénoms dans les textes
  const out = s && !s.start.def ? { ...s, start: { ...s.start, def: K().autoDefense(s) } } : s;
  return out && M.style === 'zone' ? zoneSys(out) : out;
}
/** Défense de zone 2-3 : chacune garde un espace et glisse vers le ballon. */
const ZONE = { 1: { x: 160, y: 190 }, 2: { x: 240, y: 190 }, 3: { x: 96, y: 108 }, 4: { x: 304, y: 108 }, 5: { x: 200, y: 92 } };
let zoneCache = { key: '', val: null };
function zoneSys(sys) {
  const key = sys.id + sys.updatedAt + JSON.stringify(M.a.perm) + (M.a.mir ? 'm' : '') + [1, 2, 3, 4, 5].map(r => K().nameOf(r)).join('|');
  if (zoneCache.key === key) return zoneCache.val;
  const at = b => Object.fromEntries([1, 2, 3, 4, 5].map(r => [r, { x: ZONE[r].x + (b.x - 200) * 0.26, y: ZONE[r].y + (r === 5 ? (b.y - 150) * 0.12 : 0) }]));
  const base = { ...sys, start: { ...sys.start, def: at(sys.start.pos[sys.start.ball]) } }, line = id => {
    const fr = K().frames(base, id);
    return fr.map(f => ({ ...f.step, dmoves: at(f.to[f.ballAfter]) }));
  };
  const val = { ...base, steps: line(K().MAIN), options: (sys.options || []).map(o => ({ ...o, steps: line(o.id).slice(o.at) })) };
  zoneCache = { key, val };
  return val;
}
function runSystem() {
  const s = curSys();
  if (!s) { startAttack(); return; }
  M.last = s.id; M.phase = 'run';
  M.sys[s.id] = M.sys[s.id] || { n: 0, mem: 0, ok: 0, pts: 0 }; M.sys[s.id].n++;
  M.a.quiz = K().buildQuiz(s, role(), 999).filter(x => x.main);
  M.a.up = true; render(); bringUp();
}
/** Les dix joueuses remontent le terrain jusqu'au placement de départ. */
function bringUp() {
  const a = M.a, sys = curSys(), kit = K(), p = sys.start.pos, d = sys.start.def, t0 = performance.now();
  const tick = now => {
    if (!M || M.phase !== 'run' || M.a !== a || home || !isActive()) return;
    const u = Math.min(1, Math.max(0, (now - t0) / 1500)), e = u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2;
    const far = (q, r, off) => ({ x: q.x + (200 - q.x) * 0.25 * (1 - e) + (1 - e) * (r % 2 ? 14 : -14), y: q.y + off * (1 - e) });
    const pos = Object.fromEntries([1, 2, 3, 4, 5].map(r => [r, far(p[r], r, 350 + r * 12)]));
    pos.d = Object.fromEntries([1, 2, 3, 4, 5].map(r => [r, far(d[r], r + 1, 320 + r * 10)]));
    kit.placeTokens(pos, kit.ballSpot(pos[sys.start.ball]), { me: role() });
    if (u < 1) requestAnimationFrame(tick); else { a.up = false; stepLoop(); }
  };
  requestAnimationFrame(tick);
}
/** Mon poste agit-il pendant ce temps ? (recevoir ou rester en place ne compte pas) */
const acts = f => !/^(place|recoit)$/.test(K().describe(f, role()).key);
function stepLoop() {
  if (!M || home || M.phase !== 'run' || !isActive()) return;
  const a = M.a, sys = curSys(), fr = K().frames(sys, a.line);
  if (a.k >= fr.length) { finishSystem(); return; }
  const ch = K().choicesAt(sys, a.line, a.k);
  if (ch.length > 1 && a.read !== a.k) {
    a.read = a.k;
    const right = pickRandom(ch), mine = ch.some(c => { const f = K().frames(sys, c.line)[a.k]; return f && acts(f); });
    a.line = right.line;
    if (mine) {
      const seen = new Set(), opts = shuffle(ch).map(c => { let t = K().teamText(K().frames(sys, c.line)[a.k]); if (seen.has(t)) t += ` (${c.name})`; seen.add(t); return { text: t, ok: c.line === right.line }; });
      a.asked = a.k;   // le rôle du temps est déjà dans la réponse
      ask({ kind: 'read', title: 'La défense réagit : que joue-t-on ?', info: K().whenText(right), opts }); return;
    }
    a.notice = K().whenText(right);
  }
  const f = K().frames(sys, a.line)[a.k];
  if (acts(f) && a.asked !== a.k) {
    a.asked = a.k;
    const item = a.quiz.find(x => K().frames(sys, x.line)[x.k].step === f.step);
    if (item) { ask({ kind: 'mem', title: `Temps ${a.k + 1} : que fais-tu ?`, opts: item.opts.map(t => ({ text: t, ok: t === item.good })) }); return; }
  }
  animate(f, false);
}
/** Tu viens de recevoir au milieu du système : parfois ton duel est ouvert, parfois c'est un piège. */
function opportunity(f) {
  const a = M.a, sys = curSys();
  if (home || f.passTo !== role() || a.k >= K().path(sys, a.line).length || a.opp || Math.random() > 0.5) return false;
  a.opp = true;
  const open = Math.random() < 0.5;
  a.oppFrame = f; a.oppOpen = open;
  ask({ kind: 'opp', title: 'Tu reçois : que fais-tu ?', info: open ? pickRandom(['Ta défenseuse est en retard, elle arrive en courant.', 'Ta défenseuse s’est trompée de côté.', 'Personne sur toi : elle est restée en aide.']) : pickRandom(['Ta défenseuse est déjà sur toi, équilibrée.', 'Elle t’attend, l’aide est prête.', 'Elle te colle et ferme ta main forte.']),
    opts: shuffle([{ text: 'Jouer mon duel tout de suite', ok: open, go: true }, { text: 'Continuer le système', ok: !open }]) });
  return true;
}
/** La défense montre sa réaction : déplacements dessinés dans l'option, ou position de ta défenseuse quand tu reçois. */
function reaction(u) {
  const a = M.a, kit = K(), sys = curSys(), fr = kit.frames(sys, a.line), q = a.ask;
  if (!q || !$('#sxBoard')) return;
  let f, target;
  if (q.kind === 'read') {
    f = fr[a.k];
    target = Object.fromEntries([1, 2, 3, 4, 5].map(r => [r, f.step.dmoves[r] ? f.to.d[r] : f.from.d[r]]));
  } else if (q.kind === 'opp') {
    f = fr[a.k];
    target = { ...f.from.d, [role()]: kit.fromRel(f.from[role()], a.oppOpen ? { al: 62, lat: 30 } : { al: 22, lat: 0 }) };
  } else return;
  const d = Object.fromEntries([1, 2, 3, 4, 5].map(r => [r, { x: f.from.d[r].x + (target[r].x - f.from.d[r].x) * u, y: f.from.d[r].y + (target[r].y - f.from.d[r].y) * u }]));
  kit.placeTokens({ ...f.from, d }, kit.ballSpot(f.from[f.ball]), { me: role() });
}
function ask(q) {
  const a = M.a;
  a.ask = { ...q, answer: null, t0: performance.now() };
  M.phase = 'ask'; render();
  if (q.kind !== 'mem') {
    const t0 = a.ask.t0, move = now => {
      if (!M || M.phase !== 'ask' || !M.a || !M.a.ask || M.a.ask.t0 !== t0 || home || !isActive()) return;
      const u = Math.min(1, Math.max(0, (now - t0) / 600));
      reaction(u);
      if (u < 1) requestAnimationFrame(move);
    };
    requestAnimationFrame(move);
  }
  if (!M.sec) return;
  const tick = now => {
    if (!M || M.phase !== 'ask' || !M.a || M.a.ask.t0 !== a.ask.t0 || home || !isActive()) return;
    const left = M.sec - (now - a.ask.t0) / 1000, num = $('#mLeft'), bar = $('#mLeftBar');
    if (num) { num.textContent = Math.max(0, Math.ceil(left)); bar.style.width = `${Math.max(0, Math.min(100, 100 * left / M.sec))}%`; }
    if (left <= 0) { answer(-1); return; }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}
function answer(i) {
  if (!M || M.phase !== 'ask') return;
  const a = M.a, q = a.ask, ok = i >= 0 && q.opts[i].ok, st = M.sys[a.sys];
  q.answer = i; q.good = ok;
  if (q.kind === 'opp') {   // lecture : on ne touche pas à la mémoire du système
    M.read.n++; if (ok) M.read.ok++;
    q.go = i >= 0 && !!q.opts[i].go;
    M.phase = 'answered'; render(); return;
  }
  const t = q.kind === 'read' ? M.read : M.mem;
  t.n++; if (ok) t.ok++;
  st.mem++; if (ok) st.ok++;
  if (!ok) a.malus += q.kind === 'read' ? 0.12 : 0.08;
  // Une passe ratée ou oubliée peut coûter le ballon
  const f = K().frames(curSys(), a.line)[a.k];
  q.lost = !ok && f.ball === role() && f.passTo && Math.random() < 0.22;
  M.phase = 'answered'; render();
}
function afterAnswer() {
  const a = M.a;
  if (a.ask && a.ask.lost) { M.stats.bp++; endPossession(`${curSys().name} : passe ratée, balle perdue.`, 0, true); return; }
  if (a.ask && a.ask.kind === 'opp') {
    const go = a.ask.go; a.ask = null;
    if (go) { a.malus = a.oppOpen ? 0 : 0.2; startSituation(a.oppFrame, false); return; }
    M.phase = 'run'; render(); stepLoop(); return;
  }
  M.phase = 'run'; a.ask = null; render();
  animate(K().frames(curSys(), a.line)[a.k], true);
}
function animate(f, show) {
  const a = M.a, kit = K(), sys = curSys();
  kit.placeTokens(f.from, kit.ballSpot(f.from[f.ball]), { me: role() });
  kit.setLayer('arrows', show ? kit.arrowsHTML(f, { me: role(), color: kit.lineColor(sys, kit.ownerAt(sys, a.line, a.k)) }) : '');
  const box = $('#mPanel');
  if (box) box.innerHTML = panelHTML();
  a.notice = null;
  kit.animateStep(f, { speed: 1.25, opts: { me: role() }, done: () => { if (M && M.phase === 'run') { a.k++; if (!opportunity(f)) stepLoop(); } } });
}

/* ---------- Fin du système ---------- */
/** Qualités d'une coéquipière (effectif : notes de 1 à 5), ou moyennes. */
function mateSkill(r) {
  const j = K().playerAt(r) || {}, tir = j.tir || 3, cercle = j.cercle || 3, passe = j.passe || 3, big = r >= 4;
  return { nom: K().nameOf(r) || (n => (/^[aeiouh]/i.test(n) ? `l’${n}` : `la ${n}`))(K().ROLE_NAME[r]), t3: 0.19 + 0.05 * tir - (big ? 0.04 : 0), mid: 0.29 + 0.045 * tir, lay: 0.47 + 0.055 * cercle + (big ? 0.02 : 0), passe: 0.4 + 0.1 * passe };
}
const famille = p => K().zone(p)[1];
function finishSystem() {
  const a = M.a, kit = K(), sys = curSys(), fr = kit.frames(sys, a.line), f = fr[fr.length - 1], me = role(), list = kit.finsOf(sys, a.line);
  // Une coéquipière a le ballon : elle joue une des finitions du système. Si c'est toi, c'est toi qui décides.
  const pick = f.ballAfter !== me && list.length ? list[Math.floor(Math.random() * list.length)] : null, fin = pick ? kit.finWho(pick) : f.ballAfter;
  const screener = kit.moveKind(f, me) === 'ecran' && kit.describe(f, me).targets.includes(f.ballAfter) && f.ballAfter !== me;
  if (fin === me || screener) { startSituation(f, screener && fin !== me); return; }
  // Prise à deux sur la finisseuse : elle te ressort le ballon, à toi de jouer
  if (Math.random() < 0.32) {
    const name = mateSkill(fin).nom;
    a.result = { text: `${name.charAt(0).toUpperCase()}${name.slice(1)} est prise à deux et te ressort le ballon !`, kick: true, f, malus: a.malus };
    finale(f, fin, { kick: true }); return;
  }
  // Une coéquipière conclut : ce qui compte, c'est sa qualité, sa position et le système bien joué
  const S = mateSkill(fin), fam = pick && ['layup', 'hook', 'lob', 'passelay'].includes(pick.t) ? 'int' : pick && ['pullup', 'floater'].includes(pick.t) ? 'haut' : famille(f.to[fin]), three = /^(coin|aile|axe)/.test(fam), base = fam === 'int' ? S.lay : fam === 'haut' ? S.mid : S.t3;
  const passer = pick && pick.to === fin ? pick.r : f.passTo === fin ? f.ball : f.ballAfter !== fin ? f.ballAfter : 0, pq = passer && passer !== me ? mateSkill(passer).passe : PLAYER_STATS.passe;   // 0,5 à 0,9
  let mod = 0.05 - a.malus + M.mom * 0.01 + (passer ? (pq - 0.7) * 0.12 : 0);
  if (M.style === 'zone') mod += three ? 0.04 : fam === 'int' ? -0.07 : 0;
  if (M.style === 'geante') mod += fam === 'int' ? -0.10 : 0;
  if (M.adj.att === 'dehors') mod += three ? 0.035 : fam === 'int' ? -0.03 : 0;
  if (M.adj.att === 'dedans') mod += fam === 'int' ? 0.045 : three ? -0.03 : 0;
  const prob = Math.max(0.08, Math.min(0.85, base * eff(fin) + mod)), pts = three ? 3 : 2, lost = Math.random() < Math.max(0.01, 0.05 + Math.max(0, a.malus) * 0.4 + (M.style === 'pressing' ? 0.03 : 0) - (M.adj.att === 'calme' ? 0.03 : 0) - (passer ? (pq - 0.7) * 0.08 : 0));
  const assist = passer === me, name = S.nom;
  let made = false, text;
  if (lost) text = `${sys.name} : le ballon est perdu avant le tir.`;
  else { made = Math.random() < prob; text = `${sys.name} : ${name} ${fam === 'int' ? 'finit près du cercle' : three ? 'tire à 3 points' : 'tire à mi-distance'}… ${made ? 'panier !' : 'manqué.'}`; }
  if (made && assist) { M.stats.pd++; text += ' Passe décisive pour toi.'; }
  if (made) M.sys[a.sys].pts += pts;
  a.result = { text, pts: made ? pts : 0, lost, prob, label: lost ? '' : `Tir ${/^[aeiouyhéèê]/i.test(name) ? 'd’' : 'de '}${name}`.replace('de la ', 'de la '), malus: a.malus };
  const reb = !made && !lost && Math.random() < 0.5;   // le rebond reste à jouer
  if (reb) { a.result.reb = f; a.result.text += ' Le ballon rebondit !'; }
  finale(f, fin, { made, lost, three, inside: fam === 'int', reb });
}
/** L'action jusqu'au bout : passe à la finisseuse, drive ou écran utilisé, tir, panier ou rebond. */
function finale(f, fin, o) {
  const a = M.a, kit = K(), me = role(), RIM = { x: 200, y: 48 }, ids = [1, 2, 3, 4, 5];
  M.phase = 'finale'; render();
  let pos = Object.fromEntries(ids.map(r => [r, { ...f.to[r] }])), d = Object.fromEntries(ids.map(r => [r, { ...f.to.d[r] }])), ball = kit.ballSpot(pos[f.ballAfter]);
  const lp = (p, q, u) => ({ x: p.x + (q.x - p.x) * u, y: p.y + (q.y - p.y) * u }), acts = [];
  const toward = (p, q, dist) => { const n = Math.hypot(q.x - p.x, q.y - p.y) || 1, k = Math.min(1, dist / n); return lp(p, q, k); };
  const near = p => ids.slice().sort((x, y) => Math.hypot(d[x].x - p.x, d[x].y - p.y) - Math.hypot(d[y].x - p.x, d[y].y - p.y));
  // 1. le ballon rejoint la finisseuse
  if (f.ballAfter !== fin) acts.push({ ms: 520, run: u => { ball = lp(kit.ballSpot(f.to[f.ballAfter]), kit.ballSpot(pos[fin]), u); } });
  if (o.kick) {
    const two = near(pos[fin]).filter(r => r !== me).slice(0, 2), from = two.map(r => ({ ...d[r] }));
    acts.push({ ms: 700, run: u => { two.forEach((r, i) => { d[r] = lp(from[i], { x: pos[fin].x + (i ? 17 : -17), y: pos[fin].y - 15 }, u); }); } });
    acts.push({ ms: 650, run: u => { ball = lp(kit.ballSpot(pos[fin]), kit.ballSpot(pos[me]), u); } });
  } else if (o.lost) {
    const r = near(pos[fin])[0];
    acts.push({ ms: 600, run: u => { ball = lp(kit.ballSpot(pos[fin]), d[r], u); }, say: 'PERDU' });
  } else {
    // 2. elle utilise l'écran qu'on vient de lui poser, ou va au cercle
    const screener = ids.find(r => r !== fin && kit.moveKind(f, r) === 'ecran' && kit.describe(f, r).targets.includes(fin));
    const p0 = { ...pos[fin] }, d0 = { ...d[fin] };
    if (screener || o.inside) {
      const spot = o.inside ? { x: 200 + (p0.x < 200 ? -18 : 18), y: 70 } : toward(p0, RIM, 46), s0 = screener ? { ...pos[screener] } : null;
      acts.push({ ms: screener ? 950 : 600, run: u => {
        pos[fin] = lp(p0, spot, u); d[fin] = lp(d0, { x: spot.x + (p0.x - spot.x) * 0.18, y: spot.y + (p0.y - spot.y) * 0.18 + 6 }, u); ball = kit.ballSpot(pos[fin]);
        if (screener) pos[screener] = lp(s0, toward(s0, RIM, 120), u);
      } });
    }
    // 3. le tir, puis le panier ou le rebond
    acts.push({ ms: 720, run: u => { ball = lp(kit.ballSpot(pos[fin]), RIM, u); const b = $('#sxBoard .ball'); if (b) b.setAttribute('r', 6 + 5 * Math.sin(Math.PI * u)); }, say: o.made ? `PANIER +${o.three ? 3 : 2}` : 'RATÉ' });
    if (o.reb) acts.push({ ms: 520, run: u => { ball = lp(RIM, { x: 214, y: 74 }, u); }, say: 'REBOND !' });
    else if (!o.made) { const r = near(RIM)[0], d1 = { ...d[r] }; acts.push({ ms: 520, run: u => { d[r] = lp(d1, toward(d1, RIM, 18), u); ball = lp(RIM, d[r], u); } }); }
    else acts.push({ ms: 420, run: u => { ball = lp(RIM, { x: 200, y: 62 }, u); } });
  }
  // runActs lit pos, d et ball à chaque image
  runActs(acts, { get pos() { return pos; }, get d() { return d; }, get ball() { return ball; } });
}
/** Qui est où quand le système s'arrête : le duel démarre exactement là. */
function placeOf(f, s, handler, scr) {
  const me = role(), rest = [1, 2, 3, 4, 5].filter(r => r !== me), pt = r => ({ x: f.to[r].x, y: f.to[r].y }), rim = r => Math.hypot(f.to[r].x - 200, f.to[r].y - 46), roles = {};
  const take = (k, r) => { roles[k] = r; rest.splice(rest.indexOf(r), 1); };
  if (scr) take('interieure', scr);
  take('meneuse', handler && rest.includes(handler) ? handler : f.ball !== me && rest.includes(f.ball) && !scr ? f.ball : Math.min(...rest));
  if (!scr) take('interieure', rest.slice().sort((x, y) => rim(x) - rim(y))[0]);
  take('aile', rest.slice().sort((x, y) => rim(y) - rim(x))[0]);
  take('extra', rest[0]);
  const d = {}; [1, 2, 3, 4, 5].forEach(r => { if (f.to.d && f.to.d[r]) d[r] = { ...f.to.d[r] }; });
  return { zone: s.zone, driveDir: s.driveDir, depth: s.depth, me: pt(me), roles, d, mates: { men: pt(roles.meneuse), wing: pt(roles.aile), int: pt(roles.interieure), x1: pt(roles.extra) } };
}
/** Le ballon t'arrive : ta position dans le système donne la situation, le système bien joué donne l'avantage. */
function buildSituation(f, asScreener) {
  const a = M.a, me = role(), p = f.to[me], fam = famille(p), wing = p.x < 200 ? 'gauche' : 'droite', good = a.malus < 0.05, bad = a.malus > 0.16;
  const lv = NIVEAUX_ADV[M.niveau], make = (depart, w = wing) => newPossession({ depart, wing: w, profile: 'hasard', confiance: confidence() });
  let s, titre, scr = null;
  const posture = good ? 'desequilibre' : 'colle';
  const drove = K().moveKind(f, me) === 'dribble', screened = [1, 2, 3, 4, 5].some(r => r !== me && K().moveKind(f, r) === 'ecran' && K().describe(f, r).targets.includes(me));
  if (asScreener) {
    s = make('ps', p.x < f.to[f.ballAfter].x ? 'gauche' : 'droite'); titre = 'Ton écran est posé';
  } else if (me === f.ballAfter && screened) {
    scr = [1, 2, 3, 4, 5].find(r => r !== me && K().moveKind(f, r) === 'ecran' && K().describe(f, r).targets.includes(me));
    s = make('tete', f.to[scr].x < p.x ? 'gauche' : 'droite'); titre = 'Écran pour toi'; if (bad) s.def.posture = 'colle';
  } else if (fam === 'int' && /poste bas/.test(K().zone(p)[0]) && !drove) {
    s = make('poste'); titre = 'Ballon au poste bas';
    s.depth = Math.hypot(p.x - 200, p.y - 46) < 85 ? 'pres' : 'loin';
    s.def.posture = good ? (Math.random() < 0.5 ? 'desequilibre' : 'colle') : 'colle';
    if (bad) { s.def.shade = 'neutre'; s.help = 1; }
  } else if (fam === 'int' || fam === 'haut') {
    s = make('aile'); titre = fam === 'haut' ? 'Ballon au poste haut' : 'Ballon dans la raquette';
    Object.assign(s, { zone: 'raquette', driveDir: fam === 'haut' || Math.abs(p.x - 200) < 40 ? 'milieu' : 'fond', dribble: fam === 'haut' || drove ? 'encours' : 'mort', help: bad ? 2 : good && fam !== 'haut' ? 0 : 1 });
    s.ballSide = dirToSide(wing, s.driveDir); s.def.posture = posture; s.def.shade = 'neutre';
  } else {
    s = make('aile'); titre = /^coin/.test(fam) ? 'Ballon dans le coin' : /^axe/.test(fam) ? 'Ballon en tête de raquette' : 'Ballon à l’aile';
    const open = good ? (Math.random() < 0.6 ? 'ouvert' : 'sprint') : bad ? 'controle' : Math.random() < 0.5 ? 'sprint' : 'controle';
    if (f.ball === me && !f.passTo) { s.def.posture = good ? 'desequilibre' : 'colle'; s.dribble = drove ? 'encours' : 'dispo'; }
    else Object.assign(s, { zone: 'recep', open, spot: /^coin/.test(fam) ? 'coin' : 'aile', read: null, ballSide: 'fort', dribble: 'dispo' }), s.def.posture = open === 'ouvert' ? 'retrait' : open === 'sprint' ? 'desequilibre' : 'colle', s.def.shade = 'neutre';
  }
  ['jambes', 'anticipation', 'morde'].forEach(k => { s.def[k] = clamp01(s.def[k] + (k === 'morde' ? -lv.d : lv.d)); });
  styleSit(s);
  Object.assign(s, { clock: 12, decisions: 2, match: true, titre });   // le système a déjà consommé du temps : 3 décisions
  s.place = placeOf(f, s, asScreener ? f.ballAfter : null, scr);
  return s;
}
function startSituation(f, asScreener) { playSit(buildSituation(f, asScreener), curSys().name, M.a.sys); }
/** Une coéquipière a manqué : tu joues le rebond depuis ta place. */
function startRebound(f) {
  const p = f.to[role()], s = newPossession({ depart: 'aile', wing: p.x < 200 ? 'gauche' : 'droite', profile: 'hasard', confiance: confidence() });
  toRebound(s, Math.hypot(p.x - 200, p.y - 46) > 125);
  styleSit(s);
  Object.assign(s, { match: true, titre: 'Rebond offensif' });
  s.place = { ...placeOf(f, s, null, null), zone: 'fini' };
  playSit(s, curSys().name, M.a.sys);
}
/** Joue une situation avec le moteur d'attaque, puis rend la main au match. */
function playSit(s, name, id) {
  M.phase = 'situation'; sit = s; lirePositions(s);
  s.onEnd = done => {
    let mine = 0;
    done.history.forEach(h => {
      M.att[h.evaluation.quality]++;
      const sh = h.exec.shot;
      if (sh && sh.by === 'joueuse') { M.stats.tirs++; if (sh.made) { M.stats.reussis++; mine += sh.pts; } if (sh.pts === 3) { M.stats.trois++; if (sh.made) M.stats.troisR++; } }
      if (h.exec.assist) M.stats.pd++;
      if (h.exec.turnover) M.stats.bp++;
    });
    M.stats.pts += mine; if (id && M.sys[id]) M.sys[id].pts += done.points;
    const last = done.history[done.history.length - 1];
    endPossession(`${name} : ${last.exec.text}`, done.points, done.outcome === 'perte' || (!!last.exec.fast && Math.random() < 0.5));
  };
  clearTimers(); stopDecisionTimer();
  ui.possession = s; showScreen('screenGame'); K().setFive(M.five); renderDecisionStep(true);
}

/* ---------- Défense ---------- */
const DEF_PAR_POSTE = { 1: ['porteuse', 'porteuse', 'ecran', 'closeout', 'aide', 'loin', 'loin'], 2: ['porteuse', 'closeout', 'ecran', 'aide', 'loin', 'loin', 'loin'], 3: ['porteuse', 'closeout', 'aide', 'poste', 'loin', 'loin', 'loin'], 4: ['poste', 'aide', 'closeout', 'porteuse', 'loin', 'loin'], 5: ['poste', 'poste', 'aide', 'closeout', 'loin', 'loin'] };
/** Possession jouée sans toi, pendant ton repos. */
function simPossession() {
  const att = M.camp === 'att', r = Math.random(), k = att ? 0.98 : NIVEAUX_ADV[M.niveau].k, three = Math.random() < (att ? 0.25 : M.style === 'tireuses' ? 0.45 : 0.25);
  const made = r < (three ? 0.31 : 0.45) * k, pts = made ? (three ? 3 : 2) : 0, lost = !made && Math.random() < 0.18;
  endPossession(att ? `Sans toi : ${made ? `panier à ${pts} points.` : lost ? 'balle perdue.' : 'tir manqué.'}` : `Sans toi : ${made ? `elles marquent ${pts} points.` : 'bonne défense, stop.'}`, pts, att && lost);
}
function startDefense() {
  const lv = NIVEAUX_ADV[M.niveau], list = DEF_PAR_POSTE[role()].concat(M.style === 'tireuses' ? ['closeout', 'ecran'] : M.style === 'geante' ? ['poste', 'aide'] : []);
  const profile = M.style === 'tireuses' && Math.random() < 0.7 ? 'shooteuse' : M.style === 'geante' && Math.random() < 0.5 ? 'interieure' : 'hasard', s = DEF.newPlay({ situation: pickRandom(list), profile, cinq: true });
  ['t3', 'mid', 'lay', 'vit'].forEach(k => { s.A[k] = Math.max(0.05, Math.min(0.97, s.A[k] * lv.k)); if (s.tienne) s.tienne[k] = Math.max(0.05, Math.min(0.97, s.tienne[k] * lv.k)); });
  const A = s.A, mul = (k, f) => { A[k] = Math.max(0.05, Math.min(0.97, A[k] * f)); };
  if (M.style === 'tireuses') { mul('t3', 1.08); mul('lay', 0.94); }
  if (M.style === 'geante') mul('lay', 1.04);
  if (M.adj.def === 'monter') { mul('t3', 0.86); mul('lay', 1.06); }
  if (M.adj.def === 'proteger') { mul('lay', 0.90); mul('t3', 1.08); }
  mul('vit', mine() < 35 ? 1.1 : mine() < 60 ? 1.05 : 1);   // fatiguée, tu la suis moins bien
  if (M.perte) Object.assign(s, { situation: 'porteuse', node: 'drive', adv: 0.28, tienne: null });   // balle perdue : elle part en contre-attaque
  M.phase = 'defense';
  window.Defense.startFor(s, done => {
    done.history.forEach(h => { M.def[h.evaluation.quality]++; });
    M.stats.def++; if (done.points === 0) M.stats.stops++;
    endPossession(done.history[done.history.length - 1].text, done.points, false, done.outcome);
  });
}

/* ---------- Écrans ---------- */
const quartNo = () => Math.min(4, Math.floor(Math.min(M.n, M.total - 1) / qLen()) + 1);
const enBar = r => { const e = Math.round(energy(r)); return `<span class="men" title="Énergie ${e} %"><i style="width:${e}%;background:${e < 35 ? 'var(--red)' : e < 60 ? 'var(--amber)' : 'var(--green)'}"></i></span>`; };
const board = () => `<div class="mboard"><span class="t">Nous${M.mom >= 2 ? ' <span class="pill">en feu</span>' : M.mom <= -2 ? ' <span class="pill">en difficulté</span>' : ''}</span><span class="sc">${M.us} – ${M.them}<small>quart ${quartNo()} · possession ${Math.min(M.n + 1, M.total)} / ${M.total}</small></span><span class="t">${STYLES[M.style].nom}</span></div><div class="menergy"><span>Ton énergie</span>${enBar(role())}<b>${Math.round(mine())} %</b>${mine() < 60 ? `<span class="muted">${mine() < 35 ? 'épuisée : tu perds en vitesse et en adresse' : 'fatiguée'}</span>` : ''}</div>`;
/** Pause : fin de quart ou temps mort. Consignes, remplacements, repos. */
function pauseHTML(timeout) {
  const S = STYLES[M.style], seg = (k, o) => `<div class="dpick">${Object.entries(o).map(([v, [l, d]]) => `<button data-match="adj" data-k="${k}" data-v="${v}" aria-pressed="${M.adj[k] === v}"><b>${l}</b><small>${d}</small></button>`).join('')}</div>`;
  const good = (S.att && M.adj.att === S.att) + (S.def !== 'normal' && M.adj.def === S.def), need = (S.att ? 1 : 0) + (S.def !== 'normal' ? 1 : 0);
  const rows = [1, 2, 3, 4, 5].map(r => {
    const used = [1, 2, 3, 4, 5].filter(x => x !== r).map(x => M.five[x]), opts = K().roster().filter(j => !used.includes(j.id)).sort((a, b) => b.postes.includes(r) - a.postes.includes(r));
    return `<tr><th scope="row"><b>${r}</b> ${K().ROLE_NAME[r]}</th><td>${r === role() ? `<b>Toi${K().nameOf(r) ? ` (${esc(K().nameOf(r))})` : ''}</b>` : opts.length ? `<select data-match-five="${r}" aria-label="Poste ${r}">${M.five[r] ? '' : '<option value="">—</option>'}${opts.map(j => `<option value="${j.id}" ${M.five[r] === j.id ? 'selected' : ''}>${esc(j.nom)}${j.postes.includes(r) ? '' : ' (autre poste)'} · ${Math.round(M.en[j.id] === undefined ? 100 : M.en[j.id])} %</option>`).join('')}</select>` : '—'}</td><td class="mcell">${enBar(r)} ${Math.round(energy(r))} %</td></tr>`;
  }).join('');
  return `<div class="toprow"><button class="link home-link" data-match="home">← Menu du match</button>${window.Vue3D ? window.Vue3D.fullBtn() : ''}</div>${board()}<h2 class="sx-head" id="matchTitle">${timeout ? 'Temps mort' : `Fin du quart ${M.quarts.length - 1}`}</h2>
    ${timeout ? '' : `<p>${M.quarts.slice(0, -1).map((q, i) => `Quart ${i + 1} : <b>${q[0]} – ${q[1]}</b>`).join(' · ')}</p>`}
    <div class="dsetup"><div class="card"><h3>Consignes</h3><p class="small">Adversaires : <b>${S.nom}</b>. ${S.desc}</p><p class="px-lbl">En attaque</p>${seg('att', ADJ_ATT)}<p class="px-lbl">En défense</p>${seg('def', ADJ_DEF)}
      <p class="quiz-fb ${need && good === need ? 'ok' : ''}" style="margin-top:12px">Le coach : ${need && good === need ? 'bien lu, c’est le bon plan contre elles.' : S.conseil}</p></div>
    <div class="card"><h3>Sur le terrain</h3><table class="sx-team"><tbody>${rows}</tbody></table>
      <p class="px-lbl">Te reposer (elles jouent sans toi)</p><div class="seg" style="grid-template-columns:repeat(3,minmax(0,1fr))">${[[0, 'Non'], [2, '2 poss.'], [4, '4 poss.']].map(([v, l]) => `<button data-match="rest" data-v="${v}" aria-pressed="${M.bench === v}">${l}</button>`).join('')}</div>
      <button class="btn primary block" data-match="endpause" style="margin-top:16px">Reprendre le match</button></div></div>`;
}
function miniHTML() {
  const q = M.a.mini, T = MINI[q.kind];
  if (M.phase === 'breakrun') return '<h3>Contre-attaque !</h3><p class="muted">Tu remontes avec le ballon…</p>';
  if (M.phase === 'mini') return `<h3>${q.kind === 'press' ? 'Elles pressent tout terrain' : `Contre-attaque : ${q.three ? '3 contre 2' : '2 contre 1'}`}</h3><p class="sx-read"><small>La défense</small>${T.stances[q.st]}</p><p class="small">${q.kind === 'press' ? 'Comment sort-on le ballon ?' : `Tu as le ballon, ${esc(mateSkill(q.mate).nom)} court à côté de toi.`}</p><div class="quiz-opts">${q.ids.map(id => `<button class="quiz-opt" data-match="mini" data-id="${id}">${T.labels[id]}</button>`).join('')}</div>`;
  const d = q.done;
  return `<div class="stamp v-${d.quality}">${icon({ bon: 'check', moyen: 'tilde', mauvais: 'nope' }[d.quality])}${{ bon: 'Bon choix', moyen: 'Choix moyen', mauvais: 'Mauvais choix' }[d.quality]}</div><p><b>${T.labels[d.id]}.</b> ${d.why}</p>${d.quality !== 'bon' ? `<div class="best">${icon('arrow')}<span>Meilleure option : <b>${T.labels[d.best]}</b></span></div>` : ''}<p class="ev">Points attendus : <b>${d.ev.toFixed(2).replace('.', ',')}</b>${d.quality !== 'bon' ? ` (meilleure option : <b>${d.evBest.toFixed(2).replace('.', ',')}</b>)` : ''}</p><button class="btn primary" data-match="playmini">Voir l’action</button>`;
}
function homeHTML() {
  const saved = cleanMatch(store.get(KEY, null)), list = K().systems().filter(s => s.steps.length), h = store.get(KEY_HIST, []) || [];
  const seg = (k, arr) => `<div class="seg" role="group" style="grid-template-columns:repeat(${arr.length},minmax(0,1fr))">${arr.map(([v, l]) => `<button data-match="set" data-k="${k}" data-v="${v}" aria-pressed="${String(SET[k]) === String(v)}">${l}</button>`).join('')}</div>`;
  return `${modeNav('match')}<div class="sx-head"><h2 id="matchTitle">Match</h2></div>
    <p>La meneuse appelle un système : retrouve ton rôle, lis la défense, finis l’action. Puis tu défends. Tu joues <b>${esc(PLAYER_STATS.nom || POSTES[role()].nom)}</b>, poste ${role()} (${POSTES[role()].nom.toLowerCase()}).</p>
    ${M && M.phase !== 'end' ? `<div class="sx-cap" style="margin-top:14px"><h3>Match en cours : ${M.us} – ${M.them}</h3><p>Possession ${M.n + 1} sur ${M.total}.</p><div class="btn-row"><button class="btn primary" data-match="resume">Reprendre</button><button class="btn" data-match="drop">Abandonner</button></div></div>`
      : saved ? `<div class="sx-cap" style="margin-top:14px"><h3>Match à reprendre : ${saved.us} – ${saved.them}</h3><p>Possession ${saved.n + 1} sur ${saved.total}.</p><div class="btn-row"><button class="btn primary" data-match="reload">Reprendre</button><button class="btn" data-match="drop">Abandonner</button></div></div>` : ''}
    <div class="dsetup"><div class="card"><h3>Réglages</h3><p class="px-lbl">Durée (quarts × possessions)</p>${seg('total', [[16, '4 × 4'], [24, '4 × 6'], [32, '4 × 8']])}<p class="px-lbl">Temps pour te souvenir</p>${seg('sec', [[0, 'Libre'], [8, '8 s'], [5, '5 s']])}<p class="px-lbl">Jeu libre (sans système)</p>${seg('libre', [['jamais', 'Jamais'], ['parfois', 'Parfois'], ['souvent', 'Souvent']])}<p class="px-lbl">Terrain affiché</p>${seg('terrain', [['entier', 'Entier'], ['demi', 'Demi-terrain']])}<p class="px-lbl">Systèmes en miroir (autre côté)</p>${seg('miroir', [['jamais', 'Jamais'], ['parfois', 'Parfois']])}<p class="px-lbl">Style adverse</p><div class="dpick">${[['hasard', 'Au hasard', 'Découvert au début du match.'], ...Object.entries(STYLES).map(([k, x]) => [k, x.nom, x.desc])].map(([v, l, d]) => `<button data-match="set" data-k="style" data-v="${v}" aria-pressed="${SET.style === v}"><b>${l}</b><small>${d}</small></button>`).join('')}</div><p class="px-lbl">Niveau adverse</p>${seg('niveau', Object.entries(NIVEAUX_ADV).map(([k, x]) => [k, x.nom]))}
      <button class="btn primary block" data-match="new" style="margin-top:16px" ${usable().length || SET.libre !== 'jamais' ? '' : 'disabled'}>Commencer le match</button>${usable().length ? '' : '<p class="small muted">Aucun système coché : il n’y aura que du jeu libre.</p>'}</div>
    <div><div class="card"><h3>Systèmes joués</h3><div class="msys">${list.map(s => `<label><input type="checkbox" data-match-sys="${s.id}" ${SET.exclus.includes(s.id) ? '' : 'checked'}>${esc(s.name)}</label>`).join('') || '<p class="muted">Aucun système pour l’instant.</p>'}</div></div>
      ${h.length ? `<div class="card"><h3>Derniers matchs</h3><ul class="mlog">${h.slice(0, 6).map(x => `<li><b class="p">${x.us > x.them ? 'V' : x.us < x.them ? 'D' : 'N'}</b><span>${x.us} – ${x.them} · poste ${x.poste}${STYLES[x.style] ? ` · ${STYLES[x.style].nom}` : ''}<br><span class="small muted">attaque ${esc(x.att)} · défense ${esc(x.def)} · mémoire ${esc(x.mem)}</span></span><span class="small muted">${new Date(x.at).toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit' })}</span></li>`).join('')}</ul></div>` : ''}</div></div>`;
}
function panelHTML() {
  const a = M.a, kit = K(), sys = a && a.sys ? curSys() : null;
  if (a && a.mini && ['breakrun', 'mini', 'minires'].includes(M.phase)) return miniHTML();
  if (a && a.mini && M.phase === 'finale') return '<h3>Contre-attaque</h3><p class="muted">L’action va au bout…</p>';
  if (M.phase === 'scout') { const S = STYLES[M.style]; return `<h3>Tes adversaires : ${S.nom}</h3><p>${S.desc}</p><p class="sx-read"><small>Le coach</small>${S.conseil}</p><p class="small muted">Quatre quart-temps de ${qLen()} possessions, deux temps morts. Tu pourras changer les consignes à chaque pause.</p><button class="btn primary" data-match="tip">Entre-deux !</button>`; }
  if (M.phase === 'ready') {
    const last = M.log[M.log.length - 1];
    return `${last ? `<p>${esc(last.text)} ${last.pts ? `<b>+${last.pts}</b>` : ''}</p>` : '<p>Le match commence. Ballon pour nous.</p>'}<h3>${M.bench > 0 ? `Tu te reposes (${M.bench} poss.)` : M.camp === 'att' ? (M.brk ? 'Contre-attaque pour nous !' : 'À nous d’attaquer') : M.perte ? 'Elles partent vite en contre-attaque !' : 'À nous de défendre'}</h3><button class="btn primary" data-match="play">${M.bench > 0 ? 'Continuer' : M.camp === 'att' ? 'Attaquer' : 'Défendre'}</button>${M.bench > 0 ? '<button class="btn" data-match="back">Rentrer en jeu</button>' : M.to > 0 ? `<button class="btn" data-match="timeout">Temps mort (${M.to})</button>` : ''}`;
  }
  if (M.phase === 'call') {
    const caller = kit.nameOf(1) || 'La meneuse';
    const note = M.notice ? `<p class="small"><b>${esc(M.notice)}</b></p>` : '';
    if (!a.sys) return `${note}<h3>Tu es la meneuse : appelle un système</h3><div class="quiz-opts">${a.choices.map(id => `<button class="quiz-opt" data-match="call" data-id="${id}">${esc(kit.systems().find(s => s.id === id).name)}</button>`).join('')}</div>`;
    return `${note}<p class="mcall">— ${role() === 1 ? 'Tu appelles' : `${esc(caller)} appelle`} : « ${esc(sys.name)} ! »</p>${a.perm || a.mir ? `<p class="sx-read"><small>Cette fois</small>${a.mir ? '<b>En miroir</b> : le système part de l’autre côté. ' : ''}${a.perm ? esc(kit.permLabel(a.perm)) : ''}</p>` : ''}<p>Tu es <b>${kit.who(role())}</b>. Souviens-toi de ton rôle.</p><button class="btn primary" data-match="run">C’est parti</button>`;
  }
  if (M.phase === 'free') return `<p class="mcall">— ${role() === 1 ? 'Tu montes' : `${esc(kit.nameOf(1) || 'La meneuse')} monte`} le ballon : jeu libre !</p><p>Pas de système sur cette possession. Le ballon est pour toi : lis la défense et joue.</p><button class="btn primary" data-match="free">Jouer</button>`;
  if (M.phase === 'finale') return `<h3>${esc(sys.name)}</h3><p class="muted">L’action va au bout…</p>`;
  if (M.phase === 'run') return `<h3>${esc(sys.name)} · temps ${Math.min(a.k + 1, kit.path(sys, a.line).length)}</h3>${a.notice ? `<p class="sx-read"><small>La défense</small>${esc(a.notice)}</p>` : '<p class="muted">Le système se joue…</p>'}`;
  if (M.phase === 'ask' || M.phase === 'answered') {
    const q = a.ask, done = M.phase === 'answered';
    return `<h3>${esc(q.title)}</h3>${q.info ? `<p class="sx-read"><small>La défense</small>${esc(q.info)}</p>` : ''}
      ${!done && M.sec ? `<div class="dt-row"><span class="small muted">Temps restant</span><b><span id="mLeft">${M.sec}</span> s</b></div><div class="dt-bar"><i id="mLeftBar"></i></div>` : ''}
      <div class="quiz-opts">${q.opts.map((o, i) => `<button class="quiz-opt ${done ? (o.ok ? 'correct' : i === q.answer ? 'wrong' : '') : ''}" data-match="ans" data-i="${i}" ${done ? 'disabled' : ''}>${esc(o.text)}</button>`).join('')}</div>
      ${done ? `<p class="quiz-fb ${q.good ? 'ok' : 'ko'}">${q.kind === 'opp' ? (q.good ? '✓ Bonne lecture.' : q.answer < 0 ? '✗ Trop tard : le système continue.' : q.go ? '✗ Elle était en place : ton duel sera difficile.' : '✗ Tu avais un avantage à jouer.') : q.good ? '✓ Oui : le système tourne bien.' : q.lost ? '✗ Le ballon est perdu !' : `${q.answer < 0 ? '✗ Trop tard' : '✗ Pas tout à fait'} : le tir qui suivra sera moins bon.`}</p><button class="btn primary" data-match="after">Continuer</button>` : ''}`;
  }
  if (M.phase === 'result' && a.result.kick) return `<h3>${esc(sys.name)}</h3><p><b>${esc(a.result.text)}</b></p><button class="btn primary" data-match="kick">Jouer</button>`;
  if (M.phase === 'result' && a.result.reb) return `<h3>${esc(sys.name)}</h3><p><b>${esc(a.result.text)}</b></p><p class="small">Le rebond est à jouer : lis ton défenseur.</p><button class="btn primary" data-match="reb">Jouer le rebond</button>`;
  if (M.phase === 'result' && a.result.brk) { const r = a.result; return `<h3>Contre-attaque</h3>${r.lost ? '' : `<div class="prob"><div class="row"><span>${esc(r.label)}</span><b>${Math.round(100 * r.prob)} %</b></div><div class="meter"><i style="width:${Math.round(100 * r.prob)}%"></i></div></div>`}<p>${esc(r.text)}</p><button class="btn primary" data-match="next">Continuer</button>`; }
  if (M.phase === 'result') { const r = a.result; return `<h3>${esc(sys.name)}</h3>${r.lost ? '' : `<div class="prob"><div class="row"><span>${esc(r.label)}</span><b>${Math.round(100 * r.prob)} %</b></div><div class="meter"><i style="width:${Math.round(100 * r.prob)}%"></i></div></div>`}<p>${esc(r.text)}</p>${r.malus ? '<p class="small muted">Tes erreurs de placement ont rendu ce tir plus difficile.</p>' : '<p class="small muted">Système bien joué : le tir était meilleur.</p>'}<button class="btn primary" data-match="next">Continuer</button>`; }
  if (M.phase === 'situation' || M.phase === 'defense') return `<h3>${M.phase === 'situation' ? 'Le ballon est pour toi' : 'Tu défends'}</h3><button class="btn primary" data-match="resume">Reprendre l’action</button>`;
  return '';
}
const full = () => SET.terrain !== 'demi';
const needsBoard = () => (M.a && M.a.mini && ['breakrun', 'mini', 'minires', 'finale', 'result'].includes(M.phase)) || M.a && M.a.sys && ['call', 'run', 'ask', 'answered', 'finale', 'result'].includes(M.phase);
function gameHTML() {
  return `<div class="toprow"><button class="link home-link" data-match="home">← Menu du match</button>${window.Vue3D ? window.Vue3D.fullBtn() : ''}</div>${board()}<div class="sx-grid${full() ? ' wide' : ''}"><div>${needsBoard() ? (full() ? K().boardFullHTML('Système en cours, terrain entier') : K().boardHTML(false, 'Système en cours')) + K().LEGEND : `<div class="sx-cap"><h3>Feuille</h3><ul class="mlog">${M.log.slice(-7).reverse().map(x => `<li><b class="p">${x.n}</b><span>${x.camp === 'att' ? '' : 'Défense : '}${esc(x.text)}</span><b class="p">${x.pts ? `+${x.pts}` : '0'}</b></li>`).join('') || '<li><span></span><span class="muted">Le match n’a pas commencé.</span></li>'}</ul></div>`}</div>
    <div class="sx-panel"><div class="sx-cap" id="mPanel" aria-live="polite">${panelHTML()}</div></div></div>`;
}
function endHTML() {
  const s = M.stats, win = M.us > M.them, kit = K(), sysRows = Object.entries(M.sys).map(([id, x]) => ({ id, x, s: kit.systems().find(y => y.id === id) })).filter(r => r.s);
  const weak = sysRows.filter(r => r.x.mem && r.x.ok / r.x.mem < 0.8).sort((a, b) => a.x.ok / a.x.mem - b.x.ok / b.x.mem).slice(0, 2);
  const memP = M.mem.n + M.read.n ? (M.mem.ok + M.read.ok) / (M.mem.n + M.read.n) : 1, attP = sum(M.att) ? M.att.bon / sum(M.att) : null, defP = sum(M.def) ? M.def.bon / sum(M.def) : null;
  const tips = [];
  if (weak.length) tips.push(['Systèmes à revoir', weak.map(r => `« ${esc(r.s.name)} » (${p100(r.x.ok, r.x.mem)})`).join(' et ') + '. Passe par Mon poste puis le quiz.']);
  if (attP !== null && attP < 0.5) tips.push(['Tes finitions', 'Tu connais ta place, mais la décision balle en main peut être meilleure : entraîne-toi dans Attaque.']);
  if (defP !== null && defP < 0.5) tips.push(['Ta défense', 'Moins d’une bonne décision sur deux. Relis le conseil du coach après chaque défense, et ouvre « Voir toutes les options ».']);
  if (!tips.length) tips.push(['Match solide', 'Bonnes lectures des deux côtés. Essaie des adversaires plus forts ou moins de temps pour te souvenir.']);
  const tile = (k, v, sm) => `<div class="tile"><span class="k">${k}</span><b>${v}</b>${sm ? `<small>${sm}</small>` : ''}</div>`;
  return `${modeNav('match')}<div class="outcome ${win ? 'panier' : M.us === M.them ? 'rate' : 'perte'}"><span class="eyebrow">Fin du match</span><h2 id="matchTitle">${win ? 'Victoire' : M.us === M.them ? 'Match nul' : 'Défaite'} ${M.us} – ${M.them}</h2></div>
    <p style="margin-top:10px">${M.quarts.map((q, i) => `Quart ${i + 1} : <b>${q[0]} – ${q[1]}</b>`).join(' · ')}<br><span class="muted">Contre : ${STYLES[M.style].nom}</span></p>
    <h3 class="sub-title">Ta feuille de match</h3><div class="bento">${tile('Points', s.pts, `${s.reussis}/${s.tirs} au tir${s.trois ? ` · ${s.troisR}/${s.trois} à 3 pts` : ''}`)}${tile('Passes déc.', s.pd)}${tile('Balles perdues', s.bp)}${tile('Contre-attaques', s.ca || 0)}${tile('Stops', `${s.stops}/${s.def}`, 'en défense')}${tile('Mémoire', p100(M.mem.ok, M.mem.n), `${M.mem.ok} rôles sur ${M.mem.n}`)}${tile('Lectures', p100(M.read.ok, M.read.n), 'options bien choisies')}${tile('Décisions attaque', p100(M.att.bon, sum(M.att)), 'bonnes, balle en main')}${tile('Décisions défense', p100(M.def.bon, sum(M.def)), 'bonnes')}</div>
    <h3 class="sub-title">Tes systèmes</h3><table class="movestats"><thead><tr><th>Système</th><th>Joué</th><th>Ton rôle</th><th>Points</th></tr></thead><tbody>${sysRows.map(r => `<tr><td>${esc(r.s.name)}</td><td>${r.x.n}</td><td>${p100(r.x.ok, r.x.mem)}</td><td>${r.x.pts}</td></tr>`).join('')}</tbody></table>
    <h3 class="sub-title">Le coach</h3><div class="advice">${tips.map(([t, d]) => `<div class="item"><b>${t}</b><p>${d}</p></div>`).join('')}</div>
    <div class="btn-row" style="margin-top:16px">${weak.length ? `<button class="btn" data-match="review" data-id="${weak[0].id}">Réviser « ${esc(weak[0].s.name)} »</button>` : ''}<button class="btn primary" data-match="new">Rejouer</button><button class="btn" data-match="home">Menu</button></div>
    <h3 class="sub-title">Le fil du match</h3><ul class="mlog">${M.log.map(x => `<li><b class="p">${x.n}</b><span>${x.camp === 'att' ? '' : 'Défense : '}${esc(x.text)}</span><b class="p">${x.pts ? `+${x.pts}` : '0'}</b></li>`).join('')}</ul>`;
}
let home = true;
function render() {
  const root = $('#matchRoot');
  K().force(true);
  if (!M || home) { root.innerHTML = homeHTML(); return; }
  K().setFive(M.five);
  root.innerHTML = M.phase === 'end' ? endHTML() : M.phase === 'quart' ? pauseHTML(false) : M.phase === 'timeout' ? pauseHTML(true) : gameHTML();
  if (!['end', 'quart', 'timeout'].includes(M.phase) && needsBoard() && M.a.mini) {
    const st = M.a.endPos && M.phase === 'result' ? M.a.endPos : M.a.st;
    K().placeTokens({ ...st.pos, d: st.d }, st.ball, { me: role() });
  } else if (!['end', 'quart', 'timeout'].includes(M.phase) && needsBoard()) {
    const kit = K(), a = M.a, sys = curSys(), fr = kit.frames(sys, a.line), f = fr[Math.min(a.k, fr.length - 1)], done = a.k >= fr.length, p = done ? f.to : f.from;
    if (M.phase === 'call' || a.up) { const far = q => Object.fromEntries([1, 2, 3, 4, 5].map(r => [r, { x: q[r].x, y: q[r].y + 350 }])); const w = far(sys.start.pos); w.d = far(sys.start.def); kit.placeTokens(w, kit.ballSpot(w[sys.start.ball]), { me: role() }); }
    else if (M.phase === 'result' && a.endPos) kit.placeTokens({ ...a.endPos.pos, d: a.endPos.d }, a.endPos.ball, { me: role() });
    else kit.placeTokens(p, kit.ballSpot(p[done ? f.ballAfter : f.ball]), { me: role() });
    if (M.phase === 'answered') reaction(1);
    if (M.phase === 'answered' && a.ask && a.ask.kind !== 'opp') kit.setLayer('arrows', kit.arrowsHTML(f, { me: role(), color: kit.lineColor(sys, kit.ownerAt(sys, a.line, a.k)) }));
  }
}
function leave() { if (window.Systemes) { K().force(false); K().setFive(null); } if (window.Systemes && isActive()) K().stopAnim(); }
/** Reprise après avoir quitté l'écran : on reprend l'action en cours là où elle en était. */
function resume() {
  home = false;
  if (M.a && M.a.sys && !K().systems().some(x => x.id === M.a.sys)) { M.a = null; M.phase = 'ready'; }   // système supprimé entre-temps
  if (M.phase === 'situation' && sit && !sit.over) { clearTimers(); ui.busy = false; ui.possession = sit; showScreen('screenGame'); K().setFive(M.five); renderDecisionStep(true); return; }
  if (M.phase === 'situation' && sit && sit.over) { ui.possession = sit; const cb = sit.onEnd; sit.onEnd = null; if (cb) { cb(sit); return; } }
  if (M.phase === 'defense' && window.Defense.state.onEnd && window.Defense.state.s) { window.Defense.resume(); return; }
  if (M.phase === 'situation' || M.phase === 'defense') { M.phase = 'ready'; M.a = null; }
  render(); window.scrollTo({ top: 0 });
  if (M.phase === 'breakrun') runBreak();
  else if (M.phase === 'run' && M.a.up) bringUp();
  else if (M.phase === 'run') stepLoop();
  else if (M.phase === 'finale') { M.phase = 'result'; render(); }
  else if (M.phase === 'ask') { const q = M.a.ask; ask({ kind: q.kind, title: q.title, info: q.info, opts: q.opts }); }
}
const CMD = {
  open() { if (window.Vue3D) window.Vue3D.leave(); clearTimers(); stopDecisionTimer(); ui.busy = false; window.Systemes.stop(); home = true; showScreen('screenMatch'); if (M && M.phase === 'end') M = null; render(); },
  home() { if (window.Vue3D) window.Vue3D.leave(); K().stopAnim(); home = true; if (M && M.phase === 'end') M = null; render(); window.scrollTo({ top: 0 }); },
  set(d) { SET[d.k] = ['niveau', 'libre', 'terrain', 'style', 'miroir'].includes(d.k) ? d.v : +d.v; store.set(KEY_SET, SET); const y = window.scrollY; render(); window.scrollTo(0, y); },
  new() { home = false; newMatch(); window.scrollTo({ top: 0 }); },
  reload() { M = cleanMatch(store.get(KEY, null)); home = false; if (!M) { home = true; } render(); },
  drop() { M = null; sit = null; store.set(KEY, null); stamp(); render(); },
  resume() { resume(); },
  free() { playFree(); },
  tip() { M.phase = 'ready'; saveMatch(); render(); },
  mini(d) { answerMini(d.id); },
  playmini() { playMini(); },
  timeout() { if (M.to < 1) return; M.to--; M.mom = Math.max(0, M.mom); [1, 2, 3, 4, 5].forEach(r => { M.en[keyOf(r)] = Math.min(100, energy(r) + 10); }); M.phase = 'timeout'; render(); window.scrollTo({ top: 0 }); },
  adj(d) { M.adj[d.k] = d.v; const y = window.scrollY; render(); window.scrollTo(0, y); },
  rest(d) { M.bench = +d.v; const y = window.scrollY; render(); window.scrollTo(0, y); },
  endpause() { M.phase = 'ready'; saveMatch(); render(); window.scrollTo({ top: 0 }); },
  back() { M.bench = 0; saveMatch(); render(); },
  play() {
    if (M.camp === 'att' && !usable().length && M.libre === 'jamais') { ui.modalOnClose = null; openModal('Aucun système', '<p>Coche au moins un système dans le menu du match, ou crées-en un.</p>', '<button class="btn primary block" data-cmd="close">OK</button>'); return; }
    M.notice = '';
    if (M.bench > 0) { simPossession(); return; }
    if (M.camp === 'att' && M.brk) { const w = M.brk; M.brk = null; startMini('break', w); return; }
    if (M.camp === 'att' && M.style === 'pressing' && Math.random() < 0.45) { startMini('press'); return; }
    if (M.camp === 'att') startAttack(); else startDefense();
  },
  call(d) { pickSys(d.id); if (M.a.perm || M.a.mir) { render(); return; } runSystem(); },
  run() { runSystem(); },
  ans(d) { answer(+d.i); },
  after() { afterAnswer(); },
  kick() { startSituation(M.a.result.f, false); },
  reb() { startRebound(M.a.result.reb); },
  next() { const r = M.a.result; endPossession(r.text, r.pts, r.lost); },
  review(d) { M = null; showScreen('screenSystems'); document.dispatchEvent(new CustomEvent('match-review', { detail: d.id })); }
};
function help() {
  ui.modalOnClose = null;
  openModal('Aide : le match', `<dl class="gloss">${[['En attaque', 'La meneuse appelle un système. À chaque temps où ton poste agit, retrouve ton rôle. Une erreur ne stoppe pas le système : elle rend le tir moins bon.'], ['Jeu libre', 'Certaines possessions se jouent sans système : une situation de ton poste, avec tout le chrono. Règle-le dans le menu.'], ['Aux options', 'La défense réagit : choisis la bonne suite.'], ['Quand tu reçois', 'Si ta défenseuse est en retard, joue ton duel. Si elle est en place, continue le système.'], ['Pour finir', 'Si le système finit sur toi, tu joues la situation avec ton personnage. Sinon une coéquipière tire, selon ses notes dans Mon effectif.'], ['Contre-attaque', 'Après un ballon volé, un contre ou un rebond, tu peux partir en surnombre : lis ce que fait la défenseuse.'], ['Quart-temps', 'À chaque pause : consignes selon le style adverse, remplacements, repos. Deux temps morts par match redonnent de l’énergie et cassent leur élan.'], ['Fatigue', 'Sous 60 % d’énergie tu perds en vitesse et en adresse. Tes coéquipières aussi.'], ['En défense', 'Tu joues une situation de ton poste. Après une balle perdue, elles partent en contre-attaque.'], ['Qui finit ?', 'Dans l’éditeur, au dernier temps d’un système, choisis celle qui finit. Sinon, c’est celle qui a le ballon.']].map(([t, d]) => `<div><dt>${t}</dt><dd>${d}</dd></div>`).join('')}</dl>`, '<button class="btn primary block" data-cmd="close">Compris</button>');
}
document.addEventListener('click', e => { const t = e.target.closest('[data-match]'); if (t && !t.disabled && CMD[t.dataset.match]) CMD[t.dataset.match](t.dataset); });
document.addEventListener('change', e => {
  const f5 = e.target.dataset && e.target.dataset.matchFive;
  if (f5 && M) { if (e.target.value) M.five[+f5] = e.target.value; const y = window.scrollY; render(); window.scrollTo(0, y); return; }
  const id = e.target.dataset && e.target.dataset.matchSys;
  if (!id) return;
  SET.exclus = SET.exclus.filter(x => x !== id); if (!e.target.checked) SET.exclus.push(id);
  store.set(KEY_SET, SET); render();
});
document.addEventListener('DOMContentLoaded', () => { Object.assign(SET, store.get(KEY_SET, {})); if (![16, 24, 32].includes(SET.total)) SET.total = 24; if (SET.style !== 'hasard' && !STYLES[SET.style]) SET.style = 'hasard'; });
return { leave, full, export: exportData, merge: mergeData, dirty, saved: () => { fileAt = store.get(KEY_AT, 0) || 0; }, help, us: () => (M ? M.us : 0), _test: { get M() { return M; }, SET, buildSituation, finishSystem, miniPlan, MINI, STYLES, cleanMatch } };
})();
