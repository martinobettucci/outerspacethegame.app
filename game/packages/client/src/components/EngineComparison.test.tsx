/** @verifies docs/BACKLOG.md#O1-110 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.196 | docs/MANUAL_PLAN.md §10.174 */
/** @verifies docs/BACKLOG.md#O6-72 */
/** @verifies docs/BACKLOG.md#O2-29 | docs/DESIGN_GUIDE.md §8.3 | docs/OVERHAUL.md §O1.40 | docs/MANUAL_PLAN.md §5 */
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { ENGINE_TRAVEL, ENGINE_TYPES, HULLS } from '@atg/shared';
import { EngineComparison, engineEffect, engineShift } from './EngineComparison';
import { YardReadout } from './YardReadout';
import { LanguageScope } from '../i18n/session';

const text = (html: string) => html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ');

describe('Engine effects before the order', () => {
  it('compares the three engines on the selected hull and marks the one this yard fits', () => {
    const html = renderToStaticMarkup(<EngineComparison category="cargo" size="s" engine="hot" />);
    expect(html.match(/<tr data-engine/g)).toHaveLength(ENGINE_TYPES.length);
    expect(html.match(/aria-current/g)).toHaveLength(1);
    expect(html).toMatch(/data-engine="hot" aria-current="true"/);
    for (const type of ENGINE_TYPES) {
      const row = text(html.split(`data-engine="${type}"`)[1]!.split('</tr>')[0]!);
      expect(row).toContain((HULLS.cargo_s.speedPcPerDay * ENGINE_TRAVEL[type].speed).toFixed(2));
      expect(row).toContain((HULLS.cargo_s.burnUPerPc * ENGINE_TRAVEL[type].burn).toFixed(3));
    }
    expect(text(html)).toContain('fitted by this yard');
  });
  it('leaves the speed of the fitted engine to the table of the engines', () => {
    const yard = text(renderToStaticMarkup(<YardReadout category="cargo" size="s" engine="hot" />));
    expect(yard.split('24.48')).toHaveLength(2);
    expect(yard).not.toMatch(/pc\/day ·|slots/);
  });
  it('counts a crew of one in the singular', () => {
    const yard = (size: 's' | 'm', lang: 'en' | 'fr') =>
      text(renderToStaticMarkup(<LanguageScope lang={lang}><YardReadout category="cargo" size={size} /></LanguageScope>));
    expect(yard('s', 'fr')).toContain('1 membre d’équipage ·');
    expect(yard('m', 'fr')).toContain('3 membres d’équipage ·');
    expect(yard('s', 'en')).toContain('1 crew ·');
  });
  it('writes signed effects in both languages and none for a neutral craft', () => {
    expect(engineShift(1.02, 'en')).toBe('+2%');
    expect(engineShift(0.988, 'en')).toBe('−1.2%');
    expect(engineShift(0.988, 'fr')).toBe('−1,2\u00a0%');
    expect(engineShift(1, 'en')).toBe('0%');
    expect(engineEffect('cargo', 'gas', 'en')).toBe('gas · speed +1% · burn −1.2% · star wear in flight −3%');
    expect(engineEffect('cargo', 'gas', 'fr')).toBe('gaz · vitesse +1\u00a0% · consommation −1,2\u00a0% · usure stellaire en vol −3\u00a0%');
    for (const [category, type] of [['probe', 'hot'], ['personal', 'cold'], ['cargo', null]] as const)
      expect(engineEffect(category, type, 'en')).toBeNull();
  });
  it('translates the whole table with the session language', () => {
    const html = text(renderToStaticMarkup(
      <LanguageScope lang="fr"><EngineComparison category="combat" size="m" engine="gas" choosing /></LanguageScope>,
    ));
    for (const word of ['Moteur', 'froid', 'chaud', 'gaz', 'sélectionné', '22,22', '0,395']) expect(html).toContain(word);
    expect(html).not.toMatch(/\b(?:cold|speed|burn|fitted|selected)\b/i);
  });
  it('never cuts a word or a figure of the table', () => {
    const css = readFileSync(new URL('../styles/surface.css', import.meta.url), 'utf8');
    const lines = css.split('\n');
    const tableLine = lines.find((l) => l.includes('.engine-comparison table{')) || '';
    const thTdLine = lines.find((l) => l.includes('.engine-comparison :is(th,td){')) || '';
    expect(tableLine).toContain('var(--font-body)');
    expect(thTdLine).toContain('overflow-wrap:normal');
    expect(thTdLine).toContain('word-break:normal');
    expect(css).toContain('.engine-comparison :is(td,thead th){white-space:nowrap}');
  });
});
