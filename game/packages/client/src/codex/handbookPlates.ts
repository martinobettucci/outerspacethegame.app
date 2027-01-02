/** @spec docs/BACKLOG.md#O3-18 | docs/EXCHANGE.md §14 | docs/DAT.md §14.225 | docs/SCHEMA.md §174 | docs/BALANCE_LOG.md Round 93 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.236 | docs/MANUAL_PLAN.md §10.213 */
/** @spec docs/BACKLOG.md#O3-17 | docs/EXCHANGE.md §13.3 | docs/MANUAL_PLAN.md §10.167 */
/** @spec docs/BACKLOG.md#O3-16 | docs/MANUAL_PLAN.md §10.165 */
/** @spec docs/BACKLOG.md#O3-15 | docs/EXCHANGE.md §13.1 | docs/GAME_BOOK.md §§4–5, 13, 21 | docs/DAT.md §14.182 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.182 | docs/MANUAL_PLAN.md §10.159 */
/** @spec docs/BACKLOG.md#O5-40 | docs/DAT.md §14.183 | docs/MANUAL_PLAN.md §10.160 */
/** @spec docs/BACKLOG.md#O2-55 | docs/GAME_BOOK.md §4 | docs/DESIGN_GUIDE.md §9.2 | docs/DAT.md §14.177 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.178 | docs/MANUAL_PLAN.md §10.155 */
/** @spec docs/BACKLOG.md#O1-70 | docs/GAME_BOOK.md §14 | docs/DAT.md §14.167 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.168 | docs/MANUAL_PLAN.md §10.147 */
/** @spec docs/BACKLOG.md#O5-30 | docs/BACKLOG.md#O5-31 | docs/DESIGN_GUIDE.md §§6.1–6.3 */
/** @spec docs/BACKLOG.md#O1-95 | docs/MANUAL_PLAN.md §10.125 */
/** @spec docs/BACKLOG.md#O1-53 | docs/MANUAL_PLAN.md §§5/6/10.89 | docs/DESIGN_SYSTEM_APP.md §14.105 */
/** @spec docs/BACKLOG.md#O1-58 | docs/BACKLOG.md#O1-76 | docs/MANUAL_PLAN.md §10.94 */
/** @spec docs/BACKLOG.md#O1-53 | docs/MANUAL_PLAN.md §3/§5/§10.75 | docs/DESIGN_SYSTEM_APP.md §14.93 | docs/DAT.md §14.78 */
/** @spec docs/BACKLOG.md#O1-55 | docs/BOURSE.md §9 | docs/BROADCAST.md §§7.2/7.4 | docs/DESIGN_SYSTEM_APP.md §14.21 | docs/MANUAL_PLAN.md §10.32 */
/** @spec docs/BACKLOG.md §P2 “Fret de véhicules” | docs/VEHICLE_FREIGHT.md | docs/GAME_BOOK.md §9/14/16 | docs/DESIGN_GUIDE.md §6–7 | docs/SCHEMA.md §060/103 | docs/DESIGN_SYSTEM_APP.md §5.1/14.43 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O1-40 | docs/DESIGN_SYSTEM_APP.md §§14.47/14.54 | docs/BROADCAST.md §7.4 | docs/OVERHAUL.md §O1.40 | docs/MANUAL_PLAN.md §10.32 */
/** @spec docs/BACKLOG.md#O3-2e | docs/BOURSE.md §§1–13 | docs/SCHEMA.md §088 | docs/DAT.md §14.32 | docs/DESIGN_SYSTEM_APP.md §14.53 | docs/MANUAL_PLAN.md §10.31 */
/** @spec docs/BACKLOG.md#O2-28 | docs/GEAR_CATALOG.md §4.1 | docs/GAME_BOOK.md §14 | docs/DESIGN_GUIDE.md §8.2 | docs/FLIGHT.md §12 | docs/DESIGN_SYSTEM.md §6/9 | docs/DESIGN_SYSTEM_APP.md §5.1/14.6 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O3-2 | O3.2d | docs/BOURSE.md §§1–6, 9 | docs/BROADCAST.md §7 | docs/DESIGN_SYSTEM_APP.md §§8, 14.21 | docs/MANUAL_PLAN.md §§2, 5 */
/** @spec docs/BACKLOG.md#O2-25 | docs/FLIGHT.md §8/20 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O6-27 | docs/BACKLOG.md §P2 “Fungible storage” and “Efficiency engine” | docs/DESIGN_GUIDE.md §3.3b/§3.4 | docs/DAT.md §14 | docs/DESIGN_SYSTEM_APP.md §5/§8/§14.3 | docs/MANUAL_PLAN.md §5/§6 */
/** @spec docs/BACKLOG.md#O1-36 | docs/OVERHAUL.md §O1.36 | docs/DESIGN_SYSTEM_APP.md §14.50 | docs/MANUAL_PLAN.md §1/6/10.28 */
/** @spec docs/BACKLOG.md#O1-90 | docs/DESIGN_SYSTEM_APP.md §14.143 | docs/MANUAL_PLAN.md §10 */
/**
 * Bilingual topical index of the in-game manual.
 *
 * Plates set a mood and help a search find the right topic. They never state
 * keys, costs or rules, so balancing the game cannot make them wrong.
 *
 * The Crusader and the charters are revealed only by their own plates: no other
 * plate may mention them, in its text or in its search terms.
 */

