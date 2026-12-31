/** @spec docs/BACKLOG.md#O1-92 | docs/MOVEMENTS.md §§H01–H13 | docs/ANIMATION.md §32 | docs/DAT.md §14.221 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.143, 14.144, 14.190, 14.232 | docs/MANUAL_PLAN.md §10.210 | docs/AUDIO_PLAN.md §21 */
/** @verifies docs/BACKLOG.md#O1-92 */
/** @verifies docs/BACKLOG.md#O4-27 | docs/COMBAT.md §32 | docs/DAT.md §14.224 | docs/DESIGN_SYSTEM_APP.md §14.235 | docs/MANUAL_PLAN.md §10.212 */
/** @spec docs/BACKLOG.md#O2-47 | docs/FLIGHT.md §29 | docs/DESIGN_SYSTEM_APP.md §14.165 | docs/MANUAL_PLAN.md §10.143 */
/** @verifies docs/BACKLOG.md#O2-47 | docs/FLIGHT.md §29 | docs/MANUAL_PLAN.md §10.143 */
/** @spec docs/BACKLOG.md#O1-53 | docs/MANUAL_PLAN.md §§5/6/10.89 */
/** @verifies docs/BACKLOG.md#O1-53 | docs/MANUAL_PLAN.md §§5/6/10.89 */
/** @verifies docs/BACKLOG.md#O1-55 | docs/BOURSE.md §9 | docs/BROADCAST.md §§7.2/7.4 | docs/DESIGN_SYSTEM_APP.md §14.21 | docs/MANUAL_PLAN.md §10.32 */
/** @verifies docs/BACKLOG.md#O1-40 | docs/DESIGN_SYSTEM_APP.md §§14.47/14.54 | docs/BROADCAST.md §7.4 | docs/OVERHAUL.md §O1.40 | docs/MANUAL_PLAN.md §10.32 */
import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { ALL_BUILDING_KEYS, COMBAT, LINE_RADIUS_PC, LINE_STOP_DAYS, LINE_SPARE_DAYS } from '@atg/shared';
import { BookLanguage, bookFor } from './language';
import { CODEX_SECTIONS } from './sections';
import { BUILDING_CODEX } from './codexBuildings';
import { buildingGuideFr } from './buildingGuideFr';
import { exampleSale } from './exchange';
import { combatFr } from './combatFr';
import { untranslatedPairs } from '../i18n/captionPairs';
import type { Language } from '../i18n/terms';

