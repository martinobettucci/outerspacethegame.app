/** @spec docs/BACKLOG.md#O2-47 | docs/FLIGHT.md §29 | docs/DESIGN_SYSTEM_APP.md §14.165 | docs/MANUAL_PLAN.md §10.143 */
import { EXCHANGE_MAX_T, EXCHANGE_MIN_T, KG_PER_TONNE, LINE_RADIUS_PC, LINE_SPARE_DAYS, LINE_STOP_DAYS, portMass, resourceName, type Language, type LineEnd, type LineToll } from '@atg/shared';
import { routeValue } from './issuedNames';

export const lineWords = {
  en: {
    warning: `An unknown world met on the way holds the ship for at least ${LINE_STOP_DAYS} game day.`,
    stops: 'Stops in sight', each: 'per ship', hover: 'Hover fuel', pack: 'Pack provisions for',
    spare: 'Spare hover fuel', eta: 'Earliest arrival', at: 'Held at', until: 'Earliest departure',
    openShip: 'Open ship orders', start: 'Start', goal: 'Destination', free: 'No toll', paid: 'Toll paid', price: 'Stop toll',
    protected: 'Crew stores stay closed for the compulsory day. Fuel still burns.',
    group: 'The formation leaves together. Each ship pays its own toll.',
    orders: 'Stop orders', wait: 'Stay until I give the order', continue: 'Continue the flight',
    release: 'End the stop and choose a new course', pay: 'Pay', refuse: 'Refuse and return to',
    back: 'Turn back to', returning: 'Return ordered. No toll on the way back.',
    confirm: 'Confirm payment of', cancelPay: 'Cancel payment', retry: 'Retry return to',
    withdraw: 'Cancel the return and stay', onward: 'To go on', home: 'To turn back',
    manual: 'A new course interrupts the current mission.',
    priceNote: 'Charged once per visiting ship on its way past. Landing is separate.',
    range: `Enter a mass from ${routeValue(EXCHANGE_MIN_T * KG_PER_TONNE, 'en')} to ${routeValue(EXCHANGE_MAX_T * KG_PER_TONNE, 'en')} kg.`,
    good: 'Good', amount: 'Mass in kg', post: 'Post the toll', clear: 'Remove the toll', saved: 'Toll updated.',
    pending: 'Sending order…', sent: 'Order received.', hold: 'At a stop',
    loading: 'The stop clock is updating.', change: 'A payment can leave too little fuel for the flight.',
    reason: {
      day: 'The ship leaves after the compulsory day.',
      toll: 'Toll unpaid. Bring the good, pay the balance in fuel or turn back.',
      fleet: 'A ship in the formation still owes the toll.',
      battle: 'A battle holds the ship. Order departure after the fight.',
      fuel: 'Refuel before ordering departure.',
      stores: 'Check the crew and refill its stores before leaving.',
      orders: 'Waiting on your orders. Check the reserves.',
      busy: 'Check work aboard and the destination, then try again.',
    },
  },
  fr: {
    warning: `Un monde inconnu rencontré en route retient le vaisseau au moins ${LINE_STOP_DAYS} jour de jeu.`,
    stops: 'Escales en vue', each: 'par vaisseau', hover: 'Carburant de survol', pack: 'Prévoir des vivres pour',
    spare: 'Marge de survol', eta: 'Arrivée au plus tôt', at: 'En escale à', until: 'Départ au plus tôt',
    openShip: 'Ouvrir les ordres du vaisseau', start: 'Départ', goal: 'Destination', free: 'Sans péage', paid: 'Péage réglé', price: 'Péage d’escale',
    protected: 'Les réserves de l’équipage restent intactes pendant le jour imposé. Le survol consomme du carburant.',
    group: 'La formation repart ensemble. Chaque vaisseau règle son péage.',
    orders: 'Ordres d’escale', wait: 'Rester jusqu’à mon ordre', continue: 'Poursuivre le vol',
    release: 'Terminer l’escale et choisir un nouveau cap', pay: 'Payer', refuse: 'Refuser et revenir à',
    back: 'Faire demi-tour vers', returning: 'Retour ordonné. Aucun péage sur le chemin du retour.',
    confirm: 'Confirmer le paiement de', cancelPay: 'Annuler le paiement', retry: 'Retenter le retour vers',
    withdraw: 'Annuler le retour et rester', onward: 'Pour continuer', home: 'Pour revenir',
    manual: 'Un nouveau cap interrompt la mission en cours.',
    priceNote: 'Chaque vaisseau de passage paie une fois. L’atterrissage se règle séparément.',
    range: `Indiquez une masse de ${routeValue(EXCHANGE_MIN_T * KG_PER_TONNE, 'fr')} à ${routeValue(EXCHANGE_MAX_T * KG_PER_TONNE, 'fr')} kg.`,
    good: 'Marchandise', amount: 'Masse en kg', post: 'Fixer le péage', clear: 'Retirer le péage', saved: 'Péage mis à jour.',
    pending: 'Envoi de l’ordre…', sent: 'Ordre reçu.', hold: 'En escale',
    loading: 'L’horloge de l’escale se met à jour.', change: 'Ce paiement risque de laisser trop peu de carburant pour le vol.',
    reason: {
      day: 'Le vaisseau repart après la journée obligatoire.',
      toll: 'Péage à régler. Apportez la marchandise, payez le solde en carburant ou faites demi-tour.',
      fleet: 'Un vaisseau de la formation doit encore régler le péage.',
      battle: 'Un combat retient le vaisseau. Ordonnez le départ après le combat.',
      fuel: 'Faites le plein avant d’ordonner le départ.',
      stores: 'Vérifiez l’équipage et complétez ses réserves avant le départ.',
      orders: 'En attente de vos ordres. Surveillez les réserves.',
      busy: 'Vérifiez les travaux à bord et la destination, puis réessayez.',
    },
  },
};

