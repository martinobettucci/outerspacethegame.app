/** @spec docs/BACKLOG.md#O1-132 | docs/DAT.md §14.247 */
/** @spec docs/BACKLOG.md#O1-110 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.196 | docs/MANUAL_PLAN.md §10.174 */
/** What this building makes for ships and stores, with the plan press of a port. */
import type { ReactNode } from 'react';
import { LockOpen, Wrench } from 'lucide-react';
import { beyondWorld, GEAR, governancePrivileges, technologySubject, UPGRADE_EFFECTS, type TechNodeKey } from '@atg/shared';
import type { PlanetBuilding, PlanetDetail } from '../../api';
import { articleHours } from '../../game/articleHours';
import { levelMark, term } from '../../i18n/catalogue';
import { colonyLabels } from '../../i18n/colonyLabels';
import { textFor } from '../../i18n/language';
import { panelWords } from '../../i18n/panelBlocks';
import type { Language } from '../../i18n/terms';
import { ListAbout } from '../About';
import { FirstMineNotice } from '../FirstMineNotice';
import { gearPicture } from '../gearPicture';
import { ItemTile, ResourceCost } from '../InventoryVisuals';
import { TicketFooter } from '../Machining';
import { gearLimit, studyOf } from '../orderRules';
import { PanelBlock } from './PanelBlock';
import type { PanelProps } from './panelProps';

/** What this building can fit out. The plans have their own press. */
export const madeHere = (building: PlanetBuilding) =>
  Object.values(GEAR).filter((made) => made.fabricator === building.key && !made.design);

