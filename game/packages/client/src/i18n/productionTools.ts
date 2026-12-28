/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§09, 10, 12 | docs/ANIMATION.md §24 | docs/DAT.md §14.172 | docs/DESIGN_SYSTEM_APP.md §14.173 | docs/MANUAL_PLAN.md §10.151 */
/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§02, 03 | docs/ANIMATION.md §23 | docs/DAT.md §14.168 | docs/DESIGN_SYSTEM_APP.md §14.169 | docs/MANUAL_PLAN.md §10.148 */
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
    jaw: ['Crusher', 'The rolls break up the rock before it goes to the lower belt.'],
    hopper: ['Loading hopper', 'The lower belt feeds this hopper. Its slide opens over the waiting truck.'],
    split: ['Second hopper', 'The other belt serves a second outlet. The truck takes turns at the two outlets.'],
    collector: ['Second drill and dust collector', 'A second drill opens another cut. The pipes draw dust away from both bits.'],
    truck: ['Loading truck', 'The truck waits for the outlet to close before carrying the load back to the covered bay.'],
    hydrogen: ['Hydrogen trap', 'The single neck leads the gas to the cold vessel.'],
    oxygen: ['Oxygen trap', 'The fork splits the oxygen flow between the cold vessels.'],
    deuterium: ['Deuterium trap', 'A return bend takes the gas through the cooler again.'],
    compressor: ['Compressor', 'The piston compresses the gas. The blades carry heat away.'],
    relief: ['Relief stack', 'A short flare above the outlet marks a pressure release.'],
    coupler: ['Bottle coupling', 'The head seals against the bottle before gas flows. It lifts clear before the truck moves.'],
    column: ['Cold column', 'The gas rises up the tall pipe for another cooling stage.'],
    cooler: ['Heat exchanger', 'The fins cool the return pipe beside the second compressor.'],
    bins: ['Receiving bins', 'Each fixed bin receives a different material. The sorter works without drawing on deposits.'],
    head: ['Distributor', 'The balanced arm turns above the bins. Its speed follows the total output.'],
    outlet: ['Discharge spout', 'A short stream shows where the material passes into a bin.'],
    food_1: ['Staple rations', 'Ears of grain mark this line. Water moves along the bed when it runs.'],
    food_2: ['Preserved food', 'Fruit marks this line. Its leaves stir while this bed is working.'],
    food_3: ['Cultured meals', 'Small vats mark this line. The narrow windows show the liquid circulating.'],
    vent: ['Roof vent', 'The flap opens above a working bed to let warm air out.'],
    gutter: ['Irrigation', 'Each bed has its own water feed. One can stop while the others stay wet.'],
    shutter: ['Tray hatch', 'The shutter lifts before the tray comes out and waits for it to return.'],
    nursery: ['Nursery', 'The small vault gives the growing beds a second water circuit.'],
    tanks: ['Dosing tanks', 'The raised tanks feed the beds. The narrow tubes show circulation.'],
    guide: [
      'Open Machinery in the inspection. Touch a part or choose it under Parts. In a pit, follow the skip to the crusher and the truck. Look for a second hopper, then a second drill. A gas well has a single neck for hydrogen, a fork for oxygen or a return bend for deuterium. It gains a high column, then another compressor. The automatic distributor of a generic mine can turn without a crew.',
      'On a farm, look for grain for staple rations, fruit for preserved food and vats for cultured meals. A nursery and then raised dosing tanks appear as the farm grows. If one food lacks an ingredient, is switched off or is being changed, its tray stops and its light and sound fade. The other foods can keep moving.',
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
    jaw: ['Concasseur', 'Les rouleaux brisent la roche avant son passage sur le tapis inférieur.'],
    hopper: ['Trémie', 'Le tapis inférieur alimente cette trémie. Sa vanne s’ouvre au-dessus du camion à l’arrêt.'],
    split: ['Seconde trémie', 'L’autre tapis alimente une seconde sortie. Le camion passe à chaque sortie à tour de rôle.'],
    collector: ['Seconde foreuse et aspiration', 'Une seconde foreuse ouvre un autre front. Les conduites aspirent la poussière des deux forets.'],
    truck: ['Camion de chargement', 'Le camion attend la fermeture de la sortie avant de ramener la charge sous l’abri.'],
    hydrogen: ['Piège à hydrogène', 'Le col simple conduit le gaz à la cuve froide.'],
    oxygen: ['Piège à oxygène', 'La fourche répartit le débit d’oxygène entre les cuves froides.'],
    deuterium: ['Piège à deutérium', 'Le coude de retour fait repasser le gaz dans le refroidisseur.'],
    compressor: ['Compresseur', 'Le piston comprime le gaz. Les pales évacuent la chaleur.'],
    relief: ['Cheminée de décharge', 'Une courte lueur au-dessus de la sortie indique une baisse de pression.'],
    coupler: ['Raccord des bouteilles', 'La tête ferme le raccord avant le passage du gaz. Elle se relève avant le départ du camion.'],
    column: ['Colonne froide', 'Le gaz monte dans la haute conduite pour refroidir encore.'],
    cooler: ['Échangeur de chaleur', 'Les ailettes refroidissent le retour près du second compresseur.'],
    bins: ['Bacs de réception', 'Chaque bac fixe reçoit une matière différente. Le tri ne puise dans aucun gisement.'],
    head: ['Répartiteur', 'Le bras équilibré tourne au-dessus des bacs. Sa vitesse suit la production totale.'],
    outlet: ['Bec de sortie', 'Un bref écoulement montre le passage de la matière dans un bac.'],
    food_1: ['Rations de base', 'Les épis signalent cette ligne. L’eau circule le long du bac en activité.'],
    food_2: ['Conserves', 'Les fruits signalent cette ligne. Les feuilles bougent quand la culture est en activité.'],
    food_3: ['Repas de culture', 'Les petites cuves signalent cette ligne. Les tubes étroits montrent la circulation du liquide.'],
    vent: ['Volet du toit', 'Le volet s’ouvre au-dessus d’une culture active pour laisser sortir l’air chaud.'],
    gutter: ['Irrigation', 'Chaque bac a sa propre arrivée d’eau. L’un peut s’arrêter tandis que les autres restent irrigués.'],
    shutter: ['Trappe de sortie', 'Le volet se lève avant la sortie du plateau et attend son retour pour se fermer.'],
    nursery: ['Pépinière', 'La petite serre apporte un second circuit d’eau aux cultures.'],
    tanks: ['Cuves de dosage', 'Les cuves en hauteur alimentent les cultures. Les tubes étroits montrent la circulation.'],
    guide: [
      'Dans l’inspection, ouvrez Machines. Touchez une pièce ou choisissez son nom dans Pièces. Dans la mine, suivez la benne jusqu’au concasseur et au camion. Repérez la seconde trémie, puis la seconde foreuse. Le puits de gaz porte un col simple pour l’hydrogène, une fourche pour l’oxygène ou un coude de retour pour le deutérium. Il reçoit une colonne haute, puis un autre compresseur. Le répartiteur automatique de la mine générique peut tourner sans équipe.',
      'À la ferme, repérez les épis des rations de base, les fruits des conserves et les cuves des repas de culture. La ferme gagne une pépinière, puis des cuves de dosage en hauteur. Si un ingrédient manque, si vous arrêtez une ligne ou si vous changez son aliment, son plateau s’immobilise, son voyant s’éteint et son bruit cesse. Les autres lignes peuvent continuer.',
      'Un stock plein arrête la ligne. Un gisement épuisé arrête sa mine. Les gestes de chargement montrent le travail. Consultez les quantités réelles dans le panneau des ressources. Quand vous figez l’image, les voyants et le son restent actifs.',
    ],
  },
} as const;

export type ProductionPart = Exclude<keyof typeof productionTools.en, 'pit' | 'well' | 'farm' | 'guide' | 'parts'>;

export type MachinePart = WaterPart | ProductionPart | ServicePart;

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
