/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§16–18, 28–29, 32 | docs/ANIMATION.md §31 | docs/DAT.md §14.215 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.226 | docs/MANUAL_PLAN.md §10.204 | docs/AUDIO_PLAN.md §20 */
/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§24–27 | docs/ANIMATION.md §30 | docs/DAT.md §14.210 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.221 | docs/MANUAL_PLAN.md §10.199 | docs/AUDIO_PLAN.md §19 */
/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§11, 19–21 | docs/ANIMATION.md §28 | docs/DAT.md §14.208 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.219 | docs/MANUAL_PLAN.md §10.197 */
/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§08, 13–15, 22 | docs/ANIMATION.md §29 | docs/DAT.md §14.209 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.220 | docs/MANUAL_PLAN.md §10.198 */
/** @spec docs/BACKLOG.md#O5-41 | docs/DAT.md §14.185 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.157, 14.174 | docs/MANUAL_PLAN.md §§10.134, 10.152 | docs/MOVEMENTS.md §02 | docs/ANIMATION.md §23 | docs/AUDIO_PLAN.md §15 */
/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§04–07, 23 | docs/ANIMATION.md §27 | docs/DAT.md §14.184 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.184 | docs/MANUAL_PLAN.md §10.161 */
/** @spec docs/BACKLOG.md#O1-105 | docs/MOVEMENTS.md §§01–03, 30–31 | docs/ANIMATION.md §25 | docs/DAT.md §14.175 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.176 | docs/MANUAL_PLAN.md §10.153 */
/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§09, 10, 12 | docs/ANIMATION.md §24 | docs/DAT.md §14.172 | docs/DESIGN_SYSTEM_APP.md §14.173 | docs/MANUAL_PLAN.md §10.151 */
/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§02, 03 | docs/ANIMATION.md §23 | docs/DAT.md §14.168 | docs/DESIGN_SYSTEM_APP.md §14.169 | docs/MANUAL_PLAN.md §10.148 */
import type { TradePart } from './tradeTools';
import type { FactoryPart } from './factoryTools';
import type { FlightPart } from './flightTools';
import type { GeneratorPart } from './generatorTools';
import type { ServicePart } from './serviceTools';
import { GENERIC_MINE, type FoodId } from '@atg/shared';
import type { WaterPart } from './waterPlant';