export function GearBlock({ building, world, colony, printDesk, gearInventory, maxLevelBySeed, lang, onFabricate, onStudy }: {
  building: PlanetBuilding; world?: PlanetDetail; colony?: PlanetDetail['colony']; printDesk?: ReactNode;
  gearInventory?: PanelProps['gearInventory']; maxLevelBySeed: number; lang: Language;
  onFabricate: (itemKey: string) => void; onStudy?: (node: TechNodeKey) => void;
}) {
  const words = textFor(lang).planet, legends = colonyLabels[lang];
  const industrial = governancePrivileges(world?.tech.governingArchetypes ?? []).industrialDuration;
  const tenths = new Intl.NumberFormat(lang, { maximumFractionDigits: 1 });
  const recipes = madeHere(building)
    .map((d) => ({ d, study: studyOf(world, d.key) }))
    // What this world will never learn closes the catalogue.
    .sort((a, b) => Number(a.study?.learnable === false) - Number(b.study?.learnable === false));
  const localOrders = gearInventory?.fabricating.filter((item) => item.hostId === building.id && (!item.order || !world?.orders)) ?? [];
  const full = gearInventory?.privateFree === 0;
  const stored = gearInventory?.items.reduce((s, i) => s + i.count, 0) ?? 0;
  // Rooms open to visitors or places already promised: only then do the private places say something new.
  const apart = gearInventory && !full && gearInventory.privateFree !== gearInventory.capacity - stored;
  return (
    <PanelBlock id="gear" icon={Wrench} help="gear" warn={full}
      figure={gearInventory && panelWords[lang].free(String(gearInventory.privateFree))}>
      {gearInventory && (
        <div className="cmd-fabrication-balance">
          <header>
            <span>{words.gearInventory}</span>
            <strong>{stored}/{gearInventory.capacity}</strong>
          </header>
          {apart && <p className="panel-reading">{words.privateFree} <b>{gearInventory.privateFree}</b></p>}
          {full && <p className="ls-limiting-line" data-tone="warning" role="status">
            {words.itemFull} {words.itemWait}
          </p>}
          {gearInventory.items.length > 0 && <div className="cmd-cell-grid">
            {gearInventory.items.map((item) => (
              <ItemTile
                key={item.itemKey}
                itemKey={item.itemKey}
                count={item.count}
              />
            ))}
          </div>}
        </div>
      )}
      {localOrders.length > 0 && (
        <div className="cmd-fabrication-balance">
          <header>
            <span>{words.gearFabricating}</span>
            <strong>{localOrders.length}</strong>
          </header>
          <div className="cmd-cell-grid">
            {localOrders.map((item) => (
              <ItemTile
                key={item.id}
                itemKey={item.itemKey}
                state="fabricating"
                footer={<TicketFooter ticket={item}/>}
              />
            ))}
          </div>
        </div>
      )}
      {printDesk&&<div data-room-desk="press" data-use-target="press">{printDesk}</div>}
      <div className="cmd-fabrication-catalog">
        {recipes.map(({ d, study }) => {
          const colonizer = d.key === 'colonizer';
          const required = d.fabricatorMinLevel ?? 1;
          const limit = gearLimit(d, building.level, study, !!colony?.researched);
          const reason = limit === 'noDna'
            ? words.gearNoDna
            : limit === 'level'
            ? words.gearRequired(term(lang, building.key), required)
              + (maxLevelBySeed < required ? '. ' + beyondWorld[lang] : '')
            : limit === 'colony' ? legends.colonyProgramRequired : null;
          const label = term(lang, d.key);
          // The time of the confirmation. A stopped site gives none: its reason is said elsewhere.
          const hours = articleHours(building, d, industrial);
          const time = hours !== undefined && hours > 0 && Number.isFinite(hours) ? ` · ${tenths.format(hours)} h` : '';
          return (
            <article key={d.key} className="cmd-fabrication-recipe" data-use-target={'make:' + d.key}>
              <img
                className="cmd-fabrication-portrait"
                alt=""
                src={gearPicture(d.key)}
                width={64}
                height={64}
                loading="lazy"
                decoding="async"
              />
              <div className="cmd-fabrication-recipe__copy">
                <strong>{label}</strong>
                <ListAbout kind="gear" itemKey={d.key} />
                <small>{d.freightOnly ? legends.freightArticle : term(lang, d.slot)}{time}{d.dormant ? ` ${legends.dormant}` : ''}{d.fabricatorMinLevel && !study ? ` · ${term(lang, d.fabricator)} ${levelMark(lang, d.fabricatorMinLevel)}` : ''}</small>
                {d.slot === 'cargo' && d.kind === 'upgrade' && <span>{legends.holdExtension(UPGRADE_EFFECTS.cargo.containersMult[d.level! - 1]!)}</span>}
                <ResourceCost cost={colonizer && colony ? colony.cost : d.fabricationCost} size={22} />
                {study?.learnable && <span className="cmd-gear-study" id={d.key + '-study'}>{words.gearStudy}</span>}
                {colonizer && colony && !reason && <span>{colony.issued ? legends.thisWorldHasIssuedIts : legends.firstDeliveryPending}</span>}
                {reason
                  ? <span className="cmd-gear-unavailable" id={d.key + '-limit'}>{reason}</span>
                  : study ? null
                  : <FirstMineNotice id={d.key + '-first-mine'} world={world} instalments
                      oreT={(colonizer && colony ? colony.cost : d.fabricationCost).ore ?? 0} />}
              </div>
              {study?.learnable ? (
                <button
                  type="button"
                  className="ls-button"
                  data-study
                  aria-describedby={d.key + '-study'}
                  aria-label={words.unlockFirst + ' ' + term(lang, technologySubject(study.node))}
                  onClick={() => onStudy?.(study.node)}
                >
                  <LockOpen size={15} aria-hidden /> {words.unlockFirst}
                </button>
              ) : (
              <button
                type="button"
                className="ls-button"
                data-use-key
                disabled={!!reason || full}
                aria-describedby={d.key + (reason ? '-limit' : '-first-mine')}
                aria-label={words.gearFabricate + ' ' + label}
                onClick={() => onFabricate(d.key)}
              >
                {words.gearFabricate}
              </button>
              )}
            </article>
          );
        })}
      </div>
    </PanelBlock>
  );
}
