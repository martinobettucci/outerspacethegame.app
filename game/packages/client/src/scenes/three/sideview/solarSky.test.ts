/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.244 | docs/DESIGN_SYSTEM_APP.md §14.247 | docs/ANIMATION.md §44 | docs/MANUAL_PLAN.md §10.221 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.244 | docs/DESIGN_SYSTEM_APP.md §14.247 | docs/ANIMATION.md §44 | docs/MANUAL_PLAN.md §10.221 */
import * as T from 'three';
import { describe, expect, it } from 'vitest';
import { SOLAR_SKY, worldSky, type SkyPicture } from '@atg/shared';
import { settleSigns } from '../../../interior/signs';
import { AIRS, dayShare } from '../sky/skyLook';
import { GROUND, STAND } from './generatorPlant';
import { openRoom } from './roomCheck';
import { sampleSolar, sampleSun, solarCondition } from './sampleSolar';
import { buildSolar } from './solar';
import { APPEARANCE, field, GLASS, poseFor, solarPlace } from './solarPlan';
import { runoff, shelter } from './solarRain';
import { markers } from './solarShell';
import { bringMark, pickMark } from './stage';
import { FOV, SideView } from './view';

const levels = [1, 2, 3];
const weathers = Object.keys(SOLAR_SKY) as SkyPicture['weather'][];
const screens = [
  [1440, 900, 0], [1152, 720, 0], [915, 412, 314], [915, 330, 314],
  [1920, 520, 0], [1920, 1080, 0], [2560, 860, 345],
  [1920, 860, 0], [1440, 780, 345], [844, 390, 314], [915, 330, 0],
] as const;

