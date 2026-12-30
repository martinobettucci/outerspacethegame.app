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

### Les passagers ne consomment rien en vol

- Status: open
- Constat : l’équipage d’une coque puise eau, repas et air pendant le vol. Ses passagers n’en prennent pas, dans tout le jeu.
- Mesure : lu dans le code pendant O3.16, 28 décembre. La table d’échange vérifie ces vivres sans les prendre.
- Issue retenue : à convertir en unité avec un tour d’équilibrage, car la règle change le coût de chaque voyage habité.

### La partie préparée « civil » n’arrive plus au bout

- Status: open
- Constat : la préparation du parcours joué `civil.play.ts` s’arrête avec « Exceeded the civil preparation window ». Le monde n’a pas encore réuni l’uranium et le silicium de sa recherche. Le scénario date d’avant les règles actuelles de naissances et de production ; aucun écran n’est en cause.
- Mesure : 29 décembre, version `f66b95a20c`, arrêt au jour de jeu 1 476, 509 habitants, 0 T d’uranium, 0 T de silicium, 11 bâtiments.
- Issue retenue : dans `server/src/db/civilProof.ts`, revoir l’ordre des productions et la taille de la ville, sans allonger la fenêtre, puis rejouer `civil`.

### Des fentes claires sous le sol des salles

- Status: open
- Constat : dans les halles visitables ordinaires, la coupe du plancher laisse voir par endroits le ciel sous le sol. La station d’eau est touchée aussi.
- Mesure : relevé par la mission `extractor-room`, 29 décembre, dans `cutFrame`, commun à toutes les salles.
- Issue retenue : fermer la coupe dans `cutFrame`, puis étendre l’essai du ciel `extractorSky.test.ts` au dessous du sol de chaque salle. À faire avec le joint de 5 cm de `frame.ts`, en une seule mission.

### Aucun monde de départ ne peut porter un extracteur de cristal Nox

- Status: open
- Constat : un monde toxique naît sans aucune case de construction (`rolls.ts`). Le cristal Nox s’obtient par le treuil d’une coque, mais l’extracteur qui l’accepte n’a pas de terrain. La salle le dessine tout de même.
- Mesure : lu dans le code par la mission `extractor-room`, 29 décembre. Aucun chemin de jeu trouvé.
- Issue retenue : vérifier que la terre artificielle ouvre ce chemin. Sinon, retirer Nox des recettes de l’extracteur.

### L’avertissement de la carte de construction couvre le troisième coût

- Status: open
- Constat : sur la carte ouverte d’une construction à trois coûts et un avertissement, la phrase recouvre la dernière puce de coût. Les deux sont illisibles.
- Mesure : vu sur le terraformeur à 1280×800, « One per planet: this world already has it. » sur « 250 Virid crystal », dans la visite `civil` du 30 décembre.
- Issue retenue : la phrase garde sa propre ligne et les puces se rangent au-dessus, à toutes les tailles, avec un essai de recouvrement sur toutes les cartes.

### La partie préparée des fondateurs arrive sans vivres

- Status: open
- Constat : la carrière `gate founders` laisse 0 T de repas et 0 T d’eau à Ormir au jour 970. La revue du départ demande 9,7 T de chaque et refuse le lancement, à juste titre. La visite `colonyNews` ne peut plus partir.
- Mesure : visite `colonyNews#desk` du 30 décembre, ligne « Founding supplies missing ». Entre les jours 824 et 970 la carrière attend la date de fin et consomme ses réserves.
- Issue retenue : la préparation garde de quoi fonder la colonie, plus la marge de la carrière, ou s’arrête en disant ce qui manque. `landfall` part de la même carrière et se rejoue avec elle.

### Une commande d’équipement annonce « Workshop » quel que soit le bâtiment

- Status: open
- Constat : la bande des travaux en cours écrit « Workshop · cargo netting » pour un filet fabriqué au dépôt (`orderWorks.ts`, mot `item`). Le joueur cherche la commande dans le mauvais bâtiment. Le Codex dit encore de la suivre « sous En fabrication ici », alors qu’elle est dans les travaux en cours.
- Mesure : vu dans la visite `cargoGrades#desk` du 30 décembre, commande passée au dépôt d’Ornev.
- Issue retenue : la bande nomme le bâtiment qui fabrique, et le Codex renvoie aux travaux en cours, dans les deux langues.
