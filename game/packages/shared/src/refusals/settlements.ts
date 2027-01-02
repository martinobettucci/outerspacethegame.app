/** @spec docs/BACKLOG.md#O5-51 | docs/DAT.md §14.229 */
/** @spec docs/BACKLOG.md#O2-57 | docs/GAME_BOOK.md §10 | docs/DESIGN_GUIDE.md §§3.2-v2, 4.4 | docs/DAT.md §14.205 */
/** @spec docs/BACKLOG.md#O5-44 | docs/DESIGN_GUIDE.md §3.2-v2 n | docs/DAT.md §14.191 */
/** @spec docs/BACKLOG.md#O5-40 | docs/DESIGN_GUIDE.md §6.4 | docs/DAT.md §14.183 */
/** @spec docs/BACKLOG.md#O5-35 | docs/BACKLOG.md#O5-37 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.154 */
/** @spec docs/BACKLOG.md#O5-34 | docs/DAT.md §14.153 | docs/DESIGN_SYSTEM_APP.md §14.157 | docs/MANUAL_PLAN.md §10.134 */
/** @spec docs/BACKLOG.md#O5-33 | docs/DESIGN_GUIDE.md §3.2-v2 n | docs/DAT.md §14.98 */
/** @spec docs/BACKLOG.md#O2-51 | docs/DESIGN_GUIDE.md §4.3 | docs/DAT.md §14.155 */
/** @spec docs/BACKLOG.md#O5-30 | docs/BACKLOG.md#O5-31 | docs/DESIGN_GUIDE.md §§6.1–6.3 */
/** @spec docs/BACKLOG.md#O2-39 | docs/GAME_BOOK.md §10/§12 | docs/DESIGN_GUIDE.md §3.2-v2/§4.2 | docs/DAT.md §14.98 | docs/SCHEMA.md §120 */
/** @spec docs/BACKLOG.md#O5-21 | docs/ARTIFICIAL_WORLDS.md §2/§3 */
/** @spec docs/BACKLOG.md#O1-71 | docs/GAME_BOOK.md §10 | docs/DESIGN_SYSTEM_APP.md §14.98 | docs/MANUAL_PLAN.md §10.80 */
/** @spec docs/BACKLOG.md#O1-51 | docs/DAT.md §14.76 | docs/DESIGN_SYSTEM_APP.md §14.85 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O2-37 | docs/GAME_BOOK.md §19 | docs/DESIGN_GUIDE.md §3.2/4.2/12 | docs/FLIGHT.md §5 | docs/SCHEMA.md §108 | docs/DAT.md §14.88 */
/** @spec docs/BACKLOG.md#O1-41 | docs/OVERHAUL.md §O1.41 | docs/DAT.md §14.33 | docs/DESIGN_SYSTEM_APP.md §14.55 | docs/MANUAL_PLAN.md §10.33 */
import { label, pair, word } from './facts.js';
import { GENERIC_MINE } from '../genericMine.js';
import { peopleUnit } from '../people.js';

const mineEn = word(GENERIC_MINE.recipe);
const mineFr = label(GENERIC_MINE.recipe);

