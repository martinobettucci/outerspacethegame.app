/** @spec docs/BACKLOG.md#O1-110 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.196 | docs/MANUAL_PLAN.md §10.174 */
/** @spec docs/BACKLOG.md#O5-40 | docs/DESIGN_GUIDE.md §6.4 | docs/DAT.md §14.183 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.183 | docs/MANUAL_PLAN.md §10.160 */
import type { LandReading } from '@atg/shared';
import { Waves, ZapOff } from 'lucide-react';
import type { PlanetDetail } from '../api';
import { workMass } from '../i18n/accountLabels';
import { formatWatch } from '../i18n/displayUnits';
import { landLabels } from '../i18n/landLabels';
import { powerNumber } from '../i18n/powerLabels';
import type { Language } from '../i18n/terms';
import { tonnes } from '../unlock/unlockCopy';
import { OperationTimer } from './OperationTimer';
import { PanelBlock } from './panel/PanelBlock';

type World = Pick<PlanetDetail, 'stock' | 'hibernation'> & { land?: LandReading | null };

/** The panel of the structure itself: its plots, its cells, and what a cut means. */
export function LandDesk({ world, lang }: { world: World; lang: Language }) {
  const land = world.land;
  if (!land) return null;
  const copy = landLabels[lang], number = (n: number) => powerNumber(n, lang);
  return (
    <PanelBlock id="land" icon={Waves} help="land" warn={!land.powered} figure={copy.of(number(land.used), number(land.plots))}>
      <div className="land-desk" data-testid="land-desk" data-power={land.powered ? 'on' : 'off'}>
      <p className="ls-limiting-line" data-tone={land.powered ? 'success' : 'danger'} role="status">
        {!land.powered && <ZapOff size={13} aria-hidden />}
        <span>{land.powered ? copy.on : copy.cut + ' ' + copy.cutRule}</span>
      </p>
      <dl className="land-desk__figures">
        <div><dt>{copy.open}</dt><dd>{copy.of(number(land.plots), number(land.limit))}</dd></div>
        <div><dt>{copy.used}</dt><dd>{copy.of(number(land.used), number(land.plots))}</dd></div>
        <div><dt>{copy.upkeep}</dt><dd>{tonnes(land.upkeepCells, lang)}</dd></div>
        <div><dt>{copy.held}</dt><dd>{tonnes(world.stock.fuel_cells?.amount ?? 0, lang, 'stock')}</dd></div>
      </dl>
      {!land.powered ? <p>{copy.restart(workMass(land.restartCells, lang, 'price'))} {copy.restartNote}</p>
        : land.outAt ? <OperationTimer label={copy.lasts} completesAt={land.outAt} compact />
        : land.upkeepCells > 0 && <p>{copy.lasting}</p>}
      <small>{copy.limit}</small>
      </div>
    </PanelBlock>
  );
}

/** On a building that waits in the dark. */
export function DarkPlot({ world, lang, locate }: { world?: World; lang: Language; locate?: () => void }) {
  const copy = landLabels[lang], land = world?.land;
  return (
    <div className="land-dark" role="status">
      <p className="ls-limiting-line" data-tone="danger"><ZapOff size={13} aria-hidden /><span>{copy.dark}</span></p>
      {land && <p>{copy.restart(workMass(land.restartCells, lang, 'price'))}</p>}
      {locate && <button type="button" className="ls-button" onClick={locate}><Waves size={14} aria-hidden /> {copy.see}</button>}
    </div>
  );
}

/** In the watch list of the colony, above the works. */
export function LandAlarm({ land, lang, locate }: { land: LandReading; lang: Language; locate: () => void }) {
  const copy = landLabels[lang];
  return (
    <button type="button" className="site-alarm" data-state="no-team" data-testid="land-alarm" onClick={locate}>
      <ZapOff size={17} aria-hidden />
      <span>
        <strong>{copy.title}</strong>
        <span>{copy.cut}</span>
        {land.cutAt && <span>{formatWatch(lang, Date.parse(land.cutAt), false)}</span>}
      </span>
    </button>
  );
}
