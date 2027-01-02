/** @spec docs/BACKLOG.md#O1-122 | docs/DAT.md §14.226 | docs/DESIGN_SYSTEM_APP.md §§14.224, 14.237 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.213 | docs/DESIGN_SYSTEM_APP.md §14.224 | docs/MOVEMENTS.md §19 */
import * as T from 'three';
import type { SkyTable, TableWeather, TelescopeFacts } from '../../../interior/telescope';
import { celestial } from '../celestials';
import { rangeMark } from '../telescope';
import { Kit } from './kit';
import { TABLE, onTable, PLOT } from './telescopePlan';
import { shine, tone } from './telescopeShell';

const { radius: R, sky: SKY, lean } = TABLE;
/** The stand of the table, its rim of brass and the dark plate under the drawing. */
export function plottingTable(k: Kit, on: number) {
  k.part('plotting table', () => {
    const back = onTable(0, 0, -0.16), mid = onTable(0, 0.7, -0.2), high = onTable(0, -0.7, -0.2);
    k.rod('machine', tone.carbon, onTable(0, 0, -0.1), onTable(0, 0, -0.012), R - 0.1, R, 72);
    k.add('steel', tone.brass, new T.TorusGeometry(R, 0.05, 12, 90).rotateX(Math.PI / 2).rotateX(lean).translate(...onTable(0, 0, -0.03)));
    k.add('lamp', shine(tone.teal, 1.6 * on), new T.TorusGeometry(R - 0.075, 0.012, 8, 90).rotateX(Math.PI / 2).rotateX(lean).translate(...onTable(0, 0, 0.004)));
    // A yoke holds it from behind: the disc could lean more or less.
    for (const s of [-1, 1]) {
      k.rod('steel', tone.slate, [TABLE.x + s * 1.1, 0, TABLE.z - 1.1], [TABLE.x + s * 1.1, 0.12, TABLE.z - 1.1], 0.34, 0.3, 20);
      k.rod('paint', tone.cobalt, [TABLE.x + s * 1.1, 0.12, TABLE.z - 1.1], [TABLE.x + s * 1.1, back[1], back[2] - 0.28], 0.13, 0.1, 16);
      k.rod('steel', tone.brass, [TABLE.x + s * 1.1 - 0.12, back[1], back[2] - 0.28], [TABLE.x + s * 1.1 + 0.12, back[1], back[2] - 0.28], 0.2, 0.2, 24);
      k.rod('paint', tone.frost, [TABLE.x + s * 1.1, mid[1], mid[2]], [TABLE.x + s * 1.1, high[1], high[2]], 0.06, 0.06, 12);
    }
    k.rod('steel', tone.steel, [TABLE.x - 1.1, back[1], back[2] - 0.28], [TABLE.x + 1.1, back[1], back[2] - 0.28], 0.07, 0.07, 14);
    // Teeth of the bearing, every ten degrees.
    for (let i = 0; i < 36; i++) { const a = (i / 36) * Math.PI * 2, r = i % 9 ? R + 0.075 : R + 0.11; k.rod('steel', i % 9 ? tone.steel : tone.brass, onTable((R + 0.03) * Math.cos(a), (R + 0.03) * Math.sin(a), -0.03), onTable(r * Math.cos(a), r * Math.sin(a), -0.03), 0.016, 0.016, 6); }
  });
  for (const [side, x] of [['left', PLOT.left], ['right', PLOT.right]] as const) k.part('plotting desk ' + side, () => {
    k.box('machine', tone.carbon, [x, 0.04, PLOT.z], [0.34, 0.08, 0.5]); k.box('paint', tone.cobalt, [x, 0.5, PLOT.z], [0.1, 0.84, 0.3], { bevel: 0.03 });
    k.box('panel', tone.pearl, [x, PLOT.top - 0.03, PLOT.z], [0.28, 0.06, PLOT.deep], { bevel: 0.012 }); k.box('steel', tone.brass, [x, PLOT.top - 0.07, PLOT.z], [0.3, 0.02, PLOT.deep + 0.02], { bevel: 0 });
    for (let i = 0; i < 5; i++) k.box('lamp', shine(i % 2 ? tone.amber : tone.teal, 1.8 * on), [x, PLOT.top + 0.003, PLOT.z - 0.26 + i * 0.13], [0.04, 0.006, 0.05], { bevel: 0 });
  });
}

