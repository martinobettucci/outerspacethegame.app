/** @spec docs/BACKLOG.md#O2-55 | docs/GAME_BOOK.md §4 | docs/DESIGN_GUIDE.md §9.2 | docs/DAT.md §14.177 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.178 | docs/MANUAL_PLAN.md §10.155 */
/** @verifies docs/BACKLOG.md#O2-55 | docs/GAME_BOOK.md §4 | docs/DESIGN_GUIDE.md §9.2 | docs/DAT.md §14.177 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.178 | docs/MANUAL_PLAN.md §10.155 */
/** @spec docs/BACKLOG.md#O1-103 | docs/GAME_BOOK.md §4 | docs/DAT.md §14.156 | docs/SCHEMA.md §150 | docs/DESIGN_SYSTEM.md §1.5 | docs/DESIGN_SYSTEM_APP.md §14.160 | docs/MANUAL_PLAN.md §10.137 */
/** @verifies docs/BACKLOG.md#O1-103 | docs/GAME_BOOK.md §4 | docs/DAT.md §14.156 | docs/SCHEMA.md §150 | docs/DESIGN_SYSTEM.md §1.5 | docs/DESIGN_SYSTEM_APP.md §14.160 | docs/MANUAL_PLAN.md §10.137 */
/** @spec docs/BACKLOG.md#O1-102 | docs/GAME_BOOK.md §4 | docs/DAT.md §14.92 | docs/DESIGN_SYSTEM.md §1.5 | docs/DESIGN_SYSTEM_APP.md §14.97 | docs/MANUAL_PLAN.md §10.79 */
/** @verifies docs/BACKLOG.md#O1-102 | docs/GAME_BOOK.md §4 | docs/DAT.md §14.92 | docs/DESIGN_SYSTEM.md §1.5 | docs/DESIGN_SYSTEM_APP.md §14.97 | docs/MANUAL_PLAN.md §10.79 */
/** @spec docs/BACKLOG.md#O1-53 | docs/MANUAL_PLAN.md §§5/6/10.89 | docs/DESIGN_SYSTEM_APP.md §14.105 */
/** @verifies docs/BACKLOG.md#O5-22 | docs/DESIGN_GUIDE.md §4.1 | docs/MANUAL_PLAN.md §10.100 */
/** @verifies docs/BACKLOG.md#O1-53 | docs/MANUAL_PLAN.md §§5/6/10.89 | docs/DESIGN_SYSTEM_APP.md §14.105 */
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import * as shared from '@atg/shared';
import type { Language } from '../i18n/terms';
import { radarGuide } from '../i18n/radarGuide';
import { discoveryCopy } from './discoveryCopy';
import { pct } from './facts';
import { governanceCopy } from './governanceCopy';
import { BookLanguage, bookFor } from './language';
import { CODEX_SECTIONS } from './sections';

