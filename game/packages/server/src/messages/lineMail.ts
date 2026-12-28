/** @spec docs/BACKLOG.md#O2-47 | docs/FLIGHT.md §29 | docs/DAT.md §14.163 | docs/MANUAL_PLAN.md §10.143 */
import type { LineDelay } from '@atg/shared';

/** No world name is parsed as a command. Only the ship's own active stop can be acted on. */
const wording: Record<LineDelay | 'sight' | 'back' | 'onward', [string, string]> = {
  sight: ['A world has entered radar range. The arrival estimate now includes a stop.',
    'Un monde entre dans le radar. L’arrivée prévue inclut désormais une escale.'],
  day: ['The ship is hovering. Open its orders to stay longer or turn back.',
    'Le vaisseau est en survol. Ouvrez ses ordres pour prolonger l’escale ou faire demi-tour.'],
  toll: ['The toll is unpaid. Bring the good, pay the balance in fuel or refuse and turn back.',
    'Le péage reste dû. Apportez la marchandise, réglez le solde en carburant ou refusez et faites demi-tour.'],
  fleet: ['The formation is waiting. Check the other ships before leaving together.',
    'La formation attend. Vérifiez les autres vaisseaux avant le départ groupé.'],
  battle: ['A battle holds the ship. Give the order to leave when the fight ends.',
    'Un combat retient le vaisseau. Ordonnez le départ à la fin du combat.'],
  fuel: ['The tank cannot cover the trip. Refuel and order departure.',
    'Le réservoir ne couvre pas le trajet. Faites le plein et ordonnez le départ.'],
  stores: ['Check the crew and replenish its stores before ordering departure.',
    'Vérifiez l’équipage et complétez ses réserves avant d’ordonner le départ.'],
  orders: ['The ship is staying on your orders. Its reserves are running down.',
    'Le vaisseau reste sur vos ordres. Ses réserves diminuent.'],
  busy: ['The ship cannot leave yet. Check its current work and course before trying again.',
    'Le vaisseau ne peut pas encore repartir. Vérifiez ses travaux et son cap avant de réessayer.'],
  back: ['The ship is returning to the start without a toll.',
    'Le vaisseau revient au point de départ sans péage.'],
  onward: ['The ship has resumed its course.', 'Le vaisseau a repris sa route.'],
};

export function lineMail(ship: string, world: string, reason: keyof typeof wording) {
  return { title: 'Stop · ' + ship + ' · ' + world, detail: wording[reason][0] };
}

export function frenchLineMail(title: string, detail: string) {
  const pair = title.startsWith('Stop · ') && Object.values(wording).find(([en]) => detail === en);
  if (pair) return { title: 'Escale · ' + title.slice('Stop · '.length), detail: pair[1] };
}
