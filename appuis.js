'use strict';
/* =========================================================================
   APPUIS — lire la défenseuse : pieds, main dans la ligne de passe, orientation

   Les pieds : au même niveau, elle glisse des deux côtés. Un pied avancé : pour te suivre de ce
   côté-là, elle doit pivoter. C'est le côté à attaquer.
   La main : dans la ligne de passe, la passe est risquée. Sinon, elle est sûre.
   ========================================================================= */
const PIED_PLUS = 0.18, PIED_MOINS = 0.24, ZONES_PIEDS = ['aile', 'tete', 'recep', 'route'];
/** Côté ouvert, vu de toi : son pied droit est devant ta gauche. */
const footSide = d => (d.pied === 'droit' ? 'gauche' : d.pied === 'gauche' ? 'droite' : null);
/** Ce que ses pieds changent quand tu attaques vers ta droite ou ta gauche. */
const piedBonus = (d, side) => { const f = footSide(d); return !f ? 0 : f === side ? PIED_PLUS : -PIED_MOINS; };
const piedText = d => (d.pied === 'droit' ? 'pied droit avancé' : d.pied === 'gauche' ? 'pied gauche avancé' : 'au même niveau');
const A_PLAT = { agressif: 0.28, passif: 0.60, grand: 0.60, collant: 0.36 };
/** Nouvelle situation : comment elle pose ses pieds, et quelles passes sont coupées. */
function lirePositions(s) {
  const d = s.def, p = d.posture;
  d.pied = 'neutre';
  const posed = s.zone === 'aile' || s.zone === 'tete' ? p === 'colle' || p === 'retrait' : s.zone === 'route' ? s.read === 'carre' || s.read === 'recule' : s.zone === 'recep' ? s.open !== 'ouvert' : false;
  if (posed) {
    if (d.shade !== 'neutre' && s.zone === 'aile') { if (roll(0.35)) d.pied = handOf(otherSide(d.shade)) === 'gauche' ? 'droit' : 'gauche'; }   // décalée d'un côté : si un pied avance, c'est l'autre
    else if (!roll(s.zone === 'recep' ? (s.open === 'sprint' ? 0.15 : 0.4) : A_PLAT[d.profile] || 0.45)) d.pied = roll(0.5) ? 'droit' : 'gauche';
  }
  placerEquipe(s);   // equipe.js
  return s;
}
/** Passe vers une joueuse dont la défenseuse a la main dans la ligne : bien plus risquée. */
function passeCoupee(s, out) {
  const t = out.branches.find(b => b.target && b.end !== 'perte'), i = out.branches.findIndex(b => b.end === 'perte' && b.turnover === 'interception');
  const o = t && !s.futur && s.off && s.off[t.target];
  if (!o || i < 0 || (s.zone === 'raquette' && s.help > 0 && s.par === t.target)) return out;   // celle qui aide a laissé sa joueuse seule
  const old = out.branches[i].p, neu = o.m === 'coupe' ? Math.min(0.6, old + 0.17) : o.m === 'serre' ? old : old * 0.8, k = (1 - neu) / (1 - old || 1);
  // Sa défenseuse a reculé : la coéquipière tire mieux. Elle est contre elle : moins bien.
  const im = out.branches.findIndex(b => b.end === 'panier'), ir = out.branches.findIndex(b => b.end === 'rate'), both = im >= 0 && ir >= 0 ? out.branches[im].p + out.branches[ir].p : 0, made = both ? clamp(out.branches[im].p / both + (o.m === 'aide' ? 0.04 : o.m === 'serre' ? -0.03 : 0), 0.05, 0.9) : 0;
  out.branches = out.branches.map((b, j) => ({ ...b, p: j === i ? neu : both && j === im ? both * made * k : both && j === ir ? both * (1 - made) * k : b.p * k }));
  if (both && out.secondary) out.secondary = { ...out.secondary, prob: made };
  if (/passe arrive/.test(out.probLabel)) out.prob = 1 - neu;
  return out;
}
/* ---------- Verdict du coach ---------- */
const VERS = { drive: x => x.hand, attaquerco: x => x.hand, inout: x => x.hand, hesi: x => x.hand, cross: x => x.handO, jambes: x => x.handO, dos: x => x.handO, spin: x => x.handO, sans: x => x.out };
Object.entries(VERS).forEach(([id, vers]) => {
  const old = LECTURES[id], feet = x => x.foot && ZONES_PIEDS.includes(x.zone);
  LECTURES[id] = {
    pour: x => [[feet(x) && x.foot === vers(x), `Son pied ${x.pied} est avancé : tu attaques ce côté-là (ta ${x.foot}), il doit pivoter pour te suivre.`], ...old.pour(x)],
    contre: x => [[feet(x) && x.p === 'colle' && x.foot !== vers(x), `Son pied ${x.pied} est avancé : c’est ta ${x.foot} qu’il fallait attaquer, pas l’autre côté.`, 'pied'], ...old.contre(x)]
  };
});
{ const old = LECTURES.passe; LECTURES.passe = { pour: old.pour, contre: x => [[x.denied, 'Sa défenseuse a la main dans la ligne de passe : cette passe était risquée.', 'passe_coupee'], ...old.contre(x)] }; }

/* ---------- Le symbole : une défenseuse vue du dessus, au feutre ----------
   Dessinée tournée vers la droite ; on la fait pivoter vers ce qu'elle regarde. */
const Sym = {
  html: (k = 1) => `<g class="sym"><g class="sym-in" transform="scale(${k})"><path class="pied pg" d="M4 -6.5L11.5 -6.5"/><path class="pied pd" d="M4 6.5L11.5 6.5"/><path class="bras bg" d="M3 -10L14 -13"/><path class="bras bd" d="M3 10L14 13"/><path class="main mg" d="M2 -11L9 -20"/><path class="main md" d="M2 11L9 20"/><ellipse class="dos" rx="5.4" ry="12"/><circle class="tete" cx="1" r="4.4"/></g></g>`,
  /** a = ce qu'elle regarde (radians) ; pied = droit, gauche ou neutre ; main = côté du bras tendu (-1, 0, 1) ; bras = bras levés. */
  set(el, { a, pied, main, bras }) {
    const g = el && el.querySelector('.sym'); if (!g) return;
    if (a !== undefined && Number.isFinite(a)) { let t = g._a === undefined ? a : g._a + Math.atan2(Math.sin(a - g._a), Math.cos(a - g._a)); g._a = t; g.style.transform = `rotate(${(t * 180 / Math.PI).toFixed(1)}deg)`; }
    if (pied !== undefined) { g.classList.toggle('droit', pied === 'droit'); g.classList.toggle('gauche', pied === 'gauche'); }
    if (main !== undefined) { g.classList.toggle('main-g', main < 0); g.classList.toggle('main-d', main > 0); }
    if (bras !== undefined) g.classList.toggle('bras-l', !!bras);
  }
};
[['#tokDef', 1.12], ['#tokHelp', 1], ['#tok_y1', 0.95], ['#tok_y2', 0.95], ['#tok_y3', 0.95]].forEach(([id, k]) => { const b = document.querySelector(`${id} .body`); if (b) b.insertAdjacentHTML('beforeend', Sym.html(k)); });
