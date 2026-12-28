<!-- @spec docs/BACKLOG.md#O6-90 | docs/DAT.md §14.171 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.172 | docs/MANUAL_PLAN.md §10.150 -->
<!-- @spec docs/BACKLOG.md#O1-90 | docs/BACKLOG.md#O1-91 | docs/AUDIO_PLAN.md §15 | docs/ASSET_PIPELINE.md §10.18 | docs/MOVEMENTS.md §§01–03 | docs/DAT.md §14.170 -->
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

- Status: fixed, visit pending
- Constat : à 390 px de large, les écrans Flotte et Défense glissent de côté et une partie du titre ou des touches sort de l’image.
- Mesure : vu pendant O1.80 le 27 décembre, avec et sans la plaque des animations ; capture `ship-held` au téléphone en français.
- Issue retenue : chaque bande de l’écran tient dans la largeur, seules les tables longues défilent dans leur cadre.
- Preuve O6.90 — Les règles de largeur, de retour à la ligne et de défilement des tables passent dans `styles/phoneFit.test.ts`. À mesurer dans les six vues de `phoneFit`.

### L’essai du cercle radar échoue par moments au téléphone

- Status: open
- Constat : `tests/radar-ring.spec.ts`, vue « phone », échoue environ une fois sur cinq sur la largeur du cercle pendant le vol.
- Mesure : relevé par la mission `motion-choice`, 27 décembre, avec et sans son travail. Le même fichier a réussi une fois dans la campagne O6.83.
- Issue retenue : trouver ce qui change la largeur mesurée, sans élargir la tolérance.

### La phrase « Premiers pas » recouvre l’étiquette du chantier

- Status: fixed, visit pending
- Constat : à 1152 et au téléphone, la phrase d’aide « Premiers pas » couvre l’étiquette de la parcelle en construction.
- Mesure : captures de la mission `build-stages`, 27 décembre. L’aide était déjà à cette place avant elle.
- Issue retenue : l’aide laisse libre la parcelle choisie, sur les trois tailles d’écran.
- Preuve O6.90 — La ligne d’aide séparée de la scène est vérifiée dans `styles/phoneFit.test.ts`. Le retour à la carte après le choix de la recette passe dans `useSurfaceOpening.test.tsx`. `phoneFit` mesure la note, la parcelle et son étiquette ensemble. Images à contrôler.

### Au téléphone, l’étape du chantier est sous le bord de l’écran

- Status: fixed, visit pending
- Constat : la fiche d’un bâtiment en travaux s’ouvre très bas au téléphone. Il faut la faire défiler pour lire le nom de l’étape.
- Mesure : captures de la mission `build-stages` en français, 27 décembre.
- Issue retenue : le nom de l’étape se lit dès l’ouverture de la fiche, sans défiler.
- Preuve O6.90 — Dans `buildingOpening.test.tsx`, la fiche montée donne le nom et la part bâtie avant le compte, puis avance avec l’horloge en français et en anglais à ×1 et ×3600. `siteStage.test.tsx` couvre la démolition. Hauteur à contrôler dans `phoneFit` et `buildStages`.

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

### Au téléphone, l’en-tête de la colonie couvre le ponton de la rampe

- Status: fixed, visit pending
- Constat : au premier cadrage, l’en-tête passe devant le ponton de la rampe de sondes. Il faut dézoomer pour l’ouvrir.
- Mesure : parcours `onePad`, vue téléphone, 27 décembre.
- Issue retenue : le premier cadrage laisse libres les pontons autour de l’île, à toutes les tailles.
- Preuve O6.90 — Les projections et les pointages passent dans `signPlace.test.ts` sur sols naturels et artificiels. À visiter dans `onePad` et `phoneFit` et à vérifier après redimensionnement dans `tests/phoneFit.spec.ts`.

### Au téléphone, les munitions d’un combat sont sous le bord de l’écran

- Status: fixed, visit pending
- Constat : la ligne des munitions de la veille de combat demande de défiler, et la molette au-dessus de la carte agit sur la carte.
- Mesure : `garrisonAmmo.play.ts`, vue téléphone, 27 décembre.
- Issue retenue : l’état du tir remonte dans la première partie visible de la veille.
- Preuve O6.90 — Dans `Ammo.test.tsx`, changer de pièce actualise la lecture au-dessus de la carte en anglais et en français à ×1 et ×3600. Visibilité et molette à contrôler dans `garrisonAmmo`.

### Curseur des machines au maximum, le son touche la pleine échelle

- Status: fixed, visit pending
- Constat : dans la vue rapprochée d’un chantier, curseur des machines au maximum, le limiteur laisse passer des crêtes jusqu’à la pleine échelle.
- Mesure : prise de `fasterWorks.play.ts`, 28 décembre. Crêtes de −0,1 à −1,9 dB, un échantillon à 0 dB en 22 s. La règle du limiteur est antérieure à cette livraison.
- Issue retenue : baisser la sortie du limiteur général de 1 à 2 dB, puis reprendre les prises de son des pièces et des chantiers.
- Preuve O1.90 — Sortie baissée de 1,5 dB après le limiteur, éprouvée sur un signal de quatre bus. Les prises de son des pièces et des chantiers restent à mesurer.

### Pied de la Flotte, noms de moteur bruts

- Status: resolved
- Constat : sans équipement, le pied de la fiche peut montrer `cold_engine`, `hot_engine` ou `gas_engine` dans les deux langues.
- Mesure : lecture du code pendant O1.70, 28 décembre.
- Issue retenue : passer par les noms du catalogue, avec un essai dans les deux langues.
- Preuve O6.90 — Les trois noms du catalogue sont vérifiés dans `names.test.ts`. `FleetScreen.test.tsx` monte les trois fiches sans équipement et change la langue de chacune. Les six lectures passent.

### Relevé des ressources étroit, en-tête coupé et décimales

- Status: fixed, visit pending
- Constat : dans le panneau étroit des ponts, l’en-tête français « Consommé » est coupé. Le compte d’un travail affiche jusqu’à six décimales, par exemple « 0,329947 T pris sur 15 T ».
- Mesure : `crusaderDeck.play.ts`, vues françaises, 28 décembre.
- Issue retenue : en-tête sur deux lignes ou libellé court, et trois décimales au plus, sous le kilo affiché « moins de 1 kg ».
- Preuve O6.90 — Le retour des titres et la précision des comptes passent dans `styles/phoneFit.test.ts`, `WorksAccount.test.tsx` et `OrderAccount.test.tsx`, y compris les restes sous le kilo. Largeur des mots et comptes à contrôler dans `crusaderDeck`.
