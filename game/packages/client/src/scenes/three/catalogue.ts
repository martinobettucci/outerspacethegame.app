/** @spec docs/BACKLOG.md#O1-92 | docs/MOVEMENTS.md §§H01–H13 | docs/ANIMATION.md §32 | docs/DAT.md §14.221 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.143, 14.144, 14.190, 14.232 | docs/MANUAL_PLAN.md §10.210 | docs/AUDIO_PLAN.md §21 */
/** @spec docs/BACKLOG.md#O5-40 | docs/DESIGN_GUIDE.md §6.4 | docs/DAT.md §14.183 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.183 | docs/MANUAL_PLAN.md §10.160 */
/** @spec docs/BACKLOG.md#O5-34 | docs/DAT.md §14.153 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.138, 14.157 | docs/MOVEMENTS.md §02 | docs/ANIMATION.md §8 | docs/ASSET_PIPELINE.md §10.9 | docs/AUDIO_PLAN.md §14 | docs/MANUAL_PLAN.md §10.134 */
/** @spec docs/BACKLOG.md#O1-38 | docs/BACKLOG.md#O1-46 | docs/ASSET_PIPELINE.md §10.12 | docs/DESIGN_SYSTEM_APP.md §§5.1, 14.9, 14.80 | docs/MANUAL_PLAN.md §10.60 | docs/DAT.md §14.60 */
/** @spec docs/BACKLOG.md#O5 | docs/ARTIFICIAL_WORLDS.md §1–5 | docs/GAME_BOOK.md §3/§6/§25 | docs/DESIGN_GUIDE.md §13 | docs/SCHEMA.md §077 | docs/DAT.md §14.10 | docs/DESIGN_SYSTEM_APP.md §14.25 | docs/MANUAL_PLAN.md §10.3 */
import {orbitalPlatform} from './orbitalPlatform'
/** @spec docs/BACKLOG.md#O1 | docs/GAME_BOOK.md §17/26 | docs/ASSET_PIPELINE.md §10 | docs/DAT.md §12 | docs/DESIGN_SYSTEM.md §7/9 | docs/DESIGN_SYSTEM_APP.md §14 | docs/MANUAL_PLAN.md §10 */
import * as T from 'three';
import {
  ALL_BUILDING_KEYS, GENERIC_MINE,
  ALL_UNIT_KEYS,
  ALL_RESOURCE_IDS,
  ALL_GEAR_KEYS,
  schemaLevel,
  ALL_HULL_KEYS,
  HULLS,
  UNITS,
} from '@atg/shared';
import { SurfaceLibrary } from './surfaces';
import { Picture } from './picture';
import { lights, disposeTree } from './atelier';
import { buildStructure, buildUnit } from './colonyModels';
import { buildGear } from './props';
import { specimen } from './stock/specimen';
import { exhibitVessel } from './vessels';
import { createRenderer } from './renderer';

export function modelCatalogue() {
  const designs = new Map<string, () => T.Group>();
  for (const key of ALL_BUILDING_KEYS) {
    for (let i = 1; i <= 3; i++) designs.set('building-' + key + '-' + i, () => buildStructure(key, i));
  }
  designs.set('generic-mine-' + GENERIC_MINE.level, () =>
    buildStructure('mine', GENERIC_MINE.level, 'temperate', 'active', GENERIC_MINE.recipe),
  );
  for (const gas of ['hydrogen', 'oxygen', 'deuterium'])
    for (let i = 1; i <= 3; i++)
      designs.set('well-' + gas + '-' + i, () =>
        buildStructure('mine', i, 'temperate', 'active', 'extract:' + gas),
      );
  for (const key of ALL_UNIT_KEYS) {
    for (let i = 1; i <= UNITS[key].levels; i++)
      designs.set('unit-' + key + '-' + i, () => buildUnit(key, i));
  }
  for (const key of ALL_RESOURCE_IDS) designs.set('resource-' + key, () => specimen(key).group);
  // The three levels of a plan share the picture of the first.
  for (const key of ALL_GEAR_KEYS) if ((schemaLevel(key) ?? 1) === 1) designs.set('gear-' + key, () => buildGear(key));
  for (const key of ALL_HULL_KEYS)
    designs.set('hull-' + key, () =>
      exhibitVessel({
        hullCategory: HULLS[key].category,
        hullSize: HULLS[key].size,
      }),
    );
  designs.set('hull-personal', () => exhibitVessel({ hullCategory: 'personal', hullSize: null }));
  for (let i = 1; i <= 3; i++)
    designs.set('hull-probe_' + i, () =>
      exhibitVessel({
        hullCategory: 'probe',
        hullSize: null,
        probeLevel: i,
      }),
    );
  return designs;
}

/** Idle emitters can retain uninitialised instance matrices until activated.
 * Only geometry participating in this particular frame belongs in the crop. */
