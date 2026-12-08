/* Mes systèmes de basket, chargés par index.html. Garde ce fichier dans le même dossier. */
window.MES_SYSTEMES = {
 "app": "triple-menace",
 "type": "systemes",
 "version": 3,
 "systems": [
  {
   "id": "sdefautmagic",
   "name": "Magic System",
   "updatedAt": 1795527011501,
   "start": {
    "pos": {
     "1": {
      "x": 215,
      "y": 270
     },
     "2": {
      "x": 382,
      "y": 38
     },
     "3": {
      "x": 18,
      "y": 40
     },
     "4": {
      "x": 270,
      "y": 116
     },
     "5": {
      "x": 125,
      "y": 162
     }
    },
    "ball": 1,
    "def": {
     "1": {
      "x": 213.32963380905832,
      "y": 245.0558648819375
     },
     "2": {
      "x": 346.03472809200946,
      "y": 39.58089107287871
     },
     "3": {
      "x": 53.980453076897426,
      "y": 41.18616878275486
     },
     "4": {
      "x": 244.54415587728428,
      "y": 90.54415587728428
     },
     "5": {
      "x": 144.54623871305378,
      "y": 131.76848412381017
     }
    }
   },
   "steps": [
    {
     "moves": {
      "4": {
       "x": 338,
       "y": 210,
       "bend": 0,
       "screen": false
      }
     },
     "dmoves": {},
     "pass": 4,
     "note": "4 sort du poste médian à 45° et reçoit de 1.",
     "cues": {
      "4": "Sors à 45°, prête à recevoir."
     }
    },
    {
     "moves": {
      "1": {
       "x": 178,
       "y": 203,
       "bend": 0,
       "screen": true
      }
     },
     "dmoves": {},
     "pass": null,
     "note": "1 pose un écran pour 5.",
     "cues": {
      "1": "Écran pour le 5.",
      "5": "Attends que l’écran soit posé."
     }
    },
    {
     "moves": {
      "5": {
       "x": 200,
       "y": 268,
       "bend": 26,
       "screen": false
      }
     },
     "dmoves": {},
     "pass": null,
     "note": "5 utilise l’écran et sort en tête de raquette.",
     "cues": {
      "5": "Sors en tête de raquette."
     }
    },
    {
     "moves": {
      "1": {
       "x": 258,
       "y": 131,
       "bend": 0,
       "screen": false
      },
      "3": {
       "x": 80,
       "y": 58,
       "bend": 0,
       "screen": false
      }
     },
     "dmoves": {},
     "pass": 5,
     "note": "4 renverse sur 5. 3 rentre pour préparer sa sortie, 1 se replace côté droit.",
     "cues": {
      "3": "Rentre, puis ressors : appel-contre-appel."
     }
    },
    {
     "moves": {
      "1": {
       "x": 316,
       "y": 182,
       "bend": 0,
       "screen": true
      },
      "3": {
       "x": 50,
       "y": 200,
       "bend": 0,
       "screen": false
      }
     },
     "dmoves": {},
     "pass": 3,
     "note": "5 renverse sur 3 qui sort à 45°. 1 pose un écran pour 4.",
     "cues": {
      "1": "Écran pour le 4.",
      "3": "Sors à 45° pour recevoir."
     }
    },
    {
     "moves": {
      "1": {
       "x": 346,
       "y": 36,
       "bend": -16,
       "screen": false
      },
      "2": {
       "x": 384,
       "y": 138,
       "bend": 0,
       "screen": false
      },
      "4": {
       "x": 118,
       "y": 62,
       "bend": -34,
       "screen": false
      }
     },
     "dmoves": {},
     "pass": null,
     "note": "4 coupe dans la raquette vers le poste bas gauche. 1 va au coin, 2 remonte.",
     "cues": {
      "2": "Remonte pour laisser le coin.",
      "4": "Utilise l’écran de 1 et traverse la raquette."
     }
    },
    {
     "moves": {
      "5": {
       "x": 272,
       "y": 84,
       "bend": 26,
       "screen": false
      }
     },
     "dmoves": {},
     "pass": 4,
     "note": "Passe de 3 à 4, et 5 coupe vers le poste bas droit.",
     "cues": {
      "4": "Demande le ballon au poste bas.",
      "5": "Coupe dès la passe de 3 à 4."
     },
     "sinon": "Soit : passe de 3 à 4, 5 coupe"
    }
   ],
   "options": [
    {
     "id": "osoitecran",
     "parent": "main",
     "at": 6,
     "color": 1,
     "when": "Soit : 5 pose l’écran sur 3, 4 sort à 0°",
     "steps": [
      {
       "moves": {
        "4": {
         "x": 40,
         "y": 22,
         "bend": 0,
         "screen": false
        },
        "5": {
         "x": 88,
         "y": 212,
         "bend": 0,
         "screen": true
        }
       },
       "dmoves": {},
       "pass": null,
       "note": "5 pose un écran pour 3, qui a le ballon. 4 sort à 0° pour libérer l’espace.",
       "cues": {
        "4": "Sors à 0° : laisse la place.",
        "5": "Écran pour le 3."
       }
      },
      {
       "moves": {
        "3": {
         "x": 142,
         "y": 132,
         "bend": 22,
         "screen": false
        },
        "5": {
         "x": 176,
         "y": 66,
         "bend": -18,
         "screen": false
        }
       },
       "dmoves": {},
       "pass": null,
       "note": "3 utilise l’écran et attaque, 5 roule vers le cercle.",
       "cues": {
        "3": "Au ras de l’écran, lis la grande.",
        "5": "Roule, main cible haute."
       }
      }
     ]
    }
   ],
   "swaps": [
    [
     4,
     5
    ],
    [
     1,
     3
    ]
   ]
  },
  {
   "id": "sdefautucla",
   "name": "UCLA Cut",
   "updatedAt": 1795628967662,
   "start": {
    "pos": {
     "1": {
      "x": 204,
      "y": 274
     },
     "2": {
      "x": 354,
      "y": 182
     },
     "3": {
      "x": 46,
      "y": 204
     },
     "4": {
      "x": 18,
      "y": 50
     },
     "5": {
      "x": 196,
      "y": 206
     }
    },
    "ball": 1,
    "def": {
     "1": {
      "x": 203.5614709903465,
      "y": 249.00384644974966
     },
     "2": {
      "x": 327.01606656364703,
      "y": 158.17003280945454
     },
     "3": {
      "x": 71.1274221903605,
      "y": 178.21991749300676
     },
     "4": {
      "x": 53.99130854646918,
      "y": 49.20898222974793
     },
     "5": {
      "x": 196.8997188817673,
      "y": 170.01124472930758
     }
    }
   },
   "steps": [
    {
     "moves": {},
     "dmoves": {},
     "pass": 2,
     "note": "1 passe à 2.",
     "cues": {
      "1": "Passe, puis prépare ta coupe."
     }
    },
    {
     "moves": {
      "5": {
       "x": 204,
       "y": 240,
       "bend": 0,
       "screen": true
      }
     },
     "dmoves": {},
     "pass": null,
     "note": "5 pose un back pick pour 1.",
     "cues": {
      "5": "Back pick : écran dans le dos de la défenseuse."
     }
    },
    {
     "moves": {
      "1": {
       "x": 226,
       "y": 92,
       "bend": 46,
       "screen": false
      }
     },
     "dmoves": {},
     "pass": null,
     "note": "1 utilise le back pick et coupe vers le cercle.",
     "cues": {
      "1": "Coupe côté ballon, au ras de l’écran."
     }
    },
    {
     "moves": {
      "1": {
       "x": 374,
       "y": 34,
       "bend": 0,
       "screen": false
      },
      "5": {
       "x": 176,
       "y": 276,
       "bend": -14,
       "screen": false
      }
     },
     "dmoves": {},
     "pass": null,
     "note": "1 sort côté libre. 5 sort en tête de raquette.",
     "cues": {
      "1": "Sors « côté libre ».",
      "5": "Sors en tête de raquette."
     }
    },
    {
     "moves": {},
     "dmoves": {},
     "pass": 5,
     "note": "2 renverse sur 5.",
     "cues": {
      "5": "Prépare-toi à dribbler."
     }
    },
    {
     "moves": {
      "3": {
       "x": 204,
       "y": 52,
       "bend": 0,
       "screen": false
      },
      "4": {
       "x": 68,
       "y": 62,
       "bend": 0,
       "screen": false
      },
      "5": {
       "x": 136,
       "y": 258,
       "bend": 0,
       "screen": false
      }
     },
     "dmoves": {},
     "pass": null,
     "note": "5 dribble : c’est le signal du back door de 3. 4 rentre avant de remonter.",
     "cues": {
      "3": "Back door dès que 5 dribble.",
      "4": "Rentre, puis remonte.",
      "5": "Dribble vers 3 pour déclencher."
     }
    },
    {
     "moves": {
      "1": {
       "x": 372,
       "y": 108,
       "bend": 0,
       "screen": false
      },
      "2": {
       "x": 284,
       "y": 262,
       "bend": 0,
       "screen": false
      },
      "3": {
       "x": 300,
       "y": 24,
       "bend": 8,
       "screen": false
      },
      "4": {
       "x": 36,
       "y": 226,
       "bend": 0,
       "screen": false
      }
     },
     "dmoves": {},
     "pass": 4,
     "note": "4 remonte et reçoit de 5. 3 sort à l’opposé, 1 et 2 décalent (2 : ligne médiane maximum).",
     "cues": {
      "1": "Décale.",
      "2": "Décale, ligne médiane maximum.",
      "3": "Sortie opposée.",
      "4": "Remonte pour recevoir."
     }
    },
    {
     "moves": {
      "5": {
       "x": 82,
       "y": 222,
       "bend": 0,
       "screen": true
      }
     },
     "dmoves": {},
     "pass": null,
     "note": "5 pose l’écran sur 4 : pick & roll.",
     "cues": {
      "4": "Attends l’écran.",
      "5": "Écran pour le 4."
     }
    },
    {
     "moves": {
      "4": {
       "x": 168,
       "y": 176,
       "bend": 26,
       "screen": false
      },
      "5": {
       "x": 170,
       "y": 66,
       "bend": -20,
       "screen": false
      }
     },
     "dmoves": {},
     "pass": null,
     "note": "4 utilise l’écran, 5 roule vers le cercle.",
     "cues": {
      "4": "Au ras de l’écran, yeux vers le cercle.",
      "5": "Roule vers le cercle, main cible."
     }
    }
   ],
   "options": [],
   "swaps": [
    [
     4,
     5
    ],
    [
     1,
     3
    ]
   ]
  },
  {
   "id": "sdefautstagger",
   "name": "Short",
   "updatedAt": 1795699546502,
   "start": {
    "pos": {
     "1": {
      "x": 140,
      "y": 250
     },
     "2": {
      "x": 332,
      "y": 34
     },
     "3": {
      "x": 24,
      "y": 40
     },
     "4": {
      "x": 272,
      "y": 128
     },
     "5": {
      "x": 272,
      "y": 72
     }
    },
    "ball": 1,
    "def": {
     "1": {
      "x": 147.05415809978876,
      "y": 226.01586246071824
     },
     "2": {
      "x": 296.1478445671627,
      "y": 37.25928685753067
     },
     "3": {
      "x": 59.97909879512875,
      "y": 41.226560186197574
     },
     "4": {
      "x": 248.24715776425657,
      "y": 100.9481518981811
     },
     "5": {
      "x": 238.14005961109896,
      "y": 59.77279930400796
     }
    }
   },
   "steps": [
    {
     "moves": {
      "4": {
       "x": 288,
       "y": 134,
       "bend": 0,
       "screen": true
      },
      "5": {
       "x": 288,
       "y": 76,
       "bend": 0,
       "screen": true
      }
     },
     "dmoves": {},
     "pass": null,
     "note": "5 et 4 posent deux écrans à la suite pour 2.",
     "cues": {
      "2": "Attends que les deux écrans soient posés.",
      "4": "Deuxième écran pour le 2, juste au-dessus du 5.",
      "5": "Premier écran pour le 2."
     }
    },
    {
     "moves": {
      "2": {
       "x": 240,
       "y": 244,
       "bend": -32,
       "screen": false
      }
     },
     "dmoves": {},
     "pass": 2,
     "note": "2 remonte en frôlant les écrans de 5 puis de 4, et reçoit de 1.",
     "cues": {
      "1": "Passe dès que 2 sort des écrans.",
      "2": "Frôle les deux écrans, épaule contre épaule."
     }
    },
    {
     "moves": {
      "5": {
       "x": 254.11367463091867,
       "y": 74.99175777039169,
       "bend": 0,
       "screen": false
      }
     },
     "dmoves": {},
     "pass": null,
     "note": "4 et 5 ouvrent vers le ballon : elles peuvent recevoir.",
     "cues": {
      "4": "Reste en place.",
      "5": "Ouvre vers 2, main cible."
     }
    },
    {
     "moves": {
      "5": {
       "x": 196,
       "y": 60,
       "bend": 0,
       "screen": true
      }
     },
     "dmoves": {},
     "pass": null,
     "note": "5 descend poser un écran dans la zone de non-charge pour 3.",
     "cues": {
      "3": "Attends l’écran.",
      "5": "Écran sous le panier, pour le 3."
     }
    },
    {
     "moves": {
      "3": {
       "x": 300,
       "y": 44,
       "bend": -16,
       "screen": false
      }
     },
     "dmoves": {},
     "pass": null,
     "note": "3 longe la ligne de fond et utilise l’écran de 5.",
     "cues": {
      "3": "Longe la ligne de fond, au ras de l’écran."
     }
    },
    {
     "moves": {
      "3": {
       "x": 356,
       "y": 200,
       "bend": 0,
       "screen": false
      }
     },
     "dmoves": {},
     "pass": 3,
     "note": "3 monte à l’aile et reçoit de 2.",
     "cues": {
      "2": "Passe à 3 dès qu’elle arrive à l’aile.",
      "3": "Monte à l’aile, prête à attaquer."
     }
    },
    {
     "moves": {
      "4": {
       "x": 330,
       "y": 182,
       "bend": 0,
       "screen": true
      }
     },
     "dmoves": {},
     "pass": null,
     "note": "4 pose un écran pour 3.",
     "cues": {
      "3": "Attends l’écran.",
      "4": "Écran pour le 3, côté milieu."
     }
    },
    {
     "moves": {
      "3": {
       "x": 214,
       "y": 102,
       "bend": -64,
       "screen": false
      },
      "4": {
       "x": 249.10413386570625,
       "y": 71.0129354513207,
       "bend": 25.80475686007896,
       "screen": false
      },
      "5": {
       "x": 84,
       "y": 62,
       "bend": 0,
       "screen": false
      }
     },
     "dmoves": {},
     "pass": null,
     "note": "3 attaque le panier au ras de l’écran. 4 ouvre, 5 sort de la raquette côté opposé.",
     "cues": {
      "3": "Au ras de l’écran, attaque le cercle.",
      "4": "Ouvre : reste disponible.",
      "5": "Sors de la raquette, côté opposé."
     }
    }
   ],
   "options": [],
   "fins": {
    "main": [
     {
      "t": "layup",
      "r": 3,
      "when": "Sa défenseuse reste sur l’écran"
     },
     {
      "t": "floater",
      "r": 3,
      "when": "Une aide arrive devant elle"
     },
     {
      "t": "passetir",
      "r": 3,
      "when": "La défenseuse du 4 aide sur 3",
      "to": 4
     },
     {
      "t": "passelay",
      "r": 3,
      "when": "L’aide vient du 5",
      "to": 5
     }
    ]
   },
   "swaps": [
    [
     4,
     5
    ],
    [
     1,
     3
    ]
   ]
  }
 ],
 "deleted": {}
};
