'use strict';
/* =========================================================================
   MODE DÉFENSE — tu défends, l'attaque s'adapte
   Deux parties : le moteur (DEF, sans affichage, testable seul) et l'écran.

   Même principe que l'attaque : defPlan(s, choix) liste tout ce qui peut
   arriver. Le coach compare les points que chaque choix fait encaisser en
   moyenne, avec TES qualités et celles de l'attaquante. Moins, c'est mieux.
   ========================================================================= */
const DEF = (() => {
const PROFILES = {
  shooteuse: { nom: 'Shooteuse', resume: 'Très adroite de loin, drive peu.', t3: 0.46, mid: 0.50, lay: 0.60, vit: 0.62, force: 0.48, feinte: 0.22, roul: 0.50, taille: 174, envergure: 176 },
  driveuse:  { nom: 'Driveuse', resume: 'Explosive vers le cercle, tire peu de loin.', t3: 0.26, mid: 0.40, lay: 0.72, vit: 0.92, force: 0.60, feinte: 0.30, roul: 0.52, taille: 172, envergure: 175 },
  complete:  { nom: 'Complète', resume: 'Tire et drive : il faut choisir ce que tu laisses.', t3: 0.38, mid: 0.46, lay: 0.67, vit: 0.80, force: 0.58, feinte: 0.36, roul: 0.56, taille: 176, envergure: 179 },
  interieure:{ nom: 'Intérieure', resume: 'Grande et forte, joue près du cercle.', t3: 0.22, mid: 0.42, lay: 0.70, vit: 0.50, force: 0.86, feinte: 0.28, roul: 0.64, taille: 187, envergure: 191 }
};
const DECALAGE = { 1: -6, 2: -3, 3: 0, 4: 5, 5: 9 };
const SITUATIONS = {
  porteuse: { nom: 'Face à la porteuse', sub: '1 contre 1 à l’aile' },
  closeout: { nom: 'Closeout', sub: 'elle vient de recevoir' },
  ecran:    { nom: 'Défendre l’écran', sub: 'pick & roll' },
  poste:    { nom: 'Poste bas', sub: 'elle est dos au panier' },
  aide:     { nom: 'Côté aide', sub: 'une coéquipière est battue' },
  loin:     { nom: 'Loin du ballon', sub: 'ta joueuse n’a pas le ballon' }
};
const FT = 0.68;   // réussite aux lancers francs
const clampP = (v, a = 0.03, b = 0.95) => Math.max(a, Math.min(b, v));
const me = () => PLAYER_STATS;
/** Gêne de bras : 0 = elle te dépasse de beaucoup, 1 = tu la dépasses de beaucoup. */
const reach = A => clamp01(0.5 + (gabarit(me()) - gabarit(A)) / 24);
const lateral = () => 0.75 * me().vitesse + 0.25 * me().detente;

function newPlay(opts = {}) {
  const situation = SITUATIONS[opts.situation] ? opts.situation : pickRandom(Object.keys(SITUATIONS));
  let pid = PROFILES[opts.profile] ? opts.profile : pickRandom(Object.keys(PROFILES));
  if (!PROFILES[opts.profile]) {   // au hasard, mais crédible pour la situation
    if (situation === 'poste') pid = pickRandom(['interieure', 'interieure', 'complete']);
    else if (situation === 'ecran' || situation === 'aide' || situation === 'loin') pid = pickRandom(['shooteuse', 'driveuse', 'complete']);
  }
  const k = DECALAGE[me().poste] || 0, b = PROFILES[pid], j = v => clampP(v + (Math.random() * 2 - 1) * 0.03, 0.05, 0.98);
  const make = (id, b) => ({ ...b, id, t3: j(b.t3), mid: j(b.mid), lay: j(b.lay), vit: j(b.vit), force: j(b.force), feinte: j(b.feinte), taille: b.taille + k, envergure: b.envergure + k,
    prefere: Math.random() < 0.7 ? 'forte' : 'faible', epaule: Math.random() < 0.5 ? 'milieu' : 'fond' });
  const A = make(pid, b);
  const s = { situation, node: situation, A, wing: Math.random() < 0.5 ? 'gauche' : 'droite', adv: 0, c: 1, near: true, history: [], over: false, points: 0, outcome: null, log: '', cinq: opts.cinq === true || (opts.cinq !== false && Math.random() < 0.5), tienne: null };
  if (situation === 'loin') { const t = pickRandom(['shooteuse', 'driveuse', 'complete']); s.tienne = make(t, PROFILES[t]); s.mine = s.tienne.t3; s.loin = Math.random() < 0.5; s.rimmer = false; s.grande = Math.random() < 0.5; }
  if (situation === 'ecran') s.roller = clampP(0.50 + Math.random() * 0.16, 0.3, 0.8);
  if (situation === 'aide') { s.mine = clampP(0.24 + Math.random() * 0.22, 0.1, 0.5); s.loin = Math.random() < 0.5; s.rimmer = Math.random() < 0.3; s.grande = Math.random() < 0.5; }
  if (situation === 'closeout') s.dist = Math.random() < 0.5 ? 'loin' : 'moyen';
  return s;
}

/* Branches : { p, text, end?, points?, set? } — end : panier, stop (arrêt), vol, contre, rebond, lancers */
const end = (p, type, text, points = 0) => ({ p, end: type, text, points });
const next = (p, text, set) => ({ p, text, set });
/** Un tir : panier, contré, ou manqué → rebond à jouer. */
function shot(prob, pts, block, texts, near = true) {
  const miss = 1 - prob;
  return [end(prob, 'panier', texts[0], pts), end(miss * block, 'contre', 'Contré ! Superbe défense.', 0), next(miss * (1 - block), texts[1], { node: 'rebond', near })];
}
const fouls = (p, text) => [end(p * FT * FT, 'lancers', `${text} Elle met les deux lancers.`, 2), end(p * 2 * FT * (1 - FT), 'lancers', `${text} Un lancer sur deux.`, 1), end(p * (1 - FT) * (1 - FT), 'lancers', `${text} Elle manque les deux lancers !`, 0)];
/** La passe vers une coéquipière : une fin simple, à hauteur d'une attaque moyenne. */
const swing = (p, text, v = 0.40, pts = 2) => [end(p * v, 'panier', `${text} Sa coéquipière marque.`, pts), end(p * (1 - v), 'stop', `${text} Le tir suivant est manqué.`, 0)];
const scale = (p, list) => list.map(b => ({ ...b, p: b.p * p }));

const CHOICES = {
  loin:     { coller: 'Coller ta joueuse (interdire la passe)', placer: 'Te placer en aide, entre elle et le ballon', tricher: 'Tricher pour intercepter la passe' },
  porteuse: { colle: 'Coller', colleFort: 'Coller et fermer sa main forte', bras: 'À distance de bras', brasFort: 'À distance, fermer sa main forte', recule: 'Reculer de deux pas' },
  closeout: { sprint: 'Sprinter jusqu’à elle', pas: 'Sprint puis petits pas, main haute', loin: 'S’arrêter à distance' },
  tirfeinte:{ main: 'Main haute, pieds au sol', saute: 'Sauter au contre', reculer: 'Reculer d’un pas' },
  drive:    { glisse: 'Glisser et couper la route', oriente: 'L’orienter vers l’aide', voler: 'Tenter de voler le ballon', faute: 'Faire faute' },
  poste:    { milieu: 'Fermer le milieu', fond: 'Fermer la ligne de fond', devant: 'Passer devant elle', reculer: 'Reculer d’un pas' },
  ecran:    { dessus: 'Passer au-dessus', dessous: 'Passer dessous', change: 'Changer', deux: 'Prendre à deux' },
  aide:     { aider: 'Monter sur la porteuse (aider)', feinter: 'Un pas vers elle, puis revenir (feinter l’aide)', rester: 'Rester sur ta joueuse (B)' },
  rebond:   { box: 'Écran retard, puis ballon', ballon: 'Aller droit au ballon', partir: 'Partir en contre-attaque' }
};
const TIPS = {
  coller: 'Ta joueuse ne reçoit pas, mais tu ne peux plus aider au cercle.', placer: 'Tu vois le ballon et ta joueuse : tu peux aider, et revenir si elle reçoit.', tricher: 'Tu joues la passe : le ballon, ou une joueuse seule derrière toi.',
  colle: 'Tu empêches le tir, mais elle peut partir en dribble.', colleFort: 'Tu empêches le tir et tu l’obliges à partir main faible.', bras: 'Un bras d’écart : tu gênes le tir et tu peux reculer.', brasFort: 'Un bras d’écart, décalée pour l’envoyer main faible.', recule: 'Tu protèges le cercle et tu laisses le tir.',
  sprint: 'Tu arrives vite, mais tu ne peux plus freiner.', pas: 'Tu cours, puis tu freines à petits pas, main haute.', loin: 'Tu restes assez loin pour ne pas te faire passer.',
  main: 'Tu gênes sans sauter : si c’est une feinte, tu es encore là.', saute: 'Tu peux contrer… ou t’envoler sur la feinte.', reculer: 'Tu te protèges du drive et tu laisses de l’espace.',
  glisse: 'Tu restes entre elle et le cercle.', oriente: 'Tu la pousses là où ta coéquipière attend.', voler: 'Tu tends la main : le ballon, ou le vide.', faute: 'Tu arrêtes l’action, deux lancers.',
  milieu: 'Tu l’obliges à jouer ligne de fond.', fond: 'Tu l’obliges à jouer au milieu.', devant: 'Tu l’empêches de recevoir ; attention à la passe lobée.',
  dessus: 'Tu suis la porteuse : pas de tir facile, mais tu es derrière.', dessous: 'Tu coupes sous l’écran : tu protèges le cercle et tu laisses le tir.', change: 'Vous échangez vos joueuses.', deux: 'Vous êtes deux sur la porteuse : quelqu’un est libre.',
  aider: 'Tu quittes B et tu te mets entre A et le cercle.', feinter: 'Tu fais un pas vers A pour la freiner, puis tu reviens sur B.', rester: 'Tu restes avec B et tu laisses A aux autres.',
  box: 'Tu bloques d’abord ta joueuse, ensuite le ballon.', ballon: 'Tu fonces au ballon sans bloquer.', partir: 'Tu pars devant en espérant le rebond.'
};

function attackChoice(list) {   // elle choisit surtout ce qui lui rapporte, pas toujours
  const w = list.map(x => Math.exp(3.2 * x.v)), sum = w.reduce((a, b) => a + b, 0);
  return list.map((x, i) => ({ ...x, p: w[i] / sum }));
}
/** Espace laissé : 0 collée, 1 un bras, 2 loin → qualité de son tir à 3 points. */
const threeAt = (A, c) => A.t3 * [0.56, 0.76, 1.02][c] * (1 - (c < 2 ? 0.26 * reach(A) : 0.05));
function defPlan(s, a) {
  const A = s.A, L = reach(A), slide = lateral() - A.vit;
  const out = { prob: 0, label: '', branches: [] };
  switch (s.node) {
    case 'porteuse': {
      const c = { colle: 0, colleFort: 0, bras: 1, brasFort: 1, recule: 2 }[a], fort = a === 'colleFort' || a === 'brasFort';
      // Fermer sa main forte marche si elle la préfère ; sinon tu lui ouvres son côté
      const side = fort ? (A.prefere === 'forte' ? -0.16 : 0.12) : 0;
      const adv = [0.24, 0.02, -0.24][c] - slide * 0.7 + side;
      const list = attackChoice([{ k: 'tir', v: 3 * threeAt(A, c) }, { k: 'drive', v: 0.80 + adv * 0.75 + (A.lay - 0.62) }, { k: 'passe', v: 0.62 }]);
      out.branches = list.flatMap(x => x.k === 'tir' ? [next(x.p, 'Elle lève le ballon : tir ou feinte ?', { node: 'tirfeinte', c, adv: 0 })]
        : x.k === 'drive' ? [next(x.p, adv > 0.12 ? 'Elle part en dribble : elle a déjà une demi-avance.' : adv < -0.12 ? 'Elle part en dribble : tu es bien placée.' : 'Elle part en dribble, à ta hauteur.', { node: 'drive', adv })]
        : swing(x.p, 'Rien d’ouvert : elle ressort le ballon.', 0.36));
      return out;
    }
    case 'closeout': {
      const far = s.dist === 'loin', c = { sprint: 0, pas: 1, loin: 2 }[a], adv = { sprint: 0.34, pas: far ? 0.10 : 0.0, loin: -0.22 }[a] - slide * 0.6;
      const q = { sprint: 0.64, pas: far ? 0.86 : 0.76, loin: 1.04 }[a];
      const list = attackChoice([{ k: 'tir', v: 3 * A.t3 * q }, { k: 'drive', v: 0.78 + adv * 0.75 + (A.lay - 0.62) }, { k: 'passe', v: 0.58 }]);
      out.branches = list.flatMap(x => x.k === 'tir' ? [next(x.p, 'Elle lève le ballon : tir ou feinte ?', { node: 'tirfeinte', c, adv: a === 'sprint' ? 0.16 : 0 })]
        : x.k === 'drive' ? [next(x.p, adv > 0.12 ? 'Elle attaque ton retour : tu es en retard.' : 'Elle attaque, mais tu es équilibrée.', { node: 'drive', adv })]
        : swing(x.p, 'Elle fait tourner le ballon.', 0.37));
      return out;
    }
    case 'tirfeinte': {
      const fake = clampP(A.feinte * [1.5, 1.25, 0.6][s.c]), real = 1 - fake, base = threeAt(A, s.c);
      out.label = 'Chance que son tir rentre';
      if (a === 'main') {
        const p = clampP(base * (1 - [0.12, 0.12, 0.05][s.c] - 0.12 * L)); out.prob = p;
        out.branches = [...scale(real, shot(p, 3, 0.04 + 0.08 * L * me().detente, ['Elle tire avec ta main sur son visage… et marque.', 'Elle tire, gênée par ta main : manqué. Rebond !'])), next(fake, 'C’était une feinte ! Tu es restée au sol, elle part en dribble.', { node: 'drive', adv: 0.02 + s.adv - slide * 0.5 })];
      } else if (a === 'saute') {
        const p = clampP(base * (1 - [0.28, 0.20, 0.06][s.c] - [0.20, 0.14, 0.04][s.c] * L)); out.prob = p;   // de loin, sauter ne gêne presque plus
        out.branches = [...scale(real, shot(p, 3, clampP([0.12, 0.07, 0.01][s.c] + [0.26, 0.16, 0.02][s.c] * L * me().detente), ['Elle tire par-dessus toi et marque.', 'Ton saut l’oblige à forcer : manqué. Rebond !'])), ...scale(fake * 0.18, fouls(1, 'Tu retombes sur elle : faute.')), next(fake * 0.82, 'C’était une feinte : tu t’es envolée, elle passe !', { node: 'drive', adv: 0.46 })];
      } else {
        const p = clampP(base * 1.12, 0.03, 0.6); out.prob = p;
        out.branches = [...scale(real, shot(p, 3, 0.01, ['Tu lui as laissé l’espace : elle marque.', 'Elle tire ouverte… et manque. Rebond !'])), next(fake, 'C’était une feinte : tu es bien placée pour la suite.', { node: 'drive', adv: -0.16 - slide * 0.4 })];
      }
      return out;
    }
    case 'drive': {
      const adv = s.adv; out.label = 'Chance de l’arrêter';
      if (a === 'glisse') {
        const stop = clampP(0.50 - adv * 1.05 + slide * 0.15); out.prob = stop;
        out.branches = [...scale(stop, [...swing(0.72, 'Tu coupes la route : elle ressort.', 0.34), ...shot(clampP(A.mid * (0.70 - 0.2 * L)), 2, 0.06 + 0.12 * L, ['Elle force à mi-distance… et marque.', 'Elle force : manqué. Rebond !']).map(b => ({ ...b, p: b.p * 0.28 }))]),
          ...scale(1 - stop, shot(clampP(A.lay * (1.04 - 0.22 * L * me().detente)), 2, 0.05 + 0.16 * L * me().detente, ['Elle finit au cercle.', 'Tu la gênes jusqu’au bout : lay-up manqué. Rebond !']))];
      } else if (a === 'oriente') {
        const stop = clampP(0.52 - Math.max(0, adv) * 0.25); out.prob = stop; out.label = 'Chance que l’aide l’arrête';
        out.branches = [...scale(stop, [...swing(0.62, 'L’aide arrive : elle doit ressortir.', 0.41), ...shot(clampP(A.lay * 0.50), 2, 0.22, ['Elle finit malgré l’aide.', 'L’aide la gêne : manqué. Rebond !'], false).map(b => ({ ...b, p: b.p * 0.38 }))]),
          ...scale(1 - stop, shot(clampP(A.lay * 0.90), 2, 0.10, ['Elle finit avant l’aide.', 'Lay-up manqué. Rebond !'], false))];
      } else if (a === 'voler') {
        const steal = clampP(0.13 + (me().vitesse - A.vit) * 0.2 + 0.06 * L - adv * 0.1, 0.03, 0.35); out.prob = steal; out.label = 'Chance de voler';
        out.branches = [end(steal, 'vol', 'Tu touches le ballon : interception !'), ...fouls(0.14, 'Tu touches son bras : faute.'), ...scale(1 - steal - 0.14, shot(clampP(A.lay * 1.14), 2, 0.02, ['Ta main n’a trouvé que le vide : elle est seule au cercle.', 'Elle était seule… et manque ! Rebond !']))];
      } else { out.prob = 1; out.label = 'Chance d’arrêter l’action'; out.branches = fouls(1, 'Faute volontaire.'); }
      return out;
    }
    case 'poste': {
      const power = me().force - A.force, deny = A.epaule; out.label = 'Chance que son tir rentre';
      const turn = (open, push) => clampP(A.lay * (open ? 0.98 : 0.66) * (1 - 0.30 * L) - power * 0.28 + push);
      if (a === 'milieu' || a === 'fond') {
        const good = a === deny, p = turn(!good, 0); out.prob = p;
        out.branches = [...scale(good ? 0.62 : 0.84, shot(p, 2, 0.05 + 0.2 * L * me().detente, [good ? 'Elle joue son côté faible et marque quand même.' : 'Elle tourne du côté que tu as laissé : panier.', good ? 'Obligée de jouer son mauvais côté : manqué. Rebond !' : 'Elle tourne et manque. Rebond !'])), ...swing(good ? 0.38 : 0.16, 'Elle ne trouve pas sa position et ressort.', 0.38)];
      } else if (a === 'devant') {
        const lob = clampP(0.34 - 0.18 * L + Math.max(0, -power) * 0.05); out.prob = 1 - lob; out.label = 'Chance de l’empêcher de recevoir';
        out.branches = [end(0.10, 'vol', 'La passe était trop courte : tu l’interceptes !'), ...scale(lob, shot(clampP(A.lay * 1.12), 2, 0.02, ['La passe lobée passe dans ton dos : panier facile.', 'Passe lobée… finition manquée. Rebond !'])), ...swing(0.90 - lob, 'Elle ne reçoit pas : l’attaque cherche autre chose.', 0.40)];
      } else {
        const p = clampP(A.mid * (0.98 - 0.16 * L)); out.prob = p;
        out.branches = [...scale(0.72, shot(p, 2, 0.02, ['Elle se retourne, seule, et marque à mi-distance.', 'Elle se retourne et tire : manqué. Rebond !'])), ...scale(0.28, shot(turn(true, 0.02), 2, 0.05, ['Elle prend ton recul pour s’approcher et marque.', 'Elle s’approche et manque. Rebond !']))];
      }
      return out;
    }
    case 'ecran': {
      const roll = s.roller;
      if (a === 'dessus') {
        const list = attackChoice([{ k: 'tir', v: 3 * A.t3 * 0.66 }, { k: 'drive', v: 0.86 + (A.lay - 0.62) + (A.vit - 0.75) * 0.4 - slide * 0.2 }, { k: 'roul', v: 0.70 + (roll - 0.5) }]);
        out.branches = list.flatMap(x => x.k === 'tir' ? shot(clampP(A.t3 * 0.72 * (1 - 0.14 * L)), 3, 0.03, ['Elle tire malgré toi dans son dos : panier.', 'Tu la gênes dans le dos : manqué. Rebond !']).map(b => ({ ...b, p: b.p * x.p }))
          : x.k === 'drive' ? [next(x.p, 'Elle attaque, tu es derrière : ta grande l’attend.', { node: 'drive', adv: 0.20 - slide * 0.4 })] : swing(x.p, 'Elle sert sa rouleuse.', roll * 0.80));
      } else if (a === 'dessous') {
        const list = attackChoice([{ k: 'tir', v: 3 * A.t3 * 1.0 }, { k: 'drive', v: 0.52 + (A.lay - 0.62) - slide * 0.3 }, { k: 'roul', v: 0.50 + (roll - 0.5) }]);
        out.branches = list.flatMap(x => x.k === 'tir' ? shot(clampP(A.t3 * 1.02), 3, 0.01, ['Tu es passée dessous : elle tire seule et marque.', 'Tir ouvert manqué. Rebond !']).map(b => ({ ...b, p: b.p * x.p }))
          : x.k === 'drive' ? [next(x.p, 'Elle attaque, mais tu l’attends de l’autre côté.', { node: 'drive', adv: -0.16 - slide * 0.4 })] : swing(x.p, 'Elle sert sa rouleuse, ta grande est là.', roll * 0.62));
      } else if (a === 'change') {
        const quick = A.vit - 0.55, inside = clampP(0.40 + (0.62 - me().force) * 0.35 + (187 - me().taille) * 0.004 + (roll - 0.5) * 0.4, 0.2, 0.75);
        const list = attackChoice([{ k: 'iso', v: 0.82 + quick * 0.5 + (A.t3 - 0.34) }, { k: 'poste', v: 2 * inside * 0.92 }]);
        out.branches = list.flatMap(x => x.k === 'iso' ? swing(x.p, 'Elle attaque ta grande, plus lente.', clampP((0.42 + quick * 0.22 + (A.t3 - 0.34) * 0.4))) : swing(x.p, 'La rouleuse te prend au poste.', inside));
      } else {
        const trap = clampP(0.16 + (me().vitesse - 0.7) * 0.2 - (A.vit - 0.7) * 0.2, 0.05, 0.3);
        out.prob = trap; out.label = 'Chance de récupérer le ballon';
        out.branches = [end(trap, 'vol', 'Prise à deux réussie : ballon récupéré !'), ...swing((1 - trap) * 0.72, 'Elle sort de la prise à deux vers sa rouleuse seule.', clampP(roll * 1.22)), ...swing((1 - trap) * 0.28, 'Elle trouve une tireuse libre.', 0.36, 3)];
      }
      return out;
    }
    case 'loin': {   // ta joueuse (B) n'a pas le ballon : A attaque une coéquipière
      const B = s.tienne, deux = s.loin, flip = s.wing === 'droite' ? 'gauche' : 'droite', dr = (A.vit - 0.75) * 0.3 + (A.lay - 0.65) * 0.3;
      const pass = { coller: deux ? 0.04 : 0.10, placer: deux ? 0.24 : 0.50, tricher: deux ? 0.26 : 0.26 }[a], drive = clampP({ coller: deux ? 0.36 : s.grande ? 0.20 : 0.24, placer: deux ? 0.24 : 0.22, tricher: 0.26 }[a] + dr, 0.08, 0.6);
      const vol = a === 'tricher' ? clampP(0.05 + (me().vitesse - 0.7) * 0.2 + (deux ? 0.05 : 0), 0.02, 0.18) : 0, dos = a === 'tricher' ? (deux ? 0.10 : 0.17) : 0, rest = Math.max(0.05, 1 - pass - drive - vol - dos);
      out.label = 'Chance que le ballon ne vienne pas sur toi'; out.prob = rest;
      out.branches = [];
      if (vol) out.branches.push(end(vol, 'vol', 'Tu avais lu la passe : interception !'));
      if (dos) out.branches.push(...shot(clampP(B.lay * 1.02), 2, 0.02, ['Ta joueuse coupe dans ton dos : passe, panier.', 'Ta joueuse coupe dans ton dos, seule… et manque ! Rebond !'], false).map(x => ({ ...x, p: x.p * dos })));
      out.branches.push(next(pass, a === 'coller' ? 'La passe arrive quand même à ta joueuse : tu es sur elle.' : 'Le ballon arrive à ta joueuse : tu dois revenir sur elle.', a === 'coller' ? { node: 'porteuse', A: B } : { node: 'closeout', A: B, dist: a === 'tricher' || deux ? 'loin' : 'moyen' }));
      if (a === 'placer') out.branches.push(next(drive, 'A passe ta coéquipière et file au cercle : tu es placée pour aider.', { node: 'aide', wing: flip }));
      else out.branches.push(...shot(clampP(A.lay * (s.grande ? 0.66 : 0.94)), 2, s.grande ? 0.14 : 0.03, ['A passe ta coéquipière, tu es trop loin pour aider : panier.', 'A passe ta coéquipière, mais manque au cercle. Rebond !'], false).map(x => ({ ...x, p: x.p * drive })));
      out.branches.push(...swing(rest, 'Elles jouent de l’autre côté : tes coéquipières défendent.', a === 'coller' ? 0.37 : 0.39));
      return out;
    }
    case 'aide': {
      const kickQ = s.mine * (s.loin ? 0.82 : 1.02), pts = s.rimmer ? 2 : 3, val = s.rimmer ? 0.66 : kickQ;
      out.label = 'Chance que la driveuse marque';
      const big = s.grande;   // ta grande est déjà placée au cercle
      if (a === 'aider') {
        const fin = clampP(A.lay * (big ? 0.40 : 0.46)); out.prob = fin;
        const pass = big ? 0.74 : 0.60;
        out.branches = [...scale(1 - pass, shot(fin, 2, 0.16 + 0.14 * L * me().detente, ['Elle finit malgré ton aide.', 'Tu coupes sa route : manqué. Rebond !'], false)), ...swing(pass, 'Tu aides : elle passe à ta joueuse.', clampP(val * (big ? 1.06 : 0.92)), pts)];
      } else if (a === 'feinter') {
        const fin = clampP(A.lay * (big ? 0.54 : 0.78)); out.prob = fin;
        out.branches = [...scale(0.70, shot(fin, 2, 0.06, ['Ta feinte ne suffit pas : elle finit.', 'Ta feinte la fait hésiter : manqué. Rebond !'], true)), ...swing(0.30, 'Elle mord sur ta feinte et passe : tu es déjà revenue.', clampP(val * 0.58), pts)];
      } else {
        const fin = clampP(A.lay * (big ? 0.60 : 1.06)); out.prob = fin;
        out.branches = [...scale(0.92, shot(fin, 2, big ? 0.16 : 0.02, big ? ['Elle finit malgré ta grande.', 'Ta grande la gêne au cercle : manqué. Rebond !'] : ['Personne ne l’arrête : panier facile.', 'Seule au cercle, elle manque ! Rebond !'], true)), ...swing(0.08, 'Elle passe quand même.', clampP(val * 0.5), pts)];
      }
      return out;
    }
    case 'rebond': {
      const g = { box: s.near ? 0.12 : 0.24, ballon: s.near ? 0.30 : 0.19, partir: 0.40 }[a]; out.prob = 1 - g; out.label = 'Chance de prendre le rebond';
      out.branches = [end(1 - g, 'rebond', a === 'partir' ? 'Une coéquipière prend le rebond : contre-attaque !' : 'Rebond pour toi : stop !'), end(g * 0.52, 'panier', 'Rebond offensif… et panier.', 2), end(g * 0.48, 'stop', 'Rebond offensif, mais la deuxième chance est manquée.')];
      return out;
    }
  }
  throw new Error(`Situation inconnue : ${s.node}`);
}
/** Points encaissés en moyenne si tu fais ce choix puis défends bien la suite. */
function conceded(s, a) {
  return defPlan(s, a).branches.reduce((sum, b) => sum + b.p * (b.end ? b.points : best(applyD(s, b.set)).v), 0);
}
const applyD = (s, set) => ({ ...s, ...set });
function best(s) {
  return Object.keys(CHOICES[s.node]).map(id => ({ id, v: conceded(s, id) })).reduce((x, y) => (y.v < x.v - 1e-9 ? y : x));
}
/* Explications : [bon, mauvais, étiquette] selon la situation. */
function why(s, a, good) {
  const A = s.A, tall = reach(A) < 0.35, shooter = A.t3 >= 0.38, weak = A.t3 < 0.30, fast = A.vit - lateral() > 0.06;
  const pct0 = v => `${Math.round(v * 100)} %`;
  switch (s.node) {
    case 'loin': {
      const B = s.tienne, gun = B.t3 >= 0.38, where = s.loin ? 'Le ballon est à deux passes' : 'Le ballon est à une passe';
      return good ? ({ coller: `${where} et ta joueuse tire à ${pct0(B.t3)} : tu lui interdis le ballon.`, placer: `${where} : entre elle et le ballon, tu peux aider et revenir.`, tricher: 'La passe était longue : tu pouvais la jouer.' }[a])
        : { coller: s.loin ? 'Le ballon est loin : en restant collée, tu n’aides personne si A passe.' : 'Ta joueuse n’était pas la menace : ta coéquipière avait besoin de toi.', placer: gun ? `Ta joueuse tire à ${pct0(B.t3)} et elle est à une passe : il fallait lui interdire le ballon.` : 'Tu laisses trop d’espace à ta joueuse.', tricher: 'Si tu manques le ballon, ta joueuse est seule et A a un couloir.' }[a];
    }
    case 'porteuse': {
      const main = A.prefere === 'forte';
      return good ? ({ colle: 'Elle tire bien : tu lui enlèves le tir, et tu peux la suivre.', colleFort: 'Tu lui enlèves le tir et sa main préférée.', bras: 'Un bras d’écart : tu gênes le tir sans te faire déborder.', brasFort: 'Un bras d’écart et tu l’envoies sur sa main faible : elle n’aime pas ça.', recule: weak ? `Elle tire à ${pct0(A.t3)} à 3 points : lui laisser ce tir protège le cercle.` : 'Elle est trop rapide pour être collée : tu protèges le cercle.' }[a])
        : a === 'recule' ? `Elle tire à ${pct0(A.t3)} à 3 points : deux pas d’espace, c’est un cadeau.` : (a === 'colleFort' || a === 'brasFort') && !main ? 'Elle aime aussi partir main faible : en fermant l’autre côté, tu lui ouvres la route.' : a === 'colle' || a === 'colleFort' ? (fast ? 'Elle est plus rapide que toi : collée, tu te fais déborder.' : 'Tu es trop près pour réagir à son premier pas.') : main ? 'Elle part presque toujours main forte : tu pouvais lui enlever.' : 'Il y avait un meilleur réglage de distance contre elle.';
    }
    case 'closeout': return good ? ({ sprint: shooter ? `Elle tire à ${pct0(A.t3)} : il faut arriver jusqu’à elle.` : 'Arriver vite l’empêche de se préparer.', pas: 'Tu cours puis tu freines, main haute : tu gênes le tir et tu gardes l’équilibre.', loin: weak ? `Elle tire à ${pct0(A.t3)} : tu protèges le drive, c’est juste.` : 'Elle drive mieux qu’elle ne tire : tu gardes ton équilibre.' }[a])
      : { sprint: 'Tu arrives lancée : elle te passe d’un dribble.', pas: shooter ? 'Elle est trop adroite : il fallait aller jusqu’au bout.' : 'Contre elle, tu pouvais rester plus loin pour protéger le drive.', loin: `Elle tire à ${pct0(A.t3)} : à cette distance, c’est un tir ouvert.` }[a];
    case 'tirfeinte': return good ? ({ main: A.feinte >= 0.28 ? 'Elle feinte souvent : pieds au sol, main haute, tu es encore là.' : 'Tu gênes sans quitter le sol.', saute: 'Elle feinte peu et tire bien : sauter vraiment la gêne.', reculer: 'Son tir n’est pas dangereux : tu te protèges du drive.' }[a])
      : { main: 'Elle tire vraiment, et bien : ta main seule ne suffit pas.', saute: A.feinte >= 0.28 ? `Elle feinte dans ${pct0(A.feinte)} des cas : en sautant, tu lui ouvres la route.` : 'Le risque de t’envoler était plus grand que le gain.', reculer: 'Tu lui offres un tir tranquille.' }[a];
    case 'drive': return good ? ({ glisse: 'Tu es encore à sa hauteur : coupe-lui la route.', oriente: 'Elle a pris de l’avance : l’envoyer vers l’aide est la meilleure solution.', voler: 'Tu as assez d’avance pour tenter le ballon.', faute: 'Elle était seule au cercle : la faute coûte moins cher.' }[a])
      : { glisse: 'Elle a trop d’avance : seule, tu ne la rattrapes plus. Oriente-la vers l’aide.', oriente: 'Tu étais bien placée : tu pouvais l’arrêter toi-même.', voler: 'Tendre la main te met hors jeu : elle finit seule.', faute: 'Tu offres deux lancers alors que tu pouvais encore défendre.' }[a];
    case 'poste': {
      const other = A.epaule === 'milieu' ? 'le milieu' : 'la ligne de fond';
      return good ? ({ milieu: 'Elle préfère tourner au milieu : tu lui enlèves son côté.', fond: 'Elle préfère la ligne de fond : tu lui enlèves son côté.', devant: 'Elle est trop forte dos au panier : mieux vaut l’empêcher de recevoir.', reculer: 'Son tir à mi-distance est moins dangereux que sa force.' }[a])
        : a === 'milieu' || a === 'fond' ? `Elle préfère tourner vers ${other} : c’est ce côté qu’il fallait fermer.` : a === 'devant' ? (tall ? 'Elle te dépasse : la passe lobée passe au-dessus de toi.' : 'Tu pouvais la défendre dans le dos sans risquer la passe lobée.') : 'Tu lui laisses l’espace de se retourner et de tirer.';
    }
    case 'ecran': return good ? ({ dessus: shooter ? `Elle tire à ${pct0(A.t3)} : passer dessus lui enlève le tir.` : 'Passer dessus limite ce qu’elle préfère.', dessous: `Elle tire à ${pct0(A.t3)} à 3 points : passer dessous protège le cercle.`, change: 'Vos gabarits permettent de changer sans créer d’avantage.', deux: 'Sa rouleuse est peu dangereuse : la prise à deux se tente.' }[a])
      : { dessus: 'Tu te retrouves derrière elle : elle attaque ta grande lancée.', dessous: `Elle tire à ${pct0(A.t3)} à 3 points : dessous, tu lui laisses le tir.`, change: 'Le changement crée un gros avantage : sa rouleuse contre toi, ou elle contre ta grande.', deux: `Sa rouleuse finit bien (${pct0(s.roller)}) : à deux sur le ballon, tu la laisses seule.` }[a];
    case 'aide': {
      const mine = s.rimmer ? 'Ta joueuse est sous le cercle : la quitter, c’est donner un lay-up.' : `Ta joueuse tire à ${pct0(s.mine)} à 3 points${s.loin ? ', et elle est loin du ballon' : ', à une passe'}.`;
      return good ? ({ aider: `${s.grande ? 'Même avec ta grande, la driveuse est la plus dangereuse.' : 'Personne au cercle : il faut l’arrêter.'} ${s.loin ? 'Ta joueuse est loin, la passe sera longue.' : 'Le cercle d’abord.'}`, feinter: `Tu la freines sans abandonner ta joueuse. ${mine}`, rester: `${s.grande ? 'Ta grande protège déjà le cercle. ' : ''}${mine} La laisser coûtait plus cher.` }[a])
        : { aider: s.grande ? `Ta grande est déjà au cercle. ${mine} En aidant jusqu’au bout, tu offres mieux.` : `${mine} En aidant jusqu’au bout, tu offres mieux.`, feinter: 'Une feinte ne suffit pas : il fallait vraiment choisir.', rester: s.grande ? 'Ta grande est seule contre la driveuse : freine-la au moins d’une feinte.' : 'Personne ne l’arrête : le cercle passe avant tout.' }[a];
    }
    case 'rebond': return good ? ({ box: 'Ta joueuse est près de toi : tu la bloques d’abord.', ballon: 'Tu étais en aide, personne à bloquer : va au ballon.', partir: 'Partir était sans risque.' }[a])
      : { box: 'Personne à bloquer près de toi : tu perds du temps.', ballon: 'Ta joueuse est dans ton dos : sans écran retard, elle passe devant toi.', partir: 'On ne part pas avant d’avoir le rebond.' }[a];
  }
  return '';
}
const TAGS = { loin: 'place_def', porteuse: 'distance', closeout: 'closeout_def', tirfeinte: 'feinte_def', drive: 'drive_def', poste: 'poste_def', ecran: 'ecran_def', aide: 'aide_def', rebond: 'rebond_def' };
function judge(s, a) {
  const ev = Object.fromEntries(Object.keys(CHOICES[s.node]).map(id => [id, conceded(s, id)]));
  const b = Object.keys(ev).reduce((x, y) => (ev[y] < ev[x] - 1e-9 ? y : x));
  const grade = id => { const gap = ev[id] - ev[b]; return gap <= 0.05 ? 'bon' : gap <= 0.18 ? 'moyen' : 'mauvais'; };
  const quality = grade(a);
  return { action: a, quality, best: b, ev, good: Object.keys(ev).filter(id => grade(id) === 'bon'), reason: why(s, a, quality === 'bon'), tag: quality === 'bon' ? null : TAGS[s.node] };
}
function play(s, a) {
  const before = { node: s.node, adv: s.adv }, evaluation = judge(s, a), pl = defPlan(s, a);
  let r = Math.random() * pl.branches.reduce((x, b) => x + b.p, 0);
  const b = pl.branches.find(x => { r -= x.p; return r <= 0; }) || pl.branches[pl.branches.length - 1];
  const entry = { before, action: a, label: CHOICES[s.node][a], evaluation, prob: pl.prob, probLabel: pl.label, text: b.text, end: b.end || null, points: b.points || 0 };
  Object.assign(s, b.set || {});
  if (b.end) { s.over = true; s.outcome = b.end; s.points = b.points || 0; }
  s.history.push(entry);
  return entry;
}
return { PROFILES, SITUATIONS, CHOICES, TIPS, newPlay, defPlan, conceded, judge, play, reach, lateral };
})();
if (typeof module !== 'undefined') module.exports = DEF;