/** Shapes of the hulls, of the weather and of the names, on a pen that counts in metres from the middle of the table. */
type Pen = CanvasRenderingContext2D;
const SIDE = 1536, PX = SIDE / (2 * R), ink = { ring: '#4ab9de', star: '#ffca73', own: '#79fadd', other: '#a9c6dc', hull: '#baf4ec' } as const;
const cloud = (c: Pen, x: number, y: number, s: number) => { c.beginPath(); c.arc(x - 0.34 * s, y, 0.26 * s, Math.PI * 0.5, Math.PI * 1.45); c.arc(x - 0.02 * s, y - 0.2 * s, 0.33 * s, Math.PI * 1.1, Math.PI * 1.95); c.arc(x + 0.36 * s, y, 0.26 * s, Math.PI * 1.5, Math.PI * 0.5); c.closePath(); c.stroke(); };
const stroke = (c: Pen, ...points: [number, number][]) => { c.beginPath(); points.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.stroke(); };
const waves = (c: Pen, x: number, y: number, s: number, rows: readonly number[]) => { for (const dy of rows) stroke(c, [x - 0.5 * s, y + dy * s], [x - 0.2 * s, y + (dy - 0.1) * s], [x + 0.2 * s, y + (dy + 0.1) * s], [x + 0.5 * s, y + dy * s]); };
/** The weather of a world, by the same signs as on the chart: a sun, a moon, a cloud and what falls from it. */
export function weatherMark(c: Pen, kind: TableWeather, day: boolean, x: number, y: number, s: number) {
  c.lineWidth = s * 0.1; c.lineCap = 'round'; c.lineJoin = 'round';
  const sun = (sx: number, sy: number, r: number) => { c.beginPath(); c.arc(sx, sy, r, 0, 7); c.stroke(); for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; stroke(c, [sx + Math.cos(a) * r * 1.5, sy + Math.sin(a) * r * 1.5], [sx + Math.cos(a) * r * 1.95, sy + Math.sin(a) * r * 1.95]); } };
  const moon = (sx: number, sy: number, r: number) => { c.beginPath(); c.arc(sx, sy, r, 0.4, Math.PI * 1.55); c.arc(sx + r * 0.45, sy - r * 0.4, r * 0.75, Math.PI * 1.3, 0.7, true); c.closePath(); c.stroke(); };
  const drops = (n: number, long: number) => { for (let i = 0; i < n; i++) { const dx = (i - (n - 1) / 2) * 0.28 * s; stroke(c, [x + dx + 0.04 * s, y + 0.36 * s], [x + dx - 0.04 * s, y + (0.36 + long) * s]); } };
  const dots = () => { for (const [dx, dy] of [[-0.28, 0.4], [0, 0.55], [0.28, 0.4]] as const) { c.beginPath(); c.arc(x + dx * s, y + dy * s, 0.05 * s, 0, 7); c.stroke(); } };
  const bolt = () => stroke(c, [x + 0.08 * s, y + 0.12 * s], [x - 0.12 * s, y + 0.4 * s], [x + 0.1 * s, y + 0.4 * s], [x - 0.06 * s, y + 0.68 * s]);
  if (kind === 'clear') return day ? sun(x, y, 0.24 * s) : moon(x, y, 0.38 * s);
  if (kind === 'heat_haze') { sun(x, y - 0.12 * s, 0.2 * s); return waves(c, x, y, s, [0.5]); }
  if (kind === 'wind' || kind === 'dust' || kind === 'sandstorm') return waves(c, x, y, s, kind === 'sandstorm' ? [-0.36, -0.12, 0.12, 0.36] : [-0.24, 0, 0.24]);
  if (kind === 'spores') { stroke(c, [x, y + 0.5 * s], [x, y - 0.1 * s]); for (const e of [-1, 1]) { c.beginPath(); c.arc(x + e * 0.2 * s, y - 0.1 * s, 0.2 * s, 0, 7); c.stroke(); } return; }
  if (kind === 'electric_storm' || kind === 'dry_thunder' || kind === 'thunderstorm') { cloud(c, x, y - 0.1 * s, s); return bolt(); }
  if (kind === 'cloudy') { if (day) sun(x + 0.3 * s, y - 0.34 * s, 0.14 * s); else moon(x + 0.34 * s, y - 0.36 * s, 0.2 * s); }
  cloud(c, x, y, s);
  if (kind === 'rain' || kind === 'acid_rain') drops(3, 0.24);
  else if (kind === 'snowfall' || kind === 'blizzard') dots();
  else if (kind === 'fog' || kind === 'ice_fog' || kind === 'low_mist') waves(c, x, y, s, [0.42, 0.6]);
}
/** A hull as the backup chart draws it: a dart, and the wake of one under way. */
function dart(c: Pen, x: number, y: number, heading: number | undefined, own: boolean) {
  const s = 0.0115;
  c.save(); c.translate(x, y); c.rotate(heading ?? 0); c.fillStyle = own ? ink.hull : ink.other;
  c.beginPath(); c.moveTo(8 * s, 0); c.lineTo(-6 * s, -5 * s); c.lineTo(-3 * s, 0); c.lineTo(-6 * s, 5 * s); c.closePath(); c.fill();
  if (heading !== undefined) { c.globalAlpha = 0.5; c.fillRect(-26 * s, -1.2 * s, 20 * s, 2.4 * s); c.globalAlpha = 1; }
  c.restore();
}

