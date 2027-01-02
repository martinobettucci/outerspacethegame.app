/** @spec docs/BACKLOG.md#O3-8 | docs/EXCHANGE.md §11.7 | docs/MANUAL_PLAN.md §10.115 */
/** @spec docs/BACKLOG.md#O3-7 | docs/BOURSE.md §§3/11 | docs/BALANCE_LOG.md Round 34 | docs/MANUAL_PLAN.md §10.83 */
/** @spec docs/BACKLOG.md#O1-55 | docs/BOURSE.md §9 | docs/BROADCAST.md §§7.2/7.4 | docs/DESIGN_SYSTEM_APP.md §14.21 | docs/MANUAL_PLAN.md §10.32 */
/** @spec docs/BACKLOG.md#O1-40 | docs/DESIGN_SYSTEM_APP.md §§14.47/14.54 | docs/BROADCAST.md §7.4 | docs/OVERHAUL.md §O1.40 | docs/MANUAL_PLAN.md §10.32 */
/** @spec docs/BACKLOG.md#O3-2e | docs/BOURSE.md §§1–13 | docs/SCHEMA.md §088 | docs/DAT.md §14.32 | docs/DESIGN_SYSTEM_APP.md §14.53 | docs/MANUAL_PLAN.md §10.31 */
/** @spec docs/BACKLOG.md#O3-2 | O3.2d | docs/BOURSE.md §§1–6, 9 | docs/BROADCAST.md §7 | docs/DESIGN_SYSTEM_APP.md §§8, 14.21, 14.50 | docs/MANUAL_PLAN.md §§2, 5 */
import { ChartNoAxesCombined } from 'lucide-react';
import { BOURSE_BOND_BP, BOURSE_DEFAULT_SHARE_PCT, BOURSE_DELIVERY_DAYS, BOURSE_HOUSE_BP, BOURSE_MAX_SHARE_PCT, BOURSE_LATE_DAYS,
  BOURSE_LOAD_HOURS, BOURSE_MAX_MT, BOURSE_MIN_MT, BOURSE_MT_PER_T, BOURSE_ORDER_HOURS,
  BOURSE_VITAL_DAYS, BOURSE_TERM_DAYS, COMBAT, percentSign } from '@atg/shared';
import { bourseCopy } from './bourseCopy';
import { codexEn } from './strings';
import { localizedPlate } from './handbookPlates';
import type { CodexBodyContext, CodexSection } from './sections';

export function BourseBody({ lang = 'en' }: CodexBodyContext) {
  const c = lang === 'fr' ? bourseCopy.fr : codexEn.bourse;
  const format = new Intl.NumberFormat(lang === 'fr' ? 'fr-FR' : 'en-GB');
  const facts = [
    [c.min, format.format(BOURSE_MIN_MT / BOURSE_MT_PER_T) + ' T'],
    [c.max, format.format(BOURSE_MAX_MT / BOURSE_MT_PER_T) + ' T'],
    [c.duration, BOURSE_ORDER_HOURS.map(h => format.format(h)).join(' / ') + ' ' + c.hours],
    [c.series, BOURSE_TERM_DAYS.map(n => format.format(n)).join(' / ') + ' ' + c.gameDays],
    [c.fee, format.format(BOURSE_HOUSE_BP / 100) + percentSign(lang)],
    [c.bond, format.format(BOURSE_BOND_BP / 100) + percentSign(lang)],
    [c.vital, format.format(BOURSE_VITAL_DAYS) + ' ' + c.gameDays],
    [c.share, format.format(BOURSE_DEFAULT_SHARE_PCT) + percentSign(lang)],
    [c.shareMax, format.format(BOURSE_MAX_SHARE_PCT) + percentSign(lang)],
    [c.plunder, format.format(COMBAT.plunderFraction * 100) + percentSign(lang)],
    [c.delivery, format.format(BOURSE_DELIVERY_DAYS) + ' ' + c.gameDays],
    [c.loading, format.format(BOURSE_LOAD_HOURS) + ' ' + c.hours],
    [c.late, format.format(BOURSE_LATE_DAYS) + ' ' + c.gameDays],
    [c.protection, format.format(COMBAT.shieldDays) + ' ' + c.days],
    [c.allowance, format.format(COMBAT.receiptLimitT) + ' T'],
  ];
  return <div lang={lang} className="ls-book-exchange">
    <p>{c.lead}</p>
    <h4>{c.access}</h4>
    <p>{c.places}</p>
    <h4>{c.prices}</h4>
    <p>{c.pair}</p>
    <p>{c.compare}</p>
    <h4>{c.cover}</h4>
    <p>{c.order}</p>
    <p>{c.receipt}</p>
    <p>{c.depots}</p>
    <p>{c.reach}</p>
    <h4>{c.fuelTitle}</h4>
    <p>{c.fuel}</p>
    <p className="ls-codex-warn">{c.warning}</p>
    <details className="ls-codex-exact">
      <summary>{c.exact}</summary>
      <div className="ls-codex-exact__body">
        <ul className="ls-codex-facts">{facts.map(([name, value]) =>
          <li key={name} className="ls-codex-fact"><span>{name}</span><strong>{value}</strong></li>)}</ul>
      </div>
    </details>
    <h4>{c.series}</h4>
    <p>{c.forward}</p>
    <p>{c.dated}</p>
    <h4>{c.options}</h4>
    <p>{c.writer}</p>
    <p>{c.holder}</p>
    <p>{c.exercise}</p>
    <h4>{c.clearing}</h4>
    <p>{c.net}</p>
    <p>{c.vault}</p>
    <h4>{c.manifest}</h4>
    <p>{c.freight}</p>
    <p className="ls-codex-warn">{c.risk}</p>
  </div>;
}

export const bourseChapter: CodexSection = {
  id: 'bourse', title: localizedPlate('bourse', 'en').title, translated: true,
  icon: <ChartNoAxesCombined size={16} aria-hidden />, Body: BourseBody,
};
