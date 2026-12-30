/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§16–18, 28–29, 32 | docs/ANIMATION.md §31 | docs/DAT.md §14.215 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.226 | docs/MANUAL_PLAN.md §10.204 | docs/AUDIO_PLAN.md §20 */
import {
  CASINO_HOUSE_BONUS, DIPLOMATIC_BONUS_PINGS, DIPLOMATIC_BONUS_SHARES, HABITAT,
  type BuildingKey, type Language,
} from '@atg/shared';
import { postPercent } from './buildingPosts';
import { isCivic, type CivicKey, type CivicState, type CivicStop } from '../scenes/three/architecture/civicWork';
import { term } from './catalogue';

export const civicMachines = {
  hailDesk: ['Signal exchange', 'Standard de liaison'],
  feeEngine: ['Fee calculator', 'Calculateur de frais'],
  charterTable: ['Charter table', 'Table des chartes'],
  airChamber: ['Air treatment chamber', 'Chambre de traitement de l’air'],
  habitatBerth: ['Habitat assembly', 'Assemblage de l’habitat'],
  landStation: ['Jacks and ballast pumps', 'Vérins et pompes de ballast'],
} as const;

const en = {
  civicDesk: ['Control desk', 'The operator can see the lamps from a safe distance.'],
  civicDeck: ['Service floor', 'The raised plates protect the cables underfoot.'],
  hailHorns: ['Signal horns', 'The flared mouths turn to line up the link.'],
  hailBank: ['Hail sockets', 'The sliding contact checks a row of sockets for each level.'],
  grantKeys: ['Sharing keys', 'Each key stands for an extra sharing slot.'],
  linkRack: ['Relay cabinet', 'The shutters slide apart to expose the channel lights.'],
  relayArch: ['High relay', 'The turning head directs the signal above the cabinet.'],
  feeBearings: ['Drum supports', 'The bearings keep the drum level while it turns.'],
  feeDrum: ['Counting drum', 'The bands show how a trading pool divides the fee.'],
  houseIndex: ['House share', 'The needle marks the increase in the house share at this level.'],
  feeGear: ['Side wheel', 'Each tooth advances the count by one mark.'],
  feeRule: ['Checking scale', 'The reader runs along the scale to check the calculation.'],
  charterGlass: ['Glass desk', 'The two columns put the terms of a charter side by side.'],
  charterReader: ['Reading bar', 'The light travels across the glass to check the alignment of the columns.'],
  sealRack: ['Seal stand', 'The wheel presents each seal in turn for inspection.'],
  charterFiles: ['Archive lift', 'The carriage moves between the drawers behind the desk.'],
  airShell: ['Chamber wall', 'The open side reveals the space where the air circulates.'],
  swirlHead: ['Turning vanes', 'The vanes send air round the chamber.'],
  airInlet: ['Intake fans', 'The fans draw air into the base of the chamber.'],
  airField: ['Plasma', 'The bright gas appears inside the chamber during treatment.'],
  airReturn: ['Return circuit', 'The moving light follows the pressure in the return pipes.'],
  airCrown: ['Upper nozzle', 'The nozzle lowers towards the centre of the chamber.'],
  hullStocks: ['Hull supports', 'The two rails support the sides of the habitat.'],
  seamTrack: ['Seam gauge', 'The head travels along the lower edge of the frame.'],
  hullFrame: ['Habitat frame', 'The crossbars leave room between the rows of mounting plates.'],
  hullCores: ['Fitted colonizers', 'Each glazed module sits on its own plate.'],
  reactorPod: ['Reactor cradle', 'The last stage sets the reactor between the mounting plates.'],
  moduleGauge: ['Height gauge', 'The slide checks the height of the modules from the side.'],
  hullBridge: ['Overhead bridge', 'A trolley carries a gauge over the assembly bed.'],
  ballastDeck: ['Deck frame', 'The beams spread the weight of the platform across the piles.'],
  cellBank: ['Cell rack', 'The cells supply power to the pumps and jacks.'],
  pileOne: ['First jack', 'The collar slides along the pile to keep the deck level.'],
  pumpOne: ['First pump', 'The wheel moves water through the ballast circuit.'],
  pileTwo: ['Second jack', 'The second collar lifts after the first one.'],
  pumpTwo: ['Second pump', 'This wheel turns the other way to feed the next ballast tank.'],
  pileThree: ['Third jack', 'The last collar corrects the height at the far end of the deck.'],
  pumpThree: ['Third pump', 'The small window shows the flow to the last ballast tank.'],
} as const;

