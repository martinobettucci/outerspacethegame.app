<!-- @spec docs/BACKLOG.md#O6-74 | docs/DAT.md §§14.134, 14.231 -->
<!-- @spec docs/BACKLOG.md#O4-27 | docs/COMBAT.md §32 | docs/DAT.md §14.224 | docs/SCHEMA.md §173 | docs/BALANCE_LOG.md Round 92 -->
<!-- @spec docs/BACKLOG.md#O4-24 | docs/DAT.md §14.222 | docs/SCHEMA.md §172 -->
<!-- @spec docs/BACKLOG.md#O3-18 | docs/EXCHANGE.md §14 | docs/DAT.md §14.225 | docs/SCHEMA.md §174 | docs/BALANCE_LOG.md Round 93 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.236 | docs/MANUAL_PLAN.md §10.213 -->
<!-- @spec docs/BACKLOG.md#O1-115 | docs/DAT.md §14.196 -->
<!-- @spec docs/BACKLOG.md#O3-17 | docs/EXCHANGE.md §13.3 | docs/COMBAT.md §31 | docs/DAT.md §14.189 | docs/SCHEMA.md §166 | docs/BALANCE_LOG.md Round 85 -->
<!-- @spec docs/BACKLOG.md#O5-45 | docs/DAT.md §14.192 | docs/SCHEMA.md §171 -->
<!-- @spec docs/BACKLOG.md#O5-46 | docs/DAT.md §14.194 | docs/SCHEMA.md §170 -->
<!-- @spec docs/BACKLOG.md#O3-16 | docs/EXCHANGE.md §13.2 | docs/DAT.md §14.186 | docs/SCHEMA.md §165 -->
<!-- @spec docs/BACKLOG.md#O5-44 | docs/GAME_BOOK.md §10 | docs/DESIGN_GUIDE.md §3.2-v2 n | docs/DAT.md §14.191 | docs/SCHEMA.md §167 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.193 | docs/MANUAL_PLAN.md §10.171 -->
<!-- @spec docs/BACKLOG.md#O3-15 | docs/EXCHANGE.md §13.1 | docs/GAME_BOOK.md §§4–5, 13, 21 | docs/DAT.md §14.182 | docs/SCHEMA.md §161 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.182 | docs/MANUAL_PLAN.md §10.159 -->
<!-- @spec docs/BACKLOG.md#O5-51 | docs/DAT.md §14.229 | docs/SCHEMA.md §175 | docs/DESIGN_SYSTEM_APP.md §14.240 | docs/MANUAL_PLAN.md §10.215 -->
<!-- @spec docs/BACKLOG.md#O5-40 | docs/DESIGN_GUIDE.md §6.4 | docs/DAT.md §14.183 | docs/SCHEMA.md §162 | docs/DESIGN_SYSTEM_APP.md §14.183 | docs/MANUAL_PLAN.md §10.160 -->
<!-- @spec docs/BACKLOG.md#O2-55 | docs/GAME_BOOK.md §4 | docs/DESIGN_GUIDE.md §9.2 | docs/DAT.md §14.177 | docs/SCHEMA.md §158 -->
<!-- @spec docs/BACKLOG.md#O3-14 | docs/EXCHANGE.md §13 | docs/DAT.md §14.179 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.179 | docs/MANUAL_PLAN.md §10.156 | docs/SCHEMA.md §160 -->
<!-- @spec docs/BACKLOG.md#O5-38 | docs/SCHEMA.md §156 | docs/DAT.md §14.173 -->
<!-- @spec docs/BACKLOG.md#O6-91 | docs/DAT.md §14.174 | docs/SCHEMA.md §157 | docs/DESIGN_SYSTEM_APP.md §14.175 -->
<!-- @spec docs/BACKLOG.md#O4-23 | docs/COMBAT.md §29 | docs/DAT.md §14.166 | docs/SCHEMA.md §155 | docs/MANUAL_PLAN.md §10.146 -->
<!-- @spec docs/BACKLOG.md#O3-9 | docs/EXCHANGE.md §§11.4, 11.7, 12 | docs/DESIGN_GUIDE.md §3.5 | docs/DAT.md §14.162 | docs/MANUAL_PLAN.md §10.142 | docs/SCHEMA.md §152 -->
<!-- @spec docs/BACKLOG.md#O2-47 | docs/FLIGHT.md §29 | docs/DAT.md §14.163 | docs/SCHEMA.md §153 | docs/DESIGN_SYSTEM_APP.md §14.165 | docs/MANUAL_PLAN.md §10.143 -->
<!-- @spec docs/BACKLOG.md#O5-29 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.164 -->
<!-- @spec docs/BACKLOG.md#O2-53 | docs/DAT.md §14.160 | docs/DESIGN_SYSTEM_APP.md §14.151 | docs/MANUAL_PLAN.md §10.141 -->
<!-- @spec docs/BACKLOG.md#O1-103 | docs/GAME_BOOK.md §4 | docs/DAT.md §14.156 | docs/MANUAL_PLAN.md §10.137 -->
<!-- @spec docs/BACKLOG.md#O2-51 | docs/GAME_BOOK.md §12 -->
# PROD_MIGRATIONS — contrat de déploiement (ATG)

> Document requis par CLAUDE.md §12. Décrit ce qu'un humain doit appliquer
> pour amener la production au niveau du code. Mis à jour dans le même
> chunk que toute modification de schéma, service ou variable.

<!-- @spec docs/BACKLOG.md#O1-128 | docs/DAT.md §§14.228, 14.240 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.239, 14.244 | docs/MANUAL_PLAN.md §10.218 -->

## O1.128 — Installation sur téléphone

Servir le jeu en HTTPS avec un certificat reconnu par le téléphone pour permettre
l’installation sur Android. En HTTP sur le réseau local, seul le plein écran est
à essayer sur Android. Servir `/manifest.webmanifest` en `application/manifest+json`
et les quatre icônes en `image/png`, sans renvoi vers la page du jeu.
Autoriser le plein écran et le cadre de même origine de la version ordinateur.
Aucune migration de données.

## Baseline de production

**Le jeu n'a JAMAIS été déployé.** Il n'existe aucune base de production,
aucun service déployé, aucun secret provisionné.

## Migrations en attente (ordre d'application)

