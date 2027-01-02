/** @spec docs/BACKLOG.md#O1-51 | docs/DAT.md §14.76 | docs/DESIGN_SYSTEM_APP.md §14.85 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O2-17 | docs/FLEET_INSTRUCTIONS.md §§1–8 | docs/DAT.md §14.14 */
import { describeCheck, type GateCheck } from '../programmes/conditionBook.js';
import { resourceName } from '../vocabulary/terms.js';
import { decimal, pair, type Description } from './facts.js';

/** What the server read for a signed check. */
export type Measured =
  | { read: 'unknown' }
  | { read: 'unseen' }
  | { read: 'right'; granted: boolean }
  | { read: 'value'; value: number }
  | { read: 'contact'; pc: string };

/** True when the sentence can show this reading. */
export function isMeasured(value: unknown): value is Measured {
  if (!value || typeof value !== 'object') return false;
  const m = value as Record<string, unknown>;
  switch (m.read) {
    case 'unknown':
    case 'unseen': return true;
    case 'right': return typeof m.granted === 'boolean';
    case 'value': return typeof m.value === 'number' && Number.isFinite(m.value);
    case 'contact': return typeof m.pc === 'string';
    default: return false;
  }
}

function measured(m: Measured): Description {
  switch (m.read) {
    case 'unknown': return pair('No current reading', 'Aucun relevé actuel');
    case 'unseen': return pair('unseen', 'hors de vue');
    case 'right': return m.granted ? pair('granted', 'accordé') : pair('denied', 'refusé');
    case 'value': return pair(String(m.value), decimal(m.value));
    case 'contact': return pair(m.pc + ' pc', decimal(m.pc) + ' pc');
  }
}

export const flights = {
  /** The owner signed this check. The reading is the one the sentence shows. */
  unmetCheck: (check: GateCheck, reading: Measured) =>
    pair(
      describeCheck(check, 'en') + ' · ' + measured(reading).en,
      describeCheck(check, 'fr', (id) => resourceName('fr', id)) + ' · ' + measured(reading).fr,
    ),
  /** One ship of the player's own fleet refuses the common departure. */
  fleetMember: (name: string, reason: Description) =>
    pair(name + ' · ' + reason.en, name + ' · ' + reason.fr),
};
