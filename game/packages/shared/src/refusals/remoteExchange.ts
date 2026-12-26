/** @spec docs/BACKLOG.md#O1-51 | docs/DAT.md §14.76 | docs/DESIGN_SYSTEM_APP.md §14.85 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O1-41 | docs/OVERHAUL.md §O1.41 | docs/DAT.md §14.33 | docs/DESIGN_SYSTEM_APP.md §14.55 | docs/MANUAL_PLAN.md §10.33 */
import { pair } from './facts.js';

export const remoteExchange = {
  useLocalCollectionExchange: pair(
    'Use local collection at this exchange.',
    'Retirez la marchandise sur place à cette Bourse.',
  ),
  selectOwnedWorld: pair('Select one of your worlds.', 'Sélectionnez l’un de vos mondes.'),
  noUnpledgedTitleAvailableSite: pair(
    'There is no unpledged title available on site.',
    'Aucun titre libre de tout engagement sur place.',
  ),
  noShipment: pair('No such shipment.', 'Expédition introuvable.'),
  shipmentAlreadyLeft: pair('This shipment has already left.', 'Cette expédition est déjà partie.'),
  shipmentJustLeftCheckManifest: pair(
    'This shipment has just left. Check the manifest again.',
    'Cette expédition vient de partir. Consultez à nouveau le manifeste.',
  ),
  withdrawCurrentOfferFirst: pair('Withdraw the current offer first.', 'Retirez d’abord l’offre actuelle.'),
  chooseDepotOwn: pair('Choose a depot you own.', 'Choisissez l’un de vos dépôts.'),
  rewardExceedsAvailableExchangeShare: pair(
    'The reward exceeds the available exchange share or protected stores.',
    'La récompense dépasse la part disponible en Bourse ou les réserves protégées.',
  ),
  tripNoCarrierOffer: pair('This trip has no carrier offer.', 'Aucune offre de transport pour ce trajet.'),
  chooseOneAvailableVessels: pair(
    'Choose one of your available vessels.',
    'Choisissez l’un de vos vaisseaux disponibles.',
  ),
  chooseVesselFreeContainers: pair(
    'Choose a vessel with free containers.',
    'Choisissez un vaisseau avec des conteneurs libres.',
  ),
  loadEnoughEarnLeastOne: pair(
    'Load enough to earn at least one milli-tonne of this reward.',
    'Chargez assez de fret pour obtenir au moins un millième de tonne de cette récompense.',
  ),
  selectedVesselNoLoadingMandate: pair(
    'The selected vessel has no loading mandate.',
    'Le vaisseau sélectionné n’a aucun mandat de chargement.',
  ),
  selectCrewedIndependentVessel: pair(
    'Select a crewed, independent vessel.',
    'Sélectionnez un vaisseau autonome avec équipage.',
  ),
  checkRemainingShipmentFreeContainers: pair(
    'Check the remaining shipment and free containers.',
    'Vérifiez le reste de l’expédition et les conteneurs libres.',
  ),
  loadShipmentFirst: pair('Load this shipment first.', 'Chargez d’abord cette expédition.'),
  noOption: pair('No such option.', 'Option introuvable.'),
  transferUnavailable: pair('Transfer unavailable.', 'Transfert indisponible.'),
  currentOwnerManagePlace: pair(
    'Only the current owner can manage this place.',
    'Seul le propriétaire actuel peut gérer cette place.',
  ),
  merchantGovernHereOpenExchange: pair(
    'A Merchant must govern here to open the exchange.',
    'Un Marchand doit gouverner ici pour ouvrir la Bourse.',
  ),
  doNotControlDepot: pair('You do not control this depot.', 'Vous ne contrôlez pas ce dépôt.'),
  chooseShareWithinPermittedDepot: pair(
    'Choose a share within the permitted depot range.',
    'Choisissez une part dans les limites autorisées du dépôt.',
  ),
  noOpenOrder: pair('No such open order.', 'Ordre ouvert introuvable.'),
  exchangeBusyRetryDeparture: pair(
    'Exchange busy. Retry departure.',
    'Bourse occupée. Renouvelez la demande de départ.',
  ),
  unknownExchange: pair('Unknown exchange.', 'Place inconnue.'),
  selectCanonicalPair: pair('Select a canonical pair.', 'Sélectionnez une paire de référence.'),
  chooseTwoDifferentExchangeResources: pair(
    'Choose two different exchange resources.',
    'Choisissez deux ressources différentes cotées en Bourse.',
  ),
  noVessel: pair('No such vessel.', 'Vaisseau introuvable.'),
  chooseExchangeResource: pair('Choose an exchange resource.', 'Choisissez une ressource cotée en Bourse.'),
  exchangeChangedCheckLatestReceipt: pair(
    'This exchange has changed. Check the latest receipt.',
    'Cette place a changé. Vérifiez le dernier reçu.',
  ),
};
