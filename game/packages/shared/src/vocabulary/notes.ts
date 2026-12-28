/** @spec docs/BACKLOG.md#O5-40 | docs/DESIGN_GUIDE.md §6.4 | docs/DAT.md §14.183 */
/** @spec docs/BACKLOG.md#O5-29 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.164 */
/** @spec docs/BACKLOG.md#O5-30 | docs/BACKLOG.md#O5-31 | docs/DESIGN_GUIDE.md §§6.1–6.3 */
/** @spec docs/BACKLOG.md#O1-85 | docs/DESIGN_GUIDE.md §10.1 | docs/DESIGN_SYSTEM_APP.md §14.139 */
/** @spec docs/BACKLOG.md#O5-27 | docs/DESIGN_GUIDE.md §5.1 */
/** @spec docs/BACKLOG.md#O2-50 | docs/GEAR_CATALOG.md §1 | docs/DAT.md §14.139 */
/** @spec docs/BACKLOG.md#O1-52 | docs/GEAR_CATALOG.md §4–6 | docs/DESIGN_GUIDE.md §5.1/§8.2/§10.1 | docs/DESIGN_SYSTEM_APP.md §14.109 | docs/DAT.md §14.93 */
import { BUILDINGS, type BuildingKey } from '../buildings.js';
import { GEAR } from '../items.js';
import { PROBE, UPGRADE_EFFECTS } from '../ships.js';
import { UNITS, type UnitKey } from '../units.js';
import type { Language } from './terms.js';

/** The English text stays next to the figures it describes, in each catalogue.
 * notes.test.ts requires a French line for every key, with the same figures. */
const [holdL1, holdL2] = UPGRADE_EFFECTS.cargo.containersMult;
const french = (value: number) => String(value).replace('.', ',');