export type CivicPart = keyof typeof en;
const fr: Record<CivicPart, readonly [string, string]> = {
  civicDesk: ['Pupitre', 'La personne de garde voit les voyants à distance des pièces mobiles.'],
  civicDeck: ['Plancher technique', 'Les dalles surélevées protègent les câbles sous les pieds.'],
  hailHorns: ['Cornets de liaison', 'Les pavillons pivotent pour orienter le signal.'],
  hailBank: ['Prises d’appel', 'Le contact mobile vérifie une rangée de prises par niveau.'],
  grantKeys: ['Touches de partage', 'Chaque touche représente une autorisation de partage supplémentaire.'],
  linkRack: ['Armoire de relais', 'Les volets s’écartent pour découvrir les voyants des canaux.'],
  relayArch: ['Relais supérieur', 'La tête tournante dirige le signal au-dessus de l’armoire.'],
  feeBearings: ['Paliers du tambour', 'Les paliers maintiennent le tambour horizontal pendant sa rotation.'],
  feeDrum: ['Tambour de comptage', 'Les graduations montrent comment se répartissent les frais dans une réserve d’échange.'],
  houseIndex: ['Part du casino', 'L’aiguille indique de combien la part du casino augmente à ce niveau.'],
  feeGear: ['Roue latérale', 'Les dents font avancer le compte d’une graduation à la fois.'],
  feeRule: ['Règle de contrôle', 'Le lecteur parcourt les graduations pour vérifier le calcul.'],
  charterGlass: ['Table vitrée', 'Les deux colonnes présentent les clauses d’une charte côte à côte.'],
  charterReader: ['Barre de lecture', 'La lumière balaie la vitre pour vérifier l’alignement des colonnes.'],
  sealRack: ['Porte-sceaux', 'La roue présente les sceaux à tour de rôle pour le contrôle.'],
  charterFiles: ['Ascenseur des archives', 'Le chariot passe d’un tiroir à l’autre derrière la table.'],
  airShell: ['Paroi de la chambre', 'Le côté ouvert laisse voir l’espace où circule l’air.'],
  swirlHead: ['Pales rotatives', 'Les pales font tourbillonner l’air dans la chambre.'],
  airInlet: ['Ventilateurs d’entrée', 'Les ventilateurs aspirent l’air à la base de la chambre.'],
  airField: ['Plasma', 'Le gaz lumineux apparaît dans la chambre pendant le traitement.'],
  airReturn: ['Circuit de retour', 'Le voyant mobile suit la pression dans les conduites de retour.'],
  airCrown: ['Buse supérieure', 'La buse descend vers le centre de la chambre.'],
  hullStocks: ['Cales de coque', 'Les deux rails soutiennent les flancs de l’habitat.'],
  seamTrack: ['Jauge de joint', 'La tête longe le bord inférieur de l’armature.'],
  hullFrame: ['Armature de l’habitat', 'Les traverses laissent un espace entre les rangées de platines.'],
  hullCores: ['Colonisateurs posés', 'Chaque module vitré repose sur sa propre platine.'],
  reactorPod: ['Berceau du réacteur', 'La dernière étape place le réacteur entre les platines.'],
  moduleGauge: ['Jauge de hauteur', 'La coulisse mesure la hauteur des modules par le côté.'],
  hullBridge: ['Pont roulant', 'Un chariot porte une jauge au-dessus du banc de montage.'],
  ballastDeck: ['Ossature du pont', 'Les poutres répartissent le poids de la plateforme sur les pieux.'],
  cellBank: ['Banc de piles', 'Les piles alimentent les pompes et les vérins.'],
  pileOne: ['Premier vérin', 'Le collier coulisse sur le pieu pour maintenir le pont à niveau.'],
  pumpOne: ['Première pompe', 'La roue fait circuler l’eau dans le circuit de ballast.'],
  pileTwo: ['Deuxième vérin', 'Le deuxième collier monte après le premier.'],
  pumpTwo: ['Deuxième pompe', 'Cette roue tourne en sens inverse pour alimenter le ballast suivant.'],
  pileThree: ['Troisième vérin', 'Le dernier collier corrige la hauteur à l’autre bout du pont.'],
  pumpThree: ['Troisième pompe', 'La petite fenêtre montre le débit vers le dernier ballast.'],
};

export const civicTools = {
  en: { ...en, parts: 'Machine parts' },
  fr: { ...fr, parts: 'Pièces de la machine' },
};
export const civicPart = (id: string): id is CivicPart => Object.hasOwn(en, id);
export const civicStages = {
  diplomatic_district: [['hailHorns', 'hailBank', 'grantKeys'], ['linkRack'], ['relayArch']],
  casino: [['feeDrum', 'feeBearings', 'houseIndex'], ['feeGear'], ['feeRule']],
  faction_hq: [['charterGlass', 'charterReader'], ['sealRack'], ['charterFiles']],
  terraformer: [['airShell', 'swirlHead', 'airInlet'], ['airReturn'], ['airCrown']],
  artificial_planet_yard: [['hullStocks', 'seamTrack'], ['moduleGauge'], ['hullBridge']],
  artificial_land: [['pileOne', 'pumpOne', 'cellBank', 'ballastDeck'], ['pileTwo', 'pumpTwo'], ['pileThree', 'pumpThree']],
} as const satisfies Record<CivicKey, readonly (readonly CivicPart[])[]>;

