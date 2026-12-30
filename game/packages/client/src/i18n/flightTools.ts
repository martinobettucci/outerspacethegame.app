/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§11, 19–21 | docs/ANIMATION.md §28 | docs/DAT.md §14.208 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.219 | docs/MANUAL_PLAN.md §10.197 */
import type { BuildingKey } from '@atg/shared';
import type { FlightKey, FlightStop } from '../scenes/three/architecture/flightService';

export const flightTools = {
  en: {
    parts: 'Working parts',
    page: 'At the flight controls',
    waiting: {
      optics: { ore: 'Scout test needs ore', silicon: 'Scout test needs silicon' },
      fuel: { ore: 'Tanker test needs ore', silicon: 'Tanker test needs silicon' },
    },
    terminal: 'Berth controls',
    bench: 'Probe test stand',
    receiver: 'Inside the receiver',
    bearing: 'Fighter guidance',
    stops: {
      crew: 'Unstaffed', water: 'Crew waiting for water', cells: 'Crew waiting for fuel cells',
      paused: 'Service paused', allowance: 'Waiting for the next probe allowance',
      ore: 'Waiting for ore', silicon: 'Waiting for silicon', unavailable: 'Equipment unavailable',
    } satisfies Record<FlightStop, string>,
    serviceFloor: ['Service deck', 'The steel beams carry the weight of the equipment and leave a path to the controls.'],
    portDesk: ['Quay desk', 'The operator matches each arriving hull to a berth it can use.'],
    watchWheel: ['Radar drive', 'The wheel turns the radar even when every berth is empty.'],
    smallGates: ['Small berth guides', 'Each sliding head checks the connection to a small ship at its berth.'],
    mediumGates: ['Medium berth guides', 'The middle guides can also serve a smaller hull when the small berths are taken.'],
    largeGates: ['Large berth bridges', 'The wide bridges reach the largest berths and move only where a ship is present.'],
    padDesk: ['Test console', 'The operator checks which probe the available materials can equip.'],
    captive: ['Test cradle', 'The clamps hold the body of the probe in place throughout the test.'],
    hinges: ['Wing hinges', 'The panels swing on their root shafts to check that each wing can open.'],
    lensRail: ['Optical bench', 'A sliding lens checks the telescope carried by a scout probe.'],
    tankLock: ['Fuel coupling', 'The jaws check the grip that anchors a tanker probe for fuel transfer.'],
    skyDesk: ['Sky desk', 'The operator sets the direction in which the telescope looks.'],
    skyRing: ['Azimuth drive', 'The toothed ring turns the main dish to follow the sky.'],
    focusBed: ['Focusing slide', 'The receiver moves along the guide to sharpen a distant signal.'],
    weatherDisc: ['Weather filters', 'The wheel brings each filter into place to read the weather on a distant world.'],
    scanHead: ['Scan reader', 'The head travels along the upper rail to read the detail of a scan.'],
    aimDesk: ['Guidance desk', 'The operator checks the aiming corrections sent to friendly fighters.'],
    aimRule: ['Bearing table', 'The pointer follows the direction of the sight above the station.'],
    aimFeed: ['Transmitter', 'The transmitter passes the correction to friendly fighters within reach.'],
    baseline: ['Measuring rail', 'The carriage extends the line used to measure a more distant bearing.'],
    longFeed: ['Upper relay', 'The rotating feed directs the correction towards fighters farther away.'],
    guide: 'Open Machinery and use Parts or touch a piece to learn its job. A stopped service names the cause above the picture. Still holds the view while the crew continues its work. The amber strip on the console and outside shows progress on an accessory being made here. A dark post can still provide a basic service.',
    lessons: {
      spaceport: 'Follow the moving guides back to the ships outside. A covered hull belongs to a visitor. A reservation leaves the berth empty.',
      probe_pad: 'The stand checks readiness without sending a probe away. When the allowance runs out the whole test waits. Enough ore and silicon for a basic probe can keep the wing test running while the other benches wait.',
      telescope: 'The turning dish extends your view. The extra instruments let you read the weather and then examine a scan in more detail.',
      obs_station: 'The table shows how the station helps friendly fighters aim. The extra stages extend its reach. The pointer gives no ship position.',
    },
  },
  fr: {
    parts: 'Pièces de la machine',
    page: 'Aux commandes des vols',
    waiting: {
      optics: { ore: 'Essai optique en attente de minerai', silicon: 'Essai optique en attente de silicium' },
      fuel: { ore: 'Essai du raccord en attente de minerai', silicon: 'Essai du raccord en attente de silicium' },
    },
    terminal: 'Commandes des quais',
    bench: 'Banc d’essai des sondes',
    receiver: 'Intérieur du récepteur',
    bearing: 'Guidage des chasseurs',
    stops: {
      crew: 'Sans personnel', water: 'Équipe en attente d’eau', cells: 'Équipe en attente de piles à combustible',
      paused: 'Service suspendu', allowance: 'Quota de sondes épuisé',
      ore: 'En attente de minerai', silicon: 'En attente de silicium', unavailable: 'Équipement indisponible',
    } satisfies Record<FlightStop, string>,
    serviceFloor: ['Plancher de service', 'Les poutres en acier portent les appareils et laissent un passage vers les commandes.'],
    portDesk: ['Poste de quai', 'L’agent attribue à chaque vaisseau un quai qui peut l’accueillir.'],
    watchWheel: ['Entraînement du radar', 'La roue fait tourner le radar même quand tous les quais sont libres.'],
    smallGates: ['Guides des petits quais', 'Chaque tête coulissante vérifie la liaison avec le petit vaisseau à quai.'],
    mediumGates: ['Guides des quais moyens', 'Les guides du milieu peuvent aussi servir une coque plus petite quand les petits quais sont pris.'],
    largeGates: ['Passerelles des grands quais', 'Les larges passerelles desservent les grands quais et ne bougent que devant un vaisseau.'],
    padDesk: ['Pupitre d’essai', 'L’agent vérifie quelle sonde peut recevoir son équipement avec les matériaux disponibles.'],
    captive: ['Berceau d’essai', 'Les brides maintiennent le corps de la sonde en place pendant tout l’essai.'],
    hinges: ['Charnières des ailes', 'Les panneaux pivotent sur leur axe pour vérifier que chaque aile peut se déployer.'],
    lensRail: ['Banc optique', 'Une lentille coulissante vérifie le télescope embarqué sur la sonde de reconnaissance.'],
    tankLock: ['Raccord de carburant', 'Les mâchoires vérifient la prise qui retient la sonde de ravitaillement pendant le transfert de carburant.'],
    skyDesk: ['Poste de pointage', 'L’agent règle la direction dans laquelle regarde le télescope.'],
    skyRing: ['Couronne d’azimut', 'La couronne dentée fait tourner la grande parabole pour suivre le ciel.'],
    focusBed: ['Mise au point', 'Le récepteur glisse sur son guide pour préciser un signal lointain.'],
    weatherDisc: ['Filtres météo', 'La roue présente chaque filtre pour lire la météo d’un monde lointain.'],
    scanHead: ['Lecteur de relevés', 'La tête parcourt le rail supérieur pour examiner le détail d’un relevé.'],
    aimDesk: ['Poste de guidage', 'L’agent vérifie les corrections de visée transmises aux chasseurs amis.'],
    aimRule: ['Table de visée', 'L’aiguille suit la direction du viseur placé au sommet de la station.'],
    aimFeed: ['Émetteur', 'L’émetteur transmet la correction aux chasseurs amis à portée.'],
    baseline: ['Rail de mesure', 'Le chariot allonge la base de mesure pour relever une direction plus lointaine.'],
    longFeed: ['Relais supérieur', 'La tête tournante dirige la correction vers les chasseurs plus éloignés.'],
    guide: 'Ouvrez Machines puis Pièces ou touchez un élément pour connaître son rôle. En cas d’arrêt, la raison figure au-dessus de l’image. Le mode Fixe fige la vue pendant que l’équipe poursuit son travail. Sur le pupitre et dehors, la bande ambre indique l’avancement d’un accessoire en fabrication sur place. Un poste éteint peut encore assurer un service minimal.',
    lessons: {
      spaceport: 'Repérez à l’extérieur le vaisseau que dessert chaque guide en mouvement. Une housse protège l’identité d’un visiteur. Une réservation laisse le quai vide.',
      probe_pad: 'Le banc vérifie que la sonde peut être équipée sans la faire partir. Quand le quota est épuisé, tout le banc attend. Si le minerai et le silicium suffisent pour une sonde de base, ses ailes peuvent encore bouger alors que les autres essais attendent.',
      telescope: 'La parabole étend votre champ de vision. Les instruments supplémentaires servent à lire la météo puis à examiner un relevé plus en détail.',
      obs_station: 'La table montre comment la station aide les chasseurs amis à viser. Les étages supplémentaires étendent sa portée. L’aiguille ne révèle la position d’aucun vaisseau.',
    },
  },
} as const;

type Words = typeof flightTools.en;
export type FlightPart = { [K in keyof Words]: Words[K] extends readonly [string, string] ? K : never }[keyof Words];
export const flightFittings: Record<FlightKey, readonly FlightPart[][]> = {
  spaceport: [['serviceFloor', 'portDesk', 'watchWheel', 'smallGates'], ['mediumGates'], ['largeGates']],
  probe_pad: [['serviceFloor', 'padDesk', 'captive', 'hinges'], ['lensRail'], ['tankLock']],
  telescope: [['serviceFloor', 'skyDesk', 'skyRing', 'focusBed'], ['weatherDisc'], ['scanHead']],
  obs_station: [['serviceFloor', 'aimDesk', 'aimRule', 'aimFeed'], ['baseline'], ['longFeed']],
};
export const flightParts = (key: BuildingKey, level: number) =>
  Object.hasOwn(flightFittings, key) ? flightFittings[key as FlightKey].slice(0, level).flat() : undefined;
const names = new Set<string>(Object.values(flightFittings).flat(2));
export const flightPart = (id: string): id is FlightPart => names.has(id);
