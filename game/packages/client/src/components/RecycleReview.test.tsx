/** @verifies docs/BACKLOG.md#O1-110 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.196 | docs/MANUAL_PLAN.md §10.174 */
/** @spec docs/BACKLOG.md#O5-44 | docs/DESIGN_SYSTEM_APP.md §14.193 | docs/MANUAL_PLAN.md §10.171 */
/** @verifies docs/BACKLOG.md#O5-44 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.193 | docs/MANUAL_PLAN.md §10.171 */
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { emptyResidents } from '@atg/shared';
import type { PlanetDetail } from '../api';
import { LanguageScope } from '../i18n/session';
import { peopleLabels } from '../i18n/peopleLabels';
import { RecycleSummary } from './RecycleReview';
import { WorkshopDesk } from './WorkshopDesk';

type Lang = 'en' | 'fr';
const plain = (html: string) => html.replace(/[\s\u00a0\u202f]+/g, ' ');
const text = (html: string) => plain(html.replace(/<[^>]*>/g, ' ')).replace(/ +/g, ' ');
const nobody = { children: 0, actives: 0, seniors: 0 };
const forged = { children: 0, actives: 40, seniors: 8 };

function world(change: { order?: number; posts?: number; today?: { worn: number; inService: number } } = {},
  extra: Partial<PlanetDetail> = {}): PlanetDetail {
  return {
    id: 'home', name: 'Cinder', climate: 'hot', population: 500, clockDeadlines: {}, buildings: [],
    pyramid: { children: 100, actives: 300, seniors: 100 },
    peoples: {
      counts: { human: nobody, vess: nobody, forged }, boardable: emptyResidents(),
      forged: { awake: 40, standby: 0, awakeShare: 1, maintained: 1 },
      needs: { food: 0, meals: { human: 0, vess: 0 }, water: 0, oxygen: 0, cells: 0, coolant: 0, parts: 0 },
      next: null,
      workshop: { capacity: 4, order: 0, overhauls: 0, hold: null, crew: { state: 'best', crew: 28, best: 28 },
        recycle: { order: change.order ?? 0, posts: change.posts ?? 0, today: change.today ?? { worn: 0, inService: 0 } } },
      table: { served: { human: 0, vess: 0 }, eaten: { human: {}, vess: {} } },
    },
    ...extra,
  } as unknown as PlanetDetail;
}
const panel = (lang: Lang, planet = world()) =>
  plain(renderToStaticMarkup(<LanguageScope lang={lang}><WorkshopDesk planet={planet} lang={lang} /></LanguageScope>));
const summary = (lang: Lang, count: number, planet = world()) =>
  renderToStaticMarkup(<LanguageScope lang={lang}><RecycleSummary planet={planet} count={count} /></LanguageScope>);

describe('the recycling order in the workshop', () => {
  it('stands in the same block, with its own number and key, in both languages', () => {
    expect(panel('en')).toContain('aria-label="Forged to recycle (thousands)"');
    expect(panel('en')).toMatch(/<button[^>]*>Recycle<\/button>/);
    expect(panel('fr')).toContain('aria-label="Forgés à recycler (milliers)"');
    expect(panel('fr')).toMatch(/<button[^>]*>Recycler<\/button>/);
    expect(panel('en')).not.toContain('Still to recycle');
    expect(panel('en')).not.toContain('Stop recycling');
    // The key that takes residents apart is marked as destroying (§14.112).
    expect(panel('en')).toMatch(/<button[^>]*ls-button--danger[^>]*>Recycle<\/button>/);
  });

  it('says what is still to recycle and offers to stop it', () => {
    const html = panel('en', world({ order: 12.5 }));
    expect(html).toMatch(/Still to recycle<\/dt><dd>12\.5k</);
    expect(html).toContain('Stop recycling');
    expect(panel('fr', world({ order: 12.5 }))).toContain('Arrêter le recyclage');
  });

  it('is closed without a crew, and absent from a world without Forged', () => {
    const idle = world();
    idle.peoples.workshop.capacity = 0;
    expect(panel('en', idle).match(/<button[^>]*>Recycle<\/button>/)![0]).toContain('disabled');
    const nobodyForged = world();
    nobodyForged.peoples.counts.forged = nobody;
    expect(panel('en', nobodyForged)).not.toContain('Forged to recycle');
  });

  it('keeps the two languages with the same keys', () => {
    const keys = (value: unknown): unknown => value && typeof value === 'object'
      ? Object.fromEntries(Object.entries(value).map(([key, inner]) => [key, keys(inner)])) : typeof value;
    expect(keys(peopleLabels.fr)).toEqual(keys(peopleLabels.en));
  });
});

describe('the review before the recycling order', () => {
  it('says who leaves, what comes back as icons and amounts, and how long', () => {
    const shown = text(summary('en', 12));
    expect(shown).toMatch(/Leaves the population 12k/);
    expect(shown).toMatch(/Worn out [\d.]+k.*In service [\d.]+k/);
    expect(shown).toMatch(/Comes back.*Light steel [\d.]+ (kg|T).*Silicon [\d.]+ (kg|T)/);
    expect(shown).not.toMatch(/Fuel cells/);
    expect(shown).toContain('in game');
    expect(summary('en', 12)).toContain('resource-steel_l.webp');
    expect(text(summary('fr', 12))).toMatch(/Quittent la population 12k.*Retour au magasin/);
  });

  it('counts the lost workers only when the free adults run out', () => {
    expect(text(summary('en', 30))).not.toContain('Workers lost');
    expect(text(summary('en', 30, world({ posts: 300 })))).toMatch(/Workers lost [12]\d(\.\d+)?k/);
    expect(text(summary('fr', 30, world({ posts: 300 })))).toContain('Postes vidés');
  });

  it('says that the last inhabitant stays when the order asks for all', () => {
    const small = world({}, { population: 48 });
    expect(text(summary('en', 100, small))).toMatch(/Leaves the population 47k.*last inhabitant stays/);
    expect(text(summary('en', 6, small))).not.toContain('last inhabitant');
  });
});
