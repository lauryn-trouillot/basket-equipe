'use strict';
/* =========================================================================
   SUITES — quand une action échoue, le jeu continue là où elle s'est arrêtée

   route : tu as le ballon, il t'a coupé la route. Tu es entre la ligne à 3 points et la raquette.
   coupe : tu n'as pas été servie après ta course ou ton écran. La meneuse a le ballon.
   Ce fichier complète moteur.js : mêmes fiches, mêmes calculs, mêmes verdicts.
   ========================================================================= */
/** Comment il t'arrête, quand il te coupe la route. */
const ROUTES = {
  carre:   { label: 'devant toi, bien équilibré', tag: 'DEVANT', posture: 'colle', desc: 'Il est <b>devant toi, équilibré</b> : il a fini son déplacement.', cue: 'Tout droit, c’est un mur. Un changement de direction ou une passe le fait repartir.' },
  emporte: { label: 'emporté par son élan', tag: 'EMPORTÉ', posture: 'colle', desc: 'Il est arrivé vite : <b>son poids part dans le sens de ton dribble</b>.', cue: 'Il ne peut pas s’arrêter net : freine, ou change de main.' },
  recule:  { label: 'en recul, pour protéger le cercle', tag: 'RECULE', posture: 'retrait', desc: 'Il t’a coupé la route <b>en reculant</b> : il est plus bas que toi.', cue: 'Il protège le cercle et te laisse l’espace pour tirer.' },
  battu:   { label: 'déséquilibré par ton dribble', tag: 'BATTU', posture: 'desequilibre', desc: 'Ton dribble l’a <b>envoyé du mauvais côté</b>.', cue: 'La route est ouverte tout de suite, pas dans une seconde.' }
};
/** Où est ta défenseuse, quand tu n'as pas été servie. */
const COUPES = {
  devant:   { label: 'entre toi et le ballon', tag: 'DEVANT', desc: 'Ta défenseuse est <b>entre toi et le ballon</b> : elle interdit la passe, mais le cercle est dans son dos.', cue: 'Derrière elle, il n’y a personne.' },
  derriere: { label: 'côté cercle', tag: 'CÔTÉ CERCLE', desc: 'Ta défenseuse est <b>côté cercle</b> : elle protège le panier, mais pas la ligne de passe.', cue: 'Elle t’empêche d’aller au cercle, pas de recevoir.' },
  oubli:    { label: 'regarde le ballon', tag: 'T’OUBLIE', desc: 'Ta défenseuse <b>regarde le ballon</b> et t’a perdue de vue.', cue: 'Bouge maintenant, avant qu’elle se retourne.' }
};
const SUITE_ROUTE = { carre: 0.48, emporte: 0.32, recule: 0.20 };
const SUITES = new Set(['route', 'coupe']);
/** Les branches « il te coupe la route » : même endroit, mais il peut t'arrêter de plusieurs façons. */
function versRoute(p, text, set, poids = SUITE_ROUTE) {
  const total = Object.values(poids).reduce((a, b) => a + b, 0);
  return Object.entries(poids).filter(([, w]) => w > 0).map(([read, w]) => suite(p * w / total, false, text, { lean: 'neutre', shade: 'neutre', cover: null, chase: null, open: null, dribble: 'encours', help: 0, ...set, zone: 'route', read, posture: ROUTES[read].posture }));
}
/** Les branches « tu n'as pas été servie » : tu restes où ta course t'a menée. */
function versCoupe(p, text, from, spot, poids) {
  const total = Object.values(poids).reduce((a, b) => a + b, 0);
  return Object.entries(poids).filter(([, w]) => w > 0).map(([read, w]) => suite(p * w / total, false, text, { zone: 'coupe', from, spot, read, posture: 'colle', shade: 'neutre' }));
}
const COUPE_PRES = { devant: 0.34, derriere: 0.46, oubli: 0.20 }, COUPE_LOIN = { devant: 0.56, derriere: 0.28, oubli: 0.16 };
const leadRoute = s => s.from === 'tete' || s.from === 'pnr';

