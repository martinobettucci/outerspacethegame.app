/** @spec docs/BACKLOG.md#O4-21 | docs/COMBAT.md §29.2 | docs/DAT.md §14.138 */
/** @spec docs/BACKLOG.md#O1-51 | docs/DAT.md §14.76 | docs/DESIGN_SYSTEM_APP.md §14.85 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O1-41 | docs/OVERHAUL.md §O1.41 | docs/DAT.md §14.33 | docs/DESIGN_SYSTEM_APP.md §14.55 | docs/MANUAL_PLAN.md §10.33 */
import { pair } from './facts.js';
export const guards = {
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
    'A member of this government is still account-bound.',
    'Un membre de ce gouvernement est encore lié au compte.',
  ),
  boundPlanet: pair('This planet is still account-bound.', 'Cette planète est encore liée au compte.'),
  boardingRange: (distance: number) =>
    pair(
      `Close to within ${distance} pc and maintain position.`,
      `Approchez à ${distance.toLocaleString('fr-FR')} pc ou moins et maintenez votre position.`,
    ),
};
