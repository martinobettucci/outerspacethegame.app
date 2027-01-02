/** @spec docs/BACKLOG.md#O1-85 | docs/DESIGN_SYSTEM_APP.md §14.139 | docs/MANUAL_PLAN.md §10.122 */
/** @spec docs/BACKLOG.md#O4-14 | docs/COMBAT.md §25 | docs/ANIMATION.md §12 | docs/DESIGN_SYSTEM_APP.md §14.74 | docs/MANUAL_PLAN.md §10.53 | docs/DAT.md §14.54 */
/** @spec docs/BACKLOG.md#O1-40 | docs/DESIGN_SYSTEM_APP.md §§14.47/14.54 | docs/BROADCAST.md §7.4 | docs/OVERHAUL.md §O1.40 | docs/MANUAL_PLAN.md §10.32 */
/** @spec docs/BACKLOG.md#O4 | docs/COMBAT.md §1–§7 | docs/DESIGN_GUIDE.md §6/§9.2/§10 | docs/DESIGN_SYSTEM.md §6/§9 | docs/DESIGN_SYSTEM_APP.md §5/§6/§14 | docs/MANUAL_PLAN.md §6 */
import { ListAbout } from '../components/About';
import { Box, Boxes, Crosshair, Heart, Shield, Target } from 'lucide-react';
import { unitStats, type CombatReport, type GroundVehicle, type UnitKey } from '@atg/shared';
import { EncounterStage } from './EncounterStage';
import { inspectUnit } from './encounter';
import { useCombatText } from './copy';

import { Meter, Readout, UnitArt, UnitName } from './Instruments';

export function UnitProfile({
  kind,
  level,
  unit,
  latest,
  location,
}: {
  kind: UnitKey;
  level: number;
  unit?: GroundVehicle;
  latest?: CombatReport;
  location?: import('./battleField').BattleField;
}) {
  const { format, copy, targets } = useCombatText();
  const hp = unit?.hp;
  const stats = unitStats(kind, level);
  return (
    <div className="def-stack">
      <div className="def-head">
        <div className="def-subject">
          <UnitArt kind={kind} level={level} size={44} />
          <h3>
            <UnitName kind={kind} level={level} />
          </h3>
        </div>
        <span className="def-kicker">{format.size(stats.size)}</span>
      </div>
      <ListAbout kind="unit" itemKey={kind} level={level} />
      <EncounterStage
        compact
        shot={{ ...inspectUnit(kind, level, unit, latest, format), terrain: location }}
      />
      <div className="def-stats def-dual">
        <Readout label={copy.firepower} icon={Crosshair} tone="warm">
          {format.numeric(stats.attack)}
        </Readout>
        <Readout label={copy.hp} icon={Heart} tone="cold">
          {hp === undefined ? format.numeric(stats.hp) : format.integrity(hp, stats.hp)}
        </Readout>
        <Readout label={copy.armorSlot} icon={Box}>
          {stats.slots}
        </Readout>
        <Readout label={copy.containers} icon={Boxes}>
          {stats.containers}
        </Readout>
        {stats.mitigation > 0 && (
          <Readout label={copy.armor} icon={Shield}>
            {format.pct(stats.mitigation)}
          </Readout>
        )}
      </div>
      {hp !== undefined && <Meter label={copy.health} current={hp} max={stats.hp} />}
      <p className="def-hint">
        <Target size={16} aria-hidden />
        {targets[kind]}
      </p>
    </div>
  );
}
