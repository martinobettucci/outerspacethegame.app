/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§24–27 | docs/ANIMATION.md §30 | docs/DAT.md §14.210 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.221 | docs/MANUAL_PLAN.md §10.199 | docs/AUDIO_PLAN.md §18 */
import {
  BUILDING_LEVELS, BULK_M_DISCOUNT, GEAR, UNITS, buildableSizes, levelMark, recipeEngine, titleTerm,
  type BuildingKey, type Language,
} from '@atg/shared';
import { isYard, type YardFit, type YardKey, type YardReading, type YardStop } from '../scenes/three/architecture/yardOrders';
import { term } from './catalogue';

export const yardMachines = {
  keelLine: ['Hull assembly', 'Assemblage des coques'],
  arcLine: ['Ring assembly', 'Assemblage de l’anneau'],
  gaugeLine: ['Weapon inspection', 'Contrôle des armes'],
  provingLine: ['Unit test bed', 'Banc d’essai des unités'],
} as const;

const en = {
  yardWork: ['Workpiece', 'Choose the piece on the line to recognise it by its shape.'],
  benchWork: ['Bench article', 'Choose the equipment on the small bench to see which fitting is under test.'],
  yardDeck: ['Service floor', 'The gaps under the plates leave room for cables and pipes.'],
  yardDesk: ['Control desk', 'The operator watches the lamps from outside the path of the tools.'],
  stocks: ['Keel supports', 'The paired blocks hold the hull level along its spine.'],
  keelReader: ['Travelling gauge', 'The gauge follows the keel to check the line of the hull.'],
  motorSeat: ['Engine mount', 'The mount centres the engine tool behind the hull.'],
  coldTool: ['Cooling fins', 'The fins draw heat away from the cold engine tool.'],
  hotTool: ['Flared shield', 'The wide mouth keeps heat away from the feed pipe.'],
  gasTool: ['Gas fork', 'The fork divides the gas between the test nozzles.'],
  fittingBench: ['Fitting bench', 'A turning spindle checks the piece of ship equipment on the bench.'],
  plateStand: ['Forming rolls', 'The rolls bend matching plates for medium hulls.'],
  highBridge: ['High bridge', 'A second gauge checks the top of a large hull.'],
  sectorBed: ['Curved saddle', 'The blocks hold a gate section at the curve of the ring.'],
  arcRoll: ['Bending wheel', 'The wheel guides the steel along the curve.'],
  sectorHead: ['Setting head', 'The head descends to check the gap above the crystal seat.'],
  callerBench: ['Signal bench', 'The small rotor tests the aerial of the gate caller.'],
  sectorFeed: ['Feed tower', 'The carriage lifts a guide into line with the edge of the ring.'],
  rimSight: ['Rim sight', 'The upper sight checks the angle between the ends of the section.'],
  weaponSeat: ['Inspection table', 'The stops hold a weapon fitting or a routing board in place.'],
  boreGauge: ['Gauge slide', 'The slide carries a reader over the piece on the table.'],
  coilBank: ['Coil bank', 'The copper windings supply the test pulse.'],
  trueLamp: ['Alignment light', 'The second reader checks the far edge of the fitting.'],
  fumeWheel: ['Extractor fan', 'The fan draws hot air away from the coils.'],
  unitBed: ['Assembly pit', 'The raised platform supports the base of a gun or the tracks of a tank.'],
  pitProbe: ['Side probe', 'The probe travels along the lower edge of the unit.'],
  serviceRamp: ['Access ramp', 'The low slope gives the crew a way onto the platform.'],
  armourTest: ['Equipment tester', 'The spindle turns beside the shield plates or escape thrusters under test.'],
  aimReader: ['Sight checker', 'The optical head checks the aim of the mounted weapon.'],
  proofFrame: ['Clearance frame', 'The upper gauge checks the room above the unit.'],
} as const;