const gearNotesFr: Record<string, string> = {
  colonizer:
    'Noyau de terraformation. Emportez-le vers un monde sauvage pour y fonder une colonie. Le premier de chaque monde est gratuit.',
  advanced_refueling_system: 'Double collecteur d’amarrage. Deux sondes ravitailleuses peuvent s’y raccorder à la fois.',
  harvest_rig:
    'Collecteur stellaire et treuil Nox. Surveillez la chaleur, ou montez une protection radio avant une traction toxique.',
  junk_collector: 'Ramasse les champs de débris à la dérive, 30 T/jour.',
  claim_rig: 'Revendique les épaves sans propriétaire après deux heures passées à proximité.',
  metamorphic_hull:
    'Treillis à réécriture moléculaire. Permet l’adaptation au climat. Monté gratuitement sur chaque coque neuve. Démontez-le pour libérer l’emplacement.',
  electrolyzer: 'Sépare l’eau en oxygène et en hydrogène. Consomme du carburant en marche.',
  electrolyzer_l2: 'Travaille dans les deux sens. Produit aussi de l’eau à partir d’oxygène et d’hydrogène.',
  cell_decompressor: 'Convertit une pile à combustible en carburant de propulsion. Un jour à l’arrêt, sans combustion.',
  vivarium: 'Jardin sous scellés. Produit de la nourriture à partir d’oxygène. L’éclairage consomme du carburant.',
  heat_recycler: 'Récupère la chaleur perdue. Consommation en vol stationnaire −15 %.',
  cryo_larder: 'Réserves en grand froid. Capacité de provisions de l’équipage +50 %.',
  docking_clamps: 'Amarres renforcées. Durée de séjour dans un port étranger ×2.',
  signal_mirror: 'Optique repliée. Portée d’observation du vaisseau de 20 à 60 pc.',
  probe_cradle: 'Emporte des sondes prêtes à partir et les lance à l’arrêt.',
  beacon_transponder: 'Montre le vaisseau, sa position et sa route aux amis du capitaine, à toute distance. Éteinte à la pose.',
  survey_suite: 'Instruments de terrain. +1 niveau de renseignement en vol stationnaire (plafond N2).',
  ballast_shielding: 'Chicanes cinétiques. Dégâts dans les champs de débris −50 %.',
  flare_dampers:
    'Tissage ablatif. Usure due aux champs stellaires et aux éruptions −50 % (s’ajoute à l’adaptation de la coque).',
  trim_vanes: 'Équilibrage de la charge. Pénalité de masse réduite de moitié.',
  berth_module: 'Couchettes superposées. Capacité de passagers +25 %.',
  course_optimizer: 'Calculateur de route. Consommation en trajet −10 %.',
  cargo_netting: 'Filets arrimés. +1 conteneur.',
  mooring_winch: 'Amarres motorisées. Durée de sortie d’entrepôt réduite de moitié.',
  bilge_purifier: 'Recyclage en circuit fermé. Consommation vitale de l’équipage −25 %.',
  stargate_caller: 'Négociation avec les portes. Péages des portes étrangères −25 %.',
  salvage_grapnel: 'Pince et câble. Revendication des épaves deux fois plus rapide.',
  haggler_matrix: 'Calculs de négoce. Prix pratiqués à bord −10 %.',
  ore_hopper: 'Large ouverture. Ramassage des débris +50 %.',
  solar_sails: 'Toile stellaire. Vol stationnaire gratuit à moins de 8 pc d’une étoile.',
  escape_thrusters: 'Poussée immédiate. Alarme de fuite automatique à 40 %.',
  gyro_stabilizers: 'Volant d’inertie sur cardans. Usure à l’atterrissage −50 %.',
  cell_cracker: 'Convertit en vol les piles à combustible en carburant de propulsion. La soute sert de réservoir.',
  arc_furnace: 'Fond les débris en acier léger. L’arc consomme du carburant.',
  med_synth: 'Prépare des soins de terrain à partir d’eau et de phosphore.',
  fab_bay: 'Ateliers embarqués. Répare la coque avec l’acier de la soute, en consommant du carburant.',
  electrolysis_vat: 'Électrolyse par lots à l’arrêt. Meilleur rendement, sans combustion.',
  hydroponic_run: 'Jardin tranquille. Nourriture par lots à partir d’oxygène, sans combustion.',
  smelting_run: 'Fonte par lots à l’arrêt. Débris convertis en acier, meilleur rendement.',
  apothecary_still: 'Distillation lente. Médicaments par lots, sans combustion.',
  salvo_router: 'Met les circuits de tir en parallèle pour un tir en éventail ou perforant.',
  repair_cassette: 'Pièces de campagne scellées pour une réparation en vol, sans occuper la soute.',
  hull_patch_kit: 'Plaques et mastic. Une journée de réparation rend un quart de la coque.',
  ram_scoop: 'Récolte en route le carburant des champs stellaires. La traversée ronge la coque.',
  gravity_sling: 'Profite au départ du puits d’une étoile. De la vitesse contre des dégâts à la coque.',
  jump_primer: 'Chargez à l’arrêt, puis sautez. Vitesse accrue pendant trois fois la durée de charge.',
  kedge_winch: 'Hale la coque sur le vide. Le fond du réservoir prolonge le halage.',
  deep_scan_pulse: 'Impulsion d’une demi-journée. Relevé stratégique du monde observé le plus proche.',
  cryo_stasis_pod: 'Sommeil profond. Survie et vieillissement suspendus. Dix minutes pour se réveiller.',
  cargo_l1: `Coques cargo uniquement. Soute de base ×${french(holdL1)} avant les filets.`,
  cargo_l2: `Coques cargo uniquement. Soute de base ×${french(holdL2)} avant les filets.`,
  engine_l2: 'Vitesse ×1,15.',
  engine_l3: 'Vitesse ×1,30.',
  armor_l2: 'Coque ×1,3.',
  armor_l3: 'Coque ×1,6.',
  fuel_l2: 'Réservoir ×1,5.',
  fuel_l3: 'Réservoir ×2,0.',
  obs_l2: 'Étend la portée d’interception et améliore la visée.',
  obs_l3: 'Portée d’interception et précision de visée maximales.',
  weapon_l2: 'Batteries antivaisseaux et de surface renforcées.',
  weapon_l3: 'Puissance maximale pour toutes les batteries de cette coque.',
};
const planNoteFr =
  'Usage unique dans l’ADN technologique d’un monde habité. La construction se paie séparément.';

