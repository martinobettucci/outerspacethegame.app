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
- Issue retenue : laisser le serveur embarquer son propre décompte quand l’écart ne change pas les effectifs affichés.

### Au téléphone, Flotte et Défense débordent en largeur

- Status: open
- Constat : à 390 px de large, les écrans Flotte et Défense glissent de côté et une partie du titre ou des touches sort de l’image.
- Mesure : vu pendant O1.80 le 27 décembre, avec et sans la plaque des animations ; capture `ship-held` au téléphone en français.
- Issue retenue : chaque bande de l’écran tient dans la largeur, seules les tables longues défilent dans leur cadre.

### Le parcours de la chaîne, en petit format, lit moins de silicium que prévu

- Status: open
- Constat : `channel.play.ts` attend 30 T de silicium dans le tableau de la télévision, l’écran montre 29,885 T.
- Mesure : relevé par la mission `motion-choice`, 27 décembre, avec et sans son travail. Cause non cherchée : un stock qui baisse en cours de partie ou un vrai écart.
- Piste, non prouvée : sans repas de culture, les Vess mangent de la nourriture ordinaire avec 0,1 kg de silicium par personne et par jour (`VESS_EMERGENCY`). La campagne O6.83 voit le même manque sur ordinateur. Dans sa base, le monde visiteur Drarim abrite environ 47 Vess et perd 10,85 kg de silicium par jour, plus que les 4,7 kg que ces Vess mangeraient ; il lui reste 4,3 T de repas de culture.
- Issue retenue : lire le registre du monde pour confirmer la cause. O5.27 supprime ce silicium : si c’est bien lui, l’attente de 30 T redevient juste, donc ne pas la baisser avant.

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

### En français, deux listes du panneau d’hospitalité coupent les noms longs

- Status: open
- Constat : dans la fiche d’un monde, « Vend » et « contre » sont côte à côte dans une colonne étroite. Les noms longs finissent par des points de suspension.
- Mesure : `frenchNames.play.ts`, campagne O6.83 du 27 décembre. Il manque 77 px à « Carburant stellaire gazeux », 70 px au froid et au chaud, 28 px à « Piles à combustible ».
- Issue retenue : une liste sous l’autre, chacune sur toute la largeur (mission `full-names`).

### L’essai du son de la cour technique entend le mauvais côté

- Status: open
- Constat : `workshopEar.play.ts` attend un son plus fort à droite. Il le mesure plus fort à gauche.
- Mesure : campagne O6.83 du 27 décembre, 4,2 dB de trop à gauche ; déjà rouge avant O1.81.
- Issue retenue : `sound-near` (O1.90) le rejoue et dit si le défaut vient du jeu ou du réglage de l’essai.
