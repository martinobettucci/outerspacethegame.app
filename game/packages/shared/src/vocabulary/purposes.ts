/** @spec docs/BACKLOG.md#O1-85 | docs/BACKLOG.md#O1-88 | docs/DESIGN_SYSTEM_APP.md §§14.139, 14.142 */
/** What the player gains with each thing: one short sentence, no figure. */
import type { BuildingKey } from '../buildings.js';
import type { Language } from './terms.js';

type Sentence = Record<Language, string>;

const buildings: Record<BuildingKey, Sentence> = {
  telescope: {
    en: 'Shows you more of the sky around this world.',
    fr: 'Montre une plus grande part du ciel autour de ce monde.',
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
    en: 'Grows food from carbon, water and one other material, so your people can eat.',
    fr: 'Produit des vivres avec du carbone, de l’eau et une autre matière, pour nourrir vos habitants.',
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
    fr: 'Permet d’échanger des marchandises avec les vaisseaux qui visitent ce monde.',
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

export type PurposeKind = 'building';

const catalogues: Record<PurposeKind, Record<string, Sentence>> = { building: buildings };

/** The sentence of a thing, or nothing when the catalogue does not know it. */
export const purposeOf = (kind: PurposeKind, key: string, lang: Language): string =>
  catalogues[kind][key]?.[lang] ?? '';
