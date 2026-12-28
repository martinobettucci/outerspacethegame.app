/** @spec docs/BACKLOG.md#O5-40 | docs/DESIGN_GUIDE.md §6.4 | docs/DAT.md §14.183 */
/** @spec docs/BACKLOG.md#O5-29 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.164 */
/** @spec docs/BACKLOG.md#O2-53 | docs/DAT.md §14.160 | docs/GAME_BOOK.md §4 | docs/DESIGN_SYSTEM.md §9 | docs/DESIGN_SYSTEM_APP.md §14.151 | docs/MANUAL_PLAN.md §10.141 */
/** @spec docs/BACKLOG.md#O5-30 | docs/BACKLOG.md#O5-31 | docs/DESIGN_GUIDE.md §§6.1–6.3 */
/** @spec docs/BACKLOG.md#O5-27 | docs/DESIGN_SYSTEM_APP.md §§14.139, 14.150 */
/** @spec docs/BACKLOG.md#O1-85 | docs/BACKLOG.md#O1-88 | docs/DESIGN_SYSTEM_APP.md §§14.139, 14.142 | docs/GEAR_CATALOG.md §§1–6 */
/** What the player gains with each thing: one short sentence, no figure. */
import type { BuildingKey } from '../buildings.js';
import { GEAR } from '../items.js';
import type { HULLS } from '../ships.js';
import type { UnitKey } from '../units.js';
import type { Language } from './terms.js';

type Sentence = Record<Language, string>;

const buildings: Record<BuildingKey, Sentence> = {
  solar_field: {
    en: 'Makes a few fuel cells from sunlight.',
    fr: 'Produit quelques piles à combustible grâce au soleil.',
  },
  wind_turbine: {
    en: 'Makes a few fuel cells when the wind blows.',
    fr: 'Produit quelques piles à combustible quand le vent souffle.',
  },
  artificial_land: {
    en: 'Adds plots beside the main land, as long as it has power.',
    fr: 'Ajoute des parcelles à côté de la terre principale, tant qu’elle a de l’énergie.',
  },
  telescope: {
    en: 'Extends your view and, once upgraded, shows weather forecasts.',
    fr: 'Étend votre vue et, une fois amélioré, donne les prévisions météo.',
  },
  probe_pad: {
    en: 'Builds probes and sends them to look far from this world.',
    fr: 'Construit des sondes et les envoie observer loin de ce monde.',
  },
  depot: {
    en: 'Holds more goods before production starts to slow down.',
    fr: 'Garde plus de marchandises avant que la production ne ralentisse.',
  },
  warehouse: {
    en: 'Gives rooms to keep hulls, vehicles and equipment in store.',
    fr: 'Offre des places pour garder coques, véhicules et équipements.',
  },
  mine: {
    en: 'Digs basic materials out of a deposit of this world, such as ore.',
    fr: 'Extrait d’un gisement de ce monde des matières de base, comme le minerai.',
  },
  farm: {
    en: 'Makes food for your people from water, carbon and a third resource. Each level allows one more food.',
    fr: 'Produit des vivres avec de l’eau, du carbone et une autre matière. Chaque niveau permet une nourriture de plus.',
  },
  waterworks: {
    en: 'Makes water for your people, your farms and your crews.',
    fr: 'Produit de l’eau pour vos habitants, vos fermes et vos équipages.',
  },
  smelter: {
    en: 'Turns ore into steel, which most buildings and ships are made of.',
    fr: 'Transforme le minerai en acier, la matière de la plupart des bâtiments et des vaisseaux.',
  },
  crystal_extractor: {
    en: 'Digs crystals out of a deposit of this world.',
    fr: 'Extrait des cristaux d’un gisement de ce monde.',
  },
  refinery: {
    en: 'Turns crystals and silicon into fuel cells.',
    fr: 'Transforme des cristaux et du silicium en piles à combustible.',
  },
  fuelcell_plant: {
    en: 'Turns crystals and silicon into fuel cells in large numbers.',
    fr: 'Transforme en grande quantité des cristaux et du silicium en piles à combustible.',
  },
  spaceport: {
    en: 'Gives ships a quay to land on, and makes colony modules.',
    fr: 'Offre aux vaisseaux des quais où se poser, et fabrique les modules de colonie.',
  },
  workshop: {
    en: 'Repairs the hulls at its quay and makes equipment for ships.',
    fr: 'Répare les coques à quai et fabrique des équipements pour les vaisseaux.',
  },
  market: {
    en: 'Lets you trade goods with the ships that visit this world.',
    fr: 'Échange des marchandises avec les vaisseaux qui visitent ce monde.',
  },
  residential: {
    en: 'Gives homes where children are born, so your population grows.',
    fr: 'Offre des logements où naissent des enfants, la population augmente donc.',
  },
  lab: {
    en: 'Makes medicine and equipment that helps your crews.',
    fr: 'Produit des médicaments et des équipements utiles à vos équipages.',
  },
  clinic: {
    en: 'Holds illness back, so epidemics are less likely.',
    fr: 'Fait reculer la maladie, les épidémies sont donc moins probables.',
  },
  obs_station: {
    en: 'Helps your small warships aim when they fight close to this world.',
    fr: 'Aide vos petits vaisseaux de guerre à viser quand ils combattent près de ce monde.',
  },
  shipyard: {
    en: 'Builds new ships for your fleet.',
    fr: 'Construit de nouveaux vaisseaux pour votre flotte.',
  },
  military_district: {
    en: 'Trains the ground units that defend this world and gives them their places.',
    fr: 'Forme les unités au sol qui défendent ce monde et leur donne leurs places.',
  },
  weapon_foundry: {
    en: 'Makes weapons and combat equipment for your ships.',
    fr: 'Fabrique des armes et du matériel de combat pour vos vaisseaux.',
  },
  research_center: {
    en: 'Lowers the price of each new technology studied on this world.',
    fr: 'Baisse le prix de chaque nouvelle technologie étudiée sur ce monde.',
  },
  diplomatic_district: {
    en: 'Lets you send more hails and share more with other players.',
    fr: 'Permet d’envoyer plus d’appels et de partager davantage avec les autres joueurs.',
  },
  casino: {
    en: 'Earns you a larger fee on each trade at the market of this world.',
    fr: 'Vous rapporte une commission plus forte sur chaque échange au marché de ce monde.',
  },
  commerce_district: {
    en: 'Raises how much the market of this world can trade in a day.',
    fr: 'Augmente ce que le marché de ce monde peut échanger en un jour.',
  },
  faction_hq: {
    en: 'Gives your faction its seat, from which its charter is kept.',
    fr: 'Donne à votre faction son siège, d’où se tient sa charte.',
  },
  stargate_yard: {
    en: 'Builds stargates that let ships cross great distances at once.',
    fr: 'Construit des portes stellaires qui font franchir d’un coup de grandes distances.',
  },
  terraformer: {
    en: 'Improves the quality of this world, once and for good.',
    fr: 'Améliore la qualité de ce monde, une fois et pour toujours.',
  },
  artificial_planet_yard: {
    en: 'Builds new worlds made by hand.',
    fr: 'Construit de nouveaux mondes artificiels.',
  },
};

