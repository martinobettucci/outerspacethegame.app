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
- Constat : la navette fait son plein (60 u) avant la sortie du Crusader, qui prend alors tout le gaz restant d’Ormir comme premier plein. Ormir n’en produit pas. Il n’en reste plus pour la sonde.
- Mesure : 27 décembre. Dotation de départ : 150 u. Gaz d’Ormir 0,00 T, navette 59,9 T, Northlight 83,9 T. Même arrêt et mêmes chiffres sans O2.52, donc le carburant débité en route n’y est pour rien.
- Issue retenue : la navette fait son plein après la livraison du gaz ; elle n’en a pas besoin entre Ormir et son orbite. La réserve de la carrière `carrier` ne change pas. Corrigé, à rejouer (O6.83).

### Le rapport sur les rampes de sondes porte l’étiquette « Garnison »

- Status: open
- Constat : le message qui annonce les rampes retirées (migration 137) a le type `ground`, écrit « Garnison » en français et « Ground » en anglais. Il ne parle pas de combat.
- Mesure : capture du parcours `onePad`, écran Défense, onglet Rapports, 27 décembre.
- Issue retenue : une étiquette « Colonie » pour les rapports qui parlent d’un monde sans combat.

### Au téléphone, l’en-tête de la colonie couvre le ponton de la rampe

- Status: open
- Constat : au premier cadrage, l’en-tête passe devant le ponton de la rampe de sondes. Il faut dézoomer pour l’ouvrir.
- Mesure : parcours `onePad`, vue téléphone, 27 décembre.
- Issue retenue : le premier cadrage laisse libres les pontons autour de l’île, à toutes les tailles.

### Les cinq sons de la Bourse ne se jouent plus

- Status: open
- Constat : `audioManager.exchange` ne joue que si le canal réglé est le 4. Depuis O1.55, la Bourse est une station de la passerelle et le canal 4 n’existe plus : seul `Relay.tsx`, la télévision, règle un canal. Le téléscripteur, la cloche, le défilant, le chargement et la livraison restent muets.
- Mesure : `earMarket.play.ts`, 27 décembre, version c03d25f1. Un ordre signé donne −140 dB, un silence complet, alors que l’essai demande plus de −58 dB. Aucun son non plus à l’ouverture de la Bourse.
- Issue retenue : la Bourse ouvre et ferme elle-même ses sons, sans numéro de canal. Le défilant se joue à son ouverture. Correction du client par la session du jeu, preuve par `earMarket` (O6.83).