export function civicParts(key: BuildingKey, level: number, work?: CivicState) {
  if (!isCivic(key)) return;
  const list: CivicPart[] = civicStages[key].slice(0, level).flat();
  if (key === 'terraformer' && work?.piece === 'field') list.push('airField');
  if (key === 'artificial_planet_yard' && work?.piece) {
    list.push('hullFrame');
    if (work.cores) list.push('hullCores');
    if (work.piece === 'lift') list.push('reactorPod');
  }
  if (key !== 'artificial_land') list.push('civicDesk', 'civicDeck');
  return list;
}

const stops: Record<CivicStop, readonly [string, string]> = {
  unavailable: ['Out of service', 'Hors service'],
  crew: ['No crew at the controls', 'Personne au pupitre'],
  goods: ['Waiting for supplies', 'En attente de fournitures'],
  paused: ['Work paused', 'Travail en pause'],
  power: ['No power', 'Sans alimentation'],
  cycle: ['No climate cycle', 'Aucun cycle climatique'],
  hull: ['No hull in assembly', 'Aucune coque en montage'],
  held: ['Order on hold', 'Commande en attente'],
  suspended: ['Order suspended', 'Commande suspendue'],
  waiting: ['Waiting to start', 'En attente du démarrage'],
  core: ['Waiting for a colonizer', 'En attente d’un colonisateur'],
};
export function civicReason(lang: Language, state: CivicState) {
  if (!state.stop) return lang === 'fr' ? 'En service' : 'Running';
  if (state.stop === 'goods' && state.good)
    return (lang === 'fr' ? 'Ressource manquante · ' : 'Missing supply · ') + term(lang, state.good);
  return stops[state.stop][lang === 'fr' ? 1 : 0];
}

export const civicGuide = {
  en: {
    staffed: 'At staffed sites',
    use: 'Choose Machinery, then touch a part or choose its name in Parts. Each level keeps the earlier equipment. A stopped site tells you why. A still frame keeps the sound and working lights live.',
    diplomatic_district: `Each level at full service adds ${DIPLOMATIC_BONUS_PINGS} daily hails and ${DIPLOMATIC_BONUS_SHARES} sharing slots. Count the rows for the installed capacity. The lights never reveal messages.`,
    casino: 'The needle advances by ' + postPercent('en', CASINO_HOUSE_BONUS) + ' of the base house fee per level. The drum can turn between trades.',
    faction_hq: 'Follow the reader across the glass. The stand and the lift equip the same charter desk. A moving seal does not mean anyone has signed.',
    terraformer: 'Look between the vanes and the upper rim. The chamber stays dark until a climate cycle runs.',
    artificial_planet_yard: `Agree to the whole assembly bill to start. Count the glazed modules as they go on. Each of the ${HABITAT.price.cores} colonizers leaves storage when fitted. A missing delivery stops the tools and leaves the frame in place.`,
    artificial_land: 'Follow each pump to its jack. These work without a crew. When the fuel cells run out, the collars hold and the pump wheels stop.',
  },
  fr: {
    staffed: 'Sur les sites avec personnel',
    use: 'Ouvrez Machines, puis touchez une pièce ou choisissez son nom dans Pièces. Chaque niveau conserve les équipements précédents. Le site indique la cause d’un arrêt. Sur image fixe, le son et les voyants suivent le travail en cours.',
    diplomatic_district: `Chaque niveau à plein service ajoute ${DIPLOMATIC_BONUS_PINGS} appels par jour et ${DIPLOMATIC_BONUS_SHARES} places de partage. Comptez les rangées pour connaître la capacité installée. Les voyants ne révèlent aucun message.`,
    casino: 'À chaque niveau, l’aiguille avance de ' + postPercent('fr', CASINO_HOUSE_BONUS) + ' de la part de base du casino. Le tambour peut tourner entre deux échanges.',
    faction_hq: 'Suivez le lecteur sur la vitre. Le porte-sceaux et l’ascenseur équipent la même table. Un sceau peut tourner sans que personne ait signé.',
    terraformer: 'Regardez entre les pales et le bord supérieur. La chambre reste sombre jusqu’au début d’un cycle climatique.',
    artificial_planet_yard: `Acceptez le montant total du montage pour le lancer. Comptez les modules vitrés à mesure de leur arrivée. Chacun des ${HABITAT.price.cores} colonisateurs quitte le stock à sa pose. Si une livraison manque, les outils s’arrêtent et l’armature reste en place.`,
    artificial_land: 'Repérez le vérin derrière chaque pompe. Tous fonctionnent sans personnel. Quand les piles viennent à manquer, les colliers restent en place et les roues des pompes s’arrêtent.',
  },
};
