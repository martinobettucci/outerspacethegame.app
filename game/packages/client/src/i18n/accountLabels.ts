/** @spec docs/BACKLOG.md#O1-110 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.196 | docs/MANUAL_PLAN.md §10.174 */
/** @spec docs/BACKLOG.md#O5-42 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.190 | docs/DESIGN_SYSTEM_APP.md §14.158 | docs/MANUAL_PLAN.md §10.135 */
/** @spec docs/BACKLOG.md#O6-90 | docs/DAT.md §14.171 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.172 | docs/MANUAL_PLAN.md §10.150 */
/** @spec docs/BACKLOG.md#O5-28 | docs/DESIGN_SYSTEM_APP.md §14.149 | docs/MANUAL_PLAN.md §10.127 */
import { KG_PER_TONNE, localeFor, type Language } from '@atg/shared';

const tonnes = (lang: Language) => new Intl.NumberFormat(localeFor(lang), { maximumFractionDigits: 3 });
const amounts = { en: tonnes('en'), fr: tonnes('fr') };

/** Read the account to a kilo. A quote never understates a need or overstates
 * a store. The work, its progress and its refund keep their exact grams. */
export function workMass(tons: number, lang: Language, side: 'reading' | 'price' | 'stock' = 'reading') {
  if (!Number.isFinite(tons)) return '—';
  if (tons > 0 && tons < 1 / KG_PER_TONNE) return lang === 'fr' ? 'moins de 1\u00a0kg' : 'less than 1\u00a0kg';
  // Reserving stock or adding lines can leave an integral number of
  // kilos a few floating point steps either side of the boundary.
  let shown = tons;
  if (side !== 'reading') {
    const kg = tons * KG_PER_TONNE;
    const nearest = Math.round(kg);
    const exact = Math.abs(kg - nearest) <= 4 * Number.EPSILON * Math.abs(kg);
    const whole = exact ? nearest : side === 'price' ? Math.ceil(kg) : Math.floor(kg);
    shown = whole / KG_PER_TONNE;
  }
  return amounts[lang].format(shown) + '\u00a0T';
}

