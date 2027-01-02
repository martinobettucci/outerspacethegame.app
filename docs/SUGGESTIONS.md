# SUGGESTIONS — journal des propositions de l'agent

> Demandé par le responsable (2026-07-18) : consigner ici les suggestions
> émises en fin de chunk et les améliorations repérées en cours de route,
> avec leur état. Une suggestion livrée ou déclinée quitte ce fichier : son
> résultat vit dans le backlog, [docs/BACKLOG.md](BACKLOG.md), source de vérité
> des tâches.

Statuts : `proposé` · `retenu (unité X)`.

## Prochains chunks proposés (fin de chunk)

| Date | Suggestion | État |
|---|---|---|
| 2026-07-19 | Panneau vaisseau : regrouper les fittings dans une section « Fittings » repliable — la pile de boutons dépasse l'écran sur les coques à quai | retenu (O1.63) |

## Améliorations & dettes repérées en route

| Date | Observation / suggestion | État |
|---|---|---|
| 2026-07-17 | L'univers dev partagé grossit à chaque run E2E (~300 comptes) : la charge du tick worker à ×7200 augmente linéairement — prévoir un reset périodique documenté OU un univers E2E dédié | retenu : bases de preuve séparées (README) |
| 2026-07-17 | Montée de niveau du seul spaceport = fenêtre bootstrap (port inactif : visiteurs refusés, propriétaire sans limite) — arbitrage possible : geler l'ancien niveau pendant le chantier | proposé |
| 2026-07-18 | CI (unit + intégration + E2E + captures) — item backlog non commencé, forte valeur maintenant que la suite est stable (21 specs) | écrit (O6.28), jamais exécuté à distance |
| 2026-07-18 | Compose staging/prod (backlog « reste ») — à faire avec le premier déploiement réel | proposé |
| 2026-07-19 | Retard d'affichage des badges « Active works » après l'éveil d'un chantier/retool (poll UI 4 s, plusieurs éléments FINALIZING persistants) — rafraîchir à la volée sur événement ou raccourcir le poll | proposé |
| 2026-07-18 | Le roll de TAILLE du starter fait varier la franchise de stockage (800/1000/1200) : les E2E sur-dotés doivent poser un depot — envisager un pickEmailByDna filtrant aussi la taille (exposer rollStarterPlanet au helper) | proposé |