const words = (str: string) =>
  str
    .replace(/<[^>]*>/g, ' ')
    .replace(/&#(?:x[\da-f]+|\d+);/gi, '’')
    .replace(/\s+/gu, ' ')
    .trim();
const samples = {
  deposits: 'Chaque monde naît',
  population: 'Les enfants et les seniors',
  efficiency: 'courbe',
  buildings: 'Les bâtiments uniques',
  flight: 'vaisseau',
  discovery: 'télescope',
  governance: 'gouverneur',
  cargo: 'capacité',
  gear: 'équipement',
  exchange: 'port',
  bourse: 'Ouvrez Bourse',
  registry: 'guichet',
  diplomacy: 'Appels',
  combat: 'conquête',
  audio: 'mélangeur',
  crusader: 'quais volants',
};
it.each(['en', 'fr'] as const)('teaches the course and the stop on the screens that use them in %s', lang => {
  const page = (section: string) => {
    const item = CODEX_SECTIONS.find(s => s.id === section)!;
    return words(renderToStaticMarkup(<BookLanguage lang={lang}><item.Body lang={lang} planetId={null} /></BookLanguage>));
  };
  const fr = lang === 'fr', flight = page('flight');
  const signs = fr ? ['patins', 'verrous', 'sas', 'hublots', 'bras de la sonde', 'Machines', 'Réduire']
    : ['landing feet', 'locks', 'hatch', 'lit windows', 'probe arm', 'Machines', 'Reduce'];
  for (const sign of signs) expect(flight.includes(sign), sign).toBe(true);
  expect(flight).toContain(LINE_RADIUS_PC + ' pc');
  expect(flight).toContain(LINE_STOP_DAYS + (fr ? ' jour de jeu au moins' : ' game day at least'));
  expect(flight).toContain(LINE_SPARE_DAYS + (fr ? ' jour de marge' : ' spare day'));
  expect(flight).toContain(fr ? 'Refuser et revenir' : 'Refuse and return');
  expect(page('discovery')).toContain(fr ? 'Ordres d’escale' : 'Stop orders');
  expect(page('deposits')).toContain(fr ? 'Péage d’escale' : 'Stop toll');
  expect(page('exchange')).toContain(fr ? 'péage d’escale' : 'stop toll');
  expect(page('combat')).toContain(fr ? 'Ouvrir les ordres du vaisseau' : 'Open ship orders');
});

it.each(['en', 'fr'] as const)('ties the private loss reading to the cargo order in %s', lang => {
  const page = (section: string) => {
    const item = CODEX_SECTIONS.find(s => s.id === section)!;
    return words(renderToStaticMarkup(<BookLanguage lang={lang}><item.Body lang={lang} planetId={null} /></BookLanguage>));
  };
  const flight = page('flight'), combat = page('combat'), fr = lang === 'fr';
  const pct = (n: number) => bookFor(lang).pct(n).replace(/\s/g, ' ');
  expect(flight).toContain(fr ? 'Même sans fragments' : 'Even without fragments');
  expect(flight).toContain(fr ? 'Conteneurs fermés' : 'Closed containers');
  expect(flight).toContain(fr ? 'Prendre la cargaison' : 'Take cargo');
  expect(flight).toContain(fr ? 'La cargaison revient au premier vaisseau qui la prend.' : 'The first ship to collect gets it.');
  expect(flight).toContain(COMBAT.receiptLimitT + ' T');
  expect(flight).toContain(COMBAT.shieldDays + (fr ? ' premiers jours réels' : ' real days'));
  expect(combat).toContain((fr ? 'Part de chaque ressource à la dérive ' : 'Loose resources left intact ') + pct(COMBAT.cargoSurvival));
  expect(combat).toContain((fr ? 'Masse brisée devenue débris ' : 'Broken mass left as debris ') + pct(COMBAT.salvageFraction));
  expect(combat).not.toMatch(/everything aboard|tout le chargement|tout ce qui est à bord/);
});

describe('Field manual in the active bridge language', () => {
  for (const item of CODEX_SECTIONS) {
    const read = (lang: Language) =>
      renderToStaticMarkup(
        <BookLanguage lang={lang}>
          <item.Body lang={lang} planetId={null} />
        </BookLanguage>,
      );
    it(
      item.id + ' translates the body, figures and exact rules while keeping both readers independent',
      () => {
        const en = read('en'),
          fr = read('fr');
        expect(item.translated).toBe(true);
        expect(new Set([en, fr]).size).toBe(2);
        expect(read('en')).toBe(en);
        expect(words(fr).toLowerCase()).toContain(samples[item.id].toLowerCase());
        expect(
          words(fr).match(
            /\b(?:exact rule|your|you|the|none|with|input fee|unknown|open markets|use a|forever|click to|press the|before|and|days?|price|shield|select a|first watch)\b/gi,
          ),
        ).toBeNull();
        expect(fr.match(/<details/g)?.length).toBe(en.match(/<details/g)?.length);
        if (en.includes('Exact rule')) expect(words(fr)).toContain('Règle et formule exactes');
        expect((words(fr).match(/\d/g) ?? []).join('')).toEqual((words(en).match(/\d/g) ?? []).join(''));
      },
    );
  }
  // @verifies docs/BACKLOG.md#O1-74 | docs/DESIGN_SYSTEM_APP.md §14.128
  it('writes every live figure of the French book with its comma', () => {
    const left = CODEX_SECTIONS.flatMap((item) => {
      const html = renderToStaticMarkup(
        <BookLanguage lang="fr">
          <item.Body lang="fr" planetId={null} />
        </BookLanguage>,
      );
      const plain = html.replace(/<svg[\s\S]*?<\/svg>/g, ' ').replace(/<[^>]*>/g, ' ');
      return [...plain.matchAll(/.{0,30}\d\.\d.{0,10}/g)].map((m) => item.id + ': ' + m[0]);
    });
    expect(left).toEqual([]);
  });
  it('translates all surveyed building designs and preserves their single or stackable rule', () => {
    expect(Object.keys(buildingGuideFr).sort()).toEqual([...ALL_BUILDING_KEYS].sort());
    for (const key of ALL_BUILDING_KEYS) {
      const first = BUILDING_CODEX[key]!,
        second = buildingGuideFr[key]!;
      expect(second.instances).toBe(first.instances);
      const phrases = (record: typeof first) =>
        (['role', 'note'] as const).map((field) => ({
          key: key + '.' + field,
          kind: 'visible' as const,
          text: record[field],
        }));
      expect(untranslatedPairs(phrases(first), phrases(second))).toEqual([]);
    }
  });
  it('keeps combat figures and the live auction rule when presenting French results', () => {
    const { c } = bookFor('fr');
    expect(c.combat.hold(COMBAT.boardingPc, COMBAT.boardingHours)).toBe(
      combatFr.hold(COMBAT.boardingPc, COMBAT.boardingHours),
    );
    expect(c.combat.pocket(COMBAT.shieldPc, COMBAT.shieldDays)).toContain('jours');
    expect(exampleSale(1, 3.55, 2.1, 'fr')?.price).toMatch(/^2,/);
    expect(exampleSale(1, 3.55, 2.1)?.price).toMatch(/^2\./);
    expect(bookFor('fr').days(1)).toBe('1 jour');
    expect(bookFor('en').days(1)).toBe('1 day');
  });
});
