/** @spec docs/BACKLOG.md#O1-85 | docs/DESIGN_SYSTEM_APP.md §14.139 */
/** @verifies docs/BACKLOG.md#O1-85 | docs/DESIGN_SYSTEM_APP.md §14.139 */
/** A lot on the exchange says what it is for, in its list and before its price. */
import { purposeOf, type ExchangeLot } from '@atg/shared';
import { afterEach, describe, expect, it } from 'vitest';
import { mountScreen, type LiveScreen } from '../testkit/liveScreen';
import { LotLabel, LotPreview } from './controls';

let screen: LiveScreen | null = null;
afterEach(async () => {
  await screen?.close();
  screen = null;
});
const lot = (kind: ExchangeLot['kind'], key: string, more: Partial<ExchangeLot> = {}) =>
  ({ kind, key, id: key, name: key, ...more }) as ExchangeLot;
const lines = () => screen!.all('.purpose-line').map((e) => e.textContent);
const said = () => screen!.all('.about-purpose').map((e) => e.textContent);

describe('A lot of the exchange (§14.139)', () => {
  it.each([
    ['item', 'repair_kit', 'gear'],
    ['unit', 'tank_ground', 'unit'],
    ['ship', 'combat_s', 'hull'],
  ] as const)('shows the sentence of a %s under its name, and in full when inspected', async (kind, key, about) => {
    screen = await mountScreen(<LotLabel lot={lot(kind, key)} />);
    expect(lines()).toEqual([purposeOf(about, key, 'en')]);
    await screen.close();
    screen = await mountScreen(<LotPreview lot={lot(kind, key)} />);
    expect(said()).toEqual([purposeOf(about, key, 'en')]);
    expect(lines()).toEqual([]);
  });

  it('adds what the building is for under a printed plan', async () => {
    screen = await mountScreen(<LotPreview lot={lot('item', 'plan_mine')} />);
    expect(said()).toEqual([purposeOf('gear', 'plan_mine', 'en'), purposeOf('building', 'mine', 'en')]);
  });

  it('says nothing about a person or a world', async () => {
    screen = await mountScreen(<LotLabel lot={lot('planet', 'arid', { name: 'Velix' })} />);
    expect(lines()).toEqual([]);
  });
});