export const settlements = {
  planetNotYours: pair('You do not own this planet.', 'Cette planète ne vous appartient pas.'),
  planetNotFound: pair('Planet not found.', 'Planète introuvable.'),
  chooseOwnedWorld: pair('Choose a world you own.', 'Choisissez l’un de vos mondes.'),
  unsupportedCharterReviewPriceBoard: pair(
    'Unsupported charter. Review the price board.',
    'Charte non prise en charge. Consultez les tarifs.',
  ),
  noSafePlacementOrderWhole: pair(
    'No safe placement for this order. The whole order is still unpaid.',
    'Aucun emplacement sûr pour cette commande. Aucun paiement n’a été prélevé.',
  ),
  noWorldAvailableAsCentre: pair(
    'No world available as the centre of your survey.',
    'Aucun monde disponible pour centrer la prospection.',
  ),
  termsChangedRetrieveDocketReview: pair(
    'The terms changed. Retrieve your docket and review it again.',
    'Les conditions ont changé. Récupérez votre dossier et vérifiez-le à nouveau.',
  ),
  openSurveyAwaitsDecisionRefresh: pair(
    'An open survey awaits your decision. Refresh the counter.',
    'Une prospection en cours attend votre décision. Actualisez le guichet.',
  ),
  noLocalDocket: pair('No such local docket.', 'Dossier local introuvable.'),
  docketAlreadyClosed: pair('This docket has already closed.', 'Ce dossier est déjà clos.'),
  cannotAuthoriseOrder: pair('Cannot authorise this order.', 'Impossible d’autoriser cette commande.'),
  insufficientStoredColonizersBringCompleted: pair(
    'Insufficient stored colonizers. Bring completed modules to this planet.',
    'Modules de colonisation en réserve insuffisants. Apportez des modules terminés sur cette planète.',
  ),
  worldCannotGainAnotherQuality: pair(
    'This world cannot gain another quality grade.',
    'Ce monde ne peut plus gagner de grade de qualité.',
  ),
  reviewCurrentBalanceChooseValid: pair(
    'Review the current balance and choose a valid contribution.',
    'Vérifiez le solde actuel et choisissez une contribution valide.',
  ),
  settleWorldChangingAtmosphere: pair(
    'Settle this world before changing its atmosphere.',
    'Colonisez ce monde avant de modifier son atmosphère.',
  ),
  startingGradeChangedReviewProject: pair(
    'The starting grade changed. Review the project again.',
    'Le grade initial a changé. Vérifiez à nouveau le projet.',
  ),
  civicGovernmentRequiredBeginCycle: pair(
    'A Civic government is required to begin the cycle.',
    'Un gouvernement civique est nécessaire pour lancer le cycle.',
  ),
  terraformerNotWorld: pair(
    'This terraformer is not on this world.',
    'Ce terraformeur n’est pas sur ce monde.',
  ),
  environmentalProtocolBeFunded: pair(
    'The environmental protocol must be funded.',
    'Financez le protocole environnemental.',
  ),
  activeIdleTerraformerRequired: pair(
    'An active, idle terraformer is required.',
    'Un terraformeur actif et disponible est nécessaire.',
  ),
  dockShipTransferringSettlers: pair(
    'Dock the ship before transferring settlers.',
    'Mettez le vaisseau à quai avant de transférer des colons.',
  ),
  doNotOwnWorld: pair('You do not own this world.', 'Ce monde ne vous appartient pas.'),
  enterZeroOrMoreSettlers: pair(
    'Enter zero or more settlers in each age group. Use whole numbers.',
    'Indiquez un nombre entier positif ou nul de colons dans chaque tranche d’âge.',
  ),
  selectLeastOneSettlerTransfer: pair(
    `Select at least ${peopleUnit('1')} settlers to transfer.`,
    `Sélectionnez au moins ${peopleUnit('1')} colons à transférer.`,
  ),
  civilShipsCarrySettlers: pair(
    'Only Civil ships can carry settlers.',
    'Seuls les vaisseaux civils transportent des colons.',
  ),
  needActiveSpaceportHereTransfer: pair(
    'You need an active spaceport here to transfer settlers.',
    'Un spatioport actif est nécessaire ici pour transférer des colons.',
  ),
  settlersAnotherWorldAreAboard: pair(
    'Settlers from another world are aboard. Have them disembark first.',
    'Des colons d’un autre monde sont à bord. Débarquez-les d’abord.',
  ),
  chassisWorkshop: pair(
    'Forged are built in a workshop. Build one here first.',
    'Les Forgés sont construits dans un atelier. Construisez-en un ici d’abord.',
  ),
  chassisRecycleWorkshop: pair(
    'Forged are recycled in a workshop. Build one here first.',
    'Les Forgés sont recyclés dans un atelier. Construisez-en un ici d’abord.',
  ),
  chassisNoneToRecycle: pair(
    'No Forged can be recycled here. A world keeps its last inhabitant.',
    'Aucun Forgé à recycler ici. Un monde garde son dernier habitant.',
  ),
  tooFewOfPeople: pair(
    'Too few people of one of the peoples in an age group. Review who travels.',
    'Trop peu de personnes de l’un des peuples dans une tranche d’âge. Revoyez qui voyage.',
  ),
  tooFewResidentsLeastOne: pair(
    'Too few residents in at least one age group. Check the manifest.',
    'Une tranche d’âge au moins manque d’habitants. Vérifiez le manifeste.',
  ),
  reviewPopulationConfirmWhetherAbandon: pair(
    'Review the population and confirm whether to abandon this world.',
    'Vérifiez la population et confirmez votre décision d’abandonner ou de conserver ce monde.',
  ),
  resolveAllCustodyReceiptsPlanet: pair(
    'Resolve all custody receipts on this planet before leaving.',
    'Réglez tous les reçus de dépôt sur cette planète avant de partir.',
  ),
  tooFewSettlersAboardOne: pair(
    'Too few settlers aboard in one or more age groups. Check the manifest.',
    'Une ou plusieurs tranches d’âge manquent de colons à bord. Vérifiez le manifeste.',
  ),
  hoverOverWorldWantColonize: pair(
    'Hover over the world you want to colonize.',
    'Survolez le monde à coloniser.',
  ),
  useCivilMOrL: pair(
    'Use a Civil M or L ship to found a colony.',
    'Utilisez un vaisseau civil M ou L pour fonder une colonie.',
  ),
  loadColonizerIntoHoldSpaceport: pair(
    'Load a colonizer into the hold at a spaceport. Your first one is free.',
    'Dans un spatioport, chargez un module de colonisation en soute. Le premier est offert.',
  ),
  deliverSealedFreightFoundingColony: pair(
    'Deliver the sealed freight before founding a colony.',
    'Livrez le fret scellé avant de fonder une colonie.',
  ),
  checkNumberSeatsAgeGroups: pair(
    'Check the number of seats and age groups before founding a colony.',
    'Vérifiez le nombre de places et les tranches d’âge avant de fonder une colonie.',
  ),
  assignFullCrewFoundingColony: pair(
    'Assign a full crew before founding a colony.',
    'Affectez un équipage complet avant de fonder une colonie.',
  ),
  finishCurrentOperationFoundingColony: pair(
    'Finish the current operation before founding a colony.',
    'Terminez l’opération en cours avant de fonder une colonie.',
  ),
  worldNotFound: pair('World not found.', 'Monde introuvable.'),
  foundingAccountResettleProtectedWorld: pair(
    'Only the founding account can resettle this protected world.',
    'Seul le compte fondateur peut recoloniser ce monde protégé.',
  ),
  worldWasAnnihilatedNeverBe: pair(
    'This world was annihilated and can never be settled again.',
    'Ce monde a été anéanti. Aucune nouvelle colonie n’y est possible.',
  ),
  poisonWorldsCannotSupportColony: pair(
    'Poison worlds cannot support a colony.',
    'Les mondes toxiques ne peuvent accueillir de colonie.',
  ),
  chooseUnclaimedPlanetColonize: pair(
    'Choose an unclaimed planet to colonize.',
    'Choisissez une planète sans propriétaire à coloniser.',
  ),
  colonyAlreadyBeingEstablishedHere: pair(
    'A colony is already being established here.',
    'Une colonie est déjà en cours de fondation ici.',
  ),
  passengersCrewOrBerthChanged: pair(
    'The passengers, crew or berth have changed. Check all manifests.',
    'Les passagers, l’équipage ou le poste à quai ont changé. Vérifiez tous les manifestes.',
  ),
  noHolding: pair('No such holding.', 'Bien introuvable.'),
  noFoundingPartyLandHolding: pair(
    'No founding party can land on this holding.',
    'Aucune équipe de fondation ne peut se poser sur ce bien.',
  ),
  withdrawListedTitleSettling: pair(
    'Withdraw the listed title before settling it.',
    'Retirez le titre de la vente avant de coloniser ce monde.',
  ),
  stopAutomaticInstructionsAboardTransports: pair(
    'Stop any automatic instructions aboard the transports first.',
    'Arrêtez d’abord les instructions automatiques à bord des transports.',
  ),
  tradeShares: pair('Set whole trade shares totalling 100%.', 'Visez des parts entières pour un total de 100 %.'),
  checkPassengerTotal: pair('Check the passenger total.', 'Vérifiez le nombre total de passagers.'),
  foundingSiteChanged: pair('The founding site has changed.', 'Le site de fondation a changé.'),
  smallWorldsNoGovernorSeats: pair(
    'Small worlds have no governor seats.',
    'Les petits mondes n’ont pas de siège de gouverneur.',
  ),
  characterNotFound: pair('Character not found.', 'Personnage introuvable.'),
  chooseCharacterRoster: pair(
    'Choose a character from your roster.',
    'Choisissez un personnage de votre effectif.',
  ),
  characterAlreadyAssignedChooseSomeone: pair(
    'This character is already assigned. Choose someone else from your roster.',
    'Ce personnage est déjà affecté. Choisissez un autre membre de votre effectif.',
  ),
  chooseRareEpicOrLegendary: pair(
    'Choose a rare, epic or legendary character as governor.',
    'Choisissez un personnage rare, épique ou légendaire comme gouverneur.',
  ),
  selectCandidatePreviewGovernanceMask: pair(
    'Select a candidate to preview the governance mask.',
    'Sélectionnez un candidat pour voir les fonctions de gouvernement disponibles.',
  ),
  candidateNotFound: pair('Candidate not found.', 'Candidat introuvable.'),
  candidateAlreadyAssignedChooseAnother: pair(
    'This candidate is already assigned. Choose another.',
    'Ce personnage est déjà affecté. Choisissez-en un autre.',
  ),
  livingArtificialWorldRequired: pair(
    'A living artificial world is required.',
    'Un monde artificiel en activité est nécessaire.',
  ),
  reviewDeparturePointRangeFuel: pair(
    'Review the departure point, range and fuel requirement.',
    'Vérifiez le point de départ, la portée et le carburant nécessaire.',
  ),
  courseAlreadyProgress: pair('A course is already in progress.', 'Un trajet est déjà en cours.'),
  resolveBattleOrOccupationMoving: pair(
    'Resolve the battle or occupation before moving.',
    'Réglez le combat ou l’occupation avant de vous déplacer.',
  ),
  insufficientOrbitalClearanceSelectAnother: pair(
    'Insufficient orbital clearance. Select another coordinate.',
    'Dégagement orbital insuffisant. Choisissez d’autres coordonnées.',
  ),
  noWorkersReportYard: pair(
    'No workers can report to the yard.',
    'Aucun ouvrier ne peut rejoindre le chantier.',
  ),
  activateLicensedOrbitalYardHere: pair(
    'Activate a licensed orbital yard here.',
    'Activez ici un chantier orbital agréé.',
  ),
  industrialistCouncilRequiredBuildHabitat: pair(
    'An Industrialist council is required to build a habitat.',
    'Un conseil industriel est nécessaire pour construire un habitat.',
  ),
  reviewCurrentHullRemainingBalance: pair(
    'Review the current hull, its remaining balance and the delivery.',
    'Vérifiez la coque actuelle, le solde restant et la livraison.',
  ),
  use132PrintableCharacters: pair(
    'Use 1–32 printable characters for this name.',
    'Utilisez de 1 à 32 caractères imprimables pour ce nom.',
  ),
  choosePlaceAwayFromYard: pair(
    'Choose a place inside the galaxy, at least 1 pc from this world.',
    'Choisissez un endroit dans la galaxie, à 1 pc au moins de ce monde.',
  ),
  /** One answer for a place that is not seen and for an obstacle the captain cannot see. */
  surveyPlaceFirst: pair('Survey this place first.', 'Explorez d’abord cet endroit.'),
  hullNotReadyDeploy: pair(
    'This hull is not ready to deploy.',
    'Cette coque n’est pas prête au déploiement.',
  ),
  yardNoLongerAvailable: pair('The yard is no longer available.', 'Le chantier n’est plus disponible.'),
  populationChangedCheckPassengerList: pair(
    'The population has changed. Check the passenger list again.',
    'La population a changé. Vérifiez à nouveau la liste des passagers.',
  ),
  firstDisembarkFoundingResidentsAboard: pair(
    'First disembark the founding residents aboard a Civil transport.',
    'Débarquez d’abord les habitants fondateurs à bord d’un transport civil.',
  ),
  selectFundingProject: pair('Select a funding project.', 'Sélectionnez un projet à financer.'),
  technologyMissingPlanetTechDna: pair(
    "This technology is missing from this planet's tech DNA.",
    'Cette technologie ne figure pas dans l’ADN technologique de cette planète.',
  ),
  technologyAlreadyUnlocked: pair(
    'This technology is already unlocked.',
    'Cette technologie est déjà débloquée.',
  ),
  planetGovernanceMaskBlocksTechnology: pair(
    "This planet's governance mask blocks that technology.",
    'Le gouvernement de cette planète interdit cette technologie.',
  ),
  turbineNeedsWind: pair(
    'This world has no weather. Without wind, a turbine cannot turn.',
    'Ce monde n’a pas de météo. Sans vent, une éolienne ne peut pas tourner.',
  ),
  /** @spec docs/BACKLOG.md#O5-40 | docs/DESIGN_GUIDE.md §6.4 */
  artificialLandNotHere: pair(
    'Poison worlds and artificial worlds cannot have artificial land.',
    'Les mondes toxiques et les mondes artificiels ne peuvent pas avoir de terre artificielle.',
  ),
  buildingNeedsNaturalGround: pair(
    'This building needs natural ground. Choose a plot of the main land.',
    'Ce bâtiment a besoin d’un sol naturel. Choisissez une parcelle de la terre principale.',
  ),
  onlyOnArtificialLand: pair(
    "The tech DNA of this world lacks this design. Build it on a plot of artificial land.",
    'L’ADN technologique de ce monde n’a pas ce modèle. Construisez-le sur une parcelle de terre artificielle.',
  ),
  designNeverBuiltHere: pair(
    'The tech DNA of this world lacks this design, and it needs natural ground. It cannot be built here.',
    'L’ADN technologique de ce monde n’a pas ce modèle, et il lui faut un sol naturel. Il ne peut pas être construit ici.',
  ),
  landPlotInUse: pair(
    'A building stands on the last plot of the artificial land. Dismantle it first.',
    'Un bâtiment occupe la dernière parcelle de la terre artificielle. Démontez-le d’abord.',
  ),
  landUnderWorks: pair(
    'Works are under way on the artificial land. Finish them or abandon them first.',
    'Des travaux sont en cours sur la terre artificielle. Terminez-les ou abandonnez-les d’abord.',
  ),
  plotWithoutPower: pair(
    'This plot has no power. Bring fuel cells to this world first.',
    'Cette parcelle n’a pas d’énergie. Apportez d’abord des piles à combustible sur ce monde.',
  ),
  landRunsAlone: pair(
    'Artificial land runs on its own while it has fuel cells.',
    'La terre artificielle fonctionne seule tant qu’elle a des piles à combustible.',
  ),
  schemaTeachesNothing: pair(
    'This plan teaches nothing new here. You keep it.',
    'Ce plan n’apprend rien de nouveau ici. Vous le gardez.',
  ),
  automaticGenerator: pair(
    'This building runs on its own. You can stop it or start it again.',
    'Ce bâtiment fonctionne seul. Vous pouvez l’arrêter ou le remettre en marche.',
  ),
  buildingDoesNotUseRecipe: pair(
    'This building does not use a recipe.',
    'Ce bâtiment n’utilise pas de recette.',
  ),
  chooseSingleRecipeFacilityBuilding: pair(
    'Choose a single recipe for this facility before building it.',
    'Choisissez une seule recette pour cette installation avant de la construire.',
  ),
  genericMineOnly: pair('Only a mine can be converted.', 'Seule une mine peut être transformée.'),
  genericMineLevel: pair('The mine must be at level 3.', 'La mine doit être au niveau 3.'),
  genericMineRuined: pair('Restore the mine before converting it.', 'Remettez la mine en état avant de la transformer.'),
  mineCrewReserved: pair(
    'The mine keeps its crew until the conversion ends.',
    'La mine garde son équipe jusqu’à la fin de la transformation.',
  ),
  autonomousMine: pair(
    'You cannot assign a crew to the ' + mineEn + '.',
    'Vous ne pouvez pas affecter d’équipe à la ' + mineFr + '.',
  ),
  alreadyGenericMine: pair(
    'The ' + mineEn + ' cannot change what it produces.',
    'La ' + mineFr + ' ne peut pas changer de production.',
  ),
  genericMineTaken: pair(
    'This planet already has an ' + mineEn + ' or is building one.',
    'Cette planète possède déjà une ' + mineFr + ' ou en construit une.',
  ),
  noDepositsOrTraceExtraction: pair(
    'No deposits or trace extraction on an artificial world.',
    'Les mondes artificiels n’ont ni gisements ni extraction de traces.',
  ),
  minesCrystalExtractorsExtractResources: pair(
    'Only mines and crystal extractors can extract resources.',
    'Seuls les mines et les extracteurs de cristaux peuvent extraire des ressources.',
  ),
  chooseBasicResourceMine: pair(
    'Choose a basic resource for the mine.',
    'Choisissez une ressource de base pour la mine.',
  ),
  chooseCrystalCrystalExtractor: pair(
    'Choose a crystal for the crystal extractor.',
    'Choisissez un cristal pour l’extracteur de cristaux.',
  ),
  noDepositCrystalHereCrystals: pair(
    'No deposit of this crystal here. Crystals cannot be mined in trace amounts.',
    'Aucun gisement de ce cristal ici. Les cristaux ne s’extraient pas à l’état de traces.',
  ),
  depositAlreadyExtractorChooseAnother: pair(
    'This deposit already has an extractor. Choose another deposit.',
    'Ce gisement dispose déjà d’un extracteur. Choisissez-en un autre.',
  ),
  poisonWorldsNoBuildableTiles: pair(
    'Poison worlds have no buildable tiles.',
    'Les mondes toxiques n’ont aucune case constructible.',
  ),
  unlockConstructionCardPlanetFirst: pair(
    'Unlock this construction card on this planet first.',
    'Débloquez d’abord cette carte de construction sur cette planète.',
  ),
  planetGovernanceMaskBlocksBuilding: pair(
    "This planet's governance mask blocks this building.",
    'Le gouvernement de cette planète interdit ce bâtiment.',
  ),
  chooseValidTilePlanet: pair(
    'Choose a valid tile on this planet.',
    'Choisissez une case valide sur cette planète.',
  ),
  tileOccupiedChooseFreeTile: pair(
    'This tile is occupied. Choose a free tile.',
    'Cette case est occupée. Choisissez une case libre.',
  ),
  buildInfrastructureWithoutSelectingTile: pair(
    'Build this infrastructure without selecting a tile.',
    'Construisez cette infrastructure sans sélectionner de case.',
  ),
  repairsAreProgress: pair('Repairs are in progress.', 'Réparations en cours.'),
  postNeedsWorkingSite: pair('Choose a finished building in working order.', 'Choisissez un bâtiment achevé et en état de marche.'),
  noBuildingPost: pair('This building has no post.', 'Ce bâtiment n’a pas de poste.'),
  postTaken: pair('Someone already runs this building.', 'Une personne dirige déjà ce bâtiment.'),
  postRoleRefused: pair('Choose one of the roles listed for this post.', 'Choisissez l’un des métiers indiqués pour ce poste.'),
  postChanged: pair('The post has changed. Review the demolition again.', 'Le poste a changé. Vérifiez à nouveau la démolition.'),
  buildingNotFound: pair('Building not found.', 'Bâtiment introuvable.'),
  productionBuildingsShipyardsBeRetooled: pair(
    'Only production buildings and shipyards can be retooled.',
    'Seuls les bâtiments de production et les chantiers navals peuvent changer d’outillage.',
  ),
  waitUntilBuildingActiveRetooling: pair(
    'Wait until this building is active before retooling it.',
    'Attendez que ce bâtiment soit actif avant de changer son outillage.',
  ),
  farmLinesOnly: pair(
    'Only a farm works several lines.',
    'Seule une ferme travaille sur plusieurs lignes.',
  ),
  farmLineMissing: pair(
    'This farm has no such line. Choose one of its lines.',
    'Cette ferme n’a pas cette ligne. Choisissez une de ses lignes.',
  ),
  farmLineRefitting: pair(
    'This line is being refitted. Wait until it is ready.',
    'Cette ligne change d’outillage. Attendez qu’elle soit prête.',
  ),
  farmLineSame: pair(
    'This line already makes this food.',
    'Cette ligne produit déjà cette nourriture.',
  ),
  farmLineTwice: pair(
    'Another line of this farm already makes this food. Choose a different one.',
    'Une autre ligne de cette ferme produit déjà cette nourriture. Choisissez-en une autre.',
  ),
  buildingAlreadyUsesRecipe: pair(
    'This building already uses that recipe.',
    'Ce bâtiment utilise déjà cette recette.',
  ),
  chooseColdHotOrGas: pair(
    'Choose cold, hot or gas engine tooling for the shipyard.',
    'Choisissez l’outillage du chantier pour moteurs froids, chauds ou à gaz.',
  ),
  setLandingPolicySpaceport: pair(
    'Set the landing policy at a spaceport.',
    'Réglez les conditions d’atterrissage dans un spatioport.',
  ),
  chooseValidLandingPolicy: pair(
    'Choose a valid landing policy.',
    'Choisissez des conditions d’atterrissage valides.',
  ),
  setStorageVisibilityWarehouse: pair(
    'Set storage visibility at a warehouse.',
    'Réglez la visibilité du stockage dans un entrepôt.',
  ),
  choosePrivateOrPublicWarehouse: pair(
    'Choose Private or Public for warehouse visibility.',
    'Choisissez Privé ou Public pour la visibilité de l’entrepôt.',
  ),
  setVisitorStayLimitSpaceport: pair(
    'Set the visitor stay limit at a spaceport.',
    'Fixez la durée maximale de séjour des visiteurs dans un spatioport.',
  ),
  reserveDocksSpaceport: pair('Reserve docks at a spaceport.', 'Réservez des quais dans un spatioport.'),
  useWholeNumbersSetWorkers: pair(
    'Use whole numbers. Set workers to zero or more and production to 0–100%.',
    'Utilisez des nombres entiers. Réglez l’effectif à zéro ou plus et la production de 0 à 100 %.',
  ),
  waitUntilBuildingActiveUpgrading: pair(
    'Wait until this building is active before upgrading it.',
    'Attendez que ce bâtiment soit actif avant de l’améliorer.',
  ),
  buildingAlreadyMaximumLevel3: pair(
    'This building is already at the maximum level (3).',
    'Ce bâtiment est déjà au niveau maximal (3).',
  ),
  /** @spec docs/BACKLOG.md#O5-28 */
  worksSuspended: pair('Resume these works before sending workers.', 'Reprenez les travaux avant d’envoyer des ouvriers.'),
  constructionOnly: pair('Choose a construction, a level or a retool.', 'Choisissez une construction, une montée de niveau ou un réoutillage.'),
  // @spec docs/BACKLOG.md#O5-45 | docs/DESIGN_GUIDE.md §6.5
  burnSmelterAtWork: pair('Choose a smelter of this world that is at work.', 'Choisissez une fonderie de ce monde en service.'),
  burnSmelterBusy: pair('This smelter is already burning. Stop it first.', 'Cette fonderie brûle déjà. Arrêtez-la d’abord.'),
  burnOtherFuel: pair('Choose a star fuel other than what you burn.', 'Choisissez un autre carburant d’étoile que celui que vous brûlez.'),
  burnTooMuch: pair('The store does not hold that much above what your people keep.', 'Le stock n’en contient pas autant au-delà de la réserve des habitants.'),
  burnStopOnly: pair('A burning can only be stopped.', 'Une incinération peut seulement être arrêtée.'),
  worksNotFound: pair('These works no longer exist here.', 'Ces travaux n’existent plus ici.'),
  worksAlreadyFinished: pair('These works are finished.', 'Ces travaux sont terminés.'),
  demolitionAlreadyProgress: pair('Demolition is already in progress.', 'La démolition est déjà en cours.'),
  finishAssemblyRefittingOrDeployment: pair(
    'Finish assembly, refitting or deployment here before demolition.',
    'Terminez l’assemblage, le rééquipement ou le déploiement sur place avant la démolition.',
  ),
  sovereignNotFound: pair('Sovereign not found.', 'Souverain introuvable.'),
  firstCensusPendingTryAgain: pair(
    'The first census is pending. Try again when it is complete.',
    'Le premier recensement est en cours. Réessayez à la fin de celui-ci.',
  ),
  unknownResource: pair('Unknown resource.', 'Ressource inconnue.'),
  payPodSettledWorldOwn: pair(
    'Pay for the pod from a settled world you own.',
    'Payez la capsule depuis un monde colonisé qui vous appartient.',
  ),
  orbitalOccupationWaitLandingEnd: pair(
    'Orbital occupation. Wait for the landing to end.',
    'Occupation orbitale. Attendez la fin de l’atterrissage.',
  ),
  installationNotFound: pair('Installation not found.', 'Installation introuvable.'),
  siteBeActiveFreeStructural: pair(
    'The site must be active and free of structural work.',
    'Le site doit être actif et sans travaux de structure en cours.',
  ),
  siteConditionChangedCheckLatest: pair(
    'Site condition changed. Check the latest quote.',
    'L’état du site a changé. Vérifiez le dernier devis.',
  ),
  noKnownContactHereSelect: pair(
    'No known contact here. Select a visible planet on the chart.',
    'Aucun contact connu ici. Sélectionnez une planète visible sur la carte.',
  ),
  detailedIntelAvailablePlanets: pair(
    'Detailed intel is available only for planets.',
    'Les renseignements détaillés ne sont disponibles que pour les planètes.',
  ),
  foundingCoolantAbsent: pair(
    'No founding supplies aboard. Launch from one of your worlds to load coolant water and any available fuel cells. Without either, the Forged go on standby.',
    'Aucune provision de fondation à bord. Partez de l’un de vos mondes pour charger de l’eau de refroidissement et les piles disponibles. Sans eau ou sans piles, les Forgés passent en veille.',
  ),
  foundingSuppliesAbsent: pair(
    'No founding supplies aboard. Dock at one of your worlds and launch from there with food, water and oxygen in stock.',
    'Aucune provision de fondation à bord. Accostez l’un de vos mondes et repartez-en avec de la nourriture, de l’eau et de l’oxygène en stock.',
  ),
};
