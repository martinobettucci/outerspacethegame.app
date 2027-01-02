/** @spec docs/BACKLOG.md#O6-90 | docs/DAT.md §14.171 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.172 | docs/MANUAL_PLAN.md §10.150 */
/** @spec docs/BACKLOG.md#O1-57 | docs/BACKLOG.md#O1-72 | docs/DESIGN_SYSTEM_APP.md §§14.92, 14.99 */
import type { PlanView } from './three/orbit';
import type { Projected } from './three/surfaceRuntime';

/** Below the header plate, with half a sign to spare. */
const signTop = 84;

/** Half a sign, and the margin it keeps to the sides and the foot of the picture. */
const signAside = 30, signFoot = 14;

type Frame = { width: number; height: number; header?: number };

export function signPlace(at: Projected, frame: Frame, busy: boolean, pose: Pick<PlanView, 'yaw' | 'tilt'>) {
  // The numbered work plate keeps the mast. The sign stands above it.
  const mast = at.top - (busy ? 30 : 6);
  // Half the width and half the depth of the parcel as drawn. `at.y - at.top`
  // is its height of 0.76, seen at the tilt of the view.
  const yaw = pose.yaw * Math.PI / 180, tilt = pose.tilt * Math.PI / 180;
  const wide = (at.y - at.top) / (0.76 * Math.cos(tilt)) * (Math.abs(Math.cos(yaw)) + Math.abs(Math.sin(yaw))) / 2;
  const deep = wide * Math.sin(tilt);
  // A building wholly out of the picture takes its sign with it. The sign
  // stays in the Tab order, and taking the focus brings the view back.
  const below = at.top - deep >= frame.height;
  if (below || at.y + deep <= 0 || at.x + wide <= 0 || at.x - wide >= frame.width)
    return { x: at.x, y: below ? at.y : mast };
  // While any of its building shows, the sign is held inside the picture.
  const ceiling = frame.header === 0 ? signFoot : Math.max(signTop, (frame.header ?? 0) + signFoot);
  const y = Math.min(Math.max(ceiling, mast), frame.height - signFoot);
  // Under the header of a short screen the sign comes down beside the
  // building, clear of the berths. A back row hidden there keeps its signs.
  const x = at.x - Math.max(0, Math.min(y - mast, (at.y - at.top) * .95));
  return { x: Math.min(Math.max(x, signAside), frame.width - signAside), y };
}
