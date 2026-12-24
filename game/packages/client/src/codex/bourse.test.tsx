/** @verifies docs/BACKLOG.md#O3-2 | O3.2d | docs/BOURSE.md §§1–6, 9 | docs/BROADCAST.md §7 | docs/DESIGN_SYSTEM_APP.md §§8, 14.21, 14.50 | docs/MANUAL_PLAN.md §§2, 5 */
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { BOURSE_BOND_BP, BOURSE_DEFAULT_SHARE_PCT, BOURSE_DELIVERY_DAYS, BOURSE_HOUSE_BP, BOURSE_LATE_DAYS,
  BOURSE_LOAD_HOURS, BOURSE_MAX_MT, BOURSE_MIN_MT, BOURSE_MT_PER_T, BOURSE_ORDER_HOURS,
  BOURSE_VITAL_DAYS, COMBAT } from '@atg/shared';
import { relayCopy } from '../bourse/relayCopy';
import { bourseCopy } from './bourseCopy';
import { BourseBody, bourseChapter } from './bourse';
import { localizedPlate } from './handbookPlates';
import { searchTopics } from './topics';

describe('Galactic Exchange manual', () => {
  it.each(['en','fr'] as const)('uses the live limits and only the visible television mechanics in %s', lang => {
    const node = renderToStaticMarkup(<BourseBody lang={lang} planetId={null} />);
    const format = new Intl.NumberFormat(lang === 'fr' ? 'fr-FR' : 'en-GB');
    const c = bourseCopy[lang];
    const expected = new Map([
      [c.min, format.format(BOURSE_MIN_MT / BOURSE_MT_PER_T) + ' T'],
      [c.max, format.format(BOURSE_MAX_MT / BOURSE_MT_PER_T) + ' T'],
      [c.duration, BOURSE_ORDER_HOURS.join(' / ') + ' ' + c.hours],
      [c.fee, format.format(BOURSE_HOUSE_BP / 100) + ' %'],
      [c.bond, format.format(BOURSE_BOND_BP / 100) + ' %'],
      [c.share, format.format(BOURSE_DEFAULT_SHARE_PCT) + ' %'],
      [c.vital, BOURSE_VITAL_DAYS + ' ' + c.gameDays],
      [c.delivery, BOURSE_DELIVERY_DAYS + ' ' + c.gameDays],
      [c.loading, BOURSE_LOAD_HOURS + ' ' + c.hours],
      [c.late, BOURSE_LATE_DAYS + ' ' + c.gameDays],
      [c.protection, COMBAT.shieldDays + ' ' + c.days],
      [c.allowance, format.format(COMBAT.receiptLimitT) + ' T'],
    ]);
    for (const [label, value] of expected) expect(node).toContain(label + '</span><strong>' + value + '</strong>');
    expect(Object.values(c).join(' ')).not.toMatch(/\d/);
    expect(node).toContain(relayCopy[lang].preset);
    expect(node).toContain(lang === 'fr' ? 'Le manifeste' : 'The manifest');
    expect(node).toContain(lang === 'fr' ? 'compensent' : 'cancel out');
    expect(node).not.toMatch(/crystal|cristal|Ornev|crusader|option|forward|faction/i);
    expect(bourseChapter.translated).toBe(true);
    expect(searchTopics([bourseChapter],lang === 'fr' ? 'caution' : 'netting',lang)[0]?.id).toBe('bourse');
    expect(localizedPlate('bourse',lang).title).toBe(lang === 'fr' ? 'Bourse galactique' : 'Galactic Exchange');
  });
});