/** Accessories, upgrades and freight articles. An enhanced grade keeps the
 * sentence of its base, and every printed plan shares `plan`. */
const gear: Record<string, Sentence> = {
  colonizer: {
    en: 'Carry it to a wild world to found a new colony there.',
    fr: 'Emportez-le vers un monde sauvage pour y fonder une nouvelle colonie.',
  },
  advanced_refueling_system: {
    en: 'Lets two tanker probes refuel this ship at the same time.',
    fr: 'Permet à deux sondes ravitailleuses de ravitailler ce vaisseau en même temps.',
  },
  harvest_rig: {
    en: 'Draws fuel straight from a nearby star.',
    fr: 'Puise du carburant directement dans une étoile proche.',
  },
  junk_collector: {
    en: 'Gathers debris drifting in space into your hold.',
    fr: 'Ramasse dans la soute les débris qui dérivent dans l’espace.',
  },
  claim_rig: {
    en: 'Lets you take over a wreck that has no owner.',
    fr: 'Permet de vous approprier une épave sans propriétaire.',
  },
  metamorphic_hull: {
    en: 'Lets the hull adapt itself to heat, cold or radiation.',
    fr: 'Permet à la coque de s’adapter à la chaleur, au froid ou aux radiations.',
  },
  electrolyzer: {
    en: 'Splits water from the hold into oxygen and hydrogen.',
    fr: 'Sépare l’eau de la soute en oxygène et en hydrogène.',
  },
  electrolyzer_l2: {
    en: 'Splits water into oxygen and hydrogen, or joins them back into water.',
    fr: 'Sépare l’eau en oxygène et en hydrogène, ou les réunit en eau.',
  },
  cell_decompressor: {
    en: 'Turns a fuel cell into engine fuel while the ship waits.',
    fr: 'Transforme une pile à combustible en carburant moteur pendant que le vaisseau attend.',
  },
  vivarium: {
    en: 'Grows food aboard from oxygen.',
    fr: 'Cultive à bord des vivres à partir d’oxygène.',
  },
  heat_recycler: {
    en: 'Uses less fuel while the ship hovers.',
    fr: 'Consomme moins de carburant en vol stationnaire.',
  },
  cryo_larder: {
    en: 'Makes more room for provisions, so the ship can stay out longer.',
    fr: 'Agrandit les réserves de vivres, le vaisseau peut donc rester parti plus longtemps.',
  },
  docking_clamps: {
    en: 'Lets the ship stay longer at another player’s dock.',
    fr: 'Permet de rester plus longtemps à quai chez un autre joueur.',
  },
  signal_mirror: {
    en: 'Spots other ships from much farther away.',
    fr: 'Repère les autres vaisseaux de beaucoup plus loin.',
  },
  probe_cradle: {
    en: 'Carries finished probes and launches them while the ship is stopped.',
    fr: 'Emporte des sondes prêtes et les lance quand le vaisseau est à l’arrêt.',
  },
  beacon_transponder: {
    en: 'Shows your ship and its route to your friends, however far they are.',
    fr: 'Montre votre vaisseau et sa route à vos amis, où qu’ils soient.',
  },
  survey_suite: {
    en: 'Learns more about a world while the ship hovers over it.',
    fr: 'En apprend davantage sur un monde quand le vaisseau le survole.',
  },
  ballast_shielding: {
    en: 'Protects the hull against drifting debris.',
    fr: 'Protège la coque contre les débris à la dérive.',
  },
  flare_dampers: {
    en: 'Protects the hull against the wear of star fields and flares.',
    fr: 'Protège la coque contre l’usure des champs d’étoiles et des éruptions.',
  },
  trim_vanes: {
    en: 'A full hold slows the ship less and costs it less fuel.',
    fr: 'Une soute pleine ralentit moins le vaisseau et lui coûte moins de carburant.',
  },
  berth_module: {
    en: 'Carries more passengers.',
    fr: 'Permet d’embarquer plus de passagers.',
  },
  course_optimizer: {
    en: 'Uses less fuel on every voyage.',
    fr: 'Consomme moins de carburant à chaque trajet.',
  },
  cargo_netting: {
    en: 'Gives the hold more room for goods.',
    fr: 'Offre plus de place aux marchandises dans la soute.',
  },
  mooring_winch: {
    en: 'Takes the ship out of a warehouse sooner.',
    fr: 'Sort plus vite le vaisseau d’un entrepôt.',
  },
  bilge_purifier: {
    en: 'The crew uses fewer provisions, so the ship stays out longer.',
    fr: 'L’équipage consomme moins de vivres, le vaisseau tient donc plus longtemps.',
  },
  stargate_caller: {
    en: 'Lowers what you pay to pass another player’s stargate.',
    fr: 'Réduit le péage des portes stellaires des autres joueurs.',
  },
  salvage_grapnel: {
    en: 'Makes the claim rig take over wrecks faster.',
    fr: 'Accélère la revendication des épaves avec le module de revendication.',
  },
  haggler_matrix: {
    en: 'Pays less for what a trading world offers to visitors.',
    fr: 'Paie moins cher ce qu’un monde marchand propose à ses visiteurs.',
  },
  ore_hopper: {
    en: 'Makes the junk collector gather more debris at each pass.',
    fr: 'Fait ramasser plus de débris au collecteur à chaque passage.',
  },
  solar_sails: {
    en: 'Hovers without fuel near a star.',
    fr: 'Reste en vol stationnaire sans carburant près d’une étoile.',
  },
  escape_thrusters: {
    en: 'Turns the ship home sooner on low provisions, when automatic return is on.',
    fr: 'Fait rentrer le vaisseau plus tôt quand les vivres baissent, si le repli automatique est actif.',
  },
  gyro_stabilizers: {
    en: 'Landing wears the hull less.',
    fr: 'Les atterrissages usent moins la coque.',
  },
  cell_cracker: {
    en: 'Turns fuel cells from the hold into engine fuel, even under way.',
    fr: 'Transforme en route les piles à combustible de la soute en carburant moteur.',
  },
  arc_furnace: {
    en: 'Turns debris in the hold into light steel, even under way.',
    fr: 'Transforme en route les débris de la soute en acier léger.',
  },
  med_synth: {
    en: 'Makes medicine aboard from water and phosphor, even under way.',
    fr: 'Prépare en route des médicaments avec de l’eau et du phosphore.',
  },
  fab_bay: {
    en: 'Repairs the hull on the way, using steel from the hold.',
    fr: 'Répare la coque en route avec l’acier de la soute.',
  },
  electrolysis_vat: {
    en: 'Splits more water at once while the ship waits, without burning fuel.',
    fr: 'Sépare beaucoup d’eau d’un coup à l’arrêt, sans brûler de carburant.',
  },
  hydroponic_run: {
    en: 'Grows food from oxygen while the ship waits, without burning fuel.',
    fr: 'Cultive des vivres à partir d’oxygène à l’arrêt, sans brûler de carburant.',
  },
  smelting_run: {
    en: 'Turns debris into light steel while the ship waits, without burning fuel.',
    fr: 'Transforme des débris en acier léger à l’arrêt, sans brûler de carburant.',
  },
  apothecary_still: {
    en: 'Makes medicine while the ship waits, without burning fuel.',
    fr: 'Prépare des médicaments à l’arrêt, sans brûler de carburant.',
  },
  salvo_router: {
    en: 'Lets a warship spread its fire or pierce armour.',
    fr: 'Permet à un vaisseau de guerre de répartir son tir ou de percer les blindages.',
  },
  repair_cassette: {
    en: 'Gives one repair in the middle of a fight, without steel from the hold.',
    fr: 'Offre une réparation en plein combat, sans acier dans la soute.',
  },
  hull_patch_kit: {
    en: 'Repairs part of the hull while the ship waits, with a little steel.',
    fr: 'Répare une partie de la coque à l’arrêt avec un peu d’acier.',
  },
  ram_scoop: {
    en: 'Collects fuel while crossing a star field, at the cost of hull wear.',
    fr: 'Récolte du carburant en traversant le champ d’une étoile, au prix de l’usure de la coque.',
  },
  gravity_sling: {
    en: 'Leaves a nearby star faster, at the cost of some hull damage.',
    fr: 'Quitte plus vite une étoile proche, au prix de quelques dégâts à la coque.',
  },
  jump_primer: {
    en: 'Charges while the ship waits, then makes it fly faster for a while.',
    fr: 'Se charge à l’arrêt, puis fait voler le vaisseau plus vite pendant un temps.',
  },
  kedge_winch: {
    en: 'Hauls the ship a short way. A nearly empty tank feeds a longer pull.',
    fr: 'Hale le vaisseau sur une courte distance. Un réservoir presque vide alimente un halage plus long.',
  },
  deep_scan_pulse: {
    en: 'Gives a detailed survey of the nearest world your ship can see.',
    fr: 'Relève en détail le monde le plus proche que le vaisseau voit.',
  },
  cryo_stasis_pod: {
    en: 'Puts the crew to sleep, so provisions and age stand still.',
    fr: 'Endort l’équipage, les vivres et l’âge restent alors en suspens.',
  },
  cargo_l1: {
    en: 'Makes the hold of a cargo ship larger.',
    fr: 'Agrandit la soute d’un cargo.',
  },
  cargo_l2: {
    en: 'Makes the hold of a cargo ship much larger.',
    fr: 'Agrandit beaucoup la soute d’un cargo.',
  },
  engine_l2: {
    en: 'Makes the ship fly faster.',
    fr: 'Fait voler le vaisseau plus vite.',
  },
  engine_l3: {
    en: 'Makes the ship fly much faster.',
    fr: 'Fait voler le vaisseau beaucoup plus vite.',
  },
  armor_l2: {
    en: 'Makes the hull tougher, at the cost of some weight.',
    fr: 'Rend la coque plus solide, au prix d’un peu de poids.',
  },
  armor_l3: {
    en: 'Makes the hull far tougher, at the cost of more weight.',
    fr: 'Rend la coque bien plus solide, au prix d’un poids plus lourd.',
  },
  fuel_l2: {
    en: 'Gives a larger fuel tank, so the ship flies farther.',
    fr: 'Offre un plus grand réservoir, le vaisseau va donc plus loin.',
  },
  fuel_l3: {
    en: 'Gives the largest fuel tank, for the longest voyages.',
    fr: 'Offre le plus grand réservoir, pour les plus longs voyages.',
  },
  obs_l2: {
    en: 'Helps the ship aim better and fire from farther away.',
    fr: 'Aide le vaisseau à mieux viser et à tirer de plus loin.',
  },
  obs_l3: {
    en: 'Gives the best aim and the longest range of fire.',
    fr: 'Donne la meilleure visée et la plus longue portée de tir.',
  },
  weapon_l2: {
    en: 'Gives the ship stronger guns.',
    fr: 'Donne au vaisseau des canons plus puissants.',
  },
  weapon_l3: {
    en: 'Gives the ship its strongest guns.',
    fr: 'Donne au vaisseau ses canons les plus puissants.',
  },
};