interface Spot { x: number; y: number; r: number }
/** Metres of the table for one parsec: the reach of a full crew always fills it. */
export const scaleOf = ({ reach }: Pick<TelescopeFacts, 'reach'>) => SKY / Math.max(1, reach);
/** Radius of a world on the table. The chart gives their proportions; a wide sky needs smaller ones. */
export const sizeOf = (reach: number) => 0.0142 - 0.004 * Math.min(1, reach / 660);
const NAME = 0.135;
/** Where the names go: under their world first, and never over another world, name or mark. The nearest worlds choose first. */
export function namesOf(spots: readonly (Spot & { name: string })[], width: (name: string) => number) {
  const taken: { x: number; y: number; w: number; h: number }[] = spots.map(({ x, y, r }) => ({ x, y, w: 2 * r, h: 2 * r }));
  const free = (b: (typeof taken)[number], own: number) => Math.hypot(Math.abs(b.x) + b.w / 2, b.y) < R - 0.08 && taken.every((o, i) => i === own || Math.abs(o.x - b.x) >= (o.w + b.w) / 2 || Math.abs(o.y - b.y) >= (o.h + b.h) / 2);
  return spots.map(({ x, y, r, name }, i) => {
    const w = width(name) + 0.03, h = NAME, gap = r + h * 0.62;
    const at = [{ x, y: y + gap }, { x, y: y - gap }, { x: x + r + w / 2 + 0.03, y }, { x: x - r - w / 2 - 0.03, y }].map((p) => ({ ...p, w, h })).find((b) => free(b, i));
    if (at) taken.push(at);
    return at ? { x: at.x, y: at.y } : null;
  });
}

