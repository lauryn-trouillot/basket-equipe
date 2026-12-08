'use strict';
/* =========================================================================
   MOTEUR DE JEU — personnage, moves, défense, décision et exécution
   Aucun affichage ici : ce fichier peut être testé seul (node).

   Plan :
     1. Personnage             5. Ce que chaque move provoque (plan)
     2. Réglages               6. Points attendus
     3. Moves                  7. Verdict du coach
     4. Défense et outils      8. Déroulé d'une décision

   Principe : plan(s, move) liste TOUT ce qui peut arriver, avec les chances
   calculées pour TON personnage. Le même plan sert à tirer le résultat au sort
   et à calculer les points attendus. Le coach juge donc un choix sur ce qu'il
   rapporte vraiment avec tes qualités et tes moves, jamais sur le résultat.
   ========================================================================= */

/* -------------------------------------------------------------------------
   1. PERSONNAGE
   Qualités de 0.0 (faible) à 1.0 (élite) ; tailles en centimètres.
   moves : 0 = pas acquis (n'est pas proposé) · 1 = en apprentissage · 2 = maîtrisé
   ------------------------------------------------------------------------- */
const QUALITES = { vitesse: 'Vitesse', dribble: 'Dribble', detente: 'Détente', force: 'Force', passe: 'Passe' };
const POSTES = {
  1: { nom: 'Meneuse', resume: 'Dribble et passe : crée pour les autres.',
    perso: { taille: 168, envergure: 170, vitesse: 0.90, dribble: 0.90, detente: 0.70, force: 0.45, passe: 0.88, reussite: { troisPoints: 0.38, miDistance: 0.44, layup: 0.64 },
      moves: { jab: 1, hesi: 2, cross: 2, inout: 2, jambes: 2, dos: 1, spin: 0, stepback: 1, euro: 1, floater: 2, reverse: 1, dropstep: 0, hook: 0, fadeaway: 0, upunder: 0, split: 1, lob: 1, fade: 0, pasdecote: 1, slip: 0, relais: 0 } } },
  2: { nom: 'Arrière', resume: 'Adresse et tirs créés en dribble.',
    perso: { taille: 173, envergure: 176, vitesse: 0.84, dribble: 0.80, detente: 0.74, force: 0.52, passe: 0.70, reussite: { troisPoints: 0.43, miDistance: 0.48, layup: 0.64 },
      moves: { jab: 2, hesi: 1, cross: 2, inout: 1, jambes: 2, dos: 1, spin: 0, stepback: 2, euro: 1, floater: 1, reverse: 1, dropstep: 0, hook: 0, fadeaway: 1, upunder: 0, split: 0, lob: 0, fade: 2, pasdecote: 2, slip: 0, relais: 0 } } },
  3: { nom: 'Ailière', resume: 'Polyvalente : drive, tir et finition.',
    perso: { taille: 176, envergure: 178, vitesse: 0.90, dribble: 0.85, detente: 0.85, force: 0.60, passe: 0.65, reussite: { troisPoints: 0.43, miDistance: 0.60, layup: 0.75 },
      moves: { jab: 1, hesi: 1, cross: 2, inout: 2, jambes: 1, dos: 0, spin: 0, stepback: 1, euro: 1, floater: 1, reverse: 1, dropstep: 1, hook: 0, fadeaway: 1, upunder: 0, split: 0, lob: 0, fade: 1, pasdecote: 1, slip: 1, relais: 1 } } },
  4: { nom: 'Ailière forte', resume: 'Puissance et tir à mi-distance.',
    perso: { taille: 183, envergure: 187, vitesse: 0.68, dribble: 0.58, detente: 0.72, force: 0.80, passe: 0.60, reussite: { troisPoints: 0.33, miDistance: 0.47, layup: 0.68 },
      moves: { jab: 2, hesi: 0, cross: 1, inout: 0, jambes: 0, dos: 0, spin: 2, stepback: 0, euro: 1, floater: 0, reverse: 1, dropstep: 2, hook: 1, fadeaway: 2, upunder: 1, split: 0, lob: 0, fade: 0, pasdecote: 0, slip: 2, relais: 2 } } },
  5: { nom: 'Pivot', resume: 'Taille et force : finit près du cercle.',
    perso: { taille: 190, envergure: 195, vitesse: 0.55, dribble: 0.42, detente: 0.70, force: 0.92, passe: 0.55, reussite: { troisPoints: 0.20, miDistance: 0.42, layup: 0.72 },
      moves: { jab: 1, hesi: 0, cross: 0, inout: 0, jambes: 0, dos: 0, spin: 2, stepback: 0, euro: 0, floater: 1, reverse: 1, dropstep: 2, hook: 2, fadeaway: 1, upunder: 1, split: 0, lob: 0, fade: 0, pasdecote: 0, slip: 1, relais: 1 } } }
};
const PLAYER_STATS = { id: 'p1', nom: '', poste: 3, mainForte: 'droite', ...JSON.parse(JSON.stringify(POSTES[3].perso)) };
const NIVEAUX = ['Pas acquis', 'En apprentissage', 'Maîtrisé'];
const NIVEAU_FACTEUR = [0, 0.74, 1];

/* -------------------------------------------------------------------------
   2. RÉGLAGES DU JEU
   ------------------------------------------------------------------------- */
const GAME_CONFIG = {
  clockStart: 20,         // la balle arrive à l'aile avec 20 s (4 s ont servi à la monter)
  secondsPerDecision: 4,  // chaque décision consomme 4 s
  maxDecisions: 5,        // 20 s / 4 s = 5 décisions au maximum
  weakHandFactor: 0.85,   // pénalité d'exécution quand on attaque main faible
  wingShotPoints: 3,      // à l'aile, la joueuse est derrière la ligne à 3 points
  laneShotPoints: 2,
  ecartTailleMax: 12,     // écart (cm) qui fait passer la gêne de « égale » à « maximale »
  confianceParCran: 0.04, // confiance de −2 à +2 ; chaque cran = ±4 % sur ses tirs
  decisionTimer: { doux: 8, normal: 5, pro: 3 },
  decisionTimerRaquette: -1,
  // Verdict du coach : écart de points attendus avec la meilleure option
  ecartBon: 0.08, ecartMoyen: 0.30,
  patience: 0.96          // un avantage qu'on remet à plus tard vaut un peu moins : la défense se réorganise
};

/* -------------------------------------------------------------------------
   3. MOVES — un move = une fiche
   zones : où on peut le jouer · base : tout le monde l'a, il n'est jamais « pas acquis »
   dribble : il faut un dribble vivant
   cle : partage le niveau d'un autre move (le drop step se joue des deux côtés)
   ------------------------------------------------------------------------- */
const FAMILLES = { feinte: 'Feinter', dribble: 'Dribbler', course: 'Sortir de l’écran', pose: 'Après ton écran', ecran: 'Jouer l’écran', attaque: 'Attaquer', poste: 'Poste bas', tir: 'Tirer', passe: 'Passer', rebond: 'Rebond offensif' };
const MOVES = {
  feinte:   { famille: 'feinte', base: true, zones: ['aile', 'raquette', 'poste', 'recep'], label: 'Feinte de tir', sub: { aile: 'montre le tir', raquette: 'arrête le dribble', poste: 'montre le tir' },
    tip: { recep: 'Tu montres le tir : s’il arrive trop vite, il s’envole devant toi.', poste: 'Tu montres le tir par-dessus ton épaule pour faire sauter la défense.', aile: 'Ballon vers le front, sans sauter, pour faire lever le défenseur.', raquette: 'Tu arrêtes ton dribble et tu montres le tir pour faire sauter le défenseur.' } },
  jab:      { famille: 'feinte', zones: ['aile'], label: 'Pas de provocation', sub: { aile: 'fais-le reculer' },
    tip: { aile: 'Un petit pas sec vers le panier, sans dribbler : il recule, et ton tir s’ouvre. Seulement si tu n’as pas encore dribblé.' } },
  hesi:     { famille: 'dribble', dribble: true, zones: ['aile', 'tete', 'pnr'], label: 'Hésitation', sub: { aile: 'change de rythme' },
    tip: { aile: 'Tu ralentis en dribble comme pour tirer, il se relève, tu accélères.' } },
  cross:    { famille: 'dribble', dribble: true, zones: ['aile', 'raquette', 'tete', 'pnr'], label: 'Crossover', sub: { aile: 'change de main', raquette: 'change de main' },
    tip: { aile: 'Le ballon passe d’une main à l’autre devant toi. Rapide, mais exposé.', raquette: 'Changement de main rapide pour retrouver un angle.' } },
  inout:    { famille: 'dribble', dribble: true, zones: ['aile', 'raquette', 'tete'], label: 'In & Out', sub: { aile: 'fausse direction', raquette: 'fausse direction' },
    tip: { aile: 'Tu fais croire au crossover, puis tu ramènes le ballon du même côté.', raquette: 'Fausse direction près du cercle.' } },
  jambes:   { famille: 'dribble', dribble: true, zones: ['aile', 'tete'], label: 'Entre les jambes', sub: { aile: 'change de main, protégé' },
    tip: { aile: 'Le ballon passe entre tes jambes : moins explosif que le crossover, mais ton corps le protège.' } },
  dos:      { famille: 'dribble', dribble: true, zones: ['aile', 'tete'], label: 'Dans le dos', sub: { aile: 'change de main, protégé' },
    tip: { aile: 'Le ballon passe derrière toi. Parfait quand il est collé et tend les mains.' } },
  spin:     { famille: 'dribble', dribble: true, zones: ['aile', 'raquette', 'poste'], label: 'Roulette (spin)', sub: { aile: 'pivote sur lui', raquette: 'pivote sur lui', poste: 'tourne du côté opposé' },
    tip: { aile: 'Tu tournes dos à lui pour repartir de l’autre côté. Il faut du contact : il doit être collé et fermer ton côté.', raquette: 'Tu tournes autour du défenseur replacé. Attention : tu ne vois pas l’aide.', poste: 'Il pousse d’un côté : tu roules dans son dos vers l’autre.' } },
  drive:    { famille: 'attaque', base: true, dribble: true, zones: ['aile'], label: 'Drive direct', sub: { aile: 'attaque le cercle' },
    tip: { aile: 'Tu attaques le panier en dribble, du côté de la main qui tient le ballon (flèche en zigzag).' } },
  pop:      { famille: 'course', base: true, zones: ['sb'], label: 'Sortie droite (pop)', sub: { sb: 'vers l’aile' },
    tip: { sb: 'Tu sors tout droit vers l’aile. Idéal si ton défenseur est bloqué dans l’écran.' } },
  curl:     { famille: 'course', base: true, zones: ['sb'], label: 'Curl', sub: { sb: 'enroule vers le cercle' },
    tip: { sb: 'Tu enroules l’écran vers la raquette. Idéal s’il te suit dans le dos.' } },
  fade:     { famille: 'course', zones: ['sb'], label: 'Fade', sub: { sb: 'écarte-toi dans le coin' },
    tip: { sb: 'Tu t’écartes vers le coin. Idéal s’il passe sous l’écran.' } },
  back:     { famille: 'course', base: true, zones: ['sb'], label: 'Backdoor', sub: { sb: 'coupe dans son dos' },
    tip: { sb: 'Tu fais un pas vers l’écran, puis tu coupes au cercle. Idéal s’il t’interdit la sortie.' } },
  attaquerco: { famille: 'attaque', base: true, zones: ['recep'], label: 'Attaquer le closeout', sub: { recep: 'drive dès la réception' },
    tip: { recep: 'Tu pars en dribble dès que tu reçois, pendant qu’il arrive encore.' } },
  garder:   { famille: 'feinte', base: true, zones: ['recep'], label: 'Garder en triple menace', sub: { recep: 'joue le 1 contre 1' },
    tip: { recep: 'Pas d’avantage ? Tu te places en triple menace et tu joues ton duel.' } },
  pasdecote: { famille: 'tir', zones: ['recep'], label: 'Pas de côté', sub: { recep: '3 points décalé' },
    tip: { recep: 'Un dribble sur le côté pour laisser passer le défenseur lancé, puis 3 points.' } },
  roll:     { famille: 'pose', base: true, zones: ['ps'], label: 'Rouler au cercle', sub: { ps: 'roll' },
    tip: { ps: 'Tu pivotes et tu cours au cercle, main cible haute. Idéal si la grande est sortie sur la meneuse.' } },
  popout:   { famille: 'pose', base: true, zones: ['ps'], label: 'S’écarter (pop)', sub: { ps: 'derrière la ligne' },
    tip: { ps: 'Tu t’écartes derrière la ligne à 3 points. Idéal si la grande recule et que tu tires bien.' } },
  relais:   { famille: 'pose', zones: ['ps'], label: 'Relais (short roll)', sub: { ps: 'au lancer franc' },
    tip: { ps: 'Tu t’arrêtes au lancer franc pour recevoir et jouer à 4 contre 3. Idéal contre la prise à deux.' } },
  slip:     { famille: 'pose', zones: ['ps'], label: 'Slip', sub: { ps: 'file avant l’écran' },
    tip: { ps: 'Tu files au cercle sans finir l’écran. Idéal si ta défenseuse sort trop tôt.' } },
  sceller:  { famille: 'pose', base: true, zones: ['ps'], label: 'Sceller et poster', sub: { ps: 'prends-la dans ton dos' },
    tip: { ps: 'Tu prends position au poste bas sur la petite. Idéal après un changement.' } },
  reposer:  { famille: 'pose', base: true, zones: ['ps'], label: 'Reposer l’écran', sub: { ps: 'recommence' },
    tip: { ps: 'Rien ne s’ouvre : tu changes d’angle et tu poses un nouvel écran.' } },
  ecran:    { famille: 'ecran', base: true, dribble: true, zones: ['tete'], label: 'Utiliser l’écran', sub: { tete: 'pick & roll' },
    tip: { tete: 'Tu passes au ras de l’écran, épaule contre hanche. Ensuite, lis ce que fait la défense.' } },
  sans:     { famille: 'attaque', base: true, dribble: true, zones: ['tete'], label: 'Attaquer sans l’écran', sub: { tete: 'pars à l’opposé' },
    tip: { tete: 'Tu refuses l’écran et tu pars de l’autre côté. Parfait si ton défenseur a déjà triché vers l’écran.' } },
  split:    { famille: 'ecran', dribble: true, zones: ['pnr'], label: 'Split', sub: { pnr: 'entre les deux défenseuses' },
    tip: { pnr: 'Un dribble bas entre ton défenseur et la grande qui sort. Très rentable, très risqué.' } },
  tourner:  { famille: 'attaque', base: true, dribble: true, zones: ['pnr'], label: 'Attaquer le cercle', sub: { pnr: 'tourne le coin' },
    tip: { pnr: 'Tu tournes le coin et tu entres dans la raquette.' } },
  pocket:   { famille: 'passe', base: true, zones: ['pnr'], label: 'Passe à la rouleuse', sub: { pnr: 'au sol, dans la course' },
    tip: { pnr: 'Passe au sol à ta pivot qui roule vers le cercle. Idéale si deux défenseuses sont sur toi.' } },
  lob:      { famille: 'passe', zones: ['pnr'], label: 'Passe lobée', sub: { pnr: 'par-dessus' },
    tip: { pnr: 'Passe haute vers ta pivot, près du cercle. Idéale si une petite la défend après un changement.' } },
  layup:    { famille: 'attaque', base: true, zones: ['raquette'], label: 'Lay-up', sub: { raquette: 'finis au cercle' },
    tip: { raquette: 'Tu vas au bout, tout près du cercle.' } },
  euro:     { famille: 'attaque', dribble: true, zones: ['raquette'], label: 'Eurostep', sub: { raquette: 'contourne l’aide' },
    tip: { raquette: 'Deux pas en changeant de direction pour éviter la défenseuse placée devant toi.' } },
  reverse:  { famille: 'attaque', zones: ['raquette'], label: 'Lay-up renversé', sub: { raquette: 'de l’autre côté du cercle' },
    tip: { raquette: 'Tu passes sous le cercle et tu finis derrière : l’anneau te protège. Fait pour les drives ligne de fond.' } },
  floater:  { famille: 'attaque', zones: ['raquette'], label: 'Floater', sub: { raquette: 'par-dessus le grand' },
    tip: { raquette: 'Un tir en cloche, lâché avant d’arriver sur l’aide : il passe au-dessus des bras.' } },
  reculer:  { famille: 'poste', base: true, dribble: true, zones: ['poste'], label: 'Reculer en dribble', sub: { poste: 'gagne du terrain' },
    tip: { poste: 'Dos au panier, tu pousses en dribble pour te rapprocher du cercle. Ça attire la prise à deux.' } },
  dropstep: { famille: 'poste', zones: [], label: 'Drop step', sub: {}, tip: { poste: 'Un grand pas arrière qui enferme le défenseur dans ton dos, côté ligne de fond ou côté milieu.' } },
  dropfond: { famille: 'poste', cle: 'dropstep', dribble: true, zones: ['poste'], label: 'Drop step ligne de fond', sub: { poste: 'vers la ligne de fond' },
    tip: { poste: 'Grand pas arrière vers la ligne de fond : quand il ferme le milieu.' } },
  dropmilieu: { famille: 'poste', cle: 'dropstep', dribble: true, zones: ['poste'], label: 'Drop step milieu', sub: { poste: 'vers le milieu' },
    tip: { poste: 'Grand pas arrière vers le milieu : quand il ferme la ligne de fond.' } },
  hook:     { famille: 'poste', zones: ['poste'], label: 'Bras roulé (hook)', sub: { poste: 'vers le milieu' },
    tip: { poste: 'Tu tournes vers le milieu et tu tires d’un bras, ton corps entre le défenseur et le ballon.' } },
  upunder:  { famille: 'poste', zones: ['poste'], label: 'Up & under', sub: { poste: 'montre, puis passe dessous' },
    tip: { poste: 'Tu montres le tir, il saute, tu passes sous son bras. Contre un défenseur qui mord.' } },
  fadeaway: { famille: 'poste', zones: ['poste'], label: 'Fadeaway', sub: { poste: 'tir en reculant' },
    tip: { poste: 'Tu te retournes et tu tires en t’éloignant : difficile à contrer, difficile à mettre.' } },
  facetir:  { famille: 'poste', base: true, zones: ['poste'], label: 'Tir face au panier', sub: { poste: 'retourne-toi et tire' },
    tip: { poste: 'Tu pivotes face au panier et tu tires. Idéal s’il te laisse de l’espace.' } },
  tir:      { famille: 'tir', base: true, zones: ['aile', 'tete', 'pnr', 'recep'], label: 'Tir en suspension', sub: { aile: '3 points', recep: '3 points en réception', pnr: '3 points derrière l’écran' },
    tip: { recep: 'Pieds prêts, tu tires dès que tu reçois.', pnr: 'Tu tires à 3 points, protégée par l’écran. Idéal si ton défenseur est passé dessous.', aile: 'Tir en sautant, derrière la ligne à 3 points. Idéal quand on te laisse de l’espace.' } },
  pullup:   { famille: 'tir', base: true, zones: ['raquette', 'recep'], label: 'Pull-up', sub: { raquette: '2 points', recep: 'un dribble, 2 points' },
    tip: { recep: 'Un dribble pour éviter le retour du défenseur, puis tir à mi-distance.', raquette: 'Arrêt et tir dans la raquette, avant d’arriver sur l’aide.' } },
  stepback: { famille: 'tir', dribble: true, zones: ['aile', 'raquette', 'tete', 'pnr'], label: 'Step-back', sub: { aile: '3 points en reculant', raquette: '2 points en reculant' },
    tip: { aile: 'Tu recules d’un pas en dribble pour te créer de l’espace, puis tu tires.', raquette: 'Tu recules d’un pas pour tirer par-dessus un défenseur collé.' } },
  passe:    { famille: 'passe', base: true, zones: ['aile', 'raquette', 'poste', 'tete', 'pnr', 'recep'], label: 'Passe', sub: { recep: 'fais tourner', aile: 'à la meneuse', raquette: 'à l’intérieure', poste: 'ressors le ballon', tete: 'à l’aile', pnr: 'à l’extérieure' },
    tip: { recep: 'Tu fais tourner tout de suite : la défense est encore en mouvement.', tete: 'Tu changes de côté : l’aile relance l’attaque.', pnr: 'Tu ressors à l’extérieure. Si deux défenseuses sont sur toi, elle est libre.', poste: 'Tu ressors à l’extérieur. Si on te prend à deux, une tireuse est seule.', aile: 'Tu ressors le ballon : on relance l’attaque.', raquette: 'Tu donnes le ballon à ta coéquipière près du cercle (n°4).' } }
};
Object.assign(MOVES, {   // rebond offensif : le tir est manqué, le ballon est en l'air
  foncer:     { famille: 'rebond', base: true, zones: ['reb'], label: 'Aller droit au ballon', sub: { reb: 'fonce' }, tip: { reb: 'Tu cours au ballon sans attendre. Idéal si ton défenseur t’a oubliée.' } },
  contourner: { famille: 'rebond', base: true, zones: ['reb'], label: 'Contourner', sub: { reb: 'passe par le côté' }, tip: { reb: 'Un pas d’un côté, puis tu passes de l’autre. Idéal s’il te bloque.' } },
  claquer:    { famille: 'rebond', base: true, zones: ['reb'], label: 'Claquer vers l’arrière', sub: { reb: 'du bout des doigts' }, tip: { reb: 'Tu ne peux pas l’attraper à deux mains : tu claques le ballon vers une coéquipière.' } },
  replier:    { famille: 'rebond', base: true, zones: ['reb'], label: 'Revenir en défense', sub: { reb: 'repli' }, tip: { reb: 'Tu laisses le rebond et tu empêches la contre-attaque.' } }
});
const ACTIONS = MOVES;
/** Les moves qui se règlent dans la fiche (les autres sont acquis par tout le monde). */
const MOVES_APPRIS = Object.keys(MOVES).filter(id => !MOVES[id].base && !MOVES[id].cle);
const niveau = id => (MOVES[id].base ? 2 : PLAYER_STATS.moves[MOVES[id].cle || id] || 0);
/** Ce que le personnage peut tenter dans cette zone. */
const availableActions = s => Object.keys(MOVES).filter(id => MOVES[id].zones.includes(s.zone) && niveau(id) > 0 && (!SEULEMENT[id] || SEULEMENT[id](s)));
const HESITATION = 'hesitation';   // pas un bouton : le compte à rebours est tombé à zéro
const actionLabel = id => (MOVES[id] ? MOVES[id].label : 'Hésitation');
const QUALITY_LABEL = { bon: 'Bon choix', moyen: 'Choix moyen', mauvais: 'Mauvais choix' };
const OUTCOMES = {
  panier:    { icon: '🏀', label: 'Panier' },
  rate:      { icon: '❌', label: 'Tir manqué' },
  contre:    { icon: '✋', label: 'Contré' },
  perte:     { icon: '🔄', label: 'Balle perdue' },
  violation: { icon: '⏱️', label: 'Violation des 24 s' }
};