const buildingEffectsFr: Record<BuildingKey, string> = {
  solar_field: 'quelques piles à combustible grâce au soleil, moins sous les nuages. Un par planète, sans équipe',
  wind_turbine: 'quelques piles à combustible grâce au vent. Une par planète avec météo, sans équipe',
  artificial_land: 'une parcelle de plus par niveau à côté de la terre principale. Une par planète, sans équipe, consomme des piles chaque jour',
  telescope: 'portée +200 pc par niveau. 1 seul par monde, exactement 1 case',
  // @spec docs/BACKLOG.md#O5-25 | docs/DESIGN_GUIDE.md §3.4.1
  probe_pad: `construit des sondes, ${PROBE.startsPerDay.pad.join('/')} départs par jour selon le niveau, une seule par planète, sans case`,
  depot: '+200/400/600 T de stockage en vrac',
  warehouse:
    'réserve de véhicules et d’objets. N1 = 2 L / 4 M / 6 S véhicules + 50 objets. N2 ×2, N3 ×3. Stationnement allié réglable. Le contenu ne consomme rien',
  mine: 'extraction de base 10/20/40 T/jour × E. 1 extracteur au plus par gisement',
  farm: 'nourriture 10/20/40 lots/jour × E, jusqu’à 1/2/3 nourritures côte à côte',
  waterworks: 'eau 10/20/40 lots/jour × E (une recette par station)',
  smelter: 'acier (léger ou lourd) 10/20/40 lots/jour × E (une recette par fonderie)',
  crystal_extractor: 'cristal du climat 8/16/32 T/jour × E. 1 extracteur au plus par gisement',
  refinery: 'piles à combustible 20/40/80 lots/jour × E (cristaux → piles)',
  fuelcell_plant:
    'chaîne réservée aux piles 40/80/160 lots/jour × E (2× une raffinerie du même niveau). Rendement des recettes inchangé',
  spaceport:
    'quais cumulés : N1 = 2 S, N2 = +2 M, N3 = +2 L. Un quai accepte les coques ≤ sa taille. Les quais fixent le nombre de visiteurs au sol et se réservent',
  workshop: 'répare les coques et fabrique des accessoires dès N2 · les colonisateurs se font au spatioport',
  market:
    'emplacements = niveau (1/2/3). N1 taux fixe. N2 réserves de liquidité et enchères. N3 commission des apporteurs 25→20 pb',
  residential:
    'naissances 0,12/0,18/0,24 par adulte actif et par jour à N1/N2/N3. Aucune naissance sans habitations',
  lab: 'médicaments 10/20/40 lots/jour × E (une recette par laboratoire)',
  clinic: 'indice de maladie −0,10/−0,20/−0,35 selon le niveau (plancher 0). Une clinique par planète',
  obs_station: 'rayon du dôme OBS au sol 5/8/12 pc',
  shipyard: 'N1 construit les coques S et M. N2 séries de coques M (−25 % de coût). N3 construit les coques L (industriel)',
  military_district:
    'permet la conquête. Plafond de garnison +50 % par niveau. Production de 1 unité / 48·24·12 h × E selon le niveau (une file, unités de niveau ≤ celui du district, coût payé à la mise en file)',
  weapon_foundry: 'fabrication continue d’objets dérivés : 1 objet / 168·84·42 h × E',
  research_center:
    'coûts de déblocage −10 % par niveau. Les remises se multiplient, meilleur scientifique seulement, total limité à −50 %',
  diplomatic_district:
    'appels +10/jour par niveau. Partages de vue +2 par niveau. N3 requis pour activer le sanctuaire (statut mérité)',
  casino: 'revenu de la maison +5 % RELATIFS par niveau (jamais en points de pourcentage)',
  commerce_district: 'plafonds quotidiens du marché +50 % par niveau',
  faction_hq: 'siège de la charte et de la modération de la faction. Diffusion de la bannière',
  stargate_yard: 'construit des portes stellaires, 1 à la fois par niveau de chantier',
  terraformer: 'un grade de qualité permanent après mise en service · la recherche consomme des colonisateurs stockés',
  artificial_planet_yard: 'construit des mondes artificiels',
};

const unitNotesFr: Record<UnitKey, string> = {
  turret_light: 'Un écran bon marché. Tire à pleine puissance sur les vaisseaux en vol stationnaire. N’a pas de blindage.',
  turret_heavy: 'Pilier de la défense. Tire sur les vaisseaux en vol stationnaire. Son blindage arrête 30 % des dégâts. Sa production exige de la place en entrepôt.',
  cannon: 'Contre l’orbite. Tire seulement sur les vaisseaux en vol stationnaire au-dessus du monde, à 1 pc environ au plus.',
  tank_ground: 'Tire à ×1,5 sur les vaisseaux posés ou en atterrissage forcé. Punit les 24 heures d’une conquête.',
  tank_antiair: 'Tire à ×1,5 sur les vaisseaux en atmosphère : en vol stationnaire, posés ou en atterrissage forcé.',
  tank_combined: 'Coûteux et polyvalent. Tire sur les vaisseaux en atmosphère et sur les vaisseaux posés.',
};

/** What a fitting or a freight article does, in the bridge language. */
export function gearNote(lang: Language, key: string): string {
  const def = GEAR[key];
  if (!def) return '';
  if (lang === 'en') return def.note;
  if (def.design) return planNoteFr;
  const enhanced = key.endsWith('_enhanced');
  const base = gearNotesFr[enhanced ? key.slice(0, -9) : key];
  if (!base) return def.note;
  return enhanced ? `${base} Grade amélioré, fabrication N3.` : base;
}

export function buildingEffect(lang: Language, key: BuildingKey): string {
  return lang === 'fr' ? buildingEffectsFr[key] : BUILDINGS[key].effects;
}

export function unitNote(lang: Language, key: UnitKey): string {
  return lang === 'fr' ? unitNotesFr[key] : UNITS[key].notes;
}
