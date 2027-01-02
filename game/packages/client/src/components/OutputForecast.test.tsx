/** @spec docs/BACKLOG.md#O5-29 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.164 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.166 | docs/MANUAL_PLAN.md §10.144 */
/** @verifies docs/BACKLOG.md#O5-29 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.164 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.166 | docs/MANUAL_PLAN.md §10.144 */
/** @verifies docs/BACKLOG.md#O2-31 | docs/GEAR_CATALOG.md §4.1 | docs/BALANCE_LOG.md Round 26 | docs/DESIGN_SYSTEM.md §6/9 | docs/DESIGN_SYSTEM_APP.md §5.1/14.6 | docs/MANUAL_PLAN.md §5 */
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { newWork } from '@atg/shared';
import type { ShipView } from '../api';
import { DurationProvider } from '../hooks/durations';
import { LanguageScope } from '../i18n/session';
import { ConversionForecastPanel, junkIntake } from './OutputForecast';

const ship = (over: Partial<ShipView> = {}) => ({
  containers: 24, cargo: { water: 20 }, itemCargo: [], fuel: { cold: 100 }, tankU: 400,
  hull: { hp: 80, maxHp: 80, wearPerDay: 0 }, accessories: [], conversions: {}, ...over,
}) as unknown as ShipView;
const read = (s: ShipView, itemKey: string, lang: 'en' | 'fr' = 'en', runPct = 100) => renderToStaticMarkup(
  <LanguageScope lang={lang}><ConversionForecastPanel ship={s} itemKey={itemKey} runPct={runPct} direction="forward" /></LanguageScope>);

describe('Output shown before the order', () => {
  it('names the kept and lost tonnes in both languages', () => {
    const en = read(ship(), 'electrolysis_vat');
    expect(en).toContain('data-forecast="clipped"');
    expect(en).toContain('+22 T');
    expect(en).toContain('20 T will be lost');
    expect(en).toContain('Unload first or use a larger hold');
    const fr = read(ship(), 'electrolysis_vat', 'fr');
    expect(fr).toContain('Perte de 20 T');
    expect(fr).toContain('À la fin du traitement');
    expect(fr).not.toMatch(/lost|completion|hydrogen</i);
  });
  it('has no warning when the output fits', () => {
    const html = read(ship({ containers: 48 }), 'electrolysis_vat');
    expect(html).toContain('data-forecast="fits"');
    expect(html).not.toMatch(/lost|no room/);
  });
  it('names the missing input and follows a running batch', () => {
    expect(read(ship({ cargo: { water: 5 } }), 'electrolysis_vat')).toMatch(/Missing aboard:.*15 T/);
    const running = ship({ cargo: {}, conversions: { electrolysis_vat: { runPct: 100, direction: 'forward', startedAtMs: 0, processEndsAtMs: 9 } } });
    expect(read(running, 'electrolysis_vat')).toContain('20 T will be lost');
  });
  it('reads the same unsettled bill as the batch row in both languages', () => {
    const batch = { ...newWork({ water: 20 }, 8, 'vat'), doneMs: 6 };
    const running = ship({ cargo: { water: 2 }, conversions: { electrolysis_vat: { runPct: 100, direction: 'forward', startedAtMs: 0, workId: 'vat' } },
      aboard: { works: [], cargo: { queue: [batch], stock: { water: 2 }, kept: {}, base: {}, dayMs: 86400000 } } });
    expect(read(running, 'electrolysis_vat')).toMatch(/Missing aboard:.*3 T/);
    expect(read(running, 'electrolysis_vat', 'fr')).toMatch(/Il manque à bord :.*3 T/);
    expect(read({ ...running, cargo: { water: 5 } }, 'electrolysis_vat')).toContain('20 T will be lost');
  });
  it('covers fuel, hull and continuous outputs and hides an idle or outputless system', () => {
    expect(read(ship({ cargo: { fuel_cells: 1 }, fuel: { cold: 380 } }), 'cell_decompressor')).toContain('30 u will be lost');
    expect(read(ship({ cargo: { steel_l: 1 }, hull: { hp: 80, maxHp: 80, wearPerDay: 0 } }), 'hull_patch_kit')).toContain('25 % will be lost');
    expect(read(ship(), 'electrolyzer')).toContain('Next 24 game hours');
    expect(read(ship(), 'electrolyzer', 'en', 0)).toBe('');
    expect(read(ship({ fuel: {} }), 'electrolyzer', 'fr')).toContain('Il manque à bord : Carburant');
    expect(read(ship({ cargo: { fuel_cells: 1 }, fuel: { cold: 400 } }), 'cell_cracker')).toContain('Nothing to refill');
    expect(read(ship(), 'jump_primer')).toBe('');
  });
  it('starts a running system from now, not from its last settlement', () => {
    const running = ship({ cargo: { fuel_cells: 2 }, accessories: ['cell_cracker'],
      conversions: { cell_cracker: { runPct: 100, direction: 'forward', startedAtMs: Date.now() - 12_000 } } } as Partial<ShipView>);
    const html = renderToStaticMarkup(
      <DurationProvider value={3600}><LanguageScope lang="fr">
        <ConversionForecastPanel ship={running} itemKey="cell_cracker" runPct={100} direction="forward" />
      </LanguageScope></DurationProvider>);
    expect(html).toMatch(/\+3[12](,\d+)? u/);
  });
  it('describes the junk load, the remainder and a full hold', () => {
    const s = ship({ cargo: {}, accessories: ['junk_collector'] });
    expect(junkIntake(s, 100, 'en')).toEqual({ full: false, text: 'Loads 24 T. No room for 6 T, which stays in the field.' });
    expect(junkIntake(s, 10, 'fr')).toEqual({ full: false, text: 'Charge 10 T.' });
    expect(junkIntake(ship({ cargo: { ore: 24 } }), 10, 'fr').full).toBe(true);
    expect(junkIntake(ship({ cargo: { ore: 23.999 }, containers: 25 }), 0.001, 'fr').text).toContain('<0,01');
  });
});