/* ---------- Fiches : où se jouent les moves ---------- */
[['hesi', 'change de rythme'], ['cross', 'change de main'], ['inout', 'fausse direction'], ['jambes', 'change de main, protégé'], ['dos', 'change de main, protégé'], ['spin', 'pivote sur lui']].forEach(([id, sub]) => { MOVES[id].zones.push('route'); MOVES[id].sub.route = sub; });
MOVES.spin.tip.route = 'Tu pivotes sur lui pour repartir de l’autre côté. Idéal s’il est emporté par son élan.';
MOVES.cross.tip.route = 'Tu changes de main devant lui. Idéal s’il est emporté par son élan.';
MOVES.hesi.tip.route = 'Tu ralentis comme pour tirer, il se relève, tu repars.';
[['drive', 'insiste tout droit', 'Tu repars vers le cercle du même côté. Seulement s’il est vraiment battu ou s’il a reculé.'], ['pullup', 'arrêt et tir, 2 points', 'Tu t’arrêtes net et tu tires à mi-distance. Idéal s’il recule ou si son élan l’emporte.'], ['stepback', '2 points en reculant', 'Tu recules d’un pas en dribble pour tirer par-dessus lui.'], ['passe', 'ressors le ballon', 'Tu ressors le ballon : il t’a arrêtée, mais la défense a bougé.'], ['pocket', 'à celle qui va au cercle', 'Ta pivot part au cercle pendant qu’on te regarde : passe au sol dans sa course.']].forEach(([id, sub, tip]) => { MOVES[id].zones.push('route'); MOVES[id].sub.route = sub; MOVES[id].tip.route = tip; });
[['sceller', 'prends-la dans ton dos', 'Tu prends position près du cercle, main tendue. Idéal si ta défenseuse est côté cercle.'], ['back', 'coupe dans son dos', 'Elle t’interdit le ballon : tu coupes au cercle dans son dos.'], ['reposer', 'reviens jouer l’écran (8 s)', 'Tu ressors et vous rejouez un écran. Ça prend deux fois plus de temps.']].forEach(([id, sub, tip]) => { MOVES[id].zones.push('coupe'); MOVES[id].sub.coupe = sub; MOVES[id].tip.coupe = tip; });
Object.assign(MOVES, {
  ressortir: { famille: 'dribble', base: true, dribble: true, zones: ['route'], label: 'Ressortir en dribble', sub: { route: 'reviens en arrière' }, tip: { route: 'Tu recules en dribble pour rejouer. Avec une poseuse, elle revient te poser un écran, mais ça prend deux fois plus de temps.' } },
  lobcoupe: { famille: 'course', base: true, zones: ['coupe'], label: 'Demander le lob', sub: { coupe: 'main haute, côté cercle' }, tip: { coupe: 'Elle est devant toi : tu demandes la passe lobée par-dessus elle, vers le cercle.' } },
  ecarter: { famille: 'course', base: true, zones: ['coupe'], label: 'T’écarter', sub: { coupe: 'vers l’extérieur' }, tip: { coupe: 'Tu t’écartes derrière la ligne à 3 points. Idéal si elle protège le cercle ou t’a oubliée.' } }
});
const SEULEMENT = { pocket: s => s.zone !== 'route' || leadRoute(s), sceller: s => s.zone !== 'coupe' || s.spot === 'pres', lobcoupe: s => s.spot === 'pres', back: s => s.zone !== 'coupe' || s.spot === 'loin' };

