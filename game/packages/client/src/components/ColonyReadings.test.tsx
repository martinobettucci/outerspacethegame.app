/** @spec docs/BACKLOG.md#O5-39 | docs/GAME_BOOK.md §10 | docs/DESIGN_GUIDE.md §3.2-v2 n | docs/DAT.md §14.180 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.180 | docs/MANUAL_PLAN.md §10.157 */
/** @verifies docs/BACKLOG.md#O5-39 | docs/GAME_BOOK.md §10 | docs/DESIGN_GUIDE.md §3.2-v2 n | docs/DAT.md §14.180 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.180 | docs/MANUAL_PLAN.md §10.157 */
/** @spec docs/BACKLOG.md#O5-38 | docs/DAT.md §14.173 | docs/DESIGN_SYSTEM_APP.md §14.174 | docs/MANUAL_PLAN.md §10.152 */
/** @verifies docs/BACKLOG.md#O5-38 | docs/DESIGN_GUIDE.md §3.4.1 | docs/DAT.md §14.173 | docs/DESIGN_SYSTEM_APP.md §14.174 */
/** @spec docs/BACKLOG.md#O5-35 | docs/BACKLOG.md#O5-37 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.154 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.158 | docs/MANUAL_PLAN.md §10.135 */
/** @verifies docs/BACKLOG.md#O5-35 | docs/BACKLOG.md#O5-37 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.154 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.158 | docs/MANUAL_PLAN.md §10.135 */
/** @spec docs/BACKLOG.md#O2-54 | docs/DESIGN_GUIDE.md §§4.2, 4.4, 6.0 | docs/DAT.md §14.159 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.146, 14.163 | docs/MANUAL_PLAN.md §10.140 */
/** @verifies docs/BACKLOG.md#O2-54 | docs/DESIGN_GUIDE.md §§4.2, 4.4, 6.0 | docs/DAT.md §14.159 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.146, 14.163 | docs/MANUAL_PLAN.md §10.140 */
/** @spec docs/BACKLOG.md#O1-100 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_GUIDE.md §3.2-v2/§4.2 | docs/DESIGN_SYSTEM_APP.md §14.154 | docs/MANUAL_PLAN.md §10.98 */
/** @verifies docs/BACKLOG.md#O1-100 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_GUIDE.md §3.2-v2/§4.2 | docs/DESIGN_SYSTEM_APP.md §14.154 | docs/MANUAL_PLAN.md §10.98 */
import { noTeam } from '../i18n/noTeam';
import { FORECAST_DAYS } from '@atg/shared';
/** @verifies docs/BACKLOG.md#O1-101 | docs/DESIGN_SYSTEM_APP.md §14.155 */
/** @verifies docs/BACKLOG.md#O5-27 | docs/DESIGN_SYSTEM_APP.md §14.117/14.150 */
/** @verifies docs/BACKLOG.md#O2-39 | docs/DAT.md §14.98 | docs/DESIGN_SYSTEM_APP.md §14.117 */
/** @verifies docs/BACKLOG.md#O5-24 | docs/DESIGN_SYSTEM_APP.md §14.121 */
/** @verifies docs/BACKLOG.md#O1-71 | docs/GAME_BOOK.md §10 | docs/DESIGN_SYSTEM_APP.md §14.98 | docs/MANUAL_PLAN.md §10.80 */
/** @spec docs/BACKLOG.md#O1-50 | docs/DESIGN_SYSTEM.md §§3, 6–8 | docs/DESIGN_SYSTEM_APP.md §§5, 14.45, 14.51, 14.55, 14.81 | docs/MANUAL_PLAN.md §§5–6 */
/** @verifies docs/BACKLOG.md#O1-50 | docs/DESIGN_SYSTEM.md §§3, 6–8 | docs/DESIGN_SYSTEM_APP.md §§5, 14.45, 14.51, 14.55, 14.81 | docs/MANUAL_PLAN.md §§5–6 */
import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import type { PlanetBuilding, PlanetDetail } from '../api';
import { LastDeparture } from './LastDeparture';
import { airTime } from '../broadcast/copy';
import { CustodyArchive } from '../custody/CustodyArchive';
import { Observation } from '../diplomacy/Report';
import { Atmosphere } from '../engineering/Atmosphere';
import { LanguageScope } from '../i18n/session';
import { EfficiencyCurve } from './EfficiencyCurve';
import { OperationTimer } from './OperationTimer';
import { PlanetStats } from './PlanetStats';
import { followEntry } from './refusal';
import { leftBehind } from './residents';
import { GracePlaque, PlacementHint, ToneIcon } from './SurfaceNotes';
import { unseenRows, WorksCue } from './WorksList';