export type YardPart = keyof typeof en;
const fr: Record<YardPart, readonly [string, string]> = {
  yardWork: ['Pièce en cours', 'Sélectionnez la pièce sur la ligne pour la reconnaître à sa forme.'],
  benchWork: ['Article sur l’établi', 'Sélectionnez l’équipement du petit établi pour identifier la pièce à l’essai.'],
  yardDeck: ['Plancher technique', 'Les câbles et les conduites passent sous les dalles.'],
  yardDesk: ['Pupitre', 'L’opérateur surveille les voyants à l’écart des outils.'],
  stocks: ['Cales de quille', 'Les cales disposées par paires maintiennent la coque à niveau.'],
  keelReader: ['Jauge mobile', 'La jauge longe la quille pour vérifier l’alignement de la coque.'],
  motorSeat: ['Support moteur', 'Le support centre l’outil derrière la coque.'],
  coldTool: ['Ailettes de refroidissement', 'Les ailettes évacuent la chaleur de l’outil pour moteur froid.'],
  hotTool: ['Écran évasé', 'La bouche évasée protège le conduit de la chaleur.'],
  gasTool: ['Fourche à gaz', 'La fourche répartit le gaz entre les buses d’essai.'],
  fittingBench: ['Établi', 'Une broche tourne pour contrôler la pièce d’équipement du vaisseau.'],
  plateStand: ['Rouleaux de formage', 'Les rouleaux cintrent des tôles identiques pour les coques moyennes.'],
  highBridge: ['Passerelle haute', 'Une seconde jauge vérifie le sommet des grandes coques.'],
  sectorBed: ['Berceau courbe', 'Les appuis maintiennent un tronçon de porte à la courbure de l’anneau.'],
  arcRoll: ['Galet de cintrage', 'Le galet guide l’acier le long de la courbe.'],
  sectorHead: ['Tête de réglage', 'La tête descend pour vérifier le jeu au-dessus du logement du cristal.'],
  callerBench: ['Banc radio', 'Le petit rotor teste l’antenne de l’appareil d’appel de porte.'],
  sectorFeed: ['Tour d’alimentation', 'Le chariot soulève un guide jusqu’au bord de l’anneau.'],
  rimSight: ['Viseur de courbure', 'Le viseur supérieur vérifie l’angle entre les extrémités du tronçon.'],
  weaponSeat: ['Table de contrôle', 'Les butées calent une pièce d’arme ou une carte de répartition.'],
  boreGauge: ['Coulisse de mesure', 'La coulisse fait passer un lecteur au-dessus de la pièce.'],
  coilBank: ['Bloc de bobines', 'Les enroulements de cuivre fournissent l’impulsion d’essai.'],
  trueLamp: ['Lampe d’alignement', 'Le second lecteur vérifie le bord opposé de la pièce.'],
  fumeWheel: ['Ventilateur d’extraction', 'Le ventilateur évacue l’air chaud des bobines.'],
  unitBed: ['Fosse de montage', 'La plateforme porte le socle d’un canon ou les chenilles d’un char.'],
  pitProbe: ['Sonde latérale', 'La sonde longe le bas de l’unité.'],
  serviceRamp: ['Rampe d’accès', 'La pente douce donne accès à la plateforme.'],
  armourTest: ['Banc d’équipement', 'La broche tourne près des plaques de protection ou des propulseurs de fuite à l’essai.'],
  aimReader: ['Contrôle de visée', 'La tête optique vérifie le pointage de l’arme montée.'],
  proofFrame: ['Gabarit de hauteur', 'La jauge supérieure vérifie l’espace libre au-dessus de l’unité.'],
};

export const engineTool = { cold: 'coldTool', hot: 'hotTool', gas: 'gasTool' } as const;
export const yardStages = {
  shipyard: [['stocks', 'keelReader', 'motorSeat', 'fittingBench'], ['plateStand'], ['highBridge']],
  stargate_yard: [['sectorBed', 'arcRoll', 'sectorHead', 'callerBench'], ['sectorFeed'], ['rimSight']],
  weapon_foundry: [['weaponSeat', 'boreGauge', 'coilBank'], ['trueLamp'], ['fumeWheel']],
  military_district: [['unitBed', 'pitProbe', 'serviceRamp', 'armourTest'], ['aimReader'], ['proofFrame']],
} as const satisfies Record<YardKey, readonly (readonly YardPart[])[]>;
export const yardPart = (id: string): id is YardPart => Object.hasOwn(en, id);

export function yardParts(key: BuildingKey, level: number, recipe?: string | null, fit?: YardFit) {
  if (!isYard(key)) return;
  const list: YardPart[] = yardStages[key].slice(0, level).flat();
  const engine = recipeEngine(recipe) ?? fit?.engine;
  if (key === 'shipyard' && engine) list.splice(3, 0, engineTool[engine]);
  if (fit?.part) list.push('yardWork');
  if (fit?.article) list.push('benchWork');
  list.push('yardDesk', 'yardDeck');
  return list;
}

