/** @verifies docs/BACKLOG.md#O3-7 | docs/BOURSE.md §§3/11 | docs/BALANCE_LOG.md Round 34 | docs/MANUAL_PLAN.md §10.83 */
/** @verifies docs/BACKLOG.md#O1-55 | docs/BOURSE.md §9 | docs/BROADCAST.md §§7.2/7.4 | docs/DESIGN_SYSTEM_APP.md §14.21 | docs/MANUAL_PLAN.md §10.32 */
/** @verifies docs/BACKLOG.md#O3-2e | docs/BOURSE.md §§1–13 | docs/SCHEMA.md §088 | docs/DAT.md §14.32 | docs/DESIGN_SYSTEM_APP.md §14.53 | docs/MANUAL_PLAN.md §10.31 */
/** @verifies docs/BACKLOG.md#O3-2 | O3.2d | docs/BOURSE.md §§1–6, 9 | docs/BROADCAST.md §7 | docs/DESIGN_SYSTEM_APP.md §§8, 14.21, 14.50 | docs/MANUAL_PLAN.md §§2, 5 */
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { BOURSE_BOND_BP, BOURSE_DEFAULT_SHARE_PCT, BOURSE_DELIVERY_DAYS, BOURSE_HOUSE_BP, BOURSE_LATE_DAYS,
  BOURSE_LOAD_HOURS, BOURSE_MAX_MT, BOURSE_MAX_SHARE_PCT, BOURSE_MIN_MT, BOURSE_MT_PER_T, BOURSE_ORDER_HOURS,
  BOURSE_VITAL_DAYS, BOURSE_TERM_DAYS, COMBAT, percentSign } from '@atg/shared';
import { bridgeNav } from '../access/instrument';
import { bourseCopy } from './bourseCopy';
import { BourseBody, bourseChapter } from './bourse';
import { localizedPlate } from './handbookPlates';
import { searchTopics } from './topics';

describe('Galactic Exchange manual', () => {
  it.each([['en', /real meals for the peoples/], ['fr', /vrais repas pour les peuples/]] as const)(
    'says that the vital reserve of food counts real meals, in %s', (lang, reserve) => {
      expect(bourseCopy[lang].depots).toMatch(reserve);
    });

  it.each(['en','fr'] as const)('uses the live limits and only the visible station mechanics in %s', lang => {
    const node = renderToStaticMarkup(<BourseBody lang={lang} planetId={null} />);
    const format = new Intl.NumberFormat(lang === 'fr' ? 'fr-FR' : 'en-GB');
    const c = bourseCopy[lang];
    const expected = new Map([
      [c.min, format.format(BOURSE_MIN_MT / BOURSE_MT_PER_T) + ' T'],
      [c.max, format.format(BOURSE_MAX_MT / BOURSE_MT_PER_T) + ' T'],
      [c.duration, BOURSE_ORDER_HOURS.join(' / ') + ' ' + c.hours],
      [c.series, BOURSE_TERM_DAYS.join(' / ') + ' ' + c.gameDays],
      [c.fee, format.format(BOURSE_HOUSE_BP / 100) + percentSign(lang)],
      [c.bond, format.format(BOURSE_BOND_BP / 100) + percentSign(lang)],
      [c.share, format.format(BOURSE_DEFAULT_SHARE_PCT) + percentSign(lang)],
      [c.shareMax, format.format(BOURSE_MAX_SHARE_PCT) + percentSign(lang)],
      [c.plunder, format.format(COMBAT.plunderFraction * 100) + percentSign(lang)],
      [c.vital, BOURSE_VITAL_DAYS + ' ' + c.gameDays],
      [c.delivery, BOURSE_DELIVERY_DAYS + ' ' + c.gameDays],
      [c.loading, BOURSE_LOAD_HOURS + ' ' + c.hours],
      [c.late, BOURSE_LATE_DAYS + ' ' + c.gameDays],
      [c.protection, COMBAT.shieldDays + ' ' + c.days],
      [c.allowance, format.format(COMBAT.receiptLimitT) + ' T'],
    ]);
    for (const [label, value] of expected) expect(node).toContain(label + '</span><strong>' + value + '</strong>');
    expect(Object.values(c).join(' ')).not.toMatch(/\d/);
    expect(node).toContain(c.lead);
    expect(node).toContain(c.reach);
    expect(c.lead).toContain(bridgeNav[lang].bourse);
    expect(node).not.toMatch(/\bTV\b|télévis|preset/i);
    expect(node).toContain(lang === 'fr' ? 'Le manifeste' : 'The manifest');
    expect(node).toContain(lang === 'fr' ? 'compensent' : 'cancel out');
    expect(node).not.toMatch(/crystal|cristal|Ornev|crusader|faction/i);
    for(const text of [c.series,c.forward,c.dated,c.options,c.writer,c.holder,c.exercise])
      expect(node).toContain(text);
    expect(searchTopics([bourseChapter],lang === 'fr' ? 'échéance' : 'maturity',lang)[0]?.id).toBe('bourse');
    expect(bourseChapter.translated).toBe(true);
    expect(searchTopics([bourseChapter],lang === 'fr' ? 'caution' : 'netting',lang)[0]?.id).toBe('bourse');
    expect(localizedPlate('bourse',lang).title).toBe(lang === 'fr' ? 'Bourse galactique' : 'Galactic Exchange');
  });
});
