/** @spec docs/BACKLOG.md#O3-2 | O3.2d | docs/BOURSE.md §§1–6, 9 | docs/BROADCAST.md §7 | docs/DESIGN_SYSTEM_APP.md §§8, 14.21, 14.50 | docs/MANUAL_PLAN.md §§2, 5 */
import { ChartNoAxesCombined } from 'lucide-react';
import { BOURSE_BOND_BP, BOURSE_DEFAULT_SHARE_PCT, BOURSE_DELIVERY_DAYS, BOURSE_HOUSE_BP, BOURSE_LATE_DAYS,
  BOURSE_LOAD_HOURS, BOURSE_MAX_MT, BOURSE_MIN_MT, BOURSE_MT_PER_T, BOURSE_ORDER_HOURS,
  BOURSE_VITAL_DAYS, COMBAT } from '@atg/shared';
import { relayCopy } from '../bourse/relayCopy';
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
    [c.fee, format.format(BOURSE_HOUSE_BP / 100) + ' %'],
    [c.bond, format.format(BOURSE_BOND_BP / 100) + ' %'],
    [c.vital, format.format(BOURSE_VITAL_DAYS) + ' ' + c.gameDays],
    [c.share, format.format(BOURSE_DEFAULT_SHARE_PCT) + ' %'],
    [c.delivery, format.format(BOURSE_DELIVERY_DAYS) + ' ' + c.gameDays],
    [c.loading, format.format(BOURSE_LOAD_HOURS) + ' ' + c.hours],
    [c.late, format.format(BOURSE_LATE_DAYS) + ' ' + c.gameDays],
    [c.protection, format.format(COMBAT.shieldDays) + ' ' + c.days],
    [c.allowance, format.format(COMBAT.receiptLimitT) + ' T'],
  ];
  return <div lang={lang} className="ls-book-exchange">
    <p><strong>{relayCopy[lang].preset}</strong> · {c.lead}</p>
    <h4>{c.access}</h4>
    <p>{c.places}</p>
    <h4>{c.prices}</h4>
    <p>{c.pair}</p>
    <p>{c.compare}</p>
    <h4>{c.cover}</h4>
    <p>{c.order}</p>
    <p>{c.receipt}</p>
    <p>{c.depots}</p>
    <p className="ls-codex-warn">{c.warning}</p>
    <details className="ls-codex-exact">
      <summary>{c.exact}</summary>
      <div className="ls-codex-exact__body">
        <ul className="ls-codex-facts">{facts.map(([name, value]) =>
          <li key={name} className="ls-codex-fact"><span>{name}</span><strong>{value}</strong></li>)}</ul>
      </div>
    </details>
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