// Static markup has no document to receive a portal.
vi.mock('react-dom', async (original) => ({
  ...(await original<typeof import('react-dom')>()),
  createPortal: (node: ReactNode) => node,
}));
vi.stubGlobal('document', { body: {} });

type Lang = 'en' | 'fr';
const plain = (html: string) => html.replace(/[\s\u00a0\u202f]+/g, ' ');
const show = (node: ReactNode, lang: Lang = 'en') =>
  plain(renderToStaticMarkup(<LanguageScope lang={lang}>{node}</LanguageScope>));

const DRY = '2026-12-25T21:07:00.000Z';

/** The peoples block of a world where nobody but humans lives. */
function humansOnly(human: { children: number; actives: number; seniors: number }) {
  const nobody = { children: 0, actives: 0, seniors: 0 };
  return {
    counts: { human, forged: nobody, vess: nobody }, forged: { awake: 0, standby: 0, maintained: 1 },
    table: { served: { human: 0.3, vess: 0 }, eaten: { human: { food_2: 0.3 }, vess: {} } },
    needs: { food: 0.3, meals: { human: 0.3, vess: 0 }, water: 0.3, oxygen: 0, cells: 0, coolant: 0, parts: 0 },
    next: null, workshop: { capacity: 0, order: 0, overhauls: 0, hold: null, crew: { state: 'none', crew: 0, best: 0 },
      recycle: { order: 0, today: { worn: 0, inService: 0 }, posts: 0 } }, silicon: null,
  };
}

function world(change: Record<string, unknown> = {}): PlanetDetail {
  const forecast = { amountT: 40, ratePerDay: 1, dryAt: null, deathAt: null, instantDeath: false };
  return {
    id: 'home', name: 'Kepler', climate: 'temperate', population: 343.7, popCap: 1200, illness: 0.02,
    pyramid: { children: 90, actives: 190, seniors: 64 },
    ageForecast: {
      movements: {
        human: { born: 1.26, toActives: 4.5, toSeniors: 3.16, seniorDeaths: 2.13 },
        vess: { born: 0, toActives: 0, toSeniors: 0, seniorDeaths: 0 },
        forged: { built: 0, worn: 0, overhauled: 0 },
      },
      points: FORECAST_DAYS.map(day => ({ day, population: 343.7,
        residents: humansOnly({ children: 90, actives: 189.7, seniors: 64 }).counts })),
    },
    survivalForecasts: {
      water: { ...forecast, family: 'water', state: 'stable' },
      food: { ...forecast, family: 'food', state: 'projected', ratePerDay: -2, dryAt: DRY },
      oxygen: null,
    },
    demographics: {
      consumingIdleShare: 0.5, employedActives: 0, employmentRate: 0, unemploymentRate: 1, meanEfficiency: 0.7,
      clinicLevel: 0, clinicReduction: 0, effectiveIllness: 0.02, residentialLevel: 0, efficiencyModulator: 1,
      lifeModulator: 1, growthModulator: 1, birthsPerDay: 1.26,
    },
    peoples: humansOnly({ children: 90, actives: 190, seniors: 64 }), clockDeadlines: {},
    stock: {}, buildings: [],
    storageU: 0.5, storageCapT: 1000, storageUsedT: 500, storagePooledT: 0, storageNext: null,
    ...change,
  } as unknown as PlanetDetail;
}
const ledger = (lang: Lang, change?: Record<string, unknown>) =>
  show(<PlanetStats planet={world(change)} lang={lang} onClose={() => undefined} />, lang);
const alert = (html: string, tone: string) =>
  html.split('<article').find((part) => part.includes(`ls-survival-alert" data-tone="${tone}"`)) ?? '';
