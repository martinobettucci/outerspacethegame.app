/** @spec docs/BACKLOG.md#O1-114 | docs/DESIGN_SYSTEM_APP.md §14.202 | docs/MANUAL_PLAN.md §10.180 */
/** @spec docs/BACKLOG.md#O1-110 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.196 | docs/MANUAL_PLAN.md §10.174 */
/** Everything under way in this building, each work with its goods and its crew. */
import { Hammer } from 'lucide-react';
import { builtMs, recipeEngine } from '@atg/shared';
import type { PlanetBuilding, PlanetDetail, WorkReading } from '../../api';
import { useTimeBasis, span } from '../../hooks/durations';
import { useGameClock } from '../../hooks/useGameClock';
import { accountLabels } from '../../i18n/accountLabels';
import { recipeName } from '../../i18n/catalogue';
import { crewWords } from '../../i18n/construction';
import { tankLabel } from '../../i18n/displayUnits';
import { siteName } from '../../i18n/genericMine';
import { panelWords } from '../../i18n/panelBlocks';
import type { Language } from '../../i18n/terms';
import type { SiteReading } from '../../scenes/three/worksite/site';
import { CrewEditor, WorkActions, type SiteCommand } from '../ConstructionPace';
import { OperationTimer } from '../OperationTimer';
import { OrderAccount } from '../OrderAccount';
import { SiteStage } from '../SiteStage';
import { workPercent, WorksAccount } from '../WorksAccount';
import { PanelBlock } from './PanelBlock';

/** The works of a site that wait for the captain. */
const calls = (work: WorkReading) => work.state === 'waiting' || work.state === 'suspended' || !!work.stop;

/** The time left of one work, its share when no end is known, or how many there are. */
function WorksFigure({ works, endsAt, lang }: { works: WorkReading[]; endsAt: string | null; lang: Language }) {
  const now = useGameClock(), basis = useTimeBasis();
  if (works.length > 1) return <>{works.length}</>;
  const work = works[0];
  if (work?.state === 'suspended') return <>{crewWords[lang].pausedShort}</>;
  if (work?.state === 'waiting') return <>{accountLabels[lang].waitingShort}</>;
  const end = work ? work.endsAt : endsAt;
  const left = end ? Math.max(0, Date.parse(end) - now) : null;
  return <>{left !== null ? span(left * (basis || 1), lang) : work ? workPercent(builtMs(work, now) / work.totalMs, lang) : null}</>;
}

export function WorksBlock({ building, site, world, lang, scale, refresh, onWork, onAbandon, workBusy }: {
  building: PlanetBuilding; site: SiteReading; world?: PlanetDetail; lang: Language; scale: number;
  refresh: () => Promise<unknown>; onWork?: SiteCommand; onAbandon?: (workId: string) => void; workBusy?: boolean;
}) {
  const own = building.works;
  const orders = world?.orders?.filter((work) => work.subject?.hostId === building.id) ?? [];
  const staged = building.status === 'constructing' || building.status === 'demolishing';
  const timed = !!building.completesAt && building.status !== 'active' && !orders.some((work) => work.kind === 'retool');
  if (!own && !orders.length && !staged && !timed) return null;
  const all = [...(own ? [own] : []), ...orders];
  const engine = recipeEngine(building.recipe);
  const next = building.status !== 'retooling' ? panelWords[lang].ends
    : engine ? tankLabel(lang, engine) : recipeName(lang, building.recipe ?? '');
  // The slider beside it already gives the crew of a site.
  const editable = !!world && !!onWork && !!own && own.state !== 'held' && own.state !== 'suspended';
  return (
    <PanelBlock id="works" icon={Hammer} open warn={all.some(calls)} help={building.status === 'retooling' ? 'retool' : all.length ? 'works' : undefined}
      figure={<WorksFigure works={all} endsAt={building.completesAt} lang={lang} />}>
      {staged && <SiteStage site={site} lang={lang} />}
      {timed && <OperationTimer completesAt={building.completesAt!} label={next} tone={building.status === 'demolishing' ? 'danger' : 'warning'} />}
      {own && <>
        <WorksAccount works={own} lang={lang} crewBeside={editable} />
        {editable && <CrewEditor key={own.id} work={own} building={building.key} world={world!} onOrder={onWork!}
          busy={workBusy} lang={lang} scale={scale} />}
        {onAbandon && <WorkActions work={own} lang={lang} name={siteName(lang, building)} onOrder={onWork} onAbandon={onAbandon} busy={workBusy} />}
      </>}
      {orders.map((work) => <OrderAccount key={work.id} work={work} owner={world!} world={world} refresh={refresh} />)}
    </PanelBlock>
  );
}
