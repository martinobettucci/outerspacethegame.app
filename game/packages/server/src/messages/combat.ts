/** @spec docs/BACKLOG.md#O4-3 | docs/BACKLOG.md#O4-4 | docs/COMBAT.md §§12–13 | docs/SCHEMA.md §089 | docs/DAT.md §§14.34–14.35 | docs/DESIGN_SYSTEM_APP.md §§14.58–14.59 | docs/MANUAL_PLAN.md §§10.35–10.36 */
/** @spec docs/BACKLOG.md#O1-41 | docs/OVERHAUL.md §O1.41 | docs/DAT.md §14.33 | docs/DESIGN_SYSTEM_APP.md §14.55 | docs/MANUAL_PLAN.md §10.33 */
import { pair } from './facts.js';

export const combat = {
  volleyAlreadyClosed:pair('That firing window has closed. Check the current battle.', 'Cette salve est close. Consultez le tour en cours.'),
  anotherShipDue:pair('Another vessel is due to fire. Check the rotation.', 'Une autre coque doit tirer. Vérifiez le tour de tir.'),
  maneuverUnavailable:pair('Check the crew, fittings, propulsion, sensors and repair stock for this maneuver.', 'Vérifiez l’équipage, les montures, la propulsion, les capteurs et les pièces nécessaires à cette manœuvre.'),
  noMatchingVehicleUnderCommand: pair(
    'No matching vehicle under your command here.',
    'Aucun véhicule correspondant sous vos ordres ici.',
  ),
  installedGuestUnitBeEvicted: pair(
    'Only an installed guest unit can be evicted.',
    'Seule une unité étrangère déjà déployée peut être expulsée.',
  ),
  hostNotGrantedGarrisonRights: pair(
    'The host has not granted garrison rights.',
    'L’hôte n’a pas accordé de droit de garnison.',
  ),
  allDeploymentTeamsAreBusy: pair(
    'All deployment teams are busy.',
    'Toutes les équipes de déploiement sont occupées.',
  ),
  chooseStoredUnitDeploy: pair(
    'Choose a stored unit to deploy.',
    'Choisissez une unité en réserve à déployer.',
  ),
  areTooFewGarrisonSlots: pair(
    'There are too few garrison slots for this level.',
    'Trop peu de places de garnison pour ce niveau.',
  ),
  chooseInstalledUnitWithdraw: pair(
    'Choose an installed unit to withdraw.',
    'Choisissez une unité déployée à retirer.',
  ),
  matchingStorageBalanceBeFree: pair(
    'A matching storage balance must be free before withdrawal.',
    'Libérez l’espace de stockage correspondant avant le retrait.',
  ),
  ownInstalledUnitsAcceptOrders: pair(
    'Only your own installed units accept orders.',
    'Seules vos propres unités déployées acceptent vos ordres.',
  ),
  garrisonRightsExpired: pair('Garrison rights have expired.', 'Les droits de garnison ont expiré.'),
  noProductionAuthorityWorld: pair(
    'No production authority on this world.',
    'Vous n’avez aucun droit de production sur ce monde.',
  ),
  variantDoesNotExist: pair('This variant does not exist.', 'Cette variante n’existe pas.'),
  militaryProductionRequiresMilitaristGovernment: pair(
    'Military production requires militarist government.',
    'La production militaire exige un gouvernement militariste.',
  ),
  chooseActiveMilitaryDistrictSufficient: pair(
    'Choose an active military district of sufficient level.',
    'Choisissez un quartier militaire actif de niveau suffisant.',
  ),
  unlockUnitCardHostWorld: pair(
    'Unlock this unit card on the host world first.',
    'Débloquez d’abord la carte de cette unité sur le monde hôte.',
  ),
  largeVehicleNeedsActiveWarehouse: pair(
    'A large vehicle needs an active warehouse.',
    'Un grand véhicule nécessite un entrepôt actif.',
  ),
  staffDistrictRaiseProductionRate: pair(
    'Staff the district and raise its production rate.',
    'Affectez du personnel au quartier et augmentez son régime de production.',
  ),
  noActiveSovereign: pair('No active Sovereign.', 'Aucun Souverain actif.'),
  noLocalGarrisonOrDocked: pair(
    'No local garrison or docked carrier here.',
    'Aucune garnison locale ni aucun porte-vaisseaux à quai ici.',
  ),
  worldUnavailable: pair('World unavailable.', 'Monde indisponible.'),
  noActiveOperationUnderCommand: pair(
    'No active operation under your command.',
    'Aucune opération en cours sous vos ordres.',
  ),
  noVisibleContact: pair('No visible contact.', 'Aucun contact visible.'),
  hoverDirectlyOverColony: pair('Hover directly over the colony.', 'Survolez directement la colonie.'),
  colonyUnavailable: pair('Colony unavailable.', 'Colonie indisponible.'),
  holdAlreadyProgress: pair('A hold is already in progress.', 'Une prise de contrôle est déjà en cours.'),
  ownershipChanged: pair('Ownership changed.', 'Le propriétaire a changé.'),
  friendlyFireOrderRefused: pair('Friendly fire order refused.', 'Ordre de tir sur un allié refusé.'),
  hullAlreadyEngagedElsewhere: pair(
    'That hull is already engaged elsewhere.',
    'Cette coque est déjà engagée ailleurs.',
  ),
  selectOwnShipsFleet: pair(
    'Select your own ships from the fleet.',
    'Sélectionnez vos propres vaisseaux dans la flotte.',
  ),
  noVisibleHostileContact: pair(
    'No visible hostile contact there.',
    'Aucun contact hostile visible à cet endroit.',
  ),
  contactMoved: pair('This contact has moved.', 'Ce contact s’est déplacé.'),
  targetUnderProtection: pair('The target is under protection.', 'La cible est protégée.'),
  strikeGroupOutOfRange: pair(
    'Move every selected attacker within weapons range.',
    'Placez tous les attaquants sélectionnés à portée de tir.',
  ),
  shipAnotherBattle: pair('This ship is in another battle.', 'Ce vaisseau participe à un autre combat.'),
  differentSiegeAlreadyProgress: pair(
    'A different siege is already in progress.',
    'Un autre siège est déjà en cours.',
  ),
  hoverOverForeignColonyIssue: pair(
    'Hover over a foreign colony to issue this order.',
    'Survolez une colonie étrangère pour donner cet ordre.',
  ),
  wholeStrikeGroupHoverOver: pair(
    'The whole strike group must hover over this world.',
    'Tout le groupe d’assaut doit survoler ce monde.',
  ),
  colonyUnderAccountProtection: pair(
    'This colony is under account protection.',
    'La protection du compte couvre cette colonie.',
  ),
  buildingFocusRequiresCurrentStrategic: pair(
    'A building focus requires a current strategic sighting.',
    'Une observation stratégique récente est nécessaire pour cibler un bâtiment.',
  ),
  noExposedBuildingOrPowered: pair(
    'No exposed building or powered defense remains.',
    'Il ne reste aucun bâtiment exposé ni aucune défense alimentée.',
  ),
  choosePoweredUnitCommandHere: pair(
    'Choose a powered unit that you command here.',
    'Choisissez une unité alimentée que vous commandez ici.',
  ),
  sanctuaryForbidsGroundHostilities: pair(
    'Sanctuary forbids ground hostilities.',
    'Le sanctuaire interdit les hostilités au sol.',
  ),
  chooseVisitingContact: pair('Choose a visiting contact.', 'Choisissez un visiteur en contact.'),
  contactProtectedOrUnavailable: pair(
    'Contact protected or unavailable.',
    'Contact protégé ou indisponible.',
  ),
  weaponCannotReachVisitorPresent: pair(
    'This weapon cannot reach that visitor in its present position.',
    'Cette arme ne peut pas atteindre ce visiteur à sa position actuelle.',
  ),
  activeHullRequired: pair('An active hull is required.', 'Une coque active est nécessaire.'),
  shipNotEngaged: pair('This ship is not engaged.', 'Ce vaisseau n’est pas engagé.'),
  structuresHoldEngagementUntilFiring: pair(
    'Structures hold the engagement until firing ends.',
    'Les structures restent engagées jusqu’à la fin des tirs.',
  ),
  shipNoAvailablePropulsion: pair(
    'This ship has no available propulsion.',
    'Ce vaisseau ne dispose d’aucune propulsion opérationnelle.',
  ),
  activeSiegeDeploymentReserveTransfers: pair(
    'Active siege. Deployment and reserve transfers are locked until firing stops.',
    'Siège en cours. Les déploiements et transferts de réserves sont bloqués jusqu’à la fin des tirs.',
  ),
  retreatOrCancelOperation: pair(
    'Ship committed. Order a retreat or cancel the operation in Defense.',
    'Vaisseau engagé. Ordonnez la retraite ou annulez l’opération dans Défense.',
  ),
  occupationAlreadyProgress: pair(
    'An occupation is already in progress.',
    'Une occupation est déjà en cours.',
  ),
  transferPartyUnavailable: pair('Transfer party unavailable.', 'Participant au transfert indisponible.'),
  invalidTransferQuantity: pair('Invalid transfer quantity.', 'Quantité à transférer invalide.'),
  dockCarrierCargoSpaceHere: pair(
    'Dock a carrier with cargo space here.',
    'Mettez ici à quai un transporteur avec de la place en soute.',
  ),
  vehicleNoLongerYours: pair('That vehicle is no longer yours.', 'Ce véhicule ne vous appartient plus.'),
  reserveOrUnitAwaitingCollection: pair(
    'Only a reserve or a unit awaiting collection here can embark.',
    'Seule une unité en réserve ou en attente de retrait ici peut embarquer.',
  ),
  carrierTooFewEmptyContainers: pair(
    'This carrier has too few empty containers for that vehicle.',
    'Ce transporteur n’a pas assez de conteneurs vides pour ce véhicule.',
  ),
  vehicleNotAboardCarrier: pair(
    'That vehicle is not aboard this carrier.',
    'Ce véhicule n’est pas à bord de ce transporteur.',
  ),
  worldDoesNotAcceptReserves: pair(
    'This world does not accept your reserves.',
    'Ce monde n’accepte pas vos réserves.',
  ),
  noMatchingStorageSpaceHere: pair(
    'There is no matching storage space here.',
    'Aucun espace de stockage adapté ici.',
  ),
};