/* -------------------------------------------------------------------------
   4. DÉFENSE ET OUTILS
   morde = réagit aux feintes · jambes = vitesse latérale · anticipation = lecture.
   Les tailles sont données pour défendre une ailière ; elles suivent le poste de ta joueuse.
   shade « fort » = il ferme le côté de ta main forte.
   ------------------------------------------------------------------------- */
const DEFENDER_PROFILES = {
  agressif: {
    id: 'agressif', nom: 'Agressif', description: 'Colle et mord fort aux feintes.',
    morde: 0.85, jambes: 0.60, anticipation: 0.55, force: 0.60, taille: 176, envergure: 178,
    couverture: { drop: 0.15, sortie: 0.40, trappe: 0.33, change: 0.12 }, dessous: 0.15, triche: 0.40, avance: 0.22, lectures: { bloque: 0.18, suit: 0.36, dessous: 0.06, devant: 0.34, change: 0.06 },
    postures: { colle: 0.65, retrait: 0.10, desequilibre: 0.25 },
    shade: { neutre: 0.45, fort: 0.40, faible: 0.15 }
  },
  passif: {
    id: 'passif', nom: 'Passif', description: 'Laisse du champ, ferme le drive.',
    morde: 0.20, jambes: 0.55, anticipation: 0.65, force: 0.62, taille: 177, envergure: 180,
    couverture: { drop: 0.72, sortie: 0.08, trappe: 0.04, change: 0.16 }, dessous: 0.62, triche: 0.15, avance: 0.06, lectures: { bloque: 0.20, suit: 0.18, dessous: 0.48, devant: 0.04, change: 0.10 },
    postures: { colle: 0.15, retrait: 0.75, desequilibre: 0.10 },
    shade: { neutre: 0.50, fort: 0.35, faible: 0.15 }
  },
  grand: {
    id: 'grand', nom: 'Grand gabarit', description: 'Gêne tirs et passes, contre facilement.',
    morde: 0.45, jambes: 0.35, anticipation: 0.50, force: 0.85, taille: 186, envergure: 188,
    couverture: { drop: 0.70, sortie: 0.12, trappe: 0.06, change: 0.12 }, dessous: 0.48, triche: 0.18, avance: 0.07, lectures: { bloque: 0.36, suit: 0.18, dessous: 0.28, devant: 0.04, change: 0.14 },
    postures: { colle: 0.40, retrait: 0.45, desequilibre: 0.15 },
    shade: { neutre: 0.50, fort: 0.35, faible: 0.15 }
  },
  collant: {
    id: 'collant', nom: 'Collant / rapide', description: 'Ferme les crossovers et les drives directs.',
    morde: 0.35, jambes: 0.92, anticipation: 0.80, force: 0.42, taille: 174, envergure: 178,
    couverture: { drop: 0.22, sortie: 0.30, trappe: 0.10, change: 0.38 }, dessous: 0.12, triche: 0.32, avance: 0.18, lectures: { bloque: 0.08, suit: 0.46, dessous: 0.06, devant: 0.22, change: 0.18 },
    postures: { colle: 0.75, retrait: 0.10, desequilibre: 0.15 },
    shade: { neutre: 0.35, fort: 0.50, faible: 0.15 }
  }
};
const HELP_DEFENDER = { nom: 'Aide côté faible', morde: 0.55, anticipation: 0.60, taille: 182, envergure: 184 };
/** On est défendue par quelqu'un de son poste : plus petit pour une meneuse, plus grand pour une pivot. */
const DECALAGE_POSTE = { 1: -6, 2: -3, 3: 0, 4: 6, 5: 11 };
const defenderBase = p => { const k = DECALAGE_POSTE[PLAYER_STATS.poste] || 0; return { ...p, taille: p.taille + k, envergure: p.envergure + k }; };

const POSTURES = {
  colle:        { label: 'Collé',         desc: 'il est tout près de toi, appuis serrés, mains actives.', cue: 'Ses pieds sont proches des tiens : il ne peut pas reculer à temps sur un premier pas.' },
  retrait:      { label: 'En retrait',    desc: 'il recule d’un ou deux mètres pour protéger le cercle.', cue: 'Il te laisse de l’espace : c’est ton tir qu’il t’offre.' },
  feinte:       { label: 'Sur la feinte', desc: 'il a mordu : il s’est relevé, bras en l’air, poids vers l’avant.', cue: 'Relevé ou en l’air, il ne peut plus bouger ses pieds latéralement.' },
  desequilibre: { label: 'Déséquilibré',  desc: 'son poids est parti du mauvais côté.', cue: 'Il a perdu l’équilibre : chaque seconde perdue l’aide à se replacer.' }
};