/* ---------- Route coupée ---------- */
function routePlan(s, a, out, R, last) {
  const d = s.def, P = PLAYER_STATS, r = s.read, lvl = niveau(a), lead = leadRoute(s), moves = Math.min(3, s.dribbleMoves + 1);
  const hand = side => (side === 'faible' ? GAME_CONFIG.weakHandFactor : 1);
  const again = (p, text, poids) => versRoute(p, text, { dribbleMoves: moves }, poids);
  if (DRIBBLES[a]) {
    const D = DRIBBLES[a], target = D.change ? otherSide(s.ballSide) : s.ballSide;
    const base = dribbleProb({ ...s, def: { ...d, posture: r === 'recule' ? 'retrait' : 'colle', shade: 'neutre' } }, a);
    const prob = R(base + { carre: 0, emporte: D.change ? 0.20 : -0.10, recule: a === 'hesi' ? 0.04 : -0.04, battu: -0.12 }[r]);
    const steal = (1 - prob) * clamp((D.vol[0] + d.anticipation * D.vol[1] + d.longueur * D.vol[2]) * (r === 'recule' ? 0.6 : 1) * (lvl === 1 ? 1.25 : 1), 0.02, 0.6);
    const go = lead ? { driveDir: 'milieu', lane: handOf(target) } : { driveDir: sideToDirection(s.wing, target) };
    out.branches = [{ ...suite(prob, true, `${D.ok}${D.change ? ` (main ${handOf(target)})` : ''} : il est battu, tu repars vers le cercle.`, { zone: 'raquette', read: null, from: null, posture: 'desequilibre', shade: 'neutre', ballSide: target, dribbleMoves: moves, ...go }), enteredLane: true },
      fin(steal, 'perte', D.steal, { turnover: 'interception' }),
      ...again(1 - prob - steal, 'Il a suivi : il est encore devant toi.', { carre: 0.7, emporte: 0.18, recule: 0.12 })];
    return out;
  }
  switch (a) {
    case 'drive': {
      const prob = R(P.vitesse * (0.9 + 0.1 * P.dribble / 0.85) * hand(s.ballSide) * (1 - d.jambes * 0.5) + (P.force - 0.6) * 0.15 + { carre: -0.24, emporte: -0.20, recule: -0.08, battu: 0.32 }[r] + piedBonus(d, handOf(s.ballSide)));
      const steal = (1 - prob) * (0.14 + d.anticipation * 0.22), foul = r === 'carre' ? (1 - prob) * 0.10 : 0;
      out.branches = [{ ...suite(prob, true, 'Tu passes : te voilà dans la raquette !', { zone: 'raquette', read: null, from: null, posture: 'desequilibre', shade: 'neutre' }), enteredLane: true },
        fin(steal, 'perte', 'Il t’attendait : main sur le ballon, balle perdue.', { turnover: 'interception' }),
        ...(foul ? [fin(foul, 'perte', 'Il était arrêté devant toi : passage en force.', { turnover: 'passage' })] : []),
        ...again(1 - prob - steal - foul, 'Il te coupe encore la route.', { carre: 0.6, emporte: 0.15, recule: 0.25 })];
      return out;
    }
    case 'pullup': {
      const prob = R(shotBase(s, 'miDistance') * { carre: 0.66, emporte: 0.93, recule: 0.98, battu: 0.9 }[r] * (1 - d.longueur * (r === 'carre' ? 0.28 : 0.10)), 0.03, 0.9);
      out.branches = shotPlan(prob, 2, r === 'carre' ? d.longueur * 0.32 : 0.02, { ok: 'Arrêt, tir à mi-distance : panier !', block: 'Contré ! Il était encore devant toi.', ko: 'Pull-up manqué.' });
      return out;
    }
    case 'stepback': {
      const prob = R(shotBase(s, 'miDistance') * (lvl === 1 ? 0.74 : 0.94) * { carre: 0.86, emporte: 0.82, recule: 0.84, battu: 0.78 }[r] * (1 - d.longueur * 0.18), 0.03, 0.9);
      out.branches = withLoss(lvl === 1 ? 0.08 : 0.03, 'marcher', 'Marcher en reculant : trop de pas. Balle perdue.', shotPlan(prob, 2, r === 'carre' ? d.longueur * 0.10 : 0.03, { ok: 'Step-back à mi-distance… dedans !', block: 'Contré malgré le recul !', ko: 'Step-back manqué.' }));
      return out;
    }
    case 'pocket': {
      const mate = { carre: 0.47, emporte: 0.50, recule: 0.40, battu: 0.46 }[r] - (last ? 0.03 : 0), risk = clamp((0.10 + d.anticipation * 0.08 + (r === 'recule' ? 0.07 : 0)) * (1.25 - P.passe), 0.01, 0.45);
      R(1 - risk, 0, 1); out.probLabel = 'Chance que la passe arrive'; out.secondary = { label: 'Tir de ta pivot (2 pts)', prob: mate };
      out.branches = passPlan(risk, mate, 'interieure', 'Passe au sol interceptée.', 'Passe dans la course de ta pivot… panier ! Passe décisive.', 'Passe à ta pivot… son tir ne rentre pas.');
      return out;
    }
    case 'passe': {
      const mate = 0.42 + (P.passe - 0.65) * 0.12 + (r === 'recule' ? -0.02 : 0.01) - (last ? 0.13 : 0), risk = clamp((0.05 + d.anticipation * 0.08 + (r === 'carre' ? 0.03 : 0)) * (1.2 - P.passe), 0.01, 0.4);
      R(1 - risk, 0, 1); out.probLabel = 'Chance que la passe arrive'; out.secondary = { label: lead ? 'Tir de l’extérieure (2 pts)' : 'Tir de la meneuse (2 pts)', prob: mate };
      out.branches = passPlan(risk, mate, lead ? 'aile' : 'meneuse', 'Passe interceptée.', 'Tu ressors, ça relance… panier ! Passe décisive.', 'Tu ressors, ça relance… le tir ne rentre pas.');
      return out;
    }
    case 'ressortir': {
      out.probLabel = 'Chance de ressortir proprement'; out.prob = 0.96;
      const base = DEFENDER_PROFILES[d.profile], back = { from: null, read: null, help: 0, dribble: 'encours', dribbleMoves: moves, shade: 'neutre' };
      const set = lead ? { zone: 'tete', cover: null, chase: null, lane: null } : { zone: 'aile' }, t = lead ? base.triche : 0;
      const txt = lead ? 'Tu ressors en tête de raquette, ta pivot revient poser un écran : ça prend 8 secondes.' : 'Tu ressors à l’aile : le duel reprend.';
      out.branches = [fin(0.04, 'perte', 'Il a suivi ton recul et touché le ballon.', { turnover: 'interception' }),
        ...[['colle', 0.7], ['retrait', 0.3]].flatMap(([posture, w]) => (lead ? [['triche', t], ['neutre', 1 - t]] : [['neutre', 1]]).map(([lean, q]) => ({ ...suite(0.96 * w * q, true, txt, { ...back, ...set, posture, lean }), lent: lead })))];
      return out;
    }
  }
  throw new Error(`Move inconnu, route coupée : ${a}`);
}

