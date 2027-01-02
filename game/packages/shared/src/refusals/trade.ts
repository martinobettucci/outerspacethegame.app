/** @spec docs/BACKLOG.md#O3-18 | docs/EXCHANGE.md §14 | docs/DAT.md §14.225 | docs/SCHEMA.md §174 | docs/BALANCE_LOG.md Round 93 */
/** @spec docs/BACKLOG.md#O3-17 | docs/EXCHANGE.md §13.3 | docs/COMBAT.md §31 | docs/DAT.md §14.189 */
/** @spec docs/BACKLOG.md#O3-16 | docs/EXCHANGE.md §13.2 | docs/DAT.md §14.186 */
/** @spec docs/BACKLOG.md#O3-15 | docs/EXCHANGE.md §13.1 | docs/GAME_BOOK.md §§4–5, 13, 21 | docs/DAT.md §14.182 */
/** @spec docs/BACKLOG.md#O3-14 | docs/EXCHANGE.md §13 | docs/DAT.md §14.179 */
/** @spec docs/BACKLOG.md#O3-9 | docs/EXCHANGE.md §§11.4, 11.7, 12 | docs/DESIGN_GUIDE.md §3.5 | docs/DAT.md §14.162 | docs/MANUAL_PLAN.md §10.142 */
/** @spec docs/BACKLOG.md#O3-13 | docs/EXCHANGE.md §§11.5, 12 | docs/DAT.md §14.158 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.162 | docs/MANUAL_PLAN.md §10.139 */
/** @spec docs/BACKLOG.md#O3-10 | docs/EXCHANGE.md §§11–12 | docs/DAT.md §14.152 */
/** @spec docs/BACKLOG.md#O3-8 | docs/EXCHANGE.md §11.7 | docs/MANUAL_PLAN.md §10.106 | docs/DAT.md §14.106 */
/** @spec docs/BACKLOG.md#O1-51 | docs/DAT.md §14.76 | docs/DESIGN_SYSTEM_APP.md §14.85 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O1-41 | docs/OVERHAUL.md §O1.41 | docs/DAT.md §14.33 | docs/DESIGN_SYSTEM_APP.md §14.55 | docs/MANUAL_PLAN.md §10.33 */
import { portMass } from '../portMass.js';
import { beyond, decimal, label, ofResource, pair, word, type Argument } from './facts.js';

