/** @spec docs/BACKLOG.md#O4-17 | docs/COMBAT.md §28 | docs/ANIMATION.md §14 | docs/DESIGN_SYSTEM_APP.md §14.77 | docs/MANUAL_PLAN.md §10.57 | docs/DAT.md §14.58 */
import * as T from 'three';
import { contactShade } from './contactShade';
import { apronWash } from './apronWash';
import { shoreBarrier } from './shoreBarrier';
import { rescueTower } from './rescueTower';
import { groundScar } from './groundScar';
import { machineFinish } from '../../src/scenes/three/worksite/mount';
import type { BuildingKey, ColonyStructure, OrbitalSite } from '@atg/shared';
import { Atelier, paint as alloy, seedOf } from '../../src/scenes/three/atelier';
import { buildUnit } from '../../src/scenes/three/colonyModels';
import { buildVessel } from '../../src/scenes/three/vessels';
import { createBattlefield } from '../../src/combat/battleField';
import { starlight } from '../../src/combat/encounterActors';
import { cloudCover, planetSight } from '../../src/combat/planetSight';
import { approachArc } from './approachArc';
import { bastion } from './bastion';
import { dropshipHold } from './dropshipHold';
import { infantryTeam } from './infantryTeam';
import { lineJammer } from './lineJammer';
import { orbitalArray } from './orbitalArray';
import { refugeTunnel } from './refugeTunnel';

export const site: OrbitalSite = {
  id: 'Mira-7',
  x: 0,
  y: 0,
  climate: 'temperate',
  artificial: false,
  size: 'm',
};
const seed = seedOf(site.id);
export const teamBay = 0.74;
export const bayHeight = (x: number) => {
  const d = teamBay + x;
  return d <= 1.12 ? 0.27 : Math.max(0, (0.27 * (1.68 - d)) / 0.56);
};

export const landingX = -1.98,
  landingZ = 1.16,
  deckY = 0.034;
const town: BuildingKey[] = [
  'spaceport',
  'warehouse',
  'residential',
  'telescope',
  'military_district',
  'depot',
];
const buildings: ColonyStructure[] = town.map((key, tileIndex) => ({
  key,
  id: 'quay-' + tileIndex,
  tileIndex,
  recipe: null,
  status: 'active',
  level: 1,
}));

