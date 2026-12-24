/** @spec docs/BACKLOG.md#O4-11 | docs/COMBAT.md §22 | docs/ANIMATION.md §10 | docs/ASSET_PIPELINE.md §10.5 | docs/DESIGN_SYSTEM_APP.md §14.71 | docs/DAT.md §14.50 | docs/MANUAL_PLAN.md §10.50 */
/** @spec docs/BACKLOG.md#O1 | docs/BACKLOG.md#O4 | docs/ANIMATION.md §1–§4 | docs/ASSET_PIPELINE.md §10.6 | docs/DESIGN_SYSTEM_APP.md §14.14 | docs/OVERHAUL.md §O6.9 | docs/MANUAL_PLAN.md §10 */
/** @spec docs/BACKLOG.md#O4 | docs/COMBAT.md §2/§3/§4/§7/§8 | docs/OVERHAUL.md §O1 | docs/DESIGN_SYSTEM.md §6/§9 | docs/DESIGN_SYSTEM_APP.md §5/§6/§14 | docs/MANUAL_PLAN.md §6 */
import * as T from 'three';
import { Atelier, halo, paint as alloy, randomFrom, TAU, type XYZ } from '../scenes/three/atelier';
import { buildVessel } from '../scenes/three/vessels';
import { buildUnit } from '../scenes/three/colonyModels';
import { plumeClock } from '../scenes/three/exhaust';
import {planetSight,type OrbitalWeather} from './planetSight'
import type { Actor } from './encounter';

/** Small raised service platform. Status strips mark the actual unit
 * state, while guns retain the same chassis and pivots as the colony. */
function platform(radius: number, signal: number) {
  const bed = new Atelier(24,1.35);
  bed.drum(alloy.joint,[0,-.17,0],radius,.16,radius*.98,16);
  bed.drum(alloy.slate,[0,-.07,0],radius*.96,.14,radius*.93,16);
  bed.drum(alloy.carbon,[0,-.02,0],radius*.76,.05,radius*.74,24);
  bed.hoop(alloy.brass,[0,.005,0],radius*.757,.014);
  for (let n=0; n<16; n++) {
    const t = TAU*n/16;
    const c = Math.cos(t), s = Math.sin(t);
    const anchor = (k: number, y: number): XYZ => [radius*k*c,y,radius*k*s];
    const turn: XYZ = [0,-t,0];
    bed.box(alloy.steel,anchor(.84,-.015),[radius*.108,.042,radius*.245],turn);
    bed.box(alloy.joint,anchor(.84,.008),[radius*.067,.014,radius*.19],turn);
    if (n%2===0) bed.lamp(signal,anchor(.84,.016),[radius*.034,.013,radius*.123],turn);
    else for (let j=-1; j<=1; j++) {
      const strip = anchor(.84,.017);
      strip[0] -= s*j*.045;
      strip[2] += c*j*.045;
      bed.box(alloy.ochre,strip,[radius*.057,.01,.018],turn);
    }
    bed.drum(alloy.frost,anchor(.66,.004),.021,.02,.021,7);
    if (n%4===0) bed.box(alloy.ochre,anchor(.97,-.105),[.11,.095,.34],turn);
  }
  return bed.finish('service-stand');
}

/** Concealed ground assets stay schematic in after-action views. A
 * strategic building silhouette is never inferred from visible damage. */
function concealed(screen: boolean) {
  const shape = new Atelier(16);
  if (screen) {
    for (let i=0; i<3; i++) shape.hoop(alloy.amber,[0,.26+i*.15,0],.54-i*.09,.016,undefined,true);
    shape.ball(alloy.cobalt,[0,.1,0],[.41,.4,.41],false,true);
  } else {
    shape.drum(alloy.slate,[0,.18,0],.45,.36,.33,6);
    shape.hoop(alloy.amber,[0,.25,0],.417,.016,undefined,true);
    shape.drum(alloy.cobalt,[0,.48,0],.21,.36,.19,6);
    shape.lamp(alloy.amber,[0,.67,0],[.09,.035,.09]);
  }
  return shape.finish('contact-marker');
}

function bearingRing(radius: number, color: number) {
  const vertices: number[] = [];
  for (let i=0; i<112; i++) {
    const a=TAU*i/112, b=a+TAU/112;
    const points = [Math.cos(a),Math.sin(a)] as const;
    if (i%28<21) vertices.push(
      radius*points[0],0,radius*points[1],radius*Math.cos(b),0,radius*Math.sin(b));
    if (i%2===0) {
      const k=i%14===0 ? 1.095 : 1.038;
      vertices.push(radius*points[0],0,radius*points[1],radius*k*points[0],0,radius*k*points[1]);
    }
  }
  const lines=new T.BufferGeometry();
  lines.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  return new T.LineSegments(lines,new T.LineBasicMaterial({
    color,transparent:true,opacity:.67,depthWrite:false,blending:T.AdditiveBlending,
  }));
}

/** Only solid geometry establishes the dimensions. Exhaust and signal
 * lamps otherwise make a moving vehicle appear smaller than a parked one. */
