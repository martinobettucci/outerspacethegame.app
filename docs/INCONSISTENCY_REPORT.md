# INCONSISTENCY REPORT

Audit date: 2026-07-21  
Audit started from commit `62e9c61`. The branch advanced concurrently through
W8a (`e594787`) and W8b (`f38b188`); the final traceability sweep includes every
code file present in the W8b worktree.

This report records inconsistencies found while retrospectively linking code to
specifications. In accordance with the owner's instruction, none of the
underlying behavior or documents listed below has been corrected as part of
this audit.

Outcomes and targeted checks are recorded in JOURNAL.md.

### La configuration annonce encore la vitesse 1 en production
- Status: open
- Constat : la valeur de production de `TIME_SCALE` est 4 (O6.54). Un commentaire dit encore qu’elle vaut toujours 1. Le serveur refuse maintenant une autre valeur sur un environnement déployé.
- Mesure : `game/.env.example`, commentaire de `TIME_SCALE`.
- Arbitrage (cas 4) : ce fichier est fermé aux agents, le responsable le modifie.

### La carrière « porte, ravitaillement » n’a pas rejoué ses preuves

- Status: open
- Constat : la préparation `gate supply` tient de nouveau dans ses 920 jours, avec une ville plus grande (O6.83). Les preuves qui en partent, `repeatExport`, `storage` et le convoi de `landfall`, ouvrent le registre local, qui ne s’ouvre qu’avec une base sur le port 55432. Elles n’ont pas été rejouées.
- Mesure : deux préparations de suite au jour 920, TIME_SCALE=3600, 26 décembre. `server/src/api/registry.ts` (`localRegistry`).
- Issue retenue : les rejouer sur la pile de développement, port 55432.

### La mise en service d’un habitat est refusée dès qu’un habitant de plus est compté

- Status: open
- Constat : « Commission world » répond « The population has changed. Check the passenger list again. » quand la répartition des 200 000 passagers bouge entre la revue et la confirmation, même d’une unité que l’écran arrondi ne montre pas.
- Mesure : `server/src/services/orbitalWorlds.ts`, `launchHabitat`, égalité exacte des trois effectifs calculés par `habitatManifest` (`shared/src/orbitals.ts`). Vu une fois sur trois passages de `orbital.play.ts` à TIME_SCALE=3600, 26 décembre. Fréquence à vitesse réelle non mesurée.
- Issue retenue (27 décembre) : la revue reste valable tant qu’aucune classe d’âge ne bouge de plus de 2 unités sur les 200 embarquées, et le serveur embarque son propre décompte. L’écran, qui a la même égalité stricte, suit la même règle partagée. Mission `cabin-drift`.

### Au téléphone, Flotte et Défense débordent en largeur

- Status: open
- Constat : à 390 px de large, les écrans Flotte et Défense glissent de côté et une partie du titre ou des touches sort de l’image.
- Mesure : vu pendant O1.80 le 27 décembre, avec et sans la plaque des animations ; capture `ship-held` au téléphone en français.
- Issue retenue : chaque bande de l’écran tient dans la largeur, seules les tables longues défilent dans leur cadre.

### L’essai du cercle radar échoue par moments au téléphone

- Status: open
- Constat : `tests/radar-ring.spec.ts`, vue « phone », échoue environ une fois sur cinq sur la largeur du cercle pendant le vol.
- Mesure : relevé par la mission `motion-choice`, 27 décembre, avec et sans son travail. Le même fichier a réussi une fois dans la campagne O6.83.
- Issue retenue : trouver ce qui change la largeur mesurée, sans élargir la tolérance.

### La phrase « Premiers pas » recouvre l’étiquette du chantier

- Status: open
- Constat : à 1152 et au téléphone, la phrase d’aide « Premiers pas » couvre l’étiquette de la parcelle en construction.
- Mesure : captures de la mission `build-stages`, 27 décembre. L’aide était déjà à cette place avant elle.
- Issue retenue : l’aide laisse libre la parcelle choisie, sur les trois tailles d’écran.