export const trade = {
  rescueUnavailable: pair(
    'The civilian ship cannot land here. Check Population.',
    'Le vaisseau civil ne peut pas se poser ici. Consultez Population.',
  ),
  rescueWaiting: pair(
    'You have already bought a group. See the next date in Population.',
    'Vous avez déjà acheté un groupe. Consultez la prochaine date dans Population.',
  ),
  rescueGone: pair(
    'The ship has left. Call again from Population.',
    'Le vaisseau est reparti. Rappelez-le depuis Population.',
  ),
  rescueChanged: pair(
    'The offer or the supplies have changed. Ask for the price again.',
    'L’offre ou les réserves ont changé. Redemandez le prix.',
  ),
  meetingClosed: pair(
    'This meeting is unavailable. Check the conversation.',
    'Ce rendez-vous est indisponible. Consultez la conversation.',
  ),
  tableClosed: pair(
    'The table is closed. Both fleets must be docked at the meeting.',
    'La table est fermée. Les deux flottes doivent être amarrées au rendez-vous.',
  ),
  tableChanged: pair(
    'The table has changed. Read both offers again.',
    'La table a changé. Relisez les deux offres.',
  ),
  tableGoods: pair(
    'Some of these goods cannot be given. Choose from the holds of your docked ships.',
    'Certains de ces biens ne peuvent pas être donnés. Choisissez dans les soutes de vos vaisseaux amarrés.',
  ),
  tableAlone: pair(
    'The other captain has left the table. Wait for them to come back.',
    'L’autre capitaine a quitté la table. Attendez son retour.',
  ),
  tableEmpty: pair(
    'Put something on the table first.',
    'Posez d’abord quelque chose sur la table.',
  ),
  tableShort: pair(
    'The goods do not fit. Read what is missing on each side.',
    'Les biens ne tiennent pas. Lisez ce qui manque de chaque côté.',
  ),
  meetingChanged: pair(
    'The meeting has changed. Read the current terms before signing.',
    'Le rendez-vous a changé. Relisez les conditions avant de signer.',
  ),
  attackOver: pair(
    'You can attack only while both fleets are docked.',
    'Vous ne pouvez attaquer que si les deux flottes sont amarrées.',
  ),
  attackUnarmed: pair(
    'None of your ships here can fire. An attack needs an armed ship with crew and fuel.',
    'Aucun de vos vaisseaux présents ne peut tirer. Il faut un vaisseau armé, avec équipage et carburant.',
  ),
  attackNothing: pair(
    'No docked ship to attack. A commander is always safe, and a ship already in another battle stays in it.',
    'Aucun vaisseau amarré à attaquer. Un commandant est toujours à l’abri et un vaisseau déjà au combat reste dans sa bataille.',
  ),
  attackChanged: pair(
    'The situation at the meeting has changed. Read the attack again before confirming.',
    'La situation au rendez-vous a changé. Relisez l’attaque avant de confirmer.',
  ),
  meetingPoint: pair(
    'Choose a clear point in deep space inside your own radar.',
    'Choisissez un point en espace libre dans la portée de votre propre radar.',
  ),
  meetingLate: pair(
    'Your fleet cannot arrive by then. Choose a later date or a faster fleet.',
    'Votre flotte arriverait trop tard. Choisissez une date plus tardive ou une flotte plus rapide.',
  ),
  meetingFleet: pair(
    'Gather your commander and available ships at one of your worlds. Check crews and release any group orders.',
    'Réunissez votre commandant et vos vaisseaux disponibles sur un de vos mondes. Vérifiez les équipages et libérez les groupes.',
  ),
  meetingReview: pair(
    'The fleet or the cost has changed. Review departure again.',
    'La flotte ou le coût a changé. Vérifiez à nouveau le départ.',
  ),
  meetingAway: pair(
    'The commander is on a meeting passage. Use the conversation to turn home.',
    'Le commandant est en voyage pour un rendez-vous. Ouvrez la conversation pour rentrer.',
  ),
  meetingLimit: (n: number) => pair(
    `You already have ${n} meetings. Finish one before proposing another.`,
    `Vous avez déjà ${n} rendez-vous. Terminez-en un avant de faire une autre proposition.`,
  ),
  announcementTerms: pair(
    'Choose a good, a valid amount and a lifetime.',
    'Choisissez un bien, une quantité valide et une durée.',
  ),
  announcementLimit: (limit: number) => pair(
    `You have ${limit} open announcements. Withdraw one or wait for it to expire.`,
    `Vous avez ${limit} annonces en cours. Retirez-en une ou attendez son expiration.`,
  ),
  announcementGone: pair(
    'This announcement is no longer available. Refresh the list.',
    'Cette annonce n’est plus disponible. Actualisez la liste.',
  ),
  announcementBlocked: pair(
    'You cannot open a conversation from this announcement.',
    'Vous ne pouvez pas ouvrir de conversation depuis cette annonce.',
  ),
  portFuelShort: (tons: number, fuel: Argument) =>
    pair(
      `The hold and the tank are short of ${portMass('en', tons)} of ${word(fuel)}.`,
      `Il manque ${portMass('fr', tons)} ${ofResource(fuel)} en soute et au réservoir.`,
    ),
  portReview: pair(
    'Read the prices under Port services and sign before ordering.',
    'Consultez les prix dans Services du port et signez avant de commander.',
  ),
  portChanged: pair(
    'The terms have changed. Check the new prices and sign again.',
    'Les conditions ont changé. Vérifiez les nouveaux prix et signez à nouveau.',
  ),
  portDuplicate: pair(
    'This order has already been signed. Check your receipts.',
    'Cette commande est déjà signée. Consultez vos reçus.',
  ),
  portRepairBusy: pair(
    'A repair is under way. Check your receipt for the work left.',
    'Une réparation est en cours. Consultez le travail restant sur votre reçu.',
  ),
  portRepairClosed: pair(
    'The workshop cannot take this hull. Check its condition and the repair policy.',
    'L’atelier ne peut pas prendre cette coque. Vérifiez son état et les autorisations de réparation.',
  ),
  portKeep: pair(
    'The port cannot supply that much. Ask for less or bring supplies.',
    'Le port ne peut pas fournir cette quantité. Demandez moins ou apportez des réserves.',
  ),
  portPayer: pair(
    'Pay with this ship or bring another of your ships to this port.',
    'Payez avec ce vaisseau ou amenez un autre de vos vaisseaux dans ce port.',
  ),
  portStay: pair(
    'Choose whole days within the allowed stay.',
    'Choisissez des journées entières dans la limite du séjour autorisé.',
  ),
  portOwn: pair(
    'Use your own port directly. Your ships pay nothing.',
    'Utilisez directement votre port. Vos vaisseaux ne paient rien.',
  ),
  portClosed: pair(
    'This port cannot serve the ship. Check your access and the available facilities.',
    'Ce port ne peut pas servir le vaisseau. Vérifiez vos accès et les installations disponibles.',
  ),
  characterStillAccountBound: pair(
    'This character cannot be sold yet.',
    'Ce personnage ne peut pas encore être vendu.',
  ),
  reserveNotPublic: pair(
    'Move this reserve to an active public warehouse.',
    'Déplacez cette réserve dans un entrepôt public actif.',
  ),
  saleOperationRunning: pair(
    'Wait for the current operation to finish.',
    'Attendez la fin de l’opération en cours.',
  ),
  saleHoldOccupied: pair(
    'Unload the hold and disembark settlers before sale.',
    'Videz la soute et débarquez les colons avant la vente.',
  ),
  choosePaymentResourcePositivePrice: pair(
    'Choose a payment resource and a positive price.',
    'Choisissez une ressource de paiement et un prix positif.',
  ),
  chooseAuctionDuration: pair('Choose an auction duration.', 'Choisissez une durée pour les enchères.'),
  listThroughMarketOwn: pair('List through a market you own.', 'Publiez l’offre sur l’un de vos marchés.'),
  slotAlreadyHoldsTradingPair: pair(
    'This slot already holds a trading pair.',
    'Cet emplacement contient déjà une paire d’échange.',
  ),
  sealedBiddingBeyondWorld: beyond(pair(
    'Sealed bidding needs a level 2 market.',
    'Les enchères sous pli fermé exigent un marché de niveau 2.',
  )),
  upgradeMarketOpenSealedBidding: pair(
    'Upgrade the market to open sealed bidding.',
    'Améliorez le marché pour ouvrir les enchères sous pli fermé.',
  ),
  selectedAssetNoLongerAvailable: pair(
    'The selected asset is no longer available.',
    'Le bien choisi n’est plus disponible.',
  ),
  typeExactWorldNameListing: pair(
    'Type the exact world name before listing it.',
    'Saisissez le nom exact du monde avant de le mettre en vente.',
  ),
  censusBondChanged: pair(
    'The census appraisal has changed. Check the new bond.',
    'L’estimation du recensement a changé. Vérifiez la nouvelle caution.',
  ),
  objectLeftDisplay: pair('That object has left the display.', 'Cet objet a quitté la vitrine.'),
  characterAlreadyTakenPost: pair(
    'This character has already taken a post.',
    'Ce personnage occupe déjà un poste.',
  ),
  marketNoLongerSettleListing: pair(
    'This market can no longer settle the listing.',
    'Ce marché ne peut plus régler cette vente.',
  ),
  displayedLotNoLongerAvailable: pair(
    'The displayed lot is no longer available.',
    'Le lot présenté n’est plus disponible.',
  ),
  noActiveListingName: pair('No active listing in your name.', 'Aucune annonce active à votre nom.'),
  saleClosing: pair('This sale is closing.', 'La clôture de cette vente est en cours.'),
  sealedBidCommittedSale: pair(
    'A sealed bid has committed this sale.',
    'Une offre sous pli fermé vous engage désormais à vendre.',
  ),
  worldChangedHands: pair('The world has changed hands.', 'Le monde a changé de propriétaire.'),
  disclosedGovernanceOrSurveyChanged: pair(
    'The disclosed governance or survey has changed.',
    'Le gouvernement ou le relevé présenté a changé.',
  ),
  cannotBuyOwnProperty: pair(
    'You cannot buy your own property.',
    'Vous ne pouvez pas acheter votre propre bien.',
  ),
  saleAlreadyClosed: pair('The sale has already closed.', 'La vente est déjà close.'),
  characterCustodyChanged: pair('Character custody has changed.', 'La garde du personnage a changé.'),
  chooseValidPrice: pair('Choose a valid price.', 'Choisissez un prix valide.'),
  saleAlreadyClosedHere: pair('This sale has already closed.', 'Cette vente est déjà close.'),
  checkTypeSale: pair('Check the type of sale.', 'Vérifiez le type de vente.'),
  checkCurrentAskingPrice: pair('Check the current asking price.', 'Vérifiez le prix demandé actuellement.'),
  biddingPeriodEnded: pair('The bidding period has ended.', 'Les enchères sont terminées.'),
  newMaximumExceedCurrentBid: pair(
    'A new maximum must exceed your current bid.',
    'Le nouveau plafond doit dépasser votre offre actuelle.',
  ),
  unknownTradingPost: pair('Unknown trading post.', 'Comptoir inconnu.'),
  ownerManagePort: pair('Only the owner can manage this port.', 'Seul le propriétaire peut gérer ce port.'),
  requestTradeAccessPortOwner: pair(
    'Request trade access from the port owner.',
    'Demandez un accès commercial au propriétaire du port.',
  ),
  portNoLongerOccupied: pair('This port is no longer occupied.', 'Ce port n’est plus occupé.'),
  chooseOneOwnVessels: pair('Choose one of your own vessels.', 'Choisissez l’un de vos propres vaisseaux.'),
  bringVesselPickupWorld: pair(
    'Bring a vessel to the pickup world.',
    'Amenez un vaisseau sur le monde de retrait.',
  ),
  dockDesignatedShipHereFirst: pair(
    'Dock the designated ship here first.',
    'Mettez d’abord ici à quai le vaisseau désigné.',
  ),
  invalidCargo: pair('Invalid cargo.', 'Fret invalide.'),
  selectedHoldCannotCoverPayment: pair(
    'The selected hold cannot cover this payment.',
    'La soute choisie ne permet pas de couvrir ce paiement.',
  ),
  chooseDifferentAmount: pair('Choose a different amount.', 'Choisissez une autre quantité.'),
  invalidAmount: pair('Invalid amount.', 'Quantité invalide.'),
  /** Payments in fuel: docs/BACKLOG.md#O3-8, docs/EXCHANGE.md §11.7. */
  fuelRatesOnSite: pair(
    'Dock at this world or stay in its orbit to read its fuel rates.',
    'Mettez-vous à quai ou restez en orbite pour lire les taux de carburant de ce monde.',
  ),
  fuelWorthItself: pair(
    'A type of fuel is worth itself, one tonne for one tonne.',
    'Un type de carburant vaut lui-même, une tonne pour une tonne.',
  ),
  fuelRateRange: (min: Argument, max: Argument) =>
    pair(
      `Set a rate between ${min} and ${max} T of fuel for one tonne.`,
      `Fixez un taux entre ${decimal(min)} et ${decimal(max)} T de carburant pour une tonne.`,
    ),
  fuelBuysItself: pair(
    'Pay with another type of fuel than the one you buy.',
    'Payez avec un autre type de carburant que celui que vous achetez.',
  ),
  fuelCostChanged: pair(
    'The cost in fuel has risen. Review it before signing.',
    'Le coût en carburant a augmenté. Relisez-le avant de signer.',
  ),
  fuelShort: (tons: Argument, fuel: Argument) =>
    pair(
      `The hold and the tank are short of ${tons} T of ${word(fuel)}.`,
      `Il manque ${decimal(tons)} T ${ofResource(fuel)} en soute et au réservoir.`,
    ),
  fuelStockShort: (tons: Argument, fuel: Argument) =>
    pair(
      `The stock of this world is short of ${tons} T of ${word(fuel)}.`,
      `Il manque ${decimal(tons)} T ${ofResource(fuel)} dans le stock de ce monde.`,
    ),
  signedFuelShort: pair(
    'The vessel of the proposer can no longer pay as signed.',
    'Le vaisseau qui propose ne peut plus payer comme signé.',
  ),
  invalidFuelLimits: pair(
    'Check the fuel price and the units to keep in the tank.',
    'Vérifiez le prix en carburant et les unités à garder dans le réservoir.',
  ),
  fuelPriceKept: pair(
    'This exceeds the fuel price limit. Load the asked good or review the ship and order limits.',
    'Le prix dépasse le plafond en carburant. Chargez la marchandise demandée ou revoyez les limites du vaisseau et de l’ordre.',
  ),
  fuelReserveKept: pair(
    'The tank keeps its reserve. Refuel or load the asked good in the hold.',
    'Le réservoir garde sa réserve. Faites le plein ou chargez la marchandise demandée en soute.',
  ),
  fuelAboveLimit: pair(
    'The price is above the automatic purchase limit. Choose a cheaper offer or review the order.',
    'Le prix dépasse le plafond des achats automatiques. Cherchez une offre moins chère ou revoyez l’ordre.',
  ),
  noPairSells: (resource: Argument) =>
    pair(
      `No pair of this port can deliver ${word(resource)} now.`,
      `Aucune paire de ce port ne peut livrer ${label(resource)} pour le moment.`,
    ),
  portInsufficientStockOrder: pair(
    'The port has insufficient stock for that order.',
    'Le stock du port ne suffit pas pour cet ordre.',
  ),
  invalidCollectionParcel: pair('Invalid collection parcel.', 'Colis à retirer invalide.'),
  parcelNoLongerAwaitingCollection: pair(
    'That parcel is no longer awaiting collection.',
    'Ce colis n’est plus en attente de retrait.',
  ),
  collectParcelOriginalPort: pair(
    'Collect this parcel at its original port.',
    'Retirez ce colis à son port d’origine.',
  ),
  choosePositiveAmountWithinParcel: pair(
    'Choose a positive amount within the parcel balance.',
    'Choisissez une quantité positive qui ne dépasse pas le solde du colis.',
  ),
  pieceGearCollectedWhole: pair('A piece of gear is collected whole.', 'Un équipement se retire en entier.'),
  selectSurvivingHomePort: pair(
    'Select a surviving home port.',
    'Sélectionnez un port d’attache encore en activité.',
  ),
  useVesselCollectPort: pair(
    'Use your vessel to collect at this port.',
    'Utilisez votre vaisseau pour le retrait à ce port.',
  ),
  chooseLargerAmount: pair('Choose a larger amount.', 'Choisissez une quantité supérieure.'),
  assetCommittedSaleWithdrawListing: pair(
    'This asset is committed to a sale. Withdraw the listing first.',
    'Ce bien est engagé dans une vente. Retirez d’abord l’annonce.',
  ),
  withdrawDisplayedListingsClosingWarehouse: pair(
    'Withdraw the displayed listings before closing this warehouse.',
    'Retirez les annonces affichées avant de fermer cet entrepôt.',
  ),
  noMatchingSpaceSelectedReserve: pair(
    'There is no matching space in the selected reserve.',
    'La réserve sélectionnée ne dispose d’aucune place adaptée.',
  ),
  chooseActiveWarehouseWorld: pair(
    'Choose an active warehouse on this world.',
    'Choisissez un entrepôt actif sur ce monde.',
  ),
  objectNoLongerReserve: pair(
    'The object is no longer in this reserve.',
    'L’objet n’est plus dans cette réserve.',
  ),
  objectAlready: pair('This object is already there.', 'Cet objet se trouve déjà ici.'),
  crewMemberStillAccountBound: pair(
    'A crew member cannot be sold yet.',
    'Un membre d’équipage ne peut pas encore être vendu.',
  ),
  currentOwnerListWorld: pair(
    'Only the current owner can list a world.',
    'Seul le propriétaire actuel peut mettre un monde en vente.',
  ),
  vesselNoLongerStorage: pair('That vessel is no longer in storage.', 'Ce vaisseau n’est plus en réserve.'),
  unitNoLongerStorage: pair('That unit is no longer in storage.', 'Cette unité n’est plus en réserve.'),
  offerCargoOrPiecePortable: pair(
    'Offer cargo or a piece of portable gear from your hold.',
    'Proposez du fret ou un équipement transportable de votre soute.',
  ),
  chooseSpecificObjectPublicReserve: pair(
    'Choose a specific object from the public reserve.',
    'Choisissez un objet précis dans la réserve publique.',
  ),
  chooseValidResourcePositiveQuantity: pair(
    'Choose a valid resource and a positive quantity.',
    'Choisissez une ressource valide et une quantité positive.',
  ),
  unknownGear: pair('Unknown gear.', 'Équipement inconnu.'),
  chooseTwoDifferentGoods: pair('Choose two different goods.', 'Choisissez deux marchandises différentes.'),
  unknownWorld: pair('Unknown world.', 'Monde inconnu.'),
  noTradingPostWorld: pair('There is no trading post on this world.', 'Aucun comptoir sur ce monde.'),
  dockHereOrRequestAllied: pair(
    'Dock here or request allied access from orbit.',
    'Mettez-vous à quai ici ou demandez un accès allié depuis l’orbite.',
  ),
  ownerKeptTheseWarehousesPrivate: pair(
    'The owner has kept these warehouses private.',
    'Le propriétaire a gardé ces entrepôts privés.',
  ),
  requestedObjectNoLongerPublic: pair(
    'The requested object is no longer on public display.',
    'L’objet demandé n’est plus exposé au public.',
  ),
  noPublicWarehousePort: pair(
    'There is no public warehouse at this port.',
    'Aucun entrepôt public à ce port.',
  ),
  visitAnotherSovereignProposeExchange: pair(
    'Visit another Sovereign to propose an exchange.',
    'Rendez visite à un autre Souverain pour proposer un échange.',
  ),
  selectDockedVessel: pair('Select a docked vessel.', 'Sélectionnez un vaisseau à quai.'),
  dockChosenVesselSendingProposal: pair(
    'Dock your chosen vessel before sending a proposal.',
    'Mettez le vaisseau choisi à quai avant d’envoyer une proposition.',
  ),
  loadItemProposingExchange: pair(
    'Load that item before proposing the exchange.',
    'Chargez cet article avant de proposer l’échange.',
  ),
  alreadyOpenProposalObjectPort: pair(
    'You already have an open proposal for this object at this port.',
    'Vous avez déjà une proposition en cours pour cet objet à ce port.',
  ),
  buyerShipNoLongerDocked: pair(
    "The buyer's ship is no longer docked here.",
    'Le vaisseau de l’acheteur n’est plus à quai ici.',
  ),
  namedShipLeftDock: pair('The named ship has left the dock.', 'Le vaisseau désigné a quitté le quai.'),
  offeredGearNoLongerAboard: pair(
    'The offered gear is no longer aboard.',
    'L’équipement proposé n’est plus à bord.',
  ),
  displayedGearNoLongerHere: pair(
    'The displayed gear is no longer here.',
    'L’équipement exposé n’est plus ici.',
  ),
  noProposalFound: pair('No proposal found.', 'Aucune proposition trouvée.'),
  twoPartiesMayAnswerProposal: pair(
    'Only the two parties may answer this proposal.',
    'Seules les deux parties peuvent répondre à cette proposition.',
  ),
  reviewFullTermsMarketResponding: pair(
    'Review the full terms in Market before responding.',
    'Relisez les conditions complètes dans Marché avant de répondre.',
  ),
  termsChangedRefreshProposal: pair(
    'The terms have changed. Refresh the proposal.',
    'Les conditions ont changé. Actualisez la proposition.',
  ),
  proposerWithdrawOffer: pair(
    'Only the proposer can withdraw the offer.',
    'Seul l’auteur de la proposition peut retirer l’offre.',
  ),
  waitPartnerRespond: pair('Wait for your partner to respond.', 'Attendez la réponse de votre partenaire.'),
  ownerReviseInitialProposal: pair(
    'Only the owner can revise an initial proposal.',
    'Seul le propriétaire peut modifier la proposition initiale.',
  ),
  changeTermsCounter: pair(
    'Change the terms before you counter.',
    'Modifiez les conditions avant de faire une contre-offre.',
  ),
  proposalExpired: pair('This proposal has expired.', 'Cette proposition a expiré.'),
  amountOutsidePoolPrecision: pair(
    'This amount is outside the pool precision.',
    'Cette quantité dépasse la précision de la réserve de liquidité.',
  ),
  unknownMarketPort: pair('Unknown market at this port.', 'Marché inconnu dans ce port.'),
  waitMarketReopen: pair('Wait for the market to reopen.', 'Attendez la réouverture du marché.'),
  chooseSlotAvailableMarketLevel: pair(
    'Choose a slot available at this market level.',
    'Choisissez un emplacement disponible à ce niveau de marché.',
  ),
  slotOccupiedByListing: pair('This slot is occupied by a listing.', 'Une annonce occupe cet emplacement.'),
  recentPriceChange: pair(
    'This slot was just repriced. Wait a minute before changing its price or pair.',
    'Le prix de cet emplacement vient de changer. Attendez une minute avant de modifier le prix ou la paire.',
  ),
  pairAlreadyClosed: pair('This pair has already closed.', 'Cette paire est déjà fermée.'),
  withdrawBeforeClosingPool: pair(
    'A pool stays open until every provider has withdrawn.',
    'La réserve de liquidité reste ouverte jusqu’au retrait de tous les apporteurs.',
  ),
  invalidMarketLimits: pair('Invalid market limits.', 'Limites de marché invalides.'),
  ownerDebitPlanetaryStock: pair(
    'Only the owner can debit planetary stock.',
    'Seul le propriétaire peut débiter le stock planétaire.',
  ),
  noActivePoolSlot: pair(
    'There is no active pool in this slot.',
    'Aucune réserve de liquidité active à cet emplacement.',
  ),
  pairChangedCheckCurrentReserves: pair(
    'This pair has changed. Check the current reserves.',
    'Cette paire a changé. Vérifiez les réserves actuelles.',
  ),
  noProviderRecordPool: pair(
    'No provider record for this pool.',
    'Aucun apporteur enregistré pour cette réserve de liquidité.',
  ),
  enterPositiveDeposit: pair('Enter a positive deposit.', 'Saisissez un dépôt positif.'),
  matchingDepositIncreasedReviewCurrent: pair(
    'The matching deposit has increased. Review the current price.',
    'La contrepartie requise a augmenté. Vérifiez le cours actuel.',
  ),
  matchingDepositOutsidePermittedRange: pair(
    'The matching deposit is outside the permitted range.',
    'La contrepartie requise sort des limites autorisées.',
  ),
  ownerNotOpenedPool: pair(
    'The owner has not opened this pool to you.',
    'Le propriétaire ne vous a pas ouvert cette réserve de liquidité.',
  ),
  noLiquidityNamePool: pair(
    'There is no liquidity in your name in this pool.',
    'Vous n’avez aucune liquidité à votre nom dans cette réserve.',
  ),
  chooseWithdrawalUp100: pair(
    'Choose a withdrawal up to 100%.',
    'Choisissez un retrait de 100 % au maximum.',
  ),
  projectedWithdrawalChangedCheckCurrent: pair(
    'Your projected withdrawal has changed. Check the current reserves.',
    'Le retrait prévu a changé. Vérifiez les réserves actuelles.',
  ),
  poolSharesStillHeld: pair(
    'The pool cannot close while other shares remain.',
    'Impossible de fermer la réserve tant que d’autres détiennent des parts.',
  ),
  changeBelowPoolPrecision: pair(
    'This change is below the pool precision.',
    'Cette variation est inférieure à la précision de la réserve.',
  ),
  missingPoolOwner: pair(
    'A pool without a known provider cannot be destroyed.',
    'Impossible de détruire une réserve dont l’apporteur est inconnu.',
  ),
  noActiveMarketPairSlot: pair(
    'No active market pair in this slot.',
    'Aucune paire de marché active à cet emplacement.',
  ),
  checkWhetherSlotHoldsFixed: pair(
    'Check whether this slot holds a fixed price or an AMM pool.',
    'Vérifiez si cet emplacement propose un prix fixe ou une réserve AMM.',
  ),
  pairRestrictedCustomerList: pair(
    'This pair has a restricted customer list.',
    'Cette paire est réservée à une liste de clients.',
  ),
  orderExceedsRemainingDailyLimit: pair(
    'This order exceeds the remaining daily limit.',
    'Cet ordre dépasse le plafond journalier restant.',
  ),
  orderExceedsRemainingDailyLimitSlot: pair(
    'This order exceeds the remaining daily limit for this slot.',
    'Cet ordre dépasse le plafond journalier restant de cet emplacement.',
  ),
  orderExceedsLifetimeLimit: pair(
    'This order exceeds the lifetime limit.',
    'Cet ordre dépasse la limite cumulée.',
  ),
  chooseValidInputResource: pair(
    'Choose a valid input resource.',
    'Choisissez une ressource d’entrée valide.',
  ),
  marketCannotCoverOutput: pair(
    'The market cannot cover that output.',
    'Le marché ne peut fournir la quantité demandée.',
  ),
  pairCannotSettleOrder: pair(
    'This pair cannot settle that order.',
    'Cette paire ne peut honorer cet ordre.',
  ),
  chooseLargerOrder: pair('Choose a larger order.', 'Choisissez un ordre plus important.'),
  poolChangedReviewCurrentReserves: pair(
    'The pool changed. Review the current reserves.',
    'La réserve de liquidité a changé. Vérifiez les réserves actuelles.',
  ),
  unknownMarket: pair('Unknown market.', 'Marché inconnu.'),
  choosePositiveOrderSize: pair(
    'Choose a positive order size.',
    'Choisissez une quantité positive pour l’ordre.',
  ),
  chooseTwoDifferentResources: pair(
    'Choose two different resources.',
    'Choisissez deux ressources différentes.',
  ),
  noExecutableRoutePort: pair('No executable route at this port.', 'Aucun circuit réalisable dans ce port.'),
  noViableTradeRoute: pair(
    'No route can fill this order. Try a different pair or amount.',
    'Aucun circuit ne peut servir cet ordre. Essayez une autre paire ou quantité.',
  ),
  priceChangedReviewNewQuote: pair(
    'The price changed. Review the new quote before trading.',
    'Le cours a changé. Vérifiez la nouvelle cotation avant l’échange.',
  ),
  chooseValidCustomerVolumeLimits: pair(
    'Choose valid customer and volume limits.',
    'Choisissez des limites valides de clientèle et de volume.',
  ),
  poolStaysOpenUntilEveryProvider: pair(
    'A pool stays open until every provider withdraws.',
    'La réserve de liquidité reste ouverte jusqu’au retrait de tous les apporteurs.',
  ),
  dockPortSeeAvailablePairs: pair(
    'Dock at this port to see the available pairs.',
    'Mettez-vous à quai dans ce port pour voir les paires disponibles.',
  ),
  liquidityPoolsBeyondWorld: beyond(pair(
    'Liquidity pools require a market L2+.',
    'Les réserves de liquidité exigent un marché de niveau 2 ou plus.',
  )),
  liquidityPoolsRequireMarketL2: pair(
    'Liquidity pools require a market L2+.',
    'Les réserves de liquidité exigent un marché de niveau 2 ou plus.',
  ),
  ammPoolOccupiesSlotWithdraw: pair(
    'An AMM pool occupies this slot. Withdraw the liquidity first.',
    'Une réserve AMM occupe cet emplacement. Retirez d’abord la liquidité.',
  ),
  closeFixedPairOpeningPool: pair(
    'Close the fixed pair before opening a pool.',
    'Fermez la paire à prix fixe avant d’ouvrir une réserve de liquidité.',
  ),
  hospitalityRequiresFullyMercantileGovernment: pair(
    'Hospitality requires a fully Mercantile government.',
    'L’accueil exige un gouvernement entièrement marchand.',
  ),
  offerEachHospitalityResourceOnce: pair(
    'Offer each hospitality resource once.',
    'Proposez chaque ressource d’accueil une seule fois.',
  ),
  cannotRequestHospitalityHere: pair(
    'You cannot request hospitality here.',
    'Vous ne pouvez pas demander l’accueil ici.',
  ),
  choosePositiveAmount: pair('Choose a positive amount.', 'Choisissez une quantité positive.'),
  worldNoHost: pair('This world has no host.', 'Ce monde n’a pas d’hôte.'),
  offerClosed: pair('That offer has closed.', 'Cette offre est close.'),
  reviewPriceFillingReservoir: pair(
    'Review the price before filling a reservoir.',
    'Vérifiez le prix avant de remplir un réservoir.',
  ),
  hostChangedPriceOrPair: pair(
    'The host has changed the price or pair. Review this offer again.',
    'L’hôte a modifié le prix ou la paire. Vérifiez à nouveau cette offre.',
  ),
  remainingStockReservedByHost: pair(
    'The remaining stock is reserved by the host.',
    'Le stock restant est réservé par l’hôte.',
  ),
  supplyTypeChanged: pair('Supply type changed.', 'Le type de ravitaillement a changé.'),
};
