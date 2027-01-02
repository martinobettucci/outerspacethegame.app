/** @spec docs/BACKLOG.md#O1-74 | docs/DAT.md §14.110 | docs/DESIGN_SYSTEM_APP.md §14.128 | docs/MANUAL_PLAN.md §10.110 */
/** @spec docs/BACKLOG.md#O1-53 | docs/MANUAL_PLAN.md §§5/6/10.89 | docs/DESIGN_SYSTEM_APP.md §14.105 */
/** @spec docs/BACKLOG.md#O5-22 | docs/DESIGN_GUIDE.md §4.1 | docs/MANUAL_PLAN.md §10.100 */
import { Landmark } from 'lucide-react';
import type { CodexSection } from './sections.tsx';
import { useBook } from './language';
import { Passage } from './help';
import { CODEX_FACTS } from './facts.ts';
import { governanceCopy } from './governanceCopy.ts';
import { routeValue } from '../i18n/issuedNames';

type Row = [string, string | number];

export function GovernanceBody() {
  const { c, lang, pct, count } = useBook();
  const text = governanceCopy[lang];
  const labels = text.exact;
  const f = CODEX_FACTS.governance;
  const d = CODEX_FACTS.diplomacy;
  const tiers = (get: (branch: (typeof d.branches)[number]) => string | number) =>
    d.branches.map(get).join(' / ');
  const medium = pct(f.understaffed.m);
  const large = pct(f.understaffed.l);
  const rows: Row[] = [
    [labels.seats, [f.seats.s, f.seats.m, f.seats.l].join(' / ')],
    [labels.short, `${medium} / ${large}`],
    [labels.grades, f.grades.map((bonus) => '+' + pct(bonus)).join(' / ')],
    [labels.centre, pct(d.scienceCentreRate)],
    [labels.scientist, pct(d.scientistLimit)],
    [labels.cap, pct(d.scienceLimit)],
    [labels.retool, `${d.retoolWindowHours} ${labels.hours}`],
  ];
  const branches: Row[] = [
    [labels.industrial, tiers((row) => pct(row.buildTime))],
    [labels.military, tiers((row) => pct(row.armyInterval))],
    [labels.civicRisk, tiers((row) => `÷${row.riskDivisor}`)],
    [labels.civicDecay, tiers((row) => `×${count(row.illnessRate)}`)],
    [labels.mercantile, tiers((row) => `×${count(row.tradeLimit)}`)],
    [labels.research, tiers((row) => pct(row.research))],
    [labels.diplomatic, tiers((row) => `+${row.extraHails}`)],
    [labels.slots, tiers((row) => `+${row.extraSlots}`)],
  ];
  const values = (list: Row[]) => (
    <ul className="ls-codex-facts">
      {list.map(([label, amount]) => (
        <li className="ls-codex-fact" key={label}>
          <span>{label}</span>
          <strong>{typeof amount === 'number' ? routeValue(amount, lang) : amount}</strong>
        </li>
      ))}
    </ul>
  );
  return (
    <>
      <p>{text.lead}</p>
      <p>{text.seats(f.seats.m, f.seats.l)}</p>
      <p>{text.short(medium, large)}</p>
      <p>{text.grade(pct(f.gradeStep))}</p>
      <Passage topic="governors" />
      <p>{text.appoint}</p>
      <p className="ls-codex-warn">{text.forever}</p>
      <p>{text.founding}</p>
      <Passage topic="sovereign" />
      <p>{text.ship(f.shipSeats)}</p>
      <p>{text.brings}</p>
      <p>{text.travel}</p>
      <p>{text.absence(medium, large)}</p>
      <p>{text.absenceHint}</p>
      <h4>{text.voicesTitle}</h4>
      <p>{text.mask}</p>
      <p>{text.branches}</p>
      <p>{text.science}</p>
      <p>{text.elsewhere}</p>
      <details className="ls-codex-exact">
        <summary>{c.exactRuleToggle}</summary>
        <div className="ls-codex-exact__body">
          {values(rows)}
          <p>
            {text.byVoices} · {tiers((row) => row.voices)}
          </p>
          {values(branches)}
        </div>
      </details>
    </>
  );
}

export const governanceChapter: CodexSection = {
  id: 'governance',
  translated: true,
  title: governanceCopy.en.title,
  icon: <Landmark size={16} aria-hidden />,
  Body: GovernanceBody,
};
