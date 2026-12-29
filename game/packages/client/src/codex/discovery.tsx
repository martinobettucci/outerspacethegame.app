/** @spec docs/BACKLOG.md#O1-114 | docs/DESIGN_SYSTEM_APP.md §14.202 | docs/MANUAL_PLAN.md §10.180 */
/** @spec docs/BACKLOG.md#O3-15 | docs/EXCHANGE.md §13.1 | docs/GAME_BOOK.md §§4–5, 13, 21 | docs/DAT.md §14.182 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.182 | docs/MANUAL_PLAN.md §10.159 */
/** @spec docs/BACKLOG.md#O2-55 | docs/GAME_BOOK.md §4 | docs/DESIGN_GUIDE.md §9.2 | docs/DAT.md §14.177 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.178 | docs/MANUAL_PLAN.md §10.155 */
/** @spec docs/BACKLOG.md#O2-47 | docs/FLIGHT.md §29 | docs/DESIGN_SYSTEM.md §§6,9 | docs/DESIGN_SYSTEM_APP.md §14.165 | docs/MANUAL_PLAN.md §10.143 */
/** @spec docs/BACKLOG.md#O1-103 | docs/GAME_BOOK.md §4 | docs/DAT.md §14.156 | docs/SCHEMA.md §150 | docs/DESIGN_SYSTEM.md §1.5 | docs/DESIGN_SYSTEM_APP.md §14.160 | docs/MANUAL_PLAN.md §10.137 */
/** @spec docs/BACKLOG.md#O1-53 | docs/MANUAL_PLAN.md §§5/6/10.89 | docs/DESIGN_SYSTEM_APP.md §14.105 */
/** @spec docs/BACKLOG.md#O2-42 | docs/DAT.md §14.85 | docs/MANUAL_PLAN.md §10.85 */
import { JOURNAL_OPACITY } from '@atg/shared';
import { Telescope } from 'lucide-react';
import type { CodexSection } from './sections.tsx';
import { useBook } from './language';
import { Passage, PassageLink } from './help';
import { CODEX_FACTS } from './facts.ts';
import { durationPair, useTimeBasis } from '../hooks/durations';
import { discoveryCopy } from './discoveryCopy.ts';
import { meetingGuide } from '../i18n/meetingGuide';
import { radarGuide } from '../i18n/radarGuide';
import { lineGuide } from '../i18n/lineStops';

export function DiscoveryBody() {
  const { c, lang, count, pct } = useBook();
  const text = discoveryCopy[lang];
  const f = CODEX_FACTS.sight;
  const basis = useTimeBasis();
  const pulse = CODEX_FACTS.deepScan;
  const rows: [string, number][] = [
    [text.exact.colony, f.colony],
    ...f.telescopes.map(({ level, range }): [string, number] => [text.exact.telescope(level), range]),
    [text.exact.ship, f.ship],
    [text.exact.probe, f.probe],
    // @spec docs/BACKLOG.md#O5-25
    ...f.padStarts.map((starts, i): [string, number] => [text.exact.pads(i + 1), starts]),
  ];
  return (
    <>
      <p>{text.lead}</p>
      <Passage topic="telescope" />
      <p>{text.telescope(f.colony, f.perLevel)}</p>
      <PassageLink topic="service" />
      <Passage topic="levels" />
      <p>{text.levelsLead}</p>
      <ul className="ls-codex-facts">
        {text.levels.map(([name, reads]) => (
          <li key={name}>
            <strong>{name}</strong> · {reads}
          </li>
        ))}
      </ul>
      <p>{text.deep(f.probe)}</p>
      <p>{text.science(f.scienceBonus)}</p>
      <p>{text.gear}</p>
      <h4>{text.agingTitle}</h4>
      <p>{text.aging}</p>
      <p>{text.scanPicture(durationPair(pulse.hours * 3_600_000, basis, lang), pulse.step)}</p>
      <p>{text.copies}</p>
      <h4>{text.radarTitle}</h4>
      <p>{text.radar(f.ship, f.probe)}</p>
      <p>{text.radarWay}</p>
      <Passage topic="radar" />
      <p>{radarGuide[lang].chart}</p>
      <p>{radarGuide[lang].sight}</p>
      <p>{radarGuide[lang].instrument}</p>
      <p>{text.signals}</p>
      <p>{meetingGuide[lang].plot}</p>
      <Passage topic="probes" />
      <p>{text.probes(f.probeTelescope)}</p>
      <p>{lineGuide[lang].probe}</p>
      <h4>{text.journalTitle}</h4>
      <p>{text.journal(pct(JOURNAL_OPACITY))}</p>
      <p>{text.journalLife}</p>
      <details className="ls-codex-exact">
        <summary>{c.exactRuleToggle}</summary>
        <div className="ls-codex-exact__body">
          <p>{text.exact.intro}</p>
          <ul className="ls-codex-facts">
            {rows.map(([label, value]) => (
              <li className="ls-codex-fact" key={label}>
                <span>{label}</span>
                <strong>{count(value)}</strong>
              </li>
            ))}
          </ul>
        </div>
      </details>
    </>
  );
}

export const discoveryChapter: CodexSection = {
  id: 'discovery',
  translated: true,
  title: discoveryCopy.en.title,
  icon: <Telescope size={16} aria-hidden />,
  Body: DiscoveryBody,
};