export const productionTools = {
  en: {
    pit: 'Hoist and crushing line',
    well: 'Cold traps and compressor',
    farm: 'Hydroponic beds',
    parts: 'Machine parts',
    face: ['Cut face', 'The shape and colour of the rock show which material the mine extracts.'],
    drill: ['Drill', 'The bit turns and presses into the rock. Dust rises as it cuts.'],
    lift: ['Hoist', 'The skip lifts rock to the upper belt. It waits there until the load is clear.'],
    winch: ['Winding gear', 'The drum winds in the cable as the skip rises. The top wheel guides it.'],
    belt: ['Feed belt', 'The top strand takes rock to the crusher. The empty strand returns below.'],
    jaw: ['Crusher', 'The rolls turn towards each other. The screen below sorts the crushed rock before it reaches the lower belt.'],
    hopper: ['Loading hopper', 'The lower belt feeds this hopper. Its slide opens over the waiting truck.'],
    split: ['Second hopper', 'The other belt serves a second outlet. The truck takes turns at the two outlets.'],
    collector: ['Second drill and dust collector', 'A second drill opens another cut. The pipes draw dust away from both bits.'],
    truck: ['Loading truck', 'The truck waits for the outlet to close before taking its load back under the arch.'],
    hydrogen: ['Hydrogen trap', 'The single neck leads the gas to the cold vessel.'],
    oxygen: ['Oxygen trap', 'The fork splits the oxygen flow between two cold passages.'],
    deuterium: ['Deuterium trap', 'A return bend takes the gas through the cooler again.'],
    compressor: ['Compressor', 'The piston squeezes the gas between the ends of the cylinder. The fan below carries heat away.'],
    relief: ['Relief stack', 'A short flare above the outlet marks a pressure release.'],
    coupler: ['Bottle coupling', 'The head seals against the bottle before gas flows. It lifts clear before the truck moves.'],
    column: ['Cold column', 'Gas rises between the plates of the high column. The return pipe carries it down again.'],
    cooler: ['Heat exchanger', 'The fins cool the return pipe beside the second compressor.'],
    bins: ['Bins and bottles', 'Each outlet feeds a bin of solids or a gas bottle. The sorter works without drawing on deposits.'],
    head: ['Sorting drum', 'The crew runs the drum. Its spiral of holes feeds each outlet in turn. Without a crew the drum stops.'],
    outlet: ['Discharge spout', 'When a hole reaches the bottom, a short stream enters the receiver below.'],
    food_1: ['Staple rations', 'Grain roots reach the water. Carbon and phosphor feed the crop. Sacks leave on the tray.'],
    food_2: ['Preserved food', 'Fruit grows above the roots. The bed takes carbon, water and sulfur. The tray carries preserves.'],
    food_3: ['Cultured meals', 'The vats take water, carbon and silicon. The liquid moves in the windows and the tray carries sealed pots.'],
    vent: ['Roof vent', 'The flap opens above a working bed to let warm air out.'],
    gutter: ['Irrigation', 'Each bed has its own water feed. One can stop while the others stay wet.'],
    shutter: ['Tray hatch', 'The shutter lifts before the tray comes out and waits for it to return.'],
    nursery: ['Nursery', 'The upper shelf supplies young plants or starter cultures on a separate water circuit.'],
    tanks: ['Dosing tanks', 'The raised tanks feed the beds. The narrow tubes show circulation.'],
    guide: [
      'Open Machinery in the inspection. Touch a part or choose it under Parts. In a pit, the cut through the rock shows the drill and the winding gear. Follow the skip to the rolls, the screen and the truck. Look for a second hopper, then a second drill. A gas well has a single neck for hydrogen, a fork for oxygen or a return bend for deuterium. It gains a high column, then another compressor. The drum inside a generic mine feeds bins and bottles in turn. When the last worker leaves, the drum stops, the lights go out and the mine falls silent.',
      'On a farm, follow the roots down to the water. Grain needs phosphor and fruit needs sulfur. The vats for cultured meals take silicon. Every line also uses carbon and water. Look for sacks, preserves or sealed pots on the tray. A nursery and then raised dosing tanks appear as the farm grows. If one food lacks an ingredient, is switched off or is being changed, its tray stops and its light and sound fade. The other foods can keep moving.',
      'A full store stops the line. An exhausted deposit stops its mine. The loading strokes show how the work is done. Read the actual amounts in the resource panel. Holding the picture keeps the working lights and sound.',
    ],
  },
  fr: {
    pit: 'Treuil et concassage',
    well: 'Pièges froids et compresseur',
    farm: 'Cultures hydroponiques',
    parts: 'Pièces de la machine',
    face: ['Front de taille', 'La forme et la couleur de la roche indiquent la matière extraite.'],
    drill: ['Foreuse', 'Le foret tourne et appuie sur la roche. La poussière monte au contact.'],
    lift: ['Monte-charge', 'La benne porte la roche au tapis supérieur. Elle attend que la charge ait quitté la benne pour redescendre.'],
    winch: ['Treuil', 'Le tambour enroule le câble quand la benne monte. La poulie du haut guide le câble.'],
    belt: ['Tapis d’alimentation', 'La roche va au concasseur sur le dessus du tapis. Le tapis revient à vide par le dessous.'],
    jaw: ['Concasseur', 'Les rouleaux tournent en sens opposés. Le tamis trie les fragments avant le tapis inférieur.'],
    hopper: ['Trémie', 'Le tapis inférieur alimente cette trémie. Sa vanne s’ouvre au-dessus du camion à l’arrêt.'],
    split: ['Seconde trémie', 'L’autre tapis alimente une seconde sortie. Le camion passe à chaque sortie à tour de rôle.'],
    collector: ['Seconde foreuse et aspiration', 'Une seconde foreuse ouvre un autre front. Les conduites aspirent la poussière des deux forets.'],
    truck: ['Camion de chargement', 'Le camion attend la fermeture de la sortie avant de ramener la charge sous l’abri.'],
    hydrogen: ['Piège à hydrogène', 'Le col simple conduit le gaz à la cuve froide.'],
    oxygen: ['Piège à oxygène', 'La fourche répartit le débit d’oxygène entre deux conduits froids.'],
    deuterium: ['Piège à deutérium', 'Le coude de retour fait repasser le gaz dans le refroidisseur.'],
    compressor: ['Compresseur', 'Le piston comprime le gaz dans le cylindre. Le ventilateur en dessous évacue la chaleur.'],
    relief: ['Cheminée de décharge', 'Une courte lueur au-dessus de la sortie indique une baisse de pression.'],
    coupler: ['Raccord des bouteilles', 'La tête ferme le raccord avant le passage du gaz. Elle se relève avant le départ du camion.'],
    column: ['Colonne froide', 'Le gaz monte entre les plateaux de la haute colonne. La conduite de retour le ramène en bas.'],
    cooler: ['Échangeur de chaleur', 'Les ailettes refroidissent le retour près du second compresseur.'],
    bins: ['Bacs et bouteilles', 'Chaque sortie alimente un bac de solides ou une bouteille de gaz. Le tri ne puise dans aucun gisement.'],
    head: ['Tambour de tri', 'L’équipe fait tourner le tambour. Ses ouvertures en spirale alimentent chaque bec à tour de rôle. Sans équipe, le tambour s’arrête.'],
    outlet: ['Bec de sortie', 'Quand une ouverture passe en bas, un bref jet remplit le récipient placé dessous.'],
    food_1: ['Rations de base', 'Les racines du blé plongent dans l’eau. Le carbone et le phosphore nourrissent la culture. Les sacs sortent sur le plateau.'],
    food_2: ['Conserves', 'Les fruits poussent au-dessus des racines. Le bac reçoit du carbone, de l’eau et du soufre. Les conserves sortent sur le plateau.'],
    food_3: ['Repas de culture', 'Les cuves reçoivent de l’eau, du carbone et du silicium. Le liquide circule dans les tubes. Le plateau emporte les pots fermés.'],
    vent: ['Volet du toit', 'Le volet s’ouvre au-dessus d’une culture active pour laisser sortir l’air chaud.'],
    gutter: ['Irrigation', 'Chaque bac a sa propre arrivée d’eau. L’un peut s’arrêter tandis que les autres restent irrigués.'],
    shutter: ['Trappe de sortie', 'Le volet se lève avant la sortie du plateau et attend son retour pour se fermer.'],
    nursery: ['Pépinière', 'L’étagère haute alimente les jeunes plants ou les cultures de départ par un autre circuit d’eau.'],
    tanks: ['Cuves de dosage', 'Les cuves en hauteur alimentent les cultures. Les tubes étroits montrent la circulation.'],
    guide: [
      'Dans l’inspection, ouvrez Machines. Touchez une pièce ou choisissez son nom dans Pièces. La coupe dans la roche révèle la foreuse et le treuil. Suivez la benne jusqu’aux rouleaux du concasseur, puis le tamis et le camion. Repérez la seconde trémie, puis la seconde foreuse. Le puits de gaz porte un col simple pour l’hydrogène, une fourche pour l’oxygène ou un coude de retour pour le deutérium. Il reçoit une colonne haute, puis un autre compresseur. Le tambour de la mine générique alimente les bacs et les bouteilles à tour de rôle. Quand la dernière personne quitte son poste, le tambour s’arrête, les lampes s’éteignent et la mine devient silencieuse.',
      'À la ferme, suivez les racines jusqu’à l’eau. Les céréales demandent du phosphore, les fruits du soufre et les cuves de culture du silicium. Chaque ligne utilise aussi du carbone et de l’eau. Repérez les sacs, les conserves ou les pots fermés sur le plateau. La ferme gagne une pépinière, puis des cuves de dosage en hauteur. Si un ingrédient manque, si vous arrêtez une ligne ou si vous changez son aliment, son plateau s’immobilise, son voyant s’éteint et son bruit cesse. Les autres lignes peuvent continuer.',
      'Un stock plein arrête la ligne. Un gisement épuisé arrête sa mine. Les gestes de chargement montrent le travail. Consultez les quantités réelles dans le panneau des ressources. Quand vous figez l’image, les voyants et le son restent actifs.',
    ],
  },
} as const;

