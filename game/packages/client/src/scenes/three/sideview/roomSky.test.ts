/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.243 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.115, 14.237, 14.246 | docs/ANIMATION.md §43 | docs/MANUAL_PLAN.md §10.220 | docs/AUDIO_PLAN.md §13 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.243 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.115, 14.237, 14.246 | docs/ANIMATION.md §43 | docs/MANUAL_PLAN.md §10.220 | docs/AUDIO_PLAN.md §13 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.244 | docs/DESIGN_SYSTEM_APP.md §14.247 | docs/ANIMATION.md §44 | docs/MANUAL_PLAN.md §10.221 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.244 | docs/DESIGN_SYSTEM_APP.md §14.247 | docs/ANIMATION.md §44 | docs/MANUAL_PLAN.md §10.221 */
/** @spec docs/BACKLOG.md#O1-122 | docs/DAT.md §14.238 | docs/DESIGN_SYSTEM_APP.md §§14.206, 14.237 | docs/ANIMATION.md §41 */
/** @verifies docs/BACKLOG.md#O1-122 | docs/DAT.md §14.238 | docs/DESIGN_SYSTEM_APP.md §§14.206, 14.237 | docs/ANIMATION.md §41 */
/** @spec docs/BACKLOG.md#O1-122 | docs/DAT.md §14.239 | docs/DESIGN_SYSTEM_APP.md §§14.210, 14.237 | docs/ANIMATION.md §42 */
/** @verifies docs/BACKLOG.md#O1-122 | docs/DAT.md §14.239 | docs/DESIGN_SYSTEM_APP.md §§14.210, 14.237 | docs/ANIMATION.md §42 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.206 | docs/DESIGN_SYSTEM.md §7 | docs/DESIGN_SYSTEM_APP.md §14.115 | docs/MANUAL_PLAN.md §10.94 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.206 | docs/DESIGN_SYSTEM.md §7 | docs/DESIGN_SYSTEM_APP.md §14.115 | docs/MANUAL_PLAN.md §10.94 */
import * as T from 'three';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import type { RoomKey } from '../../../interior/roomPlan';
import * as frame from './frame';
import { rooms } from './rooms';
import { sampleRoom } from './sampleRoom';
import { SideView } from './view';

vi.mock('../decodedPicture', () => ({ loadPicture: () => new Promise(() => undefined), readyForCard: () => new Promise(() => undefined), closePicture: () => undefined }));
beforeAll(() => {
  const pen = new Proxy({}, { get: (_, name) => (name === 'measureText' ? (s: string) => ({ width: s.length * 40 }) : () => ({ addColorStop: () => undefined })), set: () => true });
  vi.stubGlobal('document', { createElement: () => ({ width: 1, height: 1, getContext: () => pen }), createElementNS: () => ({ addEventListener: () => undefined }) });
});
afterAll(() => { vi.unstubAllGlobals(); });

async function shell(key: RoomKey, level: number, active: boolean) {
  const [{ Matter }, { Wardrobe }, { SurfaceLibrary }] = await Promise.all([import('./matter'), import('./people'), import('../surfaces')]);
  const root = new T.Group(), matter = new Matter(), library = new SurfaceLibrary(new T.Scene(), () => undefined);
  const plan = { ...sampleRoom(key, level, 0, { active }), climate: 'temperate' as const };
  // Stop before machinery can hide a hole. The two freight halls build
  // their doors and yards after the walls, so give them no cargo.
  // Read the intended openings from the real call, without replacing the builder.
  const hall = vi.spyOn(frame, 'hall');
  try {
    const steps = rooms[key].build({ matter, library, wardrobe: new Wardrobe(matter), climate: plan.climate, evening: false }, plan, root);
    for (const step of steps) if (step === 'walls' && key !== 'spaceport' && key !== 'warehouse') break;
    root.updateMatrixWorld(true);
    return { root, gaps: hall.mock.calls[0]?.[3] };
  } finally { hall.mockRestore(); }
}

