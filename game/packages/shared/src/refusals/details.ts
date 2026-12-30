/** @spec docs/BACKLOG.md#O2-57 | docs/GAME_BOOK.md §10 | docs/DESIGN_GUIDE.md §§3.2-v2, 4.4 | docs/DAT.md §14.205 */
/** @spec docs/BACKLOG.md#O5-40 | docs/DESIGN_GUIDE.md §6.4 | docs/DAT.md §14.183 */
/** @spec docs/BACKLOG.md#O5-35 | docs/BACKLOG.md#O5-37 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.154 */
/** @spec docs/BACKLOG.md#O5-23 | docs/DESIGN_GUIDE.md §3.4.1 | docs/DAT.md §14.107 */
/** @spec docs/BACKLOG.md#O6-54 | docs/DESIGN_GUIDE.md §1/§11.4 | docs/OVERHAUL.md §O6.34 | docs/DAT.md §14.101 */
/** @spec docs/BACKLOG.md#O2-46 | docs/GAME_BOOK.md §14 | docs/DESIGN_GUIDE.md §8.1 | docs/FLIGHT.md §14 | docs/SCHEMA.md §121 | docs/DAT.md §14.100 */
/** @spec docs/BACKLOG.md#O2-39 | docs/DESIGN_GUIDE.md §3.2-v2/§4.2 | docs/GAME_BOOK.md §10/§12 | docs/DAT.md §14.98 | docs/SCHEMA.md §120 */
/** @spec docs/BACKLOG.md#O1-52 | docs/BACKLOG.md#O1-62 | docs/DAT.md §14.93 */
/** @spec docs/BACKLOG.md#O1-71 | docs/GAME_BOOK.md §10 | docs/DESIGN_SYSTEM_APP.md §14.98 | docs/MANUAL_PLAN.md §10.80 */
/** @spec docs/BACKLOG.md#O1-51 | docs/DAT.md §14.76 | docs/DESIGN_SYSTEM_APP.md §14.85 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O2-37 | docs/GAME_BOOK.md §19 | docs/DESIGN_GUIDE.md §3.2/4.2/12 | docs/FLIGHT.md §5 | docs/SCHEMA.md §108 | docs/DAT.md §14.88 */
/** @spec docs/BACKLOG.md#O1-41 | docs/OVERHAUL.md §O1.41 | docs/DAT.md §14.33 | docs/DESIGN_SYSTEM_APP.md §14.55 | docs/MANUAL_PLAN.md §10.33 */
import { peopleUnit } from '../people.js';
import { pair, beyond, decimal, label, moment, equipmentLevel, ofResource, word, type Argument, type Description } from './facts.js';

