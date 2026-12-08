/* =========================================================================
   SYSTÈMES PAR DÉFAUT — recopiés des fiches de l'équipe
   Présents dès l'ouverture. Modifiables et supprimables dans l'appli : une
   version modifiée n'est jamais remplacée par celle-ci.
   Mêmes unités que le terrain : x de 8 (touche gauche) à 392 (droite),
   y = 9 sur la ligne de fond. bend courbe le trajet.
   ========================================================================= */
window.SYSTEMES_DEFAUT = (() => {
  const go = (x, y, bend = 0) => ({ x, y, bend, screen: false });
  const ecran = (x, y, bend = 0) => ({ x, y, bend, screen: true });
  const temps = (note, moves, pass = null, cues = {}, sinon) => ({ note, moves, pass, cues, ...(sinon ? { sinon } : {}) });
  const p = (x, y) => ({ x, y });

  const magic = {
    id: 'sdefautmagic', name: 'Magic System', updatedAt: 3,
    start: { ball: 1, pos: { 1: p(215, 270), 2: p(382, 38), 3: p(18, 40), 4: p(270, 116), 5: p(125, 162) } },
    steps: [
      temps('4 sort du poste médian à 45° et reçoit de 1.', { 4: go(338, 210) }, 4, { 4: 'Sors à 45°, prête à recevoir.' }),
      temps('1 pose un écran pour 5.', { 1: ecran(178, 203) }, null, { 1: 'Écran pour le 5.', 5: 'Attends que l’écran soit posé.' }),
      temps('5 utilise l’écran et sort en tête de raquette.', { 5: go(200, 268, 26) }, null, { 5: 'Sors en tête de raquette.' }),
      temps('4 renverse sur 5. 3 rentre pour préparer sa sortie, 1 se replace côté droit.', { 3: go(80, 58), 1: go(258, 131) }, 5, { 3: 'Rentre, puis ressors : appel-contre-appel.' }),
      temps('5 renverse sur 3 qui sort à 45°. 1 pose un écran pour 4.', { 3: go(50, 200), 1: ecran(316, 182) }, 3, { 3: 'Sors à 45° pour recevoir.', 1: 'Écran pour le 4.' }),
      temps('4 coupe dans la raquette vers le poste bas gauche. 1 va au coin, 2 remonte.', { 4: go(118, 62, -34), 1: go(346, 36, -16), 2: go(384, 138) }, null, { 4: 'Utilise l’écran de 1 et traverse la raquette.', 2: 'Remonte pour laisser le coin.' }),
      temps('Passe de 3 à 4, et 5 coupe vers le poste bas droit.', { 5: go(272, 84, 26) }, 4, { 4: 'Demande le ballon au poste bas.', 5: 'Coupe dès la passe de 3 à 4.' }, 'Soit : passe de 3 à 4, 5 coupe')
    ],
    options: [{ id: 'osoitecran', parent: 'main', at: 6, color: 1, when: 'Soit : 5 pose l’écran sur 3, 4 sort à 0°',
      steps: [temps('5 pose un écran pour 3, qui a le ballon. 4 sort à 0° pour libérer l’espace.', { 5: ecran(88, 212), 4: go(40, 22) }, null, { 5: 'Écran pour le 3.', 4: 'Sors à 0° : laisse la place.' }),
        temps('3 utilise l’écran et attaque, 5 roule vers le cercle.', { 3: go(142, 132, 22), 5: go(176, 66, -18) }, null, { 3: 'Au ras de l’écran, lis la grande.', 5: 'Roule, main cible haute.' })] }]
  };

  const ucla = {
    id: 'sdefautucla', name: 'UCLA Cut', updatedAt: 2,
    start: { ball: 1, pos: { 1: p(204, 274), 2: p(354, 182), 3: p(46, 204), 4: p(18, 50), 5: p(196, 206) } },
    steps: [
      temps('1 passe à 2.', {}, 2, { 1: 'Passe, puis prépare ta coupe.' }),
      temps('5 pose un back pick pour 1.', { 5: ecran(204, 240) }, null, { 5: 'Back pick : écran dans le dos de la défenseuse.' }),
      temps('1 utilise le back pick et coupe vers le cercle.', { 1: go(226, 92, 46) }, null, { 1: 'Coupe côté ballon, au ras de l’écran.' }),
      temps('1 sort côté libre. 5 sort en tête de raquette.', { 1: go(374, 34), 5: go(176, 276, -14) }, null, { 1: 'Sors « côté libre ».', 5: 'Sors en tête de raquette.' }),
      temps('2 renverse sur 5.', {}, 5, { 5: 'Prépare-toi à dribbler.' }),
      temps('5 dribble : c’est le signal du back door de 3. 4 rentre avant de remonter.', { 5: go(136, 258), 3: go(204, 52), 4: go(68, 62) }, null, { 5: 'Dribble vers 3 pour déclencher.', 3: 'Back door dès que 5 dribble.', 4: 'Rentre, puis remonte.' }),
      temps('4 remonte et reçoit de 5. 3 sort à l’opposé, 1 et 2 décalent (2 : ligne médiane maximum).', { 4: go(36, 226), 3: go(300, 24, 8), 1: go(372, 108), 2: go(284, 262) }, 4, { 3: 'Sortie opposée.', 1: 'Décale.', 2: 'Décale, ligne médiane maximum.', 4: 'Remonte pour recevoir.' }),
      temps('5 pose l’écran sur 4 : pick & roll.', { 5: ecran(82, 222) }, null, { 5: 'Écran pour le 4.', 4: 'Attends l’écran.' }),
      temps('4 utilise l’écran, 5 roule vers le cercle.', { 4: go(168, 176, 26), 5: go(170, 66, -20) }, null, { 4: 'Au ras de l’écran, yeux vers le cercle.', 5: 'Roule vers le cercle, main cible.' })
    ],
    options: []
  };
  const stagger = {
    id: 'sdefautstagger', name: 'Stagger', updatedAt: 3,
    start: { ball: 1, pos: { 1: p(140, 250), 2: p(332, 34), 3: p(24, 40), 4: p(272, 128), 5: p(272, 72) } },
    steps: [
      temps('5 et 4 posent deux écrans à la suite pour 2.', { 5: ecran(288, 76), 4: ecran(288, 134) }, null, { 5: 'Premier écran pour le 2.', 4: 'Deuxième écran pour le 2, juste au-dessus du 5.', 2: 'Attends que les deux écrans soient posés.' }),
      temps('2 remonte en frôlant les écrans de 5 puis de 4, et reçoit de 1.', { 2: go(240, 244, -32) }, 2, { 2: 'Frôle les deux écrans, épaule contre épaule.', 1: 'Passe dès que 2 sort des écrans.' }),
      temps('4 et 5 pivotent vers la porteuse : elles peuvent recevoir.', {}, null, { 4: 'Pivote vers 2, main cible : tu peux recevoir.', 5: 'Pivote vers 2, main cible. Si la passe est impossible, va poser l’écran sous le panier.' }),
      temps('La passe est impossible : 5 descend poser un écran dans la zone de non-charge pour 3.', { 5: ecran(196, 60) }, null, { 5: 'Écran sous le panier, pour le 3.', 3: 'Attends l’écran.' }),
      temps('3 longe la ligne de fond et utilise l’écran de 5.', { 3: go(300, 44, -16) }, null, { 3: 'Longe la ligne de fond, au ras de l’écran.' }),
      temps('3 monte à l’aile et reçoit de 2.', { 3: go(360, 206) }, 3, { 3: 'Monte à l’aile et demande le ballon.', 2: 'Passe à 3 dès qu’elle arrive à l’aile.', 4: 'Attends que 3 ait le ballon.' }),
      temps('4 monte à l’aile poser un back pick pour 3, qui a le ballon.', { 4: ecran(338, 166) }, null, { 4: 'Back pick : écran dans le dos de la défenseuse du 3.', 3: 'Attends l’écran, ballon protégé.' }),
      temps('3 attaque le panier en dribble au ras de l’écran. 4 ouvre, 5 sort de la raquette côté opposé.', { 3: go(222, 86, -16), 4: go(366, 226), 5: go(84, 62) }, null, { 3: 'Au ras de l’écran, attaque le cercle.', 4: 'Ouvre : reste disponible.', 5: 'Sors de la raquette, côté opposé.' })
    ],
    options: []
  };
  return [magic, ucla, stagger];
})();

