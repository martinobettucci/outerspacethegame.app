/** @spec docs/BACKLOG.md#O5-51 | docs/DAT.md §14.229 | docs/DESIGN_SYSTEM_APP.md §14.240 | docs/MANUAL_PLAN.md §10.215 */
/** @spec docs/BACKLOG.md#O1-110 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.196 | docs/MANUAL_PLAN.md §10.174 */
/** The short blocks: the reserve of a warehouse, the probes of a pad, the
 * garrison, the storage of the colony and the figures of the building. */
import { Boxes, DoorOpen, HeartPulse, Info, Orbit, Radar, Shield } from 'lucide-react';
import { PROBE, STORAGE_BRAKE_START, storageBrake, type StorageReading } from '@atg/shared';
import type { PlanetBuilding, PlanetDetail } from '../../api';
import { colonyLabels } from '../../i18n/colonyLabels';
import { localeFor } from '../../i18n/catalogue';
import { textFor } from '../../i18n/language';
import type { Language } from '../../i18n/terms';
import { plantRecipe } from '../../scenes/three/siteActivity';
import { About, buildingSays } from '../About';
import { BuildingCondition, type ConditionProps } from '../BuildingCondition';
import { OperationTimer } from '../OperationTimer';
import { StorageCurve } from '../StorageCurve';
import { percentText } from '../../i18n/tradeLabels';
import { PanelBlock } from './PanelBlock';
import type { PanelProps } from './panelProps';

const SIZES = ['s', 'm', 'l'] as const;
type Room = Record<(typeof SIZES)[number], number>;
const total = (room: Room) => SIZES.reduce((sum, size) => sum + room[size], 0);

export function StoreBlock({ building, vehicles, lang, onApply, onOpen }: {
  building: PlanetBuilding; vehicles: PanelProps['vehicles']; lang: Language; onApply: PanelProps['onApply']; onOpen: () => void;
}) {
  const words = textFor(lang).planet;
  return (
    <PanelBlock id="store" icon={Boxes} help="warehouse"
      figure={vehicles && total(vehicles.stored) + ' / ' + total(vehicles.capacity)}>
      {vehicles && (
        <table className="panel-rooms" data-testid="vehicles-usage">
          <thead><tr><th scope="col">{words.vehiclesTitle}</th>{SIZES.map((size) => <th key={size} scope="col">{size.toUpperCase()}</th>)}</tr></thead>
          <tbody>
            <tr><th scope="row">{colonyLabels[lang].storedHull}</th>
              {SIZES.map((size) => <td key={size}>{vehicles.stored[size]} / {vehicles.capacity[size]}</td>)}</tr>
            {vehicles.privateFree && SIZES.some((size) => vehicles.privateFree![size] !== vehicles.capacity[size] - vehicles.stored[size]) && <tr><th scope="row">{words.privateFree}</th>
              {SIZES.map((size) => <td key={size}>{vehicles.privateFree![size]}</td>)}</tr>}
          </tbody>
        </table>
      )}
      <p className="ls-section-subtitle">{words.vehiclesHint}</p>
      <button type="button" className="ls-button ls-button--block" aria-haspopup="dialog" onClick={onOpen}>
        <DoorOpen size={14} aria-hidden /> {colonyLabels[lang].openWarehouse}
      </button>
      <label className="ls-field">
        <span>{words.warehouseVisibility}</span>
        <select className="ls-select" value={building.visibility ?? 'private'}
          onChange={(event) => onApply({ visibility: event.target.value as 'public' | 'private' })}>
          <option value="private">{words.warehousePrivate}</option>
          <option value="public">{words.warehousePublic}</option>
        </select>
      </label>
      <p className="ls-section-subtitle">{words.warehouseVisibilityHint}</p>
    </PanelBlock>
  );
}

export function ProbesBlock({ building, probes, lang, openChart }: {
  building: PlanetBuilding; probes: NonNullable<PlanetDetail['probes']>; lang: Language; openChart?: () => void;
}) {
  const legends = colonyLabels[lang];
  return (
    <PanelBlock id="probes" icon={Radar} help="probes" figure={probes.built + ' / ' + probes.capacity}>
      <p className="panel-reading">{legends.rollingProbeQuota} <b>{probes.built} / {probes.capacity}</b></p>
      <p className="panel-reading">{legends.availableLevel} <b>{probes.maxLevel}</b></p>
      <p className="ls-section-subtitle" data-probe-levels="true">{legends.probeLevelStarts(building.level, PROBE.startsPerDay.pad)}</p>
      {probes.nextAt && <OperationTimer label={legends.nextOpening} completesAt={probes.nextAt} compact />}
      {openChart && <button className="ls-button" type="button" onClick={openChart}><Orbit size={14} aria-hidden /> {legends.openOrbitalChart}</button>}
    </PanelBlock>
  );
}

export function GarrisonBlock({ units, lang, open }: { units: number; lang: Language; open: () => void }) {
  return (
    <PanelBlock id="garrison" icon={Shield} figure={units || null}>
      <button className="ls-button" type="button" onClick={open}><Shield size={14} aria-hidden /> {colonyLabels[lang].openGarrison}</button>
    </PanelBlock>
  );
}

export function StorageBlock({ storage, lang }: { storage: StorageReading; lang: Language }) {
  return (
    <PanelBlock id="storage" icon={Boxes} warn={storageBrake(storage.storageU) < 1 && storage.storageU > STORAGE_BRAKE_START}
      figure={percentText(lang, Math.floor(storage.storageU * 100))}>
      <StorageCurve storage={storage} lang={lang} />
    </PanelBlock>
  );
}

export function EffectsBlock({ building, world, lang }: { building: PlanetBuilding; world?: PlanetDetail; lang: Language }) {
  // The limit « one per planet » helps to choose a building. This one already stands.
  const recipe = plantRecipe(building);
  if (!buildingSays(building.key, world, recipe, lang)) return null;
  return (
    <PanelBlock id="effects" icon={Info}>
      <About kind="building" itemKey={building.key} world={world} recipe={recipe} bare said={{ one: true }} />
    </PanelBlock>
  );
}

export function IntegrityBlock(props: ConditionProps & { lang: Language }) {
  const { site, lang } = props;
  const figure = (n: number) => n.toLocaleString(localeFor(lang), { maximumFractionDigits: 2 });
  return (
    <PanelBlock id="integrity" icon={HeartPulse} target="repair" warn={site.repairOre > 0 && site.repairDueAt === null}
      figure={figure(site.hp) + ' / ' + figure(site.maxHp)}>
      <BuildingCondition key={site.revision} {...props} />
    </PanelBlock>
  );
}