export const yardTools = {
  en: {
    ...en, parts: 'Machine parts',
    stops: {
      order: 'No order', crew: 'No crew at the controls', goods: 'Waiting for supplies',
      held: 'Order on hold', suspended: 'Order suspended', paused: 'Production paused',
      unavailable: 'Out of service', queued: 'Waiting its turn', line: 'Waiting for a production line',
      partner: 'Waiting for the other end', delivery: 'Awaiting delivery', full: 'Store full',
    },
    use: 'In Machinery, open the Parts list or touch the machine. Select a support to learn how it holds the workpiece. The equipment bench can run while the main line rests. When the crew leaves, the tools stop, the working lights go out and the floor falls silent.',
  },
  fr: {
    ...fr, parts: 'Pièces de la machine',
    stops: {
      order: 'Aucune commande', crew: 'Personne au pupitre', goods: 'En attente de fournitures',
      held: 'Commande en attente', suspended: 'Commande suspendue', paused: 'Production suspendue',
      unavailable: 'Hors service', queued: 'En file d’attente', line: 'En attente d’une ligne de production',
      partner: 'En attente de l’autre extrémité', delivery: 'En attente de livraison', full: 'Stockage plein',
    },
    use: 'Dans Machines, ouvrez la liste Pièces ou touchez directement la machine. Sélectionnez un support pour savoir comment il maintient la pièce. L’établi peut traiter un équipement pendant que la ligne principale reste au repos. Quand l’équipe part, les outils s’arrêtent, les voyants s’éteignent et le silence revient.',
  },
} as const satisfies Record<Language, typeof fr & { parts: string; stops: Record<YardStop, string>; use: string }>;

type PieceWords = readonly [string, string];

const hullShape = {
  combat: ['The open wing shows the spars that hold the skin.', 'L’aile ouverte laisse voir les longerons qui portent le revêtement.'],
  cargo: ['The side braces mark the bays of the hold.', 'Les renforts latéraux délimitent les compartiments de la soute.'],
  civil: ['The row of windows runs along the passenger deck.', 'La rangée de hublots longe le pont des passagers.'],
} as const;

const unitShape = {
  turret_light: ['The short barrel sits on a round base.', 'Le tube court repose sur un socle rond.'],
  turret_heavy: ['The twin barrels share a reinforced mount.', 'Les tubes jumelés partagent un affût renforcé.'],
  cannon: ['The braces support the long barrel at an upward angle.', 'Les renforts soutiennent le long tube incliné vers le haut.'],
  tank_ground: ['A single barrel rises above the tracks.', 'Un tube unique se dresse au-dessus des chenilles.'],
  tank_antiair: ['The paired rails point up above the tracks.', 'Les rails jumelés pointent vers le ciel au-dessus des chenilles.'],
  tank_combined: ['The turret carries both a barrel and launch rails.', 'La tourelle porte un tube et des rails de lancement.'],
} as const;

const articleShape: Record<string, PieceWords> = {
  cargo: ['The frames divide the new space in the hold.', 'Les cadres divisent le nouvel espace de chargement.'],
  obs: ['The lenses face out from the observation posts.', 'Les lentilles sont tournées vers l’extérieur du support.'],
  engine: ['The engine nozzles sit side by side.', 'Les tuyères du moteur sont disposées côte à côte.'],
  armor: ['The sloping plates cover the sides of the hull.', 'Les plaques inclinées couvrent les flancs de la coque.'],
  fuel: ['The caps seal the tops of the tanks.', 'Les bouchons ferment le haut des réservoirs.'],
  trim_vanes: ['The fins are set at opposite angles.', 'Les ailettes sont inclinées en sens opposés.'],
  gyro_stabilizers: ['A smaller ring sits inside the outer frame.', 'Un petit anneau se loge dans le cadre extérieur.'],
  gravity_sling: ['The arms support the field ring.', 'Les bras soutiennent l’anneau de la fronde.'],
  jump_primer: ['Copper bands surround the core.', 'Les anneaux de cuivre entourent le cœur.'],
  stargate_caller: ['The dish directs the call towards the gate.', 'La parabole dirige l’appel vers la porte.'],
  ballast_shielding: ['Angled plates protect the ballast.', 'Les plaques inclinées protègent le ballast.'],
  escape_thrusters: ['The paired nozzles point the same way.', 'Les tuyères jumelées pointent dans la même direction.'],
};

function orderedPart(lang: Language, part: NonNullable<YardFit['part']>): PieceWords {
  const fr = lang === 'fr', i = fr ? 1 : 0;
  switch (part.kind) {
    case 'hull': return [titleTerm(lang, part.category + '_' + part.size), hullShape[part.category][i]];
    case 'unit': return [titleTerm(lang, part.key) + ' · ' + levelMark(lang, part.level), unitShape[part.key][i]];
    case 'sector': return fr
      ? ['Tronçon de porte', 'Les logements du cristal suivent la courbe entre les plaques d’acier.']
      : ['Gate section', 'The crystal seats follow the curve between the steel plates.'];
    case 'weapon': return [titleTerm(lang, part.key), part.key === 'salvo_router'
      ? (fr ? 'Les connecteurs longent les bords de la carte.' : 'The connectors run along the edges of the board.')
      : (fr ? 'Le nombre de colliers de renfort indique le grade de l’arme.' : 'The number of reinforcing collars shows the weapon grade.')];
  }
}