### Au téléphone, l’étape du chantier est sous le bord de l’écran

- Status: open
- Constat : la fiche d’un bâtiment en travaux s’ouvre très bas au téléphone. Il faut la faire défiler pour lire le nom de l’étape.
- Mesure : captures de la mission `build-stages` en français, 27 décembre.
- Issue retenue : le nom de l’étape se lit dès l’ouverture de la fiche, sans défiler.

### Un bâtiment ancien ne rend que ses derniers niveaux à la démolition

- Status: open
- Constat : un bâtiment posé avant l’enregistrement des paiements (`investedPaid`), puis amélioré, ne garde que le prix du niveau payé ensuite. Sa démolition rend la moitié de ce niveau et rien de la construction. DESIGN_GUIDE §6 promet la moitié de tout ce que le propriétaire a payé.
- Mesure : lecture de `demolitionAccount.ts` et de la montée de niveau par la mission `purpose-output`, 27 décembre. La fenêtre annonce bien le montant réellement rendu.
- Issue retenue : à la montée de niveau, partir du prix du catalogue quand aucun paiement n’est enregistré, sauf pour une ruine héritée.

### Le char combiné tire moins fort que le char antiaérien

- Status: open
- Constat : `units.ts` décrit `tank_combined` comme le généraliste de prix. Contre toute cible aérienne, il tire moins fort que `tank_antiair`.
- Mesure : lecture de `groundFire` (`combat.ts`) par la mission `purpose-output`, 27 décembre. Son attaque de base ne reçoit pas la spécialité des chars.
- Issue retenue : décider dans un tour d’équilibrage si la spécialité lui revient, puis accorder la description.

### La glace des globes brûle en blanc, avec des bords droits

- Status: open
- Constat : sur la carte, la glace au sol d’un monde chaud ou froid sort en blanc pur, sans relief, et ses limites sont nettes et droites. On la prend pour des nuages.
- Mesure : mission `world-sky`, 27 décembre, même monde chaud et même cadrage : 7,67 % du disque en blanc brûlé à midi avant la météo, 7,80 % après. Le défaut est donc antérieur.
- Issue retenue : dans `globeShader.ts`, élargir le seuil de `ice` et assombrir `cSnow` sous l’étoile, puis comparer les quatre climats sur la vraie carte. À confier à Opus, avec un prochain travail d’image.

### Une analyse à graine fixe a donné une fois deux résultats

- Status: open
- Constat : `pairedCampaigns.test.ts`, « gives the same report for any input order », a échoué une fois pendant la suite complète du serveur. La borne basse de l’intervalle valait −3 au lieu de 0. Le calcul est pur et sa graine est fixe. L’outil sert aux études d’équilibrage, pas au jeu.
- Mesure : 27 décembre, 1 échec, puis 55 reprises du fichier sans échec, dont 12 en même temps. Cause inconnue.
- Issue retenue : garder l’essai tel quel. Au prochain échec, relever les entrées et la version de Node, puis chercher la cause.

### Sur la fiche d’un objet, la touche « Install in cargo bay » passe sous le bord

- Status: open
- Constat : depuis O1.85, dans la coque ouverte, la fiche d’un objet est plus haute que la fenêtre. Le joueur doit faire défiler pour trouver la touche qui installe.
- Mesure : relevé de la campagne du navigateur, 1440 × 900, 27 décembre.
- Issue retenue : les touches de la fiche restent visibles en bas, et seul le texte au-dessus défile, comme dans la fenêtre de confirmation (O1.88).

### Une épave ne solde pas un convertisseur en marche

- Status: open
- Constat : un vaisseau perdu avec un convertisseur en marche laisse l’échéance de ce convertisseur dans la file, et ce qu’il avait déjà transformé n’est pas compté dans l’épave.
- Mesure : lu dans `server/src/sim/guestLedger.ts`, `leaveWreck`, pendant O2.52, 27 décembre. Aucun essai ne le couvre.
- Issue retenue : `leaveWreck` solde les convertisseurs à l’instant de la perte, puis retire leurs échéances.

