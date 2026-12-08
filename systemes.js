'use strict';
/* =========================================================================
   SYSTÈMES — créer, voir et réviser les systèmes de son équipe
   Chargé après le script du jeu : réutilise $, $$, openModal, closeModal,
   showScreen, icon, shuffle, unit, add (voir la page principale).

   Plan :
     1. Modèle de données      5. Éditeur
     2. Lecture d'un système   6. Révision : film, mon poste, quiz
     3. Stockage, import       7. Fenêtres et événements
     4. Dessin du tableau

   Un système = un placement de départ + une liste de « temps ».
   Un temps ne stocke que ce qui change (déplacements, passe, consignes) : les
   positions se recalculent depuis le départ. Corriger un temps met donc tous
   les suivants à jour. Le porteur de balle aussi est déduit, jamais stocké.

   Une « option » est une autre suite possible : à partir d'un temps donné (at),
   ses propres temps remplacent ceux de sa ligne parente (le jeu principal ou
   une autre option). Les temps d'avant restent communs.
   ========================================================================= */
window.Systemes = (() => {

/* -------------------------------------------------------------------------
   1. MODÈLE DE DONNÉES
   ------------------------------------------------------------------------- */
const ROLES = [1, 2, 3, 4, 5];
const ROLE_NAME = { 1: 'meneuse', 2: 'arrière', 3: 'ailière', 4: 'ailière forte', 5: 'pivot' };
const LIMITS = { steps: 12, systems: 200, name: 40, note: 240, cue: 140, options: 16, when: 60 };
const BOUNDS = { x0: -2, x1: 402, y0: 0, y1: 294 };   // déborde un peu du terrain : remises en jeu
const PX_PER_M = 25.6;                                 // même échelle que le terrain du jeu
const TOLERANCE = { bon: 1.2 * PX_PER_M, moyen: 2.2 * PX_PER_M };
const MIN_MOVE = 12;        // en dessous, on considère que le joueur n'a pas bougé
const HANDOFF_DIST = 34;    // passe à un partenaire tout proche = main à main
const R = 14;

const P = (x, y) => ({ x, y });
const FORMATIONS = {
  ouvert5: { label: '5 ouvert', ball: 1, pos: { 1: P(200, 250), 2: P(335, 182), 3: P(65, 182), 4: P(18, 48), 5: P(382, 48) } },
  ouvert4: { label: '4 ouvert + pivot', ball: 1, pos: { 1: P(200, 250), 2: P(335, 182), 3: P(65, 182), 4: P(18, 48), 5: P(270, 74) } },
  deux: { label: '3-2 (deux intérieures)', ball: 1, pos: { 1: P(200, 250), 2: P(340, 180), 3: P(60, 180), 4: P(128, 76), 5: P(272, 76) } },
  cornes: { label: 'Cornes', ball: 1, pos: { 1: P(200, 250), 2: P(382, 48), 3: P(18, 48), 4: P(142, 152), 5: P(258, 152) } },
  unTroisUn: { label: '1-3-1', ball: 1, pos: { 1: P(200, 250), 2: P(345, 168), 3: P(55, 168), 4: P(200, 158), 5: P(270, 62) } },
  fond: { label: 'Touche ligne de fond', ball: 1, pos: { 1: P(112, 0), 2: P(146, 66), 3: P(254, 66), 4: P(146, 150), 5: P(254, 150) } }
};
const clone = o => JSON.parse(JSON.stringify(o));
const uid = () => 's' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
/** Couleurs des options (le bleu reste à l'équipe, le rouge à la défense). */
const COLORS = ['#1e7a44', '#b45309', '#6d28d9', '#b3206f', '#0e7490'];
const MAIN = 'main';
const newStep = () => ({ moves: {}, dmoves: {}, pass: null, note: '', cues: {} });
const newSystem = (name, formation) => {
  const f = FORMATIONS[formation] || FORMATIONS.ouvert5;
  return { id: uid(), name, updatedAt: Date.now(), start: { pos: clone(f.pos), ball: f.ball }, steps: [], options: [] };
};

/** Exemple fourni pour découvrir l'atelier : un pick & roll. */
function exampleSystem() {
  const s = newSystem('Exemple : pick & roll', 'ouvert4');
  s.steps = [
    { moves: { 5: { x: 216, y: 212, bend: -18, screen: true } }, pass: null, note: 'La pivot monte poser l’écran sur la défenseuse de la meneuse.', cues: { 5: 'Pieds larges, immobile, épaules vers le porteur.', 1: 'Attends que l’écran soit posé.' } },
    { moves: { 1: { x: 272, y: 150, bend: 34, screen: false }, 5: { x: 208, y: 62, bend: -24, screen: false }, 2: { x: 382, y: 60, bend: 0, screen: false } }, pass: null, note: 'La meneuse utilise l’écran, la pivot roule vers le cercle.', cues: { 1: 'Épaule contre la hanche de l’écran.', 5: 'Ouvre-toi vers le ballon, main cible haute.' } },
    { moves: { 3: { x: 120, y: 225, bend: 0, screen: false } }, pass: 5, note: 'Deux défenseuses sur la meneuse : passe à la pivot qui roule.', cues: { 5: 'Attrape à deux mains, finis fort.', 3: 'Remonte pour l’équilibre défensif.' }, sinon: 'Les deux défenseuses sortent sur le 1' }
  ];
  s.options = [
    { id: 'oexemple1', parent: MAIN, at: 2, color: 0, when: 'La défenseuse du 1 est en retard', steps: [{ moves: { 1: { x: 222, y: 72, bend: 14, screen: false }, 5: { x: 138, y: 70, bend: 0, screen: false } }, pass: null, note: 'Personne devant : la meneuse finit au cercle, la pivot s’écarte.', cues: { 1: 'Va au bout, main extérieure.', 5: 'Écarte-toi pour garder la défenseuse loin du cercle.' } }] },
    { id: 'oexemple2', parent: MAIN, at: 2, color: 2, when: 'L’aide vient du coin', steps: [{ moves: { 4: { x: 18, y: 96, bend: 0, screen: false } }, pass: 2, note: 'Le coin droit est libre : passe à l’arrière pour le tir.', cues: { 2: 'Pieds prêts avant la passe.', 5: 'Prends le rebond côté opposé.' } }] }
  ];
  return s;
}

/* Effectif : les joueuses de l'équipe, leurs postes, et qui est sur le terrain à chaque poste.
   Les noms sont débarrassés des caractères spéciaux du HTML dès la saisie. */
const KEY_TEAM = 'tm_effectif', TEAM_MAX = 30;
const cleanName = t => (typeof t === 'string' ? t.replace(/[<>&"`]/g, '').replace(/\s+/g, ' ').trim().slice(0, 16) : '');
/** Couleurs des postes par défaut (le rouge reste à la défense). */
const ROLE_COLORS = { 1: '#1f4fbf', 2: '#0b7a75', 3: '#7a2fd0', 4: '#b45309', 5: '#a3195b' };
const note = v => (Number.isInteger(v) && v >= 1 && v <= 5 ? v : 3);   // qualités des coéquipières, de 1 à 5 (pour le match)
const SKILLS = { tir: 'Tir', cercle: 'Cercle', passe: 'Passe' };
const emptyTeam = () => ({ joueuses: [], terrain: {}, montrer: true, couleurs: { ...ROLE_COLORS }, colorer: true, updatedAt: 0 });
let team = emptyTeam();
function cleanTeam(raw) {
  const t = emptyTeam();
  if (!raw || typeof raw !== 'object') return t;
  (Array.isArray(raw.joueuses) ? raw.joueuses : []).slice(0, TEAM_MAX).forEach(j => {
    const nom = cleanName(j && j.nom);
    if (!nom) return;
    const id = typeof j.id === 'string' && /^j[a-z0-9]{2,30}$/.test(j.id) && !t.joueuses.some(x => x.id === j.id) ? j.id : 'j' + uid();
    t.joueuses.push({ id, nom, postes: ROLES.filter(r => Array.isArray(j.postes) && j.postes.includes(r)), tir: note(j.tir), cercle: note(j.cercle), passe: note(j.passe) });
  });
  const used = new Set();
  ROLES.forEach(r => { const id = raw.terrain && raw.terrain[r]; if (t.joueuses.some(j => j.id === id) && !used.has(id)) { t.terrain[r] = id; used.add(id); } });
  t.montrer = raw.montrer !== false;
  t.colorer = raw.colorer !== false;
  ROLES.forEach(r => { const c = raw.couleurs && raw.couleurs[r]; if (typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c)) t.couleurs[r] = c.toLowerCase(); });
  t.updatedAt = Number.isFinite(raw.updatedAt) ? raw.updatedAt : 0;
  return t;
}
/** Assombrit une couleur trop claire pour rester lisible sur le tableau (contraste d'au moins 4:1). */
function readable(hex) {
  let c = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
  const lum = v => { const [r, g, b] = v.map(x => { const k = x / 255; return k <= 0.03928 ? k / 12.92 : Math.pow((k + 0.055) / 1.055, 2.4); }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  const paper = lum([246, 246, 241]);
  for (let i = 0; i < 40 && (paper + 0.05) / (lum(c) + 0.05) < 4; i++) c = c.map(x => Math.round(x * 0.93));
  return '#' + c.map(x => x.toString(16).padStart(2, '0')).join('');
}
/** Rend les couleurs disponibles partout (systèmes, jeu, fiche) : --p1 à --p5. */
function applyColors() { ROLES.forEach(r => document.documentElement.style.setProperty(`--p${r}`, team.colorer ? readable(team.couleurs[r]) : 'var(--blue)')); }
let five = null;   // cinq d'un match en cours : remplace l'affichage sans toucher à l'effectif
const basePlayer = r => team.joueuses.find(j => j.id === team.terrain[r]) || null;
const playerAt = r => (five && five[r] && team.joueuses.find(j => j.id === five[r])) || (five && !five[r] ? null : basePlayer(r));
/** Nom affiché d'un poste (vide si personne ou si les noms sont masqués). */
const nameOf = r => (team.montrer && playerAt(r) ? playerAt(r).nom : '');
const who = r => (nameOf(r) ? `${nameOf(r)} (${r})` : `le ${r}`);          // « Léa (2) » ou « le 2 »
const toWho = r => (nameOf(r) ? `à ${nameOf(r)} (${r})` : `au ${r}`);       // « à Léa (2) » ou « au 2 »
const ofWho = r => (nameOf(r) ? `${/^[aeiouyhàâéèêëîïôûœ]/i.test(nameOf(r)) ? 'd’' : 'de '}${nameOf(r)} (${r})` : `du ${r}`);
const roleTitle = r => `${r} · ${ROLE_NAME[r]}${nameOf(r) ? ` · ${nameOf(r)}` : ''}`;

/* -------------------------------------------------------------------------
   2. LECTURE D'UN SYSTÈME
   ------------------------------------------------------------------------- */
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const lerp = (a, b, t) => P(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t);
const ease = t => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
const clampN = (v, a, b) => Math.max(a, Math.min(b, v));
const inBounds = p => P(clampN(p.x, BOUNDS.x0, BOUNDS.x1), clampN(p.y, BOUNDS.y0, BOUNDS.y1));
/** Point de contrôle : la courbe passe à « bend » unités du milieu du trajet. */
function control(a, b, bend) {
  const d = unit(a, b);
  return P((a.x + b.x) / 2 - d.y * 2 * bend, (a.y + b.y) / 2 + d.x * 2 * bend);
}
/** La courbe qui passe par p au milieu du trajet. */
function bendFrom(a, b, p) {
  const d = unit(a, b), mid = lerp(a, b, 0.5), off = (p.x - mid.x) * -d.y + (p.y - mid.y) * d.x;
  return Math.abs(off) < 6 ? 0 : clampN(off, -120, 120);
}
/** Comment une course passe près d'une joueuse : distance, et de quel côté elle la laisse (1 ou -1). */
function passage(a, b, bend, q) {
  let best = { d: 1e9, side: 1 };
  for (let i = 0; i <= 40; i++) {
    const t = i / 40, p = curveAt(a, b, bend, t), d = dist(p, q);
    if (d < best.d) { const u = unit(curveAt(a, b, bend, Math.max(0, t - 0.03)), curveAt(a, b, bend, Math.min(1, t + 0.03))); best = { d, side: u.x * (q.y - p.y) - u.y * (q.x - p.x) >= 0 ? 1 : -1 }; }
  }
  return best;
}
function curveAt(a, b, bend, t) {
  if (!bend) return lerp(a, b, t);
  const c = control(a, b, bend);
  return lerp(lerp(a, c, t), lerp(c, b, t), t);
}
/* Lignes : le jeu principal et ses options. Chaque ligne donne une suite complète de temps. */
const optionsOf = sys => sys.options || [];
const option = (sys, id) => optionsOf(sys).find(o => o.id === id) || null;
const hasLine = (sys, id) => id === MAIN || !!option(sys, id);
const lineIds = sys => [MAIN, ...optionsOf(sys).map(o => o.id)];
const lineName = (sys, id) => (id === MAIN ? 'Jeu principal' : `Option ${optionsOf(sys).findIndex(o => o.id === id) + 1}`);
const lineColor = (sys, id) => (id === MAIN ? null : COLORS[option(sys, id).color]);
const baseOf = (sys, id) => (id === MAIN ? 0 : option(sys, id).at);
const ownSteps = (sys, id) => (id === MAIN ? sys.steps : option(sys, id).steps);
/** Tous les temps d'une ligne, dans l'ordre : temps communs puis temps propres. */
function path(sys, id = MAIN) {
  if (id === MAIN) return sys.steps;
  const o = option(sys, id);
  return path(sys, o.parent).slice(0, o.at).concat(o.steps);
}
/** La ligne à qui appartient réellement le temps i quand on suit la ligne id. */
function ownerAt(sys, id, i) {
  while (id !== MAIN && option(sys, id).at > i) id = option(sys, id).parent;
  return id;
}
/** La ligne où se fait le choix au temps i : celle dont les options partent de ce temps. */
function branchLine(sys, id, i) {
  while (id !== MAIN && option(sys, id).at >= i) id = option(sys, id).parent;
  return id;
}
/** Les suites possibles au temps i : la suite normale (« sinon ») et les options. Vide s'il n'y a rien à lire. */
function choicesAt(sys, id, i) {
  const b = branchLine(sys, id, i), kids = optionsOf(sys).filter(o => o.parent === b && o.at === i);
  if (!kids.length) return [];
  const out = kids.map(o => ({ line: o.id, name: lineName(sys, o.id), color: COLORS[o.color], when: o.when }));
  const st = path(sys, b)[i];
  if (st) {
    const names = kids.map(o => o.when).filter(Boolean).map(w => `« ${w} »`);
    out.push({ line: b, name: lineName(sys, b), color: lineColor(sys, b), isElse: true, when: st.sinon || (names.length ? `Sinon (pas ${names.join(', ni ')})` : '') });
  }
  return out;
}
const choiceFor = (sys, id, i) => { const own = ownerAt(sys, id, i); return choicesAt(sys, id, i).find(c => c.line === own) || null; };
const whenText = c => c.when || c.name;
const quoted = t => (t.startsWith('Sinon') ? t : `« ${t} »`);

/* Défense : start.def donne la place de chaque défenseuse. Sans consigne, elle suit sa joueuse en gardant
   le même écart par rapport au cercle ; un déplacement dans dmoves la met où on veut (en retard, aide…). */
const rimDir = p => unit(p, COURT.rim);
function relTo(att, def) { const u = rimDir(att), v = P(def.x - att.x, def.y - att.y); return { al: v.x * u.x + v.y * u.y, lat: v.x * -u.y + v.y * u.x }; }
function fromRel(att, rel) {
  const u = rimDir(att), al = Math.min(rel.al, Math.max(12, dist(att, COURT.rim) - 14));
  return inBounds(P(att.x + u.x * al - u.y * rel.lat, att.y + u.y * al + u.x * rel.lat));
}
/** Défense individuelle de départ : chacune entre sa joueuse et le cercle, plus près du ballon que des autres. */
function autoDefense(sys) { return Object.fromEntries(ROLES.map(r => [r, fromRel(sys.start.pos[r], { al: r === sys.start.ball ? 25 : 36, lat: 0 })])); }
/* Postes interchangeables : swaps = groupes de postes ([[4, 5]]). À chaque lancement, un tirage dit qui joue
   quelle place ; le système entier est alors relu avec ces numéros (déplacements, passes, consignes, textes). */
const swapsOf = sys => sys.swaps || [];
const inSwap = (sys, r) => swapsOf(sys).some(g => g.includes(r));
/** Groupes propres et disjoints : [4,5] et [3,4] deviennent [3,4,5]. */
function cleanSwaps(raw) {
  const out = [];
  (Array.isArray(raw) ? raw : []).forEach(g => {
    let set = ROLES.filter(r => Array.isArray(g) && g.includes(r));
    if (set.length < 2) return;
    for (let i = out.length - 1; i >= 0; i--) if (out[i].some(r => set.includes(r))) { const merged = set.concat(out[i]); out.splice(i, 1); set = ROLES.filter(r => merged.includes(r)); }
    out.push(set);
  });
  return out;
}
/** Tirage : place d'origine → poste qui la joue. null si personne ne change. */
function drawPerm(sys) {
  const perm = Object.fromEntries(ROLES.map(r => [r, r]));
  swapsOf(sys).forEach(g => { const s = shuffle(g); g.forEach((r, i) => { perm[r] = s[i]; }); });
  return ROLES.some(r => perm[r] !== r) ? perm : null;
}
/** Remplace les numéros concernés dans une phrase, sans toucher à « temps 4 », « 45° », « 4 contre 3 », « 5 secondes ». */
function permText(t, perm) {
  return t.replace(/(temps\s+)?(?<![\d,.°])\b([1-5])\b(?!\s*(?:°|contre|secondes?|points?|mètres?|[.,]\d))/gi, (all, temps, d) => (temps ? all : String(perm[d])));
}
const permCache = new WeakMap();
function permute(sys, perm) {
  if (!perm) return sys;
  const key = JSON.stringify(perm) + sys.updatedAt, hit = permCache.get(sys);
  if (hit && hit.key === key) return hit.val;
  const keys = o => Object.fromEntries(Object.entries(o || {}).map(([r, v]) => [perm[r], v]));
  const step = st => {
    const out = { ...st, moves: keys(st.moves), dmoves: keys(st.dmoves), pass: st.pass ? perm[st.pass] : null, note: permText(st.note || '', perm), cues: Object.fromEntries(Object.entries(st.cues || {}).map(([r, v]) => [perm[r], permText(v, perm)])) };
    if (st.fin) out.fin = perm[st.fin];
    if (st.sinon) out.sinon = permText(st.sinon, perm);
    return out;
  };
  const val = { ...sys, start: { ...sys.start, pos: keys(sys.start.pos), ball: perm[sys.start.ball] }, steps: sys.steps.map(step), options: optionsOf(sys).map(o => ({ ...o, when: permText(o.when, perm), steps: o.steps.map(step) })), ...mapFins(sys, x => ({ ...x, r: perm[x.r], ...(x.to ? { to: perm[x.to] } : {}), when: permText(x.when || '', perm) })) };
  if (sys.start.def) val.start.def = keys(sys.start.def);
  permCache.set(sys, { key, val });
  return val;
}
/* Prénoms : si l'effectif donne un nom, il remplace le numéro (ou le poste) dans les textes du système. */
const ROLE_WORDS = [[/ailière forte/, 4], [/ailière/, 3], [/arrière/, 2], [/meneuse/, 1], [/pivot/, 5]];
function nameText(t) {
  if (!t || !ROLES.some(r => nameOf(r))) return t || '';
  const de = n => (/^[aeiouyhàâéèêëîïôûœ]/i.test(n) ? `d’${n}` : `de ${n}`), que = n => (/^[aeiouyhàâéèêëîïôûœ]/i.test(n) ? `qu’${n}` : `que ${n}`);
  const join = (art, n) => { const a = (art || '').toLowerCase().trim(), up = art && art[0] !== art[0].toLowerCase(), x = /^(?:du|de|de la|de l’|de l')$/.test(a) ? de(n) : /^(?:au|à la|à l’|à l')$/.test(a) ? `à ${n}` : a === 'que' ? que(n) : a === 'que la' || a === 'que le' ? que(n) : n; return up ? cap(x) : x; };
  let out = t.replace(/(?<![\p{L}\p{N}])(de la |de l[’']|à la |à l[’']|que la |la |l[’']|du |au |le )(ailière forte|ailière|arrière|meneuse|pivot)(?![\p{L}])/giu, (all, art, w) => { const r = ROLE_WORDS.find(([re]) => re.test(w.toLowerCase()))[1], n = nameOf(r); return n ? join(art, n) : all; });
  return out.replace(/(temps\s+|contre\s+|[+\-−]\s?)?((?<![\p{L}’'])(?:du|de|au|le|la|que)\s+)?(?<![\p{L}\p{N},.°])([1-5])(?![\p{N}\p{L}°])(?!\s*(?:°|contre|secondes?|points?|mètres?|joueuses|passes|dribbles|fois|défenseuses|écrans|[.,]\d|\s-\s?\d))/giu, (all, skip, art, d) => { const n = nameOf(+d); return skip || !n ? all : join(art, n) ; });
}
const nameCache = new WeakMap();
function named(sys) {
  const sig = ROLES.map(nameOf).join('|') + sys.updatedAt, hit = nameCache.get(sys);
  if (!ROLES.some(r => nameOf(r))) return sys;
  if (hit && hit.sig === sig) return hit.val;
  const step = st => ({ ...st, note: nameText(st.note), cues: Object.fromEntries(Object.entries(st.cues || {}).map(([r, v]) => [r, nameText(v)])), ...(st.sinon ? { sinon: nameText(st.sinon) } : {}) });
  const val = { ...sys, steps: sys.steps.map(step), options: optionsOf(sys).map(o => ({ ...o, name: nameText(o.name || ''), when: nameText(o.when || ''), steps: o.steps.map(step) })), ...mapFins(sys, x => ({ ...x, when: nameText(x.when || '') })) };
  nameCache.set(sys, { sig, val });
  return val;
}
/* Miroir : le même système joué de l'autre côté. Les numéros ne changent pas, seules les places et les mots gauche / droite. */
const FEMININ = /(?:aile|main|touche|zone|diagonale|moitié|à|la|de)$/i;
function mirrorText(t) {
  return t.replace(/([\p{L}’']+)(\s+)(gauche|droite|droit)(s?)(?![\p{L}])/giu, (all, before, sp, w, pl) => {
    if (/^droit/i.test(w) && /^(?:tout|sortie|ligne)$/i.test(before)) return all;   // « tout droit » n'est pas un côté
    const to = /^droit/i.test(w) ? 'gauche' : FEMININ.test(before) ? 'droite' : 'droit';
    return before + sp + (w[0] === w[0].toUpperCase() ? cap(to) : to) + pl;
  });
}
const mirrorCache = new WeakMap();
function mirror(sys) {
  const hit = mirrorCache.get(sys);
  if (hit && hit.at === sys.updatedAt) return hit.val;
  const pt = p => ({ ...p, x: 400 - p.x, ...(p.bend ? { bend: -p.bend } : {}) }), map = o => Object.fromEntries(Object.entries(o || {}).map(([r, p]) => [r, pt(p)]));
  const step = st => ({ ...st, moves: map(st.moves), dmoves: map(st.dmoves), note: mirrorText(st.note || ''), cues: Object.fromEntries(Object.entries(st.cues || {}).map(([r, v]) => [r, mirrorText(v)])), ...(st.sinon ? { sinon: mirrorText(st.sinon) } : {}) });
  const val = { ...sys, start: { ...sys.start, pos: map(sys.start.pos), ...(sys.start.def ? { def: map(sys.start.def) } : {}) }, steps: sys.steps.map(step), options: optionsOf(sys).map(o => ({ ...o, name: mirrorText(o.name || ''), when: mirrorText(o.when || ''), steps: o.steps.map(step) })), ...mapFins(sys, x => ({ ...x, when: mirrorText(x.when || '') })) };
  mirrorCache.set(sys, { at: sys.updatedAt, val });
  return val;
}
/** Le tirage en une phrase : « Sarah (4) et Chloé (5) échangent leurs places ». */
function permLabel(perm) {
  if (!perm) return '';
  const ch = ROLES.filter(r => perm[r] !== r);
  return ch.length === 2 ? `${cap(who(ch[0]))} et ${who(ch[1])} échangent leurs places.` : ch.map(r => `${cap(who(perm[r]))} à la place ${nameOf(r) ? `de ${who(r)}` : `du ${r}`}`).join(', ') + '.';
}
/** Déroule une ligne : une « image » par temps, avec positions avant/après et porteur de balle. */
function frames(sys, id = MAIN) {
  let pos = { ...sys.start.pos, d: sys.start.def || null }, ball = sys.start.ball;
  const rel = sys.start.def ? Object.fromEntries(ROLES.map(r => [r, relTo(sys.start.pos[r], sys.start.def[r])])) : null;
  const out = path(sys, id).map(step => {
    const from = pos, to = {};
    ROLES.forEach(r => { const m = step.moves[r]; to[r] = m ? P(m.x, m.y) : from[r]; });
    to.d = null;
    if (rel) {
      to.d = {};
      ROLES.forEach(r => { const m = step.dmoves && step.dmoves[r]; to.d[r] = m ? P(m.x, m.y) : fromRel(to[r], rel[r]); if (m) rel[r] = relTo(to[r], to.d[r]); });
    }
    const passTo = step.pass && step.pass !== ball ? step.pass : null;
    const handoff = !!passTo && dist(to[ball], to[passTo]) < HANDOFF_DIST;
    const f = { step, from, to, ball, passTo, handoff, ballAfter: passTo || ball };
    pos = to; ball = f.ballAfter;
    return f;
  });
  out.forEach((f, i) => { f.next = out[i + 1] || null; });   // pour savoir qui utilise un écran au temps suivant
  return out;
}
/* Finitions : ce qui peut conclure une ligne. sys.fins = { ligne: [{ t, r, to, when }] }.
   Sans liste écrite : celles de la fiche (FINITIONS_DEFAUT), sinon des propositions selon les places. */
const FIN_TYPES = {
  layup: ['Lay-up', r => `${who(r)} va finir au cercle (lay-up)`], tir: ['Tir sur place', (r, t, f) => `${who(r)} tire${f ? (isThree(f.to[r]) ? ' à 3 points' : ' à mi-distance') : ''}`], pullup: ['Un dribble puis tir', r => `${who(r)} : un dribble, puis tir`],
  floater: ['Floater', r => `${who(r)} finit en floater`], hook: ['Poste bas (bras roulé)', r => `${who(r)} finit au poste bas (bras roulé)`],
  lob: ['Passe lobée', (r, t) => `${who(r)} lobe pour ${who(t)} au cercle`], passelay: ['Passe puis lay-up', (r, t) => `${who(r)} passe ${toWho(t)}, lay-up`], passetir: ['Passe puis tir', (r, t) => `${who(r)} passe ${toWho(t)}, tir`]
};
const FIN_PASS = t => t === 'lob' || t === 'passelay' || t === 'passetir';
const FIN_MAX = 6;
const isThree = p => /^(coin|aile|axe)/.test(zone(p)[1]) && !/^petit/.test(zone(p)[0]);
const finWho = x => (FIN_PASS(x.t) ? x.to : x.r);
const finText = (x, f) => cap(FIN_TYPES[x.t][1](x.r, x.to, f));
function cleanFin(x) {
  if (!x || !FIN_TYPES[x.t] || !Object.prototype.hasOwnProperty.call(FIN_TYPES, x.t) || !isRole(x.r)) return null;
  const out = { t: x.t, r: x.r, when: str(x.when, LIMITS.when) };
  if (FIN_PASS(x.t)) { out.to = isRole(x.to) && x.to !== x.r ? x.to : ROLES.find(r => r !== x.r); }
  return out;
}
/** Liste écrite par toi ou par la fiche, sinon null. */
const writtenFins = (sys, id) => (sys.fins && Array.isArray(sys.fins[id]) ? sys.fins[id] : ((window.FINITIONS_DEFAUT || {})[sys.id] || {})[id] ? window.FINITIONS_DEFAUT[sys.id][id].map(cleanFin).filter(Boolean) : null);
/** Propositions selon la place de celle qui a le ballon et de ses coéquipières. */
function autoFins(sys, id) {
  const fr = frames(sys, id), f = fr[fr.length - 1]; if (!f) return [];
  const r = f.step.fin || f.ballAfter, p = f.to[r], d = x => dist(f.to[x], COURT.rim), out = [], add2 = (t, when, to) => out.push({ t, r, when, ...(to ? { to } : {}) });
  if (/poste bas/.test(zone(p)[0])) { add2('hook', 'Duel au poste bas'); add2('layup', 'L’épaule est ouverte'); }
  else if (d(r) < 90) { add2('layup', 'Le chemin est ouvert'); add2('floater', 'Une grande attend au cercle'); }
  else if (isThree(p)) { add2('tir', 'La défenseuse est en retard'); add2('layup', 'La défenseuse arrive trop vite'); }
  else { add2('layup', 'Le chemin du cercle est ouvert'); add2('pullup', 'La défense recule'); }
  const mates = ROLES.filter(x => x !== r), roll = mates.filter(x => d(x) < 95).sort((a, b) => d(a) - d(b))[0], out3 = mates.filter(x => isThree(f.to[x]) && x !== roll).sort((a, b) => dist(f.to[b], p) - dist(f.to[a], p))[0];
  if (roll) add2('passelay', 'L’aide sort sur la porteuse', roll);
  if (out3) add2('passetir', 'L’aide vient de loin : tireuse libre', out3);
  return out;
}
const finsOf = (sys, id = MAIN) => writtenFins(sys, id) || autoFins(sys, id);
/** Toutes les listes écrites, pour les retransformer (postes échangés, miroir). */
const mapFins = (sys, fn) => { const o = {}; lineIds(sys).forEach(id => { const l = writtenFins(sys, id); if (l) o[id] = l.map(fn); }); return Object.keys(o).length ? { fins: o } : {}; };
/** Qui conclut une ligne : la première finition écrite, sinon la joueuse choisie au dernier temps, sinon celle qui a le ballon. */
function finisherOf(sys, id = MAIN) {
  const w = sys.fins && sys.fins[id]; if (w && w.length) return finWho(w[0]);
  const fr = frames(sys, id), f = fr[fr.length - 1];
  return f ? f.step.fin || f.ballAfter : sys.start.ball;
}
/** Nature du déplacement : déduite du porteur de balle. */
function moveKind(f, r) {
  const m = f.step.moves[r];
  if (!m) return null;
  if (r === f.ball && (!f.passTo || f.handoff)) return 'dribble';
  return m.screen ? 'ecran' : 'course';
}
const ballSpot = p => P(p.x + 11, p.y + 10);
/** Positions et ballon à l'instant t (0 à 1) d'un temps. */
/** Moment où la passe quitte les mains, et moment où elle arrive (part du temps, de 0 à 1). */
const PAS = 1900;   // durée d'un temps, en ms
function flyWin(f) { return f.handoff ? [0.8, 1] : [0.75 - clampN(0.16 + dist(f.from[f.ball], f.to[f.passTo]) / 1100, 0.22, 0.42), 0.75]; }
function frameAt(f, t) {
  const flying = f.passTo && !f.handoff, pos = {};
  ROLES.forEach(r => {
    const m = f.step.moves[r];
    const [a, b] = flying ? (r === f.ball ? [flyWin(f)[0] + 0.06, 1] : [0, 0.75]) : f.handoff ? [0, 0.8] : [0, 1];
    pos[r] = m ? curveAt(f.from[r], f.to[r], m.bend, ease(clampN((t - a) / (b - a), 0, 1))) : f.from[r];
  });
  pos.d = f.from.d ? Object.fromEntries(ROLES.map(r => [r, lerp(f.from.d[r], f.to.d[r], ease(t))])) : null;
  let ball = ballSpot(pos[f.ball]);
  if (f.passTo) {
    const [a, b] = flyWin(f);
    const u = clampN((t - a) / (b - a), 0, 1);
    if (u >= 1) ball = ballSpot(pos[f.passTo]);
    else if (u > 0) ball = lerp(ballSpot(f.handoff ? f.to[f.ball] : f.from[f.ball]), ballSpot(f.to[f.passTo]), u);
  }
  return { pos, ball };
}

/* Mots du terrain : [nom, famille] — la famille évite de proposer deux réponses presque identiques au quiz. */
function zone(p) {
  const side = p.x < 200 ? 'gauche' : 'droit', sideF = p.x < 200 ? 'gauche' : 'droite', dx = Math.abs(p.x - 200);
  if (p.y < 9) return [`la ligne de fond, côté ${side}`, 'fond' + side];
  if (p.x < 8 || p.x > 392) return [`la ligne de touche, côté ${side}`, 'touche' + side];
  if (dx <= 63 && p.y <= 122) return dx < 30 ? (p.y < 84 ? ['le cercle', 'int'] : ['la raquette', 'int']) : (p.y < 105 ? [`le poste bas ${side}`, 'int'] : ['la raquette', 'int']);
  if (dx <= 70 && p.y <= 180) return dx < 35 ? ['le poste haut', 'haut'] : [`le coude ${side}`, 'haut'];
  if (dx <= 100 && p.y <= 105) return [`le poste bas ${side}`, 'int'];
  if (p.y < 100) return dx > 150 ? [`le coin ${side}`, 'coin' + side] : [`le petit coin ${side}`, 'coin' + side];
  if (dx < 62) return ['l’axe', 'axe'];
  return [`l’aile ${sideF}`, 'aile' + side];
}
/** Celle qui utilise l'écran de r : sa course frôle l'écran, pendant ce temps ou le suivant. */
function userOf(f, r) {
  const spot = f.to[r], list = [];
  [f, f.next].forEach(g => g && ROLES.forEach(o => { const m = g.step.moves[o]; if (o === r || !m || m.screen) return; const p = passage(g.from[o], g.to[o], m.bend || 0, spot); if (p.d < 50) list.push({ o, d: 0 }); }));
  return list[0] || null;
}
/** Ce que fait un poste pendant un temps, en une phrase + une clé pour comparer deux réponses. */
function describe(f, r) {
  const parts = [], keys = [], targets = [];
  if (r === f.ball && f.passTo && !f.handoff) { parts.push(`passe ${toWho(f.passTo)}`); targets.push(f.passTo); keys.push('passe' + f.passTo); }
  const kind = moveKind(f, r);
  if (kind) {
    const [z, fam] = zone(f.to[r]), same = zone(f.from[r])[0] === z;
    const closer = same && dist(f.from[r], COURT.rim) - dist(f.to[r], COURT.rim) > 30;   // reste dans la même zone mais avance vers le panier
    if (kind === 'ecran') {
      const near = userOf(f, r) || ROLES.filter(o => o !== r).map(o => ({ o, d: Math.min(dist(f.to[r], f.from[o]), dist(f.to[r], f.to[o])) })).sort((x, y) => x.d - y.d)[0];
      const target = near.d < 60 ? ` pour ${who(near.o)}` : '';
      if (target) targets.push(near.o);
      parts.push(`pose un écran${target} (${z})`); keys.push('ecran');
    } else if (kind === 'dribble') { parts.push(closer ? 'dribble vers le panier' : same ? `dribble en restant dans sa zone (${z})` : `dribble vers ${z}`); keys.push(closer ? 'dribbleint' : 'dribble' + fam); }
    else { parts.push(closer ? `se rapproche du panier (${z})` : same ? `se replace (${z})` : `court vers ${z}`); keys.push(closer ? 'courseint' : 'course' + fam); }
  }
  if (r === f.ball && f.handoff) { parts.push(`donne main à main ${toWho(f.passTo)}`); targets.push(f.passTo); keys.push('main' + f.passTo); }
  if (r === f.passTo) { parts.push('reçoit le ballon'); keys.push('recoit'); }
  if (!parts.length) { parts.push(r === f.ball ? 'garde le ballon, sur place' : 'reste en place'); keys.push('place'); }
  return { text: parts.join(', puis '), key: keys.join('+'), targets };
}
const cap = t => t.charAt(0).toUpperCase() + t.slice(1);

/* -------------------------------------------------------------------------
   3. STOCKAGE, EXPORT, IMPORT
   ------------------------------------------------------------------------- */
const KEY = 'tm_systems', KEY_PROG = 'tm_systems_progress', KEY_ROLE = 'tm_systems_role';
let systems = [], progress = {}, saveFailed = false;

const str = (v, max) => (typeof v === 'string' ? v.slice(0, max) : '');
const isRole = r => ROLES.includes(r);
const point = p => (p && Number.isFinite(p.x) && Number.isFinite(p.y) ? inBounds(p) : null);
function cleanStep(s) {
  const out = newStep();
  if (!s || typeof s !== 'object') return out;
  ROLES.forEach(r => {
    const m = s.moves && s.moves[r], p = point(m);
    if (p) out.moves[r] = { x: p.x, y: p.y, bend: Number.isFinite(m.bend) ? clampN(m.bend, -120, 120) : 0, screen: m.screen === true };
    const cue = str(s.cues && s.cues[r], LIMITS.cue);
    if (cue) out.cues[r] = cue;
    const dm = point(s.dmoves && s.dmoves[r]);
    if (dm) out.dmoves[r] = { x: dm.x, y: dm.y };
  });
  out.pass = isRole(s.pass) ? s.pass : null;
  out.note = str(s.note, LIMITS.note);
  const sinon = str(s.sinon, LIMITS.when);
  if (sinon) out.sinon = sinon;
  if (isRole(s.fin)) out.fin = s.fin;
  return out;
}
/** Reconstruit un système propre à partir de données non fiables (fichier, stockage). null si inutilisable. */
function sanitize(raw) {
  if (!raw || typeof raw !== 'object' || !raw.start || !raw.start.pos || !Array.isArray(raw.steps)) return null;
  const pos = {};
  for (const r of ROLES) { pos[r] = point(raw.start.pos[r]); if (!pos[r]) return null; }
  const sys = {
    id: typeof raw.id === 'string' && /^[a-z0-9]{3,40}$/.test(raw.id) ? raw.id : uid(),
    name: str(raw.name, LIMITS.name).trim() || 'Système sans nom',
    updatedAt: Number.isFinite(raw.updatedAt) ? raw.updatedAt : Date.now(),
    start: { pos, ball: isRole(raw.start.ball) ? raw.start.ball : 1 },
    steps: raw.steps.slice(0, LIMITS.steps).map(cleanStep), options: []
  };
  if (raw.start.def && typeof raw.start.def === 'object') {
    const def = Object.fromEntries(ROLES.map(r => [r, point(raw.start.def[r])]));
    if (ROLES.every(r => def[r])) sys.start.def = def;
  }
  const sw = cleanSwaps(raw.swaps);
  if (sw.length) sys.swaps = sw;
  // Une option n'est gardée que si sa ligne parente existe déjà et contient le temps de départ
  let todo = Array.isArray(raw.options) ? raw.options.slice(0, LIMITS.options).filter(o => o && typeof o === 'object' && Array.isArray(o.steps) && o.steps.length && Number.isInteger(o.at) && o.at >= 0) : [];
  for (let found = true; found;) {
    found = false;
    todo = todo.filter(o => {
      const id = typeof o.id === 'string' && /^o[a-z0-9]{2,40}$/.test(o.id) ? o.id : 'o' + uid();
      let parent = o.parent === undefined ? MAIN : o.parent;
      if (!hasLine(sys, parent) || hasLine(sys, id)) return true;
      while (parent !== MAIN && option(sys, parent).at >= o.at) parent = option(sys, parent).parent;
      if (o.at > path(sys, parent).length || o.at >= LIMITS.steps) return true;
      sys.options.push({ id, parent, at: o.at, color: Number.isInteger(o.color) && COLORS[o.color] ? o.color : sys.options.length % COLORS.length,
        when: str(o.when, LIMITS.when), steps: o.steps.slice(0, LIMITS.steps - o.at).map(cleanStep) });
      found = true;
      return false;
    });
  }
  if (raw.fins && typeof raw.fins === 'object') { const fins = {}; lineIds(sys).forEach(id => { if (Array.isArray(raw.fins[id])) fins[id] = raw.fins[id].slice(0, FIN_MAX).map(cleanFin).filter(Boolean); }); if (Object.keys(fins).length) sys.fins = fins; }
  const order = new Map((Array.isArray(raw.options) ? raw.options : []).map((o, i) => [o && o.id, i]));
  sys.options.sort((a, b) => (order.has(a.id) ? order.get(a.id) : 99) - (order.has(b.id) ? order.get(b.id) : 99));
  return sys;
}
function load() {
  let raw = null;
  try { raw = localStorage.getItem(KEY); } catch (e) { saveFailed = true; }
  if (raw) {
    try { systems = JSON.parse(raw).map(sanitize).filter(Boolean); }
    catch (e) { try { localStorage.setItem(KEY + '_illisible', raw); } catch (e2) { /* rien */ } }   // on garde une copie avant d'écraser
  }
  progress = store.get(KEY_PROG, {}) || {};
  team = cleanTeam(store.get(KEY_TEAM, null));
  applyColors();
  deleted = store.get(KEY_DEL, {}) || {};
  synced = store.get(KEY_SYNC, {}) || {};
  const sd = store.get('tm_systems_cote', 'normal'); V.side = ['normal', 'miroir', 'hasard'].includes(sd) ? sd : 'normal';
  const r = store.get(KEY_ROLE, 5);
  V.role = isRole(r) ? r : 5;
  // mes-systemes.js, posé à côté de index.html, a déjà été chargé par la page
  if (window.MES_SYSTEMES) { mergeFile(window.MES_SYSTEMES); File_.seen = true; }
  // Systèmes par défaut : ajoutés s'ils manquent, sauf si on les a supprimés
  (window.SYSTEMES_DEFAUT || []).map(sanitize).filter(Boolean).forEach(s => {
    if (deleted[s.id]) return;
    const i = systems.findIndex(x => x.id === s.id);
    if (i < 0) { if (systems.length < LIMITS.systems) systems.push(s); }
    else if (systems[i].updatedAt < s.updatedAt) systems[i] = s;   // jamais modifié (sinon sa date serait récente) : on prend la nouvelle version
  });
  File_.dirty = isDirty();
  detectServer();
}
function save() {
  try { localStorage.setItem(KEY, JSON.stringify(systems)); saveFailed = false; }
  catch (e) { saveFailed = true; }
  File_.dirty = isDirty();
  autoSave();
  updateFileStatus();
}

/* Fichier mes-systemes.js : lu à l'ouverture de la page (balise script), donc même par double-clic.
   Une page web n'a pas le droit d'écrire dans un dossier : si elle est ouverte avec lancer.py, c'est lui
   qui écrit ; sinon « Enregistrer » télécharge le fichier, à poser à côté de index.html. */
const FILE_NAME = 'mes-systemes.js', KEY_DEL = 'tm_systems_deleted', KEY_SYNC = 'tm_systems_sync';
const File_ = { seen: false, server: false, dirty: false, saving: false, again: false, timer: 0, savedAt: 0, error: '', downloaded: false };
let deleted = {}, synced = {}, fileTeam = 0, fileIds = {};   // fileIds : version de chaque système connue dans le fichier
const fileText = () => `/* Mes systèmes de basket, chargés par index.html. Garde ce fichier dans le même dossier. */\nwindow.MES_SYSTEMES = ${JSON.stringify({ app: 'triple-menace', type: 'systemes', version: 3, systems, deleted, effectif: team, match: window.Match ? window.Match.export() : null, ...Persos.export() }, null, 1)};\n`;
/** Extrait les données d'un fichier .js ou .json, sans jamais l'exécuter. */
function parseText(text) {
  const t = text.trim(), i = t.startsWith('{') || t.startsWith('[') ? 0 : t.indexOf('{', t.indexOf('MES_SYSTEMES'));
  if (i < 0 || (i > 0 && !t.includes('MES_SYSTEMES'))) return null;
  try { return JSON.parse(t.slice(i).replace(/;\s*$/, '')); } catch (e) { return null; }
}
const body = x => JSON.stringify([x.name, x.start, x.steps, x.options, x.swaps || []]);
const isDirty = () => Persos.isDirty() || (window.Match && window.Match.dirty()) || (team.updatedAt > 0 && team.updatedAt !== fileTeam) || systems.some(s => fileIds[s.id] !== s.updatedAt) || Object.keys(fileIds).some(id => !systems.some(s => s.id === id));
/** Fusionne le fichier du dossier : la version la plus récente gagne ; si les deux ont changé, on garde les deux. */
function mergeFile(data) {
  if (!data || !Array.isArray(data.systems)) return false;
  Persos.mergeFile(data.personnages, data.personnagesSupprimes);
  if (window.Match) window.Match.merge(data.match);
  const theirs = cleanTeam(data.effectif);
  fileTeam = theirs.updatedAt;
  if (theirs.updatedAt > team.updatedAt) { team = theirs; store.set(KEY_TEAM, team); applyColors(); }
  let changed = false;
  fileIds = {};
  const del = data.deleted && typeof data.deleted === 'object' ? data.deleted : {};
  Object.entries(del).forEach(([id, t]) => {
    if (!Number.isFinite(t) || !/^[a-z0-9]{3,40}$/.test(id)) return;
    const mine = systems.find(s => s.id === id);
    if (mine && mine.updatedAt <= t) { systems = systems.filter(s => s !== mine); changed = true; }
    if (!mine || mine.updatedAt <= t) deleted[id] = Math.max(deleted[id] || 0, t);
  });
  data.systems.forEach(raw => {
    const s = sanitize(raw);
    if (!s) return;
    fileIds[s.id] = s.updatedAt;
    if (deleted[s.id] >= s.updatedAt) return;
    const mine = systems.find(x => x.id === s.id);
    if (!mine) { if (systems.length < LIMITS.systems) { systems.push(s); changed = true; } }
    else if (mine.updatedAt !== s.updatedAt && body(mine) !== body(s)) {
      const iChanged = synced[s.id] !== mine.updatedAt, fileChanged = synced[s.id] !== s.updatedAt;
      if (iChanged && fileChanged && synced[s.id] && systems.length < LIMITS.systems) {
        systems.push({ ...clone(s), id: uid(), name: `${s.name.slice(0, LIMITS.name - 10)} (fichier)` }); changed = true;
      } else if (s.updatedAt > mine.updatedAt) { systems[systems.indexOf(mine)] = s; changed = true; }
    } else if (mine.updatedAt < s.updatedAt) mine.updatedAt = s.updatedAt;
    const now = systems.find(x => x.id === s.id);
    if (now && now.updatedAt === s.updatedAt) synced[s.id] = s.updatedAt;
  });
  store.set(KEY_DEL, deleted); store.set(KEY_SYNC, synced);
  if (changed) { try { localStorage.setItem(KEY, JSON.stringify(systems)); } catch (e) { saveFailed = true; } }
  File_.dirty = isDirty();
  return changed;
}
async function detectServer() {
  if (!/^https?:$/.test(location.protocol) || !['127.0.0.1', 'localhost'].includes(location.hostname)) return;
  try {
    const r = await fetch('api/ping', { cache: 'no-store' });
    File_.server = r.ok && (await r.text()) === 'triple-menace';
  } catch (e) { /* page servie autrement : on garde le téléchargement */ }
  if (File_.server) { if (File_.dirty) autoSave(); updateFileStatus(); }
}
function autoSave() {
  if (!File_.server || !File_.dirty) return;
  clearTimeout(File_.timer);
  File_.timer = setTimeout(writeServer, 900);
}
async function writeServer() {
  clearTimeout(File_.timer);
  if (File_.saving) { File_.again = true; return; }
  File_.saving = true; updateFileStatus();
  try {
    // Le fichier a pu changer (autre onglet, copie d'un autre PC) : on fusionne avant d'écrire
    const r = await fetch(FILE_NAME, { cache: 'no-store' });
    if (r.ok) {
      const text = await r.text(), data = parseText(text);
      if (text.trim() && !data) throw new Error(`${FILE_NAME} est illisible : renomme-le, puis réessaie.`);
      if (data && mergeFile(data) && V.view === 'list' && $('#screenSystems').classList.contains('active')) render();
    } else if (r.status !== 404) throw new Error('lancer.py ne répond pas correctement.');
    const snap = systems.map(s => [s.id, s.updatedAt]), sentPersos = JSON.stringify(Persos.export()), sentTeam = team.updatedAt, sentMatch = window.Match ? JSON.stringify(window.Match.export()) : '';
    const w = await fetch('api/systemes', { method: 'POST', headers: { 'Content-Type': 'text/plain; charset=utf-8', 'X-Triple-Menace': '1' }, body: fileText() });
    if (!w.ok) throw new Error('Le fichier n’a pas pu être écrit.');
    if (sentPersos === JSON.stringify(Persos.export())) Persos.markSaved();
    fileTeam = sentTeam;
    if (window.Match && sentMatch === JSON.stringify(window.Match.export())) window.Match.saved();
    fileIds = Object.fromEntries(snap);
    Object.assign(synced, fileIds); store.set(KEY_SYNC, synced);
    File_.savedAt = Date.now(); File_.error = ''; File_.seen = true; File_.dirty = isDirty();
  } catch (e) { File_.error = e instanceof TypeError ? 'lancer.py semble arrêté : relance-le.' : e.message; }
  File_.saving = false; updateFileStatus();
  if (File_.again) { File_.again = false; autoSave(); }
}
function saveFile() {
  if (File_.server) { writeServer(); return; }
  downloadText(fileText(), FILE_NAME, 'text/javascript');
  File_.downloaded = true; updateFileStatus();
  notice('Enregistrer', `Le fichier <b>${FILE_NAME}</b> est en cours de téléchargement. Mets-le dans le même dossier que <b>index.html</b>, en remplaçant l’ancien : il sera chargé à chaque ouverture.</p><p class="muted">Garde exactement ce nom, sans « (1) ». Pour un enregistrement automatique dans le dossier, ouvre le jeu avec <b>lancer.py</b>.`);
}
function fileStatusText() {
  if (File_.error) return `<b>Non enregistré dans le dossier.</b> ${esc(File_.error)} Tes systèmes restent dans ce navigateur.`;
  if (File_.saving) return 'Enregistrement…';
  if (File_.server) return File_.dirty ? 'Modifications en cours d’enregistrement…' : `Enregistré dans ${FILE_NAME}${File_.savedAt ? ` à ${new Date(File_.savedAt).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}` : ''} (automatique).`;
  if (File_.dirty) return File_.downloaded ? `Fichier téléchargé : pose-le à côté de index.html, puis recharge la page.` : `Modifications pas encore dans ${FILE_NAME} : clique sur Enregistrer.`;
  return systems.length ? `À jour avec ${FILE_NAME}.` : `Rien dans ${FILE_NAME} pour l’instant.`;
}
function updateFileStatus() { const el = $('#sxFile'); if (el) { el.innerHTML = fileStatusText(); el.classList.toggle('bad', !!File_.error); } }
function recordProgress(sys, mode, score) {
  const bySys = progress[sys.id] || (progress[sys.id] = {}), byRole = bySys[V.role] || (bySys[V.role] = {});
  byRole[mode] = score; byRole.at = Date.now();
  store.set(KEY_PROG, progress);
}
function recordPlace(sys, line, score) {
  const bySys = progress[sys.id] || (progress[sys.id] = {}), p = bySys[V.role] || (bySys[V.role] = {});
  p.places = { ...(p.places || {}), [line]: score };
  const vals = lineIds(sys).map(l => p.places[l]).filter(Number.isFinite);
  recordProgress(sys, 'place', Math.round(vals.reduce((a, b) => a + b, 0) / vals.length));
}
function progressText(sys) {
  const p = progress[sys.id] && progress[sys.id][V.role];
  if (!p) return `Poste ${V.role} : pas encore révisé`;
  const bits = [], all = lineIds(sys), done = all.filter(l => p.places && Number.isFinite(p.places[l])).length;
  if (Number.isFinite(p.place)) bits.push(`placement ${p.place} %${all.length > 1 ? ` (${done}/${all.length} suites)` : ''}`);
  if (Number.isFinite(p.play)) bits.push(`jeu ${p.play} %`);
  if (Number.isFinite(p.quiz)) bits.push(`quiz ${p.quiz} %`);
  return `Poste ${V.role} : ${bits.join(' · ')}`;
}
function downloadText(text, filename, type) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type }));
  a.download = filename;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
const download = (list, filename) => downloadText(JSON.stringify({ app: 'triple-menace', type: 'systemes', version: 2, systems: list }, null, 2), filename, 'application/json');
const slug = t => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'systeme';
/** Importe sans jamais écraser : un système déjà présent mais différent devient une copie. */
function importText(text) {
  const data = parseText(text);
  if (!data) return { error: 'Ce fichier n’est pas un fichier de systèmes lisible.' };
  const list = Array.isArray(data) ? data : data && Array.isArray(data.systems) ? data.systems : null;
  if (!list) return { error: 'Ce fichier ne contient pas de systèmes.' };
  let added = 0, same = 0, bad = 0, full = 0;
  list.forEach(raw => {
    const s = sanitize(raw);
    if (!s) { bad++; return; }
    if (systems.length >= LIMITS.systems) { full++; return; }
    const twin = systems.find(x => x.id === s.id);
    if (twin && body(twin) === body(s)) { same++; return; }
    if (twin) { s.id = uid(); s.name = `${s.name.slice(0, LIMITS.name - 10)} (importé)`; }
    if (deleted[s.id]) s.updatedAt = Date.now();   // supprimé puis réimporté : il doit survivre à la prochaine fusion
    systems.push(s); added++;
  });
  if (added) save();
  return { added, same, bad, full };
}

/* -------------------------------------------------------------------------
   4. DESSIN DU TABLEAU
   ------------------------------------------------------------------------- */
const esc = t => String(t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const n1 = n => n.toFixed(1);
let courtLines = '';
/** Les lignes du terrain viennent du terrain du jeu : une seule source. */
function lines() {
  if (!courtLines) courtLines = $$('#courtG > .chalk, #courtG > .board, #courtG > .rim').map(el => { const c = el.cloneNode(true); c.removeAttribute('id'); return c.outerHTML; }).join('');
  return courtLines;
}
const VIEW = '-16 -16 432 318';
/* Terrain entier (match) : on garde le repère du demi-terrain (cercle en haut), tourné d'un quart de tour.
   L'attaque va vers la droite ; y = 367 est la ligne médiane, au-delà on est dans l'autre moitié. */
const FULL_VIEW = '-4 -12 742 424', TO_RIGHT = 'matrix(0 1 -1 0 734 0)', TO_LEFT = 'matrix(0 -1 1 0 0 400)';
const fullLines = () => { const half = `${lines()}<path class="chalk" d="M8 297 L8 367 M392 297 L392 367"/>`; return `<g transform="${TO_RIGHT}">${half}</g><g transform="${TO_LEFT}">${half}</g><path class="chalk" d="M367 8 L367 392"/><circle class="chalk" cx="367" cy="200" r="46"/>`; };
function boardFullHTML(label) {
  const inner = boardHTML(false, label), i = inner.indexOf('<g class="layer-arrows">');
  return `<svg class="sx-board fc" id="sxBoard" viewBox="${FULL_VIEW}" role="img" aria-label="${esc(label)}">${fullLines()}<g transform="${TO_RIGHT}">${inner.slice(i).replace('</svg>', '')}</g></svg>`;
}
function boardHTML(drag, label) {
  const toks = ROLES.map(r => `<g class="tok" data-r="${r}"><circle class="ring" r="20"/><circle class="disc" r="${R}"/><text class="num">${r}</text><text class="pname" y="26"></text><text class="swp" x="15" y="-11">⇄</text></g>`).join('');
  const defs = ROLES.map(r => `<g class="dtok" data-d="${r}" style="display:none"><circle r="11"/><path d="M-7 -7L7 7M7 -7L-7 7"/><text x="13" y="-7">${r}</text></g>`).join('');
  return `<svg class="sx-board${drag ? ' drag' : ''}" id="sxBoard" viewBox="${VIEW}" role="img" aria-label="${esc(label)}" ${drag ? 'tabindex="0"' : ''}>
    ${lines()}<g class="layer-arrows"></g><g class="layer-ghosts"></g>${defs}${toks}<circle class="ball" r="6"/><g class="layer-top"></g></svg>`;
}
function thumb(sys) {
  const f = frames(sys)[0], pos = sys.start.pos;
  return `<svg class="sx-board sx-thumb" viewBox="${VIEW}" aria-hidden="true">${lines()}${f ? arrowsHTML(f, {}) : ''}
    ${ROLES.map(r => `<g class="tok" data-r="${r}" transform="translate(${n1(pos[r].x)} ${n1(pos[r].y)})"><circle class="disc" r="${R + 3}"/><text class="num">${r}</text></g>`).join('')}</svg>`;
}
function headPath(tip, dir, size = 9) {
  const b = P(tip.x - dir.x * size, tip.y - dir.y * size), w = size * 0.62;
  return `M${n1(b.x - dir.y * w)} ${n1(b.y + dir.x * w)} L${n1(tip.x)} ${n1(tip.y)} L${n1(b.x + dir.y * w)} ${n1(b.y - dir.x * w)}`;
}
/** Un trait de déplacement : continu (course), zigzag (dribble), terminé par une barre (écran). */
function moveHTML(a, b, bend, kind, cls) {
  const L = Math.max(1, dist(a, b)), t0 = Math.min(0.4, R / L), t1 = Math.max(0.6, 1 - (R + 2) / L);
  const N = kind === 'dribble' ? Math.max(6, 2 * Math.round(L / 22)) : 20, pts = [];
  for (let i = 0; i <= N; i++) {
    const t = t0 + (t1 - t0) * i / N, p = curveAt(a, b, bend, t);
    if (kind === 'dribble' && i > 0 && i < N - 1) {
      const d = unit(curveAt(a, b, bend, Math.max(0, t - 0.02)), curveAt(a, b, bend, Math.min(1, t + 0.02))), off = i % 2 ? 5 : -5;
      pts.push(P(p.x - d.y * off, p.y + d.x * off));
    } else pts.push(p);
  }
  const tip = pts[N], dir = unit(curveAt(a, b, bend, t1 - 0.04), tip);
  const end = kind === 'ecran' ? `M${n1(tip.x - dir.y * 11)} ${n1(tip.y + dir.x * 11)} L${n1(tip.x + dir.y * 11)} ${n1(tip.y - dir.x * 11)}` : headPath(tip, dir);
  return `<path class="arr ${cls}" d="M${pts.map(p => `${n1(p.x)} ${n1(p.y)}`).join(' L')}"/><path class="arr head ${cls}" d="${end}"/>`;
}
function passHTML(a, b, cls) {
  const d = unit(a, b), s = add(a, d, R + 1), e = add(b, d, -(R + 4));
  if (dist(a, b) < 2 * R + 10) return '';
  return `<path class="arr pass ${cls}" d="M${n1(s.x)} ${n1(s.y)} L${n1(e.x)} ${n1(e.y)}"/><path class="arr head ${cls}" d="${headPath(e, d)}"/>`;
}
function arrowsHTML(f, { me = null, skip = null, color = null, alt = false }) {
  let out = '';
  ROLES.forEach(r => {
    const m = f.step.moves[r];
    if (m && r !== skip) out += moveHTML(f.from[r], f.to[r], m.bend, moveKind(f, r), r === me ? 'mine' : '');
  });
  if (f.passTo && !f.handoff) out += passHTML(f.from[f.ball], f.to[f.passTo], me && (me === f.ball || me === f.passTo) ? 'mine' : '');
  out += alt ? '' : defArrows(f);
  return color || alt ? `<g class="${alt ? 'alt' : ''}"${color ? ` style="--arr:${color}"` : ''}>${out}</g>` : out;
}
const ghostHTML = (r, p, cls = '') => `<g class="ghost ${cls}" data-r="${r}" transform="translate(${n1(p.x)} ${n1(p.y)})"><circle r="${R - 1}"/><text>${r}</text></g>`;
/** Déplacements voulus de la défense (les suivis automatiques ne sont pas dessinés). */
function defArrows(f) {
  if (!f.from.d || !(V.showDef || V.forceDef)) return '';
  return ROLES.filter(r => f.step.dmoves[r] && dist(f.from.d[r], f.to.d[r]) > 6).map(r => {
    const a = f.from.d[r], b = f.to.d[r], u = unit(a, b), s = add(a, u, Math.min(9, dist(a, b) / 3));
    return `<path class="arr darr" d="M${n1(s.x)} ${n1(s.y)} L${n1(b.x)} ${n1(b.y)}"/><path class="arr head darr" d="${headPath(b, u, 7)}"/>`;
  }).join('');
}
/** Ghosts = positions d'arrivée. */
const ghostsHTML = f => ROLES.filter(r => f.step.moves[r]).map(r => ghostHTML(r, f.to[r])).join('');
/* ---------- Jouer une finition ---------- */
/** Étapes d'une finition, à partir de la fin du système (f = dernier temps). */
function finActs(f, x) {
  const s = { pos: Object.fromEntries(ROLES.map(r => [r, { ...f.to[r] }])), d: f.to.d ? Object.fromEntries(ROLES.map(r => [r, { ...f.to.d[r] }])) : null, ball: ballSpot(f.to[f.ballAfter]) }, acts = [], cues = [], arr = [];
  const RIM = COURT.rim, side = p => (p.x < 200 ? -1 : 1), toward = (p, q, n) => { const k = Math.min(1, n / (dist(p, q) || 1)); return lerp(p, q, k); };
  let place = Object.fromEntries(ROLES.map(r => [r, f.to[r]])), now = 0;   // places prévues, pour enchaîner ; now = durée déjà remplie
  const act = a => { acts.push({ ...a, at: now }); now += a.ms; };
  const run = u => (u < 0.3 ? u * u / 0.51 : 0.3 * 0.3 / 0.51 + (u - 0.3) * 0.6 / 0.51);   // démarre, puis ne ralentit plus : on saute en pleine course
  const pass = (a, b, lob) => {
    const A = place[a], B = place[b], fly = 190 + dist(A, B) * (lob ? 3 : 2.1); arr.push(passHTML(A, B, ''));
    act({ ms: lob ? 600 : 400, run: () => { s.ball = ballSpot(A); } }); cues.push({ type: lob ? 'lob' : 'passe', by: a, to: b, at: now, fly });
    act({ ms: fly, high: lob, run: u => { s.ball = lerp(ballSpot(A), ballSpot(B), u); } });
  };
  const guard = (r, A, q, u, D0) => { if (!s.d || !D0) return; const e = P(q.x + (A.x - q.x) * 0.14 + side(q) * 12, q.y + (A.y - q.y) * 0.14 + 10); s.d[r] = lerp(D0, e, ease(u)); };
  const move = (r, q, ms, kind) => { const A = place[r], D0 = s.d ? { ...f.to.d[r] } : null; arr.push(moveHTML(A, q, 0, kind, 'mine')); place = { ...place, [r]: q }; act({ ms, run: u => { s.pos[r] = lerp(A, q, ease(u)); guard(r, A, q, u, D0); s.ball = ballSpot(s.pos[r]); } }); };
  const fall = () => act({ ms: 1100, say: true, run: u => { s.ball = lerp(RIM, P(200, 60), u); } });
  const shotArr = (A) => arr.push(`<path class="arr shot" d="M${n1(A.x)} ${n1(A.y)} L${n1(RIM.x)} ${n1(RIM.y)}"/>`);
  /* Tir : elle s'arme (armMs), lâche, le ballon vole, puis tombe dans le filet. */
  const shot = (r, type = 'tir', armMs = 620) => {
    const A = place[r], D0 = { v: null }, fly = type === 'hook' ? 620 : 520 + dist(A, RIM) * 2.4; shotArr(A);
    act({ ms: armMs, run: u => { if (s.d) { if (!D0.v) D0.v = { ...s.d[r] }; s.d[r] = lerp(D0.v, toward(D0.v, A, Math.max(0, dist(D0.v, A) - 20)), ease(u)); } s.ball = ballSpot(A); } });
    cues.push({ type, by: r, to: 'rim', at: now, fly }); act({ ms: fly, shot: true, run: u => { s.ball = lerp(ballSpot(A), RIM, u); } }); fall();
  };
  const rimSpot = p => P(200 + side(p) * 15, 64);
  /* En course : elle saute sans s'arrêter, et retombe un peu plus loin. */
  const onRun = (r, q, type, fly) => {
    const A = place[r], D0 = s.d ? { ...f.to.d[r] } : null, L = dist(A, q), land = L > 1 ? P(q.x + (q.x - A.x) / L * 9, Math.max(36, q.y + (q.y - A.y) / L * 9)) : q; arr.push(moveHTML(A, q, 0, 'dribble', 'mine')); shotArr(q);
    act({ ms: Math.max(760, L * 8.5), run: u => { s.pos[r] = lerp(A, q, run(u)); guard(r, A, q, u, D0); s.ball = ballSpot(s.pos[r]); } });
    cues.push({ type, by: r, to: 'rim', at: now, fly }); const B0 = ballSpot(q);
    act({ ms: fly, shot: true, run: u => { s.pos[r] = lerp(q, land, Math.min(1, u * 1.2)); s.ball = lerp(B0, RIM, u); } }); fall();
  };
  const layup = r => onRun(r, rimSpot(place[r]), 'layup', 380);
  if (f.ballAfter !== x.r) pass(f.ballAfter, x.r);
  if (x.t === 'layup') layup(x.r);
  else if (x.t === 'tir') shot(x.r);
  else if (x.t === 'pullup') { move(x.r, toward(place[x.r], RIM, Math.min(52, Math.max(18, dist(place[x.r], RIM) - 70))), 700, 'dribble'); shot(x.r, 'tir', 560); }
  else if (x.t === 'floater') onRun(x.r, toward(place[x.r], RIM, Math.max(12, dist(place[x.r], RIM) - 62)), 'floater', 760);
  else if (x.t === 'hook') { move(x.r, toward(place[x.r], P(200 + side(place[x.r]) * 26, 76), 46), 800, 'dribble'); shot(x.r, 'hook', 600); }
  else {
    const t = x.to;
    if (x.t === 'lob') {   // elle saute pendant que la passe arrive, et marque avant de retomber
      const A = place[x.r], B0 = place[t], q = rimSpot(B0), fly = 820, late = 130; arr.push(moveHTML(B0, q, 0, 'course', ''), passHTML(A, q, '')); shotArr(q);
      const total = 600 + fly, go = u => { s.pos[t] = lerp(B0, q, run(clampN(u, 0, 1))); };
      act({ ms: 600, run: u => { go(u * 600 / (total + late)); s.ball = ballSpot(A); } }); cues.push({ type: 'lob', by: x.r, to: t, at: now, fly });
      act({ ms: fly, high: true, run: u => { go((600 + u * fly) / (total + late)); s.ball = lerp(ballSpot(A), ballSpot(q), u); } });
      act({ ms: late, run: u => { go((total + u * late) / (total + late)); s.ball = ballSpot(s.pos[t]); } }); cues.push({ type: 'layup', by: t, to: 'rim', at: now, fly: 300 });
      act({ ms: 300, shot: true, run: u => { s.ball = lerp(ballSpot(q), RIM, u); } }); fall();
    } else { pass(x.r, t); if (x.t === 'passelay') layup(t); else shot(t, 'tir', 700); }
  }
  return { s, acts, cues, arrows: arr.join('') };
}
/** Joue la finition sur le tableau (et dans les vues 3D, qui regardent le tableau). */
function runFin(f, x, { speed = 1, me = V.role, arrows = true, done = null } = {}) {
  stopAnim();
  const { s, acts, cues, arrows: html } = finActs(f, x);
  let i = 0, t = 0, last = performance.now();
  if (window.Vue3D) window.Vue3D.frame(null);
  setLayer('arrows', arrows ? html : ''); setLayer('ghosts', '');
  const tick = now => {
    if (!$('#sxBoard')) return;
    const a = acts[i]; t = Math.min(1, t + Math.min(100, Math.max(0, now - last)) * speed / a.ms); last = now;
    a.run(t);
    if (window.Vue3D) { const el = a.at + t * a.ms, c = cues.map(q => ({ ...q, left: q.at - el })); window.Vue3D.cue(c); }
    placeTokens({ ...s.pos, d: s.d }, s.ball, { me });
    const b = $('#sxBoard .ball'); if (b) b.setAttribute('r', a.shot || a.high ? 6 + 5 * Math.sin(Math.PI * t) : 6);
    if (t >= 1) { if (a.say) setLayer('top', `<text class="mfloat ok" x="200" y="112">Panier</text>`); i++; t = 0; }
    if (i < acts.length) V.raf = requestAnimationFrame(tick); else { V.raf = 0; if (done) V.tmr = setTimeout(done, 500); }
  };
  V.raf = requestAnimationFrame(tick);
}
/** Boutons des finitions d'une ligne. */
const finButtons = (sys, id, cur) => { const fr = frames(sys, id), f = fr[fr.length - 1]; return `<div class="sx-fins">${finsOf(sys, id).map((x, i) => `<button data-sys="fin-play" data-i="${i}" aria-pressed="${cur === i}"><b>${esc(finText(x, f))}</b>${x.when ? `<small>${esc(x.when)}</small>` : ''}</button>`).join('')}</div>`; };
function setLayer(name, html) { const g = $(`#sxBoard .layer-${name}`); if (g) g.innerHTML = html; if (window.Vue3D) window.Vue3D.touch(); }
/** Tableau avec le choix de la vue (dessus, dans mes yeux, derrière moi, tribune). */
const viewed = (svg, drag = false) => (window.Vue3D ? window.Vue3D.wrap(svg, drag) : svg);
/** Dit à la vue en perspective quel temps se joue : qui passe, qui pose un écran et sur qui. */
let told = { step: null, kinds: null };
function tellView(f, t) {
  if (!window.Vue3D) return;
  if (told.step !== f.step || told.from !== f.from) told = { step: f.step, from: f.from, kinds: Object.fromEntries(ROLES.map(r => [r, moveKind(f, r) === 'ecran' ? describe(f, r).targets.slice(-1)[0] || ROLES.filter(o => o !== r).sort((a, b) => dist(f.to[a], f.to[r]) - dist(f.to[b], f.to[r]))[0] : 0])) };
  window.Vue3D.frame(f, t, told.kinds);
  if (f.passTo) { const [a, b] = flyWin(f); window.Vue3D.cue({ type: f.handoff ? 'main' : 'passe', by: f.ball, to: f.passTo, left: (a - t) * PAS, fly: (b - a) * PAS }); } else window.Vue3D.cue(null);
}
function placeTokens(pos, ball, { me = null, sel = null } = {}) {
  $$('#sxBoard .tok').forEach(el => {
    const r = +el.dataset.r;
    el.setAttribute('transform', `translate(${n1(pos[r].x)} ${n1(pos[r].y)})`);
    el.classList.toggle('me', r === me);
    el.classList.toggle('sel', r === sel);
    el.classList.toggle('sw', V.view === 'edit' && !!base() && inSwap(base(), r));
    const t = el.querySelector('.pname'), n = nameOf(r);
    if (t.textContent !== n) t.textContent = n;
    t.setAttribute('y', pos[r].y > 272 ? -20 : 26);   // près du bas du tableau, le nom passe au-dessus
  });
  $$('#sxBoard .dtok').forEach(el => {
    const d = pos.d && (V.showDef || V.forceDef) ? pos.d[+el.dataset.d] : null;
    el.style.display = d ? '' : 'none';
    if (d) el.setAttribute('transform', `translate(${n1(d.x)} ${n1(d.y)})`);
  });
  const b = $('#sxBoard .ball');
  b.setAttribute('cx', n1(ball.x)); b.setAttribute('cy', n1(ball.y));
  if (window.Vue3D && V.view !== 'edit') window.Vue3D.update({ ...pos, d: V.showDef || V.forceDef ? pos.d : null }, ball, me || V.role, Object.fromEntries(ROLES.map(r => [r, nameOf(r)])));
}
function eventPoint(e) {
  const svg = $('#sxBoard'), m = svg.getScreenCTM();
  const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse());
  return P(p.x, p.y);
}
const LEGEND = `<div class="sx-legend" aria-hidden="true">
  <span><svg viewBox="0 0 34 12"><path d="M1 6H31M26 2l5 4-5 4"/></svg>course</span>
  <span><svg viewBox="0 0 34 12"><path d="M1 6l4-4 5 8 5-8 5 8 5-8 3 4h4"/></svg>dribble</span>
  <span><svg viewBox="0 0 34 12"><path d="M1 6H31M26 2l5 4-5 4" stroke-dasharray="4 4"/></svg>passe</span>
  <span><svg viewBox="0 0 34 12"><path d="M1 6H30M30 1v10"/></svg>écran</span></div>`;
/** Sous le tableau : montrer ou masquer les noms. */
const namesLink = () => (V.view !== 'team' && V.view !== 'list' && current() && current().start.def ? `<button class="link sx-names" data-sys="show-def">${V.showDef ? 'Masquer' : 'Afficher'} la défense</button>` : '') + (ROLES.some(playerAt) ? `<button class="link sx-names" data-sys="names">${team.montrer ? 'Masquer' : 'Afficher'} les noms</button>` : '');

/* -------------------------------------------------------------------------
   Vue courante
   ------------------------------------------------------------------------- */
const V = { view: 'list', id: null, role: 5, k: 0, tool: 'move', sel: null, undo: [], raf: 0, film: null, place: null, quiz: null, drag: null, textSnap: false, line: MAIN, pick: { film: 'ask', place: 'random' }, showAlt: true, showDef: true, forceDef: false, full: false, newPostes: [], perm: null, swapPick: 'random', side: 'normal', mir: false };
const base = () => systems.find(s => s.id === V.id);
/** Système affiché : tel quel dans l'éditeur, avec le tirage des postes en révision. */
const current = () => { let s = base(); if (!s || !REVIEW[V.view]) return s; if (V.perm) s = permute(s, V.perm); if (V.mir) s = mirror(s); return named(s); };
/** Côté joué : normal, miroir, ou tiré au sort à chaque lancement. */
const drawSide = () => { V.mir = V.side === 'miroir' || (V.side === 'hasard' && Math.random() < 0.5); };
function stopAnim() { V.full = false; cancelAnimationFrame(V.raf); clearTimeout(V.tmr); V.raf = 0; if (V.film) V.film.playing = false; }
/** Joue un temps (0 → 1) puis appelle done. */
function animateStep(f, { speed = 1, opts = {}, from = 0, onTick = null, done = null }) {
  stopAnim();
  let t = from, last = performance.now();
  const tick = now => {
    t = Math.min(1, t + Math.min(100, Math.max(0, now - last)) / 1900 * speed); last = now;
    const s = frameAt(f, t);
    tellView(f, t);
    placeTokens(s.pos, s.ball, opts);
    if (onTick) onTick(t);
    if (t < 1) V.raf = requestAnimationFrame(tick); else { V.raf = 0; if (done) done(); }
  };
  V.raf = requestAnimationFrame(tick);
}
function go(view, extra = {}) {
  stopAnim();
  Object.assign(V, { view, drag: null }, extra);
  render();
  window.scrollTo({ top: 0 });
}
function render() {
  const root = $('#sysRoot');
  if (V.view !== 'list' && V.view !== 'team' && !current()) V.view = 'list';
  root.innerHTML = (saveFailed ? '<p class="sx-warn"><b>Enregistrement impossible sur cet appareil</b> (navigation privée ou mémoire pleine). Exporte tes systèmes avant de fermer la page.</p>' : '') + VIEWS[V.view].html();
  if (VIEWS[V.view].after) VIEWS[V.view].after();
}
const rolePicker = title => `<div class="sx-rolebox"><p class="small"><b>${title}</b> · ${roleTitle(V.role)}</p><div class="sx-roles" role="group" aria-label="${title}">
  ${ROLES.map(r => `<button data-sys="role" data-v="${r}" aria-pressed="${V.role === r}" aria-label="Poste ${r}, ${ROLE_NAME[r]}">${r}${nameOf(r) ? `<small>${nameOf(r)}</small>` : ''}</button>`).join('')}</div></div>`;

/* ---------- Liste ---------- */
function listHTML() {
  const cards = systems.slice().sort((a, b) => b.updatedAt - a.updatedAt).map(s => `<article class="sx-item">${thumb(s)}
    <div><h3>${esc(s.name)}</h3><p class="small muted">${s.steps.length} temps${s.options.length ? ` · ${s.options.length} option${s.options.length > 1 ? 's' : ''}` : ''}</p><p class="small">${progressText(s)}</p></div>
    <div class="btn-row"><button class="btn primary" data-sys="review" data-id="${s.id}" ${s.steps.length ? '' : 'disabled hidden'}>Réviser</button><button class="btn" data-sys="edit" data-id="${s.id}">Modifier</button><button class="btn ghost" data-sys="menu" data-id="${s.id}" aria-label="Plus d’actions pour ${esc(s.name)}">Plus…</button></div></article>`).join('');
  return `${modeNav('sys')}
    <div class="sx-head"><h2 id="sysTitle">Mes systèmes</h2></div>
    ${rolePicker('Mon poste')}
    <div class="btn-row"><button class="btn primary" data-sys="new">Créer un système</button><button class="btn" data-sys="team">Mon effectif${team.joueuses.length ? ` (${team.joueuses.length})` : ''}</button></div>
    ${systems.length ? `<div class="sx-list">${cards}</div>` : `<div class="sx-empty" style="margin-top:16px"><p><b>Aucun système pour l’instant.</b></p><p>Place les cinq joueuses, ajoute des temps, déplace-les au doigt : l’appli en fait une animation et des exercices de révision pour ton poste.</p><button class="link" data-sys="example" style="padding-left:0">Voir un exemple tout fait</button></div>`}
    <div class="sx-filebox"><div class="btn-row"><button class="btn" data-sys="save-file">Enregistrer</button><button class="btn" data-sys="import">Charger un fichier</button></div>
      <p class="small" id="sxFile" aria-live="polite">${fileStatusText()}</p></div>
    ${systems.length ? '<div class="sx-tools"><button class="link" data-sys="example" style="padding-left:0">Ajouter l’exemple</button></div>' : ''}`;
}

/* ---------- Effectif ---------- */
function teamHTML() {
  const byRole = r => team.joueuses.filter(j => j.postes.includes(r));
  const rows = ROLES.map(r => {
    const opts = byRole(r).concat(team.joueuses.filter(j => !j.postes.includes(r)));
    const cur = team.terrain[r] || '';
    return `<tr><td class="col"><input type="color" data-team="couleur" data-r="${r}" value="${team.couleurs[r]}" aria-label="Couleur du poste ${r}"></td><th scope="row" data-r="${r}"><b>${r}</b> ${ROLE_NAME[r]}</th>
      <td><select data-team="terrain" data-r="${r}" aria-label="Sur le terrain au poste ${r}"><option value="">—</option>${opts.map(j => `<option value="${j.id}" ${j.id === cur ? 'selected' : ''}>${j.nom}${j.postes.includes(r) ? '' : ' (autre poste)'}</option>`).join('')}</select></td>
      <td class="others">${byRole(r).filter(j => j.id !== cur).map(j => `<button class="sx-sub" data-sys="team-on" data-r="${r}" data-id="${j.id}" title="Mettre ${j.nom} sur le terrain">${j.nom}</button>`).join('') || '<span class="muted">—</span>'}</td></tr>`;
  }).join('');
  const list = team.joueuses.map(j => `<li><input data-team="nom" data-id="${j.id}" maxlength="16" value="${j.nom}" aria-label="Nom de la joueuse" autocomplete="off">
      <div class="sx-postes" role="group" aria-label="Postes de ${j.nom}">${ROLES.map(r => `<button data-sys="team-poste" data-id="${j.id}" data-r="${r}" aria-pressed="${j.postes.includes(r)}" title="${ROLE_NAME[r]}">${r}</button>`).join('')}</div>
      <div class="sx-skills">${Object.entries(SKILLS).map(([k, l]) => `<label>${l}<select data-team="skill" data-id="${j.id}" data-k="${k}">${[1, 2, 3, 4, 5].map(v => `<option value="${v}" ${j[k] === v ? 'selected' : ''}>${v}</option>`).join('')}</select></label>`).join('')}</div>
      <button class="link" data-sys="team-del" data-id="${j.id}" aria-label="Retirer ${j.nom}">Retirer</button></li>`).join('');
  return `<button class="link sx-back" data-sys="list">← Mes systèmes</button>
    <div class="sx-head"><h2 id="sysTitle">Mon effectif</h2></div>
    <div class="sx-teamgrid"><div class="card"><h3>Sur le terrain</h3><p class="small muted">Les noms s’affichent dans tes systèmes, les couleurs aussi dans le jeu. Clique sur une pastille pour changer la couleur d’un poste.</p>
      <table class="sx-team"><thead><tr><th scope="col"><span class="sr">Couleur</span></th><th scope="col">Poste</th><th scope="col">Joueuse</th><th scope="col">Remplaçantes</th></tr></thead><tbody>${rows}</tbody></table>${namesLink()}<button class="link sx-names" data-sys="colors">${team.colorer ? 'Masquer' : 'Afficher'} les couleurs</button>${team.colorer ? '<button class="link sx-names" data-sys="colors-reset">Couleurs d’origine</button>' : ''}</div>
    <div class="card"><h3>Joueuses</h3>
      <form id="sxTeamForm" class="sx-addplayer"><input id="sxPlayer" maxlength="16" placeholder="Prénom" aria-label="Prénom de la nouvelle joueuse" autocomplete="off">
        <div class="sx-postes" role="group" aria-label="Postes de la nouvelle joueuse">${ROLES.map(r => `<button type="button" data-sys="new-poste" data-r="${r}" aria-pressed="${V.newPostes.includes(r)}" title="${ROLE_NAME[r]}">${r}</button>`).join('')}</div>
        <button class="btn primary" type="submit" ${team.joueuses.length >= TEAM_MAX ? 'disabled' : ''}>Ajouter</button></form>
      <p class="small muted">Choisis un ou plusieurs postes : ${ROLES.map(r => `${r} ${ROLE_NAME[r]}`).join(', ')}. Tir, cercle et passe vont de 1 à 5 : ils comptent en match.</p>
      ${list ? `<ul class="sx-players">${list}</ul>` : '<p>Ajoute ta première joueuse : elle prend sa place sur le terrain si le poste est libre.</p>'}</div></div>
    <p class="small muted" id="sxFile" aria-live="polite">${fileStatusText()}</p>`;
}
/** Enregistre un changement d'effectif. */
function changeTeam(fn, redraw = true) {
  fn(team); team.updatedAt = Date.now();
  applyColors();
  store.set(KEY_TEAM, team); save();
  if (redraw) render();
}
/** Met une joueuse sur le terrain : elle quitte l'autre poste où elle était. */
function putOn(t, r, id) {
  ROLES.forEach(x => { if (t.terrain[x] === id) delete t.terrain[x]; });
  if (id) t.terrain[r] = id; else delete t.terrain[r];
}
function addPlayer() {
  const nom = cleanName($('#sxPlayer').value);
  if (!nom || team.joueuses.length >= TEAM_MAX) { $('#sxPlayer').focus(); return; }
  changeTeam(t => {
    const j = { id: 'j' + uid(), nom, postes: V.newPostes.slice().sort(), tir: 3, cercle: 3, passe: 3 };
    t.joueuses.push(j);
    const free = j.postes.find(r => !t.terrain[r]);
    if (free) t.terrain[free] = j.id;
  }, false);
  V.newPostes = [];
  render();
  $('#sxPlayer').focus();
}

/* -------------------------------------------------------------------------
   5. ÉDITEUR — V.k = 0 : placement de départ ; V.k = n : temps n
   ------------------------------------------------------------------------- */
const editPath = () => path(current(), V.line);
const editFrame = () => (V.k > 0 ? frames(current(), V.line)[V.k - 1] : null);
function snapshot() { V.undo.push(JSON.stringify(current())); if (V.undo.length > 50) V.undo.shift(); }
function touch() { current().updatedAt = Date.now(); save(); }
function mutate(fn) { snapshot(); fn(current()); touch(); render(); }
function undo() {
  const prev = V.undo.pop();
  if (!prev) return;
  const i = systems.findIndex(s => s.id === V.id);
  systems[i] = JSON.parse(prev);
  if (!hasLine(systems[i], V.line)) V.line = MAIN;
  V.k = Math.min(V.k, editPath().length);
  V.sel = null;
  touch(); render();
}
const TOOLS = { move: 'Déplacer', screen: 'Écran', pass: 'Passe' };
const toolsOf = sys => (sys.start.def ? { ...TOOLS, def: 'Défense' } : TOOLS);
function editHint() {
  if (V.k === 0) return `Glisse chaque joueuse${current().start.def ? ' et chaque défenseuse (X)' : ''} à sa place de départ. Touche une joueuse pour lui donner le ballon.`;
  const f = editFrame();
  if (V.tool === 'def') return 'Glisse une défenseuse (X) : en retard, en aide, en prise à deux… Les autres suivent leur joueuse. Touche une défenseuse déplacée pour annuler.';
  if (V.tool === 'pass') return f.passTo ? `${f.handoff ? 'Main à main' : 'Passe'} ${ofWho(f.ball)} ${toWho(f.passTo)}. Touche encore ${who(f.passTo)} pour annuler.` : `${cap(who(f.ball))} a le ballon. Touche la joueuse qui le reçoit.`;
  if (V.tool === 'screen') return 'Glisse une joueuse jusqu’à l’endroit où elle pose l’écran.';
  return `Glisse une joueuse jusqu’à son arrivée. ${cap(who(f.ball))} a le ballon : son déplacement est un dribble${f.passTo && !f.handoff ? ', sauf ici car il passe' : ''}.`;
}
function selHTML() {
  if (!V.sel) return V.k > 0 ? '<p class="small muted">Touche une joueuse pour lui écrire une consigne ou effacer son déplacement.</p>' : '';
  const r = V.sel, sys = current();
  if (V.k === 0) return `<div class="sx-sel"><h3>${roleTitle(r)}</h3>${sys.start.ball === r ? '<p>A le ballon au départ.</p>' : '<button class="btn" data-sys="give">Lui donner le ballon</button>'}</div>`;
  const f = editFrame(), m = f.step.moves[r];
  return `<div class="sx-sel"><h3>${roleTitle(r)}</h3><p>${cap(describe(f, r).text)}.</p>
    <div class="sx-field"><label for="sxCue">Consigne pour ${who(r)}</label><input id="sxCue" data-text="cue" maxlength="${LIMITS.cue}" value="${esc(f.step.cues[r] || '')}" placeholder="Ex. : pieds larges, main cible haute" autocomplete="off"></div>
    ${m ? '<p class="small muted">Tire le rond blanc au milieu du trait pour le courber.</p><button class="link" data-sys="clear-move">Effacer son déplacement</button>' : ''}</div>`;
}
/** Onglets des lignes : jeu principal et options, chacune avec sa couleur et sa condition. */
function linesHTML(active, extra = null) {
  const sys = current();
  const btn = (id, label, when, color) => `<button data-sys="line" data-v="${id}" aria-pressed="${active === id}" ${color ? `style="--c:${color}"` : ''}><i></i><span><b>${label}</b>${when ? `<small data-when="${id}">${esc(when)}</small>` : ''}</span></button>`;
  return `<div class="sx-lines" role="group" aria-label="Suites possibles">${extra ? btn(extra[0], extra[1], '', null) : ''}${lineIds(sys).map(id => btn(id, lineName(sys, id), id === MAIN ? '' : option(sys, id).when || 'condition à écrire', lineColor(sys, id))).join('')}</div>`;
}
function optionHTML() {
  const sys = current(), i = V.k - 1, own = ownerAt(sys, V.line, i), choices = choicesAt(sys, V.line, i), other = choices.find(c => c.isElse && c.line === own);
  let out = '';
  if (own !== MAIN) {
    const o = option(sys, own);
    out += `<div class="sx-opt" style="--c:${COLORS[o.color]}"><h3>${lineName(sys, own)} · à partir du temps ${o.at + 1}</h3>
      <div class="sx-field"><label for="sxWhen">On la joue si…</label><input id="sxWhen" data-text="when" data-line="${own}" maxlength="${LIMITS.when}" value="${esc(o.when)}" placeholder="Ex. : le défenseur est en retard" autocomplete="off"></div>
      <div class="sx-swatches" role="group" aria-label="Couleur">${COLORS.map((c, k) => `<button data-sys="color" data-id="${own}" data-v="${k}" style="--c:${c}" aria-pressed="${o.color === k}" aria-label="Couleur ${k + 1}"></button>`).join('')}</div>
      <button class="link" data-sys="del-option" data-id="${own}">Supprimer cette option</button></div>`;
  } else if (V.line !== MAIN) out += '<p class="small muted">Temps commun : le modifier change aussi le jeu principal.</p>';
  if (other) out += `<div class="sx-opt"${other.color ? ` style="--c:${other.color}"` : ''}><h3>Sinon · ${lineName(sys, own)}</h3><div class="sx-field"><label for="sxSinon">On joue ce temps ${V.k} si…</label><input id="sxSinon" data-text="sinon" maxlength="${LIMITS.when}" value="${esc(editFrame().step.sinon || '')}" placeholder="Sinon (aucune des options)" autocomplete="off"></div></div>`;
  if (choices.length > 1) out += `<button class="link sx-alt" data-sys="toggle-alt">${V.showAlt ? 'Masquer' : 'Afficher'} les autres suites sur le tableau</button>`;
  return out;
}
/** Éditeur : les finitions de la ligne affichée. */
function finEditHTML(sys, f) {
  const list = finsOf(sys, V.line), own = !!(sys.fins && sys.fins[V.line]), opt = (v, l, sel) => `<option value="${v}" ${sel ? 'selected' : ''}>${l}</option>`, roles = (cur, not) => ROLES.filter(r => r !== not).map(r => opt(r, cap(who(r)), r === cur)).join('');
  return `<div class="sx-finbox"><h3>Finitions possibles${V.line === MAIN ? '' : ` · ${lineName(sys, V.line)}`}</h3>
    <p class="small muted">${own ? 'Ta liste. La première est jouée à la fin du film.' : 'Proposées automatiquement. Change-les, ajoute ou enlève : ta liste les remplace.'}</p>
    ${list.map((x, i) => `<div class="sx-finrow"><div class="r1"><select data-fin="t" data-i="${i}" aria-label="Type de finition">${Object.entries(FIN_TYPES).map(([k, [l]]) => opt(k, l, k === x.t)).join('')}</select><select data-fin="r" data-i="${i}" aria-label="Joueuse">${roles(x.r)}</select>${FIN_PASS(x.t) ? `<span class="small">pour</span><select data-fin="to" data-i="${i}" aria-label="Receveuse">${roles(x.to, x.r)}</select>` : ''}</div>
      <div class="r2"><input data-text="finwhen" data-i="${i}" maxlength="${LIMITS.when}" value="${esc(x.when || '')}" placeholder="Quand ? Ex. : la grande recule" aria-label="Quand la jouer" autocomplete="off"><button class="btn" data-sys="fin-try" data-i="${i}">Voir</button><button class="btn" data-sys="fin-del" data-i="${i}" aria-label="Enlever">✕</button></div></div>`).join('') || '<p class="small">Aucune finition.</p>'}
    ${list.length < FIN_MAX ? '<button class="btn" data-sys="fin-add">+ Ajouter une finition</button>' : ''}</div>`;
}
/** La liste devient la tienne dès que tu y touches. */
function ownFins(s) { if (!s.fins) s.fins = {}; if (!s.fins[V.line]) s.fins[V.line] = finsOf(s, V.line).map(x => ({ ...x })); return s.fins[V.line]; }
function editHTML() {
  const sys = current(), f = editFrame(), steps = editPath();
  const chips = [`<button data-sys="step" data-k="0" aria-pressed="${V.k === 0}">Départ</button>`]
    .concat(steps.map((_, i) => { const c = lineColor(sys, ownerAt(sys, V.line, i)), fork = choicesAt(sys, V.line, i).length > 1;
      return `<button data-sys="step" data-k="${i + 1}" aria-pressed="${V.k === i + 1}" aria-label="Temps ${i + 1}${fork ? ', avec options' : ''}" ${c ? `class="own" style="--c:${c}"` : ''}>${i + 1}${fork ? '<sup>⋔</sup>' : ''}</button>`; }))
    .concat(steps.length < LIMITS.steps ? '<button class="add" data-sys="add-step" aria-label="Ajouter un temps">+ temps</button>' : []);
  return `<button class="link sx-back" data-sys="list">← Mes systèmes</button>
    <div class="sx-head"><h2 id="sysTitle">${esc(sys.name)}</h2><button class="link" data-sys="rename" data-id="${sys.id}">Renommer</button></div>
    ${sys.options.length ? linesHTML(V.line) : ''}
    <div class="sx-grid"><div>
      <div class="sx-steps" role="group" aria-label="Temps du système">${chips.join('')}</div>
      ${boardHTML(true, 'Tableau : glisse les joueuses. Au clavier : 1 à 5 pour choisir, flèches pour déplacer.')}${LEGEND}${namesLink()}</div>
    <div class="sx-panel">
      <button class="btn sx-swapbtn" data-sys="swaps">⇄ Postes interchangeables${swapsOf(sys).length ? ` : ${swapsOf(sys).map(g => g.join(' ⇄ ')).join(', ')}` : ''}</button>
      ${sys.start.def ? '' : '<button class="btn sx-adddef" data-sys="defense"><b>✕</b> Ajouter la défense</button>'}
      ${V.k > 0 ? `<div class="seg" role="group" aria-label="Outil" style="grid-template-columns:repeat(${Object.keys(toolsOf(sys)).length},minmax(0,1fr))">${Object.entries(toolsOf(sys)).map(([k, l]) => `<button data-sys="tool" data-v="${k}" aria-pressed="${V.tool === k}">${l}</button>`).join('')}</div>` : ''}
      <p class="sx-hint" id="sxHint">${editHint()}</p>
      ${steps.length ? `<div class="sx-btns"><button class="btn" data-sys="preview-all" id="sxFull">Voir depuis le début</button>${V.k > 0 ? '<button class="btn" data-sys="preview">Voir ce temps</button>' : ''}</div>` : ''}
      ${f ? optionHTML() : ''}
      ${selHTML()}
      ${f && V.k === steps.length ? finEditHTML(sys, f) : f ? '<p class="small muted">Les finitions se règlent sur le dernier temps.</p>' : ''}
      ${f ? `<div class="sx-field"><label for="sxNote">Ce qui se passe au temps ${V.k}</label><textarea id="sxNote" data-text="note" maxlength="${LIMITS.note}" placeholder="Ex. : la pivot monte poser l’écran">${esc(f.step.note)}</textarea></div>` : ''}
      <div class="sx-btns">
        ${V.k > 0 && sys.options.length < LIMITS.options ? `<button class="btn" data-sys="add-option">+ Option au temps ${V.k}</button>` : ''}
        ${sys.start.def ? '<button class="btn" data-sys="defense">Retirer la défense</button>' : ''}
        <button class="btn" data-sys="undo" ${V.undo.length ? '' : 'disabled'}>Annuler</button>
        ${V.k > 0 ? '<button class="btn" data-sys="del-step">Supprimer ce temps</button>' : ''}
        <button class="btn" data-sys="save-file">Enregistrer</button>
        <button class="btn primary" data-sys="${sys.steps.length ? 'review' : 'add-step'}" data-id="${sys.id}">${sys.steps.length ? 'Réviser' : 'Temps 1'}</button></div>
      <p class="small muted" id="sxFile" aria-live="polite">${fileStatusText()}</p>
    </div></div>`;
}
function drawEdit() {
  const f = editFrame(), sys = current();
  const pos = f ? f.from : { ...sys.start.pos, d: sys.start.def || null }, ball = f ? f.ball : sys.start.ball;
  placeTokens(pos, ballSpot(pos[ball]), { sel: V.sel });
  let arrows = '';
  if (f) {
    const i = V.k - 1, own = ownerAt(sys, V.line, i);
    if (V.showAlt) choicesAt(sys, V.line, i).filter(c => c.line !== own).forEach(c => { arrows += arrowsHTML(frames(sys, c.line)[i], { color: c.color, alt: true }); });
    arrows += arrowsHTML(f, { me: V.sel, color: lineColor(sys, own) });
  }
  setLayer('arrows', arrows);
  setLayer('ghosts', f ? ghostsHTML(f) : '');
  const m = f && V.sel && f.step.moves[V.sel];
  if (m) { const h = curveAt(f.from[V.sel], f.to[V.sel], m.bend, 0.5); setLayer('top', `<circle class="handle" cx="${n1(h.x)}" cy="${n1(h.y)}" r="7"/>`); } else setLayer('top', '');
}
/** Joue toute la ligne affichée, du départ à la fin, sans quitter l'éditeur. */
function playFull(i = 0) {
  const sys = current(), fr = frames(sys, V.line), f = fr[i];
  if (!f) { V.tmr = setTimeout(endFull, 900); return; }
  const c = choiceFor(sys, V.line, i);
  placeTokens(f.from, ballSpot(f.from[f.ball]));
  setLayer('arrows', arrowsHTML(f, { color: lineColor(sys, ownerAt(sys, V.line, i)) })); setLayer('ghosts', ''); setLayer('top', '');
  $('#sxHint').textContent = `Temps ${i + 1} / ${fr.length}${c ? ` — ${whenText(c)}` : ''}${f.step.note ? ` : ${f.step.note}` : ''}`;
  $$('.sx-steps button').forEach(b => b.classList.toggle('playing', b.dataset.k === String(i + 1)));
  clearTimeout(V.tmr);
  V.full = true; $('#sxFull').textContent = 'Arrêter';
  V.tmr = setTimeout(() => { animateStep(f, { done: () => playFull(i + 1) }); V.full = true; }, i ? 450 : 250);
}
function endFull() {
  stopAnim();
  if (V.view !== 'edit' || !$('#sxBoard')) return;
  const b = $('#sxFull'); if (b) b.textContent = 'Voir depuis le début';
  $('#sxHint').textContent = editHint();
  $$('.sx-steps button').forEach(x => x.classList.remove('playing'));
  drawEdit();
}
function addOption() {
  const sys = current(), i = V.k - 1, parent = branchLine(sys, V.line, i), id = 'o' + uid();
  const used = optionsOf(sys).map(o => o.color), free = COLORS.findIndex((_, k) => !used.includes(k));
  V.sel = null; V.tool = 'move';
  mutate(x => {
    x.options.push({ id, parent, at: i, color: free >= 0 ? free : x.options.length % COLORS.length, when: '', steps: [newStep()] });
    V.line = id;
  });
  const inp = $('#sxWhen'); if (inp) inp.focus();
}
/** Supprime une option et toutes celles qui en partent. */
function removeOption(sys, id) {
  optionsOf(sys).filter(o => o.parent === id).forEach(o => removeOption(sys, o.id));
  sys.options = sys.options.filter(o => o.id !== id);
  if (sys.fins) delete sys.fins[id];
}
/** Supprime le temps i de la ligne affichée, en recalant les options qui partent plus loin. */
function removeStep(sys, i) {
  const own = ownerAt(sys, V.line, i), steps = ownSteps(sys, own), j = i - baseOf(sys, own), gone = steps.splice(j, 1)[0];
  if (gone.sinon && steps[j] && !steps[j].sinon) steps[j].sinon = gone.sinon;
  const shift = id => optionsOf(sys).filter(o => o.parent === id && o.at > i).forEach(o => { o.at--; shift(o.id); });
  shift(own);
  if (own !== MAIN && !steps.length) {
    const up = option(sys, own).parent;
    removeOption(sys, own);
    if (!hasLine(sys, V.line)) V.line = up;
  }
  // Une option qui part maintenant du même temps que sa ligne parente devient sa sœur
  sys.options.forEach(o => { while (o.parent !== MAIN && option(sys, o.parent).at >= o.at) o.parent = option(sys, o.parent).parent; });
  V.k = Math.min(V.k, path(sys, V.line).length);
}
/** Ce qu'on attrape : poignée de courbe, arrivée (ghost) ou joueuse. */
function pick(p) {
  const f = editFrame(), c = [], sys = current();
  if (sys.start.def && (V.k === 0 || V.tool === 'def')) ROLES.forEach(r => {
    c.push({ type: 'def', r, d: dist(p, f ? f.from.d[r] : sys.start.def[r]) });
    if (f && f.step.dmoves[r]) c.push({ type: 'def', r, d: dist(p, f.to.d[r]) });
  });
  if (V.k > 0 && V.tool === 'def') { const best = c.sort((a, b) => a.d - b.d)[0]; return best && best.d <= 30 ? best : null; }
  if (f && V.sel && f.step.moves[V.sel] && V.tool !== 'pass') c.push({ type: 'bend', r: V.sel, d: dist(p, curveAt(f.from[V.sel], f.to[V.sel], f.step.moves[V.sel].bend, 0.5)) + 6 });
  ROLES.forEach(r => {
    c.push({ type: 'token', r, d: dist(p, f ? f.from[r] : sys.start.pos[r]) });
    if (f && f.step.moves[r]) c.push({ type: 'ghost', r, d: dist(p, f.to[r]) });
  });
  const best = c.sort((a, b) => a.d - b.d)[0];
  return best.d <= 30 ? best : null;
}
function afterEdit() {
  drawEdit();
  const strip = $('.sx-steps'), on = strip.querySelector('[aria-pressed="true"]');
  strip.scrollLeft = on.offsetLeft - strip.offsetLeft - strip.clientWidth / 2 + on.offsetWidth / 2;   // le temps choisi reste visible
  const svg = $('#sxBoard');
  svg.addEventListener('pointerdown', e => {
    if (V.drag || (e.button !== undefined && e.button > 0)) return;
    if (V.full) endFull(); else { stopAnim(); drawEdit(); }
    const p = eventPoint(e), hit = pick(p);
    if (!hit) { if (V.sel) { V.sel = null; render(); } return; }
    e.preventDefault();
    if (document.activeElement && document.activeElement.matches('[data-text]')) document.activeElement.blur();
    svg.setPointerCapture(e.pointerId);
    V.drag = { ...hit, id: e.pointerId, p0: p, moved: false, before: JSON.stringify(current()) };
  });
  svg.addEventListener('pointermove', e => {
    const D = V.drag;
    if (!D || D.id !== e.pointerId) return;
    const p = eventPoint(e);
    if (!D.moved && dist(p, D.p0) < 7) return;
    if (V.k > 0 && V.tool === 'pass') return;
    D.moved = true;
    dragTo(D, p);
    drawEdit();
  });
  svg.addEventListener('pointerup', e => {
    const D = V.drag;
    if (!D || D.id !== e.pointerId) return;
    V.drag = null;
    if (V.k > 0 && V.tool === 'pass') { const hit = pick(eventPoint(e)); if (hit) setPass(hit.r); return; }
    if (D.type === 'def') {
      const f = editFrame();
      if (!D.moved && f && f.step.dmoves[D.r]) { V.undo.push(D.before); delete f.step.dmoves[D.r]; touch(); }
      else if (D.moved) { V.undo.push(D.before); if (V.undo.length > 50) V.undo.shift(); touch(); }
      render();
      return;
    }
    V.sel = D.r;
    if (D.moved) {
      dropTiny(D.r);
      V.undo.push(D.before); if (V.undo.length > 50) V.undo.shift();
      touch();
    }
    render();
  });
  svg.addEventListener('pointercancel', e => {
    if (!V.drag || V.drag.id !== e.pointerId) return;
    systems[systems.findIndex(s => s.id === V.id)] = JSON.parse(V.drag.before);
    V.drag = null; render();
  });
  svg.addEventListener('keydown', e => {
    if (/^[1-5]$/.test(e.key)) { V.sel = +e.key; if (V.k > 0 && V.tool === 'pass') setPass(V.sel); else render(); $('#sxBoard').focus(); e.preventDefault(); return; }
    const d = { ArrowUp: [0, -8], ArrowDown: [0, 8], ArrowLeft: [-8, 0], ArrowRight: [8, 0] }[e.key];
    if (!d || !V.sel) return;
    e.preventDefault();
    const f = editFrame(), base = f ? f.to[V.sel] : current().start.pos[V.sel];
    mutate(() => dragTo({ type: 'ghost', r: V.sel }, P(base.x + d[0], base.y + d[1])));
    $('#sxBoard').focus();
  });
}
function dragTo(D, p) {
  const sys = current(), q = inBounds(p);
  if (D.type === 'def') { if (V.k === 0) sys.start.def[D.r] = q; else editFrame().step.dmoves[D.r] = { x: q.x, y: q.y }; return; }
  if (V.k === 0) {   // la défenseuse accompagne sa joueuse dans son placement
    const rel = sys.start.def ? relTo(sys.start.pos[D.r], sys.start.def[D.r]) : null;
    sys.start.pos[D.r] = q;
    if (rel) sys.start.def[D.r] = fromRel(q, rel);
    return;
  }
  const f = editFrame(), moves = f.step.moves, m = moves[D.r];
  if (D.type === 'bend') {
    m.bend = bendFrom(f.from[D.r], f.to[D.r], p);
    return;
  }
  // Tirer l'arrivée garde la nature du trait ; tirer la joueuse applique l'outil choisi
  const screen = D.type === 'ghost' && m ? m.screen : V.tool === 'screen';
  moves[D.r] = { x: q.x, y: q.y, bend: m ? m.bend : 0, screen };
}
function dropTiny(r) {
  if (V.k === 0) return;
  const f = editFrame();
  if (f.step.moves[r] && dist(f.from[r], f.to[r]) < MIN_MOVE) delete f.step.moves[r];
}
function setPass(r) {
  const f = editFrame();
  if (r === f.ball) { render(); return; }
  V.sel = null;
  mutate(() => { const st = editPath()[V.k - 1]; st.pass = st.pass === r ? null : r; });
}

/* -------------------------------------------------------------------------
   6. RÉVISION
   ------------------------------------------------------------------------- */
const REVIEW = { film: 'Film', place: 'Mon poste', play: 'Jouer', quiz: 'Quiz' };
function reviewTop(active) {
  const sys = current();
  return `<button class="link sx-back" data-sys="list">← Mes systèmes</button>
    <div class="sx-top"><div class="sx-head"><h2 id="sysTitle">${esc(sys.name)}</h2><button class="link" data-sys="edit" data-id="${sys.id}">Modifier</button></div>
    <div class="seg" role="group" aria-label="Mode de révision" style="margin-bottom:12px;grid-template-columns:repeat(4,minmax(0,1fr))">${Object.entries(REVIEW).map(([k, l]) => `<button data-sys="mode" data-v="${k}" aria-pressed="${active === k}">${l}</button>`).join('')}</div>${rolePicker('Mon poste')}${swapsOf(sys).length ? `<p class="sx-swapline"><b>Postes interchangeables :</b> ${V.swapPick === 'base' ? 'placement d’origine.' : V.perm ? permLabel(V.perm) : 'cette fois, chacune à sa place.'} <button class="link" data-sys="swap-again">Autre tirage</button><button class="link" data-sys="swap-base">${V.swapPick === 'base' ? 'Tirer au sort' : 'Placement d’origine'}</button></p>` : ''}<div class="sx-side"><span class="small"><b>Côté joué</b>${V.side === 'hasard' ? ` · cette fois : ${V.mir ? 'miroir' : 'normal'}` : ''}</span><div class="seg" role="group" aria-label="Côté joué" style="grid-template-columns:repeat(3,minmax(0,1fr))">${[['normal', 'Normal'], ['miroir', 'Miroir'], ['hasard', 'Au hasard']].map(([k, l]) => `<button data-sys="side" data-v="${k}" aria-pressed="${V.side === k}">${l}</button>`).join('')}</div></div></div>`;
}
function openReview(id, view = 'film') {
  if (V.id !== id) V.pick = { film: 'ask', place: 'random' };
  V.id = id;
  if (!base().steps.length) return;
  V.perm = V.swapPick === 'base' ? null : drawPerm(base());
  drawSide();
  V.view = view;
  const sys = current();
  ['film', 'place'].forEach(m => { if (!['ask', 'random'].includes(V.pick[m]) && !hasLine(sys, V.pick[m])) V.pick[m] = m === 'film' ? 'ask' : 'random'; });
  V.film = { k: 0, t: 0, playing: false, speed: V.film ? V.film.speed : 1, line: V.pick.film === 'ask' ? MAIN : V.pick.film, asked: -1 };
  const all = lineIds(sys), others = all.filter(l => l !== (V.place && V.place.line));
  V.place = { k: 0, ...NO_ANSWER, phase: 'ask', scores: [], line: V.pick.place === 'random' ? shuffle(others.length ? others : all)[0] : V.pick.place };
  V.quiz = { i: 0, answer: null, good: 0, list: buildQuiz(sys, V.role) };
  V.play = { phase: 'intro', n: 0, res: [], sec: V.play ? V.play.sec : 5 };
  go(view);
}
/** Bandeau coloré : la situation à lire au temps i. */
function readHTML(sys, line, i) {
  const c = choiceFor(sys, line, i);
  return c ? `<p class="sx-read"${c.color ? ` style="--c:${c.color}"` : ''}><small>Lecture</small>${esc(whenText(c))}</p>` : '';
}

/* ---------- Film ---------- */
/** En mode « au choix », le film s'arrête à chaque lecture et demande quelle situation se présente. */
function pendingChoice() {
  const F = V.film;
  if (V.pick.film !== 'ask' || F.asked === F.k || F.t > 0) return null;
  const c = choicesAt(current(), F.line, F.k);
  return c.length ? c : null;
}
function captionHTML(f, k, n, line) {
  const me = V.role, cue = f.step.cues[me];
  const others = ROLES.filter(r => r !== me && (f.step.moves[r] || r === f.passTo || (r === f.ball && f.passTo)));
  return `<h3>Temps ${k + 1} / ${n}</h3>${readHTML(current(), line, k)}${f.step.note ? `<p>${esc(f.step.note)}</p>` : ''}
    <p class="me">Toi (${nameOf(me) ? `${nameOf(me)}, ` : ''}${me}) : ${describe(f, me).text}.</p>${cue ? `<p class="cue">— ${esc(cue)}</p>` : ''}
    ${others.length ? `<ul>${others.map(r => `<li><b>${nameOf(r) ? `${nameOf(r)} (${r})` : r}</b> ${describe(f, r).text}</li>`).join('')}</ul>` : ''}`;
}
function filmHTML() {
  const F = V.film, sys = current();
  return `${reviewTop('film')}${sys.options.length ? linesHTML(V.pick.film, ['ask', 'Choisir pendant le film']) : ''}<div class="sx-grid"><div>${viewed(boardHTML(false, 'Film du système'))}${LEGEND}${namesLink()}</div><div class="sx-panel">
    <div class="sx-ctrl"><button class="btn" data-sys="film-prev" aria-label="Temps précédent">◀</button><button class="btn primary" data-sys="film-play" id="sxPlay"></button><button class="btn" data-sys="film-next" aria-label="Temps suivant">▶</button></div>
    <div class="seg" role="group" aria-label="Vitesse">${[[0.5, 'Lent'], [1, 'Normal'], [1.6, 'Rapide']].map(([v, l]) => `<button data-sys="speed" data-v="${v}" aria-pressed="${F.speed === v}">${l}</button>`).join('')}</div>
    <div class="sx-cap" id="sxCap" aria-live="polite"></div></div></div>`;
}
function drawFilm() {
  const F = V.film, sys = current(), fr = frames(sys, F.line), n = fr.length, ask = pendingChoice(), end = !ask && F.k >= n;
  const f = fr[Math.min(F.k, n - 1)];
  const st = F.k >= n ? frameAt(fr[n - 1], 1) : frameAt(f, F.t);
  tellView(F.k >= n ? fr[n - 1] : f, F.k >= n ? 1 : F.t);
  placeTokens(st.pos, st.ball, { me: V.role });
  setLayer('arrows', end ? '' : ask ? ask.map(c => arrowsHTML(frames(sys, c.line)[F.k], { color: c.color })).join('')
    : arrowsHTML(f, { me: V.role, color: lineColor(sys, ownerAt(sys, F.line, F.k)) }));
  const play = $('#sxPlay');
  play.textContent = ask ? 'Choisis la situation' : F.playing ? 'Pause' : end ? 'Revoir' : F.k === 0 && F.t === 0 ? 'Lire le film' : 'Reprendre';
  play.disabled = !!ask;
  if (end) setLayer('top', '');
  const tag = `${F.k}/${V.role}/${F.line}/${ask ? 'ask' : end ? 'end' : ''}/${end ? F.fin : ''}`, box = $('#sxCap');
  if (box.dataset.tag === tag) return;
  box.dataset.tag = tag;
  box.innerHTML = ask ? `<h3>Temps ${F.k + 1} : que fait la défense ?</h3><p>Choisis la situation, le film continue avec la bonne suite.</p><div class="sx-choices">${ask.map(c => `<button data-sys="film-choose" data-v="${c.line}" ${c.color ? `style="--c:${c.color}"` : ''}><i></i><span><b>${esc(whenText(c))}</b><small>${c.name}</small></span></button>`).join('')}</div>`
    : end ? `<h3>Finitions possibles</h3><p class="small muted">Touche une finition pour la voir.</p>${finButtons(sys, F.line, F.fin)}<p class="small">${progressText(sys)}.</p><button class="btn" data-sys="mode" data-v="place">M’entraîner à mon poste</button>` : captionHTML(f, F.k, n, F.line);
}
function playFilm() {
  const F = V.film, total = () => path(current(), F.line).length;
  if (F.k >= total() && !pendingChoice()) { F.k = 0; F.t = 0; F.asked = -1; F.fin = null; if (V.pick.film === 'ask') F.line = MAIN; }
  stopAnim();
  if (pendingChoice()) { drawFilm(); return; }
  F.playing = true;
  let last = performance.now(), hold = 350;   // courte pause au début de chaque temps, pour lire les flèches
  const tick = now => {
    const d = Math.min(100, Math.max(0, now - last)) * F.speed; last = now;
    if (hold > 0) hold -= d;
    else {
      F.t += d / 1900;
      if (F.t >= 1) { F.k++; F.t = 0; hold = 650; if (pendingChoice() || F.k >= total()) F.playing = false; }
    }
    drawFilm();
    if (F.playing) V.raf = requestAnimationFrame(tick);
    else if (F.k >= total() && !pendingChoice()) V.tmr = setTimeout(() => { if (V.view === 'film' && V.film === F && F.k >= total() && !F.playing && $('#sxBoard')) playFin(0); }, 500);   // le film va jusqu'au panier
  };
  V.raf = requestAnimationFrame(tick);
  drawFilm();
}
/** Dans le film : montre une des finitions possibles. */
function playFin(i) {
  const F = V.film, sys = current(), fr = frames(sys, F.line), x = finsOf(sys, F.line)[i]; if (!x) return;
  F.fin = i; F.k = fr.length; F.t = 0; stopAnim(); drawFilm(); runFin(fr[fr.length - 1], x, { speed: F.speed });
}

/* ---------- Mon poste : retrouver sa place à chaque temps ---------- */
/* Une réponse = une arrivée (guess), une courbe (bend), un écran ou non, une passe ou non. */
const NO_ANSWER = { guess: null, bend: 0, screen: false, pass: null, tool: 'move' };
function answerLabel(f) {
  const S = V.place, has = f.ball === V.role, bits = [];
  if (S.pass) bits.push(`je passe ${toWho(S.pass)}`);
  if (S.guess) bits.push(S.screen ? 'je pose un écran ici' : has && !S.pass ? 'je dribble jusqu’ici' : 'je cours jusqu’ici');
  return bits.length ? `Valider : ${bits.join(', puis ')}` : has ? 'Je garde le ballon, sur place' : 'Je reste en place';
}
function answerHint(f) {
  const S = V.place, has = f.ball === V.role;
  if (S.tool === 'pass') return `Touche la coéquipière à qui tu passes.${S.pass ? ` Touche encore ${who(S.pass)} pour annuler.` : ''}`;
  if (S.tool === 'screen') return 'Glisse ton rond bleu là où tu poses l’écran.';
  if (S.guess) return `Pour contourner une joueuse, glisse le <b>petit rond blanc</b> au milieu de ta flèche. Place ton rond bleu à l’<b>arrivée</b>, pas à côté de l’écran.`;
  return `Glisse ton rond bleu jusqu’à ta place${has ? ' (tu as le ballon : c’est un dribble, ou une course après ta passe)' : ''}. Si tu ne fais rien, valide directement.`;
}
const placeFrames = () => frames(current(), V.place.line);
const placeScore = S => Math.round(100 * S.scores.reduce((x, y) => x + y, 0) / S.scores.length);
function placeHTML() {
  const S = V.place, sys = current(), n = path(sys, S.line).length;
  const top = `${reviewTop('place')}${sys.options.length ? linesHTML(V.pick.place, ['random', 'Au hasard']) : ''}`;
  if (S.k >= n) {
    const score = placeScore(S);
    return `${top}<div class="sx-cap"><h3>Poste ${V.role} · ${sys.options.length ? lineName(sys, S.line).toLowerCase() : 'placement'}</h3><div class="sx-score">${score} %</div>
      <p>${score >= 90 ? 'Tu connais ton rôle par cœur.' : score >= 60 ? 'Bonne base : repasse les temps manqués.' : 'Revois le film en suivant ton numéro, puis réessaie.'}</p>
      <div class="btn-row"><button class="btn primary" data-sys="restart" data-v="place">${sys.options.length && V.pick.place === 'random' ? 'Autre situation' : 'Recommencer'}</button><button class="btn" data-sys="mode" data-v="quiz">Passer au quiz</button></div></div>`;
  }
  const f = placeFrames()[S.k], read = readHTML(sys, S.line, S.k);
  let panel;
  if (S.phase === 'ask') panel = `<div class="sx-cap"><h3>Temps ${S.k + 1}</h3>${read}<p>Que fait <b>${who(V.role)}</b>, ${ROLE_NAME[V.role]} ?</p></div>
    <div class="seg" role="group" aria-label="Mon action">${Object.entries({ move: f.ball === V.role ? 'Dribble / course' : 'Course', screen: 'Écran', pass: 'Passe' }).map(([k, l]) => `<button data-sys="place-tool" data-v="${k}" aria-pressed="${S.tool === k}" ${(k === 'pass' && f.ball !== V.role) ? 'disabled title="Tu n’as pas le ballon"' : ''}>${l}</button>`).join('')}</div>
    <p class="sx-hint">${answerHint(f)}</p>
    <button class="btn primary" data-sys="place-ok" id="sxOk">${answerLabel(f)}</button>${S.guess || S.pass ? '<button class="link" data-sys="place-reset">Effacer ma réponse</button>' : ''}`;
  else {
    const v = S.verdict;
    panel = `<div class="sx-cap" aria-live="polite"><h3>Temps ${S.k + 1} / ${n}</h3>${read}<div class="sx-verdict v-${v.q}">${icon({ bon: 'check', moyen: 'tilde', mauvais: 'nope' }[v.q])}${v.title}</div><p>${v.text}</p>
      <p class="me">${cap(describe(f, V.role).text)}.</p>${f.step.cues[V.role] ? `<p class="cue">— ${esc(f.step.cues[V.role])}</p>` : ''}${f.step.note ? `<p>${esc(f.step.note)}</p>` : ''}</div>
      <button class="btn primary" data-sys="place-next">${S.k + 1 < n ? 'Temps suivant' : 'Voir mon score'}</button><button class="link" data-sys="place-replay">Revoir ce temps</button>`;
  }
  return `${top}<div class="sx-grid"><div>${viewed(boardHTML(S.phase === 'ask', 'Place ton poste'), S.phase === 'ask')}</div><div class="sx-panel">${panel}</div></div>`;
}
function drawPlace() {
  const S = V.place, f = placeFrames()[S.k], me = V.role;
  if (S.phase === 'ask') {
    const pos = { ...f.from }; if (S.guess) pos[me] = S.guess;
    placeTokens(pos, ballSpot(pos[f.ball]), { me });
    const kind = f.ball === me && !S.pass ? 'dribble' : S.screen ? 'ecran' : 'course';
    const far = S.guess && dist(S.guess, f.from[me]) > 2 * R;
    let mine = far ? moveHTML(f.from[me], S.guess, S.bend, kind, 'guess') : '';
    if (S.pass) mine += passHTML(f.from[me], f.from[S.pass], 'guess');
    setLayer('arrows', mine);
    const h = far && S.tool !== 'pass' ? curveAt(f.from[me], S.guess, S.bend, 0.5) : null;
    setLayer('top', h ? `<circle class="handle" cx="${n1(h.x)}" cy="${n1(h.y)}" r="8"/>` : '');
    return;
  }
  setLayer('top', '');
  setLayer('arrows', (S.guess && dist(S.guess, f.from[me]) > 2 * R ? `<g class="mon-trait">${moveHTML(f.from[me], S.guess, S.bend, 'course', 'guess')}</g>` : '') + arrowsHTML(f, { me, color: lineColor(current(), ownerAt(current(), S.line, S.k)) }));
  setLayer('ghosts', (S.guess ? ghostHTML(me, S.guess, 'guess') : '') + ghostHTML(me, f.to[me], 'ok'));
}
function afterPlace() {
  const S = V.place;
  if (S.k >= path(current(), S.line).length) return;
  drawPlace();
  if (S.phase !== 'ask') return;
  const svg = $('#sxBoard'), f = placeFrames()[S.k], me = V.role;
  let drag = null;
  svg.addEventListener('pointerdown', e => {
    const p = eventPoint(e);
    if (S.tool === 'pass') {
      const r = ROLES.filter(x => x !== me).sort((x, y) => dist(p, f.from[x]) - dist(p, f.from[y]))[0];
      if (dist(p, f.from[r]) <= 30) { S.pass = S.pass === r ? null : r; render(); }
      return;
    }
    const h = S.guess && dist(S.guess, f.from[me]) > 2 * R ? dist(p, curveAt(f.from[me], S.guess, S.bend, 0.5)) : 99;
    if (h <= 18 && h < dist(p, S.guess)) { e.preventDefault(); svg.setPointerCapture(e.pointerId); drag = { id: e.pointerId, p0: p, moved: false, bend: true }; return; }   // le rond blanc : on courbe la course
    if (dist(p, S.guess || f.from[me]) > 34) return;
    S.screen = S.tool === 'screen';
    e.preventDefault(); svg.setPointerCapture(e.pointerId); drag = { id: e.pointerId, p0: p, moved: false };
  });
  svg.addEventListener('pointermove', e => {
    if (!drag || drag.id !== e.pointerId) return;
    const p = eventPoint(e);
    if (!drag.moved && dist(p, drag.p0) < 5) return;
    drag.moved = true;
    if (drag.bend) S.bend = bendFrom(f.from[me], S.guess, p); else S.guess = inBounds(p);
    drawPlace();
  });
  const end = e => {
    if (!drag || drag.id !== e.pointerId) return;
    const moved = drag.moved; drag = null;
    if (moved) { if (dist(S.guess, f.from[me]) < MIN_MOVE) S.guess = null; }
    if (!S.guess) { S.screen = false; S.bend = 0; }
    render();
  };
  svg.addEventListener('pointerup', end);
  svg.addEventListener('pointercancel', end);
  svg.addEventListener('keydown', e => {
    const d = { ArrowUp: [0, -8], ArrowDown: [0, 8], ArrowLeft: [-8, 0], ArrowRight: [8, 0] }[e.key];
    if (!d) return;
    e.preventDefault();
    if (S.tool === 'pass') return;
    if (e.shiftKey && S.guess) { S.bend = clampN(S.bend + (d[0] || d[1] ? (d[0] || d[1]) : 0), -120, 120); render(); $('#sxBoard').focus(); return; }   // Maj + flèches : la courbe
    S.screen = S.tool === 'screen';
    const b = S.guess || f.from[me]; S.guess = inBounds(P(b.x + d[0], b.y + d[1]));
    render(); $('#sxBoard').focus();
  });
}
/** La coéquipière que cette course contourne, s'il y en a une : { who, side }. */
function aContourner(f, r) {
  const m = f.step.moves[r]; if (!m || !m.bend) return null;
  const list = ROLES.filter(o => o !== r).map(o => ({ who: o, line: passage(f.from[r], f.to[r], 0, f.from[o]).d, ...passage(f.from[r], f.to[r], m.bend, f.from[o]) })).filter(x => x.line < 30 && x.d < 60);
  return list.sort((a, b) => a.line - b.line)[0] || null;
}
/** Note une réponse complète : l'endroit, le chemin, la nature du déplacement et la passe. */
function gradePlace(f, r, ans) {
  const { guess, screen, pass } = ans, should = !!f.step.moves[r], isScreen = moveKind(f, r) === 'ecran';
  const wantPass = f.ball === r ? f.passTo : null;
  const d = dist(guess || f.from[r], f.to[r]), m = (d / PX_PER_M).toFixed(1).replace('.', ','), notes = [], pts = [];
  let far = false;
  if (should || guess) {
    let p = 0;
    if (should && !guess) notes.push('Tu devais te déplacer.');
    else if (!should) { p = 0; notes.push('Tu devais rester à ta place.'); }
    else {
      const same = guess && zone(guess)[1] === zone(f.to[r])[1];   // même endroit du terrain : on ne chipote pas
      p = d <= TOLERANCE.bon || (same && d <= TOLERANCE.moyen) ? 1 : d <= TOLERANCE.moyen ? 0.5 : 0;
      far = p === 0;
      const w = aContourner(f, r), mine = w ? passage(f.from[r], guess, ans.bend || 0, f.from[w.who]) : null, near = w && dist(guess, f.from[w.who]) < 48 && d > TOLERANCE.bon;
      notes.push(p === 1 ? `Bon endroit (à ${m} m).` : near ? `Tu t’es arrêtée à côté ${ofWho(w.who)} : ta course continue jusqu’au rond vert, à ${m} m. Contourne-la avec le petit rond blanc.` : `Ta place est à ${m} m (rond vert).`);
      // Le chemin : le bon côté de l'écran. Une course droite n'est jamais comptée fausse.
      if (w && !near && p > 0) {
        if (!ans.bend) notes.push(`Pense à contourner ${who(w.who)} : c’est là que tu prends ton avance.`);
        else if (mine.side !== w.side && mine.d > 6) { p = Math.min(p, 0.5); notes.push(`Mais tu es passée du mauvais côté ${ofWho(w.who)}.`); }
        else notes.push(`Tu contournes bien ${who(w.who)}.`);
      }
      if (isScreen !== !!screen) { p /= 2; notes.push(isScreen ? 'Mais il fallait y poser un écran.' : 'Mais ce n’était pas un écran.'); }
    }
    pts.push(p);
  }
  if (wantPass || pass) {
    const ok = wantPass === pass;
    pts.push(ok ? 1 : 0);
    notes.push(ok ? `Bonne passe ${toWho(pass)}.` : !pass ? `Il fallait passer ${toWho(wantPass)}.` : wantPass ? `La passe était pour ${who(wantPass)}, pas pour ${who(pass)}.` : 'Tu ne devais pas passer.');
  }
  if (!pts.length) return { q: 'bon', pts: 1, title: 'Bien vu', text: f.ball === r ? 'Tu gardais le ballon, sur place.' : 'Tu devais rester en place.' };
  const score = pts.reduce((x, y) => x + y, 0) / pts.length, q = score > 0.99 ? 'bon' : score >= 0.5 ? 'moyen' : 'mauvais';
  return { q, pts: score, title: { bon: 'Bien joué', moyen: 'Presque', mauvais: far ? 'Pas là' : 'Pas ça' }[q], text: notes.join(' ') };
}
function validatePlace() {
  const S = V.place, sys = current(), f = placeFrames()[S.k];
  S.verdict = gradePlace(f, V.role, S);
  // Jouer ce que prévoit une autre suite : c'est une erreur de lecture, on le dit
  if (S.verdict.q !== 'bon') {
    const own = ownerAt(sys, S.line, S.k);
    const hit = choicesAt(sys, S.line, S.k).find(c => c.line !== own && gradePlace(frames(sys, c.line)[S.k], V.role, S).q === 'bon');
    if (hit) { S.verdict.title = 'Mauvaise lecture'; S.verdict.text = `C’est ce que tu fais dans l’autre cas : ${esc(quoted(whenText(hit)))}. ${S.verdict.text}`; }
  }
  S.scores[S.k] = S.verdict.pts;
  S.phase = 'done';
  render(); replayPlace();
}
function replayPlace() { animateStep(placeFrames()[V.place.k], { opts: { me: V.role } }); }
function nextPlace() {
  const S = V.place, sys = current();
  S.k++; Object.assign(S, NO_ANSWER); S.phase = 'ask';
  if (S.k >= path(sys, S.line).length) recordPlace(sys, S.line, placeScore(S));
  stopAnim(); render();
}

/* ---------- Jouer : la défense réagit, tu choisis la suite avant la fin du chrono ---------- */
const PLAY_ROUNDS = 6;
/** Ce que fait l'équipe pendant un temps, en une ligne. */
function teamText(f) {
  const act = ROLES.filter(r => f.step.moves[r] || (r === f.ball && f.passTo));
  return act.length ? act.map(r => `${nameOf(r) ? `${nameOf(r)} (${r})` : r} ${describe(f, r).text}`).join(' · ') : 'Tout le monde reste en place.';
}
const hasReads = sys => lineIds(sys).some(l => path(sys, l).some((_, i) => choicesAt(sys, l, i).length > 1));
function startRound() {
  if (V.swapPick !== 'base') V.perm = drawPerm(base());   // nouveau tirage à chaque possession
  drawSide();
  const G = V.play, sys = current(), all = lineIds(sys).filter(l => path(sys, l).some((_, i) => choicesAt(sys, l, i).length > 1));
  const fresh = all.filter(l => l !== G.line);
  Object.assign(G, { phase: 'run', line: shuffle(fresh.length ? fresh : all)[0], k: 0, t: 0, ask: null });
  render(); runPlay();
}
function runPlay() {
  const G = V.play, sys = current(), fr = frames(sys, G.line);
  if (G.k >= fr.length) { finishRound(); return; }
  const ch = choicesAt(sys, G.line, G.k);
  if (ch.length > 1 && !(G.ask && G.ask.k === G.k)) { askPlay(ch); return; }
  const f = fr[G.k], own = ownerAt(sys, G.line, G.k);
  placeTokens(f.from, ballSpot(f.from[f.ball]), { me: V.role });
  setLayer('arrows', G.ask && G.ask.k === G.k ? arrowsHTML(f, { me: V.role, color: lineColor(sys, own) }) : '');
  const box = $('#sxPlayBox'); if (box && G.phase === 'run') box.innerHTML = `<h3>Temps ${G.k + 1}</h3><p>Regarde bien : la défense va réagir.</p>`;
  clearTimeout(V.tmr);
  V.tmr = setTimeout(() => animateStep(f, { speed: 1.15, opts: { me: V.role }, done: () => { G.k++; runPlay(); } }), 250);
}
function askPlay(ch) {
  const G = V.play, sys = current(), own = ownerAt(sys, G.line, G.k), right = ch.find(c => c.line === own);
  const seen = new Set(), opts = [];
  shuffle(ch).forEach(c => { let text = teamText(frames(sys, c.line)[G.k]); if (seen.has(text)) text += ` (${c.name})`; seen.add(text); opts.push({ line: c.line, text }); });
  G.ask = { k: G.k, right, opts, answer: null, start: performance.now() };
  G.phase = 'ask';
  stopAnim(); render();
  // La défense montre sa réaction (si elle est dessinée), puis le chrono tourne
  const f = frames(sys, G.line)[G.k], t0 = performance.now();
  const tick = now => {
    if (V.view !== 'play' || G.phase !== 'ask') return;
    const u = clampN((now - t0) / 700, 0, 1);
    if (f.from.d) placeTokens({ ...f.from, d: Object.fromEntries(ROLES.map(r => [r, f.step.dmoves[r] ? lerp(f.from.d[r], f.to.d[r], ease(u)) : f.from.d[r]])) }, ballSpot(f.from[f.ball]), { me: V.role });
    const left = G.sec - (now - t0) / 1000;
    const num = $('#sxLeft'), bar = $('#sxLeftBar');
    if (num) { num.textContent = Math.max(0, Math.ceil(left)); bar.style.width = `${clampN(100 * left / G.sec, 0, 100)}%`; }
    if (left <= 0) { answerPlay(-1); return; }
    V.raf = requestAnimationFrame(tick);
  };
  V.raf = requestAnimationFrame(tick);
}
function answerPlay(i) {
  const G = V.play, A = G.ask;
  if (G.phase !== 'ask') return;
  stopAnim();
  A.answer = i;
  const ok = i >= 0 && A.opts[i].line === A.right.line;
  G.res.push({ ok, late: i < 0, sec: Math.min(G.sec, (performance.now() - A.start) / 1000) });
  G.phase = 'answered';
  render();
}
/** La possession va au bout : une des finitions, au hasard. */
function finishRound() {
  const G = V.play, sys = current(), fr = frames(sys, G.line), list = finsOf(sys, G.line), x = list[Math.floor(Math.random() * list.length)], box = $('#sxPlayBox');
  if (!x || !$('#sxBoard')) { endRound(); return; }
  if (box) box.innerHTML = `<h3>Finition</h3><p><b>${esc(finText(x, fr[fr.length - 1]))}</b></p>${x.when ? `<p class="small">${esc(x.when)}</p>` : ''}`;
  runFin(fr[fr.length - 1], x, { speed: 1.1, arrows: false, done: () => { if (V.view === 'play') endRound(); } });
}
function endRound() {
  const G = V.play;
  G.n++;
  if (G.n >= PLAY_ROUNDS) { G.phase = 'end'; recordProgress(current(), 'play', Math.round(100 * G.res.filter(x => x.ok).length / G.res.length)); } else G.phase = 'next';
  stopAnim(); render();
}
function playHTML() {
  const G = V.play, sys = current(), top = reviewTop('play');
  if (!hasReads(sys)) return `${top}<div class="sx-cap"><h3>Pas encore d’option</h3><p>Ce mode te fait choisir la suite quand la défense réagit. Ajoute au moins une option à ce système pour y jouer.</p><button class="btn primary" data-sys="edit" data-id="${sys.id}">Modifier le système</button></div>`;
  if (G.phase === 'intro') return `${top}<div class="sx-cap"><h3>Joue ton système</h3><p>Le système se lance. À chaque option, la défense réagit : choisis la bonne suite avant la fin du chrono. ${PLAY_ROUNDS} possessions.</p>
    <p class="px-lbl">Temps pour décider</p><div class="seg" role="group" aria-label="Temps pour décider">${[8, 5, 3].map(v => `<button data-sys="play-sec" data-v="${v}" aria-pressed="${G.sec === v}">${v} s</button>`).join('')}</div>
    <button class="btn primary" data-sys="play-go">C’est parti</button></div>`;
  if (G.phase === 'end') {
    const ok = G.res.filter(x => x.ok).length, late = G.res.filter(x => x.late).length, avg = G.res.reduce((a, x) => a + x.sec, 0) / G.res.length;
    return `${top}<div class="sx-cap"><h3>Bilan</h3><div class="sx-score">${Math.round(100 * ok / G.res.length)} %</div><p>${ok} bonne${ok > 1 ? 's' : ''} suite${ok > 1 ? 's' : ''} sur ${G.res.length}, ${avg.toFixed(1).replace('.', ',')} s en moyenne${late ? `, ${late} hors délai` : ''}.</p>
      <div class="btn-row"><button class="btn primary" data-sys="restart" data-v="play">Rejouer</button><button class="btn" data-sys="mode" data-v="film">Revoir le film</button></div></div>`;
  }
  let box = '<h3>En jeu</h3>';
  const A = G.ask;
  if (G.phase === 'ask' || G.phase === 'answered') {
    const done = G.phase === 'answered', ok = done && A.answer >= 0 && A.opts[A.answer].line === A.right.line;
    box = `<h3>Temps ${A.k + 1} : que joue-t-on ?</h3><p class="sx-read"><small>La défense</small>${esc(whenText(A.right))}</p>
      ${done ? '' : `<div class="dt-row"><span class="small muted">Temps restant</span><b><span id="sxLeft">${G.sec}</span> s</b></div><div class="dt-bar"><i id="sxLeftBar"></i></div>`}
      <div class="quiz-opts">${A.opts.map((o, i) => `<button class="quiz-opt ${done ? (o.line === A.right.line ? 'correct' : i === A.answer ? 'wrong' : '') : ''}" data-sys="play-ans" data-i="${i}" ${done ? 'disabled' : ''}>${esc(o.text)}</button>`).join('')}</div>
      ${done ? `<p class="quiz-fb ${ok ? 'ok' : 'ko'}" aria-live="polite">${ok ? '✓ Bien lu !' : A.answer < 0 ? '✗ Trop tard : la défense s’est replacée.' : '✗ Ce n’était pas la bonne suite.'}</p><button class="btn primary" data-sys="play-on">Voir la suite</button>` : ''}`;
  } else if (G.phase === 'next') box = `<h3>Possession ${G.n} terminée</h3><p>${G.res.filter(x => x.ok).length} bonne(s) suite(s) sur ${G.res.length}.</p><button class="btn primary" data-sys="play-go">Possession suivante</button>`;
  return `${top}<div class="sx-grid"><div>${viewed(boardHTML(false, 'Ton système en jeu'))}${LEGEND}</div><div class="sx-panel"><p class="small muted">Possession ${Math.min(G.n + 1, PLAY_ROUNDS)} / ${PLAY_ROUNDS}</p><div class="sx-cap" id="sxPlayBox">${box}</div></div></div>`;
}
function afterPlay() {
  const G = V.play, sys = current();
  if (!$('#sxBoard')) return;
  const fr = frames(sys, G.line), f = fr[Math.min(G.k, fr.length - 1)], done = G.k >= fr.length;
  const p = done ? f.to : f.from;
  placeTokens(p, ballSpot(p[done ? f.ballAfter : f.ball]), { me: V.role });
  if (G.phase === 'answered') setLayer('arrows', arrowsHTML(f, { me: V.role, color: lineColor(sys, ownerAt(sys, G.line, G.k)) }));
}

/* ---------- Quiz ---------- */
const GENERIC = [['reste en place', 'place'], ['court vers le coin gauche', 'coursecoingauche'], ['court vers le coin droit', 'coursecoindroit'], ['pose un écran', 'ecran'], ['court vers l’axe', 'courseaxe'], ['court vers le cercle', 'courseint']];
const QUIZ_MAX = 24;
const roleAnswer = r => (nameOf(r) ? `${nameOf(r)} (${r}, ${ROLE_NAME[r]})` : `Le ${r} (${ROLE_NAME[r]})`);
function buildQuiz(sys, me, max = QUIZ_MAX) {
  const list = [], seen = new Set(), asked = new Set();
  lineIds(sys).forEach(line => {
    const fr = frames(sys, line);
    fr.forEach((f, k) => {
      const sibs = choicesAt(sys, line, k), own = ownerAt(sys, line, k), here = sibs.find(c => c.line === own) || null;
      // Lecture : on montre des flèches, il faut retrouver la situation
      const texts = sibs.map(whenText);
      if (here && sibs.length > 1 && new Set(texts).size === texts.length && !asked.has(`${own}/${k}`)) {
        asked.add(`${own}/${k}`);
        const wrong = shuffle(texts.filter(t => t !== whenText(here))).slice(0, 3);
        list.push({ line, k, read: true, show: true, q: `Temps ${k + 1} : dans quelle situation joue-t-on ces flèches ?`, good: whenText(here), opts: shuffle([whenText(here), ...wrong]) });
      }
      if (seen.has(f.step)) return;   // temps commun déjà traité
      seen.add(f.step);
      const head = here ? `Temps ${k + 1} · ${quoted(whenText(here))}` : own === MAIN ? `Temps ${k + 1}` : `Temps ${k + 1} · ${lineName(sys, own)}${option(sys, own).when ? ` (${option(sys, own).when})` : ''}`;
      const good = describe(f, me), keys = new Set([good.key]), pool = [];
      const push = (text, key) => { if (!keys.has(key) && text !== good.text && !pool.includes(text)) { keys.add(key); pool.push(text); } };
      // D'abord ce que le poste fait dans les autres situations : c'est le piège à apprendre
      shuffle(sibs.filter(c => c !== here)).forEach(c => { const d = describe(frames(sys, c.line)[k], me); push(d.text, d.key); });
      const real = [];
      fr.forEach((g, j) => ROLES.forEach(r => { if (j !== k || r !== me) real.push(describe(g, r)); }));
      // « passe au 1 » n'est pas une réponse possible pour le 1
      shuffle(real).filter(d => !d.targets.includes(me)).forEach(d => push(d.text, d.key));
      shuffle(GENERIC).forEach(([t, key]) => push(t, key));
      list.push({ line, k, main: true, read: !!here, q: `${head} : que fait ton poste, ${who(me)} ?`, good: cap(good.text), opts: shuffle([good.text, ...pool.slice(0, 2)]).map(cap) });
      const pickRoles = (ok, not) => shuffle([ok, ...shuffle(ROLES.filter(r => r !== ok && r !== not)).slice(0, 2)]).map(roleAnswer);
      if (f.passTo) list.push({ line, k, q: `${head} : qui reçoit le ballon ${ofWho(f.ball)} ?`, good: roleAnswer(f.passTo), opts: pickRoles(f.passTo, f.ball) });
      const scr = ROLES.filter(r => moveKind(f, r) === 'ecran');
      if (scr.length === 1 && scr[0] !== me) list.push({ line, k, q: `${head} : qui pose l’écran ?`, good: roleAnswer(scr[0]), opts: pickRoles(scr[0], f.ball) });
    });
  });
  lineIds(sys).forEach(line => {   // comment la ligne se termine
    const fr = frames(sys, line), list0 = finsOf(sys, line), f = fr[fr.length - 1]; if (!f || list0.length < 2 || max !== QUIZ_MAX) return;
    const good = shuffle(list0)[0], txt = new Set(list0.map(x => finText(x, f))), bad = [], mine = finText(good, f);
    shuffle(Object.keys(FIN_TYPES)).forEach(t => shuffle(ROLES).slice(0, 2).forEach(r => { const x = cleanFin({ t, r, to: shuffle(ROLES.filter(o => o !== r))[0] }), s = finText(x, f); if (!txt.has(s)) { txt.add(s); bad.push(s); } }));
    list.push({ line, k: fr.length - 1, q: `${line === MAIN ? 'Fin du système' : `Fin de ${lineName(sys, line)}`}${good.when ? ` · ${good.when}` : ''} : quelle finition est prévue ?`, good: mine, opts: shuffle([mine, ...shuffle(bad).slice(0, 2)]) });
  });
  // Trop de questions : on garde d'abord les lectures, puis ton poste, puis le reste
  const rank = x => (x.read ? 0 : x.main ? 1 : 2);
  const keep = new Set(shuffle(list).sort((x, y) => rank(x) - rank(y))
    .slice(0, max));
  return list.filter(x => keep.has(x));
}
function quizHTML() {
  const Q = V.quiz, n = Q.list.length;
  if (Q.i >= n) {
    const score = Math.round(100 * Q.good / n);
    return `${reviewTop('quiz')}<div class="sx-cap"><h3>Poste ${V.role} · quiz</h3><div class="sx-score">${score} %</div><p>${Q.good} bonne${Q.good > 1 ? 's' : ''} réponse${Q.good > 1 ? 's' : ''} sur ${n}.${Q.reads ? ` Lectures : ${Q.readsGood} sur ${Q.reads}.` : ''}</p>
      <div class="btn-row"><button class="btn primary" data-sys="restart" data-v="quiz">Recommencer</button><button class="btn" data-sys="mode" data-v="film">Revoir le film</button></div></div>`;
  }
  const q = Q.list[Q.i], done = Q.answer !== null;
  const opts = q.opts.map((o, i) => `<button class="quiz-opt ${done ? (o === q.good ? 'correct' : i === Q.answer ? 'wrong' : '') : ''}" data-sys="quiz-ans" data-i="${i}" ${done ? 'disabled' : ''}>${esc(o)}</button>`).join('');
  const ok = done && q.opts[Q.answer] === q.good, f = frames(current(), q.line)[q.k];
  return `${reviewTop('quiz')}<div class="sx-grid"><div>${viewed(boardHTML(false, 'Situation du quiz'))}</div><div class="sx-panel">
    <div class="sx-cap"><p class="small muted">Question ${Q.i + 1} / ${n}</p><h3>${esc(q.q)}</h3><div class="quiz-opts">${opts}</div>
    ${done ? `<p class="quiz-fb ${ok ? 'ok' : 'ko'}" aria-live="polite">${ok ? '✓ Exact.' : '✗ Pas tout à fait.'}</p>${f.step.cues[V.role] ? `<p class="cue">— ${esc(f.step.cues[V.role])}</p>` : ''}` : ''}</div>
    ${done ? `<button class="btn primary" data-sys="quiz-next">${Q.i + 1 < n ? 'Question suivante' : 'Voir mon score'}</button>` : ''}</div></div>`;
}
function afterQuiz() {
  const Q = V.quiz;
  if (Q.i >= Q.list.length) return;
  const q = Q.list[Q.i], sys = current(), f = frames(sys, q.line)[q.k];
  placeTokens(f.from, ballSpot(f.from[f.ball]), { me: V.role });
  if (Q.answer === null) { if (q.show) setLayer('arrows', arrowsHTML(f, { me: V.role })); return; }
  setLayer('arrows', arrowsHTML(f, { me: V.role, color: lineColor(sys, ownerAt(sys, q.line, q.k)) }));
  animateStep(f, { opts: { me: V.role } });
}
const VIEWS = {
  list: { html: listHTML },
  team: { html: teamHTML },
  edit: { html: editHTML, after: afterEdit },
  film: { html: filmHTML, after: drawFilm },
  place: { html: placeHTML, after: afterPlace },
  play: { html: playHTML, after: afterPlay },
  quiz: { html: quizHTML, after: afterQuiz }
};

/* -------------------------------------------------------------------------
   7. FENÊTRES ET ÉVÉNEMENTS
   ------------------------------------------------------------------------- */
let form = null;   // fenêtre « nom » en cours : { mode, id, formation }
function openNameForm(mode, id = null) {
  const s = id ? systems.find(x => x.id === id) : null;
  form = { mode, id, formation: 'ouvert4' };
  ui.modalOnClose = () => { form = null; };
  const forms = mode === 'new' ? `<p style="margin:16px 0 8px"><b>Placement de départ</b> <span class="muted">(modifiable ensuite)</span></p><div class="sx-formations">${Object.entries(FORMATIONS).map(([k, f]) =>
    `<button type="button" data-sys="formation" data-v="${k}" aria-pressed="${k === form.formation}">${thumb({ start: f, steps: [] })}${f.label}</button>`).join('')}</div>` : '';
  openModal(mode === 'new' ? 'Nouveau système' : 'Renommer', `<form id="sxForm" novalidate><div class="sx-field"><label for="sxName">Nom du système</label><input id="sxName" maxlength="${LIMITS.name}" value="${s ? esc(s.name) : ''}" placeholder="Ex. : Cornes, Flex, Touche 1" autocomplete="off"></div>${forms}</form>`,
    `<button class="btn primary block" data-sys="form-ok">${mode === 'new' ? 'Créer' : 'Enregistrer'}</button>`);
}
function submitForm() {
  if (!form) return;
  const name = $('#sxName').value.trim().slice(0, LIMITS.name), F = form;
  if (F.mode === 'new') {
    if (systems.length >= LIMITS.systems) return;
    const s = newSystem(name || `Système ${systems.length + 1}`, F.formation);
    systems.push(s); save(); closeModal();
    openEditor(s.id);
  } else {
    const s = systems.find(x => x.id === F.id);
    if (name && s) { s.name = name; s.updatedAt = Date.now(); save(); }
    closeModal(); render();
  }
}
function openEditor(id) {
  const s = systems.find(x => x.id === id);
  go('edit', { id, k: s.steps.length ? 1 : 0, sel: null, tool: 'move', undo: [], line: MAIN });
}
function openMenu(id) {
  const s = systems.find(x => x.id === id);
  ui.modalOnClose = null;
  openModal(s.name, `<div class="sx-menu"><button class="btn" data-sys="rename" data-id="${id}">Renommer</button><button class="btn" data-sys="duplicate" data-id="${id}">Dupliquer</button><button class="btn" data-sys="export" data-id="${id}">Exporter en fichier</button><button class="btn" data-sys="ask-delete" data-id="${id}">Supprimer</button></div>`);
}
function openHelp() {
  ui.modalOnClose = null;
  const item = (t, d) => `<div><dt>${t}</dt><dd>${d}</dd></div>`;
  openModal('Aide : les systèmes', `<dl class="gloss">${[
    item('Créer', 'Choisis un placement de départ, puis ajoute des <b>temps</b>. Un temps = ce qui se passe en même temps sur le terrain.'),
    item('Déplacer', 'Glisse une joueuse jusqu’à son arrivée. Si elle a le ballon, le trait devient un dribble. Le rond blanc au milieu du trait sert à le courber.'),
    item('Finitions', 'Sur le dernier temps, choisis ce qui peut conclure : lay-up, tir, poste bas, passe… Le film montre la première, puis tu peux voir les autres.'),
    item('Écran', 'Choisis l’outil Écran, puis glisse la joueuse jusqu’à l’endroit où elle le pose.'),
    item('Passe', 'Choisis l’outil Passe, puis touche la joueuse qui reçoit. Si les deux arrivent côte à côte, c’est un main à main.'),
    item('Réviser', '<b>Film</b> : regarde le système. <b>Mon poste</b> : à chaque temps, montre ce que fait ton numéro (course, dribble, écran, passe). <b>Quiz</b> : retrouve qui fait quoi.'),
    item('Effectif', 'Dans « Mon effectif », crée tes joueuses avec leurs postes et choisis qui est sur le terrain : leurs noms apparaissent dans les systèmes, le film et les quiz.'),
    item('Défense', 'Dans l’éditeur (« Modifier »), clique sur « Ajouter la défense ». Les X suivent leur joueuse ; avec l’outil Défense, place-les en retard, en aide ou à deux, même dans une option.'),
    item('Jouer', 'La défense réagit, tu choisis la bonne suite avant la fin du chrono.'),
    item('Postes interchangeables', 'Dans l’éditeur, choisis les postes qui peuvent échanger leurs places (4 et 5 par exemple). Un tirage au sort décide à chaque lancement.'),
    item('Options', 'Place-toi sur le temps où la défense peut réagir de plusieurs façons, puis « + Option au temps ». Écris la condition (« le défenseur est en retard ») et choisis sa couleur. La suite normale devient le « sinon ».'),
    item('Enregistrer', `« Enregistrer » met tes systèmes et tes personnages dans ${FILE_NAME}. À côté de index.html, il est chargé à chaque ouverture. Avec lancer.py, l’enregistrement est automatique.`)
  ].join('')}</dl>`, '<button class="btn primary block" data-cmd="close">Compris</button>');
}
/** Fenêtre : quels postes peuvent échanger leurs places dans ce système. */
function openSwaps(keep) {
  if (!keep) V.swapSel = [];
  ui.modalOnClose = null;
  const sys = base(), list = swapsOf(sys);
  openModal('Postes interchangeables', `<p>À chaque lancement (film, exercices, match), l’appli tire au sort qui joue quelle place. Utile si la 4 et la 5 peuvent toutes les deux commencer d’un côté ou de l’autre.</p>
    ${list.length ? `<ul class="sx-swaplist">${list.map((g, i) => `<li><b>${g.map(r => cap(who(r))).join(' ⇄ ')}</b><button class="link" data-sys="swap-del" data-i="${i}">Retirer</button></li>`).join('')}</ul>` : '<p class="muted" style="margin-top:10px">Aucun échange pour l’instant.</p>'}
    <p class="px-lbl">Choisis au moins deux postes à échanger</p><div class="sx-roles" role="group">${ROLES.map(r => `<button data-sys="swap-a" data-r="${r}" data-v="${r}" aria-pressed="${V.swapSel.includes(r)}">${r}${nameOf(r) ? `<small>${nameOf(r)}</small>` : ''}</button>`).join('')}</div>`,
    `<div class="btn-row"><button class="btn" data-cmd="close">Fermer</button><button class="btn primary" data-sys="swap-add" ${V.swapSel.length < 2 ? 'disabled' : ''}>Ajouter l’échange</button></div>`);
}
function notice(title, text) { ui.modalOnClose = null; openModal(title, `<p>${text}</p>`, '<button class="btn primary block" data-cmd="close">OK</button>'); }
/** Effectif d'un fichier importé : on ajoute les joueuses qui manquent, sans toucher aux nôtres. */
function importTeam(raw) {
  const t = cleanTeam(raw), known = new Set(team.joueuses.map(j => j.nom.toLowerCase()));
  const add = t.joueuses.filter(j => !known.has(j.nom.toLowerCase()) && !team.joueuses.some(x => x.id === j.id)).slice(0, Math.max(0, TEAM_MAX - team.joueuses.length));
  if (!add.length) return;
  changeTeam(x => { const empty = !x.joueuses.length; x.joueuses.push(...add); if (empty) x.terrain = t.terrain; }, false);
}
function importFile() {
  const inp = document.createElement('input');
  inp.type = 'file'; inp.accept = '.js,.json,application/json,text/javascript';
  inp.addEventListener('change', async () => {
    const file = inp.files[0];
    if (!file) return;
    if (file.size > 2e6) { notice('Import', 'Ce fichier est trop gros pour être un export de systèmes.'); return; }
    const text = await file.text(), r = importText(text);
    if (!r.error) { const d = parseText(text); if (d && d.personnages) { Persos.importList(d.personnages); File_.dirty = isDirty(); }
      if (d && d.effectif) importTeam(d.effectif); }
    render();
    if (r.error) { notice('Import', r.error); return; }
    const pl = (n, a, b) => `${n} ${n > 1 ? b : a}`, bits = [pl(r.added, 'système ajouté', 'systèmes ajoutés')];
    if (r.same) bits.push(pl(r.same, 'déjà présent', 'déjà présents'));
    if (r.bad) bits.push(pl(r.bad, 'illisible', 'illisibles'));
    if (r.full) bits.push(`${r.full} non importé(s) : limite de ${LIMITS.systems} atteinte`);
    notice('Import', bits.join(', ') + '.');
  });
  inp.click();
}

const CMD = {
  open() { clearTimers(); stopDecisionTimer(); ui.busy = false; showScreen('screenSystems'); go('list'); },
  'save-file'() { saveFile(); },
  team() { V.newPostes = []; go('team'); },
  'team-on'(d) { changeTeam(t => putOn(t, +d.r, d.id)); },
  'team-poste'(d) { changeTeam(t => { const j = t.joueuses.find(x => x.id === d.id), r = +d.r; j.postes = j.postes.includes(r) ? j.postes.filter(x => x !== r) : [...j.postes, r].sort(); }); },
  'team-del'(d) { const j = team.joueuses.find(x => x.id === d.id); ui.modalOnClose = null; openModal('Retirer ?', `<p>${j.nom} ne sera plus dans ton effectif. Tes systèmes ne changent pas.</p>`, `<div class="btn-row"><button class="btn" data-cmd="close">Garder</button><button class="btn primary" data-sys="team-del-ok" data-id="${j.id}">Retirer</button></div>`); },
  'team-del-ok'(d) { closeModal(); changeTeam(t => { t.joueuses = t.joueuses.filter(x => x.id !== d.id); ROLES.forEach(r => { if (t.terrain[r] === d.id) delete t.terrain[r]; }); }); },
  'new-poste'(d) { const r = +d.r; V.newPostes = V.newPostes.includes(r) ? V.newPostes.filter(x => x !== r) : [...V.newPostes, r]; const b = $(`[data-sys="new-poste"][data-r="${r}"]`); b.setAttribute('aria-pressed', String(V.newPostes.includes(r))); },
  colors() { changeTeam(t => { t.colorer = !t.colorer; }); },
  'colors-reset'() { changeTeam(t => { t.couleurs = { ...ROLE_COLORS }; }); },
  names() { stopAnim(); changeTeam(t => { t.montrer = !t.montrer; }, false); if (REVIEW[V.view]) openReview(V.id, V.view); else render(); },
  'to-game'() { stopAnim(); showScreen('screenSetup'); },
  list() { go('list'); },
  new() { openNameForm('new'); },
  example() { const s = sanitize(exampleSystem()); systems.push(s); save(); openReview(s.id); },
  edit(d) { openEditor(d.id); },
  review(d) { openReview(d.id); },
  menu(d) { openMenu(d.id); },
  rename(d) { openNameForm('rename', d.id); },
  duplicate(d) { const c = clone(systems.find(x => x.id === d.id)); c.id = uid(); c.name = `${c.name.slice(0, LIMITS.name - 8)} (copie)`; c.updatedAt = Date.now(); systems.push(c); save(); closeModal(); render(); },
  export(d) { const s = systems.find(x => x.id === d.id); download([s], `systeme-${slug(s.name)}.json`); closeModal(); },
  import() { importFile(); },
  'ask-delete'(d) { const s = systems.find(x => x.id === d.id); openModal('Supprimer ?', `<p>« ${esc(s.name)} », ses options et tes scores de révision seront effacés définitivement.</p>`, `<div class="btn-row"><button class="btn" data-cmd="close">Garder</button><button class="btn primary" data-sys="delete" data-id="${s.id}">Supprimer</button></div>`); },
  delete(d) { systems = systems.filter(x => x.id !== d.id); delete progress[d.id]; store.set(KEY_PROG, progress); deleted[d.id] = Date.now(); store.set(KEY_DEL, deleted); save(); closeModal(); go('list'); },
  formation(d) { form.formation = d.v; $$('[data-sys="formation"]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.v === d.v))); },
  'form-ok'() { submitForm(); },
  role(d) { V.role = +d.v; store.set(KEY_ROLE, V.role); if (REVIEW[V.view]) openReview(V.id, V.view); else render(); },
  // Éditeur
  step(d) { stopAnim(); V.k = +d.k; V.sel = null; render(); },
  'add-step'() { stopAnim(); V.sel = null; V.tool = 'move'; mutate(s => { ownSteps(s, V.line).push(newStep()); V.k = path(s, V.line).length; }); },
  'del-step'() { stopAnim(); V.sel = null; mutate(s => removeStep(s, V.k - 1)); },
  line(d) {
    stopAnim();
    if (V.view !== 'edit') { V.pick[V.view] = d.v; openReview(V.id, V.view); return; }
    V.line = d.v; V.sel = null;
    // En ouvrant une option, on va à son premier temps : c'est là qu'elle se distingue
    const n = editPath().length;
    if (d.v !== MAIN && V.k <= option(current(), d.v).at) V.k = option(current(), d.v).at + 1;
    V.k = Math.min(V.k, n);
    render();
  },
  'add-option'() { stopAnim(); addOption(); },
  'del-option'(d) { stopAnim(); V.sel = null; mutate(s => { const up = option(s, d.id).parent; removeOption(s, d.id); if (!hasLine(s, V.line)) V.line = up; V.k = Math.min(V.k, path(s, V.line).length); }); },
  color(d) { mutate(s => { option(s, d.id).color = +d.v; }); },
  'toggle-alt'() { V.showAlt = !V.showAlt; render(); },
  'preview-all'() { if (V.full) { endFull(); return; } stopAnim(); V.sel = null; playFull(0); },
  tool(d) { stopAnim(); V.tool = d.v; if (d.v === 'def') V.sel = null; render(); },
  give() { mutate(s => { s.start.ball = V.sel; }); },
  swaps() { openSwaps(); },
  'swap-a'(d) { V.swapSel = V.swapSel.includes(+d.r) ? V.swapSel.filter(x => x !== +d.r) : [...V.swapSel, +d.r]; openSwaps(true); },
  'swap-add'() { if (V.swapSel.length < 2) return; mutate(s => { s.swaps = cleanSwaps([...swapsOf(s), V.swapSel]); }); V.swapSel = []; openSwaps(true); },
  'swap-del'(d) { mutate(s => { s.swaps = swapsOf(s).filter((_, i) => i !== +d.i); if (!s.swaps.length) delete s.swaps; }); openSwaps(true); },
  side(d) { V.side = d.v; store.set('tm_systems_cote', V.side); openReview(V.id, V.view); },
  'swap-again'() { V.swapPick = 'random'; openReview(V.id, V.view); },
  'swap-base'() { V.swapPick = V.swapPick === 'base' ? 'random' : 'base'; openReview(V.id, V.view); },
  defense() { stopAnim(); V.tool = 'move'; V.showDef = true; V.sel = null; if (!current().start.def && V.k > 0) V.tool = 'def'; mutate(s => { if (s.start.def) delete s.start.def; else s.start.def = autoDefense(s); }); },
  'show-def'() { stopAnim(); V.showDef = !V.showDef; render(); },
  'clear-move'() { mutate(() => { delete editPath()[V.k - 1].moves[V.sel]; }); },
  undo() { stopAnim(); undo(); },
  preview() { if (V.full) endFull(); setLayer('ghosts', ''); setLayer('top', ''); animateStep(editFrame(), { done: () => { V.tmr = setTimeout(() => { if (V.view === 'edit' && $('#sxBoard') && !V.drag) drawEdit(); }, 700); } }); },
  // Révision
  mode(d) { openReview(V.id, d.v); },
  restart(d) { openReview(V.id, d.v); },
  'film-play'() { if (V.film.playing) { stopAnim(); drawFilm(); } else playFilm(); },
  'film-choose'(d) { const F = V.film; F.line = d.v; F.asked = F.k; playFilm(); },
  'fin-play'(d) { playFin(+d.i); },
  'fin-add'() { mutate(s => { const f = editFrame(); ownFins(s).push({ t: 'layup', r: f.ballAfter, when: '' }); }); },
  'fin-del'(d) { mutate(s => { ownFins(s).splice(+d.i, 1); }); },
  'fin-try'(d) { if (V.full) endFull(); const fr = frames(current(), V.line), x = finsOf(current(), V.line)[+d.i]; if (!x) return; V.sel = null; runFin(fr[fr.length - 1], x, { me: null, done: () => { if (V.view === 'edit' && $('#sxBoard') && !V.drag) { setLayer('top', ''); drawEdit(); } } }); },
  'film-prev'() { stopAnim(); const F = V.film; if (F.t < 0.15) F.k = Math.max(0, F.k - 1); F.t = 0; F.asked = -1; drawFilm(); },
  'film-next'() { stopAnim(); const F = V.film; if (!pendingChoice()) { F.k = Math.min(path(current(), F.line).length, F.k + 1); F.t = 0; } drawFilm(); },
  speed(d) { V.film.speed = +d.v; $$('[data-sys="speed"]').forEach(b => b.setAttribute('aria-pressed', String(+b.dataset.v === V.film.speed))); },
  'play-sec'(d) { V.play.sec = +d.v; render(); },
  'play-go'() { startRound(); },
  'play-ans'(d) { answerPlay(+d.i); },
  'play-on'() { V.play.phase = 'run'; render(); runPlay(); },
  'place-ok'() { validatePlace(); },
  'place-reset'() { Object.assign(V.place, NO_ANSWER); render(); },
  'place-tool'(d) { V.place.tool = d.v; if (d.v !== 'pass' && V.place.guess) V.place.screen = d.v === 'screen'; render(); },
  'place-next'() { nextPlace(); },
  'place-replay'() { replayPlace(); },
  'quiz-ans'(d) { const Q = V.quiz; Q.answer = +d.i; const q = Q.list[Q.i], ok = q.opts[Q.answer] === q.good; if (ok) Q.good++; if (q.read) { Q.reads = (Q.reads || 0) + 1; Q.readsGood = (Q.readsGood || 0) + (ok ? 1 : 0); } render(); },
  'quiz-next'() { const Q = V.quiz; stopAnim(); Q.i++; Q.answer = null; if (Q.i >= Q.list.length) recordProgress(current(), 'quiz', Math.round(100 * Q.good / Q.list.length)); render(); }
};
document.addEventListener('click', e => {
  const t = e.target.closest('[data-sys]');
  if (t && !t.disabled && CMD[t.dataset.sys]) CMD[t.dataset.sys](t.dataset);
});
// Textes : on enregistre pendant la frappe, sans redessiner (sinon on perdrait le curseur)
document.addEventListener('focusin', e => { if (e.target.matches('[data-text]')) V.textSnap = false; });
document.addEventListener('input', e => {
  const kind = e.target.dataset && e.target.dataset.text;
  if (!kind || V.view !== 'edit' || V.k < 1) return;
  if (!V.textSnap) { snapshot(); V.textSnap = true; const b = $('[data-sys="undo"]'); if (b) b.disabled = false; }
  const sys = current(), st = editPath()[V.k - 1], v = e.target.value;
  if (kind === 'finwhen') { const l = ownFins(sys), x = l[+e.target.dataset.i]; if (x) x.when = v.slice(0, LIMITS.when); }
  else if (kind === 'note') st.note = v.slice(0, LIMITS.note);
  else if (kind === 'when') {
    const o = option(sys, e.target.dataset.line); o.when = v.slice(0, LIMITS.when);
    $$(`[data-when="${o.id}"]`).forEach(x => { x.textContent = o.when || 'condition à écrire'; });
  } else if (kind === 'sinon') { if (v.trim()) st.sinon = v.slice(0, LIMITS.when); else delete st.sinon; }
  else if (V.sel) { if (v.trim()) st.cues[V.sel] = v.slice(0, LIMITS.cue); else delete st.cues[V.sel]; }
  touch();
});
document.addEventListener('change', e => {
  const t = e.target, kind = t.dataset && t.dataset.team;
  if (t.dataset && t.dataset.fin && V.view === 'edit') { const k = t.dataset.fin, i = +t.dataset.i; stopAnim(); mutate(s => { const l = ownFins(s); if (l[i]) l[i] = cleanFin({ ...l[i], [k]: k === 't' ? t.value : +t.value }); }); return; }
  if (kind === 'skill') changeTeam(x => { const j = x.joueuses.find(y => y.id === t.dataset.id); if (j) j[t.dataset.k] = note(+t.value); }, false);
  else if (kind === 'couleur') changeTeam(x => { x.couleurs[t.dataset.r] = t.value; }, false);
  else if (kind === 'terrain') changeTeam(x => putOn(x, +t.dataset.r, t.value));
  else if (kind === 'nom') {
    const j = team.joueuses.find(x => x.id === t.dataset.id), nom = cleanName(t.value);
    if (j && nom) changeTeam(() => { j.nom = nom; }, false);
    // on laisse passer un éventuel clic en cours avant de redessiner
    setTimeout(() => { if (V.view === 'team') render(); }, 150);
  }
});
document.addEventListener('submit', e => { if (e.target.id === 'sxTeamForm') { e.preventDefault(); addPlayer(); } });
document.addEventListener('submit', e => { if (e.target.id === 'sxForm') { e.preventDefault(); submitForm(); } });
document.addEventListener('DOMContentLoaded', load);
document.addEventListener('match-review', e => { if (systems.some(s => s.id === e.detail)) openReview(e.detail, 'place'); });

/** Un personnage a changé : même fichier, même enregistrement. */
function changed() { File_.dirty = isDirty(); autoSave(); updateFileStatus(); }
/** Ce que le match utilise : lecture des systèmes, dessin et effectif. */
const kit = { named, finsOf, finWho, finText, isThree, mirror, viewed, basePlayer, roster: () => team.joueuses, setFive(f) { five = f; }, drawPerm, permute, permLabel, boardFullHTML, fullLines, FULL_VIEW, TO_RIGHT, TO_LEFT, autoDefense, fromRel, force(on) { V.forceDef = on; }, MAIN, systems: () => systems, frames, path, lineIds, choicesAt, ownerAt, whenText, teamText, describe, moveKind, zone, buildQuiz, finisherOf, boardHTML, LEGEND, placeTokens, ballSpot,
  arrowsHTML, setLayer, animateStep, stopAnim, lineColor, nameOf, who, toWho, cap, esc, playerAt, roleAnswer, ROLE_NAME };
return { kit, openHelp, nameOf, changed, stop: stopAnim, _test: { aContourner, passage, nameText, named, finActs, runFin, cleanFin, autoFins, mirror, mirrorText, cleanSwaps, drawPerm, permute, permText, autoDefense, relTo, fromRel, hasReads, cleanTeam, get team() { return team; }, V, path, choicesAt, removeStep, mergeFile, parseText, fileText, File_, hasLine, lineIds, frames, frameAt, describe, gradePlace, buildQuiz, sanitize, importText, exampleSystem, zone, moveKind, get systems() { return systems; } } };
})();