export type ProductionPart = Exclude<keyof typeof productionTools.en, 'pit' | 'well' | 'farm' | 'guide' | 'parts'>;

import type { YardPart } from './yardTools';
import type { CivicPart } from './civicTools';
export type MachinePart = CivicPart | YardPart | WaterPart | ProductionPart | ServicePart | GeneratorPart | FactoryPart | FlightPart | TradePart;

export function productionParts(key: string, level: number, recipe: string | null, foods: FoodId[]): ProductionPart[] {
  const parts: ProductionPart[] = [];
  if (key === 'farm') {
    parts.push(...foods, 'gutter', 'vent', 'shutter');
    if (level >= 2) parts.push('nursery');
    if (level >= 3) parts.push('tanks');
  } else if (recipe === GENERIC_MINE.recipe) parts.push('head', 'outlet', 'bins');
  else {
    const gas = recipe?.slice(8);
    if (gas === 'hydrogen' || gas === 'oxygen' || gas === 'deuterium') {
      parts.push(gas, 'compressor', 'relief', 'coupler');
      if (level >= 2) parts.push('column');
      if (level >= 3) parts.push('cooler');
    } else {
      parts.push('face', 'drill', 'lift', 'winch', 'belt', 'jaw', 'hopper');
      if (level >= 2) parts.push('split');
      if (level >= 3) parts.push('collector');
    }
    parts.push('truck');
  }
  return parts;
}
