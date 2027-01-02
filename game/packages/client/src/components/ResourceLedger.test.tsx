/** @verifies docs/BACKLOG.md#O5-44 | docs/DESIGN_SYSTEM_APP.md §14.193 */
/** @spec docs/BACKLOG.md#O2-54 | docs/DESIGN_GUIDE.md §§4.2, 4.4, 6.0 | docs/DAT.md §14.159 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.146, 14.163 | docs/MANUAL_PLAN.md §10.140 */
/** @verifies docs/BACKLOG.md#O2-54 | docs/DESIGN_GUIDE.md §§4.2, 4.4, 6.0 | docs/DAT.md §14.159 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.146, 14.163 | docs/MANUAL_PLAN.md §10.140 */
/** @verifies docs/BACKLOG.md#O4-25 | docs/DAT.md §14.151 | docs/DESIGN_SYSTEM_APP.md §14.152 */
/** @spec docs/BACKLOG.md#O1-77 | docs/DESIGN_SYSTEM_APP.md §14.129 */
/** @verifies docs/BACKLOG.md#O1-77 | docs/DAT.md §14.111 | docs/DESIGN_SYSTEM.md §§7, 9 | docs/DESIGN_SYSTEM_APP.md §§14.5, 14.129 | docs/MANUAL_PLAN.md §10.111 */
import { WorksTakes } from './WorksAccount';
import type { WorkReading } from '../api';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import type { ResourceId, ResourceLedgerEntry } from '@atg/shared';
import { Package, Users } from 'lucide-react';
import { ledgerLabels } from '../i18n/ledgerLabels';
import { textFor } from '../i18n/language';
import { LanguageScope } from '../i18n/session';
import { ResourceBreakdown, ResourceLedger, type LedgerWorld } from './ResourceLedger';
import { readResource } from './resourceReading';
import { WindowTabs } from './WindowTabs';

type Lang = 'en' | 'fr';
const show = (node: React.ReactNode, lang: Lang) =>
  renderToStaticMarkup(<LanguageScope lang={lang}>{node}</LanguageScope>).replace(/[\u00a0\u202f]/g, ' ');
const text = (html: string) => html.replace(/<svg.*?<\/svg>/g, '').replace(/<[^>]+>/g, '|').replace(/\|+/g, '|');

const site = (id: string, tileIndex: number, limiting = 'ok') =>
  ({ id, key: 'mine', level: 1, recipe: null, tileIndex, limiting, runPct: id === 'a' ? 0 : 100 }) as unknown as LedgerWorld['buildings'][number];
const buildings = [site('a', 3, 'paused'), site('b', 7, 'understaffed')];
const water: ResourceLedgerEntry = {
  made: [{ source: { kind: 'building', id: 'a' }, tPerDay: 2 }, { source: { kind: 'building', id: 'b' }, tPerDay: 0.5 }],
  used: [{ source: { kind: 'people', people: 'human' }, tPerDay: 3 }, { source: { kind: 'people', people: 'forged' }, tPerDay: 0.25 }],
  daily: [],
};
const cells: ResourceLedgerEntry = { made: [], used: [], daily: [{ by: 'garrison', tonnes: 0.4, units: 2 }, { by: 'workshop', tonnes: 0.1 }] };
const world: LedgerWorld = {
  stock: { water: { amount: 40, ratePerDay: -0.75 }, fuel_cells: { amount: 5, ratePerDay: 0 }, ore: { amount: 12, ratePerDay: 0 } },
  ledger: { water, fuel_cells: cells }, buildings,
};
const open = (resource: ResourceId, entry: ResourceLedgerEntry | undefined, rate: number, lang: Lang) =>
  show(<ResourceBreakdown resource={resource} reading={readResource(entry, { amount: 1, ratePerDay: rate })} buildings={buildings} lang={lang} />, lang);