/** A fitting has its own marked faces. The name belongs to the design,
 * even when a captain has given the hull a different name. */
export function yardWords(lang: Language, fit?: YardFit) {
  const words = yardTools[lang], key = fit?.article;
  if (!fit?.part && !key) return words;
  const design = key && (GEAR[key]?.level ? GEAR[key]!.slot : key.replace(/_enhanced$/, ''));
  const detail = design && articleShape[design];
  const benchWork: PieceWords = key && detail ? [titleTerm(lang, key), detail[lang === 'fr' ? 1 : 0]] : words.benchWork;
  return { ...words, yardWork: fit?.part ? orderedPart(lang, fit.part) : words.yardWork, benchWork };
}

export function yardReason(lang: Language, yard: YardReading) {
  const fr = lang === 'fr', { main, bench } = yard;
  const waiting = yard.load && (main?.speed === 0 ? main : bench?.speed === 0 ? bench : undefined);
  const { stop, good } = waiting && waiting.lock || yard;
  if (!stop && yard.load) return fr ? 'En service' : 'Running';
  const prefix = !waiting ? '' : waiting === main ? (fr ? 'Ligne · ' : 'Line · ') : (fr ? 'Établi · ' : 'Bench · ');
  const reason = stop === 'goods' && good
    ? (fr ? 'Ressource manquante · ' : 'Missing supply · ') + term(lang, good)
    : yardTools[lang].stops[stop ?? 'order'];
  return prefix + reason;
}

export function yardGuide(lang: Language, pct: (n: number) => string) {
  const [first, second, last] = BUILDING_LEVELS.map(l => levelMark(lang, l));
  const sizes = buildableSizes(BUILDING_LEVELS[0]).join(', ').toUpperCase();
  const larger = buildableSizes(BUILDING_LEVELS[2]).at(-1)!.toUpperCase();
  const weapons = Object.values(GEAR).filter(g => g.fabricator === 'weapon_foundry')
    .map(g => titleTerm(lang, g.key)).join(' · ');
  const tank = levelMark(lang, UNITS.tank_ground.levels), gun = levelMark(lang, UNITS.cannon.levels);
  return lang === 'fr' ? {
    shipyard: 'Les cales portent une coque de combat, civile ou de transport. Tailles au ' + first + ' (' + sizes
      + '). Dès le ' + second + ', une coque moyenne coûte ' + pct(BULK_M_DISCOUNT) + ' de moins en matériaux. Le '
      + last + ' permet aussi la taille ' + larger + '. Le changement de moteur immobilise les outils. Pour réparer une coque, passez par l’atelier du port. Pour changer son équipement, ouvrez le vaisseau en stock ou son porteur.',
    stargate_yard: 'Le berceau reçoit un tronçon quand le chantier prend en charge la construction. Chaque niveau d’un chantier actif permet de construire une porte de plus à la fois sur ce monde. Pour une porte commune, une extrémité terminée attend l’autre. Le centre du gabarit reste ouvert.',
    weapon_foundry: 'Le lecteur contrôle la pièce commandée. Le grade indique la puissance de l’amélioration. Articles disponibles dès l’ouverture de l’arsenal · ' + weapons + '.',
    military_district: 'Cherchez sur la plateforme la tourelle, le canon ou le char de la commande. Son grade ne peut dépasser le niveau du district. Les tourelles et le canon vont jusqu’au ' + gun + ', les chars jusqu’au ' + tank + '.',
  } : {
    shipyard: 'The supports take combat, civil and cargo hulls. At ' + first + ' choose from sizes ' + sizes + '. From '
      + second + ', a medium hull costs ' + pct(BULK_M_DISCOUNT) + ' less in materials. At ' + last + ', size ' + larger
      + ' also fits. Changing the engine setting stops the line. For hull repairs, use the workshop at the port. To change equipment, open the stored ship or its carrier.',
    stargate_yard: 'The saddle holds a section when the yard takes the job. Each level of an active yard lets this world build one more gate at a time. For a shared gate, a finished end waits for the other end. The centre of the jig stays open.',
    weapon_foundry: 'The reader checks the ordered piece. The grade tells you how strong the upgrade is. Available from the first foundry level · ' + weapons + '.',
    military_district: 'Look for the ordered turret, cannon or tank on the platform. Its grade cannot exceed the level of the district. Turrets and the cannon reach ' + gun + ', tanks reach ' + tank + '.',
  };
}