### L’avance de l’écope est acquise même si l’étoile disparaît

- Status: open
- Constat : la collecte d’une écope est calculée au départ. Si l’étoile disparaît avant le passage du vaisseau, le carburant est tout de même recueilli.
- Mesure : lu dans `server/src/services/ships.ts`, `dispatchFlight`, pendant O2.52, 27 décembre.
- Issue retenue : la disparition d’une étoile retire des trajets en cours la part qu’ils n’avaient pas encore recueillie, sans laisser un vaisseau sous ce que son trajet doit brûler.

### Les parcours `navigation` et `backup` attendent un focus que la feuille de route prend

- Status: open
- Constat : `navigation.play.ts:76` et `backup.play.ts:78` attendent le focus sur « Adjust course ». La feuille de route le prend elle-même, déjà avant O2.52.
- Mesure : deux échecs sur la version 61de7ee4, 27 décembre (`client/src/components/CourseReview.tsx:161`).
- Issue retenue : accorder les deux parcours au focus réel, puis les rejouer (O6.83).

### Le parcours `crusaderBuild` manque de gaz avant la sonde

- Status: open
- Constat : la navette livre l’acier, le minerai et le silicium avant le gaz de la sonde. Chaque départ refait son plein sur Ormir, qui n’en produit pas. À la dernière livraison, il n’en reste plus.
- Mesure : `crusaderBuild.play.ts:247`, 27 décembre. Gaz d’Ormir 0,00 T, navette 59,9 T, Northlight 83,9 T. Même arrêt et mêmes chiffres sans O2.52, donc le carburant débité en route n’y est pour rien.
- Issue retenue : le parcours livre tout le gaz en premier, puis les autres matériaux. Si la réserve de la carrière `carrier` ne suffit pas, elle est relevée (O6.83).

### Le journal d’un combat garde le nom anglais du premier cargo

- Status: open
- Constat : en français, la fiche du combat nomme le vaisseau « Premier cargo », et la ligne du dernier tir « First hauler ».
- Mesure : `battles.play.ts:96`, deux vues sur deux, 27 décembre. La ligne vient de `client/src/combat/fleet/EngagementWatch.tsx`, bloc `fw-log`.
- Issue retenue : la ligne du tir emploie le même nom que la fiche. Le parcours attend déjà le nom français (O1.48).

### Le parcours `homeReserve` attend une alerte que sa carrière ne déclenche pas

- Status: open
- Constat : le parcours attend l’alerte sur la nourriture, qui commence sous 14 jours de réserve. La carrière laisse environ 93 jours. Plus loin, la flotte et le vaisseau seul n’annoncent pas les mêmes repas de culture.
- Mesure : `homeReserve.play.ts:228`, 27 décembre. Réserve de 11,13 T sur Nuvon ; repas de culture 2,26 T avec la flotte, 1,40 T pour le vaisseau seul, cause non cherchée.
- Issue retenue : traité avec les trois nourritures (O5.27), qui changent ces réserves.

### Un essai de base figé bloque tous ceux qui suivent

- Status: open
- Constat : l’essai aux 100 000 mondes de `spawn-full-sky.test.ts` a dépassé ses 60 secondes. Sa requête a gardé ses verrous, et les 18 fichiers suivants n’ont pas pu vider leur base.
- Mesure : part 4 de la suite de base à ×3600, 27 décembre, pendant une campagne du navigateur. Les trois inscriptions avaient réussi, la dernière en plus de 10 secondes. Rejoué sept fois ensuite, le fichier passe à chaque fois.
- Issue retenue : `createTestPool` borne la durée d’une requête, pour qu’un essai figé échoue seul ; puis mesurer cette inscription sur une machine chargée.
