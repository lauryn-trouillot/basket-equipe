'use strict';
/* =========================================================================
   PERSONNAGES — créer, régler, choisir et enregistrer ses joueuses
   Le personnage actif est recopié dans PLAYER_STATS (moteur.js), que tout le
   jeu utilise. Réutilise $, $$, store, icon, openModal, closeModal, showScreen.
   ========================================================================= */
window.Persos = (() => {
const KEY = 'tm_persos', KEY_ACTIVE = 'tm_perso_actif', KEY_DEL = 'tm_persos_deleted', MAX = 20;
const clone = o => JSON.parse(JSON.stringify(o));
const esc = t => String(t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
let list = [], activeId = null, deleted = {}, fileIds = {};

/* Réglages chiffrés : [clé, libellé, min, max, unité]. Les qualités et réussites sont stockées de 0 à 1. */
const TAILLES = [['taille', 'Taille', 140, 215, 'cm'], ['envergure', 'Envergure', 140, 225, 'cm']];
const TIRS = [['troisPoints', 'Tir à 3 points', 5, 70], ['miDistance', 'Mi-distance', 5, 85], ['layup', 'Lay-up', 10, 95]];
const num = (v, min, max, def) => (Number.isFinite(v) ? Math.max(min, Math.min(max, v)) : def);

const displayName = p => p.nom || POSTES[p.poste].nom;
function fromPoste(poste, nom = '') { return { id: uid(), nom, poste, mainForte: 'droite', updatedAt: Date.now(), ...clone(POSTES[poste].perso) }; }
/** Reconstruit un personnage propre à partir de données non fiables. */
function sanitize(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const poste = POSTES[raw.poste] ? +raw.poste : 3, base = POSTES[poste].perso, R = raw.reussite || {}, M = raw.moves || {};
  const p = { id: typeof raw.id === 'string' && /^p[a-z0-9]{1,30}$/.test(raw.id) ? raw.id : uid(),
    nom: typeof raw.nom === 'string' ? raw.nom.trim().slice(0, 24) : '', poste,
    mainForte: raw.mainForte === 'gauche' ? 'gauche' : 'droite', updatedAt: Number.isFinite(raw.updatedAt) ? raw.updatedAt : 0,
    reussite: {}, moves: {} };
  TAILLES.forEach(([k, , a, b]) => { p[k] = Math.round(num(raw[k], a, b, base[k])); });
  Object.keys(QUALITES).forEach(k => { p[k] = num(raw[k], 0.05, 1, base[k]); });
  TIRS.forEach(([k, , a, b]) => { p.reussite[k] = num(R[k], a / 100, b / 100, base.reussite[k]); });
  MOVES_APPRIS.forEach(id => { p.moves[id] = [0, 1, 2].includes(M[id]) ? M[id] : base.moves[id] || 0; });
  return p;
}
const active = () => list.find(p => p.id === activeId) || list[0];
/** Note générale : qualités, adresse et bagage de moves. */
function overall(p) {
  const q = Object.keys(QUALITES).map(k => p[k]), moves = MOVES_APPRIS.reduce((s, id) => s + (p.moves[id] || 0), 0) / (2 * MOVES_APPRIS.length);
  const shots = [p.reussite.troisPoints / 0.5, p.reussite.miDistance / 0.65, p.reussite.layup / 0.85].map(v => Math.min(1, v));
  const avg = a => a.reduce((x, y) => x + y, 0) / a.length;
  return Math.round(100 * (0.5 * avg(q) + 0.35 * avg(shots) + 0.15 * (0.4 + 0.6 * moves)));
}
function apply() {
  const p = active();
  activeId = p.id;
  Object.assign(PLAYER_STATS, clone(p));
  store.set(KEY_ACTIVE, activeId);
}
function persist() {
  store.set(KEY, list);
  apply();
  if (window.Systemes) window.Systemes.changed();
}
function load() {
  list = (store.get(KEY, null) || []).map(sanitize).filter(Boolean);
  deleted = store.get(KEY_DEL, {}) || {};
  if (!list.length) {
    // Première ouverture : on reprend la fiche de l'ancienne version, si elle existe
    const old = store.get('tm_player', null), p = sanitize({ ...clone(PLAYER_STATS), ...(old || {}), id: 'p1', nom: '', poste: 3, updatedAt: old ? Date.now() : 0 });
    list = [p];
  }
  activeId = store.get(KEY_ACTIVE, list[0].id);
  apply();
}
/* ---------- Fichier du dossier (appelé par systemes.js) ---------- */
const mine = () => list.filter(p => p.updatedAt > 0);   // la fiche par défaut jamais modifiée ne compte pas
const isDirty = () => mine().some(p => fileIds[p.id] !== p.updatedAt) || Object.keys(fileIds).some(id => !list.some(p => p.id === id));
function markSaved() { fileIds = Object.fromEntries(mine().map(p => [p.id, p.updatedAt])); }
function mergeFile(raws, del) {
  fileIds = {};
  let changed = false;
  const untouched = list.length === 1 && list[0].updatedAt === 0;
  Object.entries(del && typeof del === 'object' ? del : {}).forEach(([id, t]) => {
    const p = list.find(x => x.id === id);
    if (!Number.isFinite(t) || !/^p[a-z0-9]{1,30}$/.test(id)) return;
    if (p && p.updatedAt <= t && list.length > 1) { list = list.filter(x => x !== p); changed = true; }
    if (!p || p.updatedAt <= t) deleted[id] = Math.max(deleted[id] || 0, t);
  });
  (Array.isArray(raws) ? raws : []).map(sanitize).filter(Boolean).forEach(p => {
    fileIds[p.id] = p.updatedAt;
    if (deleted[p.id] >= p.updatedAt) return;
    const i = list.findIndex(x => x.id === p.id);
    if (i < 0) { if (list.length < MAX) { list.push(p); changed = true; } }
    else if (p.updatedAt > list[i].updatedAt) { list[i] = p; changed = true; }
  });
  store.set(KEY_DEL, deleted);
  if (!changed) return;
  if (untouched) {
    list = list.filter(p => p.updatedAt > 0 || list.length === 1);
    activeId = list.slice().sort((a, b) => b.updatedAt - a.updatedAt)[0].id;
  }
  store.set(KEY, list);
  apply(); buildSetup();
  if ($('#screenPerso').classList.contains('active')) render();
}

/* ---------- Carte sur l'écran d'accueil ---------- */
function chips(cmd) {
  return list.map(p => `<button data-perso="${cmd}" data-id="${p.id}" aria-pressed="${p.id === activeId}"><b>${esc(displayName(p))}</b><small>${POSTES[p.poste].nom} · ${metres(p.taille)}</small></button>`).join('');
}
function renderCard() {
  const p = active();
  $('#persoPick').innerHTML = list.length > 1 ? chips('use') : '';
  $('#persoPick').hidden = list.length < 2;
  $('#persoNom').textContent = displayName(p);
  $('#persoPoste').textContent = p.nom ? POSTES[p.poste].nom : `Poste ${p.poste}`;
  $('#ovr').textContent = overall(p);
  $('#playerHand').textContent = `Main forte : ${p.mainForte}`;
  const names = l => MOVES_APPRIS.filter(id => p.moves[id] === l).map(id => MOVES[id].label).join(', ');
  $('#persoMoves').innerHTML = `<p><b>Maîtrisés :</b> ${names(2) || 'aucun pour l’instant'}</p><p class="muted"><b>En apprentissage :</b> ${names(1) || 'aucun'}</p>`;
}

/* ---------- Écran « Mon personnage » ---------- */
const slider = (group, k, label, min, max, value, unit) => `<div class="px-slider"><label for="px-${k}">${label}</label><output id="pxo-${k}">${value}${unit}</output>
  <input id="px-${k}" type="range" min="${min}" max="${max}" step="1" value="${value}" data-perso-range="${group}" data-k="${k}" data-unit="${unit}"></div>`;
function render() {
  const p = active();
  const fam = f => {
    const ids = Object.keys(MOVES).filter(id => MOVES[id].famille === f && !MOVES[id].base && !MOVES[id].cle), bases = Object.keys(MOVES).filter(id => MOVES[id].famille === f && MOVES[id].base);
    return `<div class="px-fam"><h4>${FAMILLES[f]}</h4>${bases.length ? `<p class="small muted">Toujours acquis : ${bases.map(id => MOVES[id].label).join(', ')}.</p>` : ''}${ids.map(id => `<div class="px-move"><div>${icon(id)}<span><b>${MOVES[id].label}</b><small>${Object.values(MOVES[id].tip)[0]}</small></span></div>
      <div class="px-lvl" role="group" aria-label="${MOVES[id].label}">${NIVEAUX.map((n, l) => `<button data-perso="level" data-id="${id}" data-v="${l}" aria-pressed="${p.moves[id] === l}">${n}</button>`).join('')}</div></div>`).join('')}</div>`;
  };
  $('#persoRoot').innerHTML = `<button class="link sx-back" data-perso="back">← Retour</button>
    <div class="sx-head"><h2 id="persoTitle">Mon personnage</h2><button class="btn primary" data-perso="play">Jouer avec ${esc(displayName(p))}</button></div>
    <div class="px-chips">${chips('use')}${list.length < MAX ? '<button class="add" data-perso="new"><b>+ Nouveau personnage</b></button>' : ''}</div>
    <div class="px-grid"><div>
      <div class="card"><div class="sx-field"><label for="pxNom">Nom</label><input id="pxNom" maxlength="24" value="${esc(p.nom)}" placeholder="${POSTES[p.poste].nom}" autocomplete="off"></div>
        <p class="px-lbl">Poste</p><div class="px-postes" role="group" aria-label="Poste">${Object.entries(POSTES).map(([k, q]) => `<button data-perso="poste" data-v="${k}" aria-pressed="${p.poste === +k}"><b>${k}</b>${q.nom}</button>`).join('')}</div>
        <p class="small muted">${POSTES[p.poste].resume} Le poste règle la taille des défenseurs et ton point de départ (pick & roll, écran à poser, sans ballon, aile ou poste bas).</p>
        <button class="link px-type" data-perso="preset">Appliquer le profil type « ${POSTES[p.poste].nom} »</button></div>
      <div class="card"><h3>Gabarit</h3>${TAILLES.map(([k, l, a, b, u]) => slider('taille', k, l, a, b, p[k], ` ${u}`)).join('')}
        <p class="px-lbl">Main forte</p><div class="seg two" role="group" aria-label="Main forte">${['droite', 'gauche'].map(h => `<button data-perso="hand" data-v="${h}" aria-pressed="${p.mainForte === h}">${h === 'droite' ? 'Droite' : 'Gauche'}</button>`).join('')}</div></div>
      <div class="card"><h3>Qualités</h3>${Object.entries(QUALITES).map(([k, l]) => slider('qualite', k, l, 5, 100, pct(p[k]), '')).join('')}</div>
      <div class="card"><h3>Adresse sans défenseur</h3>${TIRS.map(([k, l, a, b]) => slider('tir', k, l, a, b, pct(p.reussite[k]), ' %')).join('')}</div>
    </div><div>
      <div class="card"><div class="card-title"><h3>Mes moves</h3><span class="pill" id="pxOvr">Général ${overall(p)}</span></div>
        <p class="small muted">Un move « pas acquis » n’est pas proposé en jeu. « En apprentissage », il passe moins souvent et le coach en tient compte.</p>
        ${['feinte', 'dribble', 'course', 'ecran', 'pose', 'attaque', 'poste', 'tir', 'passe'].map(fam).join('')}</div>
      <div class="px-foot"><button class="link" data-perso="copy">Dupliquer</button>${list.length > 1 ? '<button class="link" data-perso="ask-del">Supprimer ce personnage</button>' : ''}</div>
    </div></div>`;
}
/** Enregistre une modification. redraw : redessine l'écran (inutile pendant qu'on glisse un curseur). */
function change(fn, redraw = true) {
  const p = active();
  fn(p); p.updatedAt = Date.now();
  persist();
  if (redraw) { const y = window.scrollY; render(); window.scrollTo(0, y); } else $('#pxOvr').textContent = `Général ${overall(p)}`;
}
function addPerso(p) { list.push(p); activeId = p.id; persist(); render(); window.scrollTo({ top: 0 }); }

const CMD = {
  open() { clearTimers(); stopDecisionTimer(); ui.busy = false; showScreen('screenPerso'); render(); },
  back() { buildSetup(); showScreen('screenSetup'); },
  play() { buildSetup(); startPossession(); },
  use(d) { activeId = d.id; apply(); buildSetup(); if ($('#screenPerso').classList.contains('active')) render(); },
  new() {
    ui.modalOnClose = null;
    openModal('Nouveau personnage', `<p>Choisis un poste : tu pars d’un profil type, que tu peux ensuite entièrement régler.</p><div class="px-new">${Object.entries(POSTES).map(([k, q]) => `<button class="btn" data-perso="create" data-v="${k}"><span><b>${k} · ${q.nom}</b><small>${q.resume}</small></span></button>`).join('')}</div>`);
  },
  create(d) { closeModal(); addPerso(fromPoste(+d.v)); },
  copy() { const p = clone(active()); addPerso({ ...p, id: uid(), nom: `${displayName(p)} 2`.slice(0, 24), updatedAt: Date.now() }); },
  'ask-del'() { ui.modalOnClose = null; openModal('Supprimer ?', `<p>« ${esc(displayName(active()))} » sera effacé définitivement.</p>`, '<div class="btn-row"><button class="btn" data-cmd="close">Garder</button><button class="btn primary" data-perso="del">Supprimer</button></div>'); },
  del() { if (list.length < 2) return; const p = active(); list = list.filter(x => x !== p); deleted[p.id] = Date.now(); store.set(KEY_DEL, deleted); activeId = list[0].id; closeModal(); persist(); render(); },
  poste(d) { change(p => { p.poste = +d.v; }); },
  preset() { change(p => Object.assign(p, clone(POSTES[p.poste].perso))); },
  hand(d) { change(p => { p.mainForte = d.v; }); },
  level(d) { change(p => { p.moves[d.id] = +d.v; }); }
};
document.addEventListener('click', e => { const t = e.target.closest('[data-perso]'); if (t && CMD[t.dataset.perso]) CMD[t.dataset.perso](t.dataset); });
document.addEventListener('input', e => {
  const t = e.target;
  if (t.id === 'pxNom') { change(p => { p.nom = t.value.trim().slice(0, 24); }, false); return; }
  const g = t.dataset && t.dataset.persoRange;
  if (!g) return;
  $(`#pxo-${t.dataset.k}`).textContent = `${t.value}${t.dataset.unit}`;
  change(p => { if (g === 'taille') p[t.dataset.k] = +t.value; else if (g === 'tir') p.reussite[t.dataset.k] = +t.value / 100; else p[t.dataset.k] = +t.value / 100; }, false);
});
/** Import d'un autre fichier : on fusionne sans croire que le fichier du dossier a changé. */
function importList(raws) { const keep = fileIds; mergeFile(raws, null); fileIds = keep; }
return { load, renderCard, mergeFile, importList, isDirty, markSaved, export: () => ({ personnages: mine(), personnagesSupprimes: deleted }), _test: { sanitize, get list() { return list; }, active } };
})();