const LANGS = ['en', 'fr'] as const;
const read = (id: string, lang: Language) => {
  const { Body } = CODEX_SECTIONS.find((s) => s.id === id)!;
  return renderToStaticMarkup(
    <BookLanguage lang={lang}>
      <Body lang={lang} planetId={null} />
    </BookLanguage>,
  ).replace(/&#x27;/g, "'").replace(/&amp;/g, '&');
};
const rows = (html: string) => new Map(Array.from(html.matchAll(
  /<li class="ls-codex-fact"><span>([^<]+)<\/span><strong>([^<]+)<\/strong><\/li>/g,
), (match) => [match[1]!, match[2]!]));

describe('the two chapters sit beside flight', () => {
  it('lists discovery then governance, between flight and cargo', () => {
    const ids = CODEX_SECTIONS.map((s) => s.id);
    const flight = ids.indexOf('flight');
    expect(ids.slice(flight, flight + 4)).toEqual(['flight', 'discovery', 'governance', 'cargo']);
  });
  it.each(LANGS)('flight no longer repeats the radar or the probe order · %s', (lang) => {
    const flight = read('flight', lang);
    const copy = discoveryCopy[lang];
    for (const text of [copy.radarWay, copy.probes(shared.telescopeRangePc(1))])
      expect(flight).not.toContain(text);
    expect(flight).not.toContain('data-passage="probes"');
  });
  it.each(LANGS)('names no planet type, crystal or faction · %s', (lang) => {
    for (const id of ['discovery', 'governance'])
      expect(read(id, lang).replace(/<[^>]*>/g, ' ')).not.toMatch(
        /crystal|cristal|faction|crusader|charter|charte|wormhole|nova\b|volcanic|volcanique|toxic|toxique|barren|aride/i,
      );
  });
});

describe('discovery reads its figures from the shared rules', () => {
  it.each(LANGS)('explains live sight both in motion and at rest · %s', (lang) => {
    const copy = discoveryCopy[lang];
    expect(copy.radarWay).toContain(lang === 'fr' ? 'en vol comme à l’arrêt' : 'in flight and at rest');
    expect(copy.deep(shared.PROBE_SCAN_PC)).not.toMatch(/stopped|arrêtée/);
  });
  it.each(LANGS)('ranges and probe orders · %s', (lang) => {
    const copy = discoveryCopy[lang];
    const html = read('discovery', lang);
    const table = rows(html);
    expect(table.get(copy.exact.colony)).toBe(String(shared.BASE_SKY_PC));
    for (const level of [1, 2, 3])
      expect(table.get(copy.exact.telescope(level))).toBe(String(shared.telescopeRangePc(level)));
    expect(table.get(copy.exact.ship)).toBe(String(shared.SHIP_SCAN_PC));
    expect(table.get(copy.exact.probe)).toBe(String(shared.PROBE_SCAN_PC));
    for (const [i, starts] of shared.PROBE.startsPerDay.pad.entries()) expect(table.get(copy.exact.pads(i + 1))).toBe(String(starts));
    for (const text of [
      copy.telescope(shared.BASE_SKY_PC, shared.TELESCOPE_SCOPE_PC_PER_LEVEL),
      copy.deep(shared.PROBE_SCAN_PC),
      copy.science(shared.DEEP_SIGHT_BONUS_TIERS),
      copy.radar(shared.SHIP_SCAN_PC, shared.PROBE_SCAN_PC),
      copy.probes(shared.telescopeRangePc(1)),
    ])
      expect(html).toContain(text);
  });
  it.each(LANGS)('describes one level per step of the server, in order · %s', (lang) => {
    expect(discoveryCopy[lang].levels).toHaveLength(shared.INTEL_TIER_DEEP_SIGHT);
  });
});

describe('governance reads its figures from the shared rules', () => {
  it.each(LANGS)('seats, output and grades · %s', (lang) => {
    const copy = governanceCopy[lang];
    const html = read('governance', lang);
    const table = rows(html);
    const percent = bookFor(lang).pct;
    const medium = percent(shared.GOVERNANCE_UNDERSTAFFED_G.m);
    const large = percent(shared.GOVERNANCE_UNDERSTAFFED_G.l);
    expect(table.get(copy.exact.seats)).toBe(
      [shared.GOVERNORS_REQUIRED.s, shared.GOVERNORS_REQUIRED.m, shared.GOVERNORS_REQUIRED.l].join(' / '),
    );
    expect(table.get(copy.exact.short)).toBe(`${medium} / ${large}`);
    for (const text of [
      copy.seats(shared.GOVERNORS_REQUIRED.m, shared.GOVERNORS_REQUIRED.l),
      copy.short(medium, large),
      copy.grade(percent(shared.GOVERNANCE_RARITY_BONUS_PER_TIER)),
      copy.ship(1),
      copy.brings,
      copy.absence(medium, large),
      copy.forever,
    ])
      expect(html).toContain(text);
  });

  it('writes the multipliers of a voice with the decimal mark of the language', () => {
    for (const [lang, mark] of [['en', '.'], ['fr', ',']] as const) {
      const label = governanceCopy[lang].exact;
      const table = rows(read('governance', lang));
      expect(table.get(label.civicDecay)).toContain(`×2${mark}5`);
      expect(table.get(label.mercantile)).toContain(`×1${mark}5`);
    }
  });

  it('derives every row of the voices from the shared benefits applied on the server', () => {
    const label = governanceCopy.en.exact;
    const table = rows(read('governance', 'en'));
    const byVoice = (a: shared.Archetype, value: (g: shared.GovernancePrivileges) => string) =>
      Array.from({ length: shared.GOVERNANCE_PRIVILEGE_CAP }, (_v, i) =>
        value(shared.governancePrivileges(Array.from({ length: i + 1 }, () => a)))).join(' / ');
    expect(table.get(label.industrial)).toBe(byVoice('industrialist', (v) => pct(v.industrialDuration)));
    expect(table.get(label.military)).toBe(byVoice('militarist', (v) => pct(v.militaryInterval)));
    expect(table.get(label.diplomatic)).toBe(byVoice('diplomatic', (v) => `+${v.extraPings}`));
    expect(table.get(label.slots)).toBe(byVoice('diplomatic', (v) => `+${v.extraShares}`));
    expect(table.get(label.civicRisk)).toBe(byVoice('civic', (v) => `÷${1 / v.settlerRisk}`));
    expect(table.get(label.civicDecay)).toBe(byVoice('civic', (v) => `×${v.illnessDecay}`));
    expect(table.get(label.mercantile)).toBe(byVoice('mercantile', (v) => `×${v.mercantileLimit}`));
    expect(table.get(label.research)).toBe(byVoice('scientific', (v) => pct(v.scientificDiscount)));
    expect(table.get(label.cap)).toBe(pct(shared.MAX_RESEARCH_DISCOUNT));
    expect(table.get(label.scientist)).toBe(pct(shared.SPECIALITY_MAX_ROLL));
    expect(table.get(label.centre)).toBe(pct(shared.RESEARCH_CENTER_DISCOUNT));
    expect(table.get(label.retool)).toBe(`${shared.INSTANT_RETOOL_WINDOW_HOURS} ${label.hours}`);
  });
});

it.each(LANGS)('explains the dated book and its life on a probe · %s', lang => {
  const html = read('discovery', lang);
  expect(html).toContain(lang === 'fr' ? 'Journal de la sonde' : 'Probe journal');
  expect(html).toContain(bookFor(lang).pct(shared.JOURNAL_OPACITY));
  expect(html).toContain(lang === 'fr' ? 'berceau' : 'cradle');
  expect(html).toContain(lang === 'fr' ? 'carburant' : 'fuel');
});

it.each(LANGS)('teaches the chart, controls, levels and quiet time in %s', lang => {
  const guide = radarGuide[lang];
  const discovery = read('discovery', lang);
  const defense = read('combat', lang);
  expect(discovery).toContain(guide.chart);
  expect(discovery).toContain(guide.sight);
  expect(read('flight', lang)).toContain(guide.instrument);
  expect(read('cargo', lang)).toContain(guide.cargo);
  for (const paragraph of [guide.groups, guide.levels, guide.silence, guide.entries]) expect(defense).toContain(paragraph);
  for (const tier of [shared.INTEL_TIER_SILHOUETTE, shared.INTEL_TIER_DEVELOPMENT, shared.INTEL_TIER_STRATEGIC])
    expect(guide.levels).toContain(String(tier));
  expect(guide.silence).toContain(String(shared.RADAR_QUIET_MINUTES));
});