const TRIANGLE = /lucide-(?:triangle-alert|alert-triangle)/;

describe('planet ledger', () => {
  it.each(['en', 'fr'] as const)('shows the remaining supplies counted in the forecast separately from daily rates (%s)', lang => {
    const training = { charged: { food_2: 0.00225, fuel_cells: 0.000125 }, cellsPerDay: 0.00025, kept: {} };
    const html = ledger(lang, { table: { training } });
    const line = html.split('data-testid="school-forecast"')[1]?.split('</p>')[0]?.replace(/<[^>]+>/g, '');
    expect(line).toMatch(lang === 'fr'
      ? /Formation.*prévisions.*Conserves.*2,25 kg.*Piles.*125 g/
      : /Training.*forecast.*Preserved food.*2.25 kg.*Fuel cells.*125 g/);
    expect(line).not.toContain('250 g');
    expect(ledger(lang, { table: { training: { ...training, charged: {} } } })).not.toContain('school-forecast');
    expect(ledger(lang)).not.toContain('school-forecast');
  });

  it('keeps the warning triangle for a reserve that runs out', () => {
    const html = ledger('en');
    expect(alert(html, 'success')).toContain('Stable');
    expect(alert(html, 'success')).not.toMatch(TRIANGLE);
    expect(alert(html, 'success')).toContain('lucide-circle-check');
    expect(alert(html, 'warning')).toMatch(TRIANGLE);
  });

  it('counts whole residents, as the rest of the bridge does', () => {
    expect(ledger('en')).toContain('>344k</strong>');
    expect(ledger('en')).not.toContain('343.7');
    expect(ledger('fr')).toContain('>344k</strong>');
    expect(ledger('fr', { popCap: 1200.4 })).toContain('1 200k ');
  });

  it('keeps the decimals of a rate', () => {
    expect(ledger('en')).toContain('1.26k /day');
    expect(ledger('fr')).toContain('1,26k');
  });

  it('reads kilograms where a tonne would round to nothing', () => {
    const { food } = world().survivalForecasts;
    expect(ledger('en', { survivalForecasts: { food: { ...food, ratePerDay: -0.033 } } })).toContain('-33 kg /day');
  });

  it('names who is lost when a reserve does not feed everyone', () => {
    const { food } = world().survivalForecasts;
    const deadly = { survivalForecasts: { food: { ...food, deathAt: DRY } } };
    expect(ledger('en', deadly)).not.toMatch(/UTC · Humans/);
    const some = { children: 0, actives: 5, seniors: 0 };
    const base = humansOnly({ children: 90, actives: 190, seniors: 64 });
    const peoples = { ...base, counts: { ...base.counts, forged: some, vess: some },
      needs: { ...base.needs, meals: { human: 0.3, vess: 0.004 } }, table: { ...base.table, served: { human: 0.2, vess: 0.004 } } };
    expect(ledger('en', { ...deadly, peoples })).toContain('Dec 25, 2026, 21:07 UTC · Humans<');
    expect(ledger('fr', { ...deadly, peoples })).toContain('21:07 UTC · Humains<');
    // Both peoples miss meals: both are named.
    expect(ledger('en', { ...deadly, peoples: { ...peoples, table: { ...peoples.table, served: { human: 0.2, vess: 0.002 } } } }))
      .toContain('21:07 UTC · Humans, Vess<');
  });

  it('dates a reserve in UTC and says so', () => {
    expect(ledger('en')).toContain('Dec 25, 2026, 21:07 UTC');
    expect(ledger('fr')).toContain('25 déc. 2026, 21:07 UTC');
  });

  it.each(['en', 'fr'] as const)('shows works on both population and employment, without inventing a building shift · %s', lang => {
    const demographics = { ...world().demographics, onWorks: 12, waitingOnWorks: 3, employedActives: 9 };
    const html = ledger(lang, { demographics, worksStore: { freeWorkers: 17 } });
    for (const tab of ['population', 'work']) {
      const part = html.split('data-panel="' + tab + '"')[1]!.split('role="tabpanel"')[0]!;
      expect(part).toContain(lang === 'fr' ? 'Adultes sur les chantiers' : 'Adults on works');
      for (const n of [12, 3, 17]) expect(part).toContain('<dd>' + n + 'k</dd>');
    }
    expect(html).toContain(lang === 'fr' ? '<dd>Aucune équipe en activité</dd>' : '<dd>No active shifts</dd>');
  });

  it.each(['en', 'fr'] as const)('shows zero on the farm and how to restore the food reserve · %s', lang => {
    const words = noTeam[lang];
    const farm = { key: 'farm', recipe: 'food_2', level: 3, id: 'field', status: 'active', workforce: 0,
      workforceOptimal: 250, workforceU: 0, limiting: 'no_team', effBatchesPerDay: 0 };
    const html = ledger(lang, { buildings: [farm], workforceAssignable: 190 });
    const row = html.split('<tr>').slice(1).find(t => t.includes(words.stop))!.split('</tr>')[0]!;
    expect(row).toContain(words.assign);
    expect(row).not.toMatch(/1[34] ?%/);
    expect(row.match(/>0 ?%<\/td>/g)).toHaveLength(2);
    const alarm = html.split('data-testid="survival-alarms"')[1]!.split('</section>')[0]!;
    expect(alarm).toContain(words.stop);
    expect(alarm).toContain(words.assign);
    expect(alarm).toContain('21:07 UTC');
    const away = ledger(lang, { buildings: [{ ...farm, workforce: 10 }],
      demographics: { ...world().demographics, onShift: 0, employedActives: 10 } });
    expect(away).toContain(words.away);
    expect(away).toContain(lang === 'fr' ? 'Aucune équipe en activité' : 'No active shifts');
  });

  it('gives no mean efficiency to an empty shift', () => {
    const html = ledger('en');
    expect(html).toContain('<dd>No active shifts</dd>');
    expect(html).not.toContain('70.0%');
    expect(html).not.toContain('0.700');
    expect(ledger('fr')).toContain('<dd>Aucune équipe en activité</dd>');
  });

  it('still reads the mean of a working shift', () => {
    const demographics = { ...world().demographics, employedActives: 15, meanEfficiency: 0.883 };
    const html = ledger('en', { demographics });
    expect(html).toContain('<dd>88.3%</dd>');
    // The births say it in words too, never as a bare symbol (O1.97).
    expect(html).toContain('<dt>Work efficiency 88.3%</dt>');
    expect(html).not.toContain('0.883');
    expect(html).not.toContain('No active shifts');
  });
});