export const details = {
  chassisCount: (max: Argument) =>
    pair(`Order between 0 and ${max} Forged.`, `Commandez entre 0 et ${decimal(max)} Forgés.`),
  notEnoughSeats: (seats: Argument, capacity: Argument) =>
    pair(
      `Too many settlers for the available seats (${peopleUnit(String(seats))}/${peopleUnit(String(capacity))}). Take fewer aboard.`,
      `Trop de colons pour les places disponibles (${peopleUnit(decimal(seats))}/${peopleUnit(decimal(capacity))}). Réduisez le nombre de passagers.`,
    ),
  colonyManifestShort: (minimum: Argument, aboard: Argument) =>
    pair(
      `A colony needs at least ${peopleUnit(String(minimum))} settlers. You have ${peopleUnit(String(aboard))} aboard.`,
      `Une colonie exige au moins ${peopleUnit(decimal(minimum))} colons. Vous en transportez ${peopleUnit(decimal(aboard))}.`,
    ),
  foundingCoolantShort: (water: Argument) =>
    pair(
      `Store another ${water} T of coolant water before launch. Without it the Forged go on standby.`,
      `Stockez encore ${decimal(water)} T d’eau de refroidissement avant le départ. Sans elle, les Forgés passent en veille.`,
    ),
  foundingSuppliesShort: (food: Argument, water: Argument, oxygen: Argument) =>
    pair(
      `Founding supplies incomplete. Still missing: ${food} T of real meals, ${water} T of water, ${oxygen} T of oxygen. Store them on this world, then launch.`,
      `Provisions de fondation incomplètes. Il manque ${decimal(food)} T de vrais repas, ${decimal(water)} T d’eau et ${decimal(oxygen)} T d’oxygène. Stockez-les sur ce monde, puis partez.`,
    ),
  combatCrewMissing: (shipName: Argument) =>
    pair(
      `${shipName} needs a free combat hull in orbit, fuel and a full crew.`,
      `${shipName} doit disposer d’une coque de combat libre en orbite, de carburant et d’un équipage complet.`,
    ),
  dailyReceiptLimit: (limit: Argument, remaining: Argument) =>
    pair(
      `New accounts can receive ${limit} T per UTC day. ${remaining} T left.`,
      `Les nouveaux comptes peuvent recevoir ${decimal(limit)} T par jour UTC. Il reste ${decimal(remaining)} T.`,
    ),
  dailyHailLimit: (limit: Argument) =>
    pair(
      `All ${limit} daily hails have been sent.`,
      `Les ${decimal(limit)} appels quotidiens ont tous été envoyés.`,
    ),
  chargeRange: (min: Argument, max: Argument) =>
    pair(
      `Set the charge time to ${min}–${max} game hours.`,
      `Réglez la durée de charge de ${decimal(min)} à ${decimal(max)} heures de jeu.`,
    ),
  stasisRange: (max: Argument) =>
    pair(
      `Set the stasis duration to 1–${max} game hours.`,
      `Réglez la durée de stase de 1 à ${decimal(max)} heures de jeu.`,
    ),
  reserveShort: (resource: Argument, aboard: Argument, required: Argument) =>
    pair(
      `Not enough ${word(resource)} in the hold (${aboard}/${required} T).`,
      `Stock insuffisant en soute pour cette ressource · ${label(resource)} (${decimal(aboard)}/${decimal(required)} T).`,
    ),
  nameLength: (subject: Argument, min: Argument, max: Argument) =>
    pair(
      `${subject} must contain ${min}–${max} characters.`,
      `${label(subject)} doit compter de ${decimal(min)} à ${decimal(max)} caractères.`,
    ),
  consentingFounders: (minimum: Argument) =>
    pair(
      `Ratification requires ${minimum} consenting founders.`,
      `La ratification exige l’accord de ${decimal(minimum)} fondateurs.`,
    ),
  charterCells: (quantity: Argument) =>
    pair(
      `Store ${quantity} T of fuel cells on the founding world.`,
      `Stockez ${decimal(quantity)} T de piles à combustible sur le monde fondateur.`,
    ),
  launchCrewRequired: (aboard: Argument, required: Argument) =>
    pair(
      `Crew aboard ${aboard}/${required}. Assign crew in the fleet before launch.`,
      `Équipage à bord · ${decimal(aboard)}/${decimal(required)}. Complétez-le dans Flotte avant le lancement.`,
    ),
  docksBusy: (size: Argument) =>
    pair(
      `No free dock for a size ${size} hull. Wait in orbit or try another port.`,
      `Aucun quai libre pour une coque de taille ${size}. Attendez en orbite ou essayez un autre port.`,
    ),
  docksTooSmall: (size: Argument) =>
    pair(
      `This spaceport has no dock large enough for a size ${size} hull. Try another port.`,
      `Aucun quai de ce spatioport ne peut accueillir une coque de taille ${size}. Essayez un autre port.`,
    ),
  reopensAt: (opensAt: Argument) =>
    pair(`Relisting opens at ${moment(opensAt, 'en')}.`, `Remise en vente possible à partir du ${moment(opensAt, 'fr')}.`),
  tradeSpace: (occupied: Argument, capacity: Argument) =>
    pair(
      `Clear space in the hold. This trade needs ${occupied} of ${capacity} containers.`,
      `Libérez de la place en soute. Cet échange exige ${decimal(occupied)} conteneurs sur ${decimal(capacity)}.`,
    ),
  dailyProposals: (limit: Argument) =>
    pair(
      `You have sent ${limit} proposals in the last day.`,
      `Vous avez envoyé ${decimal(limit)} propositions au cours de la dernière journée.`,
    ),
  missingStock: (resource: Argument, available: Argument, required: Argument) =>
    pair(
      `Not enough ${word(resource)} in stock (${available}/${required} T).`,
      `Stock insuffisant pour cette ressource · ${label(resource)} (${decimal(available)}/${decimal(required)} T).`,
    ),
  fabricationSite: (facility: Argument, level: Argument) =>
    pair(
      `Fabrication requires an active ${word(facility)}${level}.`,
      `La fabrication exige une installation active · ${label(facility)}${equipmentLevel(level)}.`,
    ),
  fabricationBeyondWorld: (facility: Argument, level: Argument) =>
    beyond(pair(
      `Fabrication requires an active ${word(facility)}${level}.`,
      `La fabrication exige une installation active · ${label(facility)}${equipmentLevel(level)}.`,
    )),
  carrierVehiclesFull: (size: Argument, capacity: Argument) =>
    pair(
      `All ${capacity} onboard places for size ${size} vehicles are taken or promised to an order.`,
      `Les ${decimal(capacity)} places à bord pour les véhicules de taille ${size} sont prises ou promises à une commande.`,
    ),
  mobileWarehouseFull: (used: Argument, capacity: Argument) =>
    pair(
      `Onboard item storage is full (${used}/${capacity}). Free a slot first.`,
      `Stockage d’articles à bord plein (${decimal(used)}/${decimal(capacity)}). Libérez d’abord une place.`,
    ),
  upgradeRequired: (slot: Argument, current: Argument) =>
    pair(
      `This ship already has ${word(slot)} L${current}. Choose a higher level.`,
      `Ce vaisseau dispose déjà de cet équipement · ${label(slot)} N${decimal(current)}. Choisissez un niveau supérieur.`,
    ),
  fittingReason: (reason: Description) =>
    pair(`Cannot install this item. ${reason.en}`, `Impossible d’installer cet article. ${reason.fr}`),
  mobileStockShort: (resource: Argument, available: Argument, required: Argument) =>
    pair(
      `Not enough ${word(resource)} aboard the Crusader (${available}/${required} T).`,
      `Stock insuffisant à bord du Crusader · ${label(resource)} (${decimal(available)}/${decimal(required)} T).`,
    ),
  containersInUse: (used: Argument, capacity: Argument) =>
    pair(
      `No free containers (${used}/${capacity} in use). Each item needs one.`,
      `Aucun conteneur libre (${decimal(used)}/${decimal(capacity)} utilisés). Chaque article en exige un.`,
    ),
  seatsOccupied: (occupied: Argument, capacity: Argument) =>
    pair(
      `All governor seats are filled (${occupied}/${capacity}).`,
      `Tous les sièges de gouverneur sont occupés (${decimal(occupied)}/${decimal(capacity)}).`,
    ),
  seatLimit: (selected: Argument, proposed: Argument, maximum: Argument) =>
    pair(
      `Too many governors (${selected}+${proposed} for ${maximum} seats). Select fewer candidates.`,
      `Trop de gouverneurs (${decimal(selected)} + ${decimal(proposed)} pour ${decimal(maximum)} sièges). Réduisez le nombre de candidats.`,
    ),
  fuelMismatch: (tank: Argument, star: Argument) =>
    pair(
      `This tank takes ${word(tank)} fuel. The star supplies ${word(star)} fuel.`,
      `Ce réservoir accepte le carburant ${label(tank)}. L’étoile fournit du carburant ${label(star)}.`,
    ),
  claimRange: (radius: Argument) =>
    pair(
      `Move within ${radius} pc of the wreck to claim it.`,
      `Approchez à moins de ${decimal(radius)} pc de l’épave pour la revendiquer.`,
    ),
  unknownTechnology: (technology: Argument) =>
    pair(`Unknown technology (${word(technology)}).`, `Technologie inconnue (${label(technology)}).`),
  missingPrerequisite: (technology: Argument) =>
    pair(`Unlock ${word(technology)} first.`, `Débloquez d’abord cette technologie · ${label(technology)}.`),
  farmLinesFull: (limit: Argument) =>
    pair(
      `This farm works ${limit} food${Number(limit) > 1 ? 's' : ''} at most. Raise its level to open a line.`,
      `Cette ferme produit ${decimal(limit)} nourriture${Number(limit) > 1 ? 's' : ''} au plus. Montez son niveau pour ouvrir une ligne.`,
    ),
  facilityRecipe: (building: Argument) =>
    pair(`Choose a valid recipe for ${word(building)}.`, `Choisissez une recette valide pour ${label(building)}.`),
  unknownBuilding: (building: Argument) =>
    pair(`Unknown building (${word(building)}).`, `Bâtiment inconnu (${label(building)}).`),
  // @spec docs/BACKLOG.md#O5-25 | docs/DESIGN_GUIDE.md §6
  buildingCap: (limit: Argument) => Number(limit) === 1
    ? pair('One per planet: this world already has it.', 'Un seul par planète : ce monde l’a déjà.')
    : pair(
      `Building limit reached (${limit} on this planet).`,
      `Limite de bâtiments atteinte (${decimal(limit)} sur cette planète).`,
    ),
  stayRange: (min: Argument, max: Argument) =>
    pair(
      `Set a stay of ${min}–${max} game hours. Use whole hours.`,
      `Fixez une durée de séjour de ${decimal(min)} à ${decimal(max)} heures de jeu. Utilisez des heures entières.`,
    ),
  dockRange: (maximum: Argument) =>
    pair(
      `Reserve 0–${maximum} docks for your fleet. Leave room for allied reservations.`,
      `Réservez de 0 à ${decimal(maximum)} quais pour votre flotte. Gardez de la place pour les réservations alliées.`,
    ),
  quayWait: (hours: Argument) =>
    pair(
      `The port is short of staff. The quay opens in ${hours} game hours. Assign more people to the port to open it sooner.`,
      `Le port manque de personnel. Le quai ouvre dans ${decimal(hours)} heures de jeu. Affectez plus de monde au port pour l’ouvrir plus tôt.`,
    ),
  worksCrewAvailable: (available: Argument) =>
    pair(
      `You can send at most ${peopleUnit(String(available))} adults to these works.`,
      `Vous pouvez envoyer au plus ${peopleUnit(decimal(available))} adultes sur ce chantier.`,
    ),
  crewAvailable: (available: Argument) =>
    pair(
      `Only ${peopleUnit(String(available))} adults are available for this shift.`,
      `Seuls ${peopleUnit(decimal(available))} adultes sont disponibles pour cette équipe.`,
    ),
  technologyCap: (technology: Argument, maximum: Argument) =>
    pair(
      `This world's tech DNA limits ${word(technology)} to level ${maximum}.`,
      `L’ADN technologique de ce monde limite ${label(technology)} au niveau ${decimal(maximum)}.`,
    ),
  /** @spec docs/BACKLOG.md#O5-40 | docs/DESIGN_GUIDE.md §6.4 */
  landLevelBySize: (maximum: Argument) =>
    pair(
      `Artificial land stops at level ${maximum} on a world of this size.`,
      `La terre artificielle s’arrête au niveau ${decimal(maximum)} sur un monde de cette taille.`,
    ),
  schemaLevelLimit: (technology: Argument, maximum: Argument) =>
    pair(
      `The plan read here limits ${word(technology)} to level ${maximum}. A plan from a more advanced world raises that limit.`,
      `Le plan étudié ici limite ${label(technology)} au niveau ${decimal(maximum)}. Un plan venu d’un monde plus avancé relève cette limite.`,
    ),
  governingPrerequisite: (level: Argument, technology: Argument, government: Argument) =>
    pair(
      `Level ${level} of ${word(technology)} requires ${word(government)} governance.`,
      `Le niveau ${decimal(level)} de ${label(technology)} exige un gouvernement ${label(government)}.`,
    ),
  recruitmentAge: (days: Argument) =>
    pair(
      `Your account must be at least ${days} game days old to recruit.`,
      `Votre compte doit avoir au moins ${decimal(days)} jours de jeu pour recruter.`,
    ),
  dailyPodLimit: (limit: Argument) =>
    pair(
      `You have opened ${limit} pods in the last 24 hours. Try again later.`,
      `Vous avez ouvert ${decimal(limit)} capsules dans les dernières 24 heures. Réessayez plus tard.`,
    ),
  /** @spec docs/BACKLOG.md#O6-71 | docs/GAME_BOOK.md §13 | docs/DAT.md §14.100 */
  podPriceRose: (price: Argument, resource: Argument) =>
    pair(
      `The pod price rose to ${price} T of ${word(resource)}. Check the new price, then open the pod again.`,
      `Le prix de la capsule est monté à ${decimal(price)} T ${ofResource(resource)}. Vérifiez le nouveau prix, puis ouvrez la capsule de nouveau.`,
    ),
  podStock: (available: Argument, price: Argument, resource: Argument) =>
    pair(
      `Not enough stock to open a pod (${available}/${price} T of ${word(resource)}).`,
      `Stock insuffisant pour ouvrir une capsule (${decimal(available)}/${decimal(price)} T ${ofResource(resource)}).`,
    ),
  departureState: (status: Argument) =>
    pair(
      `Ship unavailable (${word(status)}). Check its status in Fleet.`,
      `Vaisseau indisponible (${label(status)}). Vérifiez son état dans Flotte.`,
    ),
  pendingBatch: (process: Argument) =>
    pair(
      `A batch is running (${word(process)}). Wait for it to finish before departure.`,
      `Un lot est en cours (${label(process)}). Attendez la fin du cycle avant le départ.`,
    ),
  flightRange: (remaining: Argument, required: Argument, fuel: Argument) =>
    pair(
      `Not enough fuel (${remaining}/${required} units of ${word(fuel)} fuel). Refuel or choose a shorter route.`,
      `Carburant insuffisant (${decimal(remaining)}/${decimal(required)} unités de carburant ${label(fuel)}). Faites le plein ou choisissez un trajet plus court.`,
    ),
  probePadLevel: (level: Argument, minimum: Argument) =>
    pair(
      `Probe level ${level} needs a level ${minimum} pad.`,
      `Une sonde de niveau ${decimal(level)} exige une rampe de niveau ${decimal(minimum)}.`,
    ),
  probePadBeyondWorld: (level: Argument, minimum: Argument) =>
    beyond(pair(
      `Probe level ${level} needs a level ${minimum} pad.`,
      `Une sonde de niveau ${decimal(level)} exige une rampe de niveau ${decimal(minimum)}.`,
    )),
  missingFuelResource: (resource: Argument) =>
    pair(`Not enough ${word(resource)} in stock.`, `Stock insuffisant · ${label(resource)}.`),
  scoopRange: (radius: Argument) =>
    pair(
      `No star within ${radius} pc. Move closer before scooping.`,
      `Aucune étoile à moins de ${decimal(radius)} pc. Approchez avant le prélèvement.`,
    ),
  anchorDistance: (distance: Argument, radius: Argument) =>
    pair(
      `The ships are ${distance} pc apart. Move within ${radius} pc to anchor.`,
      `Les vaisseaux sont distants de ${decimal(distance)} pc. Rapprochez-les à ${decimal(radius)} pc ou moins pour l’ancrage.`,
    ),
  anchorLimit: (limit: Argument) =>
    pair(
      `All tanker connections are in use (limit ${limit}). Wait for a transfer to finish.`,
      `Toutes les connexions de ravitaillement sont utilisées (limite de ${decimal(limit)}). Attendez la fin d’un transfert.`,
    ),
  tankerFuelMissing: (fuel: Argument) =>
    pair(
      `The probe has no ${word(fuel)} fuel for the receiving ship.`,
      `La sonde n’a pas de carburant ${label(fuel)} pour le vaisseau destinataire.`,
    ),
  morphState: (status: Argument) =>
    pair(
      `Ship unavailable (${word(status)}). Stop the ship before morphing the hull.`,
      `Vaisseau indisponible (${label(status)}). Arrêtez le vaisseau avant la transformation de la coque.`,
    ),
  boardingState: (status: Argument) =>
    pair(
      `Ship unavailable (${word(status)}). Stop or hover before joining the Crusader.`,
      `Vaisseau indisponible (${label(status)}). Arrêtez-vous ou passez en survol avant de rejoindre le Crusader.`,
    ),
  boardingDistance: (distance: Argument) =>
    pair(
      `The Crusader is ${distance} pc away. Move within 1 pc to dock.`,
      `Le Crusader est à ${decimal(distance)} pc. Rapprochez-vous à 1 pc ou moins pour vous amarrer.`,
    ),
  boardingDocks: (size: Argument, used: Argument, capacity: Argument) =>
    pair(
      `The Crusader's size ${size} docks are full (${used}/${capacity}).`,
      `Les quais de taille ${size} du Crusader sont pleins (${decimal(used)}/${decimal(capacity)}).`,
    ),
  escortDistance: (distance: Argument) =>
    pair(
      `The Crusader is ${distance} pc away. Move within 1 pc to escort it.`,
      `Le Crusader est à ${decimal(distance)} pc. Rapprochez-vous à 1 pc ou moins pour l’escorter.`,
    ),
  refuellingState: (status: Argument) =>
    pair(
      `Ship unavailable (${word(status)}). Dock or hover at the refuelling world.`,
      `Vaisseau indisponible (${label(status)}). Mettez-vous à quai ou passez en survol sur le monde de ravitaillement.`,
    ),
  localStockMissing: (resource: Argument) =>
    pair(
      `This world has no ${word(resource)} in stock.`,
      `Ce monde n’a pas cette ressource en stock · ${label(resource)}.`,
    ),
  provisioningState: (status: Argument) =>
    pair(
      `Ship unavailable (${word(status)}). Dock or hover at the supply world.`,
      `Vaisseau indisponible (${label(status)}). Mettez-vous à quai ou passez en survol sur le monde d’approvisionnement.`,
    ),
  transferState: (status: Argument) =>
    pair(
      `Ship unavailable (${word(status)}). Stop both ships before transferring fuel.`,
      `Vaisseau indisponible (${label(status)}). Arrêtez les deux vaisseaux avant le transfert de carburant.`,
    ),
  transferFuelMismatch: (sending: Argument, receiving: Argument) =>
    pair(
      `Incompatible fuel types (${word(sending)} → ${word(receiving)}). Choose a ship with a matching engine.`,
      `Carburants incompatibles (${label(sending)} → ${label(receiving)}). Choisissez un vaisseau dont le moteur est compatible.`,
    ),
  transferRange: (distance: Argument, radius: Argument) =>
    pair(
      `The ships are ${distance} pc apart. Move within ${radius} pc to transfer fuel.`,
      `Les vaisseaux sont distants de ${decimal(distance)} pc. Rapprochez-les à ${decimal(radius)} pc ou moins pour transférer le carburant.`,
    ),
  cargoCapacity: (used: Argument, capacity: Argument) =>
    pair(
      `This load needs ${used} containers. The hold has ${capacity}. Reduce the load.`,
      `Ce chargement exige ${decimal(used)} conteneurs. La soute en compte ${decimal(capacity)}. Réduisez le chargement.`,
    ),
  stockRemaining: (resource: Argument, available: Argument) =>
    pair(
      `Not enough ${word(resource)} in stock. Only ${available} T available.`,
      `Stock insuffisant · ${label(resource)}. Seulement ${decimal(available)} T disponibles.`,
    ),
  unloadLess: (resource: Argument) =>
    pair(
      `Not enough ${word(resource)} in the hold. Unload less.`,
      `Quantité insuffisante en soute · ${label(resource)}. Réduisez le déchargement.`,
    ),
  retoolForEngine: (engine: Argument) =>
    pair(
      `No shipyard is ready for ${word(engine)} engines. Retool the shipyard first.`,
      `Aucun chantier naval n’est prêt pour un moteur ${label(engine)}. Changez d’abord l’outillage du chantier.`,
    ),
  yardGrade: (level: Argument, size: Argument) =>
    pair(
      `This L${level} shipyard cannot build size ${size} hulls. Use an L3 shipyard.`,
      `Ce chantier naval de niveau ${decimal(level)} ne peut pas construire de coques de taille ${size}. Utilisez un chantier de niveau 3.`,
    ),
  yardGradeBeyondWorld: (level: Argument, size: Argument) =>
    beyond(pair(
      `This L${level} shipyard cannot build size ${size} hulls. They need an L3 shipyard.`,
      `Ce chantier naval de niveau ${decimal(level)} ne peut pas construire de coques de taille ${size}. Elles exigent un chantier de niveau 3.`,
    )),
  escortRange: (radius: Argument) =>
    pair(`Move the escort within ${radius} pc.`, `Rapprochez l’escorte à ${decimal(radius)} pc ou moins.`),
  yardSlotsUsed: (used: Argument, capacity: Argument) =>
    pair(
      `All gate construction slots are in use (${used}/${capacity}). Each yard level adds one slot.`,
      `Toutes les places de construction de portes sont occupées (${decimal(used)}/${decimal(capacity)}). Chaque niveau de chantier ajoute une place.`,
    ),
  tollCargo: (toll: Argument, resource: Argument) =>
    pair(
      `Not enough cargo for the toll. Carry ${toll} T of ${word(resource)} in the hold.`,
      `Fret insuffisant pour le péage. Emportez ${decimal(toll)} T ${ofResource(resource)} en soute.`,
    ),
};