const plan: Sentence = {
  en: 'Teaches a world how to build this building, without studying it there.',
  fr: 'Apprend à un monde à construire ce bâtiment, sans l’étudier sur place.',
};

const units: Record<UnitKey, Sentence> = {
  turret_light: {
    en: 'A cheap gun that fires on ships hovering over this world.',
    fr: 'Une tourelle peu coûteuse qui tire sur les vaisseaux en vol stationnaire au-dessus de ce monde.',
  },
  turret_heavy: {
    en: 'A strong armoured gun against ships hovering over this world.',
    fr: 'Une tourelle puissante et blindée contre les vaisseaux en vol stationnaire.',
  },
  cannon: {
    en: 'Fires on ships that hover very close to this world.',
    fr: 'Tire sur les vaisseaux en vol stationnaire tout près de ce monde.',
  },
  tank_ground: {
    en: 'A cheap tank against ships that have landed or are forcing a landing.',
    fr: 'Un char peu coûteux contre les vaisseaux posés ou qui forcent l’atterrissage.',
  },
  tank_antiair: {
    en: 'A tank that hits hard at ships in the air as well as on the ground.',
    fr: 'Un char qui frappe fort les vaisseaux en vol comme au sol.',
  },
  tank_combined: {
    en: 'A tough tank that fires on ships in the air as well as on the ground.',
    fr: 'Un char robuste qui tire sur les vaisseaux en vol comme au sol.',
  },
};

