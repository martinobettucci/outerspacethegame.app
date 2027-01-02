/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.218 | docs/MANUAL_PLAN.md §10.207 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.214 | docs/MANUAL_PLAN.md §10.203 */
/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§16–18, 28–29, 32 | docs/ANIMATION.md §31 | docs/DAT.md §14.215 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.226 | docs/MANUAL_PLAN.md §10.204 | docs/AUDIO_PLAN.md §20 */
/** @spec docs/BACKLOG.md#O5-44 | docs/DESIGN_GUIDE.md §3.2-v2 n | docs/DAT.md §14.191 | docs/DESIGN_SYSTEM_APP.md §14.193 | docs/MANUAL_PLAN.md §10.171 */
/** @spec docs/BACKLOG.md#O5-39 | docs/GAME_BOOK.md §10 | docs/DESIGN_GUIDE.md §3.2-v2 n | docs/DAT.md §14.180 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.180 | docs/MANUAL_PLAN.md §10.157 */
/** @spec docs/BACKLOG.md#O5-40 | docs/DESIGN_GUIDE.md §6.4 | docs/DAT.md §14.183 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.183 | docs/MANUAL_PLAN.md §10.160 */
/** @spec docs/BACKLOG.md#O2-53 | docs/DAT.md §14.160 | docs/GAME_BOOK.md §4 | docs/DESIGN_SYSTEM.md §9 | docs/DESIGN_SYSTEM_APP.md §14.151 | docs/MANUAL_PLAN.md §10.141 */
/** @spec docs/BACKLOG.md#O5-34 | docs/DAT.md §14.153 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.157 | docs/MANUAL_PLAN.md §10.134 */
/** @spec docs/BACKLOG.md#O3-10 | docs/EXCHANGE.md §§11–12 | docs/DAT.md §14.152 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.124, 14.142, 14.156 | docs/MANUAL_PLAN.md §10.133 */
/** @spec docs/BACKLOG.md#O5-30 | docs/BACKLOG.md#O5-31 | docs/DESIGN_GUIDE.md §§6.1–6.3 */
/** @spec docs/BACKLOG.md#O1-40 | docs/DESIGN_SYSTEM_APP.md §§14.47/14.54 | docs/BROADCAST.md §7.4 | docs/OVERHAUL.md §O1.40 | docs/MANUAL_PLAN.md §10.32 */
import { LAND_UPKEEP_CELLS, WEATHER_TELESCOPE_LEVEL, TERRAFORM_HOURS, TERRAFORM_CORES, PROBE } from '@atg/shared';
import type { CodexBuildingEntry } from './codexBuildings';
export const buildingGuideFr: Record<string, CodexBuildingEntry> = {
  solar_field: {
    role: 'Produit des piles grâce au soleil, même la nuit. Les nuages et les tempêtes réduisent la production.',
    instances: 'single',
    note: 'Un seul par planète, sur une case. Aucun personnel ni cristal nécessaire.',
  },
  wind_turbine: {
    role: 'Plus le vent souffle, plus elle produit de piles. Une tempête peut compenser le manque de soleil.',
    instances: 'single',
    note: 'Une seule par planète dotée d’une météo, sur une case. Aucun personnel ni cristal nécessaire.',
  },
  artificial_land: {
    role: 'Une plateforme au bord du rivage\u00a0: chaque niveau ouvre une parcelle de plus pour d’autres bâtiments.',
    instances: 'single',
    note: `Une seule par planète, sans case. Aucune équipe. Elle consomme ${LAND_UPKEEP_CELLS} piles par jour pour chaque parcelle ouverte.`,
  },
  telescope: {
    role: 'Étend à chaque niveau la distance à laquelle ce monde voit les autres planètes et peut les observer.',
    instances: 'single',
    note: `Un par monde, sur une case. Dès le niveau ${WEATHER_TELESCOPE_LEVEL}, son équipe lit sur la carte le bulletin météo de chaque monde à portée.`,
  },
  probe_pad: {
    role: 'Construit des sondes à voile solaire sans équipage. Elles restent en vol stationnaire jusqu’à leur départ en exploration.',
    instances: 'single',
    // @spec docs/BACKLOG.md#O5-25 | docs/DESIGN_GUIDE.md §3.4.1
    note: `Une seule par planète, sans case. Son niveau fixe les départs de sondes d’une journée : ${PROBE.startsPerDay.pad.join(', ')} avec un équipage complet.`,
  },
  depot: {
    role: 'Augmente la capacité de stockage des ressources en tonnes.',
    instances: 'multiple',
    note: 'Les capacités de tous les dépôts s’additionnent.',
  },
  warehouse: {
    role: 'Abrite les objets et les véhicules. Les biens remisés ne consomment rien.',
    instances: 'multiple',
    note: 'Chaque entrepôt ajoute des places pour les véhicules et les objets.',
  },
  mine: {
    role: 'À la construction, choisissez une matière de base. La mine exploite un gisement ou recueille des traces en l’absence de gisement naturel.',
    instances: 'multiple',
    note: 'Plusieurs mines sont possibles, avec un seul extracteur par gisement.',
  },
  farm: {
    role: 'Produit les vivres dont dépend la survie des colons.',
    instances: 'multiple',
    note: 'Une nourriture par niveau, côte à côte. Chaque ferme augmente le débit.',
  },
  waterworks: {
    role: 'Synthétise l’eau. Son épuisement déclenche le compte à rebours le plus court.',
    instances: 'multiple',
    note: 'Chaque station augmente le débit.',
  },
  smelter: {
    role: 'Transforme le minerai en aciers destinés aux constructions et aux coques.',
    instances: 'multiple',
    note: 'Chaque fonderie augmente le débit.',
  },
  crystal_extractor: {
    role: 'Extrait le cristal associé au climat de ce monde depuis son gisement.',
    instances: 'multiple',
    note: 'Plusieurs extracteurs sont possibles, à raison d’un seul par gisement.',
  },
  refinery: {
    role: 'Transforme les cristaux en piles à combustible, monnaie des routes spatiales.',
    instances: 'multiple',
    note: 'Chaque raffinerie augmente le débit.',
  },
  fuelcell_plant: {
    role: 'Produit des piles à combustible deux fois plus vite qu’une raffinerie.',
    instances: 'multiple',
    note: 'Chaque usine augmente le débit.',
  },
  spaceport: {
    role: 'Gère l’atterrissage des visiteurs sur des quais dont la taille dépend du niveau.',
    instances: 'multiple',
    note: 'Les quais de tous les spatioports actifs s’additionnent.',
  },
  workshop: {
    role: 'Recycle les Forgés sur commande, puis révise les usés avant d’en construire de nouveaux. Répare automatiquement vos coques à quai. Les visiteurs commandent des points de coque dans Services du port. L’atelier utilise d’abord de l’acier léger, puis du lourd. Il fabrique aussi les accessoires des coques remisées.',
    instances: 'single',
    note: 'Le meilleur atelier assure les réparations. Un second n’ajoute aucun effet. Si le port use les coques, l’atelier garde vos coques intactes en état et ne facture que l’acier de cette usure.',
  },
  market: {
    role: 'Ouvre des emplacements de commerce à prix fixe puis, aux niveaux supérieurs, des fonds de liquidité.',
    instances: 'multiple',
    note: 'Chaque marché apporte ses propres emplacements.',
  },
  residential: {
    role: 'Permet aux Humains et aux Vess d’avoir des enfants. Les naissances n’ajoutent aucun Forgé.',
    instances: 'single',
    note: 'La natalité dépend du niveau du quartier. Développez le quartier existant.',
  },
  lab: {
    role: 'Produit des médicaments pour limiter la maladie et les décès qui en résultent.',
    instances: 'single',
    note: 'Un laboratoire par monde.',
  },
  clinic: {
    role: 'Réduit l’indice de maladie, un rôle crucial sur les mondes très peuplés.',
    instances: 'single',
    note: 'Une clinique par monde. Son niveau fixe la réduction.',
  },
  obs_station: {
    role: 'Dôme qui guide les petites coques de combat près de son monde.',
    instances: 'single',
    note: 'Une station par monde.',
  },
  shipyard: {
    role: 'Construit des coques jusqu’à la taille autorisée par son niveau.',
    instances: 'multiple',
    note: 'Plusieurs chantiers peuvent assembler des coques en parallèle.',
  },
  military_district: {
    role: 'Forme les unités terrestres et soutient la garnison.',
    instances: 'multiple',
    note: 'Chaque district augmente la production et les places de garnison.',
  },
  weapon_foundry: {
    role: 'Forge les armes lourdes des unités et des vaisseaux.',
    instances: 'multiple',
    note: 'Les productions des arsenaux s’additionnent.',
  },
  research_center: {
    role: 'Réduit le coût des études sur son propre monde.',
    instances: 'single',
    note: 'Un centre par monde.',
  },
  diplomatic_district: {
    role: 'Donne droit à plus d’appels par jour et de partages simultanés.',
    instances: 'single',
    note: 'Un district par monde.',
  },
  casino: {
    role: 'Augmente la part des frais qui revient au casino dans les réserves d’échange.',
    instances: 'single',
    note: 'Un casino par monde.',
  },
  commerce_district: {
    role: 'Renforce le commerce local et augmente les plafonds du marché.',
    instances: 'single',
    note: 'Un district par monde.',
  },
  faction_hq: {
    role: 'Le quartier général actif permet de fonder une faction et de ratifier sa charte.',
    instances: 'single',
    note: 'Un quartier général par monde.',
  },
  stargate_yard: {
    role: 'Assemble les portes stellaires pour des traversées instantanées du réseau.',
    instances: 'single',
    note: 'Un chantier par monde. Chaque niveau offre une construction de porte simultanée.',
  },
  terraformer: {
    role: 'Améliore définitivement la qualité du monde une seule fois.',
    instances: 'single',
    note: `Sur un monde civique, ouvrez Vérifier le financement. Réglez chaque livraison, contrôlez le solde puis confirmez. Prévoyez ${TERRAFORM_CORES} colonisateurs terminés et entreposés sur la planète. Le premier paiement fixe le prix de recherche. Gardez le contrôle du terraformeur actif pendant tout le cycle. À plein service, le cycle dure ${TERRAFORM_HOURS} heures de jeu. Le service au démarrage fixe la durée. Une amélioration ou une démolition arrête le cycle. La limite de population progresse définitivement d’un rang, jusqu’à A, sans changement des gisements. Chaque monde peut en bénéficier une fois.`,
  },
  artificial_planet_yard: {
    role: 'Assemble la coque d’un habitat orbital.',
    instances: 'single',
    note: 'Un chantier par monde. Un gouvernement industriel peut financer les recherches en plusieurs livraisons. La première fixe le prix réduit. Les paiements confirmés sont dépensés, restent attachés à la planète si elle change de propriétaire et ne financent jamais la construction.',
  },
};
