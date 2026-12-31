/** @spec docs/BACKLOG.md#O3-18 | docs/EXCHANGE.md §14 | docs/DAT.md §14.225 | docs/SCHEMA.md §174 | docs/BALANCE_LOG.md Round 93 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.236 | docs/MANUAL_PLAN.md §10.213 */
/** @verifies docs/BACKLOG.md#O3-18 | docs/EXCHANGE.md §14 | docs/DAT.md §14.225 | docs/SCHEMA.md §174 | docs/BALANCE_LOG.md Round 93 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.236 | docs/MANUAL_PLAN.md §10.213 */
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import { people, RESCUE } from '@atg/shared';
import { rescueWords } from '../i18n/rescue';
import { BookLanguage } from './language';
import { CODEX_SECTIONS } from './sections';
import { searchTopics } from './topics';

it.each(['en', 'fr'] as const)('finds the rescue in Population and gives only the figures on the ship (%s)', lang => {
  const { Body } = CODEX_SECTIONS.find(chapter => chapter.id === 'population')!;
  const html = renderToStaticMarkup(<BookLanguage lang={lang}><Body planetId={null} lang={lang} /></BookLanguage>);
  const parts = html.split('data-passage="rescue"');
  expect(parts).toHaveLength(2);
  const passage = parts[1]!.split('data-passage="sky"')[0]!.replace(/<[^>]*>/g, ' ');
  expect(passage).toContain(rescueWords[lang].call);
  for (const p of [RESCUE.min, RESCUE.max]) expect(passage).toContain(people(p, lang));
  for (const n of [RESCUE.supplyDays, RESCUE.visitMinutes, RESCUE.cooldownHours])
    expect(passage).toContain(String(n) + ' ');
  expect(passage).not.toContain(String(RESCUE.priceDays));
  expect(passage).not.toMatch(/ticket|fuel_cold|priceDays|fair value|juste valeur/);
  const queries = lang === 'en' ? ['rescue', 'civilian ship'] : ['secours', 'vaisseau civil'];
  for (const query of queries) expect(searchTopics(CODEX_SECTIONS, query, lang)[0]?.id, query).toBe('population');
});