describe('the sky, the glass and the cut', () => {
  it('lights the same sun that the moving leaves face on short and long days', () => {
    const site = sampleSolar(3);
    const scene = openRoom(buildSolar, site);
    const sky = scene.root.getObjectByName('Sky') as T.Mesh<T.PlaneGeometry, T.ShaderMaterial>;
    const joint = scene.root.getObjectByName('Sun table')!;
    const days = new Set<number>();
    for (let i = 0; i < 24; i++) for (const speed of [1, 3600]) {
      const reading = worldSky({ id: 'sun', seed: 'field-' + i, artificial: false, climate: 'temperate' }, 1735256186000, speed);
      days.add(reading.daylight.sunMinutes);
      scene.read!({ ...site, solar: { ...site.solar!, sky: reading } }, true);
      const sun = new T.Vector3().copy(reading.sun).applyQuaternion(APPEARANCE);
      expect(sky.material.uniforms.sun!.value.distanceTo(sun)).toBeLessThan(1e-6);
      expect(sky.material.uniforms.day!.value).toBeCloseTo(dayShare(sun.y));
      if (sun.y > 0) expect(scene.sunlight!.direction.distanceTo(sun)).toBeLessThan(1e-6);
      if (sun.y >= .1 && SOLAR_SKY[reading.weather] > SOLAR_SKY.thunderstorm)
        expect(new T.Vector3(0, 1, 0).applyQuaternion(joint.quaternion).distanceTo(sun)).toBeLessThan(1e-6);
    }
    expect(Math.max(...days) - Math.min(...days)).toBeGreaterThan(720);
    const dawn = new T.Vector3().copy(sampleSun(6.34)).applyQuaternion(APPEARANCE);
    const half = Math.tan(FOV * Math.PI / 360);
    expect(dawn.z).toBeLessThan(0);
    expect(Math.abs(dawn.x / dawn.z)).toBeLessThan(half * 1.6);
    expect(Math.abs(dawn.y / dawn.z)).toBeLessThan(half);
  });
  it('updates all local skies, deposits and moving weather without relighting the plant', () => {
    const scene = openRoom(buildSolar, sampleSolar(1, { stop: 'paused' }));
    const at = (name: string) => scene.root.getObjectByName(name)!;
    const u = (at('Sky') as T.Mesh<T.PlaneGeometry, T.ShaderMaterial>).material.uniforms;
    for (const weather of weathers) {
      const next = sampleSolar(1, { weather, stop: 'paused', wind: weather === 'none' ? 0 : .57 });
      scene.read!(next); scene.tick(.1, () => true);
      const look = weather === 'none' ? AIRS.clear : AIRS[weather];
      expect(u.cover!.value).toBeCloseTo(look.cover);
      expect(u.mist!.value).toBeCloseTo(look.mist);
      expect(u.storm!.value).toBeCloseTo(look.storm);
      expect(at('Surface traces').visible).toBe(!!(next.solar!.sky!.ground.snow || next.solar!.sky!.ground.wet));
      expect(at('Current').visible).toBe(false);
      if (look.fall) expect(at('Weather').children.some(m => m.visible), weather).toBe(true);
      expect(at('Runoff').visible).toBe(!!look.fall && !['dust', 'sandstorm', 'spores'].includes(weather));
    }
    const night = sampleSolar(1, { hour: 0 });
    scene.read!(night); expect(at('Stars').visible).toBe(true);
    scene.read!(sampleSolar(1, { hour: 0, weather: 'rain' })); expect(at('Stars').visible).toBe(false);
  });
  it.each(levels)('carries ground weather to both ends of the cut at level %i', level => {
    const scene = openRoom(buildSolar, sampleSolar(level, { weather: 'snowfall', planet: { climate: 'cold' } }));
    const bounds = (name: string) => new T.Box3().setFromObject(scene.root.getObjectByName(name)!);
    const sky = bounds('Sky'), surface = bounds('Surface traces');
    expect(surface.min.x).toBeCloseTo(sky.min.x);
    expect(surface.max.x).toBeCloseTo(sky.max.x);
    expect(surface.min.z).toBeCloseTo(-field(level).room.depth);
    expect(surface.max.z).toBeCloseTo(0);
    expect(surface.min.y).toBeGreaterThan(GROUND);
    expect(surface.max.y - GROUND).toBeLessThan(.02);
  });

  it('keeps drifting snow, sand and ice separate, including the end of a blizzard', () => {
    const plan = sampleSolar(1, { weather: 'blizzard', stop: 'paused', planet: { climate: 'cold' } });
    const scene = openRoom(buildSolar, plan);
    const u = (scene.root.getObjectByName('Sky') as T.Mesh<T.PlaneGeometry, T.ShaderMaterial>).material.uniforms;
    expect(u.dust!.value).toBe(0);
    expect(u.powder!.value).toBeCloseTo(AIRS.blizzard.grit);
    const sky = plan.solar!.sky!;
    scene.read!({ ...plan, solar: { ...plan.solar!, sky: { ...sky,
      parts: [{ weather: 'blizzard', strength: .3 }, { weather: 'wind', strength: .7 }],
    } } });
    expect(u.powder!.value).toBeCloseTo(.3 * AIRS.blizzard.grit);
    expect(u.dust!.value).toBeCloseTo(.7 * AIRS.wind.grit);
    const fog = sampleSolar(1, { weather: 'ice_fog', stop: 'paused', planet: { climate: 'cold' } });
    fog.solar!.sky!.ground.ice = .65;
    scene.read!(fog);
    expect(u.ice!.value).toBe(.65);
    expect(u.ground!.value.y).toBe(0);
    expect(scene.root.getObjectByName('Surface traces')!.visible).toBe(true);
    scene.read!(sampleSolar(1, { weather: 'sandstorm', stop: 'paused', planet: { climate: 'hot' } }));
    expect(u.dust!.value).toBeCloseTo(AIRS.sandstorm.grit);
    expect(u.powder!.value).toBe(0);
    expect(u.ice!.value).toBe(0);
  });

  it('refracts the far ridge only in hot daylight and holds the air in reduced motion', () => {
    const plan = sampleSolar(2, { weather: 'heat_haze', planet: { climate: 'hot' } });
    const scene = openRoom(buildSolar, plan);
    const u = (scene.root.getObjectByName('Sky') as T.Mesh<T.PlaneGeometry, T.ShaderMaterial>).material.uniforms;
    expect(u.shimmer?.value).toBe(AIRS.heat_haze.shimmer);
    const phase = u.ripple!.value;
    scene.tick(0, () => true);
    expect(u.ripple!.value).toBe(phase);
    scene.tick(.1, () => true);
    expect(u.ripple!.value).not.toBe(phase);
    scene.read!(sampleSolar(2, { weather: 'heat_haze', hour: 0, planet: { climate: 'hot' } }));
    expect(u.shimmer!.value).toBe(0);
    scene.read!(plan);
    scene.read!({ ...plan, solar: { ...plan.solar!, sky: undefined } });
    for (const key of ['shimmer', 'powder', 'ice']) expect(u[key]!.value).toBe(0);
  });

  it.each(levels)('cuts falling lines on the surface, even on a raised edge at level %i', level => {
    const f = field(level), roof = shelter(f), sky = sampleSolar(level).solar!.sky!;
    const q = new T.Quaternion(), p = new T.Vector3();
    let worst = 0;
    for (let i = 0; i <= 1440; i++) {
      poseFor(q, { ...sky, sun: sampleSun(i / 60) });
      roof.turn(q);
      for (const leaf of f.leaves) for (const [u, v] of [[0, 0], [-1, -1], [1, -1], [-1, 1], [1, 1]] as const) {
        p.set(leaf.x + u * leaf.width / 2, GLASS, leaf.z + v * leaf.depth / 2).applyQuaternion(q);
        worst = Math.max(worst, f.pivot + p.y - roof.over(f.x + p.x + u * .01, f.z + p.z + v * .01, .01001, .01001));
      }
    }
    expect(worst).toBeLessThan(.0001);
  });

  it.each(levels)('sheds rain and snow without letting any into the gallery at level %i', level => {
    const f = field(level), q = new T.Quaternion(), sky = sampleSolar(level).solar!.sky!, m = new T.Matrix4();
    const weather = runoff(f, q), cover = shelter(f);
    for (const kind of ['rain', 'snow'] as const) {
      weather.read({ kind, strength: 1 });
      const mesh = weather.fall.getObjectByName('Fall ' + kind)! as T.InstancedMesh<T.BoxGeometry>;
      const { width, height, depth } = mesh.geometry.parameters;
      let gap = Infinity, visible = 0, onGlass = 0, overEdge = 0;
      const inverse = new T.Quaternion(), p = new T.Vector3();
      for (const hour of [6.45, 9.5, 12, 16, 17.55, 22]) {
        poseFor(q, { ...sky, sun: sampleSun(hour) });
        inverse.copy(q).invert(); cover.turn(q);
        weather.pose(.1, 1.63);
        for (let i = 0; i < mesh.count; i++) {
          mesh.getMatrixAt(i, m);
          if (!m.getMaxScaleOnAxis()) continue;
          p.setFromMatrixPosition(m);
          gap = Math.min(gap, p.y - height / 2 - cover.over(p.x, p.z, width / 2, depth / 2));
          visible++;
        }
        for (let i = 0; i < weather.drops.count; i++) {
          weather.drops.getMatrixAt(i, m);
          if (!m.getMaxScaleOnAxis()) continue;
          p.setFromMatrixPosition(m);
          if (p.y < GROUND) throw Error('drip in the cable gallery');
          p.x -= f.x; p.y -= f.pivot; p.z -= f.z;
          p.applyQuaternion(inverse);
          const leaf = f.leaves[i % f.leaves.length]!;
          if (Math.abs(p.x - leaf.x) > leaf.width / 2 || Math.abs(p.z - leaf.z) > leaf.depth / 2) overEdge++;
          else if (p.y > GLASS) onGlass++;
          for (const l of f.leaves) {
            if (Math.abs(p.x - l.x) < l.width / 2 && Math.abs(p.z - l.z) < l.depth / 2
              && p.y < GLASS && p.y > GLASS - .7) throw Error('runoff inside a neighbouring leaf');
          }
        }
      }
      expect(visible).toBeGreaterThan(6000);
      expect(gap).toBeGreaterThan(-.0001);
      expect(onGlass).toBeGreaterThan(40);
      expect(overEdge).toBeGreaterThan(6);
    }
  });
});

