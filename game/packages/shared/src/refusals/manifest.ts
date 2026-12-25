/** @spec docs/BACKLOG.md#O1-52 | docs/BACKLOG.md#O1-62 | docs/DAT.md §14.93 */
/** @spec docs/BACKLOG.md#O1-71 | docs/GAME_BOOK.md §10 | docs/DESIGN_SYSTEM_APP.md §14.98 | docs/MANUAL_PLAN.md §10.80 */
/** @spec docs/BACKLOG.md#O1-51 | docs/DAT.md §14.76 | docs/DESIGN_SYSTEM_APP.md §14.85 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O1-41 | docs/OVERHAUL.md §O1.41 | docs/DAT.md §14.33 | docs/DESIGN_SYSTEM_APP.md §14.55 | docs/MANUAL_PLAN.md §10.33 */
import { peopleUnit } from '../people.js';
import { label, decimal, ofResource, pair, word, type Argument } from './facts.js';

export const manifest = {
  settlers: (minimum: number) =>
    pair(
      'At least ' + peopleUnit(String(minimum)) + ' survivors must disembark together.',
      'Au moins ' + peopleUnit(decimal(minimum)) + ' survivants doivent débarquer ensemble.',
    ),
  air: (mass: number) =>
    pair(
      'Deliver at least ' + mass + ' kg of oxygen to the surface first.',
      'Livrez d’abord au moins ' + decimal(mass) + ' kg d’oxygène à la surface.',
    ),
  space: (tons: number, resource: Argument) =>
    pair(
      'Store full. Make room for ' + tons + ' T of ' + word(resource) + ' before resuming.',
      'Dépôt plein. Libérez de la place pour ' +
        decimal(tons) +
        ' T ' +
        ofResource(resource) +
        ' avant la reprise.',
    ),
  stock: (resource: Argument, available: number, tons: number, floor: number) =>
    pair(
      word(resource) + ' · ' + available + ' T at port. Need ' + tons + ' T plus ' + floor + ' T to keep.',
      label(resource) +
        ' · ' +
        decimal(available) +
        ' T au port. Il faut ' +
        decimal(tons) +
        ' T et ' +
        decimal(floor) +
        ' T supplémentaires à conserver.',
    ),
  toll: (due: number, unit: Argument) =>
    pair(
      'Bring ' + due + ' T of ' + word(unit) + ' for this toll, separate from the consignment.',
      'Prévoyez ' + decimal(due) + ' T ' + ofResource(unit) + ' pour ce péage, en plus du lot.',
    ),
  floor: (value: number) =>
    pair(
      'Selling price below the floor · ' + value + ' cells/T',
      'Prix de vente sous le plancher · ' + decimal(value) + ' piles/T',
    ),
  ceiling: (value: number) =>
    pair(
      'Purchase above the ceiling · ' + value + ' cells/T',
      'Achat au-dessus du plafond · ' + decimal(value) + ' piles/T',
    ),
  proceeds: (received: number, needed: number) =>
    pair(
      'The sale earned ' + received + ' T of cells. Need ' + needed + ' T.',
      'La vente a rapporté ' + decimal(received) + ' T de piles. Il en faut ' + decimal(needed) + ' T.',
    ),
};