/** Reinforced crawler highway, low-profile repulsor pads and inset runway lights. */
function apron() {
  const m = new Atelier(16, 3.8);
  for (let i = 0; i < 20; i++)
    for (let j = 0; j < 7; j++) {
      const x = (i - 9.5) * 0.394,
        z = (j - 3) * 0.4;
      m.box(alloy.joint, [x, -0.031, z], [0.394, 0.048, 0.4]);
      m.box(j === 0 || j === 6 ? alloy.carbon : alloy.slate, [x, -0.008, z], [0.39, 0.015, 0.396]);
      if (j === 0 || j === 6) {
        const edge = Math.sign(z);
        m.box(alloy.ochre, [x, 0.0008, z - 0.11 * edge], [0.37, 0.003, 0.022]);
        m.box(alloy.steel, [x, -0.001, z + 0.075 * edge], [0.367, 0.007, 0.063]);
        for (let k = 0; k < 6; k++)
          m.box(alloy.joint, [x + (k - 2.5) * 0.044, 0.002, z + 0.075 * edge], [0.023, 0.003, 0.052]);
        if (i % 2 === 0)
          m.lamp(i === 10 || i === 12 ? alloy.blue : alloy.amber, [x, 0.005, z], [0.09, 0.009, 0.028]);
      }
      if (i > 7 && j === 3) m.box(alloy.frost, [x, 0.0003, z], [0.22, 0.002, 0.013]);
      if (i > 8 && (j === 2 || j === 4) && i % 3 === 0)
        for (const d of [-1, 1]) {
          m.box(alloy.ochre, [x, 0.001, z + d * 0.053], [0.02, 0.002, 0.125], [0, -d * 0.59, 0]);
        }
    }
  for (const s of [-1, 1])
    for (const d of [-1, 1]) {
      const x = landingX + s * 1.14,
        z = d * 0.9;
      m.box(alloy.frost, [x - s * 0.18, 0.002, z], [0.39, 0.003, 0.048]);
      m.box(alloy.frost, [x, 0.002, z - d * 0.18], [0.048, 0.003, 0.39]);
      m.lamp(alloy.blue, [x, 0.003, z], [0.05, 0.006, 0.05]);
    }
  const pad = m.finish('Mira · 07');
  pad.position.set(0, deckY, landingZ);
  return pad;
}
function fit(model: T.Object3D, width: number, ground = true) {
  const box = new T.Box3().setFromObject(model);
  const c = box.getCenter(new T.Vector3()),
    d = box.getSize(new T.Vector3());
  const s = width / Math.max(d.x, d.y, d.z, 0.00001);
  model.scale.multiplyScalar(s);
  model.position.set(-c.x * s, -(ground ? box.min.y : c.y) * s, -c.z * s);
  const group = new T.Group();
  group.add(model);
  return group;
}
export function outpost(scene: T.Scene, dirty: () => void) {
  const coast = createBattlefield(
    {
      id: site.id,
      terrain: { ...site, plots: 16, plan: { kind: 'local', staffed: true, buildings, perimeter: [] } },
    },
    dirty,
  );
  const land = new T.Group(),
    high = new T.Group();
  scene.add(land, high);
  coast.root.position.y = 0;
  land.add(coast.root, apron());
  const weather = cloudCover(dirty),
    globe = planetSight(site, 1, new T.Group(), weather);
  globe.stand.position.set(2.23, -0.88, -1.7);
  globe.stand.scale.setScalar(2.48);
  const fighter = fit(
    buildVessel({ hullCategory: 'combat', hullSize: 's', status: 'hovering' }, true),
    1.69,
    false,
  );
  fighter.position.set(1.38, 0.66, 1.55);
  fighter.rotation.set(-0.04, Math.PI - 0.26, 0.08);
  high.add(globe.stand, starlight(), fighter);
  const tank = fit(buildUnit('tank_ground', 1), 1.09),
    turret = fit(buildUnit('turret_light', 1), 1.01);
  tank.position.set(2.87, 0.012, -0.88);
  tank.rotation.y = -1.1;
  turret.position.set(3.63, 0.012, -2.14);
  turret.rotation.y = -0.93;
  land.add(tank, turret);
  const cannon = orbitalArray(seed + 1),
    path = approachArc(seed + 2),
    craft = dropshipHold(seed + 3),
    team = infantryTeam(seed + 4, bayHeight);
  const cover = bastion(seed + 5),
    relay = lineJammer(seed + 6),
    refuge = refugeTunnel(seed + 7);
  cannon.group.position.set(1.32, 0.014, -1.78);
  path.group.position.set(landingX, deckY, landingZ);
  path.group.scale.set(0.63, 0.69, 0.74);
  team.group.position.set(landingX + teamBay, deckY, landingZ);
  cover.group.position.set(2.86, deckY, landingZ);
  relay.group.position.set(2.93, deckY, landingZ);
  refuge.group.position.set(3.27, deckY, landingZ - 0.59);
  land.add(cannon.group, path.group, team.group, cover.group, relay.group, refuge.group);
  const shade = contactShade(seed + 8),
    wash = apronWash(seed + 9),
    tower = rescueTower(seed + 10);
  const shore = shoreBarrier(seed + 11),
    curb = shoreBarrier(seed + 12);
  const scars = (
    [
      ['cannon', cannon.group],
      ['turret_light', turret],
      ['tank_ground', tank],
    ] as const
  ).map(([id, target], i) => {
    const site = groundScar(seed + 13 + i);
    site.group.scale.setScalar(i === 0 ? 1.32 : 0.93);
    land.add(site.group);
    return { id, target, site };
  });
  tower.group.position.set(-3.75, 0.016, -0.71);
  shore.group.position.set(-2.01, deckY, landingZ + 1.328);
  curb.group.position.set(2.01, deckY, landingZ + 1.328);
  land.add(shade.group, wash.group, tower.group, shore.group, curb.group);
  scene.add(craft.group);
  for (const item of [cannon, craft, cover, relay, refuge, tower, shore, curb])
    machineFinish(item.group, 1.58);
  return {
    coast,
    shade,
    wash,
    tower,
    shore,
    curb,
    scars,
    land,
    high,
    weather,
    globe,
    fighter,
    tank,
    turret,
    cannon,
    path,
    craft,
    team,
    cover,
    relay,
    refuge,
    dispose() {
      for (const module of [
        cannon,
        path,
        team,
        cover,
        relay,
        refuge,
        craft,
        shade,
        wash,
        tower,
        shore,
        curb,
        ...scars.map((s) => s.site),
      ]) {
        module.group.removeFromParent();
        module.dispose();
      }
      coast.root.removeFromParent();
      coast.dispose();
      weather.dispose();
    },
  };
}