/** Words of the works that take their goods as they go. */
const en = {
  price: 'Taken while it is built',
  tripPrice: 'Taken along the way',
  pace: { hour: (amount: string) => amount + ' an hour', day: (amount: string) => amount + ' a day' },
  free: (amount: string) => amount + ' available',
  rule: 'Nothing is paid now. If you give the works up, half of what they took comes back.',
  reserve: 'What the residents use in three days is not available to the works.',
  covers: 'The store covers the whole work.',
  short: (goods: string, time: string) =>
    `The store runs short in ${time}: ${goods}. The works then stop, and start again by themselves when it comes back.`,
  shortNow: (goods: string) =>
    `Older works already wait for this: ${goods}. They are served first, then these start by themselves.`,
  end: (time: string) => `Expected end in ${time}.`,
  noEnd: 'At the present pace nothing brings it back, so no end can be foreseen.',
  startsWaiting: (goods: string) =>
    `The store does not cover the first hour of the works: ${goods}. You can start them now. They wait, then begin by themselves when it arrives.`,
  waitsFor: (goods: string) => 'Will wait for: ' + goods,
  lacks: (good: string, need: string, have: string) => `${good} (${need} needed, ${have} available)`,
  plate: 'Goods of the works',
  running: 'Under way',
  waitingShort: 'Waits',
  waiting: (goods: string) => 'Waits for: ' + goods,
  toStart: (begun: boolean, amounts: string, time: string) => `${begun ? 'Restarts' : 'Starts'} at ${amounts}${time && `, in ${time}`}`,
  tonsOf: (mass: string, good: string) => `${mass} of ${good.toLowerCase()}`,
  waitingHint: 'The works start again by themselves when it comes back.',
  shortSoon: (goods: string) => 'Will run short: ' + goods,
  runsShort: (goods: string, time: string) => `Runs short in ${time}: ${goods}`,
  prepaid: 'Everything is already paid',
  held: 'Stands still with the world',
  taken: (taken: string, total: string) => `${taken} taken of ${total}`,
  left: (amount: string) => amount + ' still to take',
  built: (percent: string) => percent + ' built',
  abandon: 'Abandon the works',
  ledger: (name: string) => 'Works · ' + name,
  takes: 'Still to take by the works',
  giveUp: {
    title: (name: string) => 'Abandon the works: ' + name,
    keep: 'Keep the works',
    taken: 'Taken',
    rule: 'Half of what the works took comes back to the store at once. The rest is lost.',
    paidBefore: 'These works were paid in advance: what they have not used comes back whole, with half of the rest.',
    nothing: 'Nothing comes back: the works have taken nothing yet.',
    plot: (time: string) => `What stands is taken down. The plot is free after ${time}.`,
    pier: (time: string) => `What stands is taken down after ${time}.`,
    level: (mark: string) => `The building goes back to work at once, at level ${mark}.`,
    done: 'Works abandoned.',
  },
};
const fr: typeof en = {
  price: 'Pris pendant les travaux',
  tripPrice: 'Pris en route',
  pace: { hour: (amount) => amount + ' par heure', day: (amount) => amount + ' par jour' },
  free: (amount) => amount + ' disponibles',
  rule: 'Rien n’est payé maintenant. Si vous abandonnez les travaux, la moitié de ce qu’ils ont pris revient.',
  reserve: 'Ce que les habitants consomment en trois jours n’est pas disponible pour les travaux.',
  covers: 'Le stock couvre tous les travaux.',
  short: (goods, time) =>
    `Le stock manque dans ${time}\u00a0: ${goods}. Les travaux s’arrêtent alors, puis repartent seuls à son retour.`,
  shortNow: (goods) =>
    `Des travaux plus anciens attendent déjà\u00a0: ${goods}. Ils sont servis d’abord, puis ceux-ci partent seuls.`,
  end: (time) => `Fin prévue dans ${time}.`,
  noEnd: 'Au rythme actuel, rien ne le ramène\u00a0: aucune fin n’est prévisible.',
  startsWaiting: (goods) =>
    `Le stock ne couvre pas la première heure des travaux\u00a0: ${goods}. Vous pouvez les lancer maintenant. Ils attendent, puis commencent seuls à l’arrivée de ce qui manque.`,
  waitsFor: (goods) => 'Attendra\u00a0: ' + goods,
  lacks: (good, need, have) => `${good} (il faut ${need}, ${have} disponibles)`,
  plate: 'Matières des travaux',
  running: 'En cours',
  waitingShort: 'En attente',
  waiting: (goods) => 'Attend\u00a0: ' + goods,
  toStart: (begun, amounts, time) => `${begun ? 'Reprend' : 'Commence'} à ${amounts}${time && `, dans ${time}`}`,
  tonsOf: (mass, good) => `${mass} ${/^[aeiouyhéèœ]/iu.test(good) ? 'd’' : 'de '}${good.toLowerCase()}`,
  waitingHint: 'Les travaux repartent seuls à son retour.',
  shortSoon: (goods) => 'Va manquer\u00a0: ' + goods,
  runsShort: (goods, time) => `Manque dans ${time}\u00a0: ${goods}`,
  prepaid: 'Tout est déjà payé',
  held: 'À l’arrêt avec ce monde',
  taken: (taken, total) => `${taken} pris sur ${total}`,
  left: (amount) => amount + ' encore à prendre',
  built: (percent) => percent + ' construits',
  abandon: 'Abandonner les travaux',
  ledger: (name) => 'Travaux · ' + name,
  takes: 'Encore à prendre par les travaux',
  giveUp: {
    title: (name) => 'Abandonner les travaux\u00a0: ' + name,
    keep: 'Garder les travaux',
    taken: 'Pris',
    rule: 'La moitié de ce que les travaux ont pris revient tout de suite au stock. Le reste est perdu.',
    paidBefore: 'Ces travaux étaient payés d’avance\u00a0: ce qu’ils n’ont pas utilisé revient en entier, avec la moitié du reste.',
    nothing: 'Rien ne revient\u00a0: les travaux n’ont encore rien pris.',
    plot: (time) => `Ce qui est debout est démonté. La parcelle est libre dans ${time}.`,
    pier: (time) => `Ce qui est debout est démonté dans ${time}.`,
    level: (mark) => `Le bâtiment reprend le travail tout de suite, au niveau ${mark}.`,
    done: 'Travaux abandonnés.',
  },
};
export const accountLabels = { en, fr };