function bounds(model: T.Group) {
  model.updateMatrixWorld(true);
  const box=new T.Box3();
  model.traverse((part) => {
    if (!(part instanceof T.Mesh) || part.name === 'plume' || part.parent?.name === 'plume') return;
    if (!part.geometry.boundingBox) part.geometry.computeBoundingBox();
    if (part.geometry.boundingBox) box.union(part.geometry.boundingBox.clone().applyMatrix4(part.matrixWorld));
  });
  return { size:box.getSize(new T.Vector3()), center:box.getCenter(new T.Vector3()), bottom:box.min.y };
}

export function assembleActor(actor: Actor, side: -1|1, pair: boolean,weather?:OrbitalWeather) {
  const f=actor.figure;
  const flying=f.kind==='ship';
  const unit=f.kind==='unit';
  const signal=side===-1?alloy.blue:alloy.amber;
  if(f.kind==='planet')return planetSight(f.site,side,bearingRing(1.7,signal),weather)
  const online=unit && (f.status==='installed'||f.status==='returning') && f.powered;
  const moving=unit && (f.status==='installing'||f.status==='returning');
  const inactive=unit && (f.status==='impounded' || (f.status==='installed'&&!f.powered));
  const color=inactive ? alloy.red : moving ? alloy.amber : online ? alloy.lime : signal;
  const model=flying ? buildVessel(f.model,true,true) : unit ? buildUnit(f.key,f.level) : concealed(f.kind==='screen');
  const { size,center,bottom }=bounds(model);
  const base = flying ? f.model.hullCategory==='probe' ? 2.15 : f.model.hullSize==='l'?3.57:f.model.hullSize==='m'?3.1:2.73 : 2.25;
  const factor = (pair?base:flying?4.7:2.48)/Math.max(size.x,size.z,size.y,1e-3);
  const stand = new T.Group();
  const aim = new T.Group();
  model.scale.setScalar(factor);
  model.position.set(-center.x*factor, -(flying?center.y:bottom)*factor, -center.z*factor);
  aim.add(model);
  const y=flying?0:-(size.y*factor*.465);
  const pivot = new T.Vector3(pair ? side*2.15 : 0,y,pair ? -side*.89 : 0);
  stand.position.copy(pivot);
  const radius=flying?base*.46:pair?1.46:1.55;
  if (!flying) stand.add(platform(radius, color));
  const ground= bearingRing(radius*(flying?1.01:1.09),color);
  ground.position.y=flying?-.74:-.193;
  stand.add(ground);
  const attitude = pair ? (side === -1 ? .395 : Math.PI+.395) : .093;
  aim.rotation.y=attitude;
  stand.add(aim);
  const turret=model.getObjectByName('turret');
  const barrel=model.getObjectByName('barrel');
  const neutralYaw=turret?.rotation.y ?? 0;
  const neutralElevation=barrel?.rotation.z ?? 0;
  const tickJets=flying ? plumeClock(model) : null;
  const pin = halo(color,.51,.73);
  pin.position.set(0,ground.position.y+.045,radius);
  stand.add(pin);
  const surface=pivot.clone();
  if (!flying) surface.y+=size.y*factor*.58;
  const placement=pair ? .38*size.x*factor : 0;
  const bow=surface.clone().add(new T.Vector3(Math.cos(attitude)*placement,0,-Math.sin(attitude)*placement));
  const muzzle = bow.clone();
  if (flying) muzzle.y+=Math.min(.26,size.y*factor*.19);
  else if (barrel) {
    stand.updateMatrixWorld(true);
    const tip = barrel.getObjectByName('muzzle');
    if (tip) tip.getWorldPosition(muzzle);
  }

  function pose(clock: number, recoil: number, hit: number, lost: boolean, still: boolean) {
    aim.visible=!lost;
    pin.visible=!lost;
    ground.visible=!lost;
    const t=still?0:clock;
    const shift = side * (recoil*.112 + hit*.04);
    aim.position.x=shift;
    aim.position.z=-shift*.37;
    pin.material.opacity=still?.68:.55+.19*Math.sin(t*2.6);
    if (flying) {
      aim.position.y=.044*Math.sin(t*.79)*side;
      aim.rotation.x=(still?0:.013*Math.sin(t*.944))*side+hit*.082;
      aim.rotation.z=(still?0:.022*Math.cos(t*.683))*side+recoil*.045;
      tickJets?.(t,f.model.status==='transit');
    } else {
      aim.position.y=moving && !still ? .05+.042*Math.sin(t*1.14) : 0;
      if (turret) turret.rotation.y=neutralYaw + (online && !pair && !still ? .68*Math.sin(t*.35) : 0);
      if (barrel) barrel.rotation.z=neutralElevation + (online && !pair && !still ? .067*Math.sin(t*.63) : 0) + recoil*.061;
      ground.rotation.y=moving?t*.22:0;
    }
  }
  return { planet:false,stand, muzzle, bow, center:surface, pose };
}

export function starlight() {
  const rng=randomFrom(4811);
  const positions:number[]=[], colors:number[]=[];
  for (let i=0; i<870; i++) {
    const tone=new T.Color(i%7===0?0xffd0a4:0x9ec5df).multiplyScalar(.35+rng()*.8);
    positions.push((rng()-.5)*35,-4-rng()*17,(rng()-.5)*50);
    colors.push(tone.r,tone.g,tone.b);
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  return new T.Points(geometry,new T.PointsMaterial({
    vertexColors:true,size:1.85,sizeAttenuation:false,transparent:true,opacity:.69,depthWrite:false,
  }));
}
