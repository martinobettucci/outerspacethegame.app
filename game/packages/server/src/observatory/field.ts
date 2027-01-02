/** @spec docs/BACKLOG.md#O6-17 | docs/OBSERVATORY.md §1–4 | docs/SCHEMA.md §079 | docs/BALANCE_LOG.md M1–M12 | docs/DESIGN_GUIDE.md §19 | docs/DAT.md §14.15 */
import { appraise } from './costBasis.js';
import {
  foundryFlow,
  governorShares,
  personnelFlow,
  siegeRatios,
  STREAMS,
  type FieldEvent,
  type FieldSnapshot,
  type GovernorArchetype,
  type ItemClass,
  type ValueLine,
} from './fieldMeasures.js';
import { quotations } from './volume.js';
import { DAY, records, minor, type Timeline } from './timeline.js';
import type { Goods } from './passageLedger.js';

/** Individual deaths and commissions are immutable observations. No personnel
 * registry or surviving commander is needed to reconstruct an old count. */
export function fields(t: Timeline) {
  const costs = quotations(t);
  const window = { startMs: t.start, endMs: t.end };
  const events: FieldEvent[] = [];
  const coverage = STREAMS.flatMap((stream) => (t.partial ? [] : [{ ...window, stream }]));
  const snapshot: FieldSnapshot = { kind: 'field.snapshot', coverage, events };
  const foundry: FieldEvent[] = [];
  let dismantled = 0;
  const commanderId = 'unattributed';
  for (const { at, sequence, data: d } of records(t, 'gear')) {
    if (!['produced', 'destroyed', 'dismantled'].includes(String(d.kind)))
      throw Error('Unknown fitting movement');
    const item = {
      commanderId,
      eventId: sequence,
      atMs: at,
      quantity: Number(d.quantity),
      kind: ('foundry.' + d.kind) as 'foundry.produced' | 'foundry.destroyed' | 'foundry.dismantled',
      itemClass: d.itemClass as ItemClass,
    };
    events.push(item);
    if (d.foundry === true) foundry.push(item);
    if (d.kind === 'dismantled') dismantled += item.quantity;
  }
  let unfortified = 0;
  for (const { at, sequence, data: d } of records(t, 'engagement')) {
    const book = costs(at);
    const lines = (assets: unknown, itemClass: ItemClass): ValueLine[] | null => {
      if (!Array.isArray(assets)) return null;
      return (assets as (Goods | null)[]).map((bundle) => ({
        itemClass,
        quantity: 1,
        unitCellsMinor: bundle ? minor(appraise(bundle, book).amount) : null,
      }));
    };
    const defense = lines(d.defense, 'fortification');
    if (defense?.length === 0) {
      unfortified++;
      continue;
    }
    events.push({
      kind: 'siege.reported',
      eventId: sequence,
      atMs: at,
      engagementId: sequence,
      engagedAtMs: at,
      recipientId: commanderId,
      attackersCommitted: lines(d.attack, 'warship'),
      fortifiedDefense: defense,
    });
  }
  let pods = 0,
    deaths = 0,
    appointments = 0;
  for (const { at, sequence, data: d } of records(t, 'personnel')) {
    const base = { eventId: sequence, atMs: at, commanderId };
    switch (d.kind) {
      case 'pod':
        events.push({ ...base, kind: 'personnel.capsulesOpened', quantity: 1 });
        pods++;
        break;
      case 'death':
        events.push({ ...base, kind: 'personnel.died', quantity: 1 });
        deaths++;
        break;
      case 'appointment':
        events.push({
          ...base,
          kind: 'governance.appointed',
          governorId: sequence,
          archetype: d.archetype as GovernorArchetype,
        });
        appointments++;
        break;
      default:
        throw Error('Unknown personnel movement');
    }
  }
  // Whole game days, with at most 100 buckets in long standing universes.
  const period = Math.max(1, Math.ceil((t.end - t.start) / (DAY * 100))) * DAY;
  return {
    M6: {
      all: foundryFlow([snapshot], window),
      weaponFoundry: foundryFlow([{ ...snapshot, events: foundry }], window),
      dismantled,
    },
    M7: { ...siegeRatios([snapshot], window), unfortified, unit: 'millionth of a fuel cell tonne' },
    M9: { ...personnelFlow([snapshot], window, period), observed: { pods, deaths, appointments } },
    M12: governorShares([snapshot], window),
  };
}
