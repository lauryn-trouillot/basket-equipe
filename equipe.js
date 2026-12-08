'use strict';
/* =========================================================================
   ÉQUIPE — ce que fait chacune des quatre autres défenseuses

   Trois façons de défendre une joueuse qui n'a pas le ballon :
     coupe : main dans la ligne de passe. La passe est risquée, mais elle n'aide pas.
     serre : contre sa joueuse. Elle n'aide presque pas.
     aide  : elle a reculé vers la raquette et regarde le ballon. Si tu passes, elle vient.
   Qui vient aider : celle qui est en aide, la plus proche de ton chemin. Sa joueuse se libère.
   Les chances dépendent de leurs places, visibles avant le drive ; il reste une part de hasard.
   ========================================================================= */
const PLACES = ['meneuse', 'aile', 'interieure', 'extra'];
const HABITUDES = { pressing: { coupe: 0.48, serre: 0.30, aide: 0.22 }, mixte: { coupe: 0.24, serre: 0.26, aide: 0.50 }, repli: { coupe: 0.08, serre: 0.16, aide: 0.76 } };
const LOIN = { interieure: 66, aile: 92, meneuse: 84, extra: 94 };   // distance à ton chemin, quand le terrain n'est pas dessiné
const habitude = s => s.habitude || (s.habitude = weightedPick({ agressif: { pressing: 0.5, mixte: 0.4, repli: 0.1 }, collant: { pressing: 0.45, mixte: 0.4, repli: 0.15 }, passif: { pressing: 0.1, mixte: 0.4, repli: 0.5 }, grand: { pressing: 0.1, mixte: 0.4, repli: 0.5 } }[s.def.profile] || { mixte: 1 }));
/** Nouvelle situation : certaines changent de place, les autres gardent leur façon de défendre. */
function placerEquipe(s) {
  const w = HABITUDES[habitude(s)], old = s.off || {}, two = s.zone === 'pnr' && (s.cover === 'sortie' || s.cover === 'trappe');
  s.off = {};
  PLACES.forEach(k => {
    let m = old[k] && Math.random() > 0.35 ? old[k].m : weightedPick(w);
    if (k === 'interieure' && m === 'coupe') m = 'serre';               // près du cercle, elle ne coupe pas une passe lointaine
    if (k === 'aile' && two) m = 'aide';                                // deux sur le ballon : les autres tournent
    s.off[k] = { m, d: old[k] ? old[k].d : null };
  });
  s.deny = Object.fromEntries(PLACES.map(k => [k, s.off[k].m === 'coupe']));
}
/** Le chemin vers le cercle : quel couloir, et qui en est la plus proche. */
const couloir = s => `${s.lane || s.wing}${s.driveDir || 'milieu'}`;
const loinDe = (s, k) => { const o = s.off && s.off[k]; return o && o.d && o.d[couloir(s)] !== undefined ? o.d[couloir(s)] : LOIN[k]; };
function chanceAide(s, k) {
  const o = s.off && s.off[k], d = loinDe(s, k); if (!o) return 0;
  if (o.m === 'aide') return d <= 34 ? 0.92 : d <= 105 ? 0.92 - (d - 34) / 71 * 0.84 : 0.05;
  return o.m === 'serre' ? (d <= 70 ? 0.18 : 0.03) : 0.02;
}
/** Les aides possibles, de la mieux placée à la moins bien : [{ p, help, par }], et le reste sans aide. */
function aides(s, k = 1) {
  const list = PLACES.map(id => ({ id, p: clamp01(chanceAide(s, id) * k), d: loinDe(s, id) })).filter(x => x.p > 0.015).sort((a, b) => b.p - a.p || a.d - b.d), out = [];
  let rest = 1;
  list.forEach(x => { const p = rest * x.p; out.push({ p, help: x.d <= 36 && s.off[x.id].m === 'aide' ? 2 : 1, par: x.id }); rest -= p; });
  out.push({ p: rest, help: 0 });
  return out;
}
const PAR_NOM = { interieure: 'l’intérieure', aile: 'l’extérieure', meneuse: 'la meneuse', extra: 'l’autre extérieure' };
const parNom = (s, k) => (k === 'meneuse' && (s.history && s.history.length ? s.history[0].before.zone : s.zone) === 'tete' ? 'l’extérieure de l’autre côté' : PAR_NOM[k] || PAR_NOM.interieure);
/** Pourquoi personne ne vient. */
function sansAide(s) {
  const ms = PLACES.map(k => s.off && s.off[k] && s.off[k].m);
  return ms.includes('aide') ? 'Celle qui pouvait aider était trop loin' : 'Elles collaient toutes leurs joueuses, personne n’était en aide';
}
/** Celle qui te défend le plus le chemin, pour l'annoncer : { k, p } ou null. */
const meilleureAide = s => { if (!s.off) return null; const l = PLACES.map(k => ({ k, p: chanceAide(s, k), d: loinDe(s, k) })).sort((a, b) => b.p - a.p); return l[0] && l[0].p >= 0.4 ? l[0] : null; };
/* ---------- Verdict ---------- */
Object.keys(VERS).forEach(id => {
  const old = LECTURES[id], duel = x => ['aile', 'tete', 'recep', 'route'].includes(x.zone);
  LECTURES[id] = { pour: x => [...old.pour(x), [duel(x) && x.seule, 'Personne n’est en aide derrière lui : si tu le passes, tu vas jusqu’au cercle.']], contre: x => [...old.contre(x).slice(0, -1), [duel(x) && x.gardee, 'Une défenseuse t’attendait en aide sur ce chemin : le drive menait sur elle.', 'ignore_aide'], ...old.contre(x).slice(-1)] };
});
