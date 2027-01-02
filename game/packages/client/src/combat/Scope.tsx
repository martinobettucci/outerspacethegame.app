/** @spec docs/BACKLOG.md#O2-32 | docs/FLIGHT.md §23 | docs/COMBAT.md §14 | docs/SCHEMA.md §090 | docs/DAT.md §14.36 | docs/DESIGN_SYSTEM_APP.md §14.60 | docs/MANUAL_PLAN.md §10.37 */
/** @spec docs/BACKLOG.md#O4-5 | docs/FLIGHT.md §24 | docs/COMBAT.md §15 | docs/SCHEMA.md §091 | docs/DAT.md §14.37 | docs/DESIGN_SYSTEM_APP.md §14.61 | docs/MANUAL_PLAN.md §10.38 */
/** @spec docs/BACKLOG.md#O2-33 | docs/FLIGHT.md §25 | docs/COMBAT.md §§14–15 | docs/SCHEMA.md §092 | docs/DAT.md §14.38 | docs/DESIGN_SYSTEM_APP.md §14.62 | docs/MANUAL_PLAN.md §10.39 */
/** @spec docs/BACKLOG.md#O1-40 | docs/DESIGN_SYSTEM_APP.md §§14.47/14.54 | docs/BROADCAST.md §7.4 | docs/OVERHAUL.md §O1.40 | docs/MANUAL_PLAN.md §10.32 */
/** @spec docs/BACKLOG.md#O4 | docs/COMBAT.md §1–§7 | docs/DESIGN_GUIDE.md §6/§9.2/§10 | docs/DESIGN_SYSTEM.md §6/§9 | docs/DESIGN_SYSTEM_APP.md §5/§6/§14 | docs/MANUAL_PLAN.md §6 */
import { useState } from 'react';
import { Crosshair, LocateFixed, Maximize, Radar, Shield, ShieldAlert } from 'lucide-react';
import { COMBAT, combatDistance, type CombatShip, type ShipContact } from '@atg/shared';
import { useCombatText } from './copy';

import { HullArt } from './Instruments';
import { cycleGroup, scopeGroups } from './tactics';

const ticks = Array.from({ length: 72 }, (_, n) =>
  <line key={n} x1={0} y1={-100} x2={0} y2={n % 9 === 0 ? -91 : n % 3 === 0 ? -95 : -97}
    transform={'rotate(' + n * 5 + ')'} strokeWidth={n % 9 ? 0.7 : 1.4} />);

export function Scope({ ship, contacts, selected, select }: {
  ship: CombatShip; contacts: ShipContact[]; selected?: ShipContact; select: (id: string) => void;
}) {
  const {copy, format}=useCombatText();
  const [wide, setWide] = useState(false);
  const range = ship.stats.rangePc || COMBAT.baseRadiusPc;
  const nearest = contacts[0] && combatDistance(ship, contacts[0]);
  const distance = selected ? combatDistance(ship, selected) : nearest ?? 0;
  const radius = wide ? Math.max(range * 3, Math.ceil(distance)) : range;
  const groups = scopeGroups(ship, contacts, radius);
  const count = groups.reduce((n, group) => n + group.contacts.length, 0);
  const selectedInView = selected && distance <= radius;
  return <section className="def-scope" aria-label={copy.radar}>
    <div className="def-scope-meta">
      <span className="def-kicker"><Radar size={17} aria-hidden />{copy.scope}</span>
      <strong>{format.distance(radius)}</strong>
      <small>{wide ? copy.outer : ship.stats.rangePc ? copy.ward : copy.close}</small>
    </div>
    <div className="def-scope-meta def-scope-meta--right">
      <span>{copy.plotted}</span><strong>{format.count(count, contacts.length)}</strong>
    </div>
    <div className="def-dial">
      <svg viewBox="-110 -110 220 220" fill="none" stroke="currentColor" aria-hidden="true">
        <circle r={104} opacity={0.28} strokeWidth={0.7} />
        <g opacity={0.62}>{ticks}</g>
        <circle r={87} strokeWidth={0.7} />
        <g opacity={0.4} strokeWidth={0.55}>
          <circle r={58} strokeDasharray="2 2" />
          <circle r={29} />
          <path d="M-91,0 H91 M0,-91 V91" />
          <path d="M-62,-62 L62,62 M-62,62 L62,-62" strokeDasharray="1 3" />
        </g>
        {wide && ship.stats.rangePc > 0 && <circle r={87 * range / radius} className="def-envelope" />}
        {selectedInView && <line x1={0} y1={0}
          x2={(selected.x - ship.x) * 87 / radius} y2={(selected.y - ship.y) * 87 / radius}
          className="def-envelope" strokeDasharray="2 2" />}
      </svg>
      <span className="def-center"><HullArt ship={ship} size={88} /></span>
      {groups.map((group) => {
        const focused = group.contacts.find((c) => c.id === selected?.id);
        const first = focused ?? group.contacts[0]!;
        const hostile=group.contacts.some(h=>!!h.hostile)
        const label = (hostile?'Hostile · ':'')+format.grouped(group.contacts.map((c) => c.name));
        return <button type="button" className="def-echo" key={group.contacts[0]!.id}
          style={{ left: 50 + group.x * 87 / 2.2 + '%', top: 50 + group.y * 87 / 2.2 + '%' }}
          data-hostile={hostile} aria-pressed={!!focused} aria-label={label} title={label} data-shield={first.protected || undefined}
          onClick={() => select(cycleGroup(group, selected?.id).id)}>
          {hostile?<ShieldAlert size={22} aria-hidden/>:first.protected ? <Shield size={22} aria-hidden /> : <Crosshair size={22} aria-hidden />}
          {group.contacts.length > 1 && <span>{group.contacts.length}</span>}
        </button>;
      })}
    </div>
    <div className="def-scope-meta def-scope-meta--bottom">
      <span>{selected ? selected.name : copy.nearest}</span>
      <strong>{nearest !== undefined ? format.distance(distance) : '—'}</strong>
      {selected && <small>{distance > radius ? copy.outside : format.degree({ x: selected.x - ship.x, y: selected.y - ship.y })}</small>}
    </div>
    <button className="def-btn def-icon def-zoom" type="button" aria-pressed={wide}
      title={wide ? copy.tighten : copy.widen} aria-label={wide ? copy.tighten : copy.widen} onClick={() => setWide(!wide)}>
      {wide ? <LocateFixed size={19} aria-hidden /> : <Maximize size={19} aria-hidden />}
    </button>
  </section>;
}