const hulls: Record<keyof typeof HULLS | 'probe', Sentence> = {
  probe: {
    en: 'A fast drone with no crew that you send far ahead to look around.',
    fr: 'Un petit appareil sans équipage, très rapide, que vous envoyez voir au loin.',
  },
  combat_s: {
    en: 'A small fast warship for short sorties close to home.',
    fr: 'Un petit vaisseau de guerre rapide pour de courtes sorties près de chez vous.',
  },
  combat_m: {
    en: 'A warship that goes farther and takes more hits than a small one.',
    fr: 'Un vaisseau de guerre qui va plus loin et encaisse mieux qu’un petit.',
  },
  combat_l: {
    en: 'A flying town that never lands, houses people and ships, and fights.',
    fr: 'Une ville volante qui ne se pose jamais, abrite habitants et vaisseaux, et combat.',
  },
  cargo_s: {
    en: 'A small freighter that carries goods from world to world.',
    fr: 'Un petit cargo qui transporte des marchandises d’un monde à l’autre.',
  },
  cargo_m: {
    en: 'A freighter that carries more goods and stays out longer.',
    fr: 'Un cargo qui emporte plus de marchandises et reste parti plus longtemps.',
  },
  cargo_l: {
    en: 'A huge freighter for very large loads and very long voyages.',
    fr: 'Un immense cargo pour les très grosses charges et les très longs voyages.',
  },
  civil_s: {
    en: 'A small liner that carries people to another world.',
    fr: 'Un petit navire de ligne qui emmène des habitants vers un autre monde.',
  },
  civil_m: {
    en: 'A liner that carries many more people, with some room for goods.',
    fr: 'Un navire de ligne qui emmène bien plus d’habitants, avec un peu de place pour les marchandises.',
  },
  civil_l: {
    en: 'A great liner that moves thousands of people in one voyage.',
    fr: 'Un grand navire de ligne qui déplace des milliers d’habitants en un seul voyage.',
  },
};

export type PurposeKind = 'building' | 'gear' | 'unit' | 'hull';

const catalogues: Record<PurposeKind, Record<string, Sentence>> = {
  building: buildings, gear, unit: units, hull: hulls,
};

function sentenceOf(kind: PurposeKind, key: string): Sentence | undefined {
  if (kind !== 'gear') return catalogues[kind][key];
  return GEAR[key]?.design ? plan : gear[key.replace(/_enhanced$/, '')];
}

/** The sentence of a thing, or nothing when the catalogue does not know it. */
export const purposeOf = (kind: PurposeKind, key: string, lang: Language): string =>
  sentenceOf(kind, key)?.[lang] ?? '';
