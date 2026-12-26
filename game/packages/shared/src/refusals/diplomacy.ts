/** @spec docs/BACKLOG.md#O1-51 | docs/DAT.md §14.76 | docs/DESIGN_SYSTEM_APP.md §14.85 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O2-37 | docs/GAME_BOOK.md §9 | docs/DAT.md §14.88 */
/** @spec docs/BACKLOG.md#O1-41 | docs/OVERHAUL.md §O1.41 | docs/DAT.md §14.33 | docs/DESIGN_SYSTEM_APP.md §14.55 | docs/MANUAL_PLAN.md §10.33 */
import { pair } from './facts.js';

export const diplomacy = {
  noSignalRangeInstruments: pair(
    'No signal in range of your instruments.',
    'Aucun signal à portée de vos instruments.',
  ),
  chooseAnotherSovereign: pair('Choose another Sovereign.', 'Choisissez un autre Souverain.'),
  hailAlreadyAwaitingTheirReply: pair(
    'A hail is already awaiting their reply.',
    'Un appel attend déjà sa réponse.',
  ),
  recipientAnswerHail: pair(
    'Only the recipient can answer this hail.',
    'Seul le destinataire peut répondre à cet appel.',
  ),
  hailAlreadyBeenHandled: pair('This hail has already been handled.', 'Cet appel a déjà été traité.'),
  privateChannel: pair('This is a private channel.', 'Ce canal est privé.'),
  writeMessageWithinCharacterLimit: pair(
    'Write a message within the character limit.',
    'Rédigez un message qui respecte la limite de caractères.',
  ),
  noKnownPortHere: pair('No known port here.', 'Aucun port connu ici.'),
  theseWorldsAreAlreadyWar: pair('These worlds are already at war.', 'Ces mondes sont déjà en guerre.'),
  noActiveHostilities: pair('No active hostilities.', 'Aucune hostilité en cours.'),
  otherPartyAcceptOfferedTruce: pair(
    'Only the other party can accept an offered truce.',
    'Seule l’autre partie peut accepter la trêve proposée.',
  ),
  truceProposalChangedCheckCurrent: pair(
    'The truce proposal has changed. Check its current status.',
    'La proposition de trêve a changé. Vérifiez son état actuel.',
  ),
  ownerInspectPortPolicy: pair(
    'Only the owner can inspect port policy.',
    'Seul le propriétaire peut consulter les règles du port.',
  ),
  selectContactOrKnownVisitor: pair(
    'Select a contact or a known visitor.',
    'Sélectionnez un contact ou un visiteur connu.',
  ),
  clearGrantsBanningVisitor: pair(
    'Clear grants before banning a visitor.',
    'Retirez les autorisations avant de bannir un visiteur.',
  ),
  chooseWorkshopPolicy: pair('Choose a workshop policy.', 'Choisissez une règle d’accès à l’atelier.'),
  routeOwnerChangeGate: pair(
    'Only the route owner can change a gate.',
    'Seul le propriétaire de la liaison peut modifier une porte.',
  ),
  gatePassesRequireEstablishedContact: pair(
    'Gate passes require established contact.',
    'Un contact établi est nécessaire pour les laissez-passer de porte.',
  ),
  freeSlotPerPrivatePass: pair(
    'Free a standing grant slot for each new private pass.',
    'Libérez une autorisation permanente pour chaque nouveau laissez-passer privé.',
  ),
  selectActiveFacilityWorld: pair(
    'Select an active facility on this world.',
    'Sélectionnez une installation active sur ce monde.',
  ),
  chooseValidLandingRuleReserve: pair(
    'Choose a valid landing rule and reserve only unclaimed docks.',
    'Choisissez une règle d’atterrissage valide et réservez uniquement des quais libres.',
  ),
  banOrActiveHostilitiesPrevent: pair(
    'A ban or active hostilities prevent this grant.',
    'Une interdiction ou des hostilités en cours empêchent cette autorisation.',
  ),
  noGrantSlotsLeftRevoke: pair(
    'No grant slots left. Revoke a share or expand a diplomatic district.',
    'Plus aucune autorisation disponible. Révoquez un partage ou agrandissez un quartier diplomatique.',
  ),
  worldNoActiveTelescope: pair('This world has no active telescope.', 'Ce monde n’a pas de télescope actif.'),
  alreadyShareSourceThem: pair(
    'You already share this source with them.',
    'Vous partagez déjà cette source avec ce contact.',
  ),
  participantsEndGrant: pair(
    'Only participants can end this grant.',
    'Seuls les participants peuvent mettre fin à cette autorisation.',
  ),
  chooseCargoResourcePositiveAmount: pair(
    'Choose a cargo resource and a positive amount with up to six decimals.',
    'Choisissez une ressource en soute et une quantité positive à six décimales au maximum.',
  ),
  contactBarredPaymentWorld: pair(
    'This contact is barred from the payment world.',
    'Ce contact est interdit d’accès au monde de paiement.',
  ),
  reportRequiresOwnDeepSight: pair(
    'A report requires your own deep sight.',
    'Un rapport exige vos propres observations approfondies.',
  ),
  noActiveOfferContact: pair('No active offer for this contact.', 'Aucune offre active pour ce contact.'),
  reportNoLongerSale: pair('This report is no longer for sale.', 'Ce rapport n’est plus en vente.'),
  offerBelongsOtherParty: pair(
    'This offer belongs to the other party.',
    'Cette offre appartient à l’autre partie.',
  ),
  selectOwnShipDockedPayment: pair(
    'Select your own ship docked at the payment world.',
    'Sélectionnez l’un de vos vaisseaux à quai sur le monde de paiement.',
  ),
  localCargoOrCivilHull: pair(
    'A local Cargo or Civil hull must make the payment.',
    'Un cargo ou un vaisseau civil présent sur place doit effectuer le paiement.',
  ),
  tradeAccessPaymentWorldBeen: pair(
    'Trade access to this payment world has been withdrawn.',
    'L’accès commercial à ce monde de paiement a été retiré.',
  ),
  selectedHoldCannotMeetPrice: pair(
    'The selected hold cannot meet this price.',
    'La soute choisie ne permet pas de payer ce prix.',
  ),
  paymentPortChangedHands: pair(
    'The payment port has changed hands.',
    'Le port de paiement a changé de propriétaire.',
  ),
  noSovereign: pair('No such Sovereign.', 'Souverain introuvable.'),
  currentRulerMayIssueOrders: pair(
    'Only the current ruler may issue orders here.',
    'Seul le dirigeant actuel peut donner des ordres ici.',
  ),
  establishDirectChannelByExchanging: pair(
    'Establish a direct channel by exchanging hails first.',
    'Établissez d’abord un canal direct en échangeant des appels.',
  ),
  roleDoesNotAllowCharter: pair(
    'Your role does not allow this charter action.',
    'Votre rôle ne permet pas cette intervention sur la charte.',
  ),
  rosterChangedCheckLatestSignatures: pair(
    'The roster has changed. Check the latest signatures.',
    'La liste des membres a changé. Vérifiez les dernières signatures.',
  ),
  useSingleLineNameInsignia: pair(
    'Use a single-line name and an insignia of letters A–Z or digits.',
    'Utilisez un nom sur une ligne et un insigne composé de lettres de A à Z ou de chiffres.',
  ),
  eachSovereignServeUnderOne: pair(
    'Each Sovereign can serve under only one banner.',
    'Chaque Souverain ne peut servir que sous une seule bannière.',
  ),
  foundingWorldNeedsActiveFaction: pair(
    'The founding world needs an active faction headquarters.',
    'Un quartier général de faction actif est nécessaire sur le monde fondateur.',
  ),
  bannerInsigniaOrSeatAlready: pair(
    'This banner, insignia or seat is already claimed.',
    'Cette bannière, cet insigne ou ce siège est déjà revendiqué.',
  ),
  charterNameOrInsigniaTaken: pair(
    'A charter already bears this name or insignia.',
    'Une charte porte déjà ce nom ou cet insigne.',
  ),
  foundingSeatBeenLost: pair('The founding seat has been lost.', 'Le siège fondateur a été perdu.'),
  checkLatestCharterConfirmingDecision: pair(
    'Check the latest charter before confirming your decision.',
    'Vérifiez la dernière version de la charte avant de confirmer votre décision.',
  ),
  liftBanSendingNewInvitation: pair(
    'Lift the ban before sending a new invitation.',
    'Levez l’interdiction avant d’envoyer une nouvelle invitation.',
  ),
  berthChangedCheckFleetRetrying: pair(
    'This berth changed. Check the fleet before retrying.',
    'Ce poste à quai a changé. Vérifiez la flotte avant de réessayer.',
  ),
  /** @spec docs/BACKLOG.md#O6-74 | docs/DAT.md §14.140 */
  changeArrivedNothingRecorded: pair(
    'Another change arrived at the same moment. Nothing was recorded. Try again.',
    'Un autre changement est arrivé au même instant. Rien n’a été enregistré. Réessayez.',
  ),
  finishWorkUnderWayAboard: pair(
    'Finish the work under way aboard this ship before moving it.',
    'Terminez les travaux en cours à bord de ce vaisseau avant de le déplacer.',
  ),
  noPortLocation: pair('No port at this location.', 'Aucun port à cet emplacement.'),
  noPortSight: pair('No port in sight.', 'Aucun port en vue.'),
  toxicAtmosphereRemainOrbit: pair(
    'Toxic atmosphere. Remain in orbit.',
    'Atmosphère toxique. Restez en orbite.',
  ),
  wildWorldNoPort: pair('This wild world has no port.', 'Ce monde sauvage n’a pas de port.'),
  combatHullsNeedExplicitClearance: pair(
    'Combat hulls need explicit clearance to land in a sanctuary.',
    'Les vaisseaux de combat ont besoin d’une autorisation explicite pour se poser dans un sanctuaire.',
  ),
  hostDeniedLandingRights: pair(
    'The host has denied you landing rights.',
    'L’hôte vous a refusé le droit d’atterrir.',
  ),
  noActiveSpaceportHere: pair('No active spaceport here.', 'Aucun spatioport actif ici.'),
  storageNeedsSpaceport: pair(
    'This world has no active spaceport, so a stored hull would have no berth to leave by. Build a spaceport here first.',
    'Ce monde n’a aucun spatioport actif : une coque remisée n’aurait aucun quai pour ressortir. Construisez d’abord un spatioport ici.'),
  portDoesNotGrantLanding: pair(
    'This port does not grant landing rights for that flight.',
    'Ce port n’accorde pas de droit d’atterrissage à ce vol.',
  ),
  waitFreeDockRedeployingShip: pair(
    'No free dock for this ship. Free one, or open a spaceport for its size, then retrieve it.',
    'Aucun quai libre pour ce vaisseau. Libérez-en un ou ouvrez un spatioport à sa taille, puis récupérez-le.',
  ),
  storageRequiresFriendlyPort: pair(
    'Store ships on your own worlds or at an allied port that allows parking.',
    'Remisez vos vaisseaux sur vos propres mondes ou dans un port allié qui autorise le stationnement.',
  ),
  shipBeOwnPortAllied: pair(
    'This ship must be at your own port, an allied port or its purchase berth.',
    'Ce vaisseau doit se trouver dans votre port, dans un port allié ou à son quai d’achat.',
  ),
  participantsActiveTableAccess: pair(
    'Only participants at an active table have access.',
    'Seuls les participants à une table active y ont accès.',
  ),
  chooseWorldUnderDiplomaticGovernance: pair(
    'Choose a world under Diplomatic governance.',
    'Choisissez un monde sous gouvernement diplomatique.',
  ),
  charterDeterminesWhoEnterChannel: pair(
    'The charter determines who can enter its channel.',
    'La charte détermine qui peut rejoindre son canal.',
  ),
  inviteEligibleContactLocalVisitor: pair(
    'Invite an eligible contact. A local visitor may also join in port.',
    'Invitez un contact admissible. Un visiteur présent au port peut aussi vous rejoindre.',
  ),
  guestAlreadySeatOrInvitation: pair(
    'This guest already has a seat or an invitation.',
    'Ce visiteur dispose déjà d’une place ou d’une invitation.',
  ),
};
