/** @spec docs/BACKLOG.md#O4-7 | docs/BACKLOG.md#O4-8 | docs/COMBAT.md §18 | docs/SCHEMA.md §094 | docs/DAT.md §14.41 | docs/DESIGN_SYSTEM_APP.md §14.64 | docs/MANUAL_PLAN.md §10.41 */
import type { ShipContact } from '@atg/shared';
import { RadioTower, TriangleAlert } from 'lucide-react';
type Fix = NonNullable<ShipContact['hostile']>['radar'];

/** Scope is north-up and observer-centred. Only authorized observations
 * are plotted. The sweep is decorative and never predicts a route. */
export function HunterScope({ fix, fr, still }: { fix: Fix; fr: boolean; still: boolean }) {
  if (!fix) return null;
  const p = fix.ship;
  const title = fix.planet
    ? p
      ? fr
        ? 'Planète et vaisseau'
        : 'Planet and ship'
      : fr
        ? 'Radar planétaire'
        : 'Planetary radar'
    : fr
      ? 'Radar embarqué'
      : 'Ship radar';
  const warning = p && !fix.planet && p.margin <= p.radius * 0.15;
  const gap =
    p && new Intl.NumberFormat(fr ? 'fr-FR' : 'en-US', { maximumFractionDigits: 2 }).format(p.margin);
  const hint = warning
    ? fr
      ? 'Limite de portée'
      : 'At range limit'
    : fr
      ? 'Marge radar'
      : 'Radar margin';
  const x = p ? (p.dx / p.radius) * 28 : 0;
  const y = p ? (p.dy / p.radius) * 28 : 0;
  return (
    <section
      className="wing-bearing"
      aria-label={fr ? 'Couverture radar' : 'Radar coverage'}
      data-still={still}
      data-close={!!warning}
    >
      {p ? (
        <svg viewBox="-35 -35 70 70" aria-hidden="true">
          <circle r="31" fill="#041414" stroke="#799691" strokeWidth="1.5" />
          <circle r="28" fill="none" stroke="#559092" strokeDasharray="1 2" />
          <circle r="14" fill="none" stroke="#305453" strokeWidth=".8" />
          <path d="M-28 0H28M0 -28V28" stroke="#456766" strokeWidth=".8" />
          <g className="wing-beam">
            <path d="M0 0L-14 -24.24 A28 28 0 0 1 0 -28Z" fill="#57ffd7" opacity=".12" />
            <path d="M0 0V-28" stroke="#8affce" strokeWidth=".7" />
          </g>
          <circle r="2" fill="#aeffeb" />
          <circle r="6" cx={x} cy={y} fill="#ffac59" opacity=".28" />
          <path
            d={`M${x} ${y - 3.5}l3.5 3.5l-3.5 3.5l-3.5 -3.5Z`}
            fill="#ffc375"
            stroke="#5d351e"
            strokeWidth=".6"
          />
        </svg>
      ) : (
        <RadioTower size={20} />
      )}
      <div>
        <small>{title}</small>
        {p && (
          <>
            <strong>{p.name}</strong>
            <span>
              {warning && <TriangleAlert size={13} />} {hint} · {gap} pc
            </span>
          </>
        )}
      </div>
    </section>
  );
}