/* Finitions des fiches : une liste par ligne (jeu principal, options). Remplacées dès qu'on les modifie dans l'éditeur. */
window.FINITIONS_DEFAUT = {
  sdefautmagic: {
    main: [
      { t: 'hook', r: 4, when: 'Duel au poste bas' },
      { t: 'layup', r: 4, when: 'Sa défenseuse ferme le milieu' },
      { t: 'passelay', r: 4, to: 5, when: 'L’aide vient du 5 qui coupe' },
      { t: 'passetir', r: 4, to: 3, when: 'Prise à deux : tireuse libre à l’aile' }
    ],
    osoitecran: [
      { t: 'layup', r: 3, when: 'La grande reste avec le 5' },
      { t: 'pullup', r: 3, when: 'La grande recule' },
      { t: 'passelay', r: 3, to: 5, when: 'La grande sort sur le 3' },
      { t: 'passetir', r: 3, to: 4, when: 'L’aide vient du 4, dans le coin' }
    ]
  },
  sdefautucla: {
    main: [
      { t: 'layup', r: 4, when: 'La grande reste avec le 5' },
      { t: 'passelay', r: 4, to: 5, when: 'La grande sort sur le 4' },
      { t: 'pullup', r: 4, when: 'La grande recule' },
      { t: 'lob', r: 4, to: 5, when: 'Changement : une petite sur le 5' },
      { t: 'passetir', r: 4, to: 1, when: 'L’aide vient du 1' }
    ]
  },
  sdefautstagger: {
    main: [
      { t: 'layup', r: 3, when: 'Sa défenseuse reste sur l’écran' },
      { t: 'floater', r: 3, when: 'Une aide arrive devant elle' },
      { t: 'passetir', r: 3, to: 4, when: 'La défenseuse du 4 aide sur 3' },
      { t: 'passelay', r: 3, to: 5, when: 'L’aide vient du 5' },
      { t: 'passetir', r: 3, to: 2, when: 'L’aide vient du 2' }
    ]
  }
};
