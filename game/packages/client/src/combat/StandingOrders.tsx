/** @spec docs/BACKLOG.md#O1-40 | docs/DESIGN_SYSTEM_APP.md §§14.47/14.54 | docs/BROADCAST.md §7.4 | docs/OVERHAUL.md §O1.40 | docs/MANUAL_PLAN.md §10.32 */
import { Switch } from '../components/Hardware';
/** @spec docs/BACKLOG.md#O1 | docs/GAME_BOOK.md §17/26 | docs/ASSET_PIPELINE.md §10 | docs/DAT.md §12 | docs/DESIGN_SYSTEM.md §7/9 | docs/DESIGN_SYSTEM_APP.md §14 | docs/MANUAL_PLAN.md §10 */
/** @spec docs/BACKLOG.md#O4 | docs/COMBAT.md §1–§7 | docs/DESIGN_GUIDE.md §6/§9.2/§10 | docs/DESIGN_SYSTEM.md §6/§9 | docs/DESIGN_SYSTEM_APP.md §5/§6/§14 | docs/MANUAL_PLAN.md §6 */
import { useState } from 'react';
import { BadgeCheck, Crosshair, SlidersHorizontal } from 'lucide-react';
import {
  COMBAT_POSTURES, COMBAT_PRIORITIES,
  type CombatOrder, type CombatPosture, type CombatShip, type GroundVehicle,
} from '@atg/shared';
import { useCombatText } from './copy';
import {groundPolicies} from './copy';
import { Inactive } from './Instruments';
import type { Controls } from './useDefense';

type Subject = { ship: CombatShip } | { unit: GroundVehicle; bodyId: string };

export function StandingOrders({ subject, controls }: { subject: Subject; controls: Controls }) {
  const vessel = 'ship' in subject ? subject.ship : undefined;
  const source = 'ship' in subject ? subject.ship : subject.unit;
  const remote = [source.id, source.posture, source.priority, vessel?.retaliate, vessel?.evade].join('/');
  return <Editor subject={subject} key={remote} controls={controls} />;
}

function Editor({ subject, controls }: { subject: Subject; controls: Controls }) {
  const {format, copy, postures, policyHint, priorityNames}=useCombatText();
  const vessel = 'ship' in subject ? subject.ship : undefined;
  const source = 'ship' in subject ? subject.ship : subject.unit;
  const name = 'ship' in subject ? subject.ship.name : format.selectedUnit(subject.unit.key, subject.unit.level);
  const armed = !vessel || vessel.category === 'combat';
  const [posture, setPosture] = useState<CombatPosture>(armed ? source.posture : 'hold');
  const [priority, setPriority] = useState(source.priority);
  const [retaliate, setRetaliate] = useState(vessel?.retaliate ?? false);
  const [evade, setEvade] = useState(vessel?.evade ?? false);
  const choices = vessel ? COMBAT_POSTURES : groundPolicies;
  const dirty = (armed && (posture !== source.posture || priority !== source.priority))
    || (!!vessel && (evade !== vessel.evade || (armed && retaliate !== vessel.retaliate)));
  const lock = vessel?.status === 'warehoused' ? copy.onlyStorage : null;
  const opensFire = posture === 'all' || posture === 'unknown';
  function submit() {
    let order: CombatOrder;
    if ('ship' in subject) {
      order = { action: 'policy', shipId: source.id, posture, priority, retaliate: armed && retaliate, evade };
    } else {
      if (posture === 'escort') return;
      order = { action: 'unit_policy', unitId: source.id, bodyId: subject.bodyId, posture, priority };
    }
    if (opensFire) {
      controls.confirm({ heading: copy.policyWarning, target: name + ' · ' + postures[posture],
        detail: copy.autoCost, order });
    } else controls.send(order);
  }
  return <div className="def-orders">
    {armed ? <>
      <div role="group" aria-label={copy.watch} className="def-stack">
        <h3 className="def-kicker"><SlidersHorizontal size={17} aria-hidden />{copy.watch}</h3>
        <div className="def-pills">
          {choices.map((key) => <button key={key} type="button" className="def-btn" aria-pressed={key === posture}
            onClick={() => setPosture(key)}>{postures[key]}</button>)}
        </div>
        <p className="def-hint" data-risk={opensFire || undefined}>{policyHint[posture]}</p>
      </div>
      <div role="group" aria-label={copy.priority} className="def-stack">
        <h3 className="def-kicker"><Crosshair size={17} aria-hidden />{copy.priority}</h3>
        <div className="def-pills">
          {COMBAT_PRIORITIES.map((key) => <button key={key} type="button" className="def-btn"
            aria-pressed={key === priority} onClick={() => setPriority(key)}>{priorityNames[key]}</button>)}
        </div>
      </div>
    </> : <p className="def-hint">{copy.unarmed}</p>}
    {vessel && <div className="def-pills">
      {armed && posture !== 'hold' && <label className="def-check">
        <Switch checked={retaliate} onChange={(e) => setRetaliate(e.target.checked)} />
        {copy.returnFire}
      </label>}
      <label className="def-check">
        <Switch checked={evade} onChange={(e) => setEvade(e.target.checked)} />
        {copy.automatic}
      </label>
    </div>}
    <Inactive reason={lock} />
    <button className="def-btn def-gold" type="button" onClick={submit} disabled={!dirty || controls.busy || !!lock}>
      <BadgeCheck aria-hidden size={18}/>{copy.apply}
    </button>
  </div>;
}
