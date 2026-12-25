# SUGGESTIONS — journal des propositions de l'agent

> Demandé par le responsable (2026-07-18) : consigner ici les suggestions
> émises en fin de chunk (« prochain candidat ») et les améliorations
> repérées en cours de route, avec leur état. Ce fichier est MAINTENU à
> chaque itération de la boucle autonome ; le backlog
> ([docs/BACKLOG.md](BACKLOG.md)) reste la source de vérité des tâches.

Statuts : `proposé` · `retenu (chunk X)` · `livré (chunk X)` · `décliné`.

## Prochains chunks proposés (fin de chunk)

| Date | Suggestion | État |
|---|---|---|
| 2026-07-17 | Canal manuel / warehouse public (GB §9, DG §6) | livré (chunk T) |
| 2026-07-18 | Pools AMM du marché L2 (GB §9/§13, DG §11.1–11.2) | livré (chunk U) |
| 2026-07-18 | Routage cells-étoile + double-fee + nudge triade (GB §13, DG §11.2) | livré (chunk V) |
| 2026-07-18 | Survival-out des horloges de mort (équipages en base, strip → derelict, salvage claims — GB §6, DG §8.8/§10.3) avec le lifecycle NPC (liaison/libération warehouse) | livré (chunk AB — salvage claims restent, items P4) |
| 2026-07-19 | Avitaillement UI de survie + chemin stock-planète du survol possédé (restes chunk AB) | livré (chunk AE — auto-trade bounds 3× census restent, P4 politiques de marché) |
| 2026-07-19 | Étoiles & récolte (harvest) — prochaine grosse brique P1 du backlog (GB §22, DG §2.1/§8.8) | livré (chunk AF — restent : dégâts d_safe avec l'usure de coque, junk, attribution L3) |
| 2026-07-19 | Usure de coque & climate shields (ligne 107 — débloque les dégâts d_safe de la récolte et le poison-harvest) | livré (AG, AH, W5, P5 et O2.21) · treuil de Nox, réparation et destruction en combat |
| 2026-07-19 | Réparation d'atelier (« repair 5 %/h ×1/2/4 » — effet workshop déjà écrit dans le catalogue) : rendre l'usure réversible à quai | livré (chunk AH) |
| 2026-07-19 | Junk & salvage (GB §22/§6 — junk collector 30 T/j, claim rig, épaves de supernova/combat, trous noirs comme puits) | livré partiellement (chunk AI — champs/collecte/puits/épaves ; claim rig = chunk AJ proposé) |
| 2026-07-19 | Claim rig & salvage des derelicts (25 steelL + 5 gold, 2 h de proximité — GB §6, DG §8.8) : rendre les épaves de survival-out réclamables | livré (chunk AJ — restent : remorquage/re-crew de proximité P4) |
| 2026-07-19 | Stargates (GB §6 — construction bi-propriétaire, péages hard gates, exits void de gates mortes) — grosse brique P1 de navigation restante | livré (chunk AK, v1 même propriétaire — restent : consentement 50/50, whitelist, endpoints mobiles) |
| 2026-07-19 | Consentement inter-joueurs 50/50 des stargates (canon GB §6) — réutiliser le patron des offres manuelles (proposition épinglée, accepter/décliner) | livré (chunk AL) |
| 2026-07-19 | Auto-trade policies du survol (GB §7 « if food < 20, buy 200 best effort », bornes 3× census — DG §3.5) — dernière mécanique de survol restante | livré (chunk AM — re-borne census et slots AMM restent) |
| 2026-07-19 | Intel des VAISSEAUX L1/L2/L3 (heading/destination/manifest + attributions junk/harvest — DG §9.2, ligne 99) — dernier gros morceau d'intel P1 | livré (COMBAT §2) · attributions O2.27 |
| 2026-07-19 | Panneau vaisseau : regrouper les fittings (rig + 3 boucliers, bientôt scanner/claim) dans une section « Fittings » repliable — la pile de boutons dépasse l'écran sur les coques à quai | retenu (O1.63) |
| 2026-07-19 | Texturation UI (panneaux/cartes/rail/voile) via gpt-image-2 | livré (chunk AA) |
| 2026-07-19 | Textures de sol générées (OPENAI_KEY fournie par le responsable dans .env local) intégrées à la dalle organique du chunk X | livré (chunk Z — genSoil.mjs, 4 climats §16) |
| 2026-07-18 | Preuve E2E du rattrapage hors-ligne (log off / return, zéro dérive — GB §15, DG §1) — backlog ligne « Offline catch-up correctness E2E » | livré (chunk AC) |
| 2026-07-18 | Retool 24 h des industries + montée de niveau depot (restes chunk E/stockage) | livré (chunk Y — retool + overfill §3.3b ; niveaux de dépôt déjà couverts par le levelUp générique) |
| 2026-07-18 | Warehouse : balances véhicules/items S/M/L, tampon libre, blocage d'usine (GB §9, DG §6) — prérequis des enchères P4 | livré (chunk AD — véhicules ; items/blocage d'usine dormants sans usines d'unités, parking allié P4) |
| 2026-07-18 | Gouvernance v1 : masques par intersection déjà actifs → écran preview OBLIGATOIRE, gouverneur temporaire du vaisseau personnel, règle demi-efficacité (GB §11/§21, DG §4.1) | livré (chunk W) |

## Améliorations & dettes repérées en route

| Date | Observation / suggestion | État |
|---|---|---|
| 2026-07-17 | L'univers dev partagé grossit à chaque run E2E (~300 comptes) : la charge du tick worker à ×7200 augmente linéairement — prévoir un reset périodique documenté OU un univers E2E dédié | retenu : bases de preuve séparées (README) |
| 2026-07-17 | Notices mixtes EN/FR : l'UI (i18n EN) affiche les messages d'erreur serveur (FR) verbatim — centraliser des codes d'erreur traduits côté client | livré (O1.49) · détails chiffrés O1.51 |
| 2026-07-17 | Affichage distant de la disponibilité des docks pour un visiteur (aujourd'hui : refus au moment de l'atterrissage) — candidat intel/scan | livré (revue de route) |
| 2026-07-17 | Montée de niveau du seul spaceport = fenêtre bootstrap (port inactif : visiteurs refusés, propriétaire sans limite) — arbitrage possible : geler l'ancien niveau pendant le chantier | proposé |
| 2026-07-18 | Notification de hail hors de l'écran Comms (badge rail) — backlog chunk I « Restent » | livré (indicateur de la passerelle) |
| 2026-07-18 | CI (unit + intégration + E2E + captures) — item backlog non commencé, forte valeur maintenant que la suite est stable (21 specs) | écrit (O6.28), jamais exécuté à distance |
| 2026-07-18 | Compose staging/prod (backlog « reste ») — à faire avec le premier déploiement réel | proposé |
| 2026-07-19 | Retard d'affichage des badges « Active works » après l'éveil d'un chantier/retool (poll UI 4 s, plusieurs éléments FINALIZING persistants) — rafraîchir à la volée sur événement ou raccourcir le poll | proposé |
| 2026-07-18 | Le roll de TAILLE du starter fait varier la franchise de stockage (800/1000/1200) : les E2E sur-dotés doivent poser un depot — envisager un pickEmailByDna filtrant aussi la taille (exposer rollStarterPlanet au helper) | proposé |