describe.each(['en', 'fr'] as const)('resource ledger in %s', (lang) => {
  const words = ledgerLabels[lang];

  it('lists the training flow separately from ordinary rations', () => {
    const html = open('food_2', { made: [], used: [
      { source: { kind: 'people', people: 'human' }, tPerDay: 0.1 },
      { source: { kind: 'training' }, tPerDay: 0.005 },
    ], daily: [] }, -0.105, lang);
    expect(html).toContain('data-source="people"');
    expect(html).toContain('data-source="training"');
    expect(text(html)).toContain(lang === 'fr' ? 'Formation' : 'Training');
    expect(html).not.toContain(words.other);
  });

  it('gives a key per resource that moves, and a plain tile to the others', () => {
    const html = show(<ResourceLedger world={world} lang={lang} />, lang);
    expect(html.match(/aria-expanded="false"/g)).toHaveLength(2);
    expect(html.indexOf('data-resource="water"')).toBeLessThan(html.indexOf('data-resource="fuel_cells"'));
    expect(html.indexOf('data-resource="fuel_cells"')).toBeLessThan(html.indexOf(words.still));
    expect(html.indexOf(words.still)).toBeLessThan(html.indexOf('data-resource="ore"'));
    const row = text(html.slice(html.indexOf('data-resource="water"'), html.indexOf('data-resource="fuel_cells"')));
    for (const label of [words.stock, words.made, words.used, words.balance]) expect(row).toContain(label);
    expect(row).toMatch(lang === 'fr' ? /2,50 T.*3,25 T.*[-−]0,75 T/ : /2\.50 T.*3\.25 T.*[-−]0\.75 T/);
    // A payment made once a day is said on the closed row.
    expect(text(html)).toContain(words.once('500 kg'));
  });

  it('names each source and each use, and why a building is slow', () => {
    const html = text(open('water', water, -0.75, lang));
    expect(html).toContain(words.plot(4));
    expect(html).toContain(words.plot(8));
    expect(html).toContain(words.coolant);
    expect(html).toContain(textFor(lang).planet.limiting.paused);
    expect(html).toContain(lang === 'fr' ? 'Sous-effectif' : 'Understaffed');
    expect(html.indexOf(words.sources)).toBeLessThan(html.indexOf(words.uses));
    expect(html).not.toContain(words.other);
  });

  it('says what the garrison fired in the last game day, apart from the balance (O4.25)', () => {
    const ore: ResourceLedgerEntry = { made: [], used: [], daily: [], fired: { tonnes: 1.2, shots: 3 } };
    for (const [lang, title, shots] of [['en', 'Fired by the garrison, last game day', '3 shots'],
      ['fr', 'Tiré par la garnison, dernier jour de jeu', '3 tirs']] as const) {
      const shown = text(open('ore', ore, 0, lang));
      expect(shown).toContain(title);
      expect(shown).toContain(shots);
      expect(shown).toContain(lang === 'fr' ? '1,2 T' : '1.2 T');
    }
    expect(text(open('ore', { made: [], used: [], daily: [] }, 0, 'en'))).not.toContain('Fired by the garrison');
  });

  it('shows what recycling gives back once a day, apart from what is taken and from the balance', () => {
    const steel: ResourceLedgerEntry = { made: [], used: [], daily: [], returned: 0.24 };
    const html = text(open('steel_l', steel, 0, lang));
    expect(html).toContain(words.returnedDaily);
    expect(html).toContain(words.recycled);
    expect(html).not.toContain(words.daily);
    expect(html).not.toContain(words.other);
    const row = text(show(<LanguageScope lang={lang}><ResourceLedger lang={lang}
      world={{ stock: { steel_l: { amount: 1, ratePerDay: 0 } }, ledger: { steel_l: steel }, buildings: [] }} /></LanguageScope>, lang));
    expect(row).toContain(words.back(lang === 'fr' ? '240 kg' : '240 kg'));
  });

  it('keeps the daily payments apart from the balance', () => {
    const html = text(open('fuel_cells', cells, 0, lang));
    expect(html).toContain(words.noSource);
    expect(html).toContain(words.noUse);
    expect(html.indexOf(words.daily)).toBeLessThan(html.indexOf(words.garrison(2)));
    expect(html).toContain(words.workshop);
  });

  // @verifies docs/BACKLOG.md#O5-28 | docs/DESIGN_SYSTEM_APP.md §14.149
  it('gives a line to each work, with its plot', () => {
    const entry: ResourceLedgerEntry = { made: [], used: [{ source: { kind: 'works', id: 'b' }, tPerDay: 4 }], daily: [] };
    const html = text(open('water', entry, -4, lang));
    expect(html).toContain(lang === 'fr' ? 'Travaux · mine N1 · ' : 'Works · mine L1 · ');
    expect(html).toContain(words.plot(8));
    expect(html).not.toContain(words.other);
  });

  // @verifies docs/BACKLOG.md#O5-28 | docs/DESIGN_SYSTEM_APP.md §14.149
  it('says what a stopped work still has to take, in a row of its own', () => {
    const works: WorkReading = {
      id: 'w', kind: 'level', prepaid: false, state: 'waiting', waitingFor: ['silicon'], stop: null, endsAt: null, asOf: '2026-01-01T00:00:00Z',
      totalMs: 1000, doneMs: 400, price: { silicon: 15, ore: 30 }, taken: { silicon: 6, ore: 12 }, returns: {}, perDay: { silicon: 15, ore: 30 },
    } as WorkReading;
    const site = { ...world.buildings[0]!, id: 'raised', key: 'telescope', level: 1, upgradeTo: 2, tileIndex: 6, status: 'constructing', works } as (typeof world.buildings)[number];
    const html = show(<ResourceLedger world={{ ...world, ledger: {}, buildings: [site] }} lang={lang} />, lang);
    for (const good of ['silicon', 'ore']) expect(html).toMatch(new RegExp(`data-resource="${good}"><button`));
    const line = text(show(<WorksTakes good="silicon" buildings={[site]} lang={lang} />, lang));
    expect(line).toContain(lang === 'fr' ? 'télescope N2' : 'telescope L2');
    expect(line).toContain('9 T');
    expect(line).toMatch(lang === 'fr' ? /Attend\s: Silicium/ : /Waits for: Silicon/);
    expect(show(<WorksTakes good="water" buildings={[site]} lang={lang} />, lang)).not.toContain('works-takes');
  });

  it('names what the server did not explain, and says when it sent nothing', () => {
    expect(text(open('water', water, -1.75, lang))).toContain(words.other);
    const html = show(<ResourceLedger world={{ ...world, ledger: undefined }} lang={lang} />, lang);
    expect(html).toContain(words.missing);
    expect(text(html)).toContain('—');
  });
});

describe('tabs of a window', () => {
  const html = show(<WindowTabs label="Sections" open="b" choose={() => undefined} tabs={[
    { key: 'a', label: 'First', icon: Package, content: 'one' }, { key: 'b', label: 'Second', icon: Users, content: 'two' }]} />, 'en');
  it('ties each tab to its panel, with one stop for the Tab key', () => {
    const tabs = [...html.matchAll(/<button[^>]*role="tab"[^>]*>/g)].map(([tag]) => tag);
    const panels = [...html.matchAll(/<div role="tabpanel"[^>]*>/g)].map(([tag]) => tag);
    expect(tabs).toHaveLength(2);
    tabs.forEach((tag, i) => {
      const panel = /aria-controls="([^"]+)"/.exec(tag)![1]!, name = /\bid="([^"]+)"/.exec(tag)![1]!;
      expect(panels[i]).toContain(`id="${panel}"`);
      expect(panels[i]).toContain(`aria-labelledby="${name}"`);
    });
    expect(tabs.map((tag) => /tabindex="(-?\d)"/i.exec(tag)![1])).toEqual(['-1', '0']);
    expect(panels.map((tag) => tag.includes('hidden'))).toEqual([true, false]);
  });
});