export function linePlace(point: LineEnd, lang: Language) {
  return point.name ?? [point.x, point.y].map(n => routeValue(n, lang, 2)).join(' · ') + ' pc';
}

export function linePrice(price: LineToll, lang: Language) {
  return portMass(lang, price.tons) + ' ' + resourceName(lang, price.resource);
}

/** These are rules and controls, with no example port, price or discovery. */
export const lineGuide = {
  en: {
    flight: [
      `A world within ${LINE_RADIUS_PC} pc of the straight line holds the ship for ${LINE_STOP_DAYS} game day at least. Each world counts once per leg, except the start and destination. Your personal ship passes through. A gate crosses no worlds.`,
      `Open Review course to see the known stops, their tolls, hover fuel and the earliest arrival. Pack ${LINE_SPARE_DAYS} spare day of provisions and hover fuel. If another world enters radar range on the way, the ship adds the stop and updates the arrival.`,
      'Choose the ship in Fleet or on the chart. Open Stop orders to see the earliest departure. At an unexpected stop, the compulsory day uses no crew stores. The ship still burns fuel, can trade automatically and can come under fire. Passengers stay aboard until the destination.',
      'A paid ship leaves when the day ends if the way is clear and it has enough fuel and provisions. Choose Stay until I give the order to wait longer. Check your stocks during the wait. To leave after a delay, resolve the warning and choose Continue the flight.',
      'With a toll due, open Stop orders to see the good and the fuel choices. Check the tank before confirming payment. Refuse and return takes you to the start of this leg. You still need fuel and stop on the way back, free of tolls. To take a new course, settle the toll, wait out the day and end the stop.',
    ],
    signed: 'Read the stops on each leg before signing. A scheduled return is another leg. The ship keeps its delivery and later gate tolls aside when paying automatically. Waiting moves the delivery time.',
    world: 'On the chart, select your world and open Stop toll. Choose a good, enter its mass in kilograms and post the price. Remove the toll to allow free passage again. New worlds start free.',
    formation: 'A formation stops and leaves together. Check each ship in Fleet, including exterior escorts. Each pays its own toll. A ship docked aboard a carrier pays none. An order to turn back applies to the whole group. A stop can delay reinforcements.',
    reports: 'In Defense, open Reports and choose the stop notice. Open ship orders takes you to the ship if you still command it. Its current orders show what it needs now.',
    probe: 'A probe stops like any other scouting hull. Choose it on the chart and open Stop orders. Its discoveries stay with its journal. No stop report goes to the mailbox.',
    fuel: 'At a stop toll, the ship offers the requested good from the hold first. It can cover the balance in fuel within its automatic spending rules. If it waits, choose a fuel and check the amount left for flight before confirming. You can also refuse and turn back.',
    visit: 'A stop on the way gives no right to land. Your own ships pay no stop toll on your worlds. A landing permit does not waive this separate price. One payment covers the entire stay.',
  },
  fr: {
    flight: [
      `Un monde à ${LINE_RADIUS_PC} pc ou moins de la ligne droite retient le vaisseau ${LINE_STOP_DAYS} jour de jeu au moins. Chaque monde compte une fois par étape, sauf le départ et la destination. Votre vaisseau personnel passe sans s’arrêter. Une porte ne traverse aucun monde.`,
      `Choisissez Vérifier la route pour voir les escales en vue, leurs péages, le carburant de survol et l’arrivée au plus tôt. Prévoyez ${LINE_SPARE_DAYS} jour de marge en vivres et en carburant de survol. Si le radar découvre un autre monde sur la route, le vaisseau ajoute l’escale et recalcule l’arrivée.`,
      'Choisissez le vaisseau dans Flotte ou sur la carte. Ouvrez Ordres d’escale pour lire le départ au plus tôt. En cas d’escale imprévue, le jour imposé ne consomme aucune réserve de l’équipage. Le vaisseau brûle du carburant, peut commercer automatiquement et peut être attaqué. Les passagers restent à bord jusqu’à destination.',
      'Une fois le péage réglé, le vaisseau repart à la fin de la journée si la voie est libre et si le carburant et les vivres suffisent. Pour prolonger l’escale, choisissez Rester jusqu’à mon ordre. Surveillez les réserves pendant l’attente. En cas de retard, levez l’obstacle indiqué et choisissez Poursuivre le vol.',
      'Si un péage reste dû, ouvrez Ordres d’escale pour lire le prix et les choix de carburant. Vérifiez le réservoir avant de confirmer le paiement. Refuser et revenir ramène le vaisseau au départ de cette étape. Il lui faut encore du carburant et il fait escale au retour sans payer de péage. Pour changer de cap, réglez le péage, attendez la fin de la journée et terminez l’escale.',
    ],
    signed: 'Lisez les escales de chaque étape avant de signer. Un retour programmé constitue une nouvelle étape. Le vaisseau réserve sa livraison et les prochains péages de porte lors d’un paiement automatique. L’attente décale la livraison.',
    world: 'Sur la carte, sélectionnez votre monde et ouvrez Péage d’escale. Choisissez une marchandise, indiquez sa masse en kilogrammes et fixez le prix. Retirez le péage pour rétablir le libre passage. Les nouveaux mondes ne demandent rien.',
    formation: 'Une flotte fait escale et repart ensemble. Dans Flotte, vérifiez chaque vaisseau, y compris les escortes extérieures. Chacun règle son péage. Un appareil à quai dans un transporteur ne paie rien. Un ordre de retour vaut pour tout le groupe. Une escale peut retarder les renforts.',
    reports: 'Dans Défense, ouvrez Rapports et choisissez l’avis d’escale. Ouvrir les ordres du vaisseau vous y conduit si vous le commandez toujours. Les ordres indiquent ses besoins actuels.',
    probe: 'Une sonde fait escale comme tout éclaireur. Sélectionnez-la sur la carte puis ouvrez Ordres d’escale. Ses découvertes restent dans son journal. Aucun avis d’escale ne rejoint la messagerie.',
    fuel: 'Pour un péage d’escale, le vaisseau offre d’abord la marchandise demandée en soute. Il peut régler le solde en carburant dans les limites du paiement automatique. S’il attend, choisissez un carburant et vérifiez ce qui reste pour le vol avant de confirmer. Vous pouvez aussi refuser et faire demi-tour.',
    visit: 'Une escale en route ne donne aucun droit d’atterrir. Vos vaisseaux ne paient aucun péage d’escale sur vos mondes. Une autorisation d’atterrir ne dispense pas de ce prix distinct. Un règlement couvre tout le séjour.',
  },
};