/** Everything flat on the table: the range, its rings, the names, the hulls and the weather. */
function draw(c: Pen, { range, reach }: Pick<TelescopeFacts, 'range' | 'reach'>, { bodies, hulls }: SkyTable, spots: readonly Spot[]) {
  const k = scaleOf({ reach }), mark = rangeMark(reach) * (reach > 300 ? 2 : 1);
  c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = '#04090f'; c.fillRect(0, 0, SIDE, SIDE);
  c.setTransform(PX, 0, 0, PX, SIDE / 2, SIDE / 2);
  // The lit part is what is seen now. Around it the plate stays dark, up to the reach of a full crew.
  c.fillStyle = '#0a2433'; c.beginPath(); c.arc(0, 0, range * k, 0, 7); c.fill();
  c.strokeStyle = ink.ring; c.lineWidth = 0.006;
  for (let r = mark; r < reach; r += mark) { c.globalAlpha = r < range ? 0.34 : 0.1; c.beginPath(); c.arc(0, 0, r * k, 0, 7); c.stroke(); }
  c.globalAlpha = 0.22; for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; stroke(c, [0.16 * Math.cos(a), 0.16 * Math.sin(a)], [range * k * Math.cos(a), range * k * Math.sin(a)]); }
  c.globalAlpha = 1; c.lineWidth = 0.026; c.beginPath(); c.arc(0, 0, range * k, 0, 7); c.stroke();
  for (const h of hulls) {
    // A hull that waits at a world stands beside it, not under it.
    const x = h.x * k, y = h.y * k, near = spots.find((s) => Math.hypot(s.x - x, s.y - y) < s.r + 0.05), out = near ? near.r + 0.12 : 0;
    dart(c, x + out * 0.8, y - out * 0.6, h.heading, h.own);
  }
  c.font = `700 ${NAME * 0.86}px "Arial Narrow", Arial, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle';
  const names = namesOf(bodies.map(({ body }, i) => ({ ...spots[i]!, name: body.name })), (s) => c.measureText(s).width);
  bodies.forEach(({ body, weather }, i) => {
    const { x, y, r } = spots[i]!, colour = body.bodyType === 'star' ? ink.star : body.owned ? ink.own : ink.other, at = names[i];
    if (body.owned) { c.strokeStyle = colour; c.lineWidth = 0.009; c.beginPath(); c.arc(x, y, r + 0.035, 0, 7); c.stroke(); }
    if (at) { c.fillStyle = colour; c.fillText(body.name, at.x, at.y); }
    if (weather) { c.strokeStyle = '#d9f3ff'; weatherMark(c, weather.kind, weather.day, x + r + 0.1, y - r - 0.05, 0.13); }
  });
}

/** The live part of the table: nothing in it is built until somebody serves and the chart has been read. */
export function skyTable(root: T.Group) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = SIDE;
  const c = canvas.getContext('2d')!, map = new T.CanvasTexture(canvas), group = new T.Group(), worlds = new T.Group();
  map.colorSpace = T.SRGBColorSpace; map.anisotropy = 8;
  const face = new T.Mesh(new T.CircleGeometry(R - 0.09, 72).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ map }));
  // Figures on a plate, like those of the boards.
  face.name = 'Painted figures';
  group.name = 'Sky table'; worlds.name = 'Worlds of the table';
  group.position.set(TABLE.x, TABLE.y, TABLE.z); group.rotation.x = lean; group.visible = false;
  group.add(face, worlds); root.add(group);
  // The eye of the chart, straight above its plane.
  const eye = new T.Object3D() as unknown as T.Camera;
  eye.rotation.x = -Math.PI / 2; eye.updateMatrixWorld();
  let live: { tick: ReturnType<typeof celestial>['tick'] }[] = [], known = '', last = 0;
  const wipe = () => {
    worlds.traverse((o) => { if (o instanceof T.Mesh) { o.geometry.dispose(); for (const m of [o.material].flat() as T.Material[]) m.dispose(); } });
    worlds.clear(); live = [];
  };
  const pose = (seconds: number) => { last = seconds; for (const one of live) one.tick(eye, seconds, 3); };
  return {
    group, pose,
    /** True when the picture has changed. */
    read({ table, range, reach }: Pick<TelescopeFacts, 'table' | 'range' | 'reach'>) {
      const now = table ? JSON.stringify([table, range, reach]) : '';
      if (now === known) return false;
      known = now; group.visible = !!table;
      wipe();
      if (!table) return true;
      const k = scaleOf({ reach }), size = sizeOf(reach), ball = new T.SphereGeometry(1, 40, 26), spots: Spot[] = [];
      for (const { body, x, y, sun } of table.bodies) {
        const one = celestial(body, sun), r = one.radius * size;
        // The same shader on a lighter ball: it is the size of a hand here.
        one.root.traverse((o) => { if (o instanceof T.Mesh && o.geometry instanceof T.SphereGeometry && o.geometry.parameters.widthSegments > 60) { o.geometry.dispose(); o.geometry = ball; } });
        one.root.scale.setScalar(size); one.root.position.set(x * k, r + 0.008, y * k); one.root.name = 'World ' + body.id;
        worlds.add(one.root); live.push(one); spots.push({ x: x * k, y: y * k, r });
      }
      draw(c, { range, reach }, table, spots);
      map.needsUpdate = true;
      pose(last);
      return true;
    },
  };
}