// A sparse grid of rays can step over a seam. Cover each row between the two
// edges of each projected triangle instead. Integer coordinates are pixel centres.
const SKY = 1, YARD = 2, SOLID = 3;
function coverage(root: T.Group, view: SideView) {
  const { w, h } = view, s = view.shot(), scale = h / s.tall;
  const pixels = new Uint8Array(w * h);
  function triangle(a: T.Vector3, b: T.Vector3, c: T.Vector3, ink: number, side: T.Side) {
    const area = (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
    if (!area || (side === T.FrontSide && area < 0) || (side === T.BackSide && area > 0)) return;
    if (a.y > b.y) [a, b] = [b, a];
    if (a.y > c.y) [a, c] = [c, a];
    if (b.y > c.y) [b, c] = [c, b];
    for (let y = Math.max(0, Math.ceil(a.y)); y < Math.min(h, c.y); y++) {
      const p = y < b.y ? a : b, q = y < b.y ? b : c;
      const x1 = a.x + (c.x - a.x) * (y - a.y) / (c.y - a.y);
      const x2 = p.x + (q.x - p.x) * (y - p.y) / (q.y - p.y);
      const lo = Math.max(0, Math.ceil(Math.min(x1, x2))), hi = Math.min(w, Math.ceil(Math.max(x1, x2)));
      if (hi > lo) pixels.fill(ink, y * w + lo, y * w + hi);
    }
  }

  // Draw the outside first. A transparent pane, like an open door, needs a view behind it.
  const layer = (o: T.Object3D) => o.name === 'Sky' || (o instanceof T.Mesh && o.material instanceof T.ShaderMaterial) ? SKY
    : ['Yard', 'Field'].includes(o.name) ? YARD : SOLID;
  const a = new T.Vector3(), b = new T.Vector3(), c = new T.Vector3();
  for (const group of [...root.children].sort((a, b) => layer(a) - layer(b))) {
    const ink = layer(group);
    group.traverseVisible((mesh) => {
      if (!(mesh instanceof T.Mesh) || mesh.material.transparent || mesh instanceof T.InstancedMesh || mesh.parent?.name === 'Foreground') return;
      const { index, attributes: { position } } = mesh.geometry;
      const at = (point: T.Vector3, i: number) => {
        point.fromBufferAttribute(position, index ? index.getX(i) : i).applyMatrix4(mesh.matrixWorld);
        const zoom = scale * s.distance / (s.distance - point.z);
        point.x = (w - 1) / 2 + (point.x - s.x) * zoom;
        point.y = (h - 1) / 2 + (s.eye - s.middle) * scale + (point.y - s.eye) * zoom;
      };
      for (let i = 0; i < (index?.count ?? position.count); i += 3) {
        at(a, i); at(b, i + 1); at(c, i + 2);
        triangle(a, b, c, ink, mesh.material.side);
      }
    });
  }
  return pixels;
}

// Width, height, room left for the camera controls. Include shallow canvases
// where the angle to the far door is steeper than on the full display.
const screens = [
  [1920, 1080, 0], [1152, 720, 0], [915, 412, 314],
  [1920, 860, 0], [1920, 520, 0], [2560, 860, 345], [1440, 780, 345], [915, 330, 314],
] as const;
describe.each(Object.keys(rooms) as RoomKey[])('%s, daylight', (key) => {
  it.each([1, 2, 3])('level %i, solid cut and continuous view', async (level) => {
    const { room, start, narrow, deep } = rooms[key].place(level);
    const view = new SideView(room, start, narrow, deep);
    const findings: string[] = [];
    for (const active of [true, false]) {
      const { root, gaps } = await shell(key, level, active);
      // A stopped industry hall has no exterior to hide a gap in its shutters.
      if (gaps && key !== 'spaceport' && key !== 'warehouse') {
        const outside = root.children.filter(o => o.name === 'Yard' || o.name === 'Sky');
        expect(outside).toHaveLength(active ? 2 : 0);
      }
      let sky = 0;
      for (const [w, h, aside] of screens) {
        view.aside = aside; view.resize(w, h);
        for (const end of [-1e3, 1e3]) {
          view.zoom = view.min; view.x = end; view.settle();
          const s = view.shot(), pixels = coverage(root, view);
          const row = (height: number) => w * Math.round(h * (0.5 + (height - s.middle) / s.tall));
          const under = row(0), underground = deep === undefined ? 0 : row(deep - 0.2);
          // Trace only uncovered pixels back to the plane of the rear wall.
          // An outside view must pass through a planned door or window.
          const d = (s.distance + room.depth) / s.distance, m = s.tall / h;
          let floor = 0, holes = 0, first = -1;
          for (let i = 0; i < pixels.length; i++) {
            if (pixels[i] === SOLID) continue;
            const x = s.x + (i % w + 0.5 - w / 2) * m * d;
            const y = s.eye + (s.middle + (Math.floor(i / w) + 0.5 - h / 2) * m - s.eye) * d;
            // In a pit the horizon is above the galleries, at the surface.
            if (i < under || (pixels[i] === SKY && i < underground)) floor++;
            else if (!pixels[i] || (gaps && !gaps.some(g => y >= 0 && y <= g.height && Math.abs(x - g.x) <= g.width / 2))) holes++;
            else {
              if (pixels[i] === SKY) sky++;
              continue;
            }
            if (first < 0) first = i;
          }
          if (first >= 0) findings.push(
            `${w}×${h} ${active ? 'working' : 'stopped'} ${end < 0 ? 'left' : 'right'}: ${floor} below, ${holes} elsewhere, first pixel from bottom left (${first % w}, ${Math.floor(first / w)})`,
          );
        }
      }
      // A sealed opening would hide a bad horizon.
      // The generators and open plants keep their sky even when stopped.
      if (active || key === 'solar_field' || key === 'refinery' || key === 'fuelcell_plant' || key === 'weapon_foundry') expect(sky).toBeGreaterThan(100);
    }
    expect(findings).toEqual([]);
  }, 60_000);
});
