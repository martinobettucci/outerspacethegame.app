/** @spec docs/BACKLOG.md#O1-51 | docs/DAT.md §14.76 | docs/DESIGN_SYSTEM_APP.md §14.85 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O5-6f | docs/OPTIONAL_SERVICES.md §3/4/7.5/7.6 | docs/DAT.md §14.24/14.25 */
import { pair } from './facts.js';

/** Why a world cannot hibernate, with its remedy. */
export const worlds = {
  home: pair(
    'Your home world cannot hibernate. Choose another world.',
    'Votre monde d’origine ne peut pas hiberner. Choisissez un autre monde.',
  ),
  dead: pair(
    'This world is dead and cannot hibernate. Choose a living world.',
    'Ce monde est mort et ne peut pas hiberner. Choisissez un monde vivant.',
  ),
  pending: pair(
    'A request for this world is still being processed. Wait for it to finish, then try again.',
    'Une demande concernant ce monde est en cours de traitement. Attendez qu’elle aboutisse, puis réessayez.',
  ),
  titleLost: pair(
    'You no longer hold the title to this world. Recover it before trying again.',
    'Vous ne détenez plus le titre de ce monde. Récupérez-le avant de réessayer.',
  ),
  underAttack: pair(
    'This world is under attack. Wait until the attack ends, then try again.',
    'Ce monde est attaqué. Attendez la fin de l’attaque, puis réessayez.',
  ),
  inTransfer: pair(
    'This world is being transferred. Cancel the transfer or wait for it to finish, then try again.',
    'Ce monde est en cours de transfert. Annulez le transfert ou attendez sa fin, puis réessayez.',
  ),
  inCustody: pair(
    'This world is in custody. Have it released, then try again.',
    'Ce monde est sous scellé. Faites lever le scellé, puis réessayez.',
  ),
  pledges: pair(
    'This world has active pledges. Settle or withdraw them, then try again.',
    'Des engagements sont en cours sur ce monde. Honorez-les ou retirez-les, puis réessayez.',
  ),
  openMarket: pair(
    'This world still has an open market. Close it, then try again.',
    'Ce monde a encore un marché ouvert. Fermez-le, puis réessayez.',
  ),
  outstandingContract: pair(
    'This world has an outstanding contract. Fulfil or cancel it, then try again.',
    'Un contrat est encore en cours sur ce monde. Exécutez-le ou annulez-le, puis réessayez.',
  ),
  alreadyHeld: pair(
    'This world is already in hibernation. No action is needed.',
    'Ce monde est déjà en hibernation. Aucune action n’est nécessaire.',
  ),
  unverified: pair(
    'The status of this world could not be verified. Refresh it, then try again.',
    'L’état de ce monde n’a pas pu être vérifié. Actualisez-le, puis réessayez.',
  ),
};
