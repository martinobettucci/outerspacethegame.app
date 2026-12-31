<!-- @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.206 | docs/DESIGN_SYSTEM_APP.md §14.115 | docs/MANUAL_PLAN.md §10.94 -->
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

### L’essai du cercle radar échoue par moments au téléphone

- Status: open
- Constat : `tests/radar-ring.spec.ts`, vue « phone », échoue environ une fois sur cinq sur la largeur du cercle pendant le vol.
- Mesure : relevé par la mission `motion-choice`, 27 décembre, avec et sans son travail. Le même fichier a réussi une fois dans la campagne O6.83.
- Issue retenue : trouver ce qui change la largeur mesurée, sans élargir la tolérance.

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

### Une attaque pendant une rencontre verrouille un monde trop tard

- Status: open
- Constat : une attaque née d’une rencontre ouvre la guerre après avoir verrouillé les vaisseaux. La mise à jour des alliances parcourt alors les unités de tous les mondes et prend un verrou de monde en dernier. Deux actions croisées peuvent se bloquer.
- Mesure : mission `inventory-fill`, 31 décembre, lecture seule : `meetingAttack.ts:75`, `combatOrders.ts:221`, `combatOperations.ts:247`, `diplomacyAccess.ts:155`, `combatGround.ts:130`. Aucun blocage observé.
- Issue retenue : passer la liste des joueurs à la mise à jour des unités et prendre les mondes avant les vaisseaux, avec un essai à deux connexions. Rattaché à O6.74.

### Huit pièces de soute demandées ne se montent sur aucune des coques prévues

- Status: open
- Constat : `VARIANTS.md` demande les deux grades de soute sur le Crusader et sur les trois coques civiles. La règle du jeu les réserve aux trois cargos.
- Mesure : mission `inventory-fill`, 31 décembre : 192 pièces essayées sur neuf coques. `VARIANTS.md:111`, `GEAR_CATALOG.md:108`, `items.ts:447`, `gear.ts:324`.
- Issue retenue : le catalogue et le serveur s’accordent, ils font foi. Retirer les huit cas de `VARIANTS.md` et contrôler le registre par la règle de montage.

### Un vaisseau posé au sol est dit « à quai » dans l’expédition et la recherche

- Status: open
- Constat : l’état du serveur couvre le quai et le sol. L’expédition et la recherche de la flotte affichent toujours le quai.
- Mesure : mission `inventory-fill`, 31 décembre : `ExpeditionDesk.tsx:551`, `fleetIndex.ts:18`, comparés à `whereabouts.ts:30`.
- Issue retenue : lire partout la position donnée par `whereabouts.ts`. Rattaché à O1.57.

### Un ancien catalogue d’articles sert encore deux textes

- Status: open
- Constat : `recipes.ts` garde huit articles. Le niveau du collecteur affiché vient de lui, alors que le serveur lit le catalogue d’équipement. Les deux valeurs sont égales aujourd’hui.
- Mesure : mission `inventory-fill`, 31 décembre : `recipes.ts:178`, `DebrisWatch.tsx:62`, `codex/facts.ts:229`, `debris-field.spec.ts:84`.
- Issue retenue : lire le catalogue d’équipement aux trois endroits, puis retirer l’ancien.

### Des pourcentages français gardent une espace ordinaire

- Status: open
- Constat : le schéma de population du Codex écrit ses pourcentages avec une espace qui peut couper la ligne.
- Mesure : mission `inventory-fill`, 31 décembre : `codex/diagrams.tsx:123`. À vérifier aussi : `ConditionRack.tsx:564`, `PassageDesk.tsx:141` et `:233`, `FleetOrders.tsx:268`, `VehicleReadout.tsx:93`.
- Issue retenue : passer par le format commun des pourcentages, comme O1.101.

### Le contrôle des inventaires accepte un fichier vide

- Status: open
- Constat : un inventaire sans aucune ligne passe avec un total nul. Une ligne imbriquée du backlog échappe au contrôle, et rien ne l’appelle avant un commit.
- Mesure : mission `inventory-fill`, 31 décembre : `scripts/inventory.mjs:89` et `:189`.
- Issue retenue : refuser un tableau vide ou sans en-tête, lire les lignes imbriquées et appeler le contrôle dans la garde locale et l’intégration continue. Rattaché à O6.97.