describe('work timer', () => {
  const timer = <OperationTimer label="Depot" completesAt={DRY} />;

  it('ends at a named UTC hour, whatever the zone of the device', () => {
    expect(show(timer)).toContain('Dec 25, 21:07 UTC</time>');
    expect(show(timer)).toContain('title="Dec 25, 2026, 21:07:00 UTC"');
    expect(show(timer, 'fr')).toContain('25 déc., 21:07 UTC</time>');
  });
});

describe('active works', () => {
  const rows = [0, 1, 2, 3].map((n) => ({ top: 4 + n * 57, bottom: 4 + n * 57 + 53 }));

  it('counts the works outside the window on each side', () => {
    expect(unseenRows(rows, { top: 0, bottom: 119 })).toEqual({ above: 0, below: 2 });
    expect(unseenRows(rows, { top: 114, bottom: 233 })).toEqual({ above: 2, below: 0 });
    expect(unseenRows(rows, { top: 57, bottom: 176 })).toEqual({ above: 1, below: 1 });
  });

  it('counts a cut row and forgives a fraction of a pixel', () => {
    expect(unseenRows(rows, { top: 0, bottom: 140 })).toEqual({ above: 0, below: 2 });
    expect(unseenRows(rows, { top: 0, bottom: 227.5 })).toEqual({ above: 0, below: 0 });
  });

  it('says how many wait and in which direction', () => {
    const cue = (above: number, below: number, lang: Lang = 'en') =>
      show(<WorksCue unseen={{ above, below }} onPress={() => undefined} />, lang);
    expect(cue(0, 2)).toMatch(/<button type="button".*2 more below<\/button>/);
    expect(cue(2, 0)).toContain('2 more above');
    expect(cue(1, 1)).toContain('1 more below');
    expect(cue(0, 2, 'fr')).toContain('2 de plus en bas');
    expect(cue(2, 0, 'fr')).toContain('2 de plus en haut');
    expect(cue(0, 0)).toBe('');
  });
});

