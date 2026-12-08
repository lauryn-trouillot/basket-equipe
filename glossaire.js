'use strict';
/* =========================================================================
   GLOSSAIRE — complète les mots de index.html, les classe et permet de chercher
   Un mot : [terme, définition, catégorie, autres façons de le dire]
   ========================================================================= */
window.Glossaire = (() => {
const CATS = { postes: 'Les postes', terrain: 'Le terrain', attaque: 'Attaque', dribble: 'Dribbles', finir: 'Tirs et finitions', ecrans: 'Écrans et systèmes', defense: 'Défense', regles: 'Règles et fautes', stats: 'Statistiques', jeu: 'Dans l’appli' };
const MOTS = [
  // ----- Postes
  ['Poste 1 : meneuse', 'Elle monte le ballon, appelle les systèmes et organise l’attaque. Qualités : dribble, passe, vision. Place habituelle : en tête de raquette, face au panier. Souvent la plus petite et la plus rapide.', 'postes', 'meneur point guard pg 1 base'],
  ['Poste 2 : arrière', 'Surtout une tireuse : elle sort des écrans, tire en réception et peut aussi driver. Place habituelle : à l’aile ou dans le coin. Elle aide la meneuse à monter le ballon.', 'postes', 'arriere shooting guard sg 2 tireuse'],
  ['Poste 3 : ailière', 'La plus polyvalente : elle tire, drive, défend et prend des rebonds. Place habituelle : à l’aile, à 45°.', 'postes', 'ailier ailiere small forward sf 3'],
  ['Poste 4 : ailière forte', 'Grande et mobile : elle pose des écrans, prend des rebonds, joue près du cercle et peut s’écarter pour tirer. Place habituelle : poste haut, poste bas ou aile.', 'postes', 'ailier fort ailiere power forward pf 4 interieure'],
  ['Poste 5 : pivot', 'La plus grande ou la plus forte : elle joue dos au panier, pose des écrans, roule au cercle et protège le panier en défense. Place habituelle : poste bas, près de la raquette.', 'postes', 'pivot center c 5 interieure grande'],
  ['Extérieures', 'Les joueuses qui jouent surtout loin du panier : meneuse, arrière, ailière (postes 1, 2 et 3).', 'postes', 'exterieur guard arrieres lignes'],
  ['Intérieures', 'Les joueuses qui jouent surtout près du panier : ailière forte et pivot (postes 4 et 5). On dit aussi « les grandes ».', 'postes', 'interieur bigs grandes postes bas'],
  ['Porteuse de balle', 'Celle qui a le ballon, quel que soit son poste.', 'postes', 'porteur ballon handler'],
  ['Ta joueuse', 'L’attaquante dont tu es responsable en défense. Si elle marque, c’est d’abord ton duel.', 'postes', 'vis-a-vis adversaire direct matchup'],
  ['La grande / la petite', 'En défense d’un écran : la grande défend la poseuse d’écran, la petite défend la porteuse.', 'postes', 'big small interieure'],
  ['Poseuse d’écran', 'Celle qui se place pour bloquer le défenseur d’une coéquipière.', 'postes', 'screener ecran'],
  ['Cinq de départ', 'Les cinq joueuses qui commencent le match. Les autres sont remplaçantes.', 'postes', 'titulaires banc remplacante rotation'],
  // ----- Terrain
  ['Tête de raquette', 'Au milieu du terrain, face au panier, derrière la ligne à 3 points. On dit aussi « l’axe ».', 'terrain', 'axe top sommet tete'],
  ['45 degrés (45°)', 'À l’aile, entre la tête de raquette et le coin. « Sors à 45° » veut dire : va à l’aile.', 'terrain', 'aile wing quarante-cinq'],
  ['Coin / 0 degré (0°)', 'Le bout du terrain près de la ligne de fond, derrière la ligne à 3 points. « Sors à 0° » veut dire : va dans le coin.', 'terrain', 'corner zero'],
  ['Petit coin', 'Entre le coin et la raquette, à mi-distance, le long de la ligne de fond.', 'terrain', 'short corner'],
  ['Poste haut', 'Près de la ligne de lancer franc. On y reçoit face ou dos au panier.', 'terrain', 'high post lancer franc'],
  ['Poste médian', 'Sur le côté de la raquette, entre le poste bas et le poste haut.', 'terrain', 'middle poste mid post'],
  ['Coude', 'L’angle de la raquette, au bout de la ligne de lancer franc.', 'terrain', 'elbow angle'],
  ['Ligne de lancer franc', 'La ligne en haut de la raquette, à 4,60 m du panier, d’où on tire les lancers.', 'terrain', 'lancer franc'],
  ['Ligne médiane', 'La ligne qui coupe le terrain en deux.', 'terrain', 'milieu terrain centre'],
  ['Ligne de touche', 'La ligne sur les côtés du terrain. La dépasser avec le ballon, c’est le perdre.', 'terrain', 'sideline cote'],
  ['Demi-terrain', 'La moitié du terrain où se joue l’attaque. Le jeu « placé » se joue sur demi-terrain.', 'terrain', 'half court'],
  ['Côté ballon / côté opposé', 'Côté ballon : la moitié où se trouve le ballon. Côté opposé : l’autre, d’où vient souvent l’aide.', 'terrain', 'cote fort faible strong weak side'],
  ['Côté libre', 'Un côté du terrain où il n’y a personne : on peut y sortir ou y attaquer.', 'terrain', 'clear side vide'],
  // ----- Attaque
  ['Jeu placé', 'Attaque organisée sur demi-terrain, souvent avec un système.', 'attaque', 'half court systeme'],
  ['Jeu libre', 'Attaque sans système : on lit la défense et on joue.', 'attaque', 'freelance libre'],
  ['Contre-attaque', 'Courir vers le panier adverse avant que la défense soit revenue.', 'attaque', 'fast break transition'],
  ['Transition', 'Le moment où on passe de la défense à l’attaque, ou l’inverse.', 'attaque', 'contre-attaque repli'],
  ['Renverser le jeu', 'Faire passer le ballon d’un côté à l’autre du terrain. « 5 renverse sur 3 » : le 5 passe au 3 de l’autre côté.', 'attaque', 'renversement reverse swing change cote'],
  ['Coupe', 'Courir vers le panier sans le ballon pour le recevoir.', 'attaque', 'cut couper'],
  ['Appel / contre-appel', 'Faire semblant de partir d’un côté puis repartir de l’autre pour se libérer. Le trajet dessine un V.', 'attaque', 'v-cut demarquage'],
  ['Se démarquer', 'Bouger pour se libérer de sa défenseuse et pouvoir recevoir.', 'attaque', 'demarquage libre ouverte'],
  ['Passe et va', 'Passer puis couper tout de suite vers le panier pour recevoir à nouveau.', 'attaque', 'give and go'],
  ['Espacement', 'Garder de la distance entre coéquipières pour que la défense ne puisse pas aider facilement.', 'attaque', 'spacing espace'],
  ['Fixer', 'Attirer une ou deux défenseuses sur soi pour libérer une coéquipière.', 'attaque', 'attirer drive and kick'],
  ['Décalage', 'Avoir pris de l’avance sur sa défenseuse : elle est en retard d’un pas.', 'attaque', 'avantage advantage'],
  ['Isolation', 'Laisser une joueuse jouer son 1 contre 1, les autres s’écartent.', 'attaque', 'iso 1 contre 1 duel'],
  ['Mismatch', 'Un duel déséquilibré, par exemple une petite contre une grande.', 'attaque', 'avantage taille'],
  ['Écarter le jeu', 'Ressortir le ballon vers l’extérieur après être entré dans la raquette.', 'attaque', 'kick out ressortir'],
  ['Passe décisive', 'La passe qui amène directement un panier.', 'attaque', 'assist'],
  ['Passe à terre', 'Passe avec un rebond au sol, utile sous les bras d’une défenseuse.', 'attaque', 'bounce pass'],
  ['Remontée de balle', 'Amener le ballon de sa moitié de terrain vers l’attaque.', 'attaque', 'monter ballon press'],
  ['Rebond offensif', 'Reprendre le ballon après un tir manqué de sa propre équipe.', 'attaque', 'second chance'],
  ['Remise en jeu', 'Remettre le ballon en jeu depuis une ligne, en fond ou sur le côté.', 'attaque', 'touche inbound'],
  // ----- Dribbles et tirs
  ['Changement de main', 'Faire passer le ballon d’une main à l’autre pour changer de direction.', 'dribble', 'crossover'],
  ['Dribble de protection', 'Dribbler bas, le corps entre le ballon et la défenseuse.', 'dribble', 'proteger'],
  ['Premier pas', 'Le pas explosif qui permet de passer sa défenseuse au départ du drive.', 'dribble', 'demarrage first step'],
  ['Double pas', 'Les deux pas autorisés après le dribble pour finir un lay-up.', 'finir', 'lay-up pas'],
  ['Mi-distance', 'Tir pris à deux points, hors de la raquette mais devant la ligne à 3 points.', 'finir', 'mid range'],
  ['Lancer franc', 'Tir sans défense accordé après certaines fautes ; il vaut un point.', 'finir', 'free throw lf'],
  ['Planche', 'Le panneau derrière le cercle. Tirer « avec la planche », c’est s’en servir pour marquer.', 'finir', 'panneau board'],
  // ----- Écrans et systèmes
  ['Back pick', 'Écran posé dans le dos d’une défenseuse, pour libérer une coupe vers le panier.', 'ecrans', 'back screen ecran dos aveugle'],
  ['Écran descendant', 'Écran posé vers la ligne de fond pour qu’une tireuse remonte recevoir.', 'ecrans', 'down screen pin down'],
  ['Écran porteuse', 'Écran posé pour celle qui a le ballon : le début du pick & roll.', 'ecrans', 'ball screen'],
  ['Écran non porteuse', 'Écran posé pour une joueuse sans ballon.', 'ecrans', 'off ball screen'],
  ['UCLA cut', 'La meneuse passe à l’aile puis coupe vers le cercle derrière un écran posé au poste haut.', 'ecrans', 'ucla coupe'],
  ['Cornes', 'Placement avec deux joueuses aux coudes et deux dans les coins.', 'ecrans', 'horns'],
  ['Option', 'Une autre suite possible d’un système, choisie selon ce que fait la défense.', 'ecrans', 'lecture soit'],
  ['Signal / déclencheur', 'L’action qui lance la suite. « 5 dribble, ce qui déclenche le back door de 3 ».', 'ecrans', 'trigger declenche'],
  ['Écran mobile', 'Écran illégal : la poseuse bouge encore au contact. C’est une faute offensive.', 'ecrans', 'moving screen'],
  // ----- Défense
  ['Défense individuelle', 'Chaque défenseuse s’occupe d’une attaquante.', 'defense', 'homme a homme man to man'],
  ['Défense de zone', 'Chaque défenseuse s’occupe d’un espace, pas d’une joueuse.', 'defense', 'zone 2-3 3-2'],
  ['Aider / monter en aide', 'Quitter un instant ta joueuse pour arrêter une attaquante qui a battu ta coéquipière et file au cercle.', 'defense', 'aide help monter'],
  ['Feinter l’aide', 'Faire un pas vers la porteuse pour la ralentir, puis revenir vite sur ta joueuse.', 'defense', 'stunt fake help'],
  ['Revenir / récupérer', 'Retourner sur ta joueuse après avoir aidé.', 'defense', 'recover recuperation'],
  ['Être battue', 'Quand ton attaquante t’a dépassée : elle est entre toi et le panier.', 'defense', 'depassee debordee beat'],
  ['Orienter', 'Se placer pour obliger l’attaquante à partir d’un côté, vers sa main faible ou vers l’aide.', 'defense', 'shade influencer diriger'],
  ['Contester un tir', 'Gêner le tir en levant la main, sans forcément sauter.', 'defense', 'main haute contest'],
  ['Nier / surmarquer', 'Se placer entre ta joueuse et le ballon pour l’empêcher de recevoir.', 'defense', 'deny overplay interdire'],
  ['Passer devant', 'Au poste bas, défendre devant l’intérieure pour l’empêcher de recevoir.', 'defense', 'fronting devant'],
  ['Changer', 'Sur un écran, échanger les joueuses que l’on défend.', 'defense', 'switch'],
  ['Reculer (drop)', 'Sur un écran, la grande recule vers le cercle au lieu de sortir.', 'defense', 'drop'],
  ['Sortir (hedge / show)', 'Sur un écran, la grande sort un instant sur la porteuse pour la ralentir.', 'defense', 'hedge show montrer'],
  ['Trappe', 'Prendre la porteuse à deux pour lui faire perdre le ballon.', 'defense', 'trap blitz double team'],
  ['Protéger le cercle', 'Rester près du panier pour empêcher les tirs faciles.', 'defense', 'rim protection'],
  ['Repli défensif', 'Revenir vite défendre après une attaque.', 'defense', 'transition retour'],
  ['Pression tout terrain', 'Défendre dès la remise en jeu, sur tout le terrain.', 'defense', 'press full court'],
  ['Rebond défensif', 'Prendre le ballon après un tir manqué adverse : il termine la défense.', 'defense', 'rebond'],
  // ----- Règles
  ['Faute personnelle', 'Contact illégal. À cinq fautes, la joueuse sort du match.', 'regles', 'faute foul 5 fautes'],
  ['Faute offensive', 'Faute commise par une attaquante : passage en force, écran mobile.', 'regles', 'charge offensive'],
  ['Faute antisportive', 'Faute dure ou sans jouer le ballon : lancers francs et ballon pour l’adversaire.', 'regles', 'antisportive unsportsmanlike'],
  ['Faute technique', 'Faute de comportement, sans contact.', 'regles', 'technique'],
  ['Fautes d’équipe / bonus', 'À partir de la 5e faute d’équipe dans un quart-temps, l’adversaire tire deux lancers francs.', 'regles', 'bonus penalite'],
  ['3 secondes', 'Une attaquante ne peut pas rester plus de 3 secondes de suite dans la raquette adverse.', 'regles', 'trois secondes raquette'],
  ['5 secondes', 'Temps maximum pour remettre le ballon en jeu ou pour garder le ballon quand on est serrée de près.', 'regles', 'cinq secondes'],
  ['8 secondes', 'Temps maximum pour passer la ligne médiane avec le ballon.', 'regles', 'huit secondes'],
  ['Retour en zone', 'Ramener le ballon dans sa moitié de terrain après l’avoir passée. Ballon perdu.', 'regles', 'backcourt retour'],
  ['Quart-temps', 'Un match dure quatre quart-temps de 10 minutes.', 'regles', 'periode match duree'],
  ['Temps mort', 'Pause demandée par le coach.', 'regles', 'timeout'],
  ['Entre-deux', 'Lancer du ballon en l’air entre deux joueuses, au début du match.', 'regles', 'jump ball'],
  // ----- Stats
  ['Possession', 'Le temps pendant lequel une équipe a le ballon, jusqu’au tir, à la perte ou à la faute.', 'stats', 'possession'],
  ['Balle perdue', 'Perdre le ballon sans avoir tiré.', 'stats', 'turnover bp'],
  ['Pourcentage de réussite', 'Le nombre de tirs marqués sur le nombre de tirs tentés.', 'stats', 'adresse shoot'],
  ['Points par possession', 'Ce qu’une équipe marque en moyenne à chaque attaque : autour de 1 point, c’est correct.', 'stats', 'efficacite ppp']
];
/** Catégorie des mots déjà présents dans index.html. */
const CAT_DE = { 'Mordre': 'defense', 'Fermer la porte': 'defense', 'Rotation / aide défensive': 'defense', 'Côté fort / côté faible': 'terrain', 'Main forte / main faible': 'dribble', 'Aile': 'terrain', 'Raquette': 'terrain', 'Ligne de fond': 'terrain', 'Envergure': 'jeu', 'Tir ouvert': 'finir', 'Confiance': 'jeu', 'Hésitation': 'jeu', 'Drive': 'attaque', 'Crossover': 'dribble', 'Pick & pop': 'ecrans', 'Relais (short roll)': 'ecrans', 'Slip': 'ecrans', 'Sceller': 'attaque', 'Pop, curl, fade': 'ecrans', 'Backdoor': 'attaque', 'Tir en réception': 'finir', 'Pas de côté': 'finir', 'Couverture': 'defense', 'Passer dessus / dessous': 'defense', 'Refuser l’écran': 'ecrans', 'Rouleuse': 'postes', 'Split': 'dribble', 'Passe lobée (lob)': 'attaque', 'Closeout (défense)': 'defense', 'Glisser': 'defense', 'Écran retard': 'defense', 'Stop': 'defense', 'Poste bas': 'terrain', 'Drop step': 'finir', 'Bras roulé (hook)': 'finir', 'Up & under': 'finir', 'Fadeaway': 'finir', 'Prise à deux': 'defense', 'Entre les jambes': 'dribble', 'Dans le dos': 'dribble', 'Roulette (spin)': 'dribble', 'Hésitation (dribble)': 'dribble', 'Pas de provocation': 'attaque', 'Step-back': 'finir', 'Eurostep': 'finir', 'Floater': 'finir', 'Lay-up renversé': 'finir', 'Points attendus': 'jeu', 'In & Out': 'dribble', 'Feinte de tir': 'attaque', 'Tir en suspension / pull-up': 'finir', 'Lay-up': 'finir', 'Système': 'ecrans', 'Temps (d’un système)': 'ecrans', 'Écran': 'ecrans', 'Pick & roll': 'ecrans', 'Main à main': 'attaque', 'Closeout': 'defense', 'Contre': 'defense', 'Interception': 'defense', 'Pied de pivot': 'regles', 'Marcher': 'regles', 'Reprise de dribble': 'regles', 'Passage en force': 'regles', 'Violation des 24 secondes': 'regles', 'Triple menace': 'attaque' };
const plain = t => t.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[’']/g, ' ').toLowerCase();
const esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
let all = null, cat = '', query = '';
function words() {
  if (all) return all;
  const base = GLOSSARY.map(([t, d]) => [t, d, CAT_DE[t] || 'jeu', '']);
  const known = new Set(base.map(x => plain(x[0])));
  all = base.concat(MOTS.filter(m => !known.has(plain(m[0])))).map(([t, d, c, alt]) => ({ t, d, c, key: plain(`${t} ${alt || ''}`), full: plain(`${t} ${alt || ''} ${d}`) }));
  // Alphabétique, sauf les postes : dans l'ordre 1 à 5
  const rank = w => (/^Poste \d/.test(w.t) ? `0${w.t}` : `1${w.t}`);
  all.sort((a, b) => rank(a).localeCompare(rank(b), 'fr'));
  return all;
}
/** Tous les mots tapés doivent apparaître ; ceux trouvés dans le terme passent devant. */
function search() {
  const q = plain(query).split(/\s+/).filter(Boolean);
  let list = words().filter(w => (!cat || w.c === cat) && q.every(x => w.full.includes(x)));
  if (q.length) list = list.map(w => ({ w, s: (/^Poste \d/.test(w.t) && q.every(x => w.key.includes(x)) ? 4 : 0) + (w.key.startsWith(q[0]) ? 3 : 0) + (q.every(x => w.key.includes(x)) ? 2 : 0) })).sort((a, b) => b.s - a.s).map(x => x.w);
  return list;
}
function results() {
  const list = search();
  if (!list.length) return `<p>Aucun mot trouvé pour « ${esc(query)} ». Essaie un mot plus court${cat ? ', ou toutes les catégories' : ''}.</p>`;
  const item = w => `<div><dt>${w.t}${cat ? '' : `<span class="gcat">${CATS[w.c]}</span>`}</dt><dd>${w.d}</dd></div>`;
  if (query.trim() || cat) return `<p class="small muted">${list.length} mot${list.length > 1 ? 's' : ''}</p><dl class="gloss">${list.map(item).join('')}</dl>`;
  return Object.keys(CATS).map(c => { const l = list.filter(w => w.c === c); return l.length ? `<h3 class="gtitle">${CATS[c]}</h3><dl class="gloss">${l.map(w => `<div><dt>${w.t}</dt><dd>${w.d}</dd></div>`).join('')}</dl>` : ''; }).join('');
}
function refresh() {
  $('#gResults').innerHTML = results();
  $$('[data-gcat]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.gcat === cat)));
}
function open(term = '') {
  cat = ''; query = term;
  ui.modalOnClose = null;
  openModal('Glossaire', `<div class="gbar"><label class="sr" for="gSearch">Chercher un mot</label><input id="gSearch" type="search" placeholder="Chercher : pivot, écran, 45°, switch…" autocomplete="off" value="${esc(term)}">
    <div class="gcats" role="group" aria-label="Catégories"><button data-gcat="">Tout</button>${Object.entries(CATS).map(([k, l]) => `<button data-gcat="${k}">${l}</button>`).join('')}</div></div><div id="gResults" aria-live="polite"></div>`);
  refresh();
  $('#gSearch').focus({ preventScroll: true });
}
document.addEventListener('input', e => { if (e.target.id === 'gSearch') { query = e.target.value; refresh(); } });
document.addEventListener('click', e => { const b = e.target.closest('[data-gcat]'); if (b) { cat = b.dataset.gcat; refresh(); $('#modalBody').scrollTop = 0; } });
return { open, _test: { words, find: t => { cat = ''; query = t; return search().map(w => w.t); }, CATS } };
})();
