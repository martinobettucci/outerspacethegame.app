/** @spec docs/BACKLOG.md#O5-24 | docs/OPTIONAL_SERVICES.md §7.7 | docs/DESIGN_SYSTEM_APP.md §14.121 */
/** @spec docs/BACKLOG.md#O1-51 | docs/DAT.md §14.76 | docs/DESIGN_SYSTEM_APP.md §14.85 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O1-41 | docs/OVERHAUL.md §O1.41 | docs/DAT.md §14.33 | docs/DESIGN_SYSTEM_APP.md §14.55 | docs/MANUAL_PLAN.md §10.33 */
import { pair } from './facts.js';

export const deposits = {
  noLocalArchive: pair('No such local archive.', 'Archive locale introuvable.'),
  localTimelineCatchingUpReview: pair(
    'The local timeline is catching up. Review the receipt again.',
    'Le monde se synchronise. Consultez à nouveau le reçu.',
  ),
  anotherEventPendingReviewReceipt: pair(
    'Another event is pending. Review the receipt again.',
    'Un autre événement est en attente. Consultez à nouveau le reçu.',
  ),
  receiptChangedCheckPhysicalStorage: pair(
    'The receipt has changed. Check the physical storage again.',
    'Le reçu a changé. Vérifiez à nouveau le stock physique.',
  ),
  requestAlreadyDifferentTerms: pair(
    'This request already has different terms.',
    'Les conditions de cette demande sont déjà différentes.',
  ),
  selectSinglePlanet: pair('Select a single planet.', 'Sélectionnez une seule planète.'),
  useOwnPersonalReserve: pair('Use your own personal reserve.', 'Utilisez votre réserve personnelle.'),
  useSettledControlledWorldOutside: pair(
    'Use a settled, controlled world outside an active sale.',
    'Utilisez un monde colonisé que vous contrôlez et qui n’est pas en vente.',
  ),
  usePrivateArticleWorld: pair(
    'Use a private article on this world.',
    'Utilisez un article privé sur ce monde.',
  ),
  accountStillTooYoungStore: pair(
    'Your account is still too young to store a holding.',
    'Votre compte est encore trop récent pour mettre un bien en réserve.',
  ),
  receiptNotAvailable: pair('This receipt is not available.', 'Ce reçu est indisponible.'),
  reviewCurrentReceipt: pair('Review the current receipt.', 'Vérifiez le reçu actuel.'),
  claimVoidExportedAgain: pair(
    'This receipt is void for ever: this holding has been put under seal again since. Use its latest receipt.',
    'Ce reçu est nul pour toujours : ce bien a été remis sous scellés depuis. Utilisez son dernier reçu.',
  ),
  worldMayBeRestartedBy: pair(
    'A world may only be restarted by its controller.',
    'Seule la personne qui contrôle ce monde peut le réactiver.',
  ),
  originalOwnerMayReleaseReserve: pair(
    'Only the original owner may release this reserve for now.',
    'Seul le propriétaire d’origine peut libérer cette réserve pour le moment.',
  ),
  selectedRecipientNeedsAvailableShip: pair(
    'The selected recipient needs an available ship docked here.',
    'Le destinataire sélectionné doit disposer d’un vaisseau disponible à quai ici.',
  ),
  physicalArticleNoLongerHere: pair(
    'The physical article is no longer here.',
    'L’article physique n’est plus ici.',
  ),
  articleCannotBeReleasedUnder: pair(
    'The article cannot be released under these terms.',
    'L’article ne peut pas être restitué à ces conditions.',
  ),
  articleMissing: pair('This article is missing.', 'Cet article est introuvable.'),
  selectAvailablePrivateReserveReview: pair(
    'Select an available private reserve and review outstanding orders.',
    'Sélectionnez une réserve privée disponible et vérifiez les ordres en cours.',
  ),
  originalReserveNoLongerAvailable: pair(
    'The original reserve is no longer available.',
    'La réserve d’origine n’est plus disponible.',
  ),
  personnelRecordChanged: pair('The personnel record changed.', 'La fiche du personnel a changé.'),
  reserveUnderSealCheckCustody: pair(
    'This reserve is under seal. Check Custody in the registry.',
    'Cette réserve est sous scellés. Consultez les scellés dans le registre.',
  ),
  releaseSealedReservesChangingWarehouse: pair(
    'Release the sealed reserves before changing this warehouse.',
    'Libérez les réserves sous scellés avant de modifier cet entrepôt.',
  ),
};