describe('colony notes', () => {
  it('ends the protection at an hour', () => {
    expect(show(<GracePlaque until={DRY} />)).toContain('Dec 25, 21:07 UTC</time>');
    expect(show(<GracePlaque until={DRY} />, 'fr')).toContain('25 déc., 21:07 UTC</time>');
  });

  it('names the card in hand instead of asking for one', () => {
    const hint = (lang: Lang) => show(<PlacementHint building="depot" onCancel={() => undefined} />, lang);
    expect(hint('en')).toContain('Placing depot. Click a free tile to build.');
    expect(hint('en')).not.toContain('Select a card');
    expect(hint('fr')).toContain('Carte « dépôt » choisie. Cliquez sur une case libre pour construire.');
  });

  it('checks a sound line and warns about the others', () => {
    expect(show(<ToneIcon tone="success" size={13} />)).toContain('lucide-circle-check');
    expect(show(<ToneIcon tone="warning" size={13} />)).toMatch(TRIANGLE);
    expect(show(<ToneIcon tone="danger" size={13} />)).toMatch(TRIANGLE);
  });
});

describe('refused shift', () => {
  it('brings the locked key into view for a refused entry only', () => {
    const scrollIntoView = vi.fn();
    const entered = followEntry();
    entered(false, 15, { scrollIntoView });
    entered(false, 9, { scrollIntoView });
    entered(true, 99, null);
    expect(scrollIntoView).not.toHaveBeenCalled();
    entered(true, 999, { scrollIntoView });
    expect(scrollIntoView.mock.calls).toEqual([[{ block: 'nearest' }]]);
  });

  it('leaves the panel where it is when the limit falls under an untouched entry', () => {
    const scrollIntoView = vi.fn();
    const entered = followEntry();
    entered(false, 80, { scrollIntoView });
    entered(true, 80, { scrollIntoView });
    expect(scrollIntoView).not.toHaveBeenCalled();
    entered(true, 81, { scrollIntoView });
    expect(scrollIntoView).toHaveBeenCalledOnce();
  });
});

describe('residents left on the ground', () => {
  it('leaves nobody behind when the last whole resident boards', () => {
    // The world is released: a rounded crumb must not read as one resident.
    expect(leftBehind(120.7, 120)).toBe(0);
    expect(leftBehind(121, 120)).toBe(1);
    expect(leftBehind(343.7, 120)).toBe(224);
  });

  it('writes both capacities of a terraformer alike', () => {
    const planet = world({
      size: 'l', quality: 'D', popCap: 3400,
      civil: { completedAt: null, artificial: false, cycle: null },
      tech: { unlocked: ['terraformer'], maskAllowed: ['terraformer'] },
    });
    const site = { id: 't', status: 'active' } as unknown as PlanetBuilding;
    const text = (lang: Lang) =>
      show(<Atmosphere world={planet} site={site} scale={1} refresh={async () => undefined} locate={() => undefined} />, lang);
    expect(text('en')).toMatch(/>3,400k → \d+,\d{3}k</);
    expect(text('fr')).toMatch(/>3 400k → \d+ \d{3}k</);
  });

  it('counts the losses of an observed world in whole people', () => {
    const report = {
      tiles: 9, tilesUsed: 1, populationEstimate: 343.7,
      demographicHistory: {
        deaths: { children: 1.42, actives: 1203.6, seniors: 0.2 },
        exodus: { children: 2, actives: 3, seniors: 4 },
      },
    };
    const text = (lang: Lang) => show(<Observation report={report as never} />, lang).replace(/<[^>]+>/g, '');
    expect(text('en')).toMatch(/ · 1k children · 1,204k active · 0 seniors/);
    expect(text('fr')).toMatch(/ · 1k \S+ · 1 204k /);
  });
});

