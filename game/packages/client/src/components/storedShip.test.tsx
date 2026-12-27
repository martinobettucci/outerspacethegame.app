/** @verifies docs/BACKLOG.md#O1-89 | docs/DESIGN_SYSTEM_APP.md §14.5 */
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, expect, it, vi } from 'vitest';
import type { ShipView } from '../api';

const session = vi.hoisted(() => ({ lang: 'en' as 'en' | 'fr' }));
vi.mock('../i18n/session', async (original) => ({
  ...(await original<typeof import('../i18n/session')>()),
  useLanguage: () => session.lang,
}));
const { LifeSupport } = await import('./ShipReadouts');

/** A crewed hull whose reserves are still empty, as it leaves the yard. */
const hull = (patch: Partial<ShipView>) => ({
  id: 'hull', name: 'Spar', hullCategory: 'civil', hullSize: 's', status: 'docked', accessories: [], crewCount: 2,
  crewPeople: { human: 2, vess: 0, forged: 0 }, dockedBodyId: 'world', retrievesAt: null, custody: null,
  survival: { food_1: 0, food_2: 0, food_3: 0, water: 0, oxygen: 0, cells: 0, watch: null, standby: false },
  ...patch,
}) as unknown as ShipView;
const read = (patch: Partial<ShipView>) =>
  renderToStaticMarkup(<LifeSupport ship={hull(patch)} refresh={async () => {}} feedback={() => {}} />).replace(/<[^>]+>/g, ' ');

const cases = [
  ['en', 'In the warehouse · retrieve the ship from the Berth tab, then load its reserves.', 'Not ready to leave'],
  ['fr', 'À l’entrepôt · récupérez le vaisseau dans l’onglet Quai, puis chargez ses réserves.', 'Départ impossible'],
] as const;
beforeEach(() => { session.lang = 'en'; });

it.each(cases)('tells a stored crew how to come out (%s)', (lang, stored, unready) => {
  session.lang = lang;
  const panel = read({ status: 'warehoused' });
  expect(panel).toContain(stored);
  expect(panel).not.toContain(unready);
});

it.each(cases)('keeps the reason of a ship at its berth or on its way out (%s)', (lang, stored, unready) => {
  session.lang = lang;
  for (const patch of [{}, { status: 'warehoused', retrievesAt: '2100-01-01T00:00:00Z' }] as Partial<ShipView>[]) {
    expect(read(patch)).toContain(unready);
    expect(read(patch)).not.toContain(stored);
  }
});
