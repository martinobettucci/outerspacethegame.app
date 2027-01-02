/** @spec docs/BACKLOG.md#O4-24 | docs/COMBAT.md §29.5 | docs/DAT.md §14.222 */
/** @spec docs/BACKLOG.md#O4-23 | docs/COMBAT.md §29 | docs/DAT.md §14.166 | docs/SCHEMA.md §155 */
/** @spec docs/BACKLOG.md#O4-21 | docs/COMBAT.md §29.2 | docs/DAT.md §14.138 */
/** @spec docs/BACKLOG.md#O1-51 | docs/DAT.md §14.76 | docs/DESIGN_SYSTEM_APP.md §14.85 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O1-41 | docs/OVERHAUL.md §O1.41 | docs/DAT.md §14.33 | docs/DESIGN_SYSTEM_APP.md §14.55 | docs/MANUAL_PLAN.md §10.33 */
import { decimal, pair } from './facts.js';
export const guards = {
  groundTalks: pair('The terms have changed. Check the ground assault.',
    'Les conditions ont changé. Consultez l’assaut au sol.'),
  groundTruce: pair('A truce is in force here. Wait for the answer.',
    'Une trêve est en cours ici. Attendez la réponse.'),
  groundClosed: pair('This assault takes no more reinforcements.',
    'Cet assaut ne reçoit plus de renforts.'),
  groundStale: pair('The order has changed. Check the latest reading and confirm again.',
    'L’ordre a changé. Relisez le bilan et confirmez à nouveau.'),
  groundPending: pair('An hour or landing is due. Wait for the report and try again.',
    'Une heure ou une descente arrive à terme. Attendez le rapport et réessayez.'),
  groundResidents: pair('People are still fighting here. Leave a resident or wait for the ground battle to end.',
    'Des habitants se battent encore ici. Laissez un habitant ou attendez la fin du combat au sol.'),
  groundWorkplace: pair('This site is closed by fighting. Wait for it to reopen before changing it.',
    'Les combats ont fermé ce site. Attendez sa réouverture avant de le modifier.'),
  groundPort: pair('Dock your Civil at an open spaceport on one of your worlds.',
    'Posez votre Civil dans un port ouvert sur l’un de vos mondes.'),
  groundReturn: pair('Bring this party back to an owned port before moving other passengers.',
    'Ramenez ce groupe dans un de vos ports avant de déplacer d’autres passagers.'),
  groundCapacity: pair('Free containers and passenger seats or choose fewer adults.',
    'Libérez des conteneurs et des places à bord ou choisissez moins d’adultes.'),
  groundFirst: (n: number) => pair(`Send at least ${n} adults first. Smaller groups can reinforce an open assault.`,
    `Envoyez d’abord au moins ${decimal(String(n))} adultes. Un groupe plus petit peut renforcer un assaut en cours.`),
  groundReserve: pair('Check each trade. Leave residents and at least one working adult at home.',
    'Vérifiez chaque métier. Laissez des habitants et au moins un adulte en activité chez vous.'),
  groundCarrier: pair('Send a loaded Civil with fuel and a full crew to hover over the target.',
    'Envoyez un Civil chargé, avec du carburant et un équipage complet, survoler la cible.'),
  groundCorridor: pair('Bring a free medium combat ship with fuel and a full crew over the target.',
    'Amenez au-dessus de la cible un vaisseau de combat moyen disponible, ravitaillé et au complet.'),
  groundRights: pair('Check military authority, war and protections before ordering another landing.',
    'Vérifiez l’autorité militaire, la guerre et les protections avant une nouvelle descente.'),
  groundMissing: pair('Choose an active operation under your command.',
    'Choisissez une opération en cours sous votre commandement.'),
  groundInvalid: pair('Check the order. Choose whole adults and list each site once.',
    'Vérifiez l’ordre. Choisissez des adultes en nombre entier et indiquez chaque bâtiment une seule fois.'),
  suspendedService:pair('This service is unavailable.','Ce service est indisponible.'),
  actorHull: pair(
    'Choose a combat ship under your command.',
    'Choisissez un vaisseau de combat sous vos ordres.',
  ),
  alreadyEngaged: pair('The ship is already committed.', 'Ce vaisseau est déjà engagé.'),
  vacantCrew: pair(
    'The operation requires fuel and a full combat crew.',
    'Cette opération exige du carburant et un équipage de combat complet.',
  ),
  interruptedLanding: pair('The landing was interrupted.', 'L’atterrissage a été interrompu.'),
  overTarget: pair(
    'Stop in space or hover over the site.',
    'Arrêtez-vous dans l’espace ou survolez le site.',
  ),
  noTarget: pair('No eligible target.', 'Aucune cible admissible.'),
  cannotSeize: pair('This hull is unavailable for boarding.', 'Cette coque ne peut pas être abordée.'),
  protectedShip: pair(
    'A crewed and fueled ship cannot be seized. Probes and personal ships are immune.',
    'Impossible de capturer un vaisseau avec équipage et carburant. Les sondes et les vaisseaux personnels sont protégés.',
  ),
  lastPlanet: pair("The last planet cannot be conquered.", "La dernière planète ne peut pas être conquise."),
  landingTruce: pair("Settle the truce proposal first.", "Réglez d’abord la proposition de trêve."),
  strongGarrison: pair(
    'A powered garrison still holds the ground.',
    'Une garnison alimentée tient encore le terrain.',
  ),
  defenderInOrbit: pair(
    'An operational defender still controls orbit.',
    'Une unité de défense opérationnelle contrôle encore l’orbite.',
  ),
  needsMedium: pair(
    'Only a medium combat hull can make the forced landing.',
    'Seul un vaisseau de combat moyen peut forcer l’atterrissage.',
  ),
  foreignColony: pair('Choose a foreign colony.', 'Choisissez une colonie étrangère.'),
  directlyAbove: pair('Hover directly over the target.', 'Survolez directement la cible.'),
  activeSiege: pair('Resolve the current siege first.', 'Terminez d’abord le siège en cours.'),
  protectedColony: pair(
    'This colony is under account protection.',
    'La protection du compte couvre cette colonie.',
  ),
  occupyingAuthority: pair(
    'Occupation requires a governed militarist world with an active military district.',
    'Une occupation exige un monde sous gouvernement militariste avec un quartier militaire actif.',
  ),
  inaccessibleShip: pair('Unavailable vessel.', 'Vaisseau indisponible.'),
  missingRuler: pair('This world has no Sovereign.', 'Ce monde n’a pas de Souverain.'),
  initialBond: pair(
    'The original starter binding still protects this world.',
    'Le lien initial du monde de départ le protège encore.',
  ),
  lastHome: pair(
    'The last starter world cannot change hands.',
    'Le dernier monde de départ ne peut pas changer de propriétaire.',
  ),
  emptyTerritory: pair('There is no occupied world here.', 'Aucun monde occupé ici.'),
  protectedGround: pair(
    'Sanctuary protects the ground and authorized docks.',
    'Le sanctuaire protège le sol et les quais autorisés.',
  ),
  settlementGrace: pair(
    'Colony grace protects this world from bombardment and occupation.',
    'La période de grâce de la colonie protège ce monde contre le bombardement et l’occupation.',
  ),
  escrowOpen: pair(
    'Resolve all custody receipts before selling this world.',
    'Réglez tous les reçus de dépôt avant de vendre ce monde.',
  ),
  keepOneWorld: pair('Keep at least one inhabited world.', 'Conservez au moins un monde habité.'),
  boundGovernment: pair(
    'A member of this government cannot be sold yet.',
    'Un membre de ce gouvernement ne peut pas encore être vendu.',
  ),
  boundPlanet: pair('This planet cannot be sold yet.', 'Cette planète ne peut pas encore être vendue.'),
  boardingRange: (distance: number) =>
    pair(
      `Close to within ${distance} pc and maintain position.`,
      `Approchez à ${distance.toLocaleString('fr-FR')} pc ou moins et maintenez votre position.`,
    ),
};
