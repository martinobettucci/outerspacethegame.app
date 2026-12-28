/** @spec docs/BACKLOG.md#O2-47 | docs/FLIGHT.md §29 | docs/DAT.md §14.163 */
/** @spec docs/BACKLOG.md#O2-46 | docs/GAME_BOOK.md §14 | docs/DESIGN_GUIDE.md §8.1 | docs/DAT.md §14.100 | docs/MANUAL_PLAN.md §10.99 */
/** @spec docs/BACKLOG.md#O1-51 | docs/DAT.md §14.76 | docs/DESIGN_SYSTEM_APP.md §14.85 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O2-43 | docs/FLIGHT.md §14 */
/** @spec docs/BACKLOG.md#O1-41 | docs/OVERHAUL.md §O1.41 | docs/DAT.md §14.33 | docs/DESIGN_SYSTEM_APP.md §14.55 | docs/MANUAL_PLAN.md §10.33 */
import { pair } from './facts.js';

export const ships = {
  lineHeld: pair(
    'Open the stop order on the ship. Settle the toll or turn back before changing course.',
    'Ouvrez l’escale du vaisseau. Réglez le péage ou faites demi-tour avant de changer de cap.',
  ),
  lineDay: pair(
    'The compulsory day is still running. You can already order a return.',
    'La journée d’escale obligatoire continue. Vous pouvez déjà ordonner le retour.',
  ),
  lineStale: pair(
    'This stop or its price has changed. Read the ship’s current orders.',
    'L’escale ou le prix a changé. Relisez les ordres du vaisseau.',
  ),
  noMatchingMobileBerthCheck: pair(
    'No matching mobile berth. Check your fleet.',
    'Aucun poste mobile correspondant. Vérifiez votre flotte.',
  ),
  waitCarrierStopResumeService: pair(
    'Wait for the carrier to stop and resume service.',
    'Attendez que le porte-vaisseaux s’arrête et reprenne son service.',
  ),
  carrierBusy: pair('The carrier is busy.', 'Le porte-vaisseaux est occupé.'),
  settlePassengerRouteLeavingConvoy: pair(
    'Settle the passenger route before leaving the convoy.',
    'Réglez le trajet des passagers avant de quitter le convoi.',
  ),
  berthChangedReviewDepartureAgain: pair(
    'The berth changed. Review departure again.',
    'Le poste à quai a changé. Vérifiez à nouveau le départ.',
  ),
  destinationNotFoundSelectContact: pair(
    'Destination not found. Select a contact on the chart.',
    'Destination introuvable. Sélectionnez un contact sur la carte.',
  ),
  destinationMovedSelectAgainChart: pair(
    'The destination moved. Select it again on the chart.',
    'La destination s’est déplacée. Sélectionnez-la à nouveau sur la carte.',
  ),
  departurePositionChangedReviewDeparture: pair(
    'The departure position changed. Review departure again.',
    'La position de départ a changé. Vérifiez à nouveau le départ.',
  ),
  waitRefitFinishDeparture: pair(
    'Wait for the refit to finish before departure.',
    'Attendez la fin du rééquipement avant le départ.',
  ),
  waitHullFinishMorphingDeparture: pair(
    'Wait for the hull to finish morphing before departure.',
    'Attendez la fin de la transformation de la coque avant le départ.',
  ),
  cancelAnchoredFuelTransferDeparture: pair(
    'Cancel the anchored fuel transfer before departure.',
    'Annulez le transfert de carburant par ancrage avant le départ.',
  ),
  probeAnchoredShipCancelTransfer: pair(
    'A probe is anchored to this ship. Cancel the transfer before departure.',
    'Une sonde est ancrée à ce vaisseau. Annulez le transfert avant le départ.',
  ),
  shipCarryingSettlersTravelPlanet: pair(
    'A ship carrying settlers must travel to a planet.',
    'Un vaisseau qui transporte des colons doit se rendre sur une planète.',
  ),
  personalCraftNeedsFriendlyPort: pair(
    'The personal craft travels only to your own or allied worlds.',
    'Le vaisseau personnel ne peut rejoindre que vos mondes ou ceux de vos alliés.',
  ),
  choosePlanetAsDestinationWhile: pair(
    'Choose a planet as your destination while carrying settlers.',
    'Choisissez une planète comme destination tant que vous transportez des colons.',
  ),
  theseCoordinatesAreOutsideUniverse: pair(
    'These coordinates are outside the universe. Choose a point on the chart.',
    'Ces coordonnées sont hors de l’univers. Choisissez un point sur la carte.',
  ),
  courseReplaced: pair(
    'The course changed. Review the current flight.',
    'Le cap a changé. Vérifiez le vol en cours.',
  ),
  courseManualOnly: pair(
    'Only a manual order can change an ordinary flight.',
    'Seul un ordre manuel peut modifier un vol ordinaire.',
  ),
  /** @spec docs/BACKLOG.md#O2-52 | docs/FLIGHT.md §20 */
  fuelPromisedToTrip: pair(
    'The fuel aboard is promised to the trip. Wait for the arrival, or stop both ships, before giving any.',
    'Le carburant à bord est promis au trajet. Attendez l’arrivée, ou arrêtez les deux vaisseaux, avant d’en donner.',
  ),
  fuelPromisedNoSpare: pair(
    'The trip will burn all the fuel left aboard. This system needs fuel to run. Start it after the arrival.',
    'Le trajet brûlera tout le carburant à bord. Ce système en consomme pour tourner. Lancez-le après l’arrivée.',
  ),
  courseAwaitArrival: pair(
    'Wait for arrival before setting a new course.',
    'Attendez l’arrivée avant de choisir un nouveau cap.',
  ),
  courseClockBehind: pair(
    'The flight clock is catching up. Review the course again.',
    'L’horloge de vol rattrape son retard. Vérifiez à nouveau le cap.',
  ),
  hullLostInDebris: pair(
    'Debris destroyed this ship. Await the flight report.',
    'Les débris ont détruit ce vaisseau. Attendez le rapport de vol.',
  ),
  escortLostInDebris: pair(
    'Debris destroyed this escort. Await the flight report.',
    'Les débris ont détruit cette escorte. Attendez le rapport de vol.',
  ),
  programmeManualCourse: pair(
    'Manual course. Review the route before resuming.',
    'Trajet manuel. Vérifiez l’itinéraire avant de reprendre.',
  ),
  destinationTooCloseChoosePoint: pair(
    'This destination is too close. Choose a point farther away.',
    'Cette destination est trop proche. Choisissez un point plus éloigné.',
  ),
  unknownAirframe: pair('Unknown airframe.', 'Châssis inconnu.'),
  buildOrActivateProbePad: pair(
    'Build or activate a probe pad here.',
    'Construisez ou activez une rampe de sondes ici.',
  ),
  dailyProbeSlotsSpent: pair(
    'All probe slots are in use for this game day.',
    'Tous les emplacements de sonde de cette journée de jeu sont utilisés.',
  ),
  setDrawOrderEachFuel: pair(
    'Set the draw order with each fuel exactly once.',
    'Indiquez l’ordre de consommation en incluant chaque carburant une seule fois.',
  ),
  probesCarryMixedReserves: pair(
    'Only probes carry mixed reserves.',
    'Seules les sondes transportent des réserves mixtes.',
  ),
  completeOrCancelAnchorTransfer: pair(
    'Complete or cancel the anchor transfer first.',
    'Terminez ou annulez d’abord le transfert par ancrage.',
  ),
  probeNotFound: pair('Probe not found.', 'Sonde introuvable.'),
  doNotCommandProbe: pair('You do not command this probe.', 'Cette sonde n’est pas sous vos ordres.'),
  probesScoopFuelStar: pair(
    'Only probes can scoop fuel from a star.',
    'Seules les sondes peuvent prélever du carburant sur une étoile.',
  ),
  stopProbeOrHoverScooping: pair(
    'Stop the probe or have it hover before scooping.',
    'Arrêtez la sonde ou passez en survol avant le prélèvement.',
  ),
  insufficientHullConfirmLossProbe: pair(
    'Insufficient hull. Confirm loss of the probe before scooping.',
    'Coque insuffisante. Confirmez la perte de la sonde avant le prélèvement.',
  ),
  probeCannotRefuelItself: pair(
    'A probe cannot refuel itself. Choose another ship.',
    'Une sonde ne peut pas se ravitailler elle-même. Choisissez un autre vaisseau.',
  ),
  positiveFuelRequired: pair(
    'Enter a fuel amount greater than zero.',
    'Indiquez une quantité de carburant supérieure à zéro.',
  ),
  commandBothShipsTransferFuel: pair(
    'You must command both ships to transfer fuel.',
    'Vous devez commander les deux vaisseaux pour transférer du carburant.',
  ),
  level3TankerProbeAnchor: pair(
    'Only a level 3 tanker probe can anchor.',
    'Seule une sonde ravitailleuse de niveau 3 peut s’ancrer.',
  ),
  stopStellarCollectionOrRelease: pair(
    'Stop stellar collection or release the receiving ship first.',
    'Arrêtez la collecte stellaire ou libérez d’abord le vaisseau destinataire.',
  ),
  stopTankerProbeOpenSpace: pair(
    'Stop the tanker probe in open space before anchoring.',
    'Arrêtez la sonde ravitailleuse dans l’espace avant l’ancrage.',
  ),
  probeAlreadyTransferringFuel: pair(
    'This probe is already transferring fuel.',
    'Cette sonde transfère déjà du carburant.',
  ),
  tankerProbeCannotRefuelAnother: pair(
    'A tanker probe cannot refuel another probe.',
    'Une sonde ravitailleuse ne peut pas ravitailler une autre sonde.',
  ),
  hullNoFuelTank: pair('This hull has no fuel tank.', 'Cette coque n’a pas de réservoir de carburant.'),
  receivingShipBeStationaryOpen: pair(
    'The receiving ship must be stationary in open space.',
    'Le vaisseau destinataire doit être immobile dans l’espace.',
  ),
  receivingTankAlreadyFull: pair(
    'The receiving tank is already full.',
    'Le réservoir destinataire est déjà plein.',
  ),
  noFuelTransferProgress: pair('No fuel transfer is in progress.', 'Aucun transfert de carburant en cours.'),
  unknownHullAdaptation: pair('Unknown hull adaptation.', 'Adaptation de coque inconnue.'),
  probesCannotCarryShields: pair(
    'Probes cannot carry shields.',
    'Les sondes ne peuvent pas porter de bouclier.',
  ),
  installMetamorphicHullTryingMorph: pair(
    'Install a metamorphic hull before trying to morph.',
    'Installez une coque métamorphe avant de la transformer.',
  ),
  hullMorphAlreadyProgress: pair(
    'A hull morph is already in progress.',
    'Une transformation de coque est déjà en cours.',
  ),
  adaptationAlreadyActive: pair('This adaptation is already active.', 'Cette adaptation est déjà active.'),
  cannotDockWithSelf: pair(
    'A ship cannot dock with itself. Choose another ship.',
    'Un vaisseau ne peut pas s’amarrer à lui-même. Choisissez un autre vaisseau.',
  ),
  commandBothShipsDockCrusader: pair(
    'You must command both ships to dock at a Crusader.',
    'Vous devez commander les deux vaisseaux pour vous amarrer à un Crusader.',
  ),
  leaveCarrierFirst: pair('Leave the carrier first.', 'Quittez d’abord le porte-vaisseaux.'),
  stopCurrentOperationJoiningCarrier: pair(
    'Stop the current operation before joining a carrier.',
    'Arrêtez l’opération en cours avant de rejoindre un porte-vaisseaux.',
  ),
  selectCrusaderAsCarrier: pair(
    'Select a Crusader as the carrier.',
    'Choisissez un Crusader comme porte-vaisseaux.',
  ),
  hullCannotDockCrusader: pair(
    'This hull cannot dock at a Crusader.',
    'Cette coque ne peut pas s’amarrer à un Crusader.',
  ),
  crusaderCannotDockAnotherCrusader: pair(
    'A Crusader cannot dock at another Crusader.',
    'Un Crusader ne peut pas s’amarrer à un autre Crusader.',
  ),
  waitCrusaderStopOrHover: pair(
    'Wait for the Crusader to stop or hover.',
    'Attendez que le Crusader s’arrête ou passe en survol.',
  ),
  cannotEscortSelf: pair(
    'A ship cannot escort itself. Choose another ship.',
    'Un vaisseau ne peut pas s’escorter lui-même. Choisissez un autre vaisseau.',
  ),
  commandBothShipsEscortCrusader: pair(
    'You must command both ships to escort a Crusader.',
    'Vous devez commander les deux vaisseaux pour escorter un Crusader.',
  ),
  hullCannotEscortCrusader: pair(
    'This hull cannot escort a Crusader.',
    'Cette coque ne peut pas escorter un Crusader.',
  ),
  crusaderCannotEscortAnotherCrusader: pair(
    'A Crusader cannot escort another Crusader.',
    'Un Crusader ne peut pas escorter un autre Crusader.',
  ),
  specifyBothCarrierWorld: pair(
    'Specify both the carrier and its world.',
    'Indiquez le porte-vaisseaux et son monde.',
  ),
  shipNoCarrier: pair('This ship has no carrier.', 'Ce vaisseau n’a pas de porte-vaisseaux.'),
  checkCarrierHomeOrbit: pair(
    'Check the carrier and its home orbit.',
    'Vérifiez le porte-vaisseaux et son orbite d’attache.',
  ),
  carrierNoLongerOrbit: pair(
    'The carrier is no longer in that orbit.',
    'Le porte-vaisseaux n’est plus sur cette orbite.',
  ),
  noProbeHoveringHereBuild: pair(
    'No probe is hovering here. Build one or send one to this world.',
    'Aucune sonde en survol ici. Construisez-en une ou envoyez-en une sur ce monde.',
  ),
  hoverOverPlanetLanding: pair(
    'Hover over a planet before landing.',
    'Survolez une planète avant d’atterrir.',
  ),
  landPlanet: pair('You can land only on a planet.', 'Vous ne pouvez atterrir que sur une planète.'),
  probesCannotLand: pair('Probes cannot land.', 'Les sondes ne peuvent pas atterrir.'),
  crusaderCannotLand: pair('A Crusader cannot land.', 'Un Crusader ne peut pas atterrir.'),
  shipNotDocked: pair('This ship is not docked.', 'Ce vaisseau n’est pas à quai.'),
  dockOrHoverOneWorlds: pair(
    'Dock or hover at one of your worlds to refuel.',
    'Mettez-vous à quai ou passez en survol sur l’un de vos mondes pour faire le plein.',
  ),
  refuelWorldOwn: pair('Refuel at a world you own.', 'Faites le plein sur l’un de vos mondes.'),
  dockOrHoverOneWorldsTake: pair(
    'Dock or hover at one of your worlds to take on provisions.',
    'Mettez-vous à quai ou passez en survol sur l’un de vos mondes pour embarquer des vivres.',
  ),
  takeProvisionsWorldOwn: pair(
    'Take on provisions at a world you own.',
    'Embarquez des vivres sur l’un de vos mondes.',
  ),
  hullCannotCarryProvisions: pair(
    'This hull cannot carry provisions.',
    'Cette coque ne peut pas transporter de vivres.',
  ),
  noCrewAboardProvision: pair(
    'There is no crew aboard to provision.',
    'Aucun équipage à ravitailler à bord.',
  ),
  shipAlreadyFullyProvisioned: pair(
    'The ship is already fully provisioned.',
    'Les réserves de vivres du vaisseau sont déjà pleines.',
  ),
  noSuitableProvisionsRemainPort: pair(
    'No suitable provisions remain at this port.',
    'Il ne reste aucun approvisionnement adapté dans ce port.',
  ),
  shipCannotRefuelItself: pair(
    'A ship cannot refuel itself. Choose another ship.',
    'Un vaisseau ne peut pas se ravitailler lui-même. Choisissez un autre vaisseau.',
  ),
  enterAmountGreaterThanZero: pair(
    'Enter an amount greater than zero.',
    'Indiquez une quantité supérieure à zéro.',
  ),
  raiseNoxWinchTransferringFuel: pair(
    'Raise the Nox winch before transferring fuel.',
    'Remontez le treuil à Nox avant le transfert de carburant.',
  ),
  stopStellarCollectionTransferringFuel: pair(
    'Stop stellar collection before transferring fuel.',
    'Arrêtez la collecte stellaire avant le transfert de carburant.',
  ),
  supplyingShipTankEmpty: pair(
    "The supplying ship's tank is empty.",
    'Le réservoir du vaisseau ravitailleur est vide.',
  ),
  crusaderCannotLandStorage: pair(
    'A Crusader cannot land for storage.',
    'Un Crusader ne peut pas atterrir pour être remisé.',
  ),
  hullCannotBeStoredWarehouse: pair(
    'This hull cannot be stored in a warehouse.',
    'Cette coque ne peut pas être remisée dans un entrepôt.',
  ),
  dockShipStoringWarehouse: pair(
    'Dock the ship before storing it in a warehouse.',
    'Mettez le vaisseau à quai avant de le remiser dans un entrepôt.',
  ),
  shipNotWarehouse: pair('This ship is not in a warehouse.', 'Ce vaisseau n’est pas en entrepôt.'),
  waitInstallationFinishRetrievingShip: pair(
    'Wait for installation to finish before retrieving this ship.',
    'Attendez la fin de l’installation avant de récupérer ce vaisseau.',
  ),
  redeploymentAlreadyProgress: pair(
    'Redeployment is already in progress.',
    'Le redéploiement est déjà en cours.',
  ),
  dockLoadingOrUnloadingCargo: pair(
    'Dock before loading or unloading cargo.',
    'Mettez-vous à quai avant de charger ou décharger du fret.',
  ),
  foreignPortsUseTrade: pair(
    'Move cargo at your own worlds. Use Trade at other ports.',
    'Transférez le fret sur vos propres mondes. Utilisez le commerce dans les autres ports.',
  ),
  berthNoLongerExists: pair('This berth no longer exists.', 'Ce poste à quai n’existe plus.'),
  bothShipsBelong: pair('Both ships must belong to you.', 'Les deux vaisseaux doivent vous appartenir.'),
  waitFlyingColonyStop: pair(
    'Wait for the flying colony to stop.',
    'Attendez l’arrêt de la colonie volante.',
  ),
  moorShipSelectedFlyingDock: pair(
    'Moor the ship at the selected flying dock first.',
    'Amarrez d’abord le vaisseau au quai volant choisi.',
  ),
  stopCurrentCollectionFirst: pair(
    'Stop the current collection first.',
    'Arrêtez d’abord la collecte en cours.',
  ),
  insufficientGoodsSelectedBerth: pair(
    'Insufficient goods at the selected berth.',
    'Marchandises insuffisantes au poste à quai choisi.',
  ),
  notEnoughEmptyContainersSelected: pair(
    'Not enough empty containers in the selected hold.',
    'Pas assez de conteneurs vides dans la soute choisie.',
  ),
  insufficientStorageSpaceFlyingColony: pair(
    'Insufficient storage space on the flying colony.',
    'Espace de stockage insuffisant sur la colonie volante.',
  ),
  unknownHullCategory: pair('Unknown hull category.', 'Catégorie de coque inconnue.'),
  buildCrusaderPlanetaryShipyardResidents: pair(
    'Build the Crusader at a planetary shipyard. Its residents must come from a planet.',
    'Construisez le Crusader dans un chantier naval planétaire. Ses habitants doivent venir d’une planète.',
  ),
  unknownEngineType: pair('Unknown engine type.', 'Type de moteur inconnu.'),
  use240CharactersShip: pair(
    'Use 2–40 characters for the ship name.',
    'Utilisez de 2 à 40 caractères pour le nom du vaisseau.',
  ),
  crusaderBuildProbesAboard: pair(
    'Only a Crusader can build probes aboard.',
    'Seul un Crusader peut construire des sondes à bord.',
  ),
  probeNeedsFuelAboard: pair(
    'Not enough star-fuel in the flying colony’s stores for a new probe.',
    'Pas assez de carburant stellaire dans les réserves de la colonie volante pour une nouvelle sonde.',
  ),
  crusaderBuildShipsAboard: pair(
    'Only a Crusader can build ships aboard.',
    'Seul un Crusader peut construire des vaisseaux à bord.',
  ),
  buildOrSelectActiveShipyard: pair(
    'Build or select an active shipyard on this world.',
    'Construisez ou choisissez un chantier naval actif sur ce monde.',
  ),
  commandBothShips: pair('You must command both ships.', 'Vous devez commander les deux vaisseaux.'),
  reliefRequiresTwoIndependentStationary: pair(
    'Relief requires two independent stationary ships in space.',
    'Le secours exige deux vaisseaux autonomes à l’arrêt dans l’espace.',
  ),
  stopCurrentOperationTransferringCrew: pair(
    'Stop the current operation before transferring crew.',
    'Arrêtez l’opération en cours avant de transférer l’équipage.',
  ),
  probesNoCrew: pair('Probes have no crew.', 'Les sondes n’ont pas d’équipage.'),
  sovereignOccupiesPersonalCraft: pair(
    'The Sovereign occupies the personal craft.',
    'Le Souverain occupe le vaisseau personnel.',
  ),
  dockShipOrStoreWarehouse: pair(
    'Dock the ship or store it in a warehouse to assign crew.',
    'Mettez le vaisseau à quai ou remisez-le dans un entrepôt pour affecter l’équipage.',
  ),
  characterAlreadyAssignedChooseAnother: pair(
    'This character is already assigned. Choose another crew member.',
    'Ce personnage est déjà affecté. Choisissez un autre membre d’équipage.',
  ),
  everyCrewBerthOccupied: pair('Every crew berth is occupied.', 'Tous les postes d’équipage sont occupés.'),
  chooseTwoDifferentWorldsGate: pair(
    'Choose two different worlds for the gate.',
    'Choisissez deux mondes différents pour la porte.',
  ),
  ownBothWorldsSharedGate: pair(
    'You must own both worlds. For a shared gate, send a 50/50 proposal.',
    'Vous devez posséder les deux mondes. Pour une porte partagée, envoyez une proposition à 50/50.',
  ),
  worldBeenDestroyedChooseAnother: pair(
    'This world has been destroyed. Choose another world.',
    'Ce monde a été détruit. Choisissez-en un autre.',
  ),
  needActiveStargateYardHere: pair(
    'You need an active stargate yard here.',
    'Un chantier de porte stellaire actif est nécessaire ici.',
  ),
  gateAlreadyLinksTheseWorlds: pair('A gate already links these worlds.', 'Une porte relie déjà ces mondes.'),
  chooseValidTollResource: pair(
    'Choose a valid toll resource.',
    'Choisissez une ressource valide pour le péage.',
  ),
  setTollZeroOrMore: pair('Set the toll to zero or more.', 'Fixez le péage à zéro ou plus.'),
  gateNotFound: pair('Gate not found.', 'Porte introuvable.'),
  doNotOwnGate: pair('You do not own this gate.', 'Cette porte ne vous appartient pas.'),
  oneEndpointOwnersClosedAccess: pair(
    'One of the endpoint owners has closed access to you.',
    'Le propriétaire d’une des extrémités vous a fermé l’accès.',
  ),
  privateRouteNeedsPermitGate: pair(
    'This private route needs a permit from the gate owner.',
    'Cette liaison privée exige une autorisation du propriétaire de la porte.',
  ),
  dockOrHoverGateEndpoint: pair(
    'Dock or hover at a gate endpoint before crossing.',
    'Mettez-vous à quai ou passez en survol à l’une des extrémités avant la traversée.',
  ),
  gateNotFoundOrStill: pair(
    'Gate not found or still under construction.',
    'Porte introuvable ou encore en construction.',
  ),
  moveShipOneGateEndpoints: pair(
    "Move this ship to one of the gate's endpoints.",
    'Amenez ce vaisseau à l’une des extrémités de la porte.',
  ),
  bothEndpointsNeedLivingHost: pair(
    'Both endpoints need a living host.',
    'Il faut un monde hôte encore en vie à chaque extrémité.',
  ),
  farWorldLostPersonalCraft: pair(
    'The far world is lost. The personal craft needs a living port.',
    'Le monde d’arrivée est perdu. Le vaisseau personnel a besoin d’un port en activité.',
  ),
  sovereignPersonalShipTravelOwn: pair(
    "The Sovereign's personal ship can travel only to your own or allied worlds.",
    'Le vaisseau personnel du Souverain ne peut rejoindre que vos mondes ou ceux de vos alliés.',
  ),
  gateRechargingOneShipCross: pair(
    'The gate is recharging. Only one ship can cross in each direction per cycle.',
    'La porte se recharge. Un seul vaisseau peut passer par sens et par cycle.',
  ),
  chooseStartingWorldOwn: pair(
    'Choose a starting world you own.',
    'Choisissez un monde de départ qui vous appartient.',
  ),
  wildWorldChooseWorldOwned: pair(
    'This is a wild world. Choose a world owned by another Sovereign.',
    'Ce monde est sauvage. Choisissez un monde qui appartient à un autre Souverain.',
  ),
  ownBothWorldsBuildGate: pair(
    'You own both worlds. Build the gate directly.',
    'Les deux mondes vous appartiennent. Construisez la porte directement.',
  ),
  oneTheseWorldsBeenDestroyed: pair(
    'One of these worlds has been destroyed.',
    'L’un de ces mondes a été détruit.',
  ),
  gateProposalAlreadyOpenBetween: pair(
    'A gate proposal is already open between these worlds.',
    'Une proposition de porte est déjà en cours entre ces mondes.',
  ),
  gateProposalClosedOrUnavailable: pair(
    'This gate proposal is closed or unavailable.',
    'Cette proposition de porte est close ou indisponible.',
  ),
  ownerDestinationWorldRespond: pair(
    'Only the owner of the destination world can respond.',
    'Seul le propriétaire du monde de destination peut répondre.',
  ),
  startingWorldChangedHandsProposal: pair(
    'The starting world changed hands. This proposal is no longer valid.',
    'Le monde de départ a changé de propriétaire. Cette proposition n’est plus valide.',
  ),
  originGateYardInactive: pair(
    'The stargate yard on the starting world is no longer active.',
    'Le chantier de porte stellaire du monde de départ n’est plus actif.',
  ),
  startingWorldNoFreeGate: pair(
    'The starting world has no free gate construction slots. Try again later.',
    'Le monde de départ n’a aucune place libre pour construire une porte. Réessayez plus tard.',
  ),
  sovereignWhoSentProposalCancel: pair(
    'Only the Sovereign who sent this proposal can cancel it.',
    'Seul le Souverain à l’origine de cette proposition peut l’annuler.',
  ),
  gateExitOpensDeepSpace: pair(
    'A gate exit opens in deep space. Settlers must travel to a planet.',
    'Une porte débouche dans l’espace. Les colons doivent rejoindre une planète.',
  ),
  checkEveryGuestDeparture: pair(
    'Check every guest before departure.',
    'Vérifiez chaque passager avant le départ.',
  ),
  exteriorEscortsBerthOrCross: pair(
    'Exterior escorts must berth or cross separately.',
    'Les escortes extérieures doivent s’amarrer ou traverser séparément.',
  ),
  companyStranded: pair(
    'It is stranded. Supply or refuel it first.',
    'Cette coque est en détresse. Ravitaillez-la d’abord.',
  ),
  companySettlers: pair(
    'It carries settlers and this course does not end at a planet.',
    'Elle transporte des colons et ce trajet ne finit pas sur une planète.',
  ),
  companyExpedition: pair(
    'It has not taken the supplies of its future colony. Send it on its own, or order it into escort.',
    'Elle n’a pas pris les provisions de sa future colonie. Envoyez-la seule, ou donnez-lui l’ordre d’escorte.',
  ),
  companyProgramme: pair(
    'It holds its own flight programme. Stop the programme to take it along.',
    'Elle tient son propre programme de vol. Arrêtez-le pour l’emmener.',
  ),
  companyMission: pair(
    'It is on a fleet mission.',
    'Elle est en mission de flotte.',
  ),
  companyBerthed: pair(
    'A berthed craft travels aboard. Release it first.',
    'Un vaisseau à quai voyage à bord. Détachez-le d’abord.',
  ),
};
