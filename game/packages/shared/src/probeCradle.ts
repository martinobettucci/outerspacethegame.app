/** @spec docs/BACKLOG.md#O2-50 | docs/GEAR_CATALOG.md §1 | docs/DAT.md §14.139 */
export function cradleCapacity(parts: readonly string[]): number {
  if (parts.includes('probe_cradle_enhanced')) return 2;
  return parts.includes('probe_cradle') ? 1 : 0;
}

export function cradleStopped(status: string, follows?: string | null): boolean {
  return !follows && ['idle', 'hovering', 'docked'].includes(status);
}

type Point = { x: number; y: number };
export function sameProbeSite(a: Point, b: Point): boolean {
  return Math.hypot(a.x - b.x, a.y - b.y) < 1e-6;
}

/** A probe built aboard starts beside the carrier, not in the orbit below. */
export function probeAtPad(
  probe: Point & { hullCategory: string; status: string; hoverBodyId: string | null },
  ship: Point,
  orbit: string | null,
): boolean {
  return probe.hullCategory === 'probe' && sameProbeSite(probe, ship)
    && probe.status === (orbit ? 'hovering' : 'idle') && probe.hoverBodyId === orbit;
}

export interface CarriedProbe {
  id: string;
  name: string;
  level: number;
  fuelUnits: number;
  hp: number;
}