describe('dates away from the colony', () => {
  it('stamps a bulletin from the epoch the server sends', () => {
    expect(airTime('en', Date.parse(DRY)).map(plain)).toEqual(['Dec 25, 21:07 UTC', 'Dec 25, 2026, 21:07:00 UTC']);
    expect(plain(airTime('fr', Date.parse(DRY))[0])).toBe('25 déc., 21:07 UTC');
  });

  it('announces the clock the custody receipts are written in', () => {
    const archive = (language: Lang) =>
      plain(renderToStaticMarkup(
        <CustodyArchive history={{ page: 0, total: 0, entries: [], namedIn: [] }} limit={12} busy={false}
          language={language} nowMs={0} onPage={() => undefined} onRelease={() => undefined} />,
      ));
    expect(archive('en')).toContain('All dates are real dates, in UTC.');
    expect(archive('fr')).toContain('Toutes les dates sont réelles, en UTC.');
  });
});

describe('the percent sign on a screen', () => {
  const raw = (lang: Lang) => renderToStaticMarkup(<LanguageScope lang={lang}><EfficiencyCurve u={0.7} label="Staff" /></LanguageScope>);
  it('follows the language, and no stray mark stands before it', () => {
    expect(raw('en')).toContain('u = 70%');
    expect(raw('fr')).toContain('u = 70\u00a0%');
    for (const lang of ['en', 'fr'] as const) expect(raw(lang)).not.toMatch(/\$\s?%/);
  });
});

describe('Forged in Planet stats', () => {
  function mixed(overhauled = 0) {
    const home = world();
    home.ageForecast.movements.forged = { worn: 0.223, overhauled, built: 0 };
    home.ageForecast.movements.human.born = 1;
    home.ageForecast.movements.vess.born = 0.26;
    home.peoples.counts.forged = { children: 0, actives: 22, seniors: 32 };
    home.peoples.forged = { awake: 22, standby: 0, awakeShare: 1, maintained: 1 };
    for (const point of home.ageForecast.points) {
      point.residents.forged = { children: 0, actives: 22.3, seniors: 31.7 };
      point.residents.human = { children: 90, actives: 167.4, seniors: 32.3 };
    }
    return { ...home };
  }
  it.each(['en', 'fr'] as const)('separates the pyramid, wear, standby and births · %s', lang => {
    const html = ledger(lang, mixed());
    const words = (s: string) => s.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ');
    const pyramid = words(html.split('data-testid="population-pyramid"')[1]!.split('</article>')[0]!);
    expect(pyramid).toMatch(lang === 'fr' ? /Humains et Vess.*Seniors 32k/ : /Humans and Vess.*Seniors 32k/);
    expect(pyramid).toMatch(lang === 'fr' ? /Forgés.*Total 54k.*En service 22,3k.*Usés 31,7k/ : /Forged.*Total 54k.*In service 22.3k.*Worn out 31.7k/);
    const births = words(html.split('data-testid="birth-split"')[1]!.split('</article>')[0]!);
    expect(births).toMatch(lang === 'fr' ? /Humains 1k.*Vess 0,26k.*Forgés 0/ : /Humans 1k.*Vess 0.26k.*Forged 0/);
    expect(html.match(/data-testid="forged-warning"/g)).toHaveLength(1);
    expect(html).not.toContain('data-testid="go-workshop"');
    expect(html).not.toContain('role="alert"');
  });
  it('clears the notice and deadline when the crew catches up, even at a high worn share', () => {
    const html = ledger('en', mixed(4));
    expect(html).not.toContain('data-testid="forged-warning"');
    expect(html).not.toContain('100 d in game');
    expect(html).toContain('No net loss');
    expect(ledger('fr', mixed(4))).toContain('Aucune perte nette');
  });
});

it('separates the living and the two Forged states in the last departure review', () => {
  const html = show(<LastDeparture name="Home" crew={{ children: 1, actives: 17, seniors: 8 }}
    forged={{ actives: 10, seniors: 5 }} valid busy={false} cancel={() => {}} confirm={() => {}} />)
    .replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ');
  expect(html).toMatch(/1k children · 7k working adults · 3k seniors.*Forged.*Total 15k.*In service 10k.*Worn out 5k/);
});