| # | Fichier | Objectif | Dépendances | Retour arrière |
|---|---|---|---|---|
| 1 | `game/packages/server/migrations/001_baseline.sql` | Schéma fondateur : joueurs/sessions, corps célestes, gisements, stock, bâtiments, unlocks, NPC, vaisseaux, file d'événements | PostgreSQL ≥ 16, extension `pgcrypto` | DROP des tables (aucune donnée réelle n'existe) |
| 2 | `game/packages/server/migrations/002_ship_missions.sql` | Missions de vol (segments, statut `idle`, colonnes mission, index transit) | 001 | DROP des colonnes/index ajoutés |
| 3 | `game/packages/server/migrations/003_pings_channels.sql` | Protocole de contact (GB §5) : `pings`, `channels` (paire canonique unique), `messages` | 001 | DROP des trois tables |
| 4 | `game/packages/server/migrations/004_landing_cargo.sql` | Atterrissage & fret (GB §9, DG §7) : `ships.hover_body_id`, `buildings.config` (politique d'atterrissage) | 001, 002 | DROP des deux colonnes |
| 5 | `game/packages/server/migrations/005_market_trades.sql` | Marché L1 taux fixe (GB §9/§13) : journal `trades` (limites quotidienne/absolue des slots) | 001, 004 | DROP de la table |
| 6 | `game/packages/server/migrations/006_innate_trading.sql` | Hospitalité du monde marchand (GB §9) : `bodies.config` (offres innées), `trades.market_building_id` nullable | 001, 005 | DROP colonne + restauration NOT NULL |
| 7 | `game/packages/server/migrations/007_colonization.sql` | Colonisation (GB §19/§12) : `ships.settlers`/`settlers_origin_body_id`/`colony_kit`, statut `colonizing`, table `settler_routes` (péage déterministe par route) | 001, 002 | DROP colonnes/table + restauration de la contrainte de statut |
| 8 | `game/packages/server/migrations/008_hover_drain.sql` | Drains de loitering (GB §7/§13) : réservoir paresseux (`ships.fuel_rate_u_per_day`, `ships.fuel_as_of`), index `ships_hover` | 001, 004 | DROP des 2 colonnes + DROP INDEX |
| 9 | `game/packages/server/migrations/009_census.sql` | Census global (GB §13, DG §11.5) : table `census_snapshots` + amorçage du premier `census_run` | 001 | DROP TABLE + DELETE FROM events WHERE kind='census_run' |
| 10 | `game/packages/server/migrations/010_pods.sql` | Pods de recrutement (GB §12/§13, DG §11.4) : journal `pod_openings` (cap quotidien + impact de prix) | 001, 009 | DROP TABLE |
| 11 | `game/packages/server/migrations/011_docks.sql` | Docks de spaceport (GB §9/§14, DG §5.1/§8.6) : `ships.docked_at` (garde d'éviction de séjour + affichage), backfill `now()` pour les coques déjà à quai | 001 | ALTER TABLE ships DROP COLUMN docked_at |
| 12 | `game/packages/server/migrations/012_manual_offers.sql` | Canal manuel (GB §9, DG §6) : table `manual_offers` (offres épinglées au vaisseau à quai, TTL 48 h) | 001 | DROP TABLE manual_offers |
| 13 | `game/packages/server/migrations/013_retool.sql` | Retool des industries (DG §5.1) : statut de bâtiment `retooling` (contrainte CHECK élargie) | 001 | Recréer la contrainte sans `retooling` (aucun bâtiment dans cet état) |
| 14 | `game/packages/server/migrations/014_survival.sql` | Horloges de survie (GB §6, DG §3.5) : owner_id nullable (derelict), réservoir de survie paresseux, politique flee_armed | 001, 008 | Re-NOT NULL owner_id (après réattribution des épaves), DROP des 3 colonnes |
| 15 | `game/packages/server/migrations/015_harvest.sql` | Récolte stellaire (GB §22, DG §8.8) : rig + lien harvesting_star_id sur ships, ledger paresseux du stock d'étoile + stock initial caché sur bodies | 001 | DROP des 2 colonnes ships et 3 colonnes bodies + index ships_harvesting |
| 16 | `game/packages/server/migrations/016_wear.sql` | Usure de coque (GB §27) : HP paresseux + 3 boucliers sur ships | 001 | DROP des 6 colonnes |
| 17 | `game/packages/server/migrations/017_junk.sql` | Champs de junk (GB §22, DG §10.4) : table junk_fields + collecteur/quota/scoop sur ships | 001 | DROP TABLE junk_fields + DROP des 4 colonnes ships |
| 18 | `game/packages/server/migrations/018_claim.sql` | Claim rig (GB §6, DG §8.8) : rig + lien de réclamation sur ships | 001 | DROP des 2 colonnes |
| 19 | `game/packages/server/migrations/019_stargates.sql` | Stargates v1 (GB §6, DG §9.3) : table stargates | 001 | DROP TABLE stargates |
| 20 | `game/packages/server/migrations/020_stargate_proposals.sql` | Consentement 50/50 des stargates (GB §6) : table stargate_proposals | 019 | DROP TABLE stargate_proposals |
| 21 | `game/packages/server/migrations/021_auto_trade.sql` | Auto-trade du survol (GB §7) : règles jsonb sur ships | 001 | DROP de la colonne |
| 22 | `game/packages/server/migrations/022_pop_v2.sql` | Population v2 (DG §3.2-v2) : pyramide (`pop_children`/`pop_seniors`, backfill 18,2/27,3 %), `clock_deadlines`, `demo_counters` | 001 | DROP des colonnes |
| 23 | `game/packages/server/migrations/023_pop_v2_unemployment.sql` | Population v2 : `unemp_over_days` (grâce de chômage §3.2-v2 g) | 022 | DROP de la colonne |
| 24 | `game/packages/server/migrations/024_pop_v2_settler_categories.sql` | Population v2 : manifeste C/A/S sur les coques, backfill fidèle des settlers historiques en actifs, contrainte total = somme des cohortes | 007, 022 | DROP contrainte puis DROP des trois colonnes |
| 25 | `game/packages/server/migrations/025_telescope_tile.sql` | Télescope unique SUR TUILE (décision 2026-07-20) : placement des legacy sur tuile libre (préflight bloquant sinon), contrat de tuile (probe_pad seul hors tuile), index unique 1 télescope/monde | 001 | DROP contrainte `buildings_tile_contract` + DROP INDEX `buildings_one_telescope_per_body` (les tile_index posés restent) |
| 26 | `game/packages/server/migrations/026_probe_levels.sql` | Sondes v3 (GB §4/§14) : `ships.probe_level` (1\|2, défaut 1) | 001 | DROP de la colonne |
| 27 | `game/packages/server/migrations/027_probe_fuel_order.sql` | W1 multi-fuel : `ships.fuel_order` (ordre de consommation par sonde) | 001 | DROP de la colonne |
| 28 | `game/packages/server/migrations/028_engine_types.sql` | W2 moteurs typés : `ships.engine_type` ('cold'\|'hot'\|'gas', NULL sondes/personnelles) + backfill du type courant | 001 | DROP de la colonne |
| 29 | `game/packages/server/migrations/029_probe_l3_transfer.sql` | W3 sondes L3 : `probe_level` étendu à 3, colonnes de transfert ancré (`transfer_target_id`/`_fuel_type`/`_units`/`_started_at`) + index partiel | 026 | Recréer la contrainte (1,2) après rétrogradage des L3, DROP des 4 colonnes + index |
| 30 | `game/packages/server/migrations/030_star_fields_morph.sql` | W5 coque morphique : `ships.morphing_shield` + `morph_started_at` (adaptation = temps seul, une chimie active) | 001 | DROP des 2 colonnes |
| 31 | `game/packages/server/migrations/031_gear_items.sql` | W6 items non-fongibles : table `planet_items` + `ships.accessories`/`upgrades`/`installing_item`/`install_started_at` | 001 | DROP TABLE + DROP des 4 colonnes |
| 32 | `game/packages/server/migrations/032_work_orders.sql` | W7 usinage partiel : table `work_orders` (paliers 5 % × 20, FIFO par usine L3) | 001 | DROP TABLE |
| 33 | `game/packages/server/migrations/033_crusader.sql` | W8a Crusader : `crusader_stock`/`_pop`/`_infra` + `follow_ship_id` sur ships ; combat_l posés/entreposés FORCÉS en survol | 001 | DROP des 4 colonnes (le forçage hovering n'est pas réversible — assumé) |
| 34 | `game/packages/server/migrations/034_rigs_as_accessories.sql` | W6 : rigs posés backfillés dans `accessories[]` (slots honnêtes) | 031 | Retirer les clés rig de accessories[] (les booléens font foi) |
| 35 | `game/packages/server/migrations/035_metamorphic_hull.sql` | W9a : coque métamorphose d'office — backfill `accessories[]` de toute coque à slots | 031 | Retirer la clé metamorphic_hull de accessories[] |
| 36 | `game/packages/server/migrations/036_conversions.sql` | W9b : `ships.conversions` (actifs de conversion) | 031 | DROP de la colonne |
| 37 | `game/packages/server/migrations/037_deep_scan_intel.sql` | W9e : table `player_body_intel` (instantanés d'intel du deep_scan_pulse — plancher de palier persisté) | 001 | DROP TABLE player_body_intel |
| 38 | `game/packages/server/migrations/038_crusader_fabrication.sql` | W8e : work_orders de BORD (body_id nullable + ship_id) ; `ships.crusader_items` (balance d'items du Crusader) | 032, 033 | DROP COLUMN ship_id + SET NOT NULL body_id ; DROP COLUMN crusader_items |
| 39 | `game/packages/server/migrations/039_item_cargo.sql` | W6c-b1 : `ships.item_cargo` (fret d'items — 1 conteneur chacun, DG §7) | 031 | DROP COLUMN item_cargo |
| 40 | `game/packages/server/migrations/040_building_work_orders.sql` | W7-bâtiments : CHECK de work_orders étendu à kind 'building' (usinage partiel du placement/levelup) | 032 | Recréer le CHECK sans 'building' |
| 41 | `game/packages/server/migrations/041_colony_reform.sql` | Réforme colonisation anti-soft-lock (GB §19.3, décision responsable 2026-07-24) : `bodies.free_colonizer_granted boolean NOT NULL DEFAULT false` (don unique du colonisateur gratuit, suit la propriété). Le reste de la réforme est code (spaceport jamais-masqué, recette colonisateur au spaceport, retrait terraform core) — pas de schéma. | 001 | `ALTER TABLE bodies DROP COLUMN free_colonizer_granted` |
| 42 | `042_starter_origin.sql` | Provenance pérenne, bouclier, cumul des réceptions, historique des capsules | 041 | Restaurer la sauvegarde avec les exécutables correspondants |
| 43 | 043_diplomacy.sql | Factions, canaux, tables de médiation, partages et rapports | 042 | Conserver les accords et consentements |
| 44 | 044_diplomacy_access.sql | Accès, restrictions, routes, réservations et origine des vols | 043 | Réconcilier les véhicules hébergés |
| 50 | 050_exchange.sql | Exposition, offres, enchères, dépôts, créances et participations | 044 | Réconcilier les obligations selon EXCHANGE §6 |
| 60 | `060_ground_units.sql` | Files militaires, véhicules terrestres, occupation du fret | 050 | Restaurer l'état cohérent des inventaires |
| 61 | `061_engagements.sql` | Affrontements, rapports, occupation et dégâts | 060 | Restaurer les titres et l'état des événements ensemble |
| 62 | `062_unit_card_view.sql` | Projection des cartes militaires depuis tech_unlocks | 060 | Refuser si des cartes distinctes seraient perdues |
| 70 | `070_flight.sql` | Matériel de colonie embarqué et historique de fabrication des sondes | 062 | Revenir à la sauvegarde, ne jamais repayer les kits |
| 71 | `071_exchange_manifest.sql` | Identité des articles en soute ou montés, y compris à bord du Crusader | 070 | Sauvegarde avant bascule coordonnée, préserver les délais de revente |
| 72 | `072_combat_orders.sql` | Ordre de tir explicite par unité et origine automatique des attaques | 061 | Préserver les salves et échéances avec la sauvegarde |
| 73 | `073_structure_state.sql` | Incidents, abandon, révision et échéance de réparation | 072 | Restaurer simultanément réserves, sites et événements |
| 74 | `074_news_events.sql` | Journal transactionnel de la télévision de bord | 073 | Restaurer la sauvegarde coordonnée sans publier le journal interne |
| 75 | `075_news_official.sql` | Lier les nominations à leur titulaire sans publier son identité interne | 074 | Restaurer le journal et les titulaires de la même sauvegarde |
| 76 | `076_civil_engineering.sql` | Financement des protocoles et cycle de terraformation | 075 | Restaurer ensemble les mondes, stocks, fonds, connaissances, équipements et événements |
| 77 | `077_orbital_worlds.sql` | Financer et déplacer les habitats orbitaux | 076 | Restaurer ensemble les mondes, chantiers, stocks, portes, flottes et événements |
| 78 | `078_flight_programmes.sql` | Programmer les manœuvres, les escales et les transferts autorisés | 077 | Restaurer ensemble les coques, mondes, stocks, marchés, programmes et événements |
| 79 | `079_economic_observations.sql` | Journaliser les observations économiques à leur instant effectif | 078 | Restaurer ensemble les observations, les mesures en cours et leurs opérations sources |
| 80 | `080_nox_work.sql` | Suivre la récolte de Nox en orbite sur une coque existante | 079 | Restaurer ensemble les coques, les dépôts et les événements |
| 81 | `081_world_charters.sql` | Lier les dossiers locaux à leur délivrance et à la première installation | 080 | Restaurer titres, mondes, gisements, occupants et observations ensemble |
| 82 | `082_local_custody.sql` | Lier les reçus de garde locaux à leur historique et aux travaux suspendus | 081 | Restaurer ensemble les biens, les reçus, les journaux, les travaux et la file de simulation |
| 83 | `083_available_magazine.sql` | Filtrer les articles sous scellés dans les actions ordinaires | 082 | Rétablir la vue et les lectures du magasin ensemble |
| 84 | `084_planetary_pause.sql` | Autoriser un délai restant nul pour un successeur simultané et exposer les mondes gelés à la simulation | 083 | Restaurer la sauvegarde commune des planètes, des reçus et des événements avant de rétablir les lectures précédentes |
| 85 | `085_bourse.sql` | Places de Bourse, visites, ordres, titres, coffres, colis scellés et leurs déclencheurs de coque et de propriété | 084 | Restaurer ensemble stocks, coques, ordres, titres, coffres, colis, créances et file d’événements |
| 86 | `086_bourse_restitution.sql` | Droits des titulaires lésés sur un colis en retard encore à bord | 085 | Livrer ou solder les colis en mer avant de retirer la table |
| 87 | `087_bourse_shares.sql` | Ramener à la moitié le plafond des stocks engagés à distance, préserver les contrats en cours | 086 | Rétablir les plafonds de la sauvegarde et la contrainte précédente ensemble |
| 88 | `088_bourse_terms.sql` | Séries à terme, couverture des options, primes et recensement des engagements physiques | 087 | Restaurer ensemble les stocks, les engagements, les droits et la file de la sauvegarde avant migration |
| 89 | `089_fleet_turns.sql` | Manœuvres de flotte (`fleet_maneuver`), tactique des coques, ordres et avaries par tour, remise à zéro au changement de propriétaire | 088 | Solder les combats en cours. DROP du déclencheur, de sa fonction, des colonnes, puis du type |
| 90 | `090_fleet_commands.sql` | Formations, membres, expéditions, passages payés, tours au sol et libération d’une coque perdue ou cédée | 089 | Terminer les expéditions en vol. DROP des déclencheurs, de la fonction, puis des cinq tables |
| 91 | `091_hostile_sightings.sql` | Signalements d’agresseurs, poursuites et leurs limites de distance et de carburant | 090 | Terminer les poursuites et retirer les expéditions `vengeance` avant de rétablir les contraintes de 090 |
| 92 | `092_fleet_review.sql` | Revue approuvée d’un ordre de flotte et fin de poursuite quand la cible est perdue | 091 | DROP du déclencheur, de sa fonction et de la table. Les revues expirent seules |
| 93 | `093_relief_queue.sql` | Rang d’entrée des renforts dans un combat | 092 | Solder les combats en cours, puis DROP de la colonne |
| 94 | `094_hunt_receipt.sql` | Lien entre une poursuite et le combat rejoint | 093 | Solder les poursuites engagées, puis DROP de l’index, de la contrainte et de la colonne |
| 95 | `095_flight_leg.sql` | Reçu de l’étape payée (`ships.flight_leg`) et index des événements en attente par étape, pour le changement de cap en vol. Un vol déjà parti sans reçu se termine sous ses anciens plans | 094 | Restaurer une sauvegarde cohérente si des vaisseaux sont en vol. Sinon DROP de l’index et de la colonne. Redéployer l’API et le worker ensemble |
| 96 | `096_staff_remainder.sql` | Fraction de personnel perdu reportée par monde (`bodies.workforce_remainder`, entier borné, 0 par défaut) | 001 | DROP de la colonne. La fraction en cours est perdue. Redéployer l’API et le worker ensemble |
| 97 | `097_issued_names.sql` | Marque des deux coques de départ encore sous leur nom d’origine (`ships.issued_name`), reprise des seules paires sans ambiguïté | 001 | DROP de la colonne. Les noms enregistrés ne changent pas |
| 101 | `101_flight_hazards.sql` | Date du dernier intervalle de dangers payé, parts débris et réparation du taux de coque, échéance privée d’éruption, index des routes. Reprend la réparation en cours des coques à quai. Met en file un recalcul unique (`hazard_rebase`) des étoiles exploitées et des cellules de débris occupées | 097. S’applique aussi après 103 | Restaurer ensemble coques, étoiles, champs, rapports et événements depuis une sauvegarde antérieure. Redéployer l’API, le worker et le client ensemble |
| 102 | `102_junk_contributors.sql` | Auteurs des largages par champ de débris (`junk_contributors`), reprise du seul auteur déjà connu | 017 | DROP de la table. Les auteurs fusionnés après la migration sont perdus. Redéployer l’API et le worker ensemble |
| 103 | `103_vehicle_freight.sql` | Ranger une coque inerte en soute et partager le compteur de conteneurs des unités au sol | 060, 084, 085 | Restaurer ensemble les coques, unités et événements de la sauvegarde avant migration si un transfert a eu lieu |
| 104 | `104_claim_owners.sql` | Inscrire le propriétaire sur les récupérations d’épave en cours | 018 | Aucun : la clé ajoutée est ignorée par l’ancien code. Une récupération signée par l’ancienne API après la migration se libère à l’échéance sans transfert |
| 112 | `112_boarding_resistance.sql` | Interrompre un abordage seulement quand la cible a de nouveau du carburant utilisable et quelqu’un à bord | 061 | Rétablir `combat_break_hold` de 061, puis DROP du déclencheur `combat_crew_hold` et des deux fonctions. Aucune ligne modifiée |
| 113 | `113_refusal_details.sql` | Garder la clé et les arguments du refus qui suspend un ordre de vol | 078 | DROP de la colonne `blocked_detail` avant de relancer l’ancien code : il remet `blocked` à null sans vider le détail, ce que la contrainte refuse |
| 108 | `108_founding_supplies.sql` | Provisions de fondation à bord (`ships.founding_supplies`) et leur déclencheur. Dote une fois les expéditions déjà en route sous l’ancienne règle | 103. Le migrateur l’applique aussi sur une base où 112 est déjà passée | DROP du déclencheur, de sa fonction, puis de la colonne. Les provisions à bord sont perdues. Déployer l’API et le worker ensemble |
| 114 | `114_scan_picture.sql` | Garder l’image datée de chaque scan profond (`player_body_intel.picture`) | 037 | DROP de la colonne `picture` avant de relancer l’ancien code, qui relit alors le seul palier. Aucune ligne modifiée par la migration |
| 115 | `115_bourse_share_free.sql` | Autoriser une part exposée de 0 à 100 % | 087 | Ramener à 50 les parts supérieures, puis rétablir la contrainte 0 à 50 ; les ordres et primes signés restent |
| 116 | `116_crew_supplies.sql` | Provisions de chaque peuple (O2.38, SCHEMA §116) : `ships.survival_watch` remplace `survival_rate_t_per_day`, vivres et eau à bord passent à la nouvelle ration, chaque vaisseau avec équipage reçoit 200 jours de ce dont vit son peuple. Arrêter l’API et le worker, appliquer, puis démarrer le nouveau code des deux : l’ancien code lit une colonne supprimée. Aucune variable nouvelle. Vérifier ensuite que les événements `crew_watch` sont traités et qu’aucun vaisseau avec équipage n’a de réserve vide pour son peuple | 014, 061, 112 | En tête du fichier. La dotation reste à bord. Donner des vivres aux équipages Forgés avant de relancer l’ancien code, qui les affamerait |
| 118 | `118_star_thresholds.sql` | Seuil d’éruption secret par étoile (`bodies.star_flare_fraction`) ; un événement `star_threshold` par étoile existante, tiré par le worker avec `LUCK_PEPPER` | 101 | Voir SCHEMA §118. Arrêter l’ancienne API avant de migrer : une étoile qu’elle créerait ensuite resterait à 5 % pour toujours. Arrêter l’ancien serveur avant le retour ; une éruption vue au-dessus de 5 % s’éteint, l’usure payée reste. Déployer l’API, le worker et le client ensemble. `LUCK_PEPPER` de production doit être dédié : avec la valeur par défaut, les seuils se recalculent hors ligne |
| 120 | `120_resident_peoples.sql` | Peuples des habitants (O2.39, SCHEMA §120) : composition des mondes, des colons à bord et des Crusaders, ordre du silicium, commande de l’atelier tenue à l’habitant près, date de la dernière équipe. Aucune ligne n’est réécrite : tout ce qui existe se lit humain. Arrêter l’API et le worker, appliquer, puis démarrer le nouveau code des deux : l’ancien code baisse une population sans baisser ses peuples et serait refusé par la base. Aucune variable nouvelle. Vérifier ensuite qu’un monde existant affiche seulement des humains et que `pop_daily` avance. | 116 | En tête du fichier. Les Forgés et les Vess y redeviennent humains : donner des vivres aux mondes avant de relancer l’ancien code |
| 121 | `121_crusader_industry.sql` | Industrie d'un Crusader (O2.46, SCHEMA §121) : reçu de sonde rattaché à un monde ou à un vaisseau, ordre de travail `unit`, véhicule terrestre stocké à bord. Arrêter l'API et le worker, appliquer, puis démarrer le nouveau code des deux et du client. Aucune variable nouvelle, aucune ligne modifiée | 040, 060, 070 | Possible seulement tant qu'aucun reçu, véhicule ou ordre n'appartient à un Crusader : étapes en tête du fichier. Sinon, restaurer la sauvegarde commune |
| 122 | `122_character_faces.sql` | Genre et visage de chaque personnage (O1.68, SCHEMA §122), tirés de l’identifiant pour ceux qui existent ; fiches des annonces et libellés des reçus complétés. Arrêter l’API et le worker, appliquer, puis démarrer le nouveau code des deux et du client : l’ancien serveur ne sait pas créer un personnage sur ce schéma. Aucune variable nouvelle | 001, 050, 082 | Étapes en SCHEMA §122. Aucune donnée antérieure n’est perdue, seuls les genres et visages le sont |
| 123 | `123_asset_makers.sql` | Fabricants et export répétable (O5.24, SCHEMA §123) : table `asset_makers`, et trois colonnes du reçu pour le fabricant et sa part. Écrit seulement les fabricants que la base prouve : véhicules terrestres annoncés par un rapport à un seul compte, mondes artificiels à leur fondation. Arrêter l'API et le worker, appliquer, puis démarrer le nouveau code des deux et du client : un article livré par l'ancien worker après la migration resterait « non consigné ». Aucune variable nouvelle | 061, 074, 077, 082 | Possible : étapes en tête du fichier. Seuls les fabricants et les parts sont perdus, les reçus et les articles restent |
| 124 | `124_accessory_studies.sql` | Savoir des accessoires (O2.41, SCHEMA §124) : écrit dans `tech_unlocks` chaque accessoire qu’un monde a déjà fabriqué ou fabrique. Arrêter l’API et le worker, appliquer, puis démarrer le nouveau code des deux et du client ensemble : l’ancien client proposerait une fabrication que l’API refuse. Aucune variable nouvelle. Vérifier ensuite qu’un monde qui a déjà fabriqué un accessoire peut toujours le commander | 031, 070 | `DELETE FROM tech_unlocks WHERE node_key LIKE 'gear\_%'`, serveur arrêté. Les études payées depuis sont perdues, les articles restent |
| 125 | `125_fuel_rates.sql` | Taux du carburant d’un monde (O3.8, SCHEMA §125) : table `world_fuel_rates` et colonne `ships.auto_trade_refusal`. Aucune ligne n’est écrite : chaque monde suit la proposition du jeu. Arrêter l’API et le worker, appliquer, puis démarrer le nouveau code des deux et du client ; l’ancien client reste sans paiement en carburant. Aucune variable nouvelle. | 123 | Arrêter le serveur, supprimer la table et la colonne. Les taux choisis entre-temps sont perdus ; aucun stock, aucune soute ni aucun réservoir ne change. |
| 126 | `126_service_rates.sql` | Services selon leur personnel (O5.23, SCHEMA §126) : colonne `bodies.service_rates`, vide au départ. Aucune ligne n’est réécrite. Arrêter l’API et le worker, appliquer, puis démarrer le nouveau code des deux et du client. Aucune variable nouvelle. Chaque monde reçoit sa première lecture à son prochain calcul, un jour de jeu plus tard au plus. Vérifier ensuite qu’un monde dont un service manque de personnel porte une clé, et qu’un monde doté lit `{}`. Prévenir les joueurs : un bâtiment sans équipe tourne désormais au ralenti | 001, 120 | Arrêter le nouveau serveur, `ALTER TABLE bodies DROP COLUMN service_rates`, relancer l’ancien code. Aucune donnée perdue |
| 128 | `128_news_settlers.sql` | Peuples d’un bulletin de fondation (O1.69, SCHEMA §128) : colonne `news_events.settlers` et sa contrainte. Aucune ligne existante n’est écrite. Arrêter l’API et le worker, appliquer, puis démarrer le nouveau code des deux et du client : une fondation traitée par l’ancien worker après la migration resterait sans peuples. Aucune variable nouvelle | 074, 120 | Possible : supprimer la contrainte et la colonne ; seules les compositions notées sont perdues |
| 131 | `131_fuel_last_payments.sql` | Carburant d’étoile pour les derniers paiements (O3.8, SCHEMA §131) : propositions, offres sous pli, ordres immédiats, primes, levées et salaires de transport du Négoce. Colonnes nouvelles et vue `bourse_locks` remplacée ; aucune ligne n’est écrite. Arrêter l’API et le worker, appliquer, puis démarrer le nouveau code des deux et du client ensemble : l’ancien worker ignorerait la part en carburant d’un salaire ou d’une levée. Aucune variable nouvelle. Vérifier ensuite que `SELECT count(*) FROM bourse_locks` se lit et que le recensement ne change pas | 050, 088, 125 | Seulement quand le port ne retient plus de carburant pour ces colonnes : étapes sous ce tableau. Sinon, restaurer la sauvegarde commune |
| 132 | `132_beacon_transponder.sql` | Balise d’identification (O2.50, SCHEMA §132) : colonne `ships.transponder_on`, index partiel et déclencheur `transponder_reset`. Aucune ligne n’est réécrite. Arrêter l’API et le worker, appliquer, puis démarrer le nouveau code des deux et du client. Aucune variable nouvelle. | 031, 043, 044 | Arrêter le serveur, supprimer le déclencheur, sa fonction, l’index et la colonne ; seules les positions des interrupteurs sont perdues |
| 133 | `133_trades.sql` | Métiers (O2.48). Arrêter les écritures, appliquer avant le serveur et le client. Tous civils, aucune commande. | 120 | Supprimer le déclencheur, les colonnes, le contrôle et la clé du monde mobile puis les fonctions suivant le fichier. Métiers perdus, dépenses non remboursées. |
| 135 | `135_probe_cradle.sql` | Berceau de sondes (O2.50, SCHEMA §135). Arrêter l’API et la boucle du jeu, sauvegarder, appliquer puis déployer ensemble serveur et client. Vérifier que `ships.cradled_probes` est vide partout avant reprise. | 031, 070, 121 | Décharger toutes les sondes, arrêter les écritures puis supprimer le déclencheur, sa fonction et la colonne comme indiqué dans la migration. Sinon restaurer la sauvegarde. |
| 137 | `137_one_probe_pad.sql` | Une rampe de sondes par planète (O5.25, SCHEMA §137) : index unique `buildings_one_probe_pad_per_body`, table d’archive `removed_probe_pads`. **Retire les rampes en trop** (sauf celles en démolition), rend à la réserve du monde tout ce qui a été payé pour elles et écrit un message par monde. Arrêter l’API et le worker, sauvegarder, appliquer, puis démarrer le nouveau code des deux et du client ensemble. Aucune variable nouvelle. Vérifier ensuite : `SELECT count(*) FROM (SELECT body_id FROM buildings WHERE key='probe_pad' AND status<>'demolishing' GROUP BY body_id HAVING count(*)>1) t` vaut 0 | 013, 025 | Instructions en fin de fichier, API et worker arrêtés : les rampes et leurs chantiers reviennent de `removed_probe_pads` (chantier arrêté où il était), les marchandises rendues sont reprises dans la limite de la réserve. Le message reste, les commandes reportées restent sur la rampe gardée, un chantier par paliers antérieur à 139 revient sans son ordre |
| 138 | `138_farm_foods.sql` | Trois nourritures pour les deux peuples et lignes des fermes (O5.27, SCHEMA §138) : réserves de bord nommées par nourriture, silicium de secours rendu au port ou à la soute, horloge de faim unique, colonne `buildings.lines`, sa contrainte et son déclencheur. **Réécrit les réserves de chaque équipage.** Arrêter l’API et le worker, sauvegarder, appliquer, puis démarrer le nouveau code des deux et du client ensemble. Aucune variable nouvelle. Vérifier ensuite : `SELECT count(*) FROM ships WHERE survival ? 'food' OR survival ? 'cultured' OR survival ? 'silicon'` vaut 0 ; `SELECT count(*) FROM bodies WHERE clock_deadlines ? 'cultured'` vaut 0. Prévenir les joueurs : les rations de base comptent pour 75 % | 013, 116, 120, 135 | Étapes en tête du fichier, serveur arrêté. Les fermes gardent leur première nourriture, le silicium rendu reste où il est, les achats automatiques retirés ne reviennent pas. Donner du silicium aux Vess qui portent des rations de base avant de relancer l’ancien code |
| 139 | `139_works.sql` | Chantiers payés à mesure (O5.28, SCHEMA §139) : table `works`, une ligne par bâtiment en travaux. Un chantier déjà payé finit sans rien reprendre ; un chantier payé par paliers garde la part déjà réglée et prend le reste en avançant. Arrêter l’API et la boucle du jeu, sauvegarder, appliquer, puis démarrer ensemble le nouveau code des deux et du client. Aucune variable nouvelle. Vérifier : `SELECT count(*) FROM buildings b WHERE status='constructing' AND NOT EXISTS (SELECT 1 FROM works w WHERE w.building_id=b.id AND w.closed_at IS NULL);` doit rendre 0. | 040, 082, 121 | Appliquer le bloc de retour écrit à la fin de la migration : un chantier en cours y devient payé en entier. |
| 140 | `140_world_reports.sql` | Rapports d’un monde sans combat (O5.25, O5.28, SCHEMA §140) : le type `world` s’ajoute à `combat_reports.kind` et les rapports de chantier arrêté et de rampes retirées le prennent. À appliquer avec le nouveau code de l’API, de la boucle du jeu et du client. Aucune variable nouvelle. Vérifier : `SELECT count(*) FROM combat_reports WHERE kind='ground' AND title LIKE '% · works stopped'` vaut 0 | 061, 137, 139 | Instructions en fin de fichier : remettre `ground`, puis l’ancienne contrainte. |
| 142 | `142_sale_port.sql` | Propriétaire du port à l’ouverture (O3.12, SCHEMA §142). Sauvegarder, arrêter les écritures, appliquer la migration, déployer ensemble API, boucle du jeu et client. Vérifier les dépôts des ventes ouvertes et les taux affichés. Aucun nouveau réglage. | 050, 131 | Attendre la clôture des ventes pour autrui ou leur annulation avec restitution des dépôts. Arrêter les écritures, retirer la colonne selon la migration et revenir aux trois versions précédentes. |
| 143 | `143_building_posts.sql` | Un personnage au plus par bâtiment (O2.51, SCHEMA §143). Sauvegarder, arrêter l’API et la boucle du jeu, appliquer puis déployer les deux et le client ensemble. Vérifier que la colonne calculée `npcs.building_id` porte une contrainte unique et une référence avec suppression en cascade et que le transfert de propriété active `atg_transfer_posts`. | 001, 126 | Avant toute affectation, retirer le déclencheur et sa fonction, la contrainte de présence et la colonne. Après utilisation, restaurer la sauvegarde avec les services arrêtés. |
| 144 | `144_silicon_share.sql` | Partage automatique du silicium (O5.33, SCHEMA §120). Arrêter l’API et le worker, sauvegarder les préférences si leur restitution est nécessaire, appliquer la migration, puis déployer ensemble l’API, le worker et le client. Aucune nouvelle variable. Vérifier que la commande de l’atelier revient à zéro au changement de propriétaire. | 120 | Services arrêtés, rétablir la colonne, sa contrainte et la fonction selon l’en-tête de 144. Sans sauvegarde, chaque monde reprend le classement par défaut. Redéployer les trois versions précédentes ensemble. |
| 145 | `145_sky_power.sql` | Champ solaire et éolienne (O5.30, O5.31, SCHEMA §145). Arrêter l’API et la simulation, sauvegarder, appliquer la migration, puis mettre en service ensemble l’API, la simulation et le client. Les mondes naturels déjà fondés qui connaissent les quatre premiers plans reçoivent les deux nouveaux. Vérifier les deux lignes de `generator_catalogue` et leurs prix. Aucune variable nouvelle. | 001, 081, 138 | Avant usage, suivre les instructions en fin de migration. Après une commande, restaurer ensemble la sauvegarde et le code correspondant. |
| 146 | `146_port_services.sql` | Services du port (O3.10, SCHEMA §146). Sauvegarder la base et arrêter les écritures. Utiliser le migrateur du jeu à la vitesse de cet univers pour solder l’ancien débit d’acier. Vérifier les séjours et les taux puis déployer ensemble API, boucle du jeu et client. Aucun nouveau réglage. | 125, 139, 142 | Laisser finir les avances, arrêter les écritures, sauvegarder les reçus, appliquer le SQL inverse de la migration et revenir aux trois versions précédentes. En présence d’avances, restaurer la sauvegarde commune. |
| 147 | `147_generic_mine.sql` | Mine générique autonome (O5.34, SCHEMA §147). Arrêter les écritures et sauvegarder avant de migrer. Déployer ensemble la boucle du jeu, l’API et le client. Vérifier la présence de l’index unique `buildings_one_generic_mine`. Aucune variable nouvelle. | 139 | Bloc de retour en fin de migration avant toute utilisation. Après utilisation, conserver le code compatible ou restaurer la sauvegarde avec le code précédent. |
| 148 | `148_radar_routes.sql` | Radar en vol (O1.102, SCHEMA §148). Arrêter les écritures, appliquer les deux index, déployer ensemble API, boucle de jeu et client. Vérifier la vue au passage d’une sonde et sa disparition. Aucune variable. | 002, 033 | Revenir aux versions précédentes et retirer les deux index de la migration. |
| 149 | `149_construction_pace.sql` | Équipes et suspension des chantiers (O5.35, O5.37). Arrêter les écritures, sauvegarder puis migrer. Déployer l’API, la simulation et le client ensemble. Vérifier le progrès et le prix d’un chantier existant, suspendre, livrer puis reprendre. Aucune variable. | 139, 147, 148 | Avant usage, suivre la fin de la migration. Après usage, restaurer ensemble la sauvegarde et le code associé. |
| 150 | `150_probe_journal.sql` | Journal de chaque sonde (O1.103, SCHEMA §150). Sauvegarder et arrêter les écritures. Appliquer la migration puis livrer ensemble boucle de jeu, API et client. Vérifier un passage hors connexion, le refus à un tiers et la perte du journal avec la sonde. Aucune variable. | 135, 148 | Arrêter les écritures et restaurer la sauvegarde et les versions précédentes. |
| 152 | `152_fuel_limits.sql` | Limites de paiement par vaisseau (O3.9, SCHEMA §152). Sauvegarder et arrêter les écritures. Appliquer la migration et livrer API, boucle de jeu et client ensemble. Vérifier les valeurs par défaut, un ordre existant sans nouveau débit, le refus à un tiers et la remise à zéro lors de la cession. Aucune variable. | 078, 125, 131 | Arrêter les écritures, restaurer la sauvegarde et les versions précédentes. |
| 153 | `153_line_stops.sql` | Escales en vol (O2.47, SCHEMA §153). Sauvegarder et suspendre les écritures. Appliquer les colonnes, les index et les trois déclencheurs, puis livrer ensemble simulation, API et client. Vérifier les dates des vols en cours, une découverte au radar, le crédit unique du péage et un retour gratuit. Aucune variable. | 095, 101, 125, 148, 150 | Après usage, restaurer ensemble la sauvegarde et les versions précédentes. Avant tout premier ordre, suivre le retrait ci-dessous. |
| 154 | `154_other_works.sql` | Travaux des mondes et des vaisseaux (O5.29, SCHEMA §154). Vérifier que les reçus de réparation antérieurs gardent leur acier et ne portent aucun identifiant de travail. Arrêter les écritures, sauvegarder, migrer et livrer ensemble simulation, API et client. Contrôler les soldes partiels, les échéances déjà payées, une suspension et une reprise après livraison. Aucune variable. | 032, 077, 139, 147, 149 | Arrêter les écritures et restaurer ensemble données, schéma et versions précédentes. |
| 155 | `155_ground_operations.sql` | Prise au sol (O4.23). Arrêter les écritures et sauvegarder. Livrer ensemble API, traitement des événements et client. Contrôler une descente ordinaire en cours, les deux recensements, la reprise et la réouverture. Aucune variable. | 013, 060, 061, 116, 133, 147, 149 | Avant usage, suivre la fin de la migration. Après usage, restaurer ensemble la sauvegarde et le code correspondant. |
| 156 | `156_industrial_shifts.sql` | Arrêt des industries sans équipe (O5.38, SCHEMA §156). Traiter les événements échus, arrêter les écritures et sauvegarder. Employer le migrateur du jeu à la vitesse de cet univers pour solder les anciens taux. Livrer ensemble simulation, API et client. Contrôler stocks, gisements, commandes payées, mondes scellés et index du propriétaire. Aucune nouvelle variable. | 126, 146, 147, 149, 154, 155 | Restaurer ensemble la sauvegarde et le code correspondant. |
| 157 | `157_dev_clock.sql` | Registre vide de l’horloge locale (O6.91). En préproduction et en production il reste vide. Vérifier le refus de la commande et l’absence du cadran. | 155 | Retirer la table si elle est vide. En développement, après utilisation, rétablir ensemble la sauvegarde et le code d’avant activation. |
| 158 | `158_radar_watch.sql` | Veille radar privée, passages et rapports de Défense. Solder les événements, arrêter les écritures et sauvegarder. Livrer simulation, API et client ensemble. Vérifier le départ silencieux et les réglages des trois familles. | 003, 043, 061, 090, 140, 150 | À l’arrêt, appliquer `migrations/return/158_radar_watch.sql` et le code correspondant. Les textes restent. Restaurer la sauvegarde pour retrouver les choix et les positions structurées. |
| 159 | `159_own_search_path.sql` | Les sauvegardes se remettent en place (O6.92, SCHEMA §159, DAT §14.178). Trois fonctions reçoivent leur chemin de recherche, aucune donnée ne change. Refaire ensuite une sauvegarde et la restaurer dans une base vide. Une sauvegarde prise entre 133 et 158 suit le détour du DAT §14.178. Aucune variable. | 133, 155 | `ALTER FUNCTION … RESET search_path` sur les trois fonctions. |
| 160 | `160_announcements.sql` | Annonces, estimation par paire et citation dans les communications (O3.14). Livrer l’API et le client ensemble. Aucune variable supplémentaire. Vérifier la lecture hors port et la réponse à un appel. | 003, 043, 159 | Sauvegarder et arrêter les écritures. Exécuter `migrations/return/160_announcements.sql` en transaction puis remettre le code précédent. Les annonces, leurs appels et les estimations disparaissent. Les canaux gardent les citations sous forme de texte. |
| 161 | `161_meetings.sql` | Rendez-vous, listes privées, passages et historique (O3.15). Sauvegarder et arrêter les écritures. Livrer simulation, API et client ensemble. Contrôler les places, la veille radar et le retour des commandants. Aucune variable supplémentaire. | 003, 082, 150, 158, 160 | Rappeler les commandants et attendre leur retour. Arrêter les écritures et la simulation. Exécuter `migrations/return/161_meetings.sql` en transaction puis remettre le code précédent. Le retour refuse un commandant absent. Les canaux restent, les rendez-vous et leurs historiques disparaissent. |
| 162 | `162_artificial_land.sql` | Terre artificielle et plans étrangers (O5.40, SCHEMA §162). Solder les événements, arrêter les écritures et sauvegarder. Employer le migrateur du jeu, qui donne ensuite leur niveau aux plans en stock et sous presse. Livrer ensemble simulation, API et client. Vérifier un plan N2 en stock, une parcelle A1 ouverte, une coupure de piles et la reprise. Aucune variable. | 126, 146, 154, 156, 160 | Avant usage, exécuter `migrations/return/162_artificial_land.sql` en transaction puis remettre le code précédent. Le retour refuse tant qu’une terre artificielle existe ou qu’un plan N2 ou N3 est sous presse, en vente ou à bord d’un croiseur. Après usage, restaurer ensemble la sauvegarde et le code correspondant. |
| 163 | `163_generic_mine_shifts.sql` | Débits de la Mine générique autonome (SCHEMA §163). Traiter les événements échus, arrêter les écritures et sauvegarder. Utiliser le migrateur du jeu à la vitesse de l’univers. Vérifier les douze stocks à la coupure. | 147, 156, 157 | Restaurer la sauvegarde et le code correspondant ensemble. |
| 164 | `164_suspended_crew.sql` | Équipe gardée pendant une suspension (O5.42, SCHEMA §164). Arrêter les écritures et sauvegarder. Livrer la migration, la simulation, l’API et le client ensemble : l’ancien serveur remet ce nombre à zéro, le nouveau sans la migration voit la suspension refusée pour un chantier avec équipe. Vérifier qu’un chantier suspendu avec une équipe la retrouve à la reprise et qu’un monde changé de main n’en garde aucune. Aucune donnée modifiée, aucune nouvelle variable. | 149, 154 | Retirer le déclencheur et sa fonction, remettre à zéro `requested_workers` des travaux suspendus, rétablir la contrainte de 154. |
| 165 | `165_exchange_table.sql` | Table d’échange d’un rendez-vous et trace dans la conversation (O3.16, SCHEMA §165). Arrêter les écritures et sauvegarder. Livrer ensemble API, simulation et client. Vérifier un échange entre deux flottes amarrées, le refus à un tiers et la trace chez les deux capitaines. Aucune variable. | 003, 161 | Arrêter les écritures. Exécuter `migrations/return/165_exchange_table.sql` en transaction puis remettre le code précédent, toujours avant le retour de la 161. Les biens échangés restent à leur nouveau propriétaire. Les messages gardent leur texte. |
| 166 | `166_meeting_attack.sql` | Attaque au rendez-vous (O3.17, SCHEMA §166). Arrêter les écritures et la simulation, puis sauvegarder. Livrer ensemble API, simulation et client. Les vaisseaux déjà à quai gardent leur bouclier. Vérifier une attaque entre deux flottes à quai, le retour des deux commandants, le nom chez le seul capitaine attaqué et l’absence de trace chez un tiers. Aucune variable. | 155, 159, 161, 165 | Arrêter les écritures et sauvegarder. Exécuter `migrations/return/166_meeting_attack.sql` en transaction puis remettre le code précédent, avant les retours de la 165 et de la 161. Les batailles ouvertes se poursuivent. L’historique garde la fin du rendez-vous et les messages gardent leur texte. |
| 167 | `167_chassis_recycle.sql` | Ordre de recyclage des Forgés (O5.44, SCHEMA §167). Arrêter les écritures et sauvegarder. Livrer la migration, la simulation, l’API et le client ensemble : l’ancien serveur ne lit pas la colonne, le nouveau en a besoin. Vérifier qu’un ordre baisse la population, rend la matière au décompte et s’arrête. Aucune donnée modifiée, aucune nouvelle variable. | 120, 144 | API et simulation arrêtées, restaurer `forget_colony_orders()` sans la nouvelle colonne, retirer `bodies.chassis_recycle` et sa ligne de `schema_migrations` (texte exact en tête de la migration), puis remettre le code précédent. Un ordre en attente est perdu, rien n’avait été pris. |
| 169 | `169_lasting_debris.sql` | Des débris qui durent (O4.26, SCHEMA §169, DAT §14.193). Traiter les événements échus, arrêter les écritures et sauvegarder. Utiliser le migrateur du jeu à la vitesse de l’univers : il solde chaque champ et chaque coque aux anciens taux, à un seul instant, sans perdre de vaisseau. Livrer simulation, API et client ensemble. Vérifier la masse d’un champ avant et après, un vaisseau à quai sans usure, un décollage et un atterrissage sous un champ avec un seul choc chacun. Aucune variable. | 017, 101, 102, 150, 163 | Arrêter les écritures. Dans une transaction, donner l’instant du jeu et la vitesse avec `set_config` (`atg.return_ms`, `atg.return_scale`), exécuter `migrations/return/169_lasting_debris.sql`, puis remettre le code précédent. Les champs gardent leur masse. Les auteurs des anciens largages ne reviennent pas. |
| 170 | `170_retool_crew.sql` | Équipe sur un changement d’outillage et sur la transformation d’une mine (O5.46, SCHEMA §170, DAT §14.194). Arrêter les écritures et sauvegarder. Utiliser le migrateur du jeu à la vitesse de l’univers : il écrit dans la même transaction les conditions des travaux déjà ouverts, sans déplacer leur date. Livrer simulation, API et client ensemble. Vérifier qu’un changement en cours garde sa date puis accepte une équipe. Aucune variable. | 149, 154, 164 | Rappeler les équipes des changements et des transformations, arrêter les écritures, exécuter `migrations/return/170_retool_crew.sql` en transaction puis remettre le code précédent. Le retour refuse tant qu’une équipe y est ordonnée. Dates, avancement et matières restent. |
| 171 | `171_burn_stock.sql` | Incinérer un surplus dans une fonderie (O5.45, SCHEMA §171, DAT §14.192) : `works.kind` accepte `burn`, index `works_burn`. Aucune ligne existante ne change. Arrêter les écritures et sauvegarder. Livrer migration, simulation, API et client ensemble : l’ancien code ne connaît pas ce genre de travail. Vérifier qu’un propriétaire ordonne une incinération depuis la fenêtre des stocks puis l’arrête. Aucune variable. | 154, 170 | Arrêter chaque incinération dans le jeu, arrêter les écritures, exécuter `migrations/return/171_burn_stock.sql` en transaction puis remettre le code précédent. Le retour refuse tant qu’une incinération est ouverte et retire les reçus des incinérations arrêtées. |
| 173 | `173_battle_cargo.sql` | Cargaison intacte dans `junk_fields.floating` (O4.27, SCHEMA §173, DAT §14.224). Arrêter les écritures, sauvegarder et livrer la migration, la simulation, l’API et le client ensemble. Vérifier un ancien champ, puis une perte avec ramassage partiel et la vue à distance. Aucune variable de service. | 017, 169 | Écritures arrêtées, en transaction, régler `atg.return_ms` et `atg.return_scale` comme en 169 puis appliquer `migrations/return/173_battle_cargo.sql`. Le retour refuse tout lot encore disponible. Attendre sa disparition ou le ramasser dans le jeu. Remettre ensuite le code précédent. Les débris et les reçus restent. |

| 172 | `172_ground_leaflet.sql` | Reddition pendant un assaut (O4.24, SCHEMA §172, DAT §14.222). Traiter les heures échues, arrêter les écritures et sauvegarder. Livrer ensemble migration, simulation, API et client. Vérifier la réponse à échéance, le refus d’une deuxième offre et le retrait d’une coque après cession. Aucun changement des lignes existantes, aucune variable. | 044, 146, 155 | Laisser finir les assauts ayant reçu une offre. Arrêter les écritures, exécuter `migrations/return/172_ground_leaflet.sql` en transaction puis remettre le code précédent. Le retour refuse tant qu’un de ces assauts reste ouvert. Les biens, les droits de sortie et les titres restent acquis. |

| 175 | `175_autonomous_mine.sql` | Mine générique autonome (O5.51, SCHEMA §175). Traiter les événements échus, arrêter les écritures et sauvegarder. Utiliser le migrateur du jeu à la vitesse de l’univers. Livrer simulation, API et client ensemble. Vérifier les douze stocks à la coupure, la contrainte `buildings_autonomous_mine`, les équipes libérées et les chantiers inchangés. Aucune nouvelle variable. | 147, 156, 157, 163, 170 | Écritures arrêtées, exécuter `migrations/return/175_autonomous_mine.sql` en transaction. Le retour retire la contrainte sans réaffecter les personnes. Recalculer les débits avec le code de retour avant la reprise. Pour retrouver les affectations, restaurer ensemble la sauvegarde et le code correspondant. |

| 174 | `174_people_rescue.sql` | Secours civil (O3.18, SCHEMA §174, DAT §14.225). Arrêter les écritures, sauvegarder et migrer. Livrer simulation, API et client ensemble. Vérifier les mondes où seuls les Forgés restent, le prix avant accord, les arrivants et les réserves après accord, puis le délai commun à deux mondes. Aucune variable. | 022, 042, 074, 120, 128, 155 | Arrêter les écritures et sauvegarder dates et droits. En transaction, exécuter `migrations/return/174_people_rescue.sql`, puis remettre le code précédent. Les visites, droits et dates disparaissent. Les habitants et les stocks restent. Restaurer les dates et droits en cas de réinstallation. |

**Retrait de 153 avant usage**, écritures et simulation arrêtées. Vérifier
l’absence de `ships.line_course` et de `bodies.line_toll` non nuls et de
tout événement `line_watch` ou `line_ready`. En présence de l’un de ces
éléments, restaurer la sauvegarde et les versions correspondantes. Sinon,
retirer dans une même transaction les déclencheurs `line_custody` sur
`ships`, `line_title` et `line_arrival` sur `bodies`, leurs fonctions
`clear_line_course()`, `clear_line_toll()` et `wake_line_watch()`, les
index `ships_line_wave` et `line_watches` et les deux colonnes.
Ne jamais retirer la destination d’un vaisseau en escale.

Retour arrière de la migration 131, API et worker arrêtés. L’ancien code
ne lit ni les salaires, ni les levées, ni les dépôts en carburant : les trois
comptes ci-dessous doivent valoir 0 avant de continuer. Sinon, relancer le
nouveau code, laisser ces affaires se conclure ou être retirées, et
recommencer.

```sql
SELECT
  (SELECT count(*) FROM bourse_trips WHERE reward_fuel IS NOT NULL) AS salaires,
  (SELECT count(*) FROM bourse_options WHERE exercise_fuel IS NOT NULL) AS levees,
  (SELECT count(*) FROM exchange_bids b JOIN exchange_listings l ON l.id = b.listing_id
    WHERE l.status = 'open' AND EXISTS (SELECT 1 FROM jsonb_array_elements(b.deposit) d
      WHERE d->>'resource' <> l.resource)) AS offres_sous_pli;
```

Exécuter ensuite, en une seule transaction, l’instruction
`CREATE OR REPLACE VIEW bourse_locks` de `088_bourse_terms.sql`, puis :

```sql
ALTER TABLE manual_offers DROP COLUMN fuel, DROP COLUMN paid;
ALTER TABLE exchange_listings DROP COLUMN fuel_rates;
ALTER TABLE exchange_bids DROP COLUMN deposit;
ALTER TABLE bourse_trips DROP COLUMN reward_fuel, DROP COLUMN reward_fuel_mt;
ALTER TABLE bourse_options DROP COLUMN exercise_good_mt, DROP COLUMN exercise_fuel,
  DROP COLUMN exercise_fuel_mt, DROP COLUMN exercise_fuel_bond_mt, DROP COLUMN exercise_rate;
ALTER TABLE bourse_premiums DROP COLUMN fuel, DROP COLUMN fuel_mt, DROP COLUMN fuel_fee_mt;
DELETE FROM schema_migrations WHERE name = '131_fuel_last_payments.sql';
```

Les contraintes partent avec leurs colonnes. Une proposition
encore ouverte et signée en carburant redevient payable dans le seul bien
demandé : la faire annuler avant le retour
(`SELECT count(*) FROM manual_offers WHERE fuel IS NOT NULL AND status = 'open'`).
L’historique perd la part en carburant des primes et le détail payé des
propositions ; les réclamations déjà créées en carburant restent des
réclamations ordinaires.

Les numéros absents entre les groupes sont réservés et ne désignent pas des
migrations manquantes. Appliquer le lot complet sur une base de développement
isolée, relancer le migrateur pour contrôler l'idempotence, puis démarrer
l'API et le worker avec le même code. Préserver la sauvegarde, les
inventaires et la file de travail lors d'un retour en arrière.

- O2.29 et O2.30. Aucune migration, aucune variable. Déployer l'API, le worker
  et le client ensemble. En cas de retour à la version précédente, une étape à
  deux vitesses garde ses dates de départ et d'arrivée, mais l'ancien code
  place le vaisseau en ligne droite entre les deux : positions, interceptions
  et réservoir pendant le trajet sont alors approchés jusqu'à l'arrivée.
- O2.52. Aucune migration, aucune variable. Déployer l'API, le worker et le
  client ensemble : pendant un trajet, `ships.fuel` garde la quantité prévue à
  l'arrivée, et le nouveau code en déduit le réservoir réel. Les trajets en
  cours arrivent avec la même quantité. Un retour à la version précédente est
  possible à tout moment : la jauge des vaisseaux en vol montre de nouveau la
  quantité de l'arrivée.
- O4.25 et O5.26. Aucune migration, aucune variable. Déployer l'API, le worker
  et le client ensemble : les garnisons dépensent dès lors des matières à chaque
  tir, et un monde sans minerai ne tire plus. Vérifier sur un monde défendu que
  la garnison annonce sa part de feu. Un retour à la version précédente est
  possible à tout moment : les tirs redeviennent gratuits, les quittances
  écrites dans les rapports restent sans effet.
- O1.99. Déployer l’API et le client ensemble. Aucune migration ni variable
  supplémentaire. Au passage au calcul privé, l’heure locale et la météo des
  mondes existants peuvent changer une fois. Conserver ensuite `UNIVERSE_SEED`
  pour garder leurs heures, leur durée du jour et leur météo. Vérifier la
  lecture par le propriétaire et par un télescope de niveau 2 à portée
  (O2.53). Vérifier que la production reste privée et qu’un refus après
  retrait du partage est identique à celui d’un monde absent. Un retour arrière conjoint rétablit le calcul local et
  retire le bulletin.

## Services à déployer (au premier déploiement)

Pour O6.74 (§14.231), déployer ensemble l’API et la boucle de simulation pour que les tirs manuels et automatiques prennent les mêmes verrous. Aucune migration ni variable supplémentaire.

Pour les prévisions de population (O1.100), déployer ensemble les trois services ci-dessous. Aucune migration ni variable supplémentaire. Vérifier les colonnes dans le Bilan du propriétaire et le refus du détail à un autre joueur.

- API (`@atg/server`, entrée `dist/api/index.js`).
- Tick worker (`@atg/server`, entrée `dist/worker/index.js`) — au moins un
  processus ; plusieurs instances sont sûres (SKIP LOCKED).
- Client statique (`@atg/client`, `dist/`).

## Variables/secrets à provisionner (jamais dans le dépôt)

| Variable | Rôle | Obligatoire |
|---|---|---|
| `DATABASE_URL` | connexion PostgreSQL production | oui |
| `SESSION_SECRET` | signature des cookies de session (≥ 32 car., dédié) | oui |
| `UNIVERSE_SEED` | graine de l'univers de production (fixée UNE fois, ne change jamais) | oui |
| `LUCK_PEPPER` | secret du tirage de pocket-luck §2.2b (≥ 16 car., dédié) — anti-farming multi-starter ; **rotatable** sans re-générer les poches | oui |
| `ATG_DEV_CLOCK` | Laisser absente sur tous les services déployés. Seul `NODE_ENV=development` avec la valeur exacte `1` permet le réglage de la partie locale. | non |
| `TIME_SCALE` | vitesse de l’horloge du jeu, la même pour l’API et le worker. En préproduction et en production : 4, soit un jour de jeu en six heures réelles. Absente, elle vaut 4 ; toute autre valeur refuse le démarrage (O6.54) | non |
| `NODE_ENV` | `staging` ou `production` sur les environnements déployés : impose l’horloge ci-dessus et des secrets propres. Sans elle, la vitesse retombe à 1 et les secrets du développement sont acceptés | oui |
| `API_PORT`, `CLIENT_ORIGIN`, `TICK_MS` | voir `game/.env.example` | non (défauts) |
| `ATG_TEST_ENDPOINTS` | **NE JAMAIS provisionner en production** — instrumentation E2E (§15) | interdit en prod |
| `CENSUS_PER_DAY` | cadence du census global (entier > 0, défaut 4 [TUNE]) | non (défaut) |

Avec `NODE_ENV` à `staging` ou `production`, le serveur refuse de démarrer si
`SESSION_SECRET`, `UNIVERSE_SEED` ou `LUCK_PEPPER` manque, est vide, trop court
ou garde la valeur du développement. Le message nomme chaque variable en faute,
jamais une valeur. La règle vaut pour l’API, le worker et la migration :
définir les trois avant la première migration.

Le seed et la préparation des démonstrations (`prepareCareer.ts`) ne
s’exécutent jamais sur ces environnements : ils créent des comptes dont le mot
de passe est écrit dans le dépôt, et s’arrêtent avant d’ouvrir la base. Aucune
donnée de référence n’en dépend : les migrations posent le schéma et ses
valeurs, l’univers naît avec les inscriptions des joueurs. `pnpm runDev` et
`pnpm resetDb` appellent le seed : ils ne servent pas au déploiement.

## Tâches de vérification post-déploiement

- Remise des vaisseaux (registre, DAT §14.92) : un monde sans spatioport actif refuse la remise, avec une phrase qui nomme le spatioport. Une coque déjà remisée sur un monde sans aucun spatioport peut en ressortir. Déployer le serveur et le client ensemble.

- Après la migration 118 et le premier passage du worker, `SELECT count(*) FROM bodies WHERE body_type='star' AND star_flare_fraction IS NULL` renvoie 0.
1. `GET /health` → 200 `{status:"ok"}` ; `GET /ready` → 200 `{db:"ok"}`.
2. `SELECT count(*) FROM schema_migrations` = nombre de fichiers de
   migrations du code déployé.
3. Le worker journalise ses ticks et la table `events` ne laisse pas
   d'événements échus non traités au-delà d'un tick.

- O6.54 : aucune migration. Définir `NODE_ENV` sur l’API et le worker, retirer tout `TIME_SCALE` différent de 4, puis vérifier au démarrage qu’aucun refus n’apparaît.
- O5.20 : aucune migration. Déployer l’API et le client ensemble : la confirmation et l’annulation d’un dossier exigent la part des gisements, une page restée ouverte doit relire le registre. Les dossiers antérieurs se lisent 100 %. Un retour arrière ignore `depositPercent` dans les conditions : un dossier réduit encore ouvert serait livré entier, les annuler d’abord.
- O5.21 : aucune migration. Déployer l’API, le worker et le client ensemble : le worker note l’arrêt d’un trajet, l’API sert `GET /galaxy/sight` et les nouveaux refus. Un retour arrière laisse la clé `orbital_stop` dans `bodies.config`, sans effet.
- O1.77 : aucune migration, aucune variable. Déployer l’API et le client ensemble : l’API sert `ledger` avec le détail d’un monde. Avec une ancienne API, le nouveau client garde le stock et le solde et dit que le détail n’est pas disponible.
- O5.22 : aucune migration ; les mondes moyens sans gouverneur prennent le nouveau taux à leur prochain recalcul.
- Équipes de service, cinq corrections : aucune migration. Déployer l’API, le worker et le client ensemble. Un ordre automatique déjà arrêté faute de place attend que le capitaine le reprenne.
- Quai ouvert qui le reste : aucune migration, aucune variable. Déployer l’API et le worker ensemble : l’ancien worker baisse le service d’un port sans noter les quais déjà ouverts. Un retour arrière laisse la clé `open_quays` dans `bodies.config`, sans effet.
- Secrets d’un environnement déployé : aucune migration. Définir `SESSION_SECRET`, `UNIVERSE_SEED` et `LUCK_PEPPER` propres à l’environnement avant de lancer la migration, l’API et le worker.
- O1.79, qui répond et crédits : aucune migration, aucune variable. Déployer l’API et le client ensemble.
- Comptes de démonstration : aucune migration, aucune variable. Ne lancer ni le seed ni `prepareCareer.ts` en préproduction ou en production ; les deux refusent quand `NODE_ENV` y est posé.
- Registre d’un Crusader (O1.77) : aucune migration, aucune variable. Déployer l’API et le client ensemble.
- Étapes des travaux (O1.81) : aucune migration, aucune variable. Déployer l’API, le worker et le client ensemble. Les chantiers déjà ouverts prennent la durée de la règle. Avec une ancienne API, le nouveau client montre un chantier semi-fini. Un retour arrière laisse les clés `worksMs` et `worksFrom` dans `buildings.config`, que l’ancien code ignore.

- Réoutillage (O5.36). Livrer ensemble API, client et traitement des événements. Aucune migration ni variable. Vérifier deux mines du même monde. Un retour arrière ignore la marque du monde et permet de réutiliser le privilège.
- Une information, une place (O1.115) : aucune migration, aucune variable. API et client se déploient sans ordre imposé : une ancienne API laisse un monde sous scellés choisissable au recrutement et refuse toujours l’ouverture ; un ancien client ignore la marque. Vérifier qu’un monde scellé paraît indisponible au recrutement.

## Risques connus

- `UNIVERSE_SEED` de production doit être unique et secret avant le premier
  lancement : il détermine tous les rolls de génération.
- `LUCK_PEPPER` de production doit être dédié et secret : s'il fuite, le
  farming des rolls multi-starter redevient possible hors-ligne. Contrairement
  à `UNIVERSE_SEED`, il PEUT être tourné à tout moment (les poches déjà nées
  ne bougent pas — seule la géométrie dépend d'`UNIVERSE_SEED`) : une rotation
  ne fait que re-tirer la luck des FUTURES inscriptions.
- Sur un téléphone en version pour ordinateur, le jeu s'ouvre dans un cadre de
  sa propre origine (DAT §14.228). Un hébergeur qui ajoute `X-Frame-Options` ou
  `frame-ancestors` doit autoriser cette origine (`SAMEORIGIN`, `'self'`).
  Sinon, ce téléphone garde la mise en page d'une petite fenêtre.