/* ---------- Pas servie : la suite de la coupe ---------- */
function coupePlan(s, a, out, R) {
  const d = s.def, P = PLAYER_STATS, r = s.read, near = s.spot === 'pres';
  out.probLabel = 'Chance d’être servie';
  const again = (p, text) => versCoupe(p, text, s.from, s.spot, near ? COUPE_PRES : COUPE_LOIN);
  const lost = (p, k) => (1 - p) * (k + d.anticipation * 0.14);
  if (a === 'reposer') {
    const reads = s.from === 'ps' ? d.poses : d.lectures, txt = s.from === 'ps' ? 'Tu ressors et tu reposes un écran pour la meneuse : ça prend 8 secondes.' : 'Tu reviens à ton départ, l’écran est reposé pour toi : ça prend 8 secondes.';
    out.prob = 0.98; out.probLabel = 'Chance de rejouer l’écran';
    out.branches = [fin(0.02, 'perte', 'Écran mobile : faute offensive.', { turnover: 'passage' }), ...Object.entries(reads).map(([read, w]) => suite(0.98 * w, true, txt, { zone: s.from, from: null, spot: null, read, posture: 'colle' })).map(b => ({ ...b, lent: true }))];
    return out;
  }
  if (a === 'ecarter') {
    const [o, sp, co] = { oubli: [0.46, 0.34, 0.08], derriere: [0.22, 0.36, 0.22], devant: [0.02, 0.12, 0.18] }[r], no = 1 - o - sp - co, l = 0.03 + (r === 'devant' ? 0.06 : 0), keep = 1 - l;
    R(keep * (o + sp + co), 0, 1);
    const spot = near ? 'coin' : 'aile', where = near ? 'dans le coin' : 'à l’aile';
    const got = (p, open, text) => suite(keep * p, open !== 'controle', text, { zone: 'recep', from: null, open, spot, read: null, ballSide: 'fort', dribble: 'dispo', posture: open === 'ouvert' ? 'retrait' : open === 'sprint' ? 'desequilibre' : 'colle' });
    out.branches = [fin(l, 'perte', 'Passe interceptée pendant que tu t’écartais.', { turnover: 'interception' }), got(o, 'ouvert', `Tu reçois ${where}, seule !`), got(sp, 'sprint', `Tu reçois ${where} : elle arrive en courant.`), got(co, 'controle', `Tu reçois ${where} : elle revient sous contrôle.`),
      ...again(keep * no, 'Elle t’a suivie : pas de passe.')];
    return out;
  }
  if (a === 'sceller') {
    const prob = R({ derriere: 0.56, oubli: 0.48, devant: 0.18 }[r] + (P.force - d.force) * 0.25), l = lost(prob, 0.14);
    out.branches = [suite(prob, true, 'Tu la bloques dans ton dos : ballon au poste bas !', { zone: 'poste', depth: 'pres', from: null, spot: null, read: null, dribble: 'dispo', posture: 'colle', shade: 'neutre' }), fin(l, 'perte', 'Passe interceptée : elle était devant toi.', { turnover: 'interception' }), ...again(1 - prob - l, 'Elle ne t’a pas laissé prendre position.')];
    return out;
  }
  if (a === 'lobcoupe' || a === 'back') {
    const prob = R(a === 'back' ? { devant: 0.64, oubli: 0.54, derriere: 0.12 }[r] + (P.vitesse - 0.75) * 0.25 : { devant: 0.58, oubli: 0.52, derriere: 0.14 }[r] + (P.detente - 0.7) * 0.25), l = lost(prob, a === 'back' ? 0.10 : 0.12);
    const dir = a === 'back' ? 'fond' : 'milieu';
    out.branches = [{ ...suite(prob, true, a === 'back' ? 'Tu coupes dans son dos : la passe arrive au cercle !' : 'Le lob passe par-dessus elle : tu es au cercle !', { zone: 'raquette', from: null, spot: null, read: null, driveDir: dir, ballSide: dirToSide(s.wing, dir), posture: 'desequilibre', shade: 'neutre', dribble: 'mort' }), enteredLane: true },
      fin(l, 'perte', 'Passe trop courte : interceptée.', { turnover: 'interception' }), ...again(1 - prob - l, a === 'back' ? 'Elle a reculé à temps : pas de passe.' : 'La meneuse n’a pas pu lancer le lob.')];
    return out;
  }
  throw new Error(`Move inconnu, coupe : ${a}`);
}

