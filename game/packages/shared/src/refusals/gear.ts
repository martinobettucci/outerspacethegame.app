/** @spec docs/BACKLOG.md#O2-50 | docs/GEAR_CATALOG.md §1 | docs/DAT.md §14.139 */
/** @spec docs/BACKLOG.md#O2-50 | docs/DAT.md §14.135 */
/** @spec docs/BACKLOG.md#O5-23 | docs/DAT.md §14.107 */
/** @spec docs/BACKLOG.md#O2-46 | docs/GAME_BOOK.md §14 | docs/DESIGN_GUIDE.md §8.1 | docs/DAT.md §14.100 */
/** @spec docs/BACKLOG.md#O1-51 | docs/DAT.md §14.76 | docs/DESIGN_SYSTEM_APP.md §14.85 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O1-41 | docs/OVERHAUL.md §O1.41 | docs/DAT.md §14.33 | docs/DESIGN_SYSTEM_APP.md §14.55 | docs/MANUAL_PLAN.md §10.33 */
import { pair } from './facts.js';

export const gear = {
  unknownActiveAccessory: pair('Unknown active accessory.', 'Accessoire actif inconnu.'),
  setThrottle0100Steps: pair(
    'Set the throttle from 0% to 100% in steps of 5%.',
    'Réglez la puissance de 0 % à 100 % par pas de 5 %.',
  ),
  accessoryCannotRunReverse: pair(
    'This accessory cannot run in reverse.',
    'Cet accessoire ne peut pas fonctionner en sens inverse.',
  ),
  cradleStop: pair('Stop the ship and leave any carrier first.', 'Arrêtez le vaisseau et quittez tout porte-vaisseaux.'),
  cradleSite: pair('Join one of your active probe pads.', 'Rejoignez une de vos rampes de sondes actives.'),
  cradleFull: pair('The probe cradle is full.', 'Le berceau de sondes est plein.'),
  cradleEmpty: pair('That probe is not in the cradle.', 'Cette sonde n’est pas dans le berceau.'),
  cradleUnload: pair('Empty the cradle before removal.', 'Videz le berceau avant de le démonter.'),
  cradleProbe: pair('Choose a free probe at this pad.', 'Choisissez une sonde libre sur cette rampe.'),
  noTransponderAboard: pair(
    'This ship carries no beacon transponder.',
    'Ce vaisseau ne porte pas de balise d’identification.',
  ),
  shipNotFound: pair('Ship not found.', 'Vaisseau introuvable.'),
  doNotCommandShip: pair('You do not command this ship.', 'Ce vaisseau n’est pas sous vos ordres.'),
  leaveCarrierUsingPositionDependent: pair(
    'Leave the carrier before using a position-dependent module.',
    'Quittez le porte-vaisseaux avant d’utiliser un module qui dépend de la position.',
  ),
  accessoryNotInstalled: pair('This accessory is not installed.', 'Cet accessoire n’est pas installé.'),
  autopilotKeepsCrewStasisUntil: pair(
    'The autopilot keeps the crew in stasis until the timer ends.',
    'Le pilote automatique maintient l’équipage en stase jusqu’à la fin du décompte.',
  ),
  processAlreadyRunningWaitFinish: pair(
    'A process is already running. Wait for it to finish.',
    'Un cycle est en cours. Attendez la fin du traitement.',
  ),
  stopHoverOrDockStarting: pair(
    'Stop, hover or dock before starting a batch.',
    'Arrêtez-vous, passez en survol ou mettez-vous à quai avant de lancer un lot.',
  ),
  undockUsingWinch: pair('Undock before using the winch.', 'Quittez le quai avant d’utiliser le treuil.'),
  enterTargetCoordinatesWinch: pair(
    'Enter target coordinates for the winch.',
    'Indiquez les coordonnées cibles du treuil.',
  ),
  moveWithinScanRangePlanet: pair(
    'Move within scan range of a planet you do not own.',
    'Placez-vous à portée de détection d’une planète qui ne vous appartient pas.',
  ),
  finishExistingRefitOrProcess: pair(
    'Finish the existing refit or process before starting another.',
    'Terminez le rééquipement ou le cycle en cours avant d’en lancer un autre.',
  ),
  launchAlreadyReserved: pair('A launch is already reserved.', 'Un lancement est déjà réservé.'),
  carrierUnavailable: pair('The carrier is unavailable.', 'Le porte-vaisseaux est indisponible.'),
  storeHullOrDockCrusader: pair(
    'Store this hull or dock at a Crusader. The Crusader itself refits above an owned world.',
    'Remisez cette coque ou amarrez-vous à un Crusader. Le Crusader se rééquipe lui-même au-dessus d’un monde que vous possédez.',
  ),
  ownWorldSupplyRefit: pair(
    'Only your own world can supply this refit.',
    'Seul un monde qui vous appartient peut fournir ce rééquipement.',
  ),
  unknownItem: pair('Unknown item.', 'Article inconnu.'),
  researchColonyProgramManufacturingColonizer: pair(
    'Research the colony program before manufacturing a colonizer.',
    'Étudiez le programme de colonisation avant de fabriquer un module de colonisation.',
  ),
  militaristGovernmentRequiredWeaponProduction: pair(
    'A militarist government is required for weapon production.',
    'Un gouvernement militariste est nécessaire pour fabriquer des armes.',
  ),
  raiseFoundryProductionRate: pair(
    'Raise the production rate of the foundry.',
    'Augmentez le régime de production de la fonderie.',
  ),
  crusaderFabricateItemsAboard: pair(
    'Only a Crusader can fabricate items aboard.',
    'Seul un Crusader peut fabriquer des articles à bord.',
  ),
  colonizersAreBuiltPlanetarySpaceport: pair(
    'Colonizers are built at a planetary spaceport.',
    'Les modules de colonisation se construisent dans un spatioport planétaire.',
  ),
  articleTravelAsCargo: pair(
    'This article can travel only as cargo.',
    'Cet article voyage uniquement en soute.',
  ),
  hullNoEquipmentSlots: pair(
    'This hull has no equipment slots.',
    'Cette coque n’a aucun emplacement d’équipement.',
  ),
  unknownHull: pair('Unknown hull.', 'Coque inconnue.'),
  accessoryAlreadyInstalled: pair(
    'This accessory is already installed.',
    'Cet accessoire est déjà installé.',
  ),
  dockCrusaderInstallItemsHold: pair(
    'Dock at a Crusader to install items from its hold.',
    'Amarrez-vous à un Crusader pour installer des articles de sa soute.',
  ),
  doNotCommandCrusader: pair('You do not command this Crusader.', 'Ce Crusader n’est pas sous vos ordres.'),
  noCopiesItemAboardCrusader: pair(
    'No copies of this item aboard the Crusader.',
    'Aucun exemplaire de cet article à bord du Crusader.',
  ),
  noLocalWorkshop: pair('No local workshop.', 'Aucun atelier local.'),
  itemOutStockWorld: pair(
    'This item is out of stock on this world.',
    'Cet article est en rupture de stock sur ce monde.',
  ),
  hullNoCargoHold: pair('This hull has no cargo hold.', 'Cette coque n’a pas de soute.'),
  finishRefitMovingItems: pair(
    'Finish the refit before moving items.',
    'Terminez le rééquipement avant de déplacer des articles.',
  ),
  dockOneWorldsOrCrusader: pair(
    'Dock at one of your worlds or a Crusader to load items.',
    'Amarrez-vous à un Crusader ou mettez-vous à quai sur l’un de vos mondes pour charger des articles.',
  ),
  crusaderUnavailable: pair('The Crusader is unavailable.', 'Le Crusader est indisponible.'),
  itemOutStockHere: pair('This item is out of stock here.', 'Cet article est en rupture de stock ici.'),
  itemNotHold: pair('This item is not in the hold.', 'Cet article n’est pas dans la soute.'),
  dockOneWorldsOrCrusaderUnload: pair(
    'Dock at one of your worlds or a Crusader to unload items.',
    'Amarrez-vous à un Crusader ou mettez-vous à quai sur l’un de vos mondes pour décharger des articles.',
  ),
  unknownAccessory: pair('Unknown accessory.', 'Accessoire inconnu.'),
  stopAccessoryDetaching: pair(
    'Stop this accessory before detaching it.',
    'Arrêtez cet accessoire avant de le détacher.',
  ),
  unloadEnoughCargoRemovingAccessory: pair(
    'Unload enough cargo before removing this accessory.',
    'Déchargez assez de fret avant de retirer cet accessoire.',
  ),
  disembarkSettlersRemovingTheirBerths: pair(
    'Disembark settlers before removing their berths.',
    'Débarquez les colons avant de retirer leurs couchettes.',
  ),
  studyOrShipPlan: pair(
    'A printed plan can only be studied or shipped.',
    'Un plan imprimé peut seulement être étudié ou expédié.',
  ),
  sealedColonyModuleCannotBe: pair(
    'A sealed colony module cannot be dismantled.',
    'Impossible de démanteler un module de colonisation scellé.',
  ),
  noCopyItemHereDismantle: pair(
    'There is no copy of this item here to dismantle.',
    'Aucun exemplaire de cet article à démanteler ici.',
  ),
  offerClosedOrNoLonger: pair(
    'This offer is closed or no longer available.',
    'Cette offre est close ou indisponible.',
  ),
  selectDesignOrdinaryBuilding: pair(
    'Select a design for an ordinary building.',
    'Choisissez un modèle de bâtiment ordinaire.',
  ),
  planRequiresInhabitedSurface: pair(
    'This plan requires an inhabited surface.',
    'Ce plan exige une surface habitée.',
  ),
  designRequiresNaturalGround: pair(
    'This design requires natural ground.',
    'Ce modèle exige un sol naturel.',
  ),
  studyDesignHereFirst: pair('Study this design here first.', 'Étudiez d’abord ce modèle ici.'),
  localGovernmentDoesNotAllow: pair(
    'The local government does not allow this design.',
    'Le gouvernement local interdit ce modèle.',
  ),
  unloadCopyPlanWorldFirst: pair(
    'Unload a copy of this plan on this world first.',
    'Déchargez d’abord un exemplaire de ce plan sur ce monde.',
  ),
};
