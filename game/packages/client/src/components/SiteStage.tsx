/** @spec docs/BACKLOG.md#O6-91 | docs/DAT.md §14.174 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.175 */
/** @spec docs/BACKLOG.md#O6-90 | docs/DAT.md §14.171 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.172 | docs/MANUAL_PLAN.md §10.150 */
/** @spec docs/BACKLOG.md#O5-34 | docs/DAT.md §14.153 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.157 | docs/MANUAL_PLAN.md §10.134 */
/** @spec docs/BACKLOG.md#O5-28 | docs/DESIGN_SYSTEM_APP.md §14.149 */
/** @spec docs/BACKLOG.md#O1-81 | docs/DESIGN_SYSTEM_APP.md §14.138, §14.56, §14.112 | docs/MANUAL_PLAN.md §10.120 | docs/DAT.md §14.142 */
import { wallDelay } from '../hooks/devClock';
import { workPercent } from './WorksAccount';
import { WORKS_STAGES } from '@atg/shared';
import { useTimeBasis } from '../hooks/durations';
import { useGameClock } from '../hooks/useGameClock';
import { siteName } from '../i18n/genericMine';
import { formatDuration } from '../i18n/displayUnits';
import type { Language } from '../i18n/terms';
import { worksLabels } from '../i18n/worksLabels';
import { siteProgress } from '../scenes/three/works/progress';
import { progressOf, type SiteReading } from '../scenes/three/worksite/site';
import { pauseWords } from '../i18n/devClock';
import type { PlanetBuilding, PlanetDetail } from '../api';

/** The stage of the works in words, as the planet and the inspection show it.
 * The announcement changes with the stage only, never with the clock. */
export function SiteStage({ site, lang }: { site: SiteReading; lang: Language }) {
  const now = useGameClock(), basis = useTimeBasis(), words = worksLabels[lang];
  const b = site.building, { stage, share, turnsAt } = progressOf(site, now);
  if (b.status !== 'constructing' && b.status !== 'demolishing') return null;
  const down = b.status === 'demolishing', n = WORKS_STAGES.indexOf(stage), of = WORKS_STAGES.length;
  const name = words.stage[stage], left = site.frozenAt === null && b.completesAt ? Date.parse(b.completesAt) - now : null;
  const time = (ms: number) => formatDuration(lang, ms / 1000, 'long');
  const real = (ms: number) => {
    const wait = wallDelay(ms);
    return wait === null ? pauseWords[lang] : words.real(time(wait));
  };
  const following = !down && turnsAt !== null ? WORKS_STAGES[n + 1] : undefined;
  return (
    <section className="site-stage" aria-label={words.works} data-down={down || undefined}>
      <ol aria-hidden="true">
        {WORKS_STAGES.map((key, i) => (
          <li key={key} data-state={i === n ? 'now' : i < n ? 'done' : 'ahead'} />
        ))}
      </ol>
      <p>
        <strong>{down ? words.stands : words.step(n + 1, of)} · {name}{share !== null && <> · <span className="site-stage__share">{workPercent(share, lang)}</span></>}</strong>
        {following && left !== null && <span>{wallDelay(turnsAt! - now) === null ? words.waits(words.stage[following]) : words.next(words.stage[following], real(turnsAt! - now))}</span>}
      </p>
      {left !== null && left > 0 && (
        <span className="site-stage__spoken">
          {words.left}{lang === 'fr' ? '\u00a0: ' : ': '}
          {[basis ? words.game(time(left * basis)) : '', real(left)].filter(Boolean).join(' · ')}
        </span>
      )}
      <span className="site-stage__spoken" aria-live="polite" aria-atomic="true">
        {down ? words.saidDown(siteName(lang, b), name) : words.said(siteName(lang, b), n + 1, of, name)}
      </span>
    </section>
  );
}

/** The stage beside the name of a plot. */
export function StageWord({ building: b, world, lang }: { building: PlanetBuilding; world: Pick<PlanetDetail, 'hibernation'>; lang: Language }) {
  const { stage } = siteProgress(b, world, useGameClock());
  return stage === 'finished' ? null : <span>{worksLabels[lang].stage[stage]}</span>;
}