export function projectedBounds(model: T.Group, camera: T.Camera) {
    model.updateMatrixWorld();
    const bounds = new T.Box3(),
      pt = new T.Vector3();
    model.traverseVisible((o) => {
      if (!(o instanceof T.Mesh)) return;
      const p = o.geometry.getAttribute('position');
      const toEye = new T.Matrix4().multiplyMatrices(camera.matrixWorldInverse, o.matrixWorld);
      const instance=new T.Matrix4(), local=new T.Matrix4()
      for(let j=0;j<(o instanceof T.InstancedMesh?o.count:1);j++){
        if(o instanceof T.InstancedMesh)o.getMatrixAt(j,instance)
        local.multiplyMatrices(toEye,instance)
        for(let i=0;i<p.count;i++)bounds.expandByPoint(pt.fromBufferAttribute(p,i).applyMatrix4(local))
      }
    });
    return bounds;
}

/** Development art bake only. One context, static orthographic portraits.
 * Find tight projected bounds in camera space rather than fitting a bounding
 * sphere, which would waste a lot of pixels on the arms of long ships. */
export async function createStudio(inspection = false) {
  const designs = modelCatalogue();
  if(inspection) designs.set('inspection-habitat',()=>{
    const habitat=orbitalPlatform(0xab1c77)
    habitat.tick(4,.87,.78,true)
    habitat.root.scale.setScalar(.3)
    return habitat.root
  })
  if (inspection)
    for (const key of ALL_HULL_KEYS)
      for (const grade of [2, 3]) {
        const hull = HULLS[key];
        designs.set('inspection-' + key + '-' + grade, () =>
          exhibitVessel({
            hullCategory: hull.category,
            hullSize: hull.size,
            upgrades: Object.fromEntries(
              ['armor', 'fuel', 'engine', 'obs', 'weapon']
                .filter((k) => hull.slots[k as keyof typeof hull.slots] > 0)
                .map((k) => [k, grade]),
            ),
            accessories: hull.slots.cargo ? ['cargo_netting', 'metamorphic_hull'] : ['metamorphic_hull'],
          }),
        );
      }
  const renderer = createRenderer({ alpha: true, antialias: false, preserveDrawingBuffer: true });
  renderer.setClearColor(0, 0);
  const scene = new T.Scene();
  const camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 80);
  const rig = lights(scene, true);
  rig.sun.shadow.mapSize.set(1024, 1024);
  rig.sun.shadow.normalBias = 0.003;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  const surfaces = new SurfaceLibrary(scene, undefined, true, true);
  await surfaces.ready;
  const picture = new Picture(renderer, { studio: true, exposure: 1.04, bloom: 0.32, samples: 4 });
  function render(key: string, preview = false) {
    const build = designs.get(key);
    if (!build) throw new Error('No art model for ' + key);
    // The full sample owns its internal instance textures and pooled
    // geometry, which may not all be reachable through the visible tree.
    const demo = key.startsWith('resource-')
      ? specimen(key.slice('resource-'.length) as (typeof ALL_RESOURCE_IDS)[number])
      : undefined;
    const model = demo?.group ?? build();
    const hull = key.startsWith('hull-') || key.startsWith('inspection-'),
      structure = key.startsWith('building-') || key.startsWith('generic-mine-');
    const size = preview ? 960 : structure || hull ? 512 : key.startsWith('unit-') ? 320 : 192;
    scene.background = preview ? new T.Color(0x0b121e) : null;
    renderer.setSize(size, size, false);
    camera.position
      .copy(hull ? new T.Vector3(8.7, 5.9, key.includes('cargo_s') ? -6.65 : 8) : new T.Vector3(6, 5.5, 8))
      .normalize()
      .multiplyScalar(23);
    camera.lookAt(0, 0, 0);
    camera.updateMatrixWorld();
    scene.add(model);
    surfaces.finish(model);
    const bounds = projectedBounds(model, camera);
    const center = bounds.getCenter(new T.Vector3()),
      edge = bounds.getSize(new T.Vector3());
    const half = Math.max(edge.x, edge.y) * 0.55;
    if (!Number.isFinite(half) || half < 0.001) throw new Error('Invalid model ' + key);
    camera.left = center.x - half;
    camera.right = center.x + half;
    camera.top = center.y + half;
    camera.bottom = center.y - half;
    camera.updateProjectionMatrix();
    const d = Math.min(3, half * 1.72);
    Object.assign(rig.sun.shadow.camera, { left: -d, right: d, top: d, bottom: -d });
    rig.sun.shadow.camera.updateProjectionMatrix();
    picture.draw(scene, camera);
    const data = renderer.domElement.toDataURL('image/webp', 0.94);
    if (demo) demo.dispose();
    else disposeTree(model);
    return data;
  }
  return {
    keys: [...designs.keys()],
    render,
    dispose: () => {
      picture.dispose();
      surfaces.dispose();
      disposeTree(scene);
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}