export const HANDBOOK_LANGS = ['en', 'fr'] as const;

export type HandbookLang = (typeof HANDBOOK_LANGS)[number];

/** Every topic, in display order. */
export const HANDBOOK_PLATE_IDS = [
  'deposits',
  'population',
  'efficiency',
  'buildings',
  'flight',
  'discovery',
  'governance',
  'cargo',
  'gear',
  'diplomacy',
  'exchange',
  'bourse',
  'combat',
  'audio',
  'crusader',
  'registry',
] as const;

export type HandbookPlateId = (typeof HANDBOOK_PLATE_IDS)[number];

export interface HandbookPlate {
  /** Short station name, usable as a heading. */
  readonly title: string;
  /** One-sentence synopsis, without line breaks. */
  readonly body: string;
  /** Search aliases in the plate's language, spelled with their accents. */
  readonly terms: readonly string[];
}

export type LocalizedHandbookPlate = Readonly<Record<HandbookLang, HandbookPlate>>;

export const HANDBOOK_PLATES: Readonly<Record<HandbookPlateId, LocalizedHandbookPlate>> = {
  deposits: {
    en: {
      title: 'Survey Deck',
      body: 'Check the resources beneath a planet and how extraction depletes a deposit.',
      terms: [
        'deposits',
        'ore',
        'minerals',
        'mining',
        'vein',
        'prospecting',
        'survey',
        'raw materials',
      ],
    },
    fr: {
      title: 'Pont de prospection',
      body: 'Repérez les ressources du sous-sol et suivez l’épuisement des filons à mesure que la mine extrait du minerai.',
      terms: [
        'gisements',
        'minerai',
        'minéraux',
        'extraction',
        'filon',
        'prospection',
        'sous-sol',
        'matières premières',
      ],
    },
  },
  population: {
    en: {
      title: 'Habitat Ring',
      body: 'Read the census, daily needs and effects of medicine, or call a civilian ship for a rescue.',
      terms: [
        'population',
        'colonists',
        'inhabitants',
        'census',
        'habitat',
        'life support',
        'oxygen',
        'O2',
        'weather',
        'local hour',
      ],
    },
    fr: {
      title: 'Anneau d’habitation',
      body: 'Lisez le recensement, les besoins quotidiens et les effets des médicaments, ou appelez un vaisseau civil de secours.',
      terms: [
        'population',
        'colons',
        'habitants',
        'recensement',
        'habitat',
        'support de vie',
        'oxygène',
        'O2',
        'météo',
        'heure locale',
      ],
    },
  },
  efficiency: {
    en: {
      title: 'Operations Control',
      body: 'See how staffing, available workers and the colony’s storage brake affect production.',
      terms: [
        'efficiency',
        'productivity',
        'output',
        'yield',
        'performance',
        'optimization',
        'bottleneck',
        'storage',
        'depot',
        'market pools',
      ],
    },
    fr: {
      title: 'Salle des opérations',
      body: 'Vérifiez comment les effectifs et le remplissage des dépôts influent sur la production de la colonie.',
      terms: [
        'efficacité',
        'productivité',
        'production',
        'rendement',
        'performance',
        'optimisation',
        'goulot',
        'stockage',
        'dépôt',
        'réserves du marché',
      ],
    },
  },
  buildings: {
    en: {
      title: 'Construction Yard',
      body: 'Check construction and research, follow upgrades and see how a solar field and wind turbine produce fuel cells.',
      terms: [
        'retool',
        'recipe',
        'interior',
        'facilities',
        'infrastructure',
        'gear fabrication',
        'fabricate',
        'domes',
        'berths',
        'artificial land',
      ],
    },
    fr: {
      title: 'Chantier de construction',
      body: 'Suivez les études et les chantiers et voyez comment le champ solaire et l’éolienne produisent des piles.',
      terms: [
        'bâtiments',
        'outillage',
        'recette',
        'intérieur',
        'infrastructure',
        'fabrication',
        'fabriquer',
        'dômes',
        'quais',
        'terre artificielle',
      ],
    },
  },
  flight: {
    en: {
      title: 'Flight Control',
      body: 'Plan a route, change course in flight, check crew rations and fuel, and take settlers to another planet.',
      terms: [
        'flight',
        'piloting',
        'crew',
        'rations',
        'navigation',
        'shuttle',
        'spacecraft',
        'trajectory',
        'headlights',
        'fuselage',
      ],
    },
    fr: {
      title: 'Tour de contrôle',
      body: 'Préparez le trajet, le carburant et les rations de l’équipage avant de conduire les colons sur une nouvelle planète.',
      terms: [
        'vol',
        'pilotage',
        'équipage',
        'rations',
        'navigation',
        'navette',
        'vaisseau',
        'trajectoire',
        'phares',
        'carlingue',
      ],
    },
  },
  discovery: {
    en: {
      title: 'Observatory',
      body: 'See farther with telescopes and probes, and learn what each level of knowledge of a world lets you read.',
      terms: ['observatory', 'discovery', 'telescope', 'probe', 'radar', 'signal', 'intelligence', 'knowledge', 'scouting'],
    },
    fr: {
      title: 'Observatoire',
      body: 'Voyez plus loin avec les télescopes et les sondes, et découvrez ce que chaque niveau de connaissance d’un monde permet de lire.',
      terms: ['observatoire', 'découverte', 'télescope', 'sonde', 'radar', 'signal', 'renseignement', 'connaissance', 'reconnaissance'],
    },
  },
  governance: {
    en: {
      title: 'Council Room',
      body: 'Appoint governors to your worlds, and see what your own presence aboard the personal ship brings.',
      terms: ['governance', 'governor', 'sovereign', 'personal ship', 'council', 'privileges', 'politics', 'appointment'],
    },
    fr: {
      title: 'Salle du conseil',
      body: 'Nommez les gouverneurs de vos mondes et voyez ce qu’apporte votre présence à bord du vaisseau personnel.',
      terms: ['gouvernance', 'gouverneur', 'souverain', 'vaisseau personnel', 'conseil', 'privilèges', 'politique', 'nomination'],
    },
  },
  cargo: {
    en: {
      title: 'Cargo Terminal',
      body: 'Check hold capacity, load vehicles and goods, then unload at the next berth.',
      terms: [
        'cargo',
        'freight',
        'vehicles',
        'holds',
        'hold extension',
        'cargo netting',
        'payload',
        'logistics',
        'resupply',
        'containers',
      ],
    },
    fr: {
      title: 'Terminal de fret',
      body: 'Chargez les véhicules à quai et vérifiez les places de même taille à destination.',
      terms: [
        'cargaison',
        'fret',
        'véhicules',
        'soutes',
        'charge utile',
        'logistique',
        'ravitaillement',
        'conteneurs',
        'extension de soute',
        'filet de fret',
      ],
    },
  },
  gear: {
    en: {
      title: 'Outfitting Bay',
      body: 'Find the fittings that a ship accepts and see how to install and remove equipment.',
      terms: [
        'gear',
        'equipment',
        'tools',
        'consumables',
        'spacesuit',
        'loadout',
        'spare parts',
        'docking clamps',
        'kedge winch',
      ],
    },
    fr: {
      title: 'Atelier d’équipement',
      body: 'Identifiez les accessoires compatibles avec une coque et apprenez à monter ou à retirer un équipement.',
      terms: [
        'équipement',
        'matériel',
        'outils',
        'consommables',
        'combinaison spatiale',
        'paquetage',
        'pièces de rechange',
        'pinces',
        'treuil de halage',
      ],
    },
  },
  diplomacy: {
    en: {
      title: 'Embassy Hall',
      body: 'Open communications, manage relations with other governors and check agreements.',
      terms: [
        'diplomacy',
        'deep space meeting',
        'table of exchange',
        'attack',
        'treaties',
        'alliances',
        'negotiation',
        'embassy',
        'pact',
        'truce',
      ],
    },
    fr: {
      title: 'Salon des ambassades',
      body: 'Contactez les autres gouverneurs et consultez les relations diplomatiques et les accords en vigueur.',
      terms: [
        'diplomatie',
        'rendez-vous en espace libre',
        'table des échanges',
        'attaque',
        'traités',
        'alliances',
        'négociation',
        'ambassade',
        'pacte',
        'trêve',
      ],
    },
  },
  exchange: {
    en: {
      title: 'Trade Concourse',
      body: 'Read trade offers and find out how to collect goods after an exchange.',
      terms: [
        'exchange',
        'trade',
        'commerce',
        'market',
        'prices',
        'buying',
        'selling',
      ],
    },
    fr: {
      title: 'Halle marchande',
      body: 'Consultez les offres du marché et les conditions de retrait des marchandises après une transaction.',
      terms: [
        'troc',
        'échanges',
        'commerce',
        'marché',
        'prix',
        'achat',
        'vente',
      ],
    },
  },
  bourse: {
    en: {
      title: 'Galactic Exchange',
      body: 'Compare places, read the order book and follow sealed freight to its destination.',
      terms: ['bourse', 'trade desk', 'stock exchange', 'order book', 'titles', 'netting', 'manifest', 'forward', 'option', 'maturity'],
    },
    fr: {
      title: 'Bourse galactique',
      body: 'Comparez les places, consultez le carnet des ordres et suivez les colis scellés à destination.',
      terms: ['bourse', 'comptoir', 'marché à terme', 'carnet', 'titres', 'manifeste', 'caution', 'terme', 'option', 'échéance'],
    },
  },
  combat: {
    en: {
      title: 'Defense Command',
      body: 'Read about garrison units, attacking forces and the outcome of an assault.',
      terms: [
        'combat',
        'battle',
        'defense',
        'defence',
        'protection',
        'garrison',
        'weapons',
        'shields',
        'radar watch',
        'warn me',
      ],
    },
    fr: {
      title: 'Poste de défense',
      body: 'Retrouvez les unités de garnison, le déroulement du combat et les conséquences d’un assaut.',
      terms: [
        'combat',
        'bataille',
        'défense',
        'protection',
        'garnison',
        'armes',
        'boucliers',
        'veille radar',
        'me prévenir',
      ],
    },
  },
  audio: {
    en: {
      title: 'Listening Room',
      body: 'Adjust the sound mix and hear how the camera position affects the engines around you.',
      terms: [
        'audio',
        'sound',
        'music',
        'volume',
        'stereo',
        'spatialization',
        'spatial audio',
        'ambience',
        'machines',
      ],
    },
    fr: {
      title: 'Cabine d’écoute',
      body: 'Réglez le volume et écoutez le déplacement des moteurs dans le champ stéréo quand la caméra tourne.',
      terms: [
        'audio',
        'son',
        'musique',
        'volume',
        'stéréo',
        'spatialisation',
        'audio spatial',
        'ambiance',
        'machines',
      ],
    },
  },
  crusader: {
    en: {
      title: 'Crusader Dock',
      body: 'Check the carrier deck, its embarked ships and the conditions for launching them.',
      terms: [
        'Crusader',
        'carrier',
        'mothership',
        'capital ship',
        'hangar deck',
        'upper decks',
      ],
    },
    fr: {
      title: 'Dock du Crusader',
      body: 'Vérifiez le pont du porte-vaisseaux, les appareils embarqués et leurs conditions de départ.',
      terms: [
        'Crusader',
        'porte-vaisseaux',
        'porte-nefs',
        'vaisseau mère',
        'vaisseau capital',
        'pont hangar',
        'ponts supérieurs',
      ],
    },
  },
  registry: {
    en: {
      title: 'Charter Registry',
      body: 'Review planetary charters, the worlds on record and the arrival of settlers.',
      terms: [
        'registry',
        'charters',
        'founding documents',
        'archives',
        'records',
        'registration',
      ],
    },
    fr: {
      title: 'Registre des chartes',
      body: 'Consultez les chartes planétaires, les mondes du registre et les conditions de débarquement des colons.',
      terms: [
        'registre',
        'chartes',
        'actes fondateurs',
        'archives',
        'documents officiels',
        'enregistrement',
      ],
    },
  },
};

/** Returns the plate for a topic in the requested language. */
export function localizedPlate(id: HandbookPlateId, lang: HandbookLang): HandbookPlate {
  return HANDBOOK_PLATES[id][lang];
}