/* ---------- Verdict du coach ---------- */
const ROUTE_TEXT = { carre: 'Il est équilibré devant toi : fais-le bouger (changement de main, step-back) ou sers-toi d’une coéquipière.', emporte: 'Son élan l’emporte : c’est le moment de freiner pour tirer, ou de changer de main.', recule: 'Il a reculé pour protéger le cercle : le tir à mi-distance est offert.', battu: 'Il est déséquilibré : attaque tout de suite.' };
const COUPE_TEXT = { devant: 'Elle est entre toi et le ballon : le cercle est dans son dos.', derriere: 'Elle est côté cercle : prends position devant elle, ou écarte-toi.', oubli: 'Elle regarde le ballon : bouge tout de suite, elle ne te voit pas.' };
const routeNo = tag => x => [[x.last, 'Il restait très peu de temps : il fallait finir.', 'chrono'], [true, ROUTE_TEXT[x.read], tag]];
const coupeNo = x => [[true, COUPE_TEXT[x.read], 'lecture_sortie']];
const changeRoute = { pour: x => [[x.read === 'emporte', 'Son élan l’emporte dans le sens de ton dribble : tu changes de main, il ne peut pas suivre.'], [x.read === 'carre', 'Il est équilibré devant toi : il fallait le faire bouger avant d’attaquer.'], [true, 'Changer de direction te redonne un angle.']], contre: routeNo('surdribble') };
const memeRoute = { pour: x => [[x.read === 'recule', 'Il recule : ton changement de rythme le fait se relever.'], [true, 'Le changement de rythme peut le relever.']], contre: routeNo('surdribble') };
const AU_ROUTE = {
  cross: changeRoute, jambes: changeRoute, dos: changeRoute, spin: changeRoute, hesi: memeRoute, inout: memeRoute,
  drive: { pour: x => [[x.read === 'battu', 'Il est déséquilibré : tu repars avant qu’il se replace.'], [true, 'Tu as assez de vitesse pour repartir.']], contre: routeNo('drive_mur') },
  pullup: { pour: x => [[x.read === 'recule', 'Il a reculé pour protéger le cercle : tu prends le tir qu’il te laisse.'], [x.read === 'emporte', 'Son élan l’emporte : tu t’arrêtes net, il te dépasse.'], [true, 'Tir arrêté pris à temps.']], contre: routeNo('tir_conteste') },
  stepback: { pour: x => [[x.read === 'carre', 'Il est équilibré et collé : reculer crée l’espace du tir.'], [true, 'Ton step-back crée l’espace.']], contre: routeNo('tir_conteste') },
  pocket: { pour: x => [[true, 'On te regarde : ta pivot part au cercle, tu la sers dans sa course.']], contre: routeNo('passe_precoce') },
  passe: { pour: x => [[x.read === 'carre', 'La route est fermée et il est en place : tu ressors, la défense doit encore bouger.'], [true, 'Pas d’avantage ici : faire tourner est juste.']], contre: routeNo('passe_precoce') },
  ressortir: { pour: x => [[x.read === 'carre', 'La route est fermée : tu ressors sans perdre le ballon pour rejouer.'], [true, 'Tu gardes le ballon et tu rejoues.']], contre: x => [[x.last, 'Plus le temps de ressortir : il fallait finir.', 'chrono'], [true, `Ressortir rend l’avantage à la défense. ${ROUTE_TEXT[x.read]}`, 'surdribble']] }
};
const AU_COUPE = {
  sceller: { pour: x => [[x.read === 'derriere', 'Elle est côté cercle : tu prends position devant elle, main tendue.'], [true, 'Prendre position te donne un ballon près du cercle.']], contre: coupeNo },
  lobcoupe: { pour: x => [[x.read === 'devant', 'Elle est devant toi : le lob passe par-dessus elle, vers le cercle.'], [true, 'Elle ne te voit pas : demande le ballon au cercle.']], contre: coupeNo },
  back: { pour: x => [[x.read === 'devant', 'Elle t’interdit le ballon : tu coupes dans son dos !'], [true, 'Elle ne te voit pas : tu coupes au cercle.']], contre: coupeNo },
  ecarter: { pour: x => [[x.read === 'oubli', 'Elle regarde le ballon : tu t’écartes, seule.'], [x.read === 'derriere', 'Elle protège le cercle : l’extérieur est libre.'], [true, 'T’écarter ouvre une ligne de passe.']], contre: coupeNo },
  reposer: { pour: x => [[true, 'Rien ne s’ouvre : rejouer l’écran relance l’action.']], contre: x => [[x.last, 'Plus le temps de rejouer l’écran.', 'chrono'], [true, `Rejouer l’écran prend du temps. ${COUPE_TEXT[x.read]}`, 'lecture_sortie']] }
};
[...new Set([...Object.keys(AU_ROUTE), ...Object.keys(AU_COUPE)])].forEach(id => {
  const old = LECTURES[id], at = x => (x.zone === 'route' && AU_ROUTE[id]) || (x.zone === 'coupe' && AU_COUPE[id]) || old;
  LECTURES[id] = { pour: x => at(x).pour(x), contre: x => at(x).contre(x) };
});
