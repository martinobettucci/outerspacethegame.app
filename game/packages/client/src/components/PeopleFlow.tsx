/** @spec docs/BACKLOG.md#O2-57 | docs/GAME_BOOK.md §10 | docs/DESIGN_GUIDE.md §§3.2-v2, 4.4 | docs/DAT.md §14.205 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.218 | docs/MANUAL_PLAN.md §10.196 */
/** @spec docs/BACKLOG.md#O5-44 | docs/DAT.md §14.191 | docs/DESIGN_SYSTEM_APP.md §14.193 */
/** @spec docs/BACKLOG.md#O1-107 | docs/BACKLOG.md#O5-39 | docs/DAT.md §14.180 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.190 | docs/MANUAL_PLAN.md §10.168 */
/**
 * Who lives somewhere: one line for each people, all drawn alike. Boxes sized by
 * count hold the ages, and the arrows between them what passes in a game day.
 * Without movements, as on a passenger list, the boxes stand alone.
 */
import type { CSSProperties, ReactNode } from 'react';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { headcount, PEOPLES, type AgeMovements, type People, type Pyramid, type Residents } from '@atg/shared';
import { flowLabels } from '../i18n/flowLabels';
import { formatPeople, type L } from '../i18n/displayUnits';
import { peopleLabels } from '../i18n/peopleLabels';
import { PEOPLE_ICONS } from './peopleIcons';
import './peopleFlow.css';

type Pass = keyof typeof flowLabels.en.pass;
type Moves = Partial<Record<Pass, number>>;
/** A step of the line: a box, or the arrows before the next one. */
type Step = { age: keyof Pyramid } | { pass: Pass; back?: Pass };

const LIVING: readonly Step[] = [{ pass: 'born' }, { age: 'children' }, { pass: 'toActives' }, { age: 'actives' },
  { pass: 'toSeniors' }, { age: 'seniors' }, { pass: 'seniorDeaths' }];
const CHASSIS: readonly Step[] = [{ pass: 'built' }, { age: 'actives' }, { pass: 'worn', back: 'overhauled' }, { age: 'seniors' }, { pass: 'recycled' }];
/** A people without this movement today has no arrow for it. */
const RARE: ReadonlySet<Pass> = new Set(['recycled']);
const drawn = (moves: Moves, pass: Pass) => moves[pass] !== undefined && !(RARE.has(pass) && !moves[pass]);
const stepsOf = (who: People) => (who === 'forged' ? CHASSIS : LIVING);

export const dailyFigure = (lang: L, n: number) =>
  n > 0 && n < 0.001 ? '<' + formatPeople(lang, 0.001, 3) : formatPeople(lang, n, 3);

/** The total and its parts, rounded together so that they add up on the screen.
 * Three figures say enough: a small world counts to one inhabitant. */
export function wholeParts(counts: Pyramid): { total: number; parts: Pyramid } {
  const all = headcount(counts), unit = all < 10 ? 1000 : all < 100 ? 10 : 1;
  const total = Math.round(all * unit);
  const parts = { children: 0, actives: 0, seniors: 0 };
  const ages = ['children', 'actives', 'seniors'] as const;
  let left = total;
  for (const age of ages) left -= parts[age] = Math.floor(counts[age] * unit + 1e-9);
  const byRest = [...ages].sort((a, b) => (counts[b] * unit - parts[b]) - (counts[a] * unit - parts[a]));
  for (const age of byRest) if (left > 0) { parts[age] += 1; left -= 1; }
  return { total: total / unit, parts: { children: parts.children / unit, actives: parts.actives / unit, seniors: parts.seniors / unit } };
}

export interface FlowLine {
  /** Several peoples share a line only where their ages are counted together. */
  who: readonly People[];
  counts: Pyramid;
  /** Totals of each people on a shared line. */
  totals?: Partial<Record<People, number>>;
  moves?: Moves;
  marks?: ReactNode;
}

/** One line for each people present. */
export function flowLines(residents: Residents, moves?: AgeMovements, marks?: Partial<Record<People, ReactNode>>): FlowLine[] {
  return PEOPLES.filter((who) => headcount(residents[who]) > 0)
    .map((who) => ({ who: [who], counts: residents[who], moves: moves?.[who], marks: marks?.[who] }));
}

export function PeopleFlow({ lines, lang, label, totals: showTotals = true }: {
  lines: readonly FlowLine[]; lang: L; label?: string; totals?: boolean;
}) {
  const words = flowLabels[lang], { names } = peopleLabels[lang];
  const arrow = (moves: Moves, pass: Pass, back = false) => {
    const amount = moves[pass] ?? 0, Arrow = back ? ArrowLeft : ArrowRight;
    if (!drawn(moves, pass)) return null;
    return <span data-pass={pass}>
      <Arrow size={15} aria-hidden /> <b>{dailyFigure(lang, amount)}</b> <small>{words.pass[pass]}</small>
    </span>;
  };
  return (
    <ul className="people-flow" aria-label={label ?? peopleLabels[lang].mix}>
      {lines.map(({ who, counts, totals, moves, marks }) => {
        const { total, parts } = wholeParts(counts), forged = who[0] === 'forged';
        return (
          <li key={who.join()} data-people={who.join(' ')}>
            <div className="people-flow__head">
              {who.map((one) => {
                const Icon = PEOPLE_ICONS[one];
                return <span key={one}><Icon size={16} aria-hidden /> {names[one]}{' '}
                  {showTotals && <strong>{formatPeople(lang, totals?.[one] ?? total, 3)}</strong>}</span>;
              })}
              {marks}
            </div>
            <ol className="people-flow__line">
              {stepsOf(who[0]!).map((step) => {
                if ('age' in step) return (
                  <li key={step.age} className="people-flow__box" data-age={step.age}
                    style={{ '--share': total > 0 ? parts[step.age] / total : 0 } as CSSProperties}>
                    <b>{formatPeople(lang, parts[step.age], 3)}</b> <span>{words[forged ? 'chassis' : 'ages'][step.age]}</span>
                  </li>
                );
                if (!moves || (!drawn(moves, step.pass) && !(step.back && drawn(moves, step.back)))) return null;
                return <li key={step.pass} className="people-flow__pass">
                  {arrow(moves, step.pass)}{step.back && arrow(moves, step.back, true)}
                </li>;
              })}
            </ol>
          </li>
        );
      })}
    </ul>
  );
}
