/** @spec docs/BACKLOG.md#O2-38 | docs/DESIGN_GUIDE.md §4.2 | docs/GAME_BOOK.md §12 | docs/DAT.md §14.90 */
/** @spec docs/BACKLOG.md#O1-51 | docs/DAT.md §14.76 | docs/DESIGN_SYSTEM_APP.md §14.85 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O2-27 | docs/FLIGHT.md §22 | docs/GAME_BOOK.md §4/6/22 | docs/DESIGN_GUIDE.md §8.8/9.2/10.4 | docs/SCHEMA.md §102 | docs/MANUAL_PLAN.md §5/10.7/10.9 */
/** @spec docs/BACKLOG.md#O1-41 | docs/OVERHAUL.md §O1.41 | docs/DAT.md §14.33 | docs/DESIGN_SYSTEM_APP.md §14.55 | docs/MANUAL_PLAN.md §10.33 */
import { JUNK_NO_DUMP_STARTER_PC } from '../junk.js';
import { pair } from './facts.js';

export const navigation = {
  destinationStockMissing: pair('The destination stock is missing.', 'Stock de destination introuvable.'),
  freightNeedsReviewedBerthOwn: pair(
    'Freight needs the reviewed berth on your own world.',
    'Le fret exige le poste à quai vérifié sur votre propre monde.',
  ),
  confirmedPurchaseRequired: pair('A confirmed purchase is required.', 'Un achat confirmé est nécessaire.'),
  approachReviewedGateEntryTransit: pair(
    'Approach the reviewed gate entry before transit.',
    'Approchez-vous de l’entrée de porte vérifiée avant le transit.',
  ),
  operationRequiresApprovedBerth: pair(
    'This operation requires the approved berth.',
    'Cette opération exige le poste à quai approuvé.',
  ),
  tankLevelNotAvailable: pair('Tank level not available.', 'Niveau de réservoir indisponible.'),
  fuelStockSignedFloor: pair(
    'The fuel stock is at the signed floor.',
    'Le stock de carburant a atteint le seuil signé.',
  ),
  noOrderBuySignedConsignment: pair(
    'No order can buy the signed consignment.',
    'Aucun ordre ne permet d’acheter le lot prévu au contrat.',
  ),
  cannotSourceFullReturnConsignment: pair(
    'Cannot source the full return consignment.',
    'Impossible de réunir tout le lot du retour.',
  ),
  signedOrderNoLongerAvailable: pair(
    'This signed order is no longer available.',
    'Cet ordre signé n’est plus disponible.',
  ),
  checkApprovedRouteAmountsConditions: pair(
    'Check the approved route, amounts and conditions.',
    'Vérifiez le trajet approuvé, les quantités et les conditions.',
  ),
  developmentSpeedExceedsSchedulingRange: pair(
    'The development speed exceeds the scheduling range.',
    'La vitesse de développement dépasse les limites de planification.',
  ),
  stopPreviousOrdersSigningReplacement: pair(
    'Stop the previous orders before signing a replacement.',
    'Arrêtez les ordres précédents avant de signer leur remplacement.',
  ),
  readCurrentOrderIssuingCommand: pair(
    'Read the current order before issuing a command.',
    'Relisez l’ordre en cours avant de donner une instruction.',
  ),
  tapeAdvancedReviewLatestPosition: pair(
    'The tape advanced. Review its latest position.',
    'La bande a avancé. Vérifiez sa dernière position.',
  ),
  currentOrderAlreadyActive: pair('The current order is already active.', 'L’ordre en cours est déjà actif.'),
  waypointMissingOrMovedStop: pair(
    'A waypoint is missing or moved. Stop and review the route on the chart.',
    'Une étape manque ou s’est déplacée. Arrêtez le programme et vérifiez le trajet sur la carte.',
  ),
  gateMissingSignature: pair(
    'The gate is missing from this signature.',
    'La porte manque dans cette signature.',
  ),
  bothHostsOpenGateRoute: pair(
    'Both hosts and an open gate on this route are required.',
    'Les deux hôtes et une porte ouverte sont nécessaires sur ce trajet.',
  ),
  gateTermsChangedCheckToll: pair(
    'Gate terms changed. Check the toll resource and the authorised maximum.',
    'Les conditions de la porte ont changé. Vérifiez la ressource du péage et le plafond autorisé.',
  ),
  chooseDifferentActiveIndependentShip: pair(
    'Choose a different active, independent ship of your fleet.',
    'Choisissez un autre vaisseau actif et autonome de votre flotte.',
  ),
  berthJustChangedReviewDeparture: pair(
    'The berth just changed. Review departure again.',
    'Le poste à quai vient de changer. Vérifiez à nouveau le départ.',
  ),
  independentShipRestRequired: pair(
    'An independent ship at rest is required.',
    'Un vaisseau autonome à l’arrêt est nécessaire.',
  ),
  switchOffHoveringPurchasesReserving: pair(
    'Switch off hovering purchases before reserving this hold.',
    'Désactivez les achats en survol avant de réserver cette soute.',
  ),
  releaseFieldOrder: pair(
    'Release the current recovery, harvesting or transfer order first.',
    'Annulez d’abord l’ordre de récupération, de récolte ou de transfert en cours.',
  ),
  theseOrdersRequireCrewedService: pair(
    'These orders require a crewed service hull.',
    'Ces ordres exigent un vaisseau de service avec équipage.',
  ),
  chooseCombatShipCommission: pair(
    'Choose a combat ship for this commission.',
    'Choisissez un vaisseau de combat pour cette mission.',
  ),
  chooseTradingHull: pair('Choose a trading hull.', 'Choisissez un vaisseau marchand.'),
  crusaderCannotLandPort: pair(
    'A Crusader cannot land at a port.',
    'Un Crusader ne peut pas se poser dans un port.',
  ),
  selectEachWaypointCurrentChart: pair(
    'Select each waypoint from the current chart.',
    'Sélectionnez chaque étape sur la carte actuelle.',
  ),
  shipMovedReviewCurrentPosition: pair(
    'The ship moved. Review the current position.',
    'Le vaisseau s’est déplacé. Vérifiez sa position actuelle.',
  ),
  startBerthOwnWorld: pair(
    'Start at a berth on your own world.',
    'Partez d’un poste à quai sur l’un de vos mondes.',
  ),
  chooseTwoInhabitedPorts: pair('Choose two inhabited ports.', 'Choisissez deux ports habités.'),
  supplyShuttlesServeOwnWorlds: pair(
    'Supply shuttles serve your own worlds.',
    'Les navettes de ravitaillement desservent vos propres mondes.',
  ),
  selectTwoCompatibleActiveFuel: pair(
    'Select two compatible active fuel circuits.',
    'Sélectionnez deux circuits de carburant actifs et compatibles.',
  ),
  watchNeedsCombatHull: pair('The watch needs a combat hull.', 'La veille exige un vaisseau de combat.'),
  leaderLeftRendezvousRegroupRange: pair(
    'The leader left the rendezvous. Regroup in range or sign another intercept.',
    'Le meneur a quitté le rendez-vous. Regroupez-vous à portée ou signez une autre interception.',
  ),
  fuelCircuitsIncompatible: pair(
    'The active fuel circuits are no longer compatible.',
    'Les circuits de carburant actifs ne sont plus compatibles.',
  ),
  retainedFuelReservePreventsTransfer: pair(
    'The retained fuel reserve prevents a transfer.',
    'La réserve de carburant à conserver empêche le transfert.',
  ),
  interruptedStationaryIndependentHullRequired: pair(
    'Interrupted. A stationary independent hull is required.',
    'Interruption. Un vaisseau autonome à l’arrêt est nécessaire.',
  ),
  departureBerthChangedReviewRoute: pair(
    'Departure berth changed. Review the route.',
    'Le poste à quai de départ a changé. Vérifiez le trajet.',
  ),
  departurePortChangedHands: pair(
    'Departure port changed hands.',
    'Le port de départ a changé de propriétaire.',
  ),
  rendezvousMissedCheckShipReviewed: pair(
    'Rendezvous missed. Check the ship and the reviewed waypoint.',
    'Rendez-vous manqué. Vérifiez le vaisseau et l’étape approuvée.',
  ),
  bringShipReviewedPort: pair('Bring the ship to its reviewed port.', 'Amenez le vaisseau au port approuvé.'),
  fitHarvestRigShipFirst: pair(
    'Fit a harvest rig on this ship first.',
    'Installez d’abord un collecteur stellaire sur ce vaisseau.',
  ),
  stopOpenSpaceHarvestStarlight: pair(
    'Stop in open space to harvest starlight.',
    'Arrêtez-vous dans l’espace pour recueillir la lumière stellaire.',
  ),
  disconnectFuelLineFirst: pair(
    'Disconnect the fuel line first.',
    'Débranchez d’abord la conduite de carburant.',
  ),
  shipAlreadyHarvestingStarlight: pair(
    'This ship is already harvesting starlight.',
    'Ce vaisseau recueille déjà la lumière stellaire.',
  ),
  starNotFound: pair('Star not found.', 'Étoile introuvable.'),
  starOutRangeMoveCloser: pair(
    'The star is out of range. Move closer than 8 pc to harvest.',
    'Étoile hors de portée. Approchez à moins de 8 pc pour commencer la collecte.',
  ),
  shipWouldBurnAllFuel: pair(
    'The ship would burn all the fuel it collects. Move closer to the star.',
    'Le vaisseau consommerait tout le carburant recueilli. Approchez-vous de l’étoile.',
  ),
  fuelTankAlreadyFull: pair('The fuel tank is already full.', 'Le réservoir est déjà plein.'),
  rigCollectingNoFuelHere: pair(
    'The rig is collecting no fuel here. Try another star.',
    'Le collecteur ne recueille aucun carburant ici. Essayez une autre étoile.',
  ),
  shipNotHarvestingStarlight: pair(
    'This ship is not harvesting starlight.',
    'Ce vaisseau ne recueille pas de lumière stellaire.',
  ),
  awaitingTelemetryScoopCannotDisengage: pair(
    'Awaiting telemetry. The scoop cannot disengage.',
    'Télémétrie en attente. Impossible de désengager le collecteur.',
  ),
  chooseKnownResource: pair('Choose a known resource.', 'Choisissez une ressource connue.'),
  unknownShip: pair('Unknown ship.', 'Vaisseau inconnu.'),
  stopFlightProgrammeArmingAnother: pair(
    'Stop this flight programme before arming another automatic buyer.',
    'Arrêtez ce programme de vol avant d’activer un autre acheteur automatique.',
  ),
  raiseNoxWinchFirst: pair('Raise the Nox winch first.', 'Remontez d’abord le treuil à Nox.'),
  leaveCarrierWorkingDebrisField: pair(
    'Leave the carrier before working a debris field or wreck.',
    'Quittez le porte-vaisseaux avant d’exploiter un champ de débris ou une épave.',
  ),
  positiveCargoRequired: pair(
    'Enter a cargo amount greater than zero.',
    'Indiquez une quantité de fret supérieure à zéro.',
  ),
  jettisonCargoWhileHoveringStopped: pair(
    'Jettison cargo only while hovering, stopped in space or stranded.',
    'Larguez le fret uniquement en survol, à l’arrêt dans l’espace ou en détresse.',
  ),
  notEnoughResourceHoldJettison: pair(
    'Not enough of this resource in the hold. Jettison less.',
    'Quantité insuffisante de cette ressource en soute. Réduisez le largage.',
  ),
  protectedFoundingArea: pair(
    `Protected area. No dumping within ${JUNK_NO_DUMP_STARTER_PC} pc of a founding planet while it is its Sovereign’s only world.`,
    `Zone protégée. Aucun largage à moins de ${JUNK_NO_DUMP_STARTER_PC} pc d’une planète fondatrice tant qu’elle reste le seul monde de son Souverain.`,
  ),
  fitJunkCollectorShipFirst: pair(
    'Fit a junk collector on this ship first.',
    'Installez d’abord un collecteur de débris sur ce vaisseau.',
  ),
  stopOrHoverJunkField: pair(
    'Stop or hover in the junk field to collect junk.',
    'Arrêtez-vous ou restez en survol dans le champ pour recueillir des débris.',
  ),
  collectorNeeds24GameHours: pair(
    'The collector needs 24 game hours between scoops.',
    'Le collecteur exige 24 heures de jeu entre deux prises.',
  ),
  noJunkFieldHere: pair('No junk field here.', 'Aucun champ de débris ici.'),
  holdFullFreeContainerCollecting: pair(
    'The hold is full. Free a container before collecting junk.',
    'La soute est pleine. Libérez un conteneur avant de recueillir des débris.',
  ),
  fitClaimRigShipFirst: pair(
    'Fit a claim rig on this ship first.',
    'Installez d’abord un dispositif de récupération sur ce vaisseau.',
  ),
  stopOrHoverNearWreck: pair(
    'Stop or hover near the wreck to claim it.',
    'Arrêtez-vous ou restez en survol près de l’épave pour la revendiquer.',
  ),
  claimNeedsReserves: pair(
    'A claim needs fuel and life support aboard. Resupply this ship first.',
    'Une récupération exige du carburant et des réserves vitales à bord. Ravitaillez d’abord ce vaisseau.',
  ),
  claimEndedOrChanged: pair(
    'This claim has ended or changed. Check Systems.',
    'Cette récupération est terminée ou a changé. Consultez Systèmes.',
  ),
  claimAlreadyProgress: pair('A claim is already in progress.', 'Une récupération est déjà en cours.'),
  chooseVisibleUnclaimedWreck: pair(
    'Choose a visible, unclaimed wreck.',
    'Choisissez une épave visible et non revendiquée.',
  ),
  lifeSupportExpiredWaitDistress: pair(
    'Life support expired. Wait for the distress report.',
    'Les réserves vitales sont épuisées. Attendez le rapport de détresse.',
  ),
  probeExhaustedAllReserves: pair(
    'The probe has exhausted all reserves.',
    'La sonde a épuisé toutes ses réserves.',
  ),
  /** First reserve that would already fail the crew. */
  crewLacksFood: pair(
    'The crew has no food aboard. Load provisions before departure.',
    'L’équipage n’a rien à manger à bord. Embarquez des vivres avant le départ.',
  ),
  crewLacksCultured: pair(
    'The Vess have no meals aboard. Load cultured meals, or ordinary food with silicon.',
    'Les Vess n’ont rien à manger à bord. Embarquez des repas de culture, ou des vivres ordinaires avec du silicium.',
  ),
  crewLacksWater: pair(
    'The crew has no water aboard. Load provisions before departure.',
    'L’équipage n’a plus d’eau à bord. Embarquez des provisions avant le départ.',
  ),
  crewLacksOxygen: pair(
    'The crew has no oxygen aboard. Load provisions before departure.',
    'L’équipage n’a plus d’oxygène à bord. Embarquez des provisions avant le départ.',
  ),
  crewStandbyCells: pair(
    'Without fuel cells the Forged aboard would go on standby. Fill their reserve before departure.',
    'Sans piles, les Forgés à bord passeraient en veille. Remplissez leur réserve avant le départ.',
  ),
  crewStandbyWater: pair(
    'Without coolant the Forged aboard would go on standby. Load water before departure.',
    'Sans eau dans leur circuit, les Forgés à bord passeraient en veille. Embarquez de l’eau avant le départ.',
  ),
  stopShipReleaseLinesResupply: pair(
    'Stop the ship and release its lines before resupply.',
    'Arrêtez le vaisseau et débranchez ses conduites avant le ravitaillement.',
  ),
  noCompatibleReservoirAboard: pair('No compatible reservoir aboard.', 'Aucun réservoir compatible à bord.'),
  transferDoesNotFitReceiving: pair(
    'This transfer does not fit the receiving tank.',
    'Le transfert dépasse la capacité du réservoir destinataire.',
  ),
  chooseCargoResourcePositiveAmountHere: pair(
    'Choose a cargo resource and a positive amount.',
    'Choisissez une ressource en soute et une quantité positive.',
  ),
  bothVesselsBelong: pair('Both vessels must belong to you.', 'Les deux vaisseaux doivent vous appartenir.'),
  berthChangedRecheckTwoShips: pair(
    'Berth changed. Recheck the two ships.',
    'Le poste à quai a changé. Vérifiez à nouveau les deux vaisseaux.',
  ),
  moveShipsWithinOneParsec: pair(
    'Move the ships within one parsec.',
    'Rapprochez les vaisseaux à un parsec ou moins.',
  ),
  noVesselFleet: pair('No such vessel in this fleet.', 'Aucun vaisseau correspondant dans cette flotte.'),
  holdPositionOrbitAbovePoison: pair(
    'Hold position in orbit above a poison world.',
    'Maintenez votre position en orbite au-dessus d’un monde toxique.',
  ),
  fitFreeHarvestRigFinish: pair(
    'Fit a free harvest rig and finish other work first.',
    'Installez un collecteur disponible et terminez d’abord les autres travaux.',
  ),
  tankCannotHoldShipStation: pair(
    'The tank cannot hold the ship on station.',
    'Le réservoir ne permet pas de maintenir le vaisseau en position.',
  ),
  endAutomaticOrdersLoweringWinch: pair(
    'End automatic orders before lowering the winch.',
    'Arrêtez les ordres automatiques avant de descendre le treuil.',
  ),
  noAccessiblePoisonSeamReach: pair(
    'No accessible poison seam is in reach.',
    'Aucun filon toxique accessible à portée.',
  ),
  noxSeamExhausted: pair('This Nox seam is exhausted.', 'Ce filon de Nox est épuisé.'),
  checkPositionOverSeam: pair(
    'Check your position over the seam.',
    'Vérifiez votre position au-dessus du filon.',
  ),
  winchAlreadyOut: pair('The winch is already out.', 'Le treuil est déjà sorti.'),
  chooseMassWholeKilogramsFits: pair(
    'Choose a mass in whole kilograms that fits in this hold.',
    'Choisissez une masse en kilogrammes entiers qui tienne dans cette soute.',
  ),
  pullNoLongerActive: pair('That pull is no longer active.', 'Cette remontée n’est plus en cours.'),
  pullSettlingCheckHoldStopping: pair(
    'A pull is settling. Check the hold before stopping the next one.',
    'Une remontée se termine. Vérifiez la soute avant d’arrêter la suivante.',
  ),
};