function camera(view: SideView) {
  const { w, h } = view, s = view.shot(), lens = new T.PerspectiveCamera(FOV, w / h, 1, 160);
  lens.position.set(s.x, s.eye, s.distance);
  lens.setViewOffset(w, h, 0, (s.eye - s.middle) / s.tall * h, w, h);
  lens.updateMatrixWorld();
  return lens;
}
const xy = (v: T.Vector3, view: SideView) => {
  const p = v.clone().project(camera(view));
  return { x: view.w * (1 + p.x) / 2, y: view.h * (1 - p.y) / 2 };
};

describe('from the work path to the top of the mast', () => {
  it.each(levels)('reaches and picks each separate control of level %i, also by key', level => {
    const f = field(level), { room, start, narrow, deep } = solarPlace(level);
    const hurt = solarCondition(level, 'damaged');
    for (const patch of [{ condition: hurt }, { condition: hurt, status: 'demolishing' }]) {
      const plan = sampleSolar(level, { patch }), marks = markers(f, plan);
      expect([...marks.keys()]).toEqual(plan.objects.map(o => o.id));
      for (const [w, h, aside] of screens) {
        const view = new SideView(room, start, narrow, deep);
        view.aside = aside; view.resize(w, h);
        const pins = [...marks].map(([id, mark]) => ({ id, width: 30, ...xy(mark.pins[0]!, view) }));
        const top = 108;
        for (const p of pins) {
          expect(p.x).toBeGreaterThan(0); expect(p.x).toBeLessThan(w);
          expect(p.y).toBeGreaterThan(0); expect(p.y).toBeLessThan(h);
        }
        const signs = settleSigns(pins.map(p => ({ ...p, y: p.y - 20 })), 24, top, w,
          aside ? { x: w - aside, y: h - 112 } : undefined, { bottom: h });
        expect(signs.size, w + ' by ' + h).toBe(marks.size);
        for (const [id, at] of signs) for (const [other, there] of signs) if (id !== other)
          expect(Math.abs(at.x - there.x)).toBeGreaterThanOrEqual(44);
        for (const [id, mark] of marks) {
          view.home();
          const centre = mark.boxes[0]!.getCenter(new T.Vector3());
          expect(centre.z).toEqual(STAND.z);
          const lens = camera(view), ray = new T.Raycaster(), point = centre.clone().project(lens);
          ray.setFromCamera(new T.Vector2(point.x, point.y), lens);
          expect(pickMark(marks, ray.ray)).toBe(id);
          view.zoom = view.max; view.lift = 1; view.x = -100; view.settle();
          bringMark(view, mark, mark.pins[0]!, top);
          const pin = xy(mark.pins[0]!, view);
          expect(pin.y).toBeGreaterThanOrEqual(top - .001);
          expect(pin.y).toBeLessThan(h);
          expect(pin.x).toBeGreaterThan(22);
          expect(pin.x).toBeLessThan(w - aside - 22);
        }
      }
    }
  });

  it.each(levels)('keeps the ground controls apart through zoom and both ends of a slide at level %i', level => {
    const f = field(level), { room, start, narrow, deep } = solarPlace(level);
    const broken = sampleSolar(level, { patch: { condition: solarCondition(level, 'damaged') } });
    const works = sampleSolar(level, { patch: { condition: solarCondition(level, 'damaged'), status: 'demolishing' } });
    for (const plan of [broken, works]) {
      const marks = markers(f, plan);
      for (const [w, h, aside] of [...screens, [844, 280, 314], [600, 235, 0]] as const) {
        const view = new SideView(room, start, narrow, deep);
        view.aside = aside; view.resize(w, h);
        const corner = aside ? { x: w - aside, y: h - 112 } : undefined;
        const home = view.x, top = 108;
        for (let i = 0; i <= 10; i++) for (const x of [home, -1000, 1000]) {
          view.zoom = view.min + (view.first - view.min) * i / 10;
          view.x = x; view.settle();
          const pins = [...marks].flatMap(([id, mark]) => {
            const p = xy(mark.pins[0]!, view);
            return p.x > 0 && p.x < w && p.y > 0 && p.y < h ? [{ id, width: 30, x: p.x, y: p.y - 20 }] : [];
          });
          const signs = settleSigns(pins, 24, top, w, corner, { bottom: h });
          expect(signs.size).toBe(pins.length);
          for (const [id, at] of signs) {
            expect(at.y).toBeGreaterThanOrEqual(top);
            if (corner && at.x + 22 > corner.x) expect(at.y + 22).toBeLessThanOrEqual(corner.y);
            for (const [other, there] of signs) if (id !== other)
              expect(Math.abs(at.x - there.x)).toBeGreaterThanOrEqual(44);
          }
        }
      }
    }
  });

  it.each(levels)('keeps the whole touch target until the last pixel of the climb at level %i', level => {
    const f = field(level), { room, start, narrow, deep } = solarPlace(level);
    const plan = sampleSolar(level, { patch: { condition: solarCondition(level, 'damaged') } });
    const guard = markers(f, plan).get('desk-guard')!.pins[0]!;
    for (const [w, h, aside] of screens) {
      const view = new SideView(room, start, narrow, deep);
      view.aside = aside; view.resize(w, h);
      view.zoom = view.max; view.x = f.x; view.lift = 0; view.settle();
      const low = xy(guard, view).y;
      view.lift = 1;
      const high = xy(guard, view).y;
      // At fixed zoom the foot moves down the screen in proportion to lift.
      view.lift = (h - .25 - low) / (high - low); view.settle();
      const p = xy(guard, view);
      expect(p.y).toBeCloseTo(h - .25);
      const pins = [{ id: 'desk-guard', x: p.x, y: p.y - 20, width: 30 }];
      const corner = aside ? { x: w - aside, y: h - 112 } : undefined;
      const at = settleSigns(pins, 24, 108, w, corner, { bottom: h }).get('desk-guard')!;
      expect(at.y + 22).toBeLessThanOrEqual(h);
    }
  });

  it.each(levels)('climbs to level %i and fits the whole sweep at the widest zoom', level => {
    const f = field(level), { room, start, narrow, deep } = solarPlace(level);
    for (const [w, h, aside] of screens) {
      const view = new SideView(room, start, narrow, deep);
      view.aside = aside; view.resize(w, h);
      if (view.first <= 1) view.key('+');
      const low = view.shot();
      for (let i = 0; i < 4; i++) view.key('ArrowUp');
      expect(view.shot().middle).toBeGreaterThan(low.middle);
      expect(view.lift).toBe(1);
      expect(view.shot().middle + view.shot().tall / 2).toBeGreaterThan(f.pivot + f.reach);
      view.key('Home');
      view.zoom = view.min; view.settle();
      const lens = camera(view), corner = new T.Vector3();
      const sky = sampleSolar(level).solar!.sky!;
      let extreme = 0;
      for (let i = 0; i <= 144; i++) {
        const turn = poseFor(new T.Quaternion(), { ...sky, sun: sampleSun(i / 6) });
        for (const l of f.leaves) for (const u of [-1, 1]) for (const v of [-1, 1]) {
          corner.set(l.x + u * l.width / 2, GLASS, l.z + v * l.depth / 2).applyQuaternion(turn);
          corner.x += f.x; corner.y += f.pivot; corner.z += f.z;
          corner.project(lens);
          extreme = Math.max(extreme, Math.abs(corner.x), Math.abs(corner.y));
        }
      }
      expect(extreme).toBeLessThan(1);
    }
  });
});