/** Pick & roll : ce que fait la grande qui défendait la poseuse d'écran, et le chemin de ton défenseur. */
const COUVERTURES = {
  drop:   { label: 'recule', tag: 'RECULE', desc: 'La grande <b>recule</b> vers le cercle : elle te laisse de l’espace entre l’écran et la raquette.' },
  sortie: { label: 'sort sur toi', tag: 'SORT', desc: 'La grande <b>sort</b> pour te freiner : ta rouleuse se retrouve seule dans son dos.' },
  trappe: { label: 'prise à deux', tag: 'À DEUX !', desc: 'Elles sont <b>deux sur toi</b> : quelqu’un est forcément seule.' },
  change: { label: 'change', tag: 'CHANGE', desc: 'Elles <b>changent</b> : une grande plus lente te défend, une petite défend ta pivot.' },
  battu:  { label: 'battue', tag: 'BATTUE', desc: 'La grande est <b>battue</b> sur ton dribble : la route est ouverte.' }
};
const CHEMINS = { dessus: 'passe au-dessus de l’écran, il te poursuit', dessous: 'passe dessous, il t’attend plus bas' };
/** Sortie d'écran sans ballon : comment ton défenseur joue l'écran. */
const SUIVIS = {
  bloque:  { label: 'bloqué dans l’écran', tag: 'BLOQUÉ', desc: 'Il est <b>pris dans l’écran</b> : il aura du retard.' },
  suit:    { label: 'te suit dans le dos', tag: 'SUIT', desc: 'Il te <b>suit de près</b>, dans ton dos : il ne peut pas être devant toi.' },
  dessous: { label: 'passe sous l’écran', tag: 'DESSOUS', desc: 'Il <b>coupe sous l’écran</b> pour t’attendre du côté du cercle.' },
  devant:  { label: 't’interdit la sortie', tag: 'DEVANT', desc: 'Il est <b>au-dessus de toi</b> et t’interdit la sortie : le cercle est dans son dos.' },
  change:  { label: 'change avec la grande', tag: 'CHANGE', desc: 'Ils <b>changent</b> : la grande sort sur toi.' }
};
/** À la réception : comment il revient sur toi. */
const RETOURS = {
  ouvert:   { label: 'très loin, tu es ouverte', tag: 'LOIN', desc: 'Il est encore <b>loin</b> : tu es seule.' },
  sprint:   { label: 'arrive en courant, déséquilibré', tag: 'EN COURSE', desc: 'Il <b>arrive en courant</b> : il ne peut plus freiner ni changer de direction.' },
  controle: { label: 'revient sous contrôle, main haute', tag: 'CONTRÔLE', desc: 'Il revient <b>à petits pas</b>, main haute : il est équilibré.' }
};
/** Poseuse d'écran : ce que fait TA défenseuse (la grande) sur l'écran que tu poses. */
const POSES = {
  drop:   { label: 'recule vers le cercle', tag: 'RECULE', desc: 'Ta défenseuse <b>recule</b> : elle protège le cercle et te laisse dehors.' },
  sortie: { label: 'sort sur la meneuse', tag: 'SORT', desc: 'Ta défenseuse <b>sort</b> sur la meneuse : elle te tourne le dos.' },
  trappe: { label: 'prend la meneuse à deux', tag: 'À DEUX !', desc: 'Elles sont <b>deux sur la meneuse</b> : vous êtes quatre contre trois derrière.' },
  change: { label: 'change : une petite te défend', tag: 'CHANGE', desc: 'Elles <b>changent</b> : une joueuse plus petite et moins forte te défend.' },
  avance: { label: 'sort trop tôt, avant l’écran', tag: 'TROP TÔT', desc: 'Ta défenseuse <b>sort avant ton écran</b> : il n’y a plus personne entre toi et le cercle.' }
};
/** Rebond offensif : comment ton défenseur joue le rebond. */
const BLOCAGES = {
  oublie:  { label: 'regarde le ballon, il t’a oubliée', tag: 'T’OUBLIE', desc: 'Il <b>regarde le ballon</b> : il ne t’a pas bloquée.' },
  cote:    { label: 'à ta hauteur, épaule contre épaule', tag: 'À CÔTÉ', desc: 'Il est <b>à côté de toi</b> : à celle qui saute la première.' },
  bloquee: { label: 'te bloque (écran retard)', tag: 'BLOQUE', desc: 'Il est <b>devant toi</b>, dos à toi : il te bloque avant d’aller au ballon.' }
};
/** La petite qui te défend après un changement. */
const PETITE = { nom: 'Petite (changement)', taille: 170, envergure: 173, force: 0.42, jambes: 0.80 };
const poseReads = base => ({ ...Object.fromEntries(Object.entries(base.couverture).map(([k, w]) => [k, w * (1 - base.avance)])), avance: base.avance });
const BIG = { taille: 189, envergure: 194, jambes: 0.40 };   // la grande adverse ne dépend pas de ton poste
/** Au poste bas, les mêmes positions se lisent autrement : il est dans ton dos. */
const POSTURES_POSTE = {
  colle:        { label: 'Dans ton dos',  desc: 'il est collé dans ton dos, entre toi et le cercle.', cue: 'Sens de quel côté il appuie : l’autre épaule est ouverte.' },
  retrait:      { label: 'En retrait',    desc: 'il te laisse de l’espace et protège le cercle.', cue: 'Tu ne sens pas de contact : retourne-toi, tu as le temps.' },
  feinte:       { label: 'Sur la feinte', desc: 'il a sauté sur ta feinte, bras en l’air.', cue: 'En l’air, il ne peut plus te fermer la route.' },
  desequilibre: { label: 'Déséquilibré',  desc: 'il est arrivé en retard, mal placé.', cue: 'Il n’est pas encore en place : attaque avant qu’il se cale.' }
};
const postureOf = s => (s.zone === 'poste' ? POSTURES_POSTE : POSTURES)[s.posture || s.def.posture];
/** Départ de la possession : aile ou poste bas, selon le poste ou le choix de la joueuse. */
function startZone(depart = 'auto') {
  if (['aile', 'poste', 'tete', 'sb', 'ps'].includes(depart)) return depart;
  if (PLAYER_STATS.poste === 1) return 'tete';
  if (PLAYER_STATS.poste === 2) return 'sb';
  if (PLAYER_STATS.poste === 5) return roll(0.65) ? 'poste' : 'ps';
  if (PLAYER_STATS.poste === 4) return weightedPick({ ps: 0.4, poste: 0.3, aile: 0.3 });
  return 'aile';
}
const clamp = (v, min = 0.05, max = 0.95) => Math.max(min, Math.min(max, v));
const clamp01 = v => Math.max(0, Math.min(1, v));
const pct = v => Math.round(v * 100);
const roll = p => Math.random() < p;
const otherSide = side => (side === 'fort' ? 'faible' : 'fort');
const pickRandom = arr => arr[Math.floor(Math.random() * arr.length)];
const jitter = (v, amount = 0.05) => clamp01(v + (Math.random() * 2 - 1) * amount);
function weightedPick(weights) {
  const entries = Object.entries(weights);
  let r = Math.random() * entries.reduce((sum, [, w]) => sum + w, 0);
  for (const [key, w] of entries) { r -= w; if (r <= 0) return key; }
  return entries[entries.length - 1][0];
}
function shuffle(arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
/** Côté main forte/faible → direction réelle sur le terrain.
    Droitière : main forte = vers le milieu à l'aile gauche, vers la ligne de fond à l'aile droite. */
function strongDirection(wing) {
  const rightHanded = PLAYER_STATS.mainForte === 'droite';
  return rightHanded === (wing === 'gauche') ? 'milieu' : 'fond';
}
function sideToDirection(wing, side) {
  const strong = strongDirection(wing);
  return side === 'fort' ? strong : (strong === 'milieu' ? 'fond' : 'milieu');
}
function handOf(side) {
  const strong = PLAYER_STATS.mainForte;
  return side === 'fort' ? strong : (strong === 'droite' ? 'gauche' : 'droite');
}
const dirToSide = (wing, dir) => (sideToDirection(wing, 'fort') === dir ? 'fort' : 'faible');
const shadeDir = s => (s.def.shade === 'neutre' ? null : sideToDirection(s.wing, s.def.shade));   // côté fermé : 'milieu', 'fond' ou aucun
const DIR_LABEL = { milieu: 'vers le milieu', fond: 'vers la ligne de fond' };

/* Gabarit : on compare la moyenne (taille + envergure) du défenseur à celle de la joueuse. */
const gabarit = o => (o.taille + o.envergure) / 2;
const ecartCm = o => Math.round(gabarit(o) - gabarit(PLAYER_STATS));   // positif = il te dépasse
/** 0,5 = même gabarit ; 1 = il te dépasse de 12 cm ou plus ; 0 = tu le dépasses de 12 cm ou plus. */
const longueurRelative = o => clamp01(0.5 + (gabarit(o) - gabarit(PLAYER_STATS)) / (2 * GAME_CONFIG.ecartTailleMax));
const isTall = d => d.longueur >= 0.75;
const isShort = d => d.longueur <= 0.25;
const cm = n => `${Math.abs(n)} cm`;
const metres = c => `${(c / 100).toFixed(2).replace('.', ',')} m`;
/** Réussite de base sur un type de tir, avec la confiance du moment. */
const shotBase = (s, type) => PLAYER_STATS.reussite[type] * (1 + GAME_CONFIG.confianceParCran * (s.confiance || 0));
const open3 = d => PLAYER_STATS.reussite.troisPoints * (1 - d.longueur * 0.2);
const poorShooter = d => open3(d) < 0.27;
function decisionTime(s, rythme = 'normal') {
  const base = GAME_CONFIG.decisionTimer[rythme] || GAME_CONFIG.decisionTimer.normal;
  return Math.max(2, base + (s.zone === 'raquette' ? GAME_CONFIG.decisionTimerRaquette : 0));
}
const sideLabel = (wing, side) => `main ${handOf(side)}, ${DIR_LABEL[sideToDirection(wing, side)]}`;

function newPossession(opts = {}) {
  const wing = opts.wing && opts.wing !== 'hasard' ? opts.wing : pickRandom(['gauche', 'droite']);
  const profileId = opts.profile && opts.profile !== 'hasard' ? opts.profile : pickRandom(Object.keys(DEFENDER_PROFILES));
  const base = defenderBase(DEFENDER_PROFILES[profileId]);
  const taille = Math.round(base.taille + (Math.random() * 2 - 1) * 3);
  const envergure = Math.round(taille + (base.envergure - base.taille) + (Math.random() * 2 - 1) * 2);
  const zone = startZone(opts.depart);
  const def = {
    profile: profileId, force: jitter(base.force), nom: base.nom, taille, envergure,
    morde: jitter(base.morde), jambes: jitter(base.jambes), anticipation: jitter(base.anticipation),
    posture: weightedPick(base.postures), shade: weightedPick(base.shade)
  };
  if (zone === 'poste') {
    def.posture = weightedPick({ colle: base.postures.colle + 0.25, retrait: base.postures.retrait * 0.6, desequilibre: 0.10 });
    // Il ferme souvent le milieu, parfois la ligne de fond
    const dir = weightedPick({ neutre: 0.30, milieu: 0.45, fond: 0.25 });
    def.shade = dir === 'neutre' ? 'neutre' : dirToSide(wing, dir);
  }
  def.longueur = longueurRelative(def);
  if (zone === 'tete') {
    def.couverture = base.couverture; def.dessous = base.dessous;
    def.posture = weightedPick({ ...base.postures, desequilibre: 0.06 });
    def.shade = 'neutre'; def.lean = roll(base.triche) ? 'triche' : 'neutre';   // triche : il part déjà vers l'écran
  }
  if (zone === 'sb') { def.lectures = base.lectures; def.posture = 'colle'; def.shade = 'neutre'; }
  if (zone === 'ps') { def.poses = poseReads(base); def.posture = 'colle'; def.shade = 'neutre'; }
  const big = { ...BIG, taille: BIG.taille + Math.round(Math.random() * 6 - 3) };
  big.longueur = longueurRelative(big);
  const aide = defenderBase(HELP_DEFENDER);
  aide.longueur = longueurRelative(aide);
  return lirePositions({
    wing, zone, depth: 'loin', ballSide: 'fort', dribble: zone === 'tete' ? 'encours' : 'dispo', cover: null, chase: null, read: zone === 'sb' ? weightedPick(base.lectures) : zone === 'ps' ? weightedPick(def.poses) : null, open: null, spot: null, help: 0, driveDir: null,
    clock: GAME_CONFIG.clockStart, decisions: 0, dribbleMoves: 0,
    confiance: Math.max(-2, Math.min(2, Math.round(opts.confiance || 0))),
    def, aide, big,
    history: [], over: false, outcome: null, points: 0, helpViews: 0, recorded: false
  });
}

/* -------------------------------------------------------------------------
   5. CE QUE CHAQUE MOVE PROVOQUE
   plan(s, a) → { prob, probLabel, secondary, branches }
   Chaque branche : p (chance), ok, text, puis soit end (fin de possession),
   soit set (ce qui change dans la situation). La somme des p vaut 1.
   ------------------------------------------------------------------------- */
const isDead = (s, a) => s.dribble === 'mort' && MOVES[a].dribble;

/** Dribbles : une même formule, des fiches différentes.
    jambes/anticip = combien le défenseur compense · morde = profite de sa réactivité
    vol = risque de perte quand ça rate · colle/retrait/ferme = bonus ou malus selon sa position */
const DRIBBLES = {
  cross:  { change: true, ajust: 0.02, jambes: 0.35, anticip: 0.20, morde: 0, colle: 0.08, retrait: -0.18, ferme: 0.10, vol: [0.15, 0.25, 0.08],
    ok: 'Crossover réussi', ko: 'Il a suivi ton crossover : il te ferme ce côté.', steal: 'Il a lu le crossover : main sur le ballon, interception.' },
  jambes: { change: true, ajust: -0.04, jambes: 0.36, anticip: 0.12, morde: 0, colle: 0.08, retrait: -0.18, ferme: 0.10, vol: [0.05, 0.14, 0.04],
    ok: 'Entre les jambes réussi', ko: 'Il a suivi : ballon protégé, mais il te ferme ce côté.', steal: 'Le ballon a tapé ta jambe : balle perdue.' },
  dos:    { change: true, ajust: -0.05, jambes: 0.28, anticip: 0.14, morde: 0, colle: 0.13, retrait: -0.24, ferme: 0.08, vol: [0.10, 0.16, 0.03],
    ok: 'Dans le dos réussi', ko: 'Il a suivi ton dribble dans le dos : il te ferme ce côté.', steal: 'Ballon mal contrôlé dans le dos : balle perdue.' },
  spin:   { change: true, ajust: -0.06, jambes: 0.22, anticip: 0.30, morde: 0, colle: 0.06, retrait: -0.32, ferme: 0.20, force: 0.12, vol: [0.10, 0.22, 0.04],
    ok: 'Roulette réussie', ko: 'Il a attendu ta roulette : il est devant toi.', steal: 'Il a tendu la main dans ton dos pendant la roulette : balle perdue.' },
  inout:  { change: false, ajust: 0, jambes: 0.15, anticip: 0.35, morde: 0.20, colle: 0.05, retrait: -0.28, ferme: -0.15, vol: [0.12, 0.22, 0],
    ok: 'Il a cru au crossover : il est parti à contre-sens', ko: 'Il n’a pas mordu au In & Out : il reste devant toi et ferme ce côté.', steal: 'Il n’a pas cru à la fausse direction : interception.' },
  hesi:   { change: false, ajust: -0.10, jambes: 0.18, anticip: 0.28, morde: 0.14, colle: -0.10, retrait: -0.10, ferme: -0.15, vol: [0.06, 0.12, 0],
    ok: 'Il s’est relevé sur ton changement de rythme', ko: 'Il est resté bas : ton hésitation ne l’a pas surpris.', steal: 'Il a attaqué le ballon pendant que tu ralentissais : interception.' }
};
function dribbleProb(s, a) {
  const D = DRIBBLES[a], d = s.def, p = d.posture, target = D.change ? otherSide(s.ballSide) : s.ballSide;
  let prob = PLAYER_STATS.dribble * NIVEAU_FACTEUR[niveau(a)] * (1 - d.jambes * D.jambes - d.anticipation * D.anticip) + D.ajust + D.morde * d.morde;
  if (target === 'faible') prob *= GAME_CONFIG.weakHandFactor;
  prob += { colle: D.colle, retrait: D.retrait, feinte: 0, desequilibre: 0.03 }[p];
  if (D.force) prob += (PLAYER_STATS.force - 0.6) * D.force;
  if (d.shade === s.ballSide) prob += D.ferme;                              // il ferme le côté du ballon
  if (D.change && p === 'desequilibre' && d.shade === s.ballSide) prob += 0.14;   // il penche : on change de main
  if (D.change && d.shade === target) prob -= 0.30;                         // on part vers la porte fermée
  prob += piedBonus(d, handOf(target));                                     // son pied avancé, ou l'autre
  return clamp(prob);
}
const fin = (p, end, text, more = {}) => ({ p, ok: end === 'panier', end, text, points: 0, ...more });
const suite = (p, ok, text, set) => ({ p, ok, text, set });
/** Un tir de la joueuse : panier, contré ou manqué. */
function shotPlan(prob, pts, blockChance, texts) {
  const miss = 1 - prob, shot = made => ({ pts, made, by: 'joueuse' });
  return [fin(prob, 'panier', texts.ok, { points: pts, shot: shot(true) }),
    fin(miss * blockChance, 'contre', texts.block || 'Contré !', { shot: shot(false) }),
    fin(miss * (1 - blockChance), 'rate', texts.ko, { shot: shot(false) })];
}
/** Retire d'abord le risque de perdre le ballon, puis répartit le reste. */
const withLoss = (loss, turnover, text, branches) => [fin(loss, 'perte', text, { turnover }), ...branches.map(b => ({ ...b, p: b.p * (1 - loss) }))];

function plan(s, a) { return passeCoupee(s, planBase(s, a)); }   // appuis.js
function planBase(s, a) {
  const d = s.def, P = PLAYER_STATS, p = d.posture, lvl = niveau(a), k = NIVEAU_FACTEUR[lvl];
  const out = { prob: 0, probLabel: 'Chance de réussite', secondary: null, branches: [] };
  const handMul = s.ballSide === 'faible' ? GAME_CONFIG.weakHandFactor : 1;
  const blocked = d.shade !== 'neutre' && d.shade === s.ballSide, openPath = d.shade !== 'neutre' && d.shade !== s.ballSide;
  const last = s.last === undefined ? decisionsLeft(s) <= 1 : s.last;   // à la dernière seconde, la coéquipière tire dans l'urgence
  const R = (prob, min, max) => (out.prob = clamp(prob, min, max));
  const jump = 1 + (0.85 - P.detente) * 0.8 + (0.6 - P.force) * 0.4;   // détente et force : moins gênée au cercle

  if (isDead(s, a)) {
    out.branches = [fin(1, 'perte', 'Reprise de dribble : tu avais déjà arrêté ton dribble. Balle perdue.', { turnover: 'reprise' })];
    return out;
  }

  if (s.zone === 'poste') return postPlan(s, a, out, R, last);
  if (s.zone === 'tete' || s.zone === 'pnr') return screenPlan(s, a, out, R, last);

  if (s.zone === 'ps') return posePlan(s, a, out, R);
  if (s.zone === 'reb') return reboundPlan(s, a, out, R);
  if (s.zone === 'route') return routePlan(s, a, out, R, last);   // suites.js
  if (s.zone === 'coupe') return coupePlan(s, a, out, R);
  if (s.zone === 'sb' || s.zone === 'recep') return offballPlan(s, a, out, R, last);

  // ----- Dribbles à l'aile et dans la raquette
  if (DRIBBLES[a]) {
    const D = DRIBBLES[a], target = D.change ? otherSide(s.ballSide) : s.ballSide;
    const moves = Math.min(3, s.dribbleMoves + 1);
    if (s.zone === 'raquette') {
      const prob = R(P.dribble * k * (1 - d.jambes * 0.3) + (a === 'spin' ? (P.force - 0.6) * 0.2 : 0) - 0.12 - s.help * (a === 'spin' ? 0.22 : 0.15));
      const steal = (1 - prob) * clamp(0.30 + s.help * 0.15 - (a === 'spin' ? 0.06 : 0), 0.05, 0.9);
      out.branches = [suite(prob, true, `${D.change ? 'Tu retrouves un angle' : 'Fausse direction réussie, l’angle s’ouvre'} : il est battu.`, { ballSide: target, posture: 'desequilibre', dribbleMoves: moves }),
        fin(steal, 'perte', 'Ballon perdu dans la circulation de la raquette.', { turnover: 'interception' }),
        suite(1 - prob - steal, false, 'Il s’est replacé devant toi.', { posture: 'colle', dribbleMoves: moves })];
      return out;
    }
    const prob = R(dribbleProb(s, a));
    const near = p === 'retrait' ? 0.5 : 1;   // loin de toi, il touche moins le ballon
    const steal = (1 - prob) * clamp((D.vol[0] + d.anticipation * D.vol[1] + d.longueur * D.vol[2]) * near * (lvl === 1 ? 1.25 : 1), 0.02, 0.6);
    out.branches = [
      { ...suite(prob, true, `${D.ok}${D.change ? ` (main ${handOf(target)})` : ''} : il est battu, tu attaques le cercle.`, { zone: 'raquette', driveDir: sideToDirection(s.wing, target), ballSide: target, posture: 'desequilibre', shade: 'neutre', dribble: 'encours', dribbleMoves: moves }), enteredLane: true },
      fin(steal, 'perte', D.steal, { turnover: 'interception' }),
      suite(1 - prob - steal, false, D.ko, { ballSide: target, posture: p === 'retrait' ? 'retrait' : 'colle', shade: target, dribble: 'encours', dribbleMoves: moves })];
    return out;
  }

  switch (a) {
    case 'jab': {
      if (s.dribble !== 'dispo') {
        out.branches = [fin(0.5, 'perte', 'Marcher : sans dribble disponible, ton pas de provocation devient une faute.', { turnover: 'marcher' }),
          suite(0.5, false, 'Il sait que tu ne peux plus partir en dribble : il ne bouge pas.', { posture: 'colle', dribble: 'mort' })];
        return out;
      }
      const prob = R((P.vitesse * 0.45 + d.morde * 0.30 - d.jambes * 0.12 + 0.08) * (lvl === 1 ? 0.8 : 1) * { colle: 1, retrait: 0.3, desequilibre: 0.5, feinte: 0.4 }[p]);
      out.probLabel = 'Chance qu’il recule';
      out.branches = withLoss(lvl === 1 ? 0.05 : 0.02, 'marcher', 'Marcher : ton pied de pivot a glissé. Balle perdue.', [
        suite(prob, true, 'Il recule d’un pas : ton tir s’ouvre.', { posture: 'retrait', shade: 'neutre' }),
        ...(p === 'retrait'
          ? [suite((1 - prob) / 2, false, 'Il est déjà loin : rien ne change.', {}), suite((1 - prob) / 2, false, 'Il a vu que tu ne partais pas : il revient sur toi.', { posture: 'colle' })]
          : [suite((1 - prob) / 2, false, 'Il ne recule pas.', { posture: 'colle' }), suite((1 - prob) / 2, false, 'Il ne recule pas, et il te ferme le côté du ballon.', { posture: 'colle', shade: s.ballSide })])]);
      return out;
    }
    case 'feinte': {
      if (s.zone === 'aile') {
        const prob = R(d.morde * { colle: 1, retrait: 0.2, desequilibre: 0.1, feinte: 0.2 }[p] + 0.05);
        out.probLabel = 'Chance qu’il morde';
        const dead = s.dribble === 'encours' ? { dribble: 'mort' } : {};
        out.branches = withLoss(s.dribble === 'dispo' ? 0.03 : 0, 'marcher', 'Marcher : ton pied de pivot a glissé pendant la feinte. Balle perdue.', [
          suite(prob, true, 'Il a mordu ! Il se relève, bras en l’air, appuis bloqués.', { posture: 'feinte', ...dead }),
          ...(p === 'retrait'
            ? [suite((1 - prob) / 2, false, 'Il ne bouge pas : il est trop loin pour réagir.', dead), suite((1 - prob) / 2, false, 'Il ne mord pas et profite de ton arrêt pour revenir sur toi.', { posture: 'colle', ...dead })]
            : [suite((1 - prob) / 2, false, 'Il ne mord pas : il reste au sol, collé à toi.', { posture: 'colle', ...dead }), suite((1 - prob) / 2, false, 'Il ne mord pas, et il te ferme le côté du ballon.', { posture: 'colle', shade: s.ballSide, ...dead })])]);
      } else {
        const prob = R((d.morde * 0.5 + d.longueur * 0.35) * (p === 'desequilibre' ? 0.7 : 1) * (s.dribble === 'mort' ? 0.5 : 1));
        out.probLabel = 'Chance qu’il saute';
        out.branches = withLoss(0.03, 'marcher', 'Marcher : trop de pas en t’arrêtant. Balle perdue.', [
          suite(prob, true, 'Il saute sur la feinte ! La voie du cercle s’ouvre.', { posture: 'feinte', dribble: 'mort' }),
          suite(1 - prob, false, 'Il reste au sol, bras levés, et se replace devant toi.', { posture: 'colle', dribble: 'mort' })]);
      }
      return out;
    }
    case 'drive': {
      let prob = P.vitesse * (0.9 + 0.1 * P.dribble / 0.85) * handMul * (1 - d.jambes * 0.55);
      prob += { colle: 0.10, retrait: -0.30, feinte: 0.36, desequilibre: 0.30 }[p] + (P.force - 0.6) * 0.15;
      if (blocked && p !== 'feinte') prob -= p === 'desequilibre' ? 0.38 : 0.30;
      if (openPath) prob += 0.10;
      prob += piedBonus(d, handOf(s.ballSide));
      const beat = (p === 'desequilibre' && !blocked) || p === 'feinte';
      if (beat) prob = Math.max(prob, 0.95);
      prob = R(prob);
      const dir = sideToDirection(s.wing, s.ballSide), steal = beat ? 1 - prob : (1 - prob) * (0.12 + d.anticipation * 0.22);
      out.branches = [
        { ...suite(prob, true, `Tu le passes ${DIR_LABEL[dir]} ! Te voilà dans la raquette.`, { zone: 'raquette', driveDir: dir, posture: 'desequilibre', dribble: 'encours' }), enteredLane: true },
        fin(steal, 'perte', beat ? 'Il est battu, mais tu perds le contrôle du ballon.' : 'Interception : il a lu ton drive et touché le ballon.', { turnover: 'interception' }),
        ...versRoute(1 - prob - steal, 'Il te coupe la route : tu es arrêtée à mi-chemin, dribble vivant.', { from: 'aile', driveDir: dir }, p === 'retrait' ? { carre: 0.35, emporte: 0.1, recule: 0.55 } : undefined)];
      return out;
    }
    case 'tir': {
      const prob = R(shotBase(s, 'troisPoints') * { retrait: 1, desequilibre: 0.85, colle: 0.55, feinte: 0.4 }[p] * (1 - d.longueur * (p === 'colle' ? 0.4 : 0.2)) + (p === 'colle' && isShort(d) ? 0.03 : 0), 0.03, 0.9);
      out.branches = shotPlan(prob, 3, p === 'colle' || p === 'feinte' ? d.longueur * 0.45 : 0, { ok: 'Ficelle ! Panier à 3 points.', block: 'Contré ! Sa main a touché le ballon.', ko: 'Tir manqué : le ballon ressort du cercle.' });
      return out;
    }
    case 'stepback': {
      const three = s.zone === 'aile';
      const space = { retrait: 0.92, desequilibre: 0.92, colle: 0.84, feinte: 0.62 }[p] * (three || s.help < 2 ? 1 : 0.75);
      const prob = R(shotBase(s, three ? 'troisPoints' : 'miDistance') * (lvl === 1 ? 0.72 : 0.92) * space * (1 - d.longueur * 0.22), 0.03, 0.9);
      out.branches = withLoss(lvl === 1 ? 0.08 : 0.03, 'marcher', 'Marcher en reculant : trop de pas. Balle perdue.',
        shotPlan(prob, three ? 3 : 2, p === 'colle' || p === 'feinte' ? d.longueur * 0.12 : 0, { ok: 'Step-back… dedans !', block: 'Contré malgré le recul !', ko: 'Step-back manqué.' }));
      return out;
    }
    case 'passe': {
      if (s.zone === 'aile') {
        const intercept = clamp((0.04 + d.anticipation * 0.10 + (p === 'colle' ? 0.05 : 0) + d.longueur * 0.05) * (1.2 - P.passe), 0.01, 0.4);
        const mate = (p === 'feinte' || p === 'desequilibre' ? 0.50 : 0.42 + (P.passe - 0.65) * 0.15) - (last ? 0.15 : 0);
        R(1 - intercept, 0, 1); out.probLabel = 'Chance que la passe arrive'; out.secondary = { label: 'Tir de la meneuse (2 pts)', prob: mate };
        out.branches = passPlan(intercept, mate, 'meneuse', 'Passe interceptée : il avait anticipé la trajectoire.', 'La meneuse relance… et marque à mi-distance. Passe décisive !', 'La meneuse relance et tire… manqué.');
      } else {
        const intercept = clamp((0.05 + (s.help === 0 ? 0.06 : 0.02) + d.anticipation * 0.05) * (1.2 - P.passe), 0.01, 0.4);
        const wide = s.help > 0 && s.par && s.par !== 'interieure', qui = wide ? parNom(s, s.par) : '';   // l'aide vient de l'extérieur : c'est la tireuse qui se libère
        const mate = (wide ? (s.help === 2 ? 0.43 : 0.40) : s.help === 2 ? 0.70 : s.help === 1 ? 0.64 : 0.42) - (last ? 0.05 : 0) - (s.dribble === 'mort' && s.help ? 0.07 : 0);   // arrêtée, tu laisses la défense revenir
        const lead = s.help === 2 ? 'Passe à l’intérieure laissée seule sous le cercle' : s.help === 1 ? 'Passe à l’intérieure qui se libère pendant la rotation' : 'Passe à l’intérieure, toujours marquée';
        R(1 - intercept, 0, 1); out.probLabel = 'Chance que la passe arrive'; out.secondary = { label: wide ? `Tir de ${qui}, libre (3 pts)` : 'Tir de ta coéquipière (2 pts)', prob: mate };
        out.branches = wide ? passPlan(intercept, mate, s.par, 'Passe interceptée en ressortant de la raquette.', `Passe à ${qui} laissée seule… panier à 3 points ! Passe décisive.`, `Passe à ${qui} laissée seule… son tir ne rentre pas.`, 3) : passPlan(intercept, mate, 'interieure', 'Passe interceptée dans la raquette.', `${lead}… panier ! Passe décisive.`, `${lead}… son tir ne rentre pas.`);
      }
      return out;
    }
    case 'layup': case 'euro': case 'reverse': {
      let prob = shotBase(s, 'layup');
      const L = { layup: { help: [0, 0.25, 0.44], colle: 0.36, adj: 0 }, euro: { help: [0, 0.11, 0.26], colle: 0.24, adj: -0.04 }, reverse: { help: [0, 0.12, 0.28], colle: 0.26, adj: s.driveDir === 'fond' ? -0.02 : -0.14 } }[a];
      if (a !== 'reverse' && s.ballSide === 'faible') prob *= 0.9;
      prob = prob * (a === 'layup' ? 1 : 0.4 + 0.6 * k) + L.adj;
      if (p === 'desequilibre') prob += 0.08;
      if (p === 'feinte') prob += s.dribble === 'mort' ? 0.15 : 0.08;
      if (p === 'colle') prob -= d.longueur * L.colle * jump;
      prob -= L.help[s.help] * (s.help ? 0.75 + s.aide.longueur * 0.4 * jump : 1);
      prob = R(prob);
      const name = { layup: 'Lay-up', euro: 'Eurostep', reverse: 'Lay-up renversé' }[a];
      const block = (s.help === 2 ? 0.5 : s.help === 1 ? 0.33 : p === 'colle' ? d.longueur * 0.5 : 0.08) * (a === 'layup' ? 1 : 0.55);
      const texts = { ok: a === 'layup' && s.dribble === 'mort' ? 'Pas de pivot, lay-up : panier !' : `${name} : panier !`, block: s.help > 0 ? 'Contré par l’aide au cercle !' : 'Contré au cercle !', ko: `${name} manqué : le ballon tourne sur le cercle et ressort.` };
      let br = shotPlan(prob, 2, block, texts);
      if (a === 'layup' && s.help === 2) {   // l'aide est placée : risque de passage en force
        const charge = (1 - prob) * 0.35;
        br = [br[0], fin(charge, 'perte', 'Passage en force : l’aide était placée, faute offensive.', { turnover: 'passage' }), ...br.slice(1).map(b => ({ ...b, p: b.p * 0.65 }))];
      }
      out.branches = a === 'euro' ? withLoss(lvl === 1 ? 0.09 : 0.03, 'marcher', 'Marcher : un pas de trop sur l’eurostep.', br) : br;
      return out;
    }
    case 'floater': {
      const base = (shotBase(s, 'miDistance') * 0.55 + shotBase(s, 'layup') * 0.45) * (0.35 + 0.65 * k) * 0.93;
      const space = { desequilibre: 1, feinte: 0.92, colle: 1 - d.longueur * 0.16, retrait: 1 }[p] * [1, 0.94, 0.84][s.help];
      const prob = R(base * space * (s.driveDir === 'fond' ? 0.9 : 1), 0.03, 0.9);
      out.branches = shotPlan(prob, 2, (s.help ? 0.10 : 0) + (p === 'colle' ? d.longueur * 0.12 : 0), { ok: 'Floater tout en douceur : panier !', block: 'Contré malgré la cloche !', ko: 'Floater trop court.' });
      return out;
    }
    case 'pullup': {
      const contest = { desequilibre: 0.9, feinte: 0.55, colle: 0.66, retrait: 1 }[p] * [1, 0.76, 0.5][s.help];
      const prob = R(shotBase(s, 'miDistance') * contest * (1 - d.longueur * (p === 'colle' ? 0.30 : 0.12)) + (p === 'colle' && isShort(d) ? 0.10 : 0), 0.03, 0.9);
      const block = s.help > 0 ? 0.3 : p === 'colle' ? d.longueur * 0.35 : 0;
      out.branches = shotPlan(prob, 2, block, { ok: 'Pull-up dans la raquette : panier !', ko: 'Tir manqué.' });
      return out;
    }
  }
  throw new Error(`Move inconnu : ${a}`);
}
/** Le poste bas, dos au panier. Trois questions : quelle épaule est ouverte, suis-je plus forte, vient-on à deux ? */
function postPlan(s, a, out, R, last) {
  const d = s.def, P = PLAYER_STATS, p = d.posture, lvl = niveau(a), k = NIVEAU_FACTEUR[lvl];
  const power = P.force - d.force, closed = shadeDir(s), near = s.depth === 'pres', h = s.help;
  const jump = 1 + (0.85 - P.detente) * 0.8 + (0.6 - P.force) * 0.4;
  const skill = 0.35 + 0.65 * k;
  const hold = { posture: 'colle' }, spent = s.dribble === 'encours' ? { dribble: 'mort' } : {};
  /** Entrée au cercle, dos passé : on finit ensuite avec les moves de raquette. */
  const enter = (prob, dir, text) => ({ ...suite(prob, true, text, { zone: 'raquette', driveDir: dir, ballSide: dirToSide(s.wing, dir), posture: 'desequilibre', dribble: 'mort' }), enteredLane: true });
  switch (a) {
    case 'reculer': {
      const prob = R(0.56 + power * 0.55 + (p === 'retrait' ? 0.25 : 0) + (p === 'desequilibre' ? 0.2 : 0) - h * 0.12);
      out.probLabel = 'Chance de gagner du terrain';
      const steal = (1 - prob) * clamp(0.16 + d.anticipation * 0.2 + h * 0.15, 0.05, 0.8), moves = Math.min(3, s.dribbleMoves + 1);
      out.branches = [suite(prob, true, near ? 'Tu tiens ta position, tout près du cercle.' : 'Tu gagnes du terrain : te voilà tout près du cercle.', { depth: 'pres', dribble: 'encours', dribbleMoves: moves, posture: p === 'desequilibre' ? p : 'colle' }),
        fin(steal, 'perte', 'Il a tendu la main sur ton dribble : balle perdue.', { turnover: 'interception' }),
        suite(1 - prob - steal, false, 'Il tient bon : tu n’avances pas.', { dribble: 'encours', dribbleMoves: moves, ...hold })];
      return out;
    }
    case 'dropfond': case 'dropmilieu': {
      const dir = a === 'dropfond' ? 'fond' : 'milieu', side = dirToSide(s.wing, dir), shut = closed === dir, open = closed && !shut;
      let prob = (0.30 + P.force * 0.32 + P.vitesse * 0.14) * k + power * 0.22 - d.jambes * 0.16;
      prob += (open ? 0.22 : shut ? -0.36 : 0) + (near ? 0.07 : 0) + { colle: 0.04, retrait: -0.24, feinte: 0.34, desequilibre: 0.24 }[p] - h * 0.13;
      if (side === 'faible') prob *= 0.93;
      prob = R(prob);
      const foul = (1 - prob) * (shut ? 0.30 : 0.08), steal = (1 - prob) * (0.12 + d.anticipation * 0.12);
      out.branches = [enter(prob, dir, `Drop step ${DIR_LABEL[dir]} : il est enfermé dans ton dos !`),
        fin(foul, 'perte', 'Passage en force : il avait déjà ce côté, faute offensive.', { turnover: 'passage' }),
        fin(steal, 'perte', 'Il a touché le ballon pendant ton pas : balle perdue.', { turnover: 'interception' }),
        suite(1 - prob - foul - steal, false, 'Il a suivi ton pas : tu dois arrêter ton dribble.', { ...hold, dribble: 'mort', shade: side })];
      return out;
    }
    case 'spin': {
      const dir = closed ? (closed === 'milieu' ? 'fond' : 'milieu') : 'fond';
      const prob = R((0.14 + P.dribble * 0.30 + P.force * 0.30 + P.vitesse * 0.12) * k - d.jambes * 0.14 - d.anticipation * 0.08 + (closed ? 0.14 : -0.06) + { colle: 0.06, retrait: -0.28, feinte: 0.12, desequilibre: 0.12 }[p] + (s.dribble === 'encours' ? 0.06 : 0) - h * 0.14);
      const steal = (1 - prob) * (0.20 + d.anticipation * 0.16 + h * 0.1);
      out.branches = [enter(prob, dir, `Il poussait : tu roules ${DIR_LABEL[dir]}, il est derrière toi !`),
        fin(steal, 'perte', 'Il a attendu ta roulette et pris le ballon.', { turnover: 'interception' }),
        suite(1 - prob - steal, false, 'Il a lu la roulette : il reste devant toi.', { ...hold, dribble: 'mort' })];
      return out;
    }
    case 'hook': {
      const weak = dirToSide(s.wing, 'milieu') === 'faible';
      const space = { colle: 1 - d.longueur * 0.22, retrait: 1, feinte: 0.94, desequilibre: 1.05 }[p] * (closed === 'milieu' ? 0.84 : closed === 'fond' ? 1.08 : 1) * [1, 0.86, 0.68][h];
      const prob = R((shotBase(s, 'layup') * 0.5 + shotBase(s, 'miDistance') * 0.5) * skill * (near ? 1.04 : 0.86) * space * (weak ? 0.88 : 1), 0.03, 0.9);
      out.branches = shotPlan(prob, 2, (p === 'colle' ? d.longueur * 0.14 : 0) + h * 0.07, { ok: 'Bras roulé : panier !', block: 'Contré sur ton bras roulé !', ko: 'Bras roulé trop long.' });
      return out;
    }
    case 'fadeaway': {
      const space = { colle: 1 - d.longueur * 0.16, retrait: 0.94, feinte: 0.9, desequilibre: 0.97 }[p] * [1, 0.9, 0.72][h];
      const prob = R(shotBase(s, 'miDistance') * skill * (near ? 0.98 : 0.93) * space + (lvl === 2 ? 0.07 : 0), 0.03, 0.9);
      out.branches = shotPlan(prob, 2, p === 'colle' ? d.longueur * 0.06 : 0, { ok: 'Fadeaway… dedans !', block: 'Contré malgré le recul !', ko: 'Fadeaway manqué.' });
      return out;
    }
    case 'facetir': {
      const space = { colle: 0.66, retrait: 1, feinte: 0.55, desequilibre: 0.9 }[p] * [1, 0.78, 0.55][h] * (1 - d.longueur * (p === 'colle' ? 0.28 : 0.10));
      const prob = R(shotBase(s, 'miDistance') * space * (near ? 1.06 : 1) + (p === 'colle' && isShort(d) ? 0.10 : 0), 0.03, 0.9);
      out.branches = shotPlan(prob, 2, p === 'colle' ? d.longueur * 0.38 : h * 0.1, { ok: 'Tir face au panier : dedans !', block: 'Contré ! Il était encore dans ton dos.', ko: 'Tir manqué.' });
      return out;
    }
    case 'upunder': {
      const bite = p === 'feinte' ? 1 : clamp(d.morde * 0.75 + 0.06, 0.05, 0.9) * (p === 'retrait' ? 0.4 : 1);
      const L = shotBase(s, 'layup') * skill - (near ? 0 : 0.12) - [0, 0.14, 0.30][h];
      const through = clamp(L + 0.17), stuck = clamp(L - 0.06 - d.longueur * 0.34 * jump);
      const prob = R(bite * through + (1 - bite) * stuck);
      out.branches = withLoss(lvl === 1 ? 0.09 : 0.04, 'marcher', 'Marcher : ton pied de pivot a bougé. Balle perdue.',
        shotPlan(prob, 2, (1 - bite) * d.longueur * 0.5 + h * 0.08, { ok: 'Il a sauté, tu passes dessous : panier !', block: 'Il n’a pas sauté : contré !', ko: 'Up & under manqué.' }));
      return out;
    }
    case 'feinte': {
      const prob = R(d.morde * { colle: 0.92, retrait: 0.25, desequilibre: 0.3, feinte: 0.2 }[p] + 0.05);
      out.probLabel = 'Chance qu’il saute';
      out.branches = withLoss(0.03 + h * 0.10, h ? 'interception' : 'marcher', h ? 'La 2e défenseuse a touché le ballon pendant ta feinte : balle perdue.' : 'Marcher : ton pied de pivot a glissé pendant la feinte. Balle perdue.', [
        suite(prob, true, 'Il saute sur ta feinte !', { posture: 'feinte', ...spent }),
        suite((1 - prob) / 2, false, 'Il reste au sol et se recale bien de face, dans ton dos.', { ...hold, shade: p === 'retrait' ? dirToSide(s.wing, 'milieu') : 'neutre', ...spent }),
        suite((1 - prob) / 2, false, 'Il reste au sol et te ferme le milieu.', { ...hold, shade: dirToSide(s.wing, 'milieu'), ...spent })]);
      return out;
    }
    case 'passe': {
      const intercept = clamp((0.05 + d.anticipation * 0.09 + d.longueur * 0.04 + (h === 2 ? 0.07 : 0)) * (1.2 - P.passe), 0.01, 0.4);
      const open = h > 0, pts = open ? 3 : 2, mate = (h === 2 ? 0.40 : h === 1 ? 0.37 : 0.42 + (P.passe - 0.65) * 0.15) - (last ? (open ? 0.05 : 0.15) : 0) - (s.dribble === 'mort' && open ? 0.03 : 0);
      R(1 - intercept, 0, 1); out.probLabel = 'Chance que la passe arrive';
      out.secondary = { label: open ? 'Tir de l’extérieure libre (3 pts)' : 'Tir de la meneuse (2 pts)', prob: mate };
      out.branches = open
        ? passPlan(intercept, mate, 'aile', 'Passe interceptée en sortant de la prise à deux.', 'Passe à l’extérieure laissée seule… panier à 3 points ! Passe décisive.', 'Passe à l’extérieure laissée seule… son tir ne rentre pas.', 3)
        : passPlan(intercept, mate, 'meneuse', 'Passe interceptée : il avait la main sur la trajectoire.', 'Tu ressors, la meneuse relance… et marque. Passe décisive !', 'Tu ressors, la meneuse relance et tire… manqué.', pts);
      return out;
    }
  }
  throw new Error(`Move inconnu au poste : ${a}`);
}
/** Main utilisée quand on part d'un côté du terrain (écran à droite : main droite). */
const handSide = side => (side === PLAYER_STATS.mainForte ? 'fort' : 'faible');
const otherWing = w => (w === 'gauche' ? 'droite' : 'gauche');
/** Tête de raquette (tete) puis sortie d'écran (pnr). s.wing = côté de l'écran. */
function screenPlan(s, a, out, R, last) {
  const d = s.def, P = PLAYER_STATS, p = d.posture, lvl = niveau(a), k = NIVEAU_FACTEUR[lvl], big = s.big;
  const dirHand = handSide(s.wing), hand = side => (side === 'faible' ? GAME_CONFIG.weakHandFactor : 1);
  const moves = Math.min(3, s.dribbleMoves + 1);
  const enter = (prob, side, text, set = {}) => ({ ...suite(prob, true, text, { zone: 'raquette', driveDir: 'milieu', ballSide: side, posture: 'desequilibre', cover: null, chase: null, ...set }), enteredLane: true });
  const relance = (label, mate, pts, target, lost, made, missed, risk) => {
    const intercept = clamp(risk * (1.25 - P.passe), 0.01, 0.45);
    R(1 - intercept, 0, 1); out.probLabel = 'Chance que la passe arrive'; out.secondary = { label, prob: mate };
    out.branches = passPlan(intercept, mate, target, lost, made, missed, pts);
    return out;
  };

  if (s.zone === 'tete') {
    if (DRIBBLES[a]) {
      const D = DRIBBLES[a];
      const prob = R(dribbleProb({ ...s, def: { ...d, shade: 'neutre' } }, a) + (d.lean === 'triche' && D.change ? 0.08 : 0));
      const steal = (1 - prob) * clamp((D.vol[0] + d.anticipation * D.vol[1] + d.longueur * D.vol[2]) * (p === 'retrait' ? 0.5 : 1) * (lvl === 1 ? 1.25 : 1), 0.02, 0.6);
      const to = D.change ? otherSide(s.ballSide) : s.ballSide;
      out.branches = [enter(prob, to, `${D.ok} : il est battu, tu attaques le cercle.`, { lane: handOf(to), dribbleMoves: moves }),
        fin(steal, 'perte', D.steal, { turnover: 'interception' }),
        suite(1 - prob - steal, false, D.ko.replace(' : il te ferme ce côté', '').replace(' et ferme ce côté', ''), { posture: p === 'retrait' ? p : 'colle', dribbleMoves: moves })];
      return out;
    }
    switch (a) {
      case 'ecran': {
        const steal = clamp((1.05 - P.dribble) * (0.05 + d.anticipation * 0.10) * (p === 'colle' ? 1.2 : 0.7), 0.01, 0.25), off = 0.02;
        const keep = 1 - steal - off, under = clamp(d.dessous + (p === 'retrait' ? 0.15 : 0) - (p === 'desequilibre' ? 0.2 : 0) - (d.lean === 'triche' ? 0.1 : 0), 0.03, 0.9);
        R(keep, 0, 1); out.probLabel = 'Chance de sortir de l’écran avec le ballon';
        out.branches = [fin(steal, 'perte', 'Il s’est glissé dans l’écran et a touché le ballon : balle perdue.', { turnover: 'interception' }),
          fin(off, 'perte', 'Écran mobile : faute offensive.', { turnover: 'passage' })];
        Object.entries(d.couverture).forEach(([cover, w]) => [['dessus', 1 - under], ['dessous', under]].forEach(([chase, q]) => {
          out.branches.push(suite(keep * w * q, true, `Tu sors de l’écran : ton défenseur ${CHEMINS[chase]}, et la grande ${{ drop: 'recule', sortie: 'sort sur toi', trappe: 'vient te prendre à deux', change: 'change avec lui' }[cover]}.`,
            { zone: 'pnr', cover, chase, ballSide: dirHand, posture: chase === 'dessous' ? 'retrait' : 'desequilibre', dribble: 'encours' }));
        }));
        return out;
      }
      case 'sans': {
        const side = handSide(otherWing(s.wing));
        const beat = p === 'desequilibre' || p === 'feinte', raw = P.vitesse * (0.9 + 0.1 * P.dribble / 0.85) * hand(side) * (1 - d.jambes * 0.50) + { colle: 0.02, retrait: -0.28, feinte: 0.3, desequilibre: 0.28 }[p] + (d.lean === 'triche' ? 0.26 : -0.04) + piedBonus(d, otherWing(s.wing)), prob = R(beat ? Math.max(raw, 0.95) : raw);
        const steal = beat ? 1 - prob : (1 - prob) * (0.12 + d.anticipation * 0.22);
        out.branches = [enter(prob, side, 'Tu refuses l’écran et tu le prends à contre-pied : te voilà dans la raquette.', { lane: otherWing(s.wing) }),
          fin(steal, 'perte', beat ? 'Il est battu, mais tu perds le contrôle du ballon.' : 'Il t’attendait de ce côté : interception.', { turnover: 'interception' }),
          ...versRoute(1 - prob - steal, 'Il te coupe la route : tu es arrêtée de ce côté, l’écran est derrière toi.', { from: 'tete', driveDir: 'milieu', ballSide: side, lane: otherWing(s.wing), dribbleMoves: moves }, p === 'retrait' ? { carre: 0.35, emporte: 0.1, recule: 0.55 } : { carre: 0.4, emporte: 0.42, recule: 0.18 })];
        return out;
      }
      case 'tir': {
        const prob = R(shotBase(s, 'troisPoints') * { retrait: 1, desequilibre: 0.85, colle: 0.55, feinte: 0.5 }[p] * (1 - d.longueur * (p === 'colle' ? 0.4 : 0.2)), 0.03, 0.9);
        out.branches = shotPlan(prob, 3, p === 'colle' ? d.longueur * 0.4 : 0, { ok: 'Ficelle ! Panier à 3 points.', block: 'Contré !', ko: 'Tir manqué : le ballon ressort du cercle.' });
        return out;
      }
      case 'stepback': {
        const prob = R(shotBase(s, 'troisPoints') * (lvl === 1 ? 0.72 : 0.92) * { retrait: 0.92, desequilibre: 0.92, colle: 0.84, feinte: 0.7 }[p] * (1 - d.longueur * 0.22), 0.03, 0.9);
        out.branches = withLoss(lvl === 1 ? 0.08 : 0.03, 'marcher', 'Marcher en reculant : trop de pas. Balle perdue.', shotPlan(prob, 3, p === 'colle' ? d.longueur * 0.12 : 0, { ok: 'Step-back… dedans !', block: 'Contré malgré le recul !', ko: 'Step-back manqué.' }));
        return out;
      }
      case 'passe':
        return relance('Tir de l’ailière (2 pts)', 0.42 + (P.passe - 0.65) * 0.1 - (last ? 0.15 : 0), 2, 'aile', 'Passe interceptée vers l’aile.', 'L’aile relance… et marque. Passe décisive !', 'L’aile relance et tire… manqué.', 0.05 + d.anticipation * 0.08 + (p === 'colle' ? 0.04 : 0));
    }
  } else {
    const c = s.cover, under = s.chase === 'dessous', two = c === 'sortie' || c === 'trappe';
    if (DRIBBLES[a]) {
      const prob = R(P.dribble * k * 0.92 * hand(dirHand) + { change: -0.06, battu: -0.1, drop: -0.30, sortie: -0.26, trappe: -0.42 }[c]);
      const steal = (1 - prob) * { change: 0.28, battu: 0.3, drop: 0.25, sortie: 0.42, trappe: 0.55 }[c];
      out.branches = [enter(prob, dirHand, 'La grande est sur les talons : tu la passes !', { lane: null, dribbleMoves: moves }),
        fin(steal, 'perte', 'Trop de mains autour de toi : ballon perdu.', { turnover: 'interception' }),
        ...(two ? [suite(1 - prob - steal, false, 'Elles ne t’ont pas lâchée : elles sont toutes les deux sur toi.', { cover: 'trappe', dribbleMoves: moves })] : versRoute(1 - prob - steal, 'Elles se sont replacées : une défenseuse est devant toi.', { from: 'pnr', driveDir: 'milieu', ballSide: dirHand, dribbleMoves: moves }))];
      return out;
    }
    switch (a) {
      case 'tourner': {
        const base = P.vitesse * (0.88 + 0.12 * P.dribble / 0.85) * hand(dirHand);
        const prob = R(base + { drop: under ? -0.29 : 0.02, sortie: -0.42, trappe: -0.58, change: (P.vitesse - big.jambes) * 0.25 - 0.18, battu: 0.5 }[c] - (under && c !== 'drop' ? 0.06 : 0));
        const steal = c === 'battu' ? 1 - prob : (1 - prob) * (0.12 + (two ? 0.25 : 0.05) + d.anticipation * 0.1);
        const set = c === 'drop' ? { posture: under ? 'colle' : 'desequilibre', help: 1 } : { posture: 'desequilibre' };
        out.branches = [enter(prob, dirHand, c === 'drop' ? 'Tu tournes le coin : la grande t’attend dans la raquette.' : 'Tu passes la grande : te voilà dans la raquette !', set),
          fin(steal, 'perte', two ? 'Prise entre deux défenseuses : ballon perdu.' : 'Il a touché le ballon par derrière : balle perdue.', { turnover: 'interception' }),
          ...(two ? [suite(1 - prob - steal, false, 'La route se ferme : elles sont deux sur toi.', { cover: 'trappe', dribbleMoves: moves })] : versRoute(1 - prob - steal, 'La route se ferme : tu es arrêtée à l’entrée de la raquette.', { from: 'pnr', driveDir: 'milieu', ballSide: dirHand, dribbleMoves: moves }, c === 'drop' ? { carre: 0.4, emporte: 0.12, recule: 0.48 } : undefined))];
        return out;
      }
      case 'split': {
        const prob = R((P.dribble * 0.58 + P.vitesse * 0.14) * (0.35 + 0.65 * k) + { sortie: 0.06, trappe: -0.03, drop: -0.30, change: -0.22, battu: -0.2 }[c]);
        const steal = (1 - prob) * 0.5;
        out.branches = [enter(prob, dirHand, 'Entre les deux ! Tu es lancée vers le cercle.'),
          fin(steal, 'perte', 'Le ballon a tapé une jambe entre les deux défenseuses : balle perdue.', { turnover: 'interception' }),
          ...(two ? [suite(1 - prob - steal, false, 'Pas d’espace entre elles : elles se referment sur toi.', { cover: 'trappe', dribbleMoves: moves })] : versRoute(1 - prob - steal, 'Pas d’espace entre elles : une défenseuse est devant toi.', { from: 'pnr', driveDir: 'milieu', ballSide: dirHand, dribbleMoves: moves }))];
        return out;
      }
      case 'tir': {
        const prob = R(shotBase(s, 'troisPoints') * (under ? 1 : 0.76) * { drop: 1, sortie: 0.55, trappe: 0.42, change: 0.82, battu: 0.95 }[c] * (1 - (c === 'drop' ? d.longueur * 0.15 : big.longueur * 0.2)), 0.03, 0.9);
        out.branches = shotPlan(prob, 3, two ? big.longueur * 0.3 : 0, { ok: 'Derrière l’écran… panier à 3 points !', block: 'La grande est sortie : contré !', ko: 'Tir manqué derrière l’écran.' });
        return out;
      }
      case 'stepback': {
        const prob = R(shotBase(s, 'troisPoints') * (lvl === 1 ? 0.72 : 0.94) * { drop: under ? 0.9 : 0.8, sortie: 0.62, trappe: 0.42, change: 1, battu: 0.96 }[c] * (1 - big.longueur * 0.12), 0.03, 0.9);
        out.branches = withLoss(lvl === 1 ? 0.08 : 0.03, 'marcher', 'Marcher en reculant : trop de pas. Balle perdue.', shotPlan(prob, 3, two ? 0.2 : 0.05, { ok: 'Step-back… dedans !', block: 'Contré !', ko: 'Step-back manqué.' }));
        return out;
      }
      case 'pocket': {
        const mate = { drop: 0.44, sortie: 0.63, trappe: 0.66, change: 0.50, battu: 0.50 }[c] - (last ? 0.03 : 0);
        const risk = 0.06 + d.anticipation * 0.06 + { drop: 0.05, sortie: 0.08, trappe: 0.20, change: 0.10, battu: 0.04 }[c];
        return relance('Tir de ta rouleuse (2 pts)', mate, 2, 'interieure', 'Passe au sol interceptée.', two ? 'Passe à la rouleuse laissée seule… panier ! Passe décisive.' : 'Passe dans la course de la rouleuse… panier ! Passe décisive.', 'Passe à la rouleuse… son tir ne rentre pas.', risk);
      }
      case 'lob': {
        const mate = { drop: 0.36, sortie: 0.60, trappe: 0.55, change: 0.70, battu: 0.5 }[c] * (0.8 + 0.2 * k) - (last ? 0.03 : 0);
        const risk = (0.12 + { drop: 0.16, sortie: 0.08, trappe: 0.16, change: 0.06, battu: 0.1 }[c]) * (lvl === 1 ? 1.4 : 1);
        return relance('Tir de ta pivot (2 pts)', mate, 2, 'interieure', 'Passe lobée trop courte : interceptée.', 'Passe lobée… ta pivot finit au-dessus ! Passe décisive.', 'Passe lobée… ta pivot manque la finition.', risk);
      }
      case 'passe': {
        const mate = two ? (c === 'trappe' ? 0.36 : 0.33) : 0.42;
        return relance(two ? 'Tir de l’extérieure libre (3 pts)' : 'Tir de l’extérieure (2 pts)', mate - (last ? (two ? 0.03 : 0.12) : 0), two ? 3 : 2, 'aile', 'Passe interceptée vers l’extérieur.', two ? 'L’extérieure est seule… panier à 3 points ! Passe décisive.' : 'L’extérieure relance… et marque. Passe décisive !', two ? 'L’extérieure est seule… son tir ne rentre pas.' : 'L’extérieure relance et tire… manqué.', 0.05 + d.anticipation * 0.05 + (c === 'trappe' ? 0.10 : c === 'sortie' ? 0.04 : 0));
      }
    }
  }
  throw new Error(`Move inconnu sur l’écran : ${a}`);
}
/** Ce que donne chaque course selon la lecture du défenseur : chances d'être ouverte, en course, sous contrôle, collée. */
const COURSES = {
  pop:  { bloque: [0.70, 0.30, 0, 0], suit: [0.05, 0.35, 0.35, 0.25], dessous: [0.05, 0.25, 0.45, 0.25], devant: [0, 0.05, 0.15, 0.30], change: [0.05, 0.20, 0.50, 0.25] },
  fade: { bloque: [0.40, 0.40, 0.20, 0], suit: [0.03, 0.15, 0.42, 0.40], dessous: [0.68, 0.27, 0.05, 0], devant: [0.05, 0.20, 0.35, 0.30], change: [0.15, 0.35, 0.35, 0.15] }
};
/** Chance d'arriver au cercle lancée, pour les deux courses vers le panier. */
const VERS_CERCLE = {
  curl: { bloque: 0.74, suit: 0.82, dessous: 0.16, devant: 0.10, change: 0.46 },
  back: { bloque: 0.28, suit: 0.22, dessous: 0.10, devant: 0.82, change: 0.40 }
};
/** Sans ballon (sb), puis réception (recep). s.wing = côté de l'écran. */
function offballPlan(s, a, out, R, last) {
  const d = s.def, P = PLAYER_STATS, lvl = niveau(a), k = NIVEAU_FACTEUR[lvl], big = s.big;
  if (s.zone === 'sb') {
    const r = s.read, sw = r === 'change', quick = (d.jambes - 0.6) * 0.25;
    out.probLabel = 'Chance d’être servie';
    // Course ratée : la meneuse garde le ballon, tu es là où ta course t'a menée
    const again = (p, text) => versCoupe(p, text, 'sb', COURSES[a] ? 'loin' : 'pres', COURSES[a] ? COUPE_LOIN : COUPE_PRES);
    if (COURSES[a]) {
      let [o, sp, co, st] = COURSES[a][r];
      if (a === 'fade') { const f = 0.75 + 0.25 * k; st += (o + sp) * (1 - f); o *= f; sp *= f; }
      // Vite, on gagne de l'avance ; un défenseur rapide en reprend
      const gain = clamp((P.vitesse - 0.75) * 0.5 - quick, -0.25, 0.2);
      if (gain >= 0) { const x = co * gain, y = st * gain; co -= x; sp += x; st -= y; co += y; } else { const x = o * -gain, y = sp * -gain; o -= x; sp += x - y; co += y; }
      const total = o + sp + co + st, denied = Math.max(0, 1 - total), lost = 0.03 + (r === 'devant' ? 0.10 + d.anticipation * 0.06 : 0);
      const spot = a === 'fade' ? 'coin' : 'aile', keep = 1 - lost;
      R(keep * (o + sp + co + st), 0, 1);
      const got = (p, open, text) => suite(keep * p, open !== 'controle', text, { zone: 'recep', open, spot, read: null, ballSide: 'fort', dribble: 'dispo', posture: open === 'ouvert' ? 'retrait' : open === 'sprint' ? 'desequilibre' : 'colle' });
      const where = a === 'fade' ? 'dans le coin' : 'à l’aile';
      out.branches = [fin(lost, 'perte', 'Passe de la meneuse interceptée sur ta sortie.', { turnover: 'interception' }),
        got(o, 'ouvert', `Tu reçois ${where}, seule !`), got(sp, 'sprint', `Tu reçois ${where} : il arrive en courant.`), got(co, 'controle', `Tu reçois ${where} : il revient sous contrôle.`),
        suite(keep * st, false, `Tu reçois ${where}, mais il est déjà sur toi.`, { zone: 'aile', spot, read: null, posture: 'colle', shade: 'neutre', ballSide: 'fort', dribble: 'dispo' }),
        ...again(keep * denied, 'Il t’a coupé la ligne de passe : la meneuse garde le ballon.')].filter(b => b.p > 1e-9);
      return out;
    }
    const dir = a === 'curl' ? 'milieu' : 'fond';
    const prob = R(VERS_CERCLE[a][r] + (P.vitesse - 0.75) * 0.25 - quick * 0.5);
    const lost = (1 - prob) * (0.10 + d.anticipation * 0.14 + (r === 'dessous' ? 0.06 : 0));
    const set = { zone: 'raquette', read: null, driveDir: dir, ballSide: dirToSide(s.wing, dir), posture: 'desequilibre', dribble: a === 'curl' ? 'encours' : 'mort', ...(sw ? { help: 1 } : {}) };
    out.branches = [{ ...suite(prob, true, a === 'curl' ? 'Tu enroules l’écran et tu reçois lancée vers le cercle !' : 'Backdoor : la passe arrive dans son dos, tu es au cercle !', set), enteredLane: true },
      fin(lost, 'perte', 'Passe interceptée sur ta course.', { turnover: 'interception' }),
      ...again(1 - prob - lost, a === 'curl' ? 'Il t’attendait côté cercle : pas de passe.' : 'Il t’a suivie : pas de passe.')];
    return out;
  }
  // ----- Réception
  const o = s.open, dir = sideToDirection(s.wing, s.ballSide);
  const triple = { zone: 'aile', open: null, posture: 'colle', shade: 'neutre', dribble: 'dispo' };
  switch (a) {
    case 'tir': {
      const prob = R(shotBase(s, 'troisPoints') * { ouvert: 1.06, sprint: 0.80, controle: 0.64 }[o] * (1 - d.longueur * { ouvert: 0.08, sprint: 0.2, controle: 0.32 }[o]), 0.03, 0.9);
      out.branches = shotPlan(prob, 3, { ouvert: 0, sprint: d.longueur * 0.14, controle: d.longueur * 0.3 }[o], { ok: 'En réception… panier à 3 points !', block: 'Contré sur son retour !', ko: 'Tir manqué.' });
      return out;
    }
    case 'pasdecote': {
      const prob = R(shotBase(s, 'troisPoints') * (lvl === 1 ? 0.74 : 0.96) * { ouvert: 0.92, sprint: 0.98, controle: 0.76 }[o] * (1 - d.longueur * { ouvert: 0.08, sprint: 0.08, controle: 0.26 }[o]), 0.03, 0.9);
      out.branches = withLoss(lvl === 1 ? 0.07 : 0.025, 'marcher', 'Marcher sur ton pas de côté. Balle perdue.', shotPlan(prob, 3, o === 'controle' ? 0.12 : 0.02, { ok: 'Il passe devant toi… panier à 3 points !', block: 'Contré !', ko: 'Tir manqué après le pas de côté.' }));
      return out;
    }
    case 'pullup': {
      const prob = R(shotBase(s, 'miDistance') * { ouvert: 0.95, sprint: 0.93, controle: 0.74 }[o] * (1 - d.longueur * { ouvert: 0.08, sprint: 0.12, controle: 0.26 }[o]), 0.03, 0.9);
      out.branches = shotPlan(prob, 2, o === 'controle' ? d.longueur * 0.2 : 0.03, { ok: 'Un dribble, tir : panier !', ko: 'Pull-up manqué.' });
      return out;
    }
    case 'feinte': {
      const prob = R({ ouvert: 0.06 + d.morde * 0.1, sprint: 0.34 + d.morde * 0.5, controle: 0.05 + d.morde * 0.6 }[o]);
      out.probLabel = 'Chance qu’il s’envole';
      out.branches = withLoss(0.02, 'marcher', 'Marcher : tes pieds ont bougé sur la feinte. Balle perdue.', [
        suite(prob, true, 'Il s’envole sur ta feinte !', { ...triple, posture: 'feinte' }),
        suite(1 - prob, false, o === 'ouvert' ? 'Tu as feinté seule : il a eu le temps de revenir.' : 'Il reste au sol et se cale devant toi.', triple)]);
      return out;
    }
    case 'attaquerco': {
      const prob = R(P.vitesse * (0.9 + 0.1 * P.dribble / 0.85) * (1 - d.jambes * 0.38) * (s.ballSide === 'faible' ? GAME_CONFIG.weakHandFactor : 1) + { ouvert: -0.24, sprint: 0.36, controle: -0.06 }[o] + piedBonus(d, handOf(s.ballSide)));
      const steal = o === 'sprint' ? 1 - prob : (1 - prob) * (0.10 + d.anticipation * 0.18);   // lancé, il ne peut pas revenir te couper la route
      out.branches = [{ ...suite(prob, true, `Tu le passes ${DIR_LABEL[dir]} pendant qu’il arrive : te voilà dans la raquette.`, { zone: 'raquette', open: null, driveDir: dir, posture: 'desequilibre', dribble: 'encours' }), enteredLane: true },
        fin(steal, 'perte', 'Il a touché ton premier dribble : balle perdue.', { turnover: 'interception' }),
        ...versRoute(1 - prob - steal, 'Il a freiné à temps : il te coupe la route, dribble vivant.', { from: 'aile', driveDir: dir })];
      return out;
    }
    case 'garder':
      out.prob = 1; out.probLabel = 'Chance de te placer';
      out.branches = [suite(1, true, 'Tu te places en triple menace : le duel commence.', triple)];
      return out;
    case 'passe': {
      const moving = o !== 'controle', mate = (moving ? 0.46 : 0.41) + (P.passe - 0.65) * 0.1 - (last ? 0.14 : 0);
      const intercept = clamp((0.04 + d.anticipation * 0.07) * (1.2 - P.passe), 0.01, 0.4);
      R(1 - intercept, 0, 1); out.probLabel = 'Chance que la passe arrive'; out.secondary = { label: 'Tir de la coéquipière (2 pts)', prob: mate };
      out.branches = passPlan(intercept, mate, 'meneuse', 'Passe interceptée.', 'Le ballon tourne plus vite que la défense… panier ! Passe décisive.', 'Le ballon tourne, mais le tir ne rentre pas.');
      return out;
    }
  }
  throw new Error(`Move inconnu sans ballon : ${a}`);
}
/** Chance d'être servie dans de bonnes conditions, selon ce que fait ta défenseuse. */
const APRES_ECRAN = {
  roll:    { drop: 0.36, sortie: 0.76, trappe: 0.60, change: 0.40, avance: 0.40 },
  slip:    { drop: 0.24, sortie: 0.56, trappe: 0.50, change: 0.46, avance: 0.82 },
  relais:  { drop: 0.34, sortie: 0.66, trappe: 0.86, change: 0.36, avance: 0.42 },
  sceller: { drop: 0.20, sortie: 0.22, trappe: 0.20, change: 0.88, avance: 0.20 }
};
const S_ECARTER = { drop: [0.62, 0.30, 0.08, 0], sortie: [0.30, 0.38, 0.22, 0.10], trappe: [0.40, 0.42, 0.18, 0], change: [0.04, 0.24, 0.46, 0.26], avance: [0.08, 0.26, 0.36, 0.20] };
/** Tu poses l'écran pour la meneuse (ps). s.wing = côté de l'écran. */
function posePlan(s, a, out, R) {
  const d = s.def, P = PLAYER_STATS, k = NIVEAU_FACTEUR[niveau(a)], r = s.read;
  out.probLabel = 'Chance d’être servie';
  const again = (p, text) => versCoupe(p, text, 'ps', a === 'popout' ? 'loin' : 'pres', a === 'popout' ? COUPE_LOIN : COUPE_PRES);
  const poser = (p, text) => Object.entries(d.poses).map(([read, w]) => suite(p * w, true, text, { read }));
  if (a === 'reposer') {
    out.prob = 0.98; out.probLabel = 'Chance de reposer l’écran';
    out.branches = [fin(0.02, 'perte', 'Écran mobile : faute offensive.', { turnover: 'passage' }), ...poser(0.98, 'Tu poses un nouvel écran.')];
    return out;
  }
  if (a === 'popout') {
    const [o, sp, co, st] = S_ECARTER[r], lost = 0.04 + d.anticipation * 0.03, keep = 1 - lost, denied = Math.max(0, 1 - o - sp - co - st);
    R(keep * (1 - denied), 0, 1);
    const got = (p, open, text) => suite(keep * p, open !== 'controle', text, { zone: 'recep', open, spot: 'aile', read: null, ballSide: 'fort', dribble: 'dispo', posture: open === 'ouvert' ? 'retrait' : open === 'sprint' ? 'desequilibre' : 'colle' });
    out.branches = [fin(lost, 'perte', 'Passe de la meneuse interceptée.', { turnover: 'interception' }),
      got(o, 'ouvert', 'Tu t’écartes et tu reçois seule !'), got(sp, 'sprint', 'Tu reçois : ta défenseuse revient en courant.'), got(co, 'controle', 'Tu reçois : elle revient sous contrôle.'),
      suite(keep * st, false, 'Tu reçois, mais elle est déjà sur toi.', { zone: 'aile', read: null, posture: 'colle', shade: 'neutre', ballSide: 'fort', dribble: 'dispo' }),
      ...again(keep * denied, 'Pas de ligne de passe : la meneuse garde le ballon.')].filter(b => b.p > 1e-9);
    return out;
  }
  const learn = a === 'slip' || a === 'relais' ? 0.72 + 0.28 * k : 1;
  const prob = R(APRES_ECRAN[a][r] * learn + (a === 'sceller' ? (P.force - d.force) * 0.1 : (P.vitesse - 0.65) * 0.15));
  const lost = (1 - prob) * (0.22 + d.anticipation * 0.18);   // une passe forcée vers une joueuse couverte
  const lane = { zone: 'raquette', read: null, driveDir: 'milieu', ballSide: dirToSide(s.wing, 'milieu'), posture: 'desequilibre' };
  const hit = {
    roll: { ...suite(prob, true, 'Tu roules, la passe arrive dans ta course !', { ...lane, dribble: 'mort' }), enteredLane: true },
    slip: { ...suite(prob, true, 'Slip ! Tu files dans son dos, seule vers le cercle.', { ...lane, dribble: 'mort' }), enteredLane: true },
    relais: { ...suite(prob, true, 'Relais au lancer franc : tu attaques à 4 contre 3.', { ...lane, dribble: 'encours', help: 1 }), enteredLane: true },
    sceller: suite(prob, true, 'Elle est dans ton dos, plus petite que toi : ballon au poste bas !', { zone: 'poste', depth: 'pres', read: null, dribble: 'dispo', posture: 'colle', shade: 'neutre', mini: true })
  }[a];
  out.branches = [hit, fin(lost, 'perte', 'Passe de la meneuse interceptée sur ta course.', { turnover: 'interception' }),
    ...again(1 - prob - lost, { roll: 'Le chemin du cercle était fermé : pas de passe.', slip: 'Elle était restée avec toi : pas de passe.', relais: 'La passe n’a pas pu arriver au lancer franc.', sceller: 'Elle ne t’a pas laissé prendre position.' }[a])];
  return out;
}
/** Rebond offensif (reb). val = ce que coûte l'échec : partir au ballon et le manquer laisse une contre-attaque. */
function reboundPlan(s, a, out, R) {
  const d = s.def, P = PLAYER_STATS, r = s.box, far = s.loin, risk = far ? -0.30 : -0.14;
  out.probLabel = 'Chance de prendre le rebond';
  if (a === 'replier') { out.prob = 1; out.probLabel = 'Chance d’empêcher la contre-attaque'; out.branches = [fin(1, 'rate', 'Tu es revenue en défense : elles ont le rebond, mais pas de contre-attaque.', { ok: true, val: 0 })]; return out; }
  const adv = (P.detente - 0.7) * 0.25 + (P.force - d.force) * 0.12 + (0.5 - d.longueur) * 0.24 - (far ? 0.14 : 0);
  const p = R({ foncer: { oublie: 0.58, cote: 0.34, bloquee: 0.10 }, contourner: { oublie: 0.42, cote: 0.36, bloquee: 0.31 }, claquer: { oublie: 0.30, cote: 0.37, bloquee: 0.20 } }[a][r] + adv, 0.03, 0.85);
  const foul = (1 - p) * ({ foncer: { oublie: 0.02, cote: 0.08, bloquee: 0.26 }, contourner: { oublie: 0.02, cote: 0.05, bloquee: 0.08 }, claquer: { oublie: 0.02, cote: 0.06, bloquee: 0.08 } }[a][r]);
  const fresh = { clock: 18, decisions: 1, box: null, loin: false };   // 14 s après le rebond, une fois cette décision comptée
  const win = a === 'claquer'
    ? suite(p, true, 'Tu claques le ballon : la meneuse le récupère et te le redonne. 14 secondes !', { ...fresh, zone: 'recep', open: 'sprint', spot: 'aile', ballSide: 'fort', dribble: 'dispo', posture: 'desequilibre', shade: 'neutre' })
    : { ...suite(p, true, a === 'foncer' ? 'Rebond offensif ! Tu l’as en première. 14 secondes.' : 'Tu passes par le côté : rebond offensif ! 14 secondes.', { ...fresh, zone: 'raquette', driveDir: 'fond', ballSide: dirToSide(s.wing, 'fond'), dribble: 'mort', posture: r === 'oublie' ? 'desequilibre' : 'colle', shade: 'neutre' }), enteredLane: true };
  out.branches = [win, fin(foul, 'perte', 'Tu l’as poussé dans le dos : faute offensive.', { turnover: 'passage', val: -0.05 }),
    fin(1 - p - foul, 'rate', r === 'bloquee' && a === 'foncer' ? 'Son écran retard t’a arrêtée : rebond pour elles.' : 'Elles prennent le rebond et peuvent contre-attaquer.', { val: risk, fast: true })];
  return out;
}
/** Le tir est manqué et le ballon reste jouable : on passe à la situation de rebond. */
function toRebound(s, far) {
  s.loin = far; s.zone = 'reb'; s.rebs = (s.rebs || 0) + 1;
  Object.assign(s, { box: weightedPick({ oublie: 0.28, cote: 0.34, bloquee: 0.38 }), clock: 14, decisions: 2, help: 0, dribble: 'dispo', read: null, open: null, spot: null, from: null, lane: null, par: null, cover: null, chase: null });
  s.def.posture = 'colle'; s.def.shade = 'neutre'; s.def.lean = 'neutre';
  if (s.place) s.place = { ...s.place, zone: 'fini' };
  return s;
}
/** Un tir manqué donne-t-il un rebond à jouer ? Plus souvent près du cercle. */
function reboundChance(s, b) {
  if (b.end !== 'rate' || !b.shot || s.zone === 'reb' || (s.rebs || 0) >= 2) return 0;
  return b.shot.by === 'joueuse' ? (b.shot.pts === 3 ? 0.45 : 0.75) : 0.55;
}
function passPlan(intercept, mate, target, lost, made, missed, pts = 2) {
  const shot = ok => ({ pts, made: ok, by: 'coequipiere' });
  return [fin(intercept, 'perte', lost, { turnover: 'interception', target }),
    fin((1 - intercept) * mate, 'panier', made, { points: pts, assist: true, target, shot: shot(true) }),
    fin((1 - intercept) * (1 - mate), 'rate', missed, { target, shot: shot(false), ok: false, passOk: true })];
}
/** Ton défenseur est battu et personne n'aide : rien ne t'arrête, tu vas au bout. */
const seuleAuCercle = s => s.zone === 'raquette' && s.help === 0 && (s.def.posture === 'desequilibre' || s.def.posture === 'feinte');
/** Aide défensive : peut arriver dès l'entrée dans la raquette. Plus on traîne, plus elle arrive. */
function helpPlan(s, justEntered) {
  if (['aile', 'tete', 'pnr', 'sb', 'recep', 'ps', 'reb', 'route', 'coupe'].includes(s.zone)) return [{ p: 1, help: 0 }];
  if (s.zone === 'poste') {   // prise à deux : elle vient si tu t'attardes, surtout près du cercle et en dribble
    if (s.help > 0) return [{ p: 1, help: 2 }];
    const p = clamp01(0.30 + (s.depth === 'pres' ? 0.14 : 0) + 0.07 * Math.min(3, s.dribbleMoves));
    return [{ p: 1 - p, help: 0 }, { p, help: 1 }];
  }
  if (justEntered && s.help > 0) return [{ p: 1, help: s.help, par: 'interieure' }];   // la 2e défenseuse était déjà là
  if (justEntered) return aides(s);   // equipe.js : selon les places, pas au hasard
  return s.help > 0 ? [{ p: 1, help: 2, par: s.par || 'interieure' }] : aides(s, 1.25);   // tu t'attardes : elles ont le temps de venir
}
/** Applique une branche à une situation. posture et shade appartiennent au défenseur. */
function applySet(s, set) {
  Object.entries(set || {}).forEach(([key, v]) => {
    if (key === 'mini') { Object.assign(s.def, PETITE, { mini: true }); s.def.longueur = longueurRelative(s.def); return; }
    if (key === 'posture' || key === 'shade' || key === 'lean') s.def[key] = v; else s[key] = v;
  });
  return s;
}

/* -------------------------------------------------------------------------
   6. POINTS ATTENDUS — ce qu'un choix rapporte en moyenne, en jouant bien la suite
   ------------------------------------------------------------------------- */
const decisionsLeft = s => Math.min(GAME_CONFIG.maxDecisions - s.decisions, Math.floor(s.clock / GAME_CONFIG.secondsPerDecision));
const core = s => ({ wing: s.wing, zone: s.zone, ballSide: s.ballSide, dribble: s.dribble, help: s.help, driveDir: s.driveDir, depth: s.depth, dribbleMoves: Math.min(3, s.dribbleMoves), confiance: 0, def: { ...s.def }, aide: s.aide, big: s.big, cover: s.cover, chase: s.chase, read: s.read, open: s.open, spot: s.spot, from: s.from, box: s.box, loin: s.loin, par: s.par, lane: s.lane, off: s.off, deny: s.deny });
const stateKey = (c, n) => `${c.futur ? 'f' : ''}${c.lane || ''}${c.zone}${c.def.pied || ''}${c.zone === 'raquette' && c.help ? c.par : ''}${c.from || ''}${c.spot || ''}${c.ballSide}${c.dribble}${c.help}${c.driveDir}${c.depth}${c.dribbleMoves}${c.def.posture}${c.def.shade}${c.def.lean}${c.def.mini ? 'm' : ''}${c.cover}${c.chase}${c.read}${c.open}${c.box || ''}${c.loin ? 'l' : ''}${n}`;
function expected(c, a, n, memo) {
  let ev = 0;
  for (const b of plan({ ...c, last: n <= 1 }, a).branches) {
    if (b.p <= 0) continue;
    if (b.end) { ev += b.p * (b.val === undefined ? b.points : b.val); continue; }
    const left = b.set && b.set.clock ? 3 : n - (b.lent ? 2 : 1);   // rebond offensif : le chrono repart
    const next = applySet({ ...c, def: { ...c.def } }, b.set);
    if (b.set && Object.keys(b.set).length) { next.def.pied = 'neutre'; next.deny = null; next.futur = true; }   // après, ses appuis changent : on ne peut pas les prévoir
    for (const h of helpPlan(next, !!b.enteredLane)) {
      const t = { ...next, help: h.help, par: h.par };
      if (seuleAuCercle(t)) ev += b.p * h.p * plan({ ...t, last: left < 1 }, 'layup').branches.reduce((x, y) => x + y.p * y.points, 0);   // elle va au bout, sans nouvelle décision
      else if (left >= 1) ev += b.p * h.p * bestValue(t, left, memo) * GAME_CONFIG.patience;   // sinon, plus de temps : violation, 0 point
    }
  }
  return ev;
}
function bestValue(c, n, memo) {
  const key = stateKey(c, n);
  if (memo.has(key)) return memo.get(key);
  let best = 0;
  for (const a of availableActions(c)) best = Math.max(best, expected(c, a, n, memo));
  memo.set(key, best);
  return best;
}
/** Points attendus de chaque move possible. On juge la lecture : la confiance du moment n'entre pas en compte. */
function expectedAll(s) {
  const c = core(s), n = decisionsLeft(s), memo = new Map();
  return Object.fromEntries(availableActions(s).map(a => [a, expected(c, a, n, memo)]));
}

/* -------------------------------------------------------------------------
   7. VERDICT DU COACH
   La note vient de l'écart de points attendus avec la meilleure option.
   L'explication vient des signaux visibles : raisons « pour » si c'est bon,
   raisons « contre » sinon (avec une étiquette pour les conseils du bilan).
   ------------------------------------------------------------------------- */
function signals(s, a) {
  const d = s.def, p = d.posture;
  return {
    foot: footSide(d), pied: d.pied, hand: handOf(s.ballSide), handO: handOf(otherSide(s.ballSide)), out: otherWing(s.wing),
    seule: !meilleureAide({ ...s, lane: s.zone === 'tete' ? otherWing(s.wing) : s.lane, driveDir: ['tete', 'pnr'].includes(s.zone) ? 'milieu' : s.zone === 'route' ? s.driveDir : sideToDirection(s.wing, ['cross', 'jambes', 'dos', 'spin'].includes(a) ? otherSide(s.ballSide) : s.ballSide) }),
    get gardee() { return !this.seule; },
    denied: a === 'passe' && !!s.deny && planBase(s, a).branches.some(b => b.target && b.end !== 'perte' && s.deny[b.target] && !(s.zone === 'raquette' && s.par === b.target)),
    p, zone: s.zone, h: s.help, d, lvl: niveau(a), dead: s.dribble === 'mort', fresh: s.dribble === 'dispo',
    blocked: d.shade !== 'neutre' && d.shade === s.ballSide, openPath: d.shade !== 'neutre' && d.shade !== s.ballSide,
    quick: d.jambes >= 0.8, biter: d.morde >= 0.6, tall: isTall(d), short: isShort(d), weak3: poorShooter(d),
    beaten: p === 'desequilibre' || p === 'feinte', last: decisionsLeft(s) <= 1,
    here: sideLabel(s.wing, s.ballSide), there: sideLabel(s.wing, otherSide(s.ballSide)), weakThere: otherSide(s.ballSide) === 'faible',
    gap: cm(ecartCm(d)), p3: `${pct(PLAYER_STATS.reussite.troisPoints)} %`, dir: s.driveDir,
    shut: shadeDir(s), near: s.depth === 'pres', strong: PLAYER_STATS.force - d.force > 0.08, weaker: PLAYER_STATS.force - d.force < -0.08, post: s.zone === 'poste',
    top: s.zone === 'tete', pnr: s.zone === 'pnr', c: s.cover, under: s.chase === 'dessous', two: s.cover === 'sortie' || s.cover === 'trappe', ps: s.zone === 'ps', sb: s.zone === 'sb', box: s.box, far: s.loin, recep: s.zone === 'recep', read: s.read, o: s.open, cheat: d.lean === 'triche', aggro: !!d.couverture && d.couverture.sortie + d.couverture.trappe >= 0.5
  };
}
/** [condition, texte] ou [condition, texte, étiquette]. La première condition vraie donne l'explication. */
const pnrDribPour = x => [[x.pnr && x.c === 'change', 'Une grande plus lente te défend : fais-la bouger, elle ne suivra pas.'], [x.top && x.cheat, 'Il triche vers l’écran : ton dribble le prend à contre-pied.']];
const pnrDribContre = x => (x.pnr ? [twoOn(x), [x.c === 'battu', 'La grande est déjà battue : attaque !', 'surdribble'], [true, 'Dribbler ici laisse la défense se replacer : lis la couverture et joue vite.', 'surdribble']] : []);
const changePour = x => [
  ...pnrDribPour(x),
  [x.p === 'desequilibre' && x.blocked, `Il penche du côté de ton ballon : tu changes de main et tu attaques l’autre côté (${x.there}).`],
  [x.blocked, `Il ferme ton côté (${x.here}) : tu changes de main vers l’espace qu’il laisse (${x.there})${x.weakThere ? ', même main faible' : ''}.`]
];
const changeContre = x => [
  ...pnrDribContre(x),
  [x.p === 'feinte', 'Il a déjà mordu : un dribble de plus lui laisse le temps de redescendre. Attaque tout droit !', 'surdribble'],
  [x.p === 'desequilibre' && !x.blocked, 'Il est déjà battu de ce côté : changer de main lui laisse le temps de se replacer. Attaque !', 'surdribble'],
  [x.openPath, `Tu changes de main justement vers la porte qu’il ferme (${x.there}) : tu vas dans ses bras.`, 'cote_ferme'],
  [x.p === 'retrait', 'Dribbler devant un défenseur en retrait ne crée presque rien : il a le temps de voir venir.', 'surdribble']
];
const laneDribbleContre = x => [
  [x.h >= 1, 'Dribbler dans la raquette quand l’aide arrive, c’est s’exposer à l’interception. Il fallait lâcher le ballon.', 'surdribble'],
  [x.beaten, 'Ton défenseur est battu : un dribble de plus lui laisse le temps de revenir. Finis !', 'surdribble'],
  [true, 'Il s’est replacé : redribbler peut recréer un angle, mais tu laisses le temps à l’aide d’arriver.', 'surdribble']
];
const finishContre = x => [
  [x.h === 2, 'L’aide est en place devant le cercle : finir au milieu de deux défenseuses, c’est le contre ou la perte. Ta coéquipière est seule !', 'ignore_aide'],
  [x.h === 1, 'L’aide arrive : finir devient risqué. La coéquipière qu’elle quitte se libère.', 'ignore_aide'],
  [x.p === 'colle' && x.tall, `Il s’est replacé et il te dépasse de ${x.gap} : gros risque de contre.`, 'drive_mur']
];
const postHelp = x => [x.h >= 1, x.h === 2 ? 'On te prend à deux : forcer, c’est jouer contre deux défenseuses alors qu’une tireuse est seule dehors.' : 'La prise à deux arrive : l’extérieure qu’elle quitte se libère.', 'prise_a_deux'];
const dropLecture = dir => {
  const other = dir === 'fond' ? 'milieu' : 'fond', name = { fond: 'la ligne de fond', milieu: 'le milieu' };
  return {
    pour: x => [[x.p === 'feinte', 'Il a sauté sur ta feinte : ton grand pas passe à côté de lui.'], [x.shut === other, `Il ferme ${name[other]} : l’épaule côté ${dir === 'fond' ? 'ligne de fond' : 'milieu'} est ouverte. Grand pas, enferme-le dans ton dos !`],
      [x.p === 'desequilibre', 'Il n’est pas encore calé : ton pas l’enferme avant qu’il se place.'], [x.strong, 'Tu es plus forte que lui : ton pas le déplace même de face.'], [x.p === 'colle', 'Il est collé dans ton dos : le drop step l’enferme.']],
    contre: x => [postHelp(x), [x.shut === dir, `Il ferme justement ${name[dir]} : tu tournes dans son corps, gros risque de passage en force. L’autre épaule était ouverte.`, 'mauvaise_epaule'],
      [x.p === 'retrait', 'Il est en retrait : ton pas n’enferme personne.', 'drive_mur'], [x.weaker, 'Il est plus fort que toi : sans épaule ouverte, il tient ton drop step.', 'drive_mur'], [true, 'Aucune épaule vraiment ouverte : il y avait plus sûr.', 'mauvaise_epaule']]
  };
};
const twoOn = x => [x.two, x.c === 'trappe' ? 'Elles sont deux sur toi : garder le ballon, c’est le perdre. Quelqu’un est seule.' : 'La grande est sortie sur toi : elle a laissé ta rouleuse seule.', 'lecture_ecran'];
const READ_TEXT = { bloque: 'Il est bloqué dans l’écran : sors tout droit, tu es seule à l’aile.', suit: 'Il te suit dans le dos : enroule vers le cercle (curl), il ne peut pas passer devant.', dessous: 'Il passe sous l’écran : écarte-toi (fade) ou sors à l’aile, il est du mauvais côté.', devant: 'Il t’interdit la sortie : le cercle est dans son dos, backdoor !', change: 'Ils changent : la grande sort sur toi, attaque l’espace avant qu’elle se place.' };
const POSE_TEXT = { drop: 'Elle recule : elle protège le cercle. L’espace est dehors, ou repose un écran.', sortie: 'Elle est sortie sur la meneuse et te tourne le dos : le chemin du cercle est ouvert.', trappe: 'Elles sont deux sur la meneuse : montre-toi au lancer franc, vous êtes 4 contre 3.', change: 'Une petite te défend : prends-la au poste bas, elle ne peut pas te tenir.', avance: 'Elle est sortie trop tôt : file au cercle sans finir l’écran.' };
const wrongPose = x => [[true, POSE_TEXT[x.read], 'lecture_pose']];
const wrongRun = x => [[true, READ_TEXT[x.read], 'lecture_sortie']];
const BOX_TEXT = { oublie: 'Il t’a oubliée : le chemin du ballon est libre, fonce.', cote: 'Vous êtes à égalité : attaque le ballon ou claque-le, avant lui.', bloquee: 'Il te bloque : tout droit, tu vas dans son dos. Contourne-le, ou replie-toi.' };
const wrongBox = x => [[x.far && x.box !== 'oublie', 'Tu es loin du cercle : le rebond est peu probable et tu laisses la contre-attaque.', 'rebond'], [true, BOX_TEXT[x.box], 'rebond']];
const LECTURES = {
  foncer: { pour: x => [[x.box === 'oublie', 'Il regarde le ballon et t’a oubliée : tu y vas tout droit.'], [true, 'Tu as un avantage pour sauter la première.']], contre: wrongBox },
  contourner: { pour: x => [[x.box === 'bloquee', 'Il te bloque : tu passes par le côté au lieu de pousser.'], [true, 'Passer par le côté te donne une bonne position.']], contre: wrongBox },
  claquer: { pour: x => [[x.box === 'cote', 'À égalité, le bout des doigts suffit : une coéquipière récupère.'], [true, 'Tu gardes le ballon vivant.']], contre: wrongBox },
  replier: { pour: x => [[x.far, 'Tu es loin du cercle : revenir empêche la contre-attaque.'], [true, 'Le rebond était perdu : tu protèges ton panier.']], contre: x => [[x.box === 'oublie', 'Il t’avait oubliée : le rebond était pour toi.', 'rebond'], [true, 'Tu étais assez près pour te battre.', 'rebond']] },
  roll: { pour: x => [[x.read === 'sortie', 'Elle est sortie sur la meneuse : tu roules dans son dos !'], [x.read === 'trappe', 'Elles sont deux sur la meneuse : le cercle est dégarni.'], [x.read === 'avance', 'Elle est sortie trop tôt : le chemin du cercle est ouvert.'], [true, 'Rouler est ta meilleure menace ici.']], contre: wrongPose },
  popout: { pour: x => [[x.read === 'drop' && !x.weak3, 'Elle recule : en t’écartant, tu reçois seule derrière la ligne.'], [x.read === 'trappe', 'Elles sont deux sur la meneuse : tu es seule dehors.'], [true, 'T’écarter te donne le ballon dans de bonnes conditions.']],
    contre: x => [[x.read === 'drop' && x.weak3, `Elle te laisse t’écarter exprès : tu tires à ${x.p3} à 3 points.`, 'tir_faible'], ...wrongPose(x)] },
  relais: { pour: x => [[x.read === 'trappe', 'Prise à deux sur la meneuse : au lancer franc, tu joues à 4 contre 3.'], [x.read === 'sortie', 'Elle est sortie : tu reçois au lancer franc, dans son dos.'], [true, 'Le relais au lancer franc fixe la défense.']], contre: wrongPose },
  slip: { pour: x => [[x.read === 'avance', 'Elle est sortie trop tôt : tu files au cercle avant l’écran !'], [x.read === 'sortie', 'Elle regarde la meneuse : ton slip la surprend.'], [true, 'Filer tout de suite prend la défense de vitesse.']], contre: wrongPose },
  sceller: { pour: x => [[x.read === 'change', 'Une petite te défend : tu la prends dans ton dos, près du cercle.'], [true, 'Prendre position te donne un ballon près du cercle.']], contre: wrongPose },
  reposer: { pour: x => [[x.read === 'drop', 'Elle recule et rien ne s’ouvre pour toi : changer l’angle de l’écran est juste.'], [true, 'Rien de mieux tout de suite : un nouvel écran peut ouvrir autre chose.']], contre: wrongPose },
  pop: { pour: x => [[x.read === 'bloque', 'Il est bloqué dans l’écran : sortie droite, tu reçois seule.'], [x.read === 'dessous', 'Il passe dessous : en sortant, tu gagnes de l’espace pour tirer.'], [x.read === 'suit', 'Il te suit : ta sortie l’oblige à revenir en courant.'], [true, 'La sortie droite te donne le ballon dans de bonnes conditions.']], contre: wrongRun },
  curl: { pour: x => [[x.read === 'suit', 'Il te suit dans le dos : tu enroules et tu reçois lancée vers le cercle !'], [x.read === 'bloque', 'Il est bloqué : le chemin du cercle est ouvert.'], [true, 'Enrouler attaque l’espace avant que la grande se place.']], contre: wrongRun },
  fade: { pour: x => [[x.read === 'dessous', 'Il passe sous l’écran : en t’écartant, tu es seule dans le coin !'], [x.read === 'bloque', 'Il est bloqué : le coin est libre.'], [true, 'T’écarter crée l’espace de ton tir.']], contre: wrongRun },
  back: { pour: x => [[x.read === 'devant', 'Il t’interdit la sortie : tu coupes dans son dos, c’est un lay-up !'], [true, 'La coupe le prend à contre-pied.']], contre: wrongRun },
  attaquerco: { pour: x => [[x.o === 'sprint', 'Il arrive en courant : il ne peut plus freiner. Tu pars dès la réception !'], [true, 'Avec ta vitesse, attaquer tout de suite est juste.']],
    contre: x => [[x.o === 'ouvert', 'Tu étais seule : tu dribbles vers la défense au lieu de prendre le tir.', 'closeout'], [x.o === 'controle', 'Il revient sous contrôle : il est équilibré, il t’attend.', 'closeout'], [true, 'Le tir ou la feinte rapportait plus contre ce retour.', 'closeout']] },
  garder: { pour: x => [[x.o === 'controle', 'Il est bien revenu : pas d’avantage, tu te places et tu joues ton duel.'], [true, 'Te placer en triple menace garde toutes tes options.']],
    contre: x => [[x.o === 'ouvert', 'Tu étais seule : en attendant, tu lui offres le temps de revenir.', 'closeout'], [x.o === 'sprint', 'Il arrivait déséquilibré : attendre lui rend l’équilibre.', 'closeout'], [true, 'Tu avais mieux à jouer tout de suite.', 'closeout']] },
  pasdecote: { pour: x => [[x.o === 'sprint', 'Il arrive lancé : il passe devant toi et tu tires seule.'], [true, 'Ton pas de côté te donne un tir propre.']],
    contre: x => [[x.weak3, `Un 3 points que tu réussis à ${x.p3} : ce n’est pas ton arme.`, 'tir_faible'], [x.o === 'ouvert', 'Tu étais seule : pas besoin de te décaler.', 'closeout'], [x.o === 'controle', 'Il est équilibré : ton pas de côté ne l’élimine pas.', 'closeout'], [true, 'Il y avait plus simple contre ce retour.', 'closeout']] },
  ecran: {
    pour: x => [[x.p === 'colle' && !x.cheat, 'Il est collé et de face : l’écran va le bloquer et obliger la grande à choisir.'], [x.p === 'retrait', 'Il est en retrait : l’écran force la défense à montrer sa couverture.'], [true, 'L’écran met la défense en 2 contre 2 : à toi de lire la suite.']],
    contre: x => [[x.p === 'desequilibre', 'Il est déjà battu : attendre l’écran lui rend du temps. Attaque !', 'surdribble'], [x.cheat, 'Il triche déjà vers l’écran : l’autre côté est grand ouvert, refuse l’écran.', 'lecture_ecran'], [x.p === 'retrait', 'Il te laissait un tir ouvert tout de suite.', 'lecture_ecran'], [true, 'L’écran n’était pas la meilleure option ici.', 'lecture_ecran']] },
  sans: {
    pour: x => [[x.cheat, 'Il triche vers l’écran : tu refuses, l’autre côté est ouvert !'], [x.p === 'desequilibre', 'Il est battu sur ton dribble : attaque tout de suite, sans attendre l’écran.'], [x.p === 'colle', 'Collé et plus lent que toi : tu n’as pas besoin de l’écran.'], [true, 'Avec ta vitesse, partir sans l’écran est juste ici.']],
    contre: x => [[x.p === 'retrait', 'Il est en retrait : tu cours vers un défenseur déjà placé.', 'drive_mur'], [x.quick, 'Il est très rapide et bien de face : l’écran était là pour le ralentir.', 'lecture_ecran'], [true, 'Il n’a pas triché : l’écran t’aurait donné un avantage.', 'lecture_ecran']] },
  tourner: {
    pour: x => [[x.c === 'battu', 'La grande est battue : fonce !'], [x.c === 'change', 'Une grande plus lente te défend : attaque-la sur la vitesse.'], [x.c === 'drop' && !x.under, 'Ton défenseur est derrière toi et la grande recule : entre, et lis-la dans la raquette.'], [true, 'La route est assez ouverte pour toi.']],
    contre: x => [twoOn(x), [x.under, 'Il est passé dessous : il t’attend sur ta route. C’est le tir qu’il te laisse.', 'lecture_ecran'], [x.c === 'change', 'Après le changement, il y avait mieux que de partir tout droit.', 'lecture_ecran'], [true, 'Attaquer n’était pas le plus rentable face à cette couverture.', 'lecture_ecran']] },
  split: {
    pour: x => [[x.two, 'Elles sont deux et laissent un espace entre elles : ton split les élimine d’un coup.'], [true, 'Ton split est sûr ici.']],
    contre: x => [[!x.two, 'Il n’y a pas deux défenseuses à séparer : le split n’a pas d’espace.', 'lecture_ecran'], [true, 'Le split est très risqué : la passe était plus sûre.', 'lecture_ecran']] },
  pocket: {
    pour: x => [[x.c === 'trappe', 'Deux défenseuses sur toi : ta rouleuse est seule. Passe parfaite !'], [x.c === 'sortie', 'La grande est sortie : tu sers ta rouleuse dans son dos.'], [x.c === 'change', 'Après le changement, une petite défend ta pivot : tu la sers près du cercle.'], [true, 'Ta rouleuse a de l’avance : bonne passe.']],
    contre: x => [[x.c === 'drop' && x.under, 'Il est passé dessous et la grande recule : la rouleuse est couverte, c’est ton tir qui était libre.', 'lecture_ecran'], [x.c === 'drop', 'La grande recule justement pour couvrir la rouleuse.', 'lecture_ecran'], [x.c === 'battu' || x.c === 'change', 'Tu avais l’avantage sur la grande : attaque-la.', 'passe_precoce'], [true, 'La passe était risquée ici.', 'lecture_ecran']] },
  lob: {
    pour: x => [[x.c === 'change', 'Une petite défend ta pivot après le changement : le lob passe au-dessus d’elle.'], [x.c === 'sortie', 'La grande est sortie, plus personne ne protège le cercle : lob !'], [true, 'Ta pivot est seule au cercle : bon lob.']],
    contre: x => [[x.c === 'drop', 'La grande est restée au cercle : elle attend ton lob.', 'lecture_ecran'], [x.c === 'trappe', 'Avec deux défenseuses sur toi, le lob est dur à lancer : la passe au sol était plus sûre.', 'lecture_ecran'], [true, 'Le lob était plus risqué qu’une autre solution.', 'lecture_ecran']] },
  dropfond: dropLecture('fond'), dropmilieu: dropLecture('milieu'),
  reculer: {
    pour: x => [[x.strong && !x.near, 'Tu es plus forte que lui : chaque dribble te rapproche du cercle.'], [x.p === 'retrait', 'Il te laisse reculer : prends le terrain.'], [!x.near, 'Te rapprocher rend ton prochain move plus facile.']],
    contre: x => [postHelp(x), [x.near, 'Tu es déjà tout près : un dribble de plus attire la prise à deux. Joue ton move !', 'surdribble'], [x.p === 'feinte' || x.p === 'desequilibre', 'Il est battu : dribbler lui rend le temps de se caler.', 'surdribble'],
      [x.weaker, 'Il est plus fort que toi : tu dribbles sans avancer.', 'surdribble'], [x.shut, 'Une épaule était ouverte tout de suite : pas besoin de reculer.', 'surdribble'], [true, 'Tu prends un risque de perte sans gagner grand-chose.', 'surdribble']] },
  hook: {
    pour: x => [[x.shut === 'fond', 'Il ferme la ligne de fond : le milieu est ouvert pour ton bras roulé.'], [x.near, 'Tout près du cercle, ton bras roulé est presque impossible à contrer.'], [x.tall, `Il te dépasse de ${x.gap} : ton corps le tient loin du ballon.`], [true, 'Ton bras roulé est une arme sûre ici.']],
    contre: x => [postHelp(x), [x.shut === 'milieu', 'Il ferme le milieu : ton bras roulé part droit dans ses bras. La ligne de fond était ouverte.', 'mauvaise_epaule'], [x.p === 'feinte' || x.p === 'desequilibre', 'Il est battu : va jusqu’au cercle plutôt que de tirer d’un bras.', 'tir_precipite'], [!x.near, 'Tu es encore loin du cercle : rapproche-toi ou cherche l’épaule ouverte.', 'tir_precipite'], [true, 'Tir jouable, mais il y avait plus sûr.', 'tir_precipite']] },
  fadeaway: {
    pour: x => [[x.last, 'Dernière décision : un tir que tu peux toujours prendre.'], [x.tall, `Il te dépasse de ${x.gap} : en reculant, tu tires hors de sa portée.`], [true, 'Avec ton adresse, ton fadeaway est un vrai tir ici.']],
    contre: x => [postHelp(x), [x.p === 'retrait', 'Il te laisse déjà de l’espace : inutile de reculer, retourne-toi et tire.', 'tir_precipite'], [x.p === 'feinte' || x.p === 'desequilibre', 'Il est battu : attaque le cercle au lieu de t’en éloigner.', 'tir_precipite'], [x.shut, 'Une épaule était ouverte vers le cercle : t’éloigner, c’est lui faire un cadeau.', 'mauvaise_epaule'], [true, 'Tir difficile alors que tu avais plus près.', 'tir_conteste']] },
  facetir: {
    pour: x => [[x.last, 'Dernière décision : tir pris à temps.'], [x.p === 'retrait', 'Pas de contact dans ton dos : tu te retournes et tu tires tranquillement.'], [x.short, `Tu le dépasses de ${x.gap} : ton tir passe au-dessus de sa main.`], [true, 'Ton tir face au panier est bon ici.']],
    contre: x => [postHelp(x), [x.p === 'colle', 'Il est collé dans ton dos : te retourner face à lui, c’est tirer dans ses mains.', 'tir_conteste'], [x.p === 'feinte' || x.p === 'desequilibre', 'Il est battu : le cercle était ouvert.', 'tir_precipite'], [true, 'Ce tir rapporte peu avec ton adresse à mi-distance.', 'tir_faible']] },
  upunder: {
    pour: x => [[x.p === 'feinte', 'Il est déjà en l’air : tu passes sous son bras.'], [x.biter, 'Il mord fort : il va sauter, et tu passes dessous.'], [true, 'Ta feinte suivie du pas dessous est sûre ici.']],
    contre: x => [postHelp(x), [x.p === 'retrait', 'Il est trop loin pour sauter sur ta feinte.', 'feinte_inutile'], [!x.biter && x.p === 'colle', 'Il mord peu : il reste au sol, et tu termines sous ses bras.', 'feinte_inutile'], [!x.near, 'Tu es loin du cercle : le pas dessous ne t’amène pas assez près.', 'tir_precipite'], [true, 'Il y avait plus direct.', 'tir_precipite']] },
  drive: {
    pour: x => [[x.p === 'feinte', 'Il a mordu à la feinte : ses appuis sont bloqués. Tu attaques tout de suite à côté de lui !'],
      [x.p === 'desequilibre', 'Il est déséquilibré : tu attaques l’espace avant qu’il ne se replace.'],
      [x.openPath && x.p !== 'retrait', `Il ferme l’autre côté : ta route (${x.here}) est ouverte. Attaque !`],
      [x.p === 'colle' && !x.blocked, 'Il est collé, appuis serrés : il ne peut pas reculer à temps. Premier pas agressif, épaule devant sa hanche !']],
    contre: x => [[x.p === 'desequilibre' && x.blocked, `Il est déséquilibré… mais du côté où tu attaques (${x.here}). Changer de main était plus net.`, 'cote_ferme'],
      [x.p === 'retrait' && x.blocked, `Il recule ET ferme ce côté (${x.here}) : tu cours dans un mur.`, 'drive_mur'],
      [x.p === 'retrait', 'Il recule pour fermer le drive : tu cours vers un défenseur déjà placé.', 'drive_mur'],
      [x.blocked, `Il ferme la porte de ce côté (${x.here}) : tu fonces dans son corps. Change de direction vers l’espace qu’il laisse.`, 'cote_ferme'],
      [x.quick, 'Il est collé mais très rapide latéralement : un drive direct sans l’avoir déplacé passe rarement.', 'drive_mur']]
  },
  cross: { pour: x => [...changePour(x), [!x.pnr && x.p === 'colle', 'Il est collé de face : ton crossover est assez sûr pour le déplacer.']], contre: x => [...(x.zone === 'raquette' ? laneDribbleContre(x) : changeContre(x)), [x.p === 'colle', 'Il est collé et tend les mains : le crossover passe devant lui, le ballon est exposé.', 'surdribble']] },
  jambes: { pour: x => [...changePour(x), [x.p === 'colle', 'Il est collé : entre les jambes, ton corps protège le ballon pendant le changement de main.']], contre: x => [...changeContre(x), [x.p === 'colle', 'Ballon protégé, mais il est de face : le changement de main ne le déplace pas assez.', 'surdribble']] },
  dos: { pour: x => [...changePour(x), [x.p === 'colle', 'Il est collé, mains tendues : dans le dos, il ne peut pas toucher le ballon.']], contre: x => [...changeContre(x), [x.p === 'colle', 'Le dribble dans le dos te redresse : face à ce défenseur, il y avait plus direct.', 'surdribble']] },
  spin: { pour: x => [[x.post && x.shut, `Il pousse côté ${x.shut === 'fond' ? 'ligne de fond' : 'milieu'} : tu roules de l’autre côté, il n’a plus d’appui.`],
      [x.post, 'Il est collé et pousse : ta roulette l’efface.'], [x.zone === 'raquette' && x.h === 0, 'Il s’est replacé devant toi et personne n’aide encore : la roulette te remet face au cercle.'],
      [x.blocked && x.p === 'colle', `Il est collé et ferme ton côté (${x.here}) : tu prends appui sur lui et tu tournes vers l’espace (${x.there}).`], ...changePour(x)],
    contre: x => (x.post ? [postHelp(x), [x.p === 'retrait', 'Il n’y a pas de contact : la roulette n’a personne à effacer.', 'surdribble'], [!x.shut, 'Il est bien de face : il attend ta roulette.', 'surdribble'], [true, 'La roulette est risquée ici : il y avait plus sûr.', 'surdribble']] : x.zone === 'raquette' ? laneDribbleContre(x) : [...changeContre(x), [!x.blocked, 'La roulette a besoin qu’il ferme ton côté : là, il n’y a pas d’appui pour tourner.', 'surdribble']]) },
  inout: { pour: x => [[x.p === 'colle' && (x.biter || x.quick), 'Collé, de face et très réactif : la fausse direction du In & Out l’envoie à contre-sens.'], [x.p === 'colle', 'Il est collé : la fausse direction suffit à le faire bouger.']],
    contre: x => (x.zone === 'raquette' ? laneDribbleContre(x) : [[x.p === 'feinte', 'Il a déjà mordu : pas besoin d’une autre feinte, attaque !', 'surdribble'],
      [x.p === 'desequilibre' && x.blocked, `Il penche du côté de ton ballon : le In & Out te ramène vers lui. Change de main (${x.there}).`, 'cote_ferme'],
      [x.p === 'desequilibre', 'Il est déjà battu : une fausse direction de plus lui rend du temps.', 'surdribble'],
      [x.p === 'retrait', 'Il est loin : la fausse direction ne le fait pas bouger.', 'surdribble'],
      [x.blocked, `Il ferme ce côté (${x.here}) : le In & Out te ramène dans son corps.`, 'cote_ferme'],
      [x.openPath, 'Ta route était déjà ouverte : pas besoin de feinter, attaque directement.', 'surdribble'],
      [true, 'Il réagit peu aux feintes : il y avait plus direct.', 'surdribble']]) },
  hesi: { pour: x => [...pnrDribPour(x), [x.p === 'retrait', 'Il est en retrait : ton changement de rythme le fait se relever, et tu attaques l’espace.'], [x.biter, 'Il réagit à tout : ton hésitation le fait se relever.'], [x.p === 'colle', 'Le changement de rythme casse sa défense.']],
    contre: x => [...pnrDribContre(x), [x.p === 'feinte' || x.p === 'desequilibre', 'Il est déjà battu : ralentir, c’est lui rendre le temps de revenir.', 'surdribble'],
      [x.blocked, `Il ferme ton côté (${x.here}) : ralentir ne t’ouvre pas la route.`, 'cote_ferme'],
      [x.p === 'retrait', 'L’idée est bonne, mais le tir ou la passe rapportait plus ici.', 'surdribble'],
      [x.p === 'colle', 'Il est collé : en ralentissant, tu le laisses attaquer le ballon.', 'surdribble']] },
  feinte: { pour: x => [[x.recep && x.o === 'sprint', 'Il arrive en courant : ta feinte le fait s’envoler devant toi.'], [x.recep, 'Il mord facilement : montre le tir.'], [x.post && x.biter, 'Il mord fort : montre le tir, il va sauter dans ton dos.'], [x.post && x.p === 'colle', 'La feinte peut le faire décoller avant ton move.'], [x.post, 'Ta feinte l’oblige à sortir sur toi : tu retrouves du contact pour ton move.'], [x.zone === 'raquette' && x.tall, `Il s’est replacé et te dépasse de ${x.gap} : arrête-toi, montre le tir pour le faire sauter, puis finis.`],
      [x.zone === 'raquette', 'Il s’est replacé : la feinte peut le faire sauter.'],
      [x.biter && x.p === 'colle', 'Défenseur collé qui mord fort : il va sauter sur la feinte. Ballon au front, yeux sur le cercle, vends-la !'],
      [x.p === 'colle', 'La feinte ne coûte rien tant que ton dribble est disponible : s’il mord, la route s’ouvre.']],
    contre: x => (x.recep ? [[x.o === 'ouvert', 'Tu étais seule : feinter lui donne le temps de revenir. Tire !', 'closeout'], [x.o === 'controle', 'Il revient sous contrôle : il ne s’envolera pas.', 'feinte_inutile'], [true, 'Partir en dribble tout de suite rapportait plus.', 'closeout']] : x.post ? [postHelp(x), [x.p === 'feinte', 'Il a déjà sauté : joue ton move maintenant !', 'feinte_inutile'], [x.p === 'retrait', 'Il est trop loin pour mordre.', 'feinte_inutile'], [x.p === 'desequilibre', 'Il n’est pas calé : attaque au lieu de feinter.', 'feinte_inutile'], [true, 'Il mord peu : ta feinte lui laisse le temps d’appeler l’aide.', 'feinte_inutile']] : x.zone === 'raquette' ? [[x.dead, 'Deuxième feinte : il faut conclure maintenant (finir ou passer).', 'feinte_inutile'],
        [x.h >= 1, 'Tu t’arrêtes pendant que l’aide arrive : la passe était plus rapide.', 'ignore_aide'],
        [x.beaten, 'Tu étais seule devant le cercle : t’arrêter pour feinter laisse ton défenseur revenir.', 'feinte_inutile'],
        [true, 'La feinte peut marcher, mais elle arrête ton dribble.', 'dribble_tue']]
      : [[!x.fresh && !x.dead, 'Tu ramasses ton ballon pour feinter après avoir dribblé : ton dribble est mort, il ne te reste que tir ou passe.', 'dribble_tue'],
        [x.p === 'feinte', 'Il a déjà mordu ! Une 2e feinte lui laisse le temps de se replacer. Exploite maintenant.', 'feinte_inutile'],
        [x.p === 'desequilibre', 'Il est déjà hors d’équilibre : feinter, c’est lui rendre du temps.', 'feinte_inutile'],
        [x.p === 'retrait', 'Il est trop loin pour mordre.', 'feinte_inutile'],
        [x.tall, `Il te dépasse de ${x.gap} : il n’a pas besoin de sauter pour gêner ton tir.`, 'feinte_inutile'],
        [true, 'Il mord peu : la feinte peut le figer une seconde, sans plus.', 'feinte_inutile']]) },
  jab: { pour: x => [[x.p === 'colle', 'Il est collé et ton dribble est disponible : ton pas de provocation le fait reculer, sans rien dépenser.']],
    contre: x => [[!x.fresh, 'Tu as déjà dribblé : le pas de provocation ne menace plus rien, et c’est souvent un marcher.', 'dribble_tue'],
      [x.p === 'retrait', 'Il est déjà en retrait : inutile de le faire reculer.', 'feinte_inutile'],
      [x.beaten, 'Il est déjà battu : attaque au lieu de le provoquer.', 'feinte_inutile'],
      [x.weak3, `Le faire reculer t’offre un 3 points que tu réussis à ${x.p3} : ce n’est pas ton arme.`, 'tir_faible'],
      [true, 'Il recule rarement sur une simple provocation : il y avait plus direct.', 'feinte_inutile']] },
  tir: { pour: x => [[x.recep && x.o === 'ouvert', 'Tu es seule : pieds prêts, tir en réception.'], [x.recep && x.o === 'sprint', 'Tu tires vite : son bras arrive trop tard.'], [x.recep && !x.last, 'Avec ton adresse, ce tir en réception reste bon.'], [x.pnr && x.under, 'Il est passé sous l’écran : il te laisse le tir. Prends-le en rythme.'], [x.pnr && x.c === 'change', 'La grande n’ose pas coller : ton tir est ouvert.'], [x.pnr, 'L’écran te laisse l’espace : avec ton adresse, ce tir est bon.'], [x.last, x.p === 'colle' || x.p === 'feinte' ? 'Plus que 4 secondes : un tir, même contesté, vaut mieux qu’une violation. Bon réflexe.' : 'Dernière décision et de l’espace : tir pris au bon moment.'],
      [x.p === 'retrait' && x.tall, `Il te laisse de l’espace : tir ouvert. Il te dépasse de ${x.gap}, mais à cette distance il ne peut pas te contrer.`],
      [x.p === 'retrait', 'Il te laisse de l’espace : c’est un tir ouvert. Prends-le en rythme.'],
      [x.p === 'desequilibre', 'Tu as créé de l’espace et tu tires bien : le tir en rythme est justifié.'],
      [x.short, `Tu le dépasses de ${x.gap} : ton tir passe au-dessus de sa main.`]],
    contre: x => [...(x.recep ? [[x.weak3, `Ce 3 points, tu le réussis à ${x.p3} : il te le laisse exprès.`, 'tir_faible'], [x.o === 'sprint', 'Il arrive en courant, main haute : une feinte ou un drive l’éliminait complètement.', 'closeout'], [true, 'Il est revenu sous contrôle : ton tir est bien gêné.', 'closeout']] : []), ...(x.pnr ? [twoOn(x), [x.weak3, `Ce 3 points, tu le réussis à ${x.p3} : c’est celui que la défense veut te voir prendre.`, 'tir_faible'], [x.c === 'change', 'La grande est grande mais lente : attaque-la plutôt que de tirer par-dessus.', 'lecture_ecran'], [!x.under, 'Il te poursuit de près par-dessus l’écran : ton tir est gêné dans le dos.', 'lecture_ecran'], [true, 'Il y avait mieux que ce tir.', 'tir_precipite']] : []), [x.p === 'retrait', `Il recule exprès : il sait que tu tires à ${x.p3} à 3 points. Ce tir ouvert est celui qu’il veut te voir prendre.`, 'tir_faible'],
      [x.p === 'desequilibre', 'Le tir est jouable… mais il est hors d’équilibre : attaquer le cercle rapportait plus.', 'tir_precipite'],
      [x.p === 'feinte', 'Il a mordu et il est devant toi, bras levés : tirer maintenant, c’est tirer dans ses mains. Il fallait passer à côté de lui.', 'tir_conteste'],
      [x.tall, `Tir contesté par un défenseur collé qui te dépasse de ${x.gap} : gros risque de contre. Crée d’abord un décalage.`, 'tir_conteste'],
      [true, 'Tir contesté : il est collé à toi. Crée d’abord un décalage.', 'tir_conteste']] },
  stepback: { pour: x => [[x.pnr && x.c === 'change', 'La grande recule par peur de ta vitesse : ton step-back est ouvert.'], [x.last, 'Dernière décision : ton step-back crée l’espace pour tirer avant le buzzer.'], [x.p === 'colle', 'Il est collé : en reculant d’un pas, tu crées ton propre tir ouvert.'], [true, 'Avec ton adresse, le step-back est un vrai tir ici.']],
    contre: x => [...(x.pnr ? [twoOn(x), [x.weak3, `Reculer pour un 3 points que tu réussis à ${x.p3} : ce n’est pas ton arme.`, 'tir_faible'], [x.under, 'Il est passé dessous : le tir simple était déjà ouvert.', 'tir_precipite'], [true, 'Tir difficile : cette couverture laissait mieux.', 'lecture_ecran']] : []), [x.h >= 1, 'L’aide arrive : reculer pour tirer laisse ta coéquipière seule sans ballon.', 'ignore_aide'],
      [x.p === 'retrait' && !x.weak3, 'Il est déjà loin : pas besoin de reculer, le tir simple était plus sûr.', 'tir_precipite'],
      [x.p === 'desequilibre', 'Il est battu : reculer lui rend l’avantage. Attaque !', 'tir_precipite'],
      [x.p === 'feinte', 'Il est en l’air devant toi : passe à côté au lieu de reculer.', 'tir_conteste'],
      [x.zone === 'aile' && x.weak3, `Reculer pour un 3 points que tu réussis à ${x.p3} : c’est le tir qu’il veut te voir prendre.`, 'tir_faible'],
      [true, 'Tir difficile en reculant : il y avait plus sûr.', 'tir_conteste']] },
  passe: { pour: x => (x.recep ? [[x.o === 'controle', 'Il est bien revenu : tu fais tourner, la défense doit encore bouger.'], [true, 'La défense est en mouvement : faire tourner la met en retard.']] : x.pnr ? [[x.two, 'Deux défenseuses sur toi : l’extérieure est libre à 3 points.'], [true, 'Pas d’avantage clair : tu relances, c’est propre.']] : x.top ? [[true, 'Rien d’ouvert : tu changes de côté, c’est propre.']] : x.post ? [[x.h === 2, 'On te prend à deux : une tireuse est seule dehors. Passe parfaite !'], [x.h === 1, 'Tu as senti la prise à deux arriver : l’extérieure se libère. Excellente lecture !'], [x.dead, 'Dribble arrêté, il tient bon : ressors, on rejoue.'], [true, 'Tu n’avais pas d’avantage clair : ressortir est juste.']] : x.zone === 'raquette' ? [[x.h === 2, 'L’aide a quitté sa joueuse pour te stopper : ta coéquipière sous le cercle est seule. Passe parfaite !'],
        [x.h === 1, 'Tu as vu l’aide arriver : la coéquipière qu’elle quitte se libère. Excellente anticipation !'],
        [x.dead, 'Dribble arrêté face à un défenseur replacé : tu ressors le ballon, c’est la sécurité.']]
      : [[x.dead, 'Dribble arrêté et défenseur sur toi : tu ressors le ballon proprement, on rejoue.'],
        [x.p === 'retrait' && x.weak3, `Bonne lecture : il te laisse un 3 points que tu réussis à ${x.p3}. La meneuse relance avec un meilleur tir.`],
        [true, 'Tes autres options ne rapportaient pas plus ici : ressortir le ballon est juste.']]),
    contre: x => (x.recep ? [[x.last, 'Passer à 4 secondes de la fin oblige ta coéquipière à tirer dans l’urgence.', 'chrono'], [x.o === 'ouvert', 'Tu étais seule : c’était ton tir.', 'passe_precoce'], [x.o === 'sprint', 'Il arrivait déséquilibré : c’était à toi d’en profiter.', 'passe_precoce'], [true, 'Tu pouvais encore jouer ton duel.', 'passe_precoce']] : x.pnr ? [[x.last && !x.two, 'Passer à 4 secondes de la fin oblige ta coéquipière à tirer dans l’urgence.', 'chrono'], [x.two, 'L’idée est bonne, mais ta rouleuse était encore plus libre, plus près du cercle.', 'lecture_ecran'], [x.under, 'Il est passé dessous : tu laisses passer ton tir ouvert.', 'lecture_ecran'], [true, 'Tu ressors alors que l’écran t’avait donné un avantage.', 'passe_precoce']]
      : x.top ? [[x.last, 'Passer à 4 secondes de la fin oblige ta coéquipière à tirer dans l’urgence.', 'chrono'], [x.cheat, 'Il triche vers l’écran : tu avais toute l’autre moitié pour attaquer.', 'lecture_ecran'], [true, 'Passe de sécurité : tu avais un écran à jouer.', 'passe_precoce']] : x.post ? [[x.last, 'Passer à 4 secondes de la fin oblige ta coéquipière à tirer dans l’urgence.', 'chrono'], [x.beaten, 'Il était battu : ressortir gâche ton avantage.', 'passe_precoce'], [x.shut, 'Une épaule était ouverte et personne ne venait à deux : joue ton duel.', 'passe_precoce'], [true, 'Personne ne vient à deux : tu pouvais jouer ton duel.', 'passe_precoce']] : x.zone === 'raquette' ? [[x.beaten && x.h === 0, 'Personne n’aide et ton défenseur est battu : tu avais le panier facile.', 'passe_precoce'], [true, 'Passe correcte, mais sans aide en face tu pouvais encore attaquer.', 'passe_precoce']]
      : [[x.last, 'Passer à 4 secondes de la fin oblige ta coéquipière à tirer dans l’urgence.', 'chrono'],
        [x.beaten, 'Tu avais pris l’avantage sur ton défenseur : passer maintenant, c’est le gâcher.', 'passe_precoce'],
        [x.p === 'retrait', 'Passe de sécurité… mais tu laisses passer un tir ouvert.', 'passe_precoce'],
        [true, 'Passe de sécurité : on relance, mais tu n’as rien créé. Tu avais de quoi le défier.', 'passe_precoce']]) },
  layup: { pour: x => [[x.p === 'feinte', 'Il a sauté sur ta feinte : tu passes sous son bras et tu finis !'], [x.p === 'desequilibre' && x.h === 0, 'Ton défenseur est dans ton dos et personne n’aide : finis au cercle !'], [x.h === 0, 'Il s’est replacé, mais tu as l’élan et l’angle : attaque le cercle en protégeant le ballon avec ton corps.'], [true, 'Malgré l’aide, ta finition reste l’option la plus sûre ici.']],
    contre: x => [...finishContre(x), [true, 'Il s’est replacé : il fallait un move de finition ou le faire sauter d’abord.', 'drive_mur']] },
  euro: { pour: x => [[x.h === 1, 'L’aide arrive de face : ton eurostep la contourne.'], [x.h === 2, 'L’aide est plantée devant toi : deux pas de côté et tu l’évites.'], [x.p === 'colle', 'Il s’est replacé devant toi : l’eurostep change d’angle.'], [true, 'Ta finition en eurostep est sûre ici.']],
    contre: x => [...finishContre(x), [x.beaten && x.h === 0, 'Personne devant toi : le lay-up simple suffisait, l’eurostep ajoute un risque de marcher.', 'tir_precipite'], [true, 'L’eurostep n’apportait rien de plus ici.', 'tir_precipite']] },
  reverse: { pour: x => [[x.dir === 'fond', 'Drive ligne de fond : tu passes sous le cercle et l’anneau te protège du contre.'], [true, 'Finir de l’autre côté du cercle évite les bras de la défense.']],
    contre: x => [...finishContre(x), [x.dir === 'milieu', 'Tu arrives par le milieu : le lay-up renversé t’oblige à un long détour.', 'tir_precipite'], [true, 'Le lay-up simple était plus sûr.', 'tir_precipite']] },
  floater: { pour: x => [[x.h === 2, 'L’aide est au cercle : ton floater passe au-dessus, avant le contact.'], [x.h === 1, 'L’aide arrive : tu lâches le floater avant elle.'], [x.tall, `Il te dépasse de ${x.gap} : le floater passe au-dessus de ses bras.`], [true, 'Ton floater est une arme sûre ici.']],
    contre: x => [[x.beaten && x.h === 0, 'Personne devant toi : va jusqu’au cercle, le lay-up est plus sûr.', 'tir_precipite'], ...finishContre(x), [true, 'Tir difficile alors que tu avais plus simple.', 'tir_precipite']] },
  pullup: { pour: x => [[x.recep && x.o === 'sprint', 'Il arrive lancé : un dribble l’élimine, et ton tir à mi-distance est sûr.'], [x.last, 'Dernière décision : tir arrêté pris à temps, avant le buzzer.'], [x.short, `Il s’est replacé, mais tu le dépasses de ${x.gap} : pull-up par-dessus sa main.`], [x.h === 1, 'Tir rapide avant l’arrivée de l’aide : avec ton adresse, c’est juste.'], [true, 'Avec ton adresse à mi-distance, ce pull-up est un bon tir.']],
    contre: x => [...(x.recep ? [[x.o === 'ouvert', 'Tu étais seule à 3 points : te rapprocher te coûte un point.', 'closeout'], [x.o === 'sprint', 'Il était éliminé : tu pouvais aller plus loin, ou tirer à 3 points.', 'closeout'], [true, 'Il est équilibré : ton tir à mi-distance est gêné.', 'tir_conteste']] : []), [x.h === 2, 'Tir arrêté entre deux défenseuses : très contesté, alors que ta coéquipière est seule.', 'ignore_aide'], [x.h === 1, 'Tir jouable avant l’arrivée de l’aide, mais la passe était plus sûre.', 'ignore_aide'],
      [x.beaten, 'Tir jouable, mais tu laisses passer la finition au cercle.', 'tir_precipite'], [true, 'Tir arrêté face à un défenseur replacé : il y avait mieux.', 'tir_precipite']] }
};
const isTerminal = (s, a) => plan(s, a).branches.every(b => b.end);
const points = v => v.toFixed(2).replace('.', ',');

/** Verdict complet : note, explication, meilleure option et autres bons choix. */
function evaluateDecision(s, a) {
  const ev = expectedAll(s), ids = Object.keys(ev);
  const best = ids.reduce((b, id) => (ev[id] > ev[b] + 1e-9 ? id : b), ids[0]);
  const grade = id => { const gap = ev[best] - ev[id]; return gap <= GAME_CONFIG.ecartBon ? 'bon' : gap <= GAME_CONFIG.ecartMoyen ? 'moyen' : 'mauvais'; };
  const goodOptions = ids.filter(id => grade(id) === 'bon').sort((x, y) => ev[y] - ev[x]);
  const out = { action: a, best, goodOptions, ev, quality: 'mauvais', reason: '', tag: null };
  if (!(a in ev)) return out;   // hésitation : jugée à part
  const quality = grade(a), x = signals(s, a);
  Object.assign(out, { quality });
  if (quality !== 'bon' && x.last && !isTerminal(s, a)) return Object.assign(out, { reason: `Il ne restait que ${s.clock} s : une action de plus et c’est la violation des 24 secondes. Il fallait finir : tirer ou passer.`, tag: 'chrono' });
  if (quality !== 'bon' && isDead(s, a)) return Object.assign(out, { reason: 'Tu avais déjà arrêté ton dribble : redribbler, c’est une reprise de dribble. Il ne restait que le tir ou la passe.', tag: 'dribble_tue' });
  if (quality === 'bon') {
    const hit = LECTURES[a].pour(x).find(r => r[0]);
    out.reason = hit ? hit[1] : `Avec ton profil, c’est une des options qui rapportent le plus ici (${points(ev[a])} point attendu).`;
  } else {
    // Un move que le personnage maîtrise mal : si la lecture est juste, c'est le niveau qui coûte
    const hit = LECTURES[a].contre(x).find(r => r[0]), good = LECTURES[a].pour(x).find(r => r[0]);
    if (x.lvl === 1 && good && !MOVES[a].base) Object.assign(out, { reason: `Bonne idée, mais tu es encore en apprentissage sur ce move : pour l’instant, « ${MOVES[best].label} » rapporte plus ici.`, tag: 'move_fragile' });
    else if (hit) Object.assign(out, { reason: hit[1], tag: hit[2] || null });
    else out.reason = `Jouable, mais ${MOVES[best].label} rapportait plus avec ton profil (${points(ev[best])} contre ${points(ev[a])} point attendu).`;
  }
  return out;
}

/* -------------------------------------------------------------------------
   8. DÉROULÉ D'UNE DÉCISION : évaluation (A) → exécution (B) → chrono
   ------------------------------------------------------------------------- */
const snapshotOf = s => ({ clock: s.clock, zone: s.zone, posture: s.def.posture, shade: s.def.shade, help: s.help, dribble: s.dribble, ballSide: s.ballSide, wing: s.wing, depth: s.depth, cover: s.cover, chase: s.chase, lean: s.def.lean, read: s.read, open: s.open, spot: s.spot, from: s.from, box: s.box, loin: s.loin, par: s.par, lane: s.lane, pied: s.def.pied });
function playDecision(s, a) {
  const before = snapshotOf(s);
  const evaluation = evaluateDecision(s, a);  // A : la décision, jugée sur la situation AVANT l'action
  const pl = plan(s, a);                      // B : le résultat, tiré au sort
  const tirer = list => { let r = Math.random() * list.reduce((sum, b) => sum + b.p, 0); return list.find(x => { r -= x.p; return r <= 0; }) || list[list.length - 1]; };
  const b = tirer(pl.branches);
  const exec = { prob: pl.prob, probLabel: pl.probLabel, secondary: b.end === 'perte' && b.target ? null : pl.secondary, success: !!b.ok || !!b.passOk, text: b.text, end: b.end || null, points: b.points || 0,
    shot: b.shot || null, turnover: b.turnover || null, enteredLane: !!b.enteredLane, target: b.target && b.end !== 'perte' ? b.target : null, assist: !!b.assist };
  let again = Math.random() < reboundChance(s, b);
  const far = !['raquette', 'poste'].includes(s.zone);
  if (again) { exec.end = null; exec.rebound = true; exec.text += ' Le ballon est en l’air : rebond à jouer !'; }
  exec.fast = !!b.fast;
  applySet(s, b.set);
  const pas = b.lent && s.decisions + 2 < GAME_CONFIG.maxDecisions ? 2 : 1;   // revenir en arrière prend du temps
  s.clock = Math.max(0, s.clock - GAME_CONFIG.secondsPerDecision * (b.lent ? 2 : 1));
  s.decisions += pas;
  if (again) toRebound(s, far);
  else if (!exec.end) {
    const h = tirer(helpPlan(s, exec.enteredLane));
    s.help = h.help; s.par = h.par || null;
    if (seuleAuCercle(s)) {   // battu, personne n'aide : l'action ne s'arrête pas
      const lay = plan(s, 'layup'), f = tirer(lay.branches), air = Math.random() < reboundChance(s, f);
      Object.assign(exec, { flow: { set: b.set, text: b.text, pourquoi: sansAide(s) }, text: `${b.text} ${sansAide(s)} : tu vas au bout. ${f.text}`, end: f.end, points: f.points || 0, shot: f.shot || null, turnover: f.turnover || null, secondary: { label: 'Lay-up, personne devant toi', prob: lay.prob } });
      if (air) { exec.end = null; exec.rebound = true; exec.text += ' Le ballon est en l’air : rebond à jouer !'; again = true; toRebound(s, false); }
    }
    if (!exec.end && !again && s.help > 0 && s.zone === 'raquette' && exec.enteredLane) exec.text += ` La défenseuse de ${parNom(s, s.par).replace(/^le /, '')} vient en aide.`;
    if (!exec.end && !again && b.set && Object.keys(b.set).length) lirePositions(s);
    if (exec.end || again) { /* l'action est finie, ou le rebond est à jouer */ }
    else if (s.clock <= 0 || s.decisions >= GAME_CONFIG.maxDecisions) {
      exec.end = 'violation';
      exec.text += ' Le buzzer retentit : violation des 24 secondes.';
    }
  }
  if (exec.end) { s.over = true; s.outcome = exec.end; s.points = exec.points; }
  const entry = { before, action: a, evaluation, exec };
  s.history.push(entry);
  return entry;
}
const isPositiveResult = entry => (entry.exec.rebound ? false : entry.action === 'replier' ? true : entry.exec.end ? entry.exec.end === 'panier' : entry.exec.success);

/** Compte à rebours écoulé : la décision est « mauvaise » et la défense profite du délai. */
function playHesitation(s) {
  const d = s.def, p = d.posture, before = snapshotOf(s);
  const ref = evaluateDecision(s, HESITATION);   // pour désigner ce qu'il fallait faire
  let lost, text;
  if (s.zone === 'reb') { lost = BOX_TEXT[s.box]; text = 'Pendant que tu hésitais, elles ont pris le rebond.'; }
  else if (s.zone === 'aile') {
    if (p === 'feinte') { lost = 'Il avait mordu : c’était le moment d’attaquer à côté de lui.'; text = 'Pendant que tu hésitais, il est retombé et s’est replacé devant toi : ton avantage est perdu.'; d.posture = 'colle'; }
    else if (p === 'desequilibre') { lost = 'Il était déséquilibré : chaque seconde l’aidait à se replacer.'; text = 'Pendant que tu hésitais, il a retrouvé ses appuis : l’espace s’est refermé.'; d.posture = 'colle'; d.shade = s.ballSide; }
    else if (p === 'retrait') { lost = 'Il te laissait de l’espace.'; text = 'Pendant que tu hésitais, il est revenu sur toi : l’espace n’existe plus.'; d.posture = 'colle'; }
    else { lost = 'Il était collé : il fallait le défier tout de suite.'; text = 'Pendant que tu hésitais, il en a profité pour fermer la porte côté ballon.'; d.shade = s.ballSide; }
  } else if (s.zone === 'ps') {
    lost = POSE_TEXT[s.read];
    text = 'Pendant que tu hésitais, la défense s’est réorganisée : tu dois reposer.'; s.read = weightedPick(d.poses);
  } else if (s.zone === 'sb') {
    lost = READ_TEXT[s.read];
    text = 'Pendant que tu hésitais, l’écran est passé : ton défenseur s’est replacé.'; s.read = weightedPick(d.lectures);
  } else if (s.zone === 'recep') {
    lost = s.open === 'ouvert' ? 'Tu étais seule : c’était ton tir.' : s.open === 'sprint' ? 'Il arrivait déséquilibré : il fallait l’attaquer.' : 'Il était revenu : fais tourner ou place-toi.';
    text = 'Pendant que tu hésitais, il s’est recalé devant toi.';
    Object.assign(s, { zone: 'aile', open: null, dribble: 'dispo' }); d.posture = 'colle'; d.shade = 'neutre';
  } else if (s.zone === 'tete') {
    lost = d.lean === 'triche' ? 'Il trichait vers l’écran : l’autre côté était ouvert.' : 'L’écran était là : il fallait le jouer.';
    text = 'Pendant que tu hésitais, il s’est recalé devant toi.'; d.posture = 'colle'; d.lean = 'neutre';
  } else if (s.zone === 'pnr') {
    lost = s.cover === 'sortie' || s.cover === 'trappe' ? 'Deux défenseuses sur toi : la passe était immédiate.' : 'L’écran t’avait donné un avantage d’une seconde.';
    if (s.cover === 'sortie' || s.cover === 'trappe') { text = 'Pendant que tu hésitais, elles se sont refermées sur toi.'; s.cover = 'trappe'; }
    else { text = 'Pendant que tu hésitais, la défense s’est replacée devant toi.'; Object.assign(s, { zone: 'route', from: 'pnr', driveDir: 'milieu', read: 'carre', cover: null, chase: null, dribble: 'encours' }); d.posture = 'colle'; d.lean = 'neutre'; }
  } else if (s.zone === 'route') {
    lost = ROUTE_TEXT[s.read]; text = 'Pendant que tu hésitais, il s’est recalé, équilibré, devant toi.'; s.read = 'carre'; d.posture = 'colle';
  } else if (s.zone === 'coupe') {
    lost = COUPE_TEXT[s.read]; text = 'Pendant que tu hésitais, ta défenseuse s’est replacée.'; s.read = weightedPick(s.spot === 'pres' ? COUPE_PRES : COUPE_LOIN);
  } else if (s.zone === 'poste') {
    lost = s.help > 0 ? 'La prise à deux arrivait : la passe dehors était immédiate.' : p === 'colle' ? 'Tu le sentais dans ton dos : il fallait jouer l’épaule ouverte.' : 'Il n’était pas en place : c’était le moment de jouer.';
    text = s.help >= 1 ? 'Pendant que tu hésitais, la prise à deux s’est refermée sur toi.' : 'Pendant que tu hésitais, une 2e défenseuse a quitté sa joueuse pour venir sur toi.';
    if (p !== 'colle') { d.posture = 'colle'; text += ' Ton défenseur s’est calé dans ton dos.'; }
    s.help = Math.min(2, s.help + 1);
  } else {
    lost = s.help > 0 ? 'L’aide arrivait : la passe était immédiate.' : 'Personne n’aidait encore : c’était le moment de finir.';
    text = s.help >= 1 ? 'Pendant que tu hésitais, l’aide s’est installée devant le cercle.' : 'Pendant que tu hésitais, l’aide a quitté sa joueuse pour venir sur toi.';
    if (p !== 'colle') { d.posture = 'colle'; text += ' Ton défenseur est revenu devant toi.'; }
    s.help = Math.min(2, s.help + 1); s.par = s.par || 'interieure';
  }
  const evaluation = { ...ref, quality: 'mauvais', tag: 'hesitation', action: HESITATION,
    reason: `Le compte à rebours est tombé à zéro : en match, la défense n’attend pas. ${lost}` };
  const exec = { prob: 0, probLabel: '', success: false, text, end: null, points: 0, shot: null, secondary: null,
    turnover: null, enteredLane: false, target: null, assist: false, hesitation: true };
  if (s.zone === 'reb') { exec.end = 'rate'; exec.fast = true; s.over = true; s.outcome = 'rate'; s.points = 0; }
  if (!s.over) lirePositions(s);
  s.clock = Math.max(0, s.clock - GAME_CONFIG.secondsPerDecision);
  s.decisions++;
  if (!s.over && (s.clock <= 0 || s.decisions >= GAME_CONFIG.maxDecisions)) {
    exec.end = 'violation';
    exec.text += ' Le buzzer retentit : violation des 24 secondes.';
    s.over = true; s.outcome = 'violation'; s.points = 0;
  }
  const entry = { before, action: HESITATION, evaluation, exec };
  s.history.push(entry);
  return entry;
}

if (typeof module !== 'undefined') module.exports = { toRebound, reboundChance, PLAYER_STATS, POSTES, MOVES, GAME_CONFIG, DEFENDER_PROFILES, newPossession, plan, helpPlan, applySet, expectedAll, evaluateDecision, playDecision, playHesitation, availableActions, longueurRelative, shadeDir, dirToSide, isPositiveResult, LECTURES, signals };