/* =========================================================================
   ÉCRAN DÉFENSE
   ========================================================================= */
if (typeof window !== 'undefined') window.Defense = (() => {
const KEY = 'tm_defense', KEY_SET = 'tm_defense_set';
const blank = () => ({ n: 0, points: 0, stops: 0, dec: { bon: 0, moyen: 0, mauvais: 0 }, tags: {}, sit: {} });
const V = { set: { situation: 'hasard', profile: 'hasard', joueuses: 'hasard' }, s: null, entry: null, onEnd: null, stat: blank(), busy: false };
const ADV = {
  distance: ['Ta distance', 'Regarde d’abord si elle tire ou si elle drive : shooteuse, colle ; driveuse, recule. Puis ferme sa main préférée.'],
  closeout_def: ['Tes closeouts', 'Sprint, puis petits pas et main haute. Contre une très bonne tireuse va au bout ; contre une driveuse, reste plus loin.'],
  feinte_def: ['Tu sautes trop, ou pas assez', 'Pieds au sol par défaut. Tu ne sautes que si elle feinte rarement et tire bien.'],
  drive_def: ['Défendre le drive', 'À sa hauteur : glisse. Battue : oriente-la vers l’aide. La main tendue est presque toujours une erreur.'],
  poste_def: ['Le poste bas', 'Repère l’épaule qu’elle préfère et ferme ce côté. Trop forte pour toi ? Passe devant.'],
  ecran_def: ['Les écrans', 'Bonne tireuse : dessus. Mauvaise tireuse : dessous. Prise à deux seulement si sa rouleuse finit mal.'],
  place_def: ['Ta place loin du ballon', 'Ballon à une passe et bonne tireuse : colle-la. Ballon loin : place-toi en aide, en voyant ta joueuse et le ballon.'],
  aide_def: ['L’aide', 'Personne au cercle : aide. Ta grande y est déjà : feinte et reviens, surtout si ta joueuse tire bien ou est sous le cercle.'],
  rebond_def: ['Le rebond', 'Bloque ta joueuse avant de regarder le ballon. Si tu étais en aide, va au ballon.']
};
const NODE_TITLE = { loin: 'Ta joueuse n’a pas le ballon : où te places-tu ?', porteuse: 'Elle te fait face', closeout: 'Elle vient de recevoir', tirfeinte: 'Elle lève le ballon', drive: 'Elle part en dribble', poste: 'Elle reçoit dos au panier', ecran: 'Un écran arrive sur toi', aide: 'La porteuse file au cercle : que fais-tu ?', rebond: 'Le ballon est en l’air' };
/** La situation en clair : qui a le ballon, qui tu défends, où sont les autres. */
function story(s) {
  const A = s.A.nom.toLowerCase(), wing = `l’aile ${s.wing}`;
  switch (s.node) {
    case 'loin': return `<b>Le ballon est chez A</b>, ${s.loin ? 'à l’aile opposée, à deux passes de toi' : 'en tête de raquette, à une passe de toi'} : une coéquipière (en bleu pâle) la défend. <b>Toi, tu défends B</b>, à l’aile ${s.wing}.${s.grande ? ' Ta grande protège le cercle.' : ' Personne ne protège le cercle.'}`;
    case 'porteuse': return `<b>Ta joueuse (A) a le ballon</b> à ${wing}, face à toi. Personne entre vous deux et le cercle : à toi de régler ta distance.`;
    case 'closeout': return `<b>Ta joueuse (A) vient de recevoir</b> à ${wing}. Tu étais ${s.dist === 'loin' ? 'loin, en aide près du cercle' : 'à mi-chemin'} : tu dois revenir sur elle. Comment arrives-tu ?`;
    case 'tirfeinte': return '<b>Ta joueuse (A) lève le ballon</b> comme pour tirer. Vrai tir, ou feinte pour te faire sauter ?';
    case 'drive': return s.adv > 0.12 ? '<b>Ta joueuse (A) part vers le cercle et elle a pris de l’avance</b> : tu es un peu derrière elle. Une coéquipière (en bleu pâle) est en aide plus loin.' : s.adv < -0.12 ? '<b>Ta joueuse (A) part vers le cercle</b>, mais tu es bien placée devant elle. Une coéquipière (en bleu pâle) est en aide plus loin.' : '<b>Ta joueuse (A) part vers le cercle</b> et vous êtes à la même hauteur. Une coéquipière (en bleu pâle) est en aide plus loin.';
    case 'poste': return '<b>Ta joueuse (A) reçoit dos au panier</b>, près de la raquette. Tu es dans son dos, entre elle et le cercle. Elle va tourner d’un côté.';
    case 'ecran': return '<b>Ta joueuse (A) a le ballon</b> en tête de raquette. Une adversaire (P) vient te bloquer avec un écran ; ta grande (en bleu pâle) défend P. Par où passes-tu ?';
    case 'aide': return `<b>Ce n’est pas ta joueuse qui a le ballon.</b> La porteuse (A) a dépassé ta coéquipière (en bleu pâle derrière elle) et file vers le cercle. Toi, tu défends <b>B</b>, ${s.rimmer ? 'placée sous le cercle' : s.loin ? 'dans le coin opposé, loin du ballon' : 'à l’aile, à une passe du ballon'}. ${s.grande ? 'Ta grande (l’autre, en bleu pâle) est déjà devant le cercle.' : '<b>Personne ne protège le cercle</b> : si tu ne montes pas, A est seule.'}`;
    case 'rebond': return s.near ? '<b>Le tir est parti.</b> Ta joueuse (A) est juste à côté de toi et veut le rebond.' : '<b>Le tir est parti.</b> Tu étais en aide près du cercle, ta joueuse (A) est loin de toi.';
  }
  return '';
}
/** Petit nom sous chaque jeton. */
function labels(s) {
  if (s.node === 'loin') return { A: 'a le ballon', B: 'ta joueuse', D2: s.grande ? 'ta grande' : '' };
  if (s.node === 'aide') return { A: 'a le ballon', B: 'ta joueuse', D1: 'battue', D2: 'ta grande' };
  if (s.node === 'ecran') return { A: 'ta joueuse', P: 'pose l’écran', D1: 'ta grande' };
  if (s.node === 'drive') return { A: 'ta joueuse', D1: 'en aide' };
  return { A: 'ta joueuse' };
}
const OUT = { panier: 'Panier encaissé', stop: 'Attaque arrêtée', vol: 'Ballon récupéré', contre: 'Contre !', rebond: 'Rebond gagné', lancers: 'Lancers francs' };
const p100 = v => `${Math.round(v * 100)} %`;

/* ---------- Schéma animé : les jetons glissent d'une situation à l'autre ---------- */
/** Place de chacune : A attaquante, P poseuse d'écran, B ta joueuse côté aide, me toi, D1/D2 tes coéquipières. */
function spots(s) {
  const k = s.wing === 'droite' ? 1 : -1, o = {}, at = (id, dx, y) => { o[id] = { x: 200 + k * dx, y }; };
  let ballOn = 'A', high = false;
  switch (s.node) {
    case 'porteuse': case 'tirfeinte': { const d = s.node === 'tirfeinte' ? [20, 30, 50][s.c] : 34; at('A', 132, 182); at('me', 132 - d * 0.7, 182 - d * 0.72); high = s.node === 'tirfeinte'; break; }
    case 'closeout': at('A', 132, 182); at('me', s.dist === 'loin' ? 40 : 72, s.dist === 'loin' ? 108 : 132); break;
    case 'drive': at('A', 84, 134); if (s.adv > 0.12) at('me', 100, 152); else if (s.adv < -0.12) at('me', 62, 108); else at('me', 64, 130); at('D1', -30, 92); break;
    case 'poste': at('A', 80, 98); at('me', 58, 84); break;
    case 'loin': if (s.loin) { at('A', -132, 182); at('D1', -112, 160); } else { at('A', 0, 252); at('D1', 2, 226); } at('B', 132, 182); at('me', 96, 156); if (s.grande) at('D2', 0, 78); break;
    case 'ecran': at('A', 0, 252); at('P', 42, 232); at('me', 2, 226); at('D1', 56, 200); break;
    case 'aide': at('A', 62, 128); at('D1', 84, 146); if (s.grande) at('D2', 16, 74); if (s.rimmer) { at('B', -58, 78); at('me', -40, 92); } else if (s.loin) { at('B', -178, 60); at('me', -96, 92); } else { at('B', -128, 182); at('me', -76, 140); } break;
    case 'rebond': at('A', s.near ? 62 : 110, s.near ? 118 : 160); at('me', s.near ? 50 : 10, s.near ? 100 : 92); ballOn = 'rim'; break;
  }
  const b = ballOn === 'rim' ? { x: 200, y: 64 } : { x: o.A.x + k * 10, y: o.A.y + (high ? -15 : 10) };
  if (s.cinq) fill(s, o, k);
  return { o, ball: b, k };
}
/** Cinq contre cinq : les autres joueuses, chacune avec sa défenseuse. */
function fill(s, o, k) {
  const list = [[0, 252], [-132, 182], [132, 182], [-178, 62], [178, 62], [-52, 92], [-70, 236], [70, 236]].map(([dx, y]) => ({ x: 200 + k * dx, y })), far = p => Math.min(...['A', 'P', 'B', 'E1', 'E2', 'E3', 'E4'].filter(i => o[i]).map(i => Math.hypot(o[i].x - p.x, o[i].y - p.y)));
  const nA = 5 - ['A', 'P', 'B'].filter(i => o[i]).length, nD = 5 - ['me', 'D1', 'D2'].filter(i => o[i]).length;
  for (let i = 1; i <= nA; i++) o[`E${i}`] = list.sort((a, b) => far(b) - far(a))[0];
  for (let i = 1; i <= nD; i++) { const e = o[`E${Math.min(i, nA)}`], p = { x: e.x + (200 - e.x) * 0.3, y: e.y + (60 - e.y) * 0.24 }; if (i > nA) { p.x = 200; p.y = 70; } o[`F${i}`] = o.me && Math.hypot(p.x - o.me.x, p.y - o.me.y) < 22 ? { x: p.x + (p.x < 200 ? -18 : 18), y: p.y - 16 } : p; }
}
const PIECES = ['E1', 'E2', 'E3', 'E4', 'F1', 'F2', 'F3', 'F4', 'A', 'P', 'B', 'me', 'D1', 'D2'];
function sceneHTML(full) {
  const kit = window.Systemes.kit, piece = id => id[0] === 'E' ? `<g class="dp dextra" data-p="${id}"><circle class="datt" r="11"/></g>` : id[0] === 'F' ? `<g class="dp dother dextra" data-p="${id}">${Sym.html(0.9)}</g>` : id === 'me' || id[0] === 'D' ? `<g class="dp ${id === 'me' ? 'dme' : 'dother'}" data-p="${id}">${id === 'me' ? '<circle class="dhalo" r="16"/>' : ''}${Sym.html(id === 'me' ? 1.12 : 1)}${id === 'me' ? '<text y="-18">toi</text>' : '<text class="dlab" y="24"></text>'}</g>` : `<g class="dp" data-p="${id}"><circle class="datt${id === 'A' ? ' main' : ''}" r="13"/><text class="dnum">${id}</text><text class="dlab" y="28"></text></g>`;
  const inner = `<path class="dlink" d=""/><g class="fxd"></g>${PIECES.map(piece).join('')}<g class="dp" data-p="ball"><circle class="dball" r="5.5"/></g><g class="fxt"></g><text class="dfloat" x="200" y="120"></text>`;
  return full ? `<svg class="dcourt fcl" viewBox="${kit.FULL_VIEW}" role="img" aria-label="Terrain entier : toi en bleu, l’attaquante en rouge (A)">${kit.fullLines()}<g transform="${kit.TO_LEFT}">${inner}</g></svg>`
    : `<svg class="dcourt" viewBox="0 0 400 300" role="img" aria-label="Schéma : toi en bleu, l’attaquante en rouge (A)">${$$('#courtG > .chalk, #courtG > .board, #courtG > .rim').map(el => { const c = el.cloneNode(true); c.removeAttribute('id'); return c.outerHTML; }).join('')}${inner}</svg>`;
}
function put(id, p, instant) {
  const el = $(`#defScene [data-p="${id}"]`);
  if (!el) return;
  el._p = p || null;
  if (instant) el.style.transition = 'none';
  el.style.opacity = p ? 1 : 0;
  if (p) el.style.transform = `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px)`;
  if (instant) { void el.getBoundingClientRect(); el.style.transition = ''; }
}
/** Toi vers ta joueuse, les autres vers le ballon. */
function faceDef() {
  const P = id => { const el = $(`#defScene [data-p="${id}"]`); return el && el._p && el.style.opacity !== '0' ? el._p : null; }, b = P('ball'); if (!b) return;
  const s = V.s, mine = s && (s.node === 'aide' || s.node === 'loin') ? P('B') : P('A');
  ['me', 'D1', 'D2', 'F1', 'F2', 'F3', 'F4'].forEach(id => { const p = P(id), q = id === 'me' && mine ? mine : b; if (p && Math.hypot(q.x - p.x, q.y - p.y) > 4) Sym.set($(`#defScene [data-p="${id}"]`), { a: Math.atan2(q.y - p.y, q.x - p.x) }); });
}
/** Dessine la situation ; from = décalage de départ (les joueuses arrivent en courant). */
function drawScene(s, instant, from = 0) {
  if (!$('#defScene svg')) $('#defScene').innerHTML = sceneHTML(!!V.onEnd && window.Match.full());
  const { o, ball } = spots(s), lab = labels(s);
  PIECES.forEach(id => { const t = $(`#defScene [data-p="${id}"] .dlab`); if (t) t.textContent = lab[id] || ''; });
  // Trait pointillé entre toi et ta joueuse : on voit tout de suite qui tu défends
  const mine = s.node === 'aide' || s.node === 'loin' ? o.B : o.A, link = $('#defScene .dlink');
  if (link) link.setAttribute('d', mine && o.me ? `M${o.me.x.toFixed(1)} ${o.me.y.toFixed(1)} L${mine.x.toFixed(1)} ${mine.y.toFixed(1)}` : '');
  if (from) { PIECES.forEach(id => put(id, o[id] ? { x: o[id].x, y: o[id].y + from } : null, true)); put('ball', { x: ball.x, y: ball.y + from }, true); }
  const go = () => { PIECES.forEach(id => put(id, o[id] || null, instant)); put('ball', ball, instant); faceDef(); };
  if (from) setTimeout(() => { if (V.s === s) go(); }, 60); else go();
  const t = $('#defScene .dfloat'); if (t) t.classList.remove('go');
}
const FLOAT = { panier: 'PANIER', stop: 'STOP !', vol: 'VOLÉ !', contre: 'CONTRÉ !', rebond: 'REBOND !', lancers: 'FAUTE' };
/** Le mot de la fin, en grand sur le terrain. */
function say(e) {
  const t = $('#defScene .dfloat');
  if (!t) return;
  t.textContent = `${FLOAT[e.end]}${e.points ? ` +${e.points}` : ''}`; t.style.fill = e.points ? 'var(--red)' : 'var(--green)';
  t.classList.remove('go'); void t.getBoundingClientRect(); t.classList.add('go');
}
/* ---------- Repérage ---------- */
function scouting(s) {
  const off = s.node === 'aide' || s.node === 'loin', A = s.node === 'loin' ? s.tienne : s.A, rows = [['Tir à 3 points', A.t3], ['Finition au cercle', A.lay], ['Vitesse', A.vit], ['Force', A.force], ['Feinte souvent', A.feinte]];
  return `<div class="def-card"><div class="who"><span class="eyebrow">${s.node === 'loin' ? 'Ta joueuse (B)' : off ? 'La porteuse (A), pas ta joueuse' : 'Ta joueuse (A)'}</span><b>${A.nom}</b><span>${A.resume}</span><span class="size">${metres(A.taille)}, envergure ${metres(A.envergure)}</span><span class="duel">${(e => e === 0 ? 'même gabarit que toi' : e > 0 ? `elle te dépasse de ${cm(e)}` : `tu la dépasses de ${cm(e)}`)(Math.round(gabarit(A) - gabarit(PLAYER_STATS)))}</span></div>
    <div class="attrs">${rows.map(([l, v]) => `<div class="attr"><span>${l}</span><span class="v">${pct(v)}</span>${segs(v)}</div>`).join('')}</div></div>`;
}
function chips(s) {
  const A = s.A, c = [], slide = DEF.lateral() - A.vit;
  if (s.node === 'porteuse' || s.node === 'closeout') c.push(['Main préférée', A.prefere === 'forte' ? 'elle part surtout main forte' : 'elle part aussi bien main faible']);
  if (s.node === 'porteuse' || s.node === 'closeout' || s.node === 'drive') c.push(['Vitesse', slide > 0.06 ? 'tu es plus rapide' : slide < -0.06 ? 'elle est plus rapide' : 'vous vous valez']);
  if (s.node === 'closeout') c.push(['Distance', s.dist === 'loin' ? 'tu arrives de loin' : 'tu es à mi-chemin']);
  if (s.node === 'tirfeinte') c.push(['Espace', ['tu es collée', 'un bras d’écart', 'tu es loin'][s.c]]);
  if (s.node === 'drive') c.push(['Position', s.adv > 0.12 ? 'elle a une demi-avance' : s.adv < -0.12 ? 'tu es bien placée devant elle' : 'elle est à ta hauteur']);
  if (s.node === 'loin') { c.push(['Le ballon', s.loin ? 'à deux passes de ta joueuse' : 'à une passe de ta joueuse']); c.push(['La porteuse (A)', `${s.A.nom.toLowerCase()}, vitesse ${pct(s.A.vit)}`]); c.push(['Au cercle', s.grande ? 'ta grande est en place' : 'personne']); }
  if (s.node === 'poste') { c.push(['Épaule préférée', A.epaule === 'milieu' ? 'elle tourne au milieu' : 'elle tourne ligne de fond']); c.push(['Force', PLAYER_STATS.force - A.force > 0.06 ? 'tu es plus forte' : PLAYER_STATS.force - A.force < -0.06 ? 'elle est plus forte' : 'vous vous valez']); }
  if (s.node === 'ecran') c.push(['Sa rouleuse', `finit à ${p100(s.roller)}`]);
  if (s.node === 'aide') c.push(['Au cercle', s.grande ? 'ta grande est en place' : 'personne']);
  if (s.node === 'aide') c.push(['Ta joueuse (B)', s.rimmer ? 'sous le cercle' : `${p100(s.mine)} à 3 points, ${s.loin ? 'loin du ballon' : 'à une passe'}`]);
  if (s.node === 'rebond') c.push(['Ta joueuse', s.near ? 'tout près de toi' : 'loin, tu étais en aide']);
  return c.map(([k, v]) => `<span class="chip"><span class="k">${k}</span><b>${v}</b></span>`).join('');
}
/* ---------- Écrans ---------- */
function setupHTML() {
  const seg = (name, list, cur) => `<div class="dpick" role="group">${list.map(([v, l, sub]) => `<button data-def="set" data-k="${name}" data-v="${v}" aria-pressed="${cur === v}"><b>${l}</b>${sub ? `<small>${sub}</small>` : ''}</button>`).join('')}</div>`;
  const S = V.stat, tot = S.dec.bon + S.dec.moyen + S.dec.mauvais;
  const top = Object.entries(S.tags).sort((a, b) => b[1] - a[1]).filter(([t, n]) => n >= 2 && ADV[t]).slice(0, 2);
  return `${modeNav('def')}<div class="sx-head"><h2 id="defTitle">Mode défense</h2></div>
    <p>Tu défends avec <b>ton personnage</b> : sa vitesse, sa force, sa détente et sa taille comptent. Le coach juge ce que ton choix fait encaisser en moyenne.</p>
    <div class="dsetup"><div><div class="card"><h3>Situation</h3>${seg('situation', [['hasard', 'Au hasard', ''], ...Object.entries(DEF.SITUATIONS).map(([k, x]) => [k, x.nom, x.sub])], V.set.situation)}</div>
      <div class="card"><h3>Attaquante</h3>${seg('profile', [['hasard', 'Au hasard', ''], ...Object.entries(DEF.PROFILES).map(([k, x]) => [k, x.nom, x.resume])], V.set.profile)}</div>
      <div class="card"><h3>Joueuses sur le terrain</h3>${seg('joueuses', [['hasard', 'Au hasard', 'un peu des deux'], ['duel', 'Seulement l’action', 'deux à quatre joueuses'], ['cinq', '5 contre 5', 'les dix joueuses']], V.set.joueuses)}</div>
      <button class="btn primary block" data-def="go" style="margin-top:16px">Défendre</button></div>
    <div class="card"><h3>Ton bilan défensif</h3>${S.n ? `<div class="bento" style="margin-top:10px"><div class="tile"><span class="k">Bonnes décisions</span><b>${tot ? Math.round(100 * S.dec.bon / tot) : 0} %</b><small>${S.dec.bon} sur ${tot}</small></div>
      <div class="tile"><span class="k">Points encaissés</span><b>${(S.points / S.n).toFixed(2).replace('.', ',')}</b><small>par possession</small></div><div class="tile"><span class="k">Stops</span><b>${Math.round(100 * S.stops / S.n)} %</b><small>${S.stops} sur ${S.n}</small></div></div>
      ${top.length ? `<h3 style="margin-top:16px">À travailler</h3><div class="advice" style="margin-top:8px">${top.map(([t, n]) => `<div class="item"><b>${ADV[t][0]} (${n}×)</b><p>${ADV[t][1]}</p></div>`).join('')}</div>` : ''}<button class="link" data-def="reset" style="padding-left:0">Remettre à zéro</button>` : '<p class="muted">Joue quelques possessions pour voir tes stops, tes points encaissés et tes conseils.</p>'}</div></div>`;
}
function playHTML() {
  const s = V.s;
  return `${V.onEnd ? `<div class="toprow"><button class="link home-link" data-match="open">← Match</button>${window.Vue3D ? window.Vue3D.fullBtn() : ''}</div>` : '<button class="link home-link" data-def="open">← Mode défense</button>'}<div class="game-grid${V.onEnd && window.Match.full() ? ' wide' : ''}"><div class="col-court"><div class="sb-title" style="justify-content:flex-start;margin-bottom:4px"><span>${DEF.SITUATIONS[s.situation].nom}</span></div><div id="defScene"></div><div class="filmbar" id="defBar" hidden></div><div id="defScout">${scouting(s)}</div></div>
    <div class="col-panel"><div id="defStory" class="dstory">${story(s)}</div><section class="zone z-lire det"><div class="chips" id="defChips">${chips(s)}</div></section><div id="defPanel">${panelHTML()}</div></div></div>`;
}
let order = [];
function panelHTML() {
  const s = V.s, e = V.entry;
  if (!e) {
    return `<section class="zone z-agir"><div class="z-head"><span class="eyebrow">Décision ${s.history.length + 1}</span>${detBtn()}</div><div class="prompt"><div><h3>${NODE_TITLE[s.node]}</h3></div></div>
      <div class="actions">${order.map((id, i) => `<button class="action" data-def="act" data-id="${id}"><span class="ah"><span class="lbl">${DEF.CHOICES[s.node][id]}</span><span class="key" aria-hidden="true">${i + 1}</span></span><span class="tip">${DEF.TIPS[id]}</span></button>`).join('')}</div></section>`;
  }
  const ev = e.evaluation, q = ev.quality, C = DEF.CHOICES[e.before.node], others = ev.good.filter(id => id !== ev.best && id !== e.action);
  const ok = e.end ? e.points === 0 : q === 'bon';
  return `<div class="feedback"><div class="fb q-${q}"><div class="z-head"><div class="step"><i>A</i>Ton choix</div>${detBtn()}</div><div class="stamp v-${q}">${icon({ bon: 'check', moyen: 'tilde', mauvais: 'nope' }[q])}${{ bon: 'Bon choix', moyen: 'Choix moyen', mauvais: 'Mauvais choix' }[q]}</div>
      <p><b>${e.label}.</b> ${ev.reason}</p>${q !== 'bon' ? `<div class="best">${icon('arrow')}<span>Meilleure option : <b>${C[ev.best]}</b>${others.length ? ` <span class="muted">· aussi bon : ${others.map(id => C[id]).join(', ')}</span>` : ''}</span></div>` : ''}
      <p class="ev det">Points encaissés en moyenne : <b>${ev.ev[e.action].toFixed(2).replace('.', ',')}</b>${q !== 'bon' ? ` (meilleure option : <b>${ev.ev[ev.best].toFixed(2).replace('.', ',')}</b>)` : ''}</p></div>
    ${V.busy ? '<div class="fb"><div class="step"><i>B</i>Ce qui se passe</div><div class="rolling"><span class="ball"></span>Regarde le terrain : l’action se joue…</div></div></div>' : `<div class="fb"><div class="step"><i>B</i>Ce qui se passe</div>${e.prob > 0 ? `<div class="prob det"><div class="row"><span>${e.probLabel}</span><b>${p100(e.prob)}</b></div><div class="meter"><i style="width:${p100(e.prob).replace(' ', '')}"></i></div></div>` : ''}
      ${e.end ? `<div class="result ${e.points === 0 ? 'ok' : 'ko'}">${icon(e.points === 0 ? 'check' : 'nope')}${OUT[e.end]}${e.points ? ` (${e.points} pt${e.points > 1 ? 's' : ''})` : ''}</div>` : ''}<p>${e.text}</p></div>${Film.recapHTML()}${Film.defenceOptions(e)}</div>
    <button class="btn primary block" data-def="${e.end ? 'finish' : 'cont'}" style="margin-top:12px">${e.end ? (V.onEnd ? 'Continuer le match' : 'Voir le débrief') : 'Décision suivante'}</button>`}`;
}
function debriefHTML() {
  const s = V.s, H = s.history, good = H.filter(h => h.evaluation.quality === 'bon').length;
  const msg = good === H.length ? (s.points === 0 ? 'Défense modèle : bonnes lectures et stop.' : 'Toutes tes décisions étaient bonnes : elle a marqué quand même, ça arrive. Garde ces choix.') : s.points === 0 ? 'Tu as eu le stop, mais certaines décisions étaient risquées.' : 'Regarde où tu pouvais encaisser moins.';
  return `<button class="link home-link" data-def="open">← Mode défense</button><div class="outcome ${s.points === 0 ? 'panier' : 'perte'}"><span class="eyebrow">Fin de la possession</span><h2>${OUT[s.outcome]}</h2><div class="pts"><b>${s.points ? `${s.points} pt${s.points > 1 ? 's' : ''} encaissé${s.points > 1 ? 's' : ''}` : 'Stop !'}</b><span class="pill">${s.A.nom}</span><span class="pill">${DEF.SITUATIONS[s.situation].nom}</span></div><div class="coach-line"><div><div class="who">Le coach · ${good}/${H.length}</div><p>${msg}</p></div></div></div>
    <div class="film-title"><h3>Le film</h3></div><ol class="timeline">${H.map((h, i) => `<li class="tl"><span class="n">${String(i + 1).padStart(2, '0')}</span><div class="head">${h.story || NODE_TITLE[h.before.node]}</div><div class="line"><span class="act">${h.label}</span><span class="badge v-${h.evaluation.quality}">${{ bon: 'Bon choix', moyen: 'Choix moyen', mauvais: 'Mauvais choix' }[h.evaluation.quality]}</span></div><p class="why">${h.evaluation.reason}</p>${h.evaluation.quality !== 'bon' ? `<span class="better">${icon('arrow')}Mieux : ${DEF.CHOICES[h.before.node][h.evaluation.best]}</span>` : ''}<p class="small muted">${h.text}</p></li>`).join('')}</ol>
    <div class="dock"><div class="btn-row"><button class="btn primary" data-def="go">Suivante</button><button class="btn" data-def="open">Réglages et bilan</button></div></div>`;
}
const root = html => { $('#defRoot').innerHTML = html; window.scrollTo({ top: 0 }); };
function reorder() { order = shuffle(Object.keys(DEF.CHOICES[V.s.node])); }
function redraw(instant) { drawScene(V.s, instant); $('#defScout').innerHTML = scouting(V.s); $('#defStory').innerHTML = story(V.s); $('#defChips').innerHTML = chips(V.s); $('#defPanel').innerHTML = panelHTML(); }
const CMD = {
  open() { clearTimers(); stopDecisionTimer(); ui.busy = false; if (window.Systemes) window.Systemes.stop(); V.busy = false; V.s = null; V.onEnd = null; showScreen('screenDefense'); root(setupHTML()); },
  'to-game'() { buildSetup(); showScreen('screenSetup'); },
  set(d) { V.set[d.k] = d.v; store.set(KEY_SET, V.set); const y = window.scrollY; root(setupHTML()); window.scrollTo(0, y); },
  go() { Film.stop(); V.busy = false; V.onEnd = null; V.s = DEF.newPlay({ ...V.set, cinq: V.set.joueuses === 'cinq' ? true : V.set.joueuses === 'duel' ? false : undefined }); V.entry = null; reorder(); root(playHTML()); drawScene(V.s, true); },
  act(d) {
    if (!V.s || V.entry || V.s.over) return;
    const told = story(V.s), c = V.s, snap = Film.snapDef(c);
    V.entry = DEF.play(c, d.id); V.entry.story = told; V.busy = true;
    $('#defPanel').innerHTML = panelHTML();
    Film.playDefence(snap, V.entry, c, () => {   // l'action se joue, puis le résultat s'affiche
      if (V.s !== c || !V.entry) return;
      V.busy = false; $('#defPanel').innerHTML = panelHTML();
      if (c.over) say(V.entry); else $('#defStory').innerHTML = `<span class="muted">Ensuite : </span>${story(c)}`;
    });
  },
  cont() { if (V.busy) return; const swap = V.entry && V.entry.before.node === 'loin'; Film.stop(); V.entry = null; reorder(); redraw(swap); },   // après une passe, A désigne la nouvelle porteuse : pas de glissade
  finish() {
    if (V.busy) return;
    Film.stop();
    const s = V.s, S = V.stat;
    if (V.onEnd) { const cb = V.onEnd; V.onEnd = null; V.s = null; cb(s); return; }
    S.n++; S.points += s.points; if (s.points === 0) S.stops++;
    s.history.forEach(h => { S.dec[h.evaluation.quality]++; if (h.evaluation.tag) S.tags[h.evaluation.tag] = (S.tags[h.evaluation.tag] || 0) + 1; });
    store.set(KEY, S); root(debriefHTML());
  },
  reset() { ui.modalOnClose = null; openModal('Remettre à zéro ?', '<p>Ton bilan défensif sera effacé.</p>', '<div class="btn-row"><button class="btn" data-cmd="close">Garder</button><button class="btn primary" data-def="reset-ok">Effacer</button></div>'); },
  'reset-ok'() { V.stat = blank(); store.set(KEY, V.stat); closeModal(); root(setupHTML()); }
};
function help() {
  ui.modalOnClose = null;
  openModal('Aide : la défense', `<dl class="gloss">${Object.values(ADV).map(([t, d]) => `<div><dt>${t}</dt><dd>${d}</dd></div>`).join('')}</dl>`, '<button class="btn primary block" data-cmd="close">Compris</button>');
}
document.addEventListener('click', e => { const t = e.target.closest('[data-def]'); if (t && !t.disabled && CMD[t.dataset.def]) CMD[t.dataset.def](t.dataset); });
document.addEventListener('keydown', e => {
  if (!V.s || !$('#modal').hidden || !$('#screenDefense').classList.contains('active') || e.ctrlKey || e.altKey || e.metaKey) return;
  const m = /^(?:Digit|Numpad)([1-9])$/.exec(e.code || '');
  if (m && !V.entry) { const b = $$('#defPanel .action')[+m[1] - 1]; if (b) b.click(); }
  else if (e.key === 'Enter' && V.entry) { e.preventDefault(); const b = $('#defPanel .btn.primary'); if (b) b.click(); }
});
document.addEventListener('DOMContentLoaded', () => { V.stat = Object.assign(blank(), store.get(KEY, {})); V.set = Object.assign(V.set, store.get(KEY_SET, {})); });
/** Défense d'une possession de match : rend la main à la fin. */
function startFor(s, onEnd) { clearTimers(); V.busy = false; V.s = s; V.entry = null; V.onEnd = onEnd; reorder(); showScreen('screenDefense'); root(playHTML()); drawScene(s, false, 300); }
const resume = () => { Film.stop(); V.busy = false; showScreen('screenDefense'); root(playHTML()); drawScene(V.s, true); };
Film.setDefence({ face: faceDef, spots, draw(s) { if (!$('#defScene svg')) drawScene(s, true); PIECES.forEach(id => put(id, spots(s).o[id] || null, true)); put('ball', spots(s).ball, true); const t = $('#defScene .dfloat'); if (t) t.classList.remove('go'); } });
return { startFor, resume, help, get state() { return V; } };
})();
