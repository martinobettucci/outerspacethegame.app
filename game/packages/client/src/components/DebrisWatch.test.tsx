/** @verifies docs/BACKLOG.md#O4-27 | docs/COMBAT.md §32 | docs/DAT.md §14.224 | docs/DESIGN_SYSTEM_APP.md §14.235 | docs/MANUAL_PLAN.md §10.212 */
/** @verifies docs/BACKLOG.md#O4-26 | docs/GAME_BOOK.md §22 | docs/FLIGHT.md §21 | docs/DESIGN_SYSTEM_APP.md §14.195 | docs/MANUAL_PLAN.md §10.173 */
/** @spec docs/BACKLOG.md#O1-67 | docs/GAME_BOOK.md §22 | docs/DAT.md §14.83 | docs/DESIGN_SYSTEM_APP.md §14.100 | docs/MANUAL_PLAN.md §10.82 */
/** @verifies docs/BACKLOG.md#O1-67 | docs/GAME_BOOK.md §22 | docs/DAT.md §14.83 | docs/DESIGN_SYSTEM_APP.md §14.100 | docs/MANUAL_PLAN.md §10.82 */
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { GEAR, JUNK_HIT_MAX_HP, junkHitHp, junkWearHpPerDay } from '@atg/shared';
import type { JunkFieldView, ShipView } from '../api';
import { debrisFamilies, debrisFamily } from '../scenes/debrisField';
import { cargoWords, debrisLabels } from '../i18n/debrisLabels';
import { DebrisWatch } from './DebrisWatch';

const session = vi.hoisted(() => ({ lang: 'en' as 'en' | 'fr' }));
vi.mock('../i18n/session', async (load) => ({
  ...(await load<typeof import('../i18n/session')>()),
  useLanguage: () => session.lang,
}));
vi.mock('../scenes/three/VesselStage', () => ({ hullPortrait: () => '' }));
afterEach(() => { session.lang = 'en'; });

const field = { id: 'private-field', x: 50, y: 20, amountT: 1234.5 } as JunkFieldView;
const ship = (over: Partial<ShipView> = {}) =>
  ({ id: 'a', name: 'Spar', x: 60, y: 20, status: 'idle', hullCategory: 'cargo', hullSize: 's', crewCount: 1, ...over }) as ShipView;
const render = (fleet: ShipView[]) =>
  renderToStaticMarkup(<DebrisWatch field={field} fleet={fleet} codes={new Map([[field.id, 'ABC123']])} select={() => {}} />);

describe('Debris card', () => {
  it.each(['en', 'fr'] as const)('gives the mass, the danger, the equipment and one order in %s', (lang) => {
    session.lang = lang;
    const words = debrisLabels[lang],
      html = render([ship({ junkCollector: true })]);
    const text = html.replace(/<[^>]+>/g, ' ');
    expect(text).toContain(words.families[debrisFamily(field.id)]);
    expect(text).toContain('ABC123');
    expect(text).not.toContain('private-field');
    expect(text).toContain(words.tonnes(1234.5));
    // The two costs of the shared rule, each once: one passage, one day.
    expect(text.split(words.hit(junkHitHp(1234.5)))).toHaveLength(2);
    expect(text.split(words.wear(junkWearHpPerDay(1234.5)))).toHaveLength(2);
    expect(junkHitHp(1234.5)).toBe(JUNK_HIT_MAX_HP);
    expect(text).toContain(words.collector);
    expect(text).not.toContain(words.noCollector);
    expect(html.match(/<button/g)).toHaveLength(1);
    expect(html).toContain('aria-expanded="false"');
    expect(text).toContain(words.send);
  });
  it.each(['en', 'fr'] as const)('says when no hull can collect and where the collector is made in %s', (lang) => {
    session.lang = lang;
    const words = debrisLabels[lang],
      text = render([ship()]).replace(/<[^>]+>/g, ' ');
    expect(text).toContain(words.noCollector);
    expect(text).toContain(words.where(GEAR.junk_collector!.fabricatorMinLevel!));
    expect(GEAR.junk_collector!.fabricator).toBe('workshop');
    expect(render([])).toContain(words.noShip);
    expect(render([])).not.toContain('<button');
  });
  it('has the same keys and a distinct name for each family in both languages', () => {
    expect(Object.keys(debrisLabels.fr)).toEqual(Object.keys(debrisLabels.en));
    for (const { families } of Object.values(debrisLabels))
      expect(new Set(debrisFamilies.map((f) => families[f])).size).toBe(debrisFamilies.length);
  });
});

it.each(['en', 'fr'] as const)('shows closed cargo separately from dangerous fragments in %s', lang => {
  session.lang = lang;
  const words = debrisLabels[lang];
  const loaded = { ...field, amountT: 0, floating: { ore: 1.5, water: 0.45 } };
  const show = (point: JunkFieldView) => renderToStaticMarkup(
    <DebrisWatch field={point} fleet={[ship({ x: field.x })]} codes={new Map([[field.id, 'ACC']])} select={() => {}} />);
  const html = show(loaded);
  expect(html).toContain(lang === 'fr' ? 'Minerai' : 'Ore');
  expect(html).toContain(lang === 'fr' ? '0,45' : '0.45');
  expect(html).not.toContain(words.noCollector);
  expect(html).not.toContain(words.pass);
  expect(html).not.toContain(words.stay);
  expect(html).not.toContain(field.id);
  const distant = show({ ...field, amountT: 0 });
  expect(distant).toContain(words.send);
  expect(distant).not.toContain(cargoWords[lang].closed);
  expect(distant).not.toContain(words.noCollector);
  expect(distant).not.toContain(words.pass);
  const mixed = show({ ...loaded, amountT: 10 });
  expect(mixed).toContain(words.hit(junkHitHp(10)));
  expect(mixed).toContain(words.wear(junkWearHpPerDay(10)));
  expect(mixed).not.toContain(words.noCollector);
});
