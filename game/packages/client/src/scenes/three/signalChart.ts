/** @spec docs/BACKLOG.md#O4-27 | docs/COMBAT.md §32 | docs/DAT.md §14.224 | docs/DESIGN_SYSTEM_APP.md §14.235 | docs/MANUAL_PLAN.md §10.212 */
/** @spec docs/BACKLOG.md#O6-91 | docs/DAT.md §14.174 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.175 */
/** @spec docs/BACKLOG.md#O1-98 | docs/DESIGN_SYSTEM_APP.md §14.147 | docs/MANUAL_PLAN.md §10.131 */
/** @spec docs/BACKLOG.md#O1-67 | docs/DAT.md §14.83 | docs/DESIGN_SYSTEM_APP.md §14.100 | docs/MANUAL_PLAN.md §10.82 */
/** @spec docs/BACKLOG.md#O1-52 | docs/BACKLOG.md#O1-62 | docs/DESIGN_SYSTEM_APP.md §14.109 | docs/DAT.md §14.93 */
/** @spec docs/BACKLOG.md#O1-65 | docs/GAME_BOOK.md §4 | docs/DAT.md §14.81 | docs/DESIGN_SYSTEM_APP.md §14.9/14.97 | docs/MANUAL_PLAN.md §10.79 */
/** @spec docs/BACKLOG.md#O1-64 | docs/DAT.md §14.80 | docs/DESIGN_SYSTEM_APP.md §14.96 | docs/MANUAL_PLAN.md §10.78 */
/** @spec docs/BACKLOG.md#O1-57 | docs/GAME_BOOK.md §17 | docs/ANIMATION.md §16 | docs/DAT.md §14.77 | docs/DESIGN_SYSTEM_APP.md §14.92 | docs/MANUAL_PLAN.md §10.74 */
/** @spec docs/BACKLOG.md#O1-38 | docs/BACKLOG.md#O1-46 | docs/ASSET_PIPELINE.md §10.12 | docs/DESIGN_SYSTEM_APP.md §§5.1, 14.9, 14.80 | docs/MANUAL_PLAN.md §10.60 | docs/DAT.md §14.60 */
/** @spec docs/BACKLOG.md#O2-20 | docs/FLIGHT.md §18 | docs/GAME_BOOK.md §21/§22 | docs/ANIMATION.md §5 | docs/DESIGN_SYSTEM_APP.md §14.35 | docs/DAT.md §14.17 | docs/MANUAL_PLAN.md §10.14 | docs/AUDIO_PLAN.md §10 */
/** @spec docs/BACKLOG.md#O2-16 | docs/FLIGHT.md §15 | docs/DESIGN_SYSTEM_APP.md §14.31 | docs/MANUAL_PLAN.md §10.9 | docs/OVERHAUL.md §O6.16 */
// @spec docs/BACKLOG.md#O1-126 | docs/DAT.md §14.228
import { pictureDensity } from '../../desktopPage/density';
import { gameNow } from '../../hooks/devClock';
import { hiddenArc, hitSignal, plotDiscs, type Plot } from './signalBerths';
import { arcPoint, drawClosedCargo } from '../debrisField';
/** @spec docs/BACKLOG.md#O2 | docs/FLIGHT.md §12/§13 | docs/GAME_BOOK.md §6/22 | docs/DESIGN_GUIDE.md §3.5/8.8/10.4 | docs/DESIGN_SYSTEM_APP.md §14.13/14.28–14.29 | docs/MANUAL_PLAN.md §10.7 | docs/OVERHAUL.md §O6.16 */
/** @spec docs/BACKLOG.md#O2 | docs/FLIGHT.md §14–14.5 | docs/MASTER_PLAN.md §W8 | docs/DESIGN_SYSTEM_APP.md §14.10–14.12 | docs/OVERHAUL.md §O6.8 | docs/MANUAL_PLAN.md §4 */
/** @spec docs/BACKLOG.md#O1 | docs/BACKLOG.md#O2 | docs/DESIGN_SYSTEM_APP.md §14.8 | docs/DESIGN_GUIDE.md §3.2-v2/§3.4 | docs/GAME_BOOK.md §9/§10 | docs/MANUAL_PLAN.md §4 */
/** @spec docs/BACKLOG.md#O1 | docs/GAME_BOOK.md §17/26 | docs/ASSET_PIPELINE.md §10 | docs/DAT.md §12 | docs/DESIGN_SYSTEM.md §7/9 | docs/DESIGN_SYSTEM_APP.md §14 | docs/MANUAL_PLAN.md §10 */
/** @spec docs/BACKLOG.md#O1 | docs/DESIGN_SYSTEM_APP.md §14.6–§14.7 | docs/OVERHAUL.md §O6.7 | docs/MANUAL_PLAN.md §6 */
import { Scene } from 'three';
import { motionSignal } from '../../access/motionSignal';
import { carryScope,plotScope,scopeClearance,sweepAngle,type LocalScope } from './telescope';
import type { GalaxyBody, DerelictView, JunkFieldView, ShipView, StargateView } from '../../api';
import { chartFootprints, chartPanels, nameDiscs, panelShift, recoveryPlots } from './chartLayout';
import { followRing, glideStep, type Glide } from './followRing';

import { stationLeaders, prepareChart, frameHeight, interpolatedShip, chartLabels } from './chartLayout';
import { berth, type Footprint } from './chartTraffic';
import { plotCourse, type PlannedCourse } from './courseLine';
import type { PlanView } from './orbit';
import type { ChartActions, ChartPick } from './orrery';
import { chartStations, type Station } from '../whereabouts';
import { ORBIT_PERIOD, markDiscs, orbitLane, placeMarks, type Plate } from './chartOrbit';

/** Secondary phosphor display for a failed or unavailable GPU. It uses
 * exactly the same plane, known contacts, bearings and target authority. */
export function signalChart(mount: HTMLElement, initial: GalaxyBody[], actions: ChartActions) {
  const radii = new Map<string, number>();
  const scene = new Scene(),
    rig = prepareChart(initial, mount.clientWidth / Math.max(1, mount.clientHeight));
  const screen = document.createElement('canvas');
  screen.tabIndex = 0;
  mount.append(screen);
  const c = screen.getContext('2d');
  let contacts = initial,
    ships: ShipView[] = [],
    formation = stationLeaders([]),
    scrap: JunkFieldView[] = [],
    wrecks: DerelictView[] = [],
    gates: StargateView[] = [];
  let active: string | undefined,
    selected: string | null = null,
    tracking = false,
    targeting = false;
  let plots: Plot[] = [];
  let stations = new Map<string, Station>(),
    held = new Map<string, number>();
  const marks = new Map<ShipView, Footprint>();
  /** Angle of each debris field around its world. */
  const berths = new Map<string, number>();
  let last = { x: rig.view.x, z: rig.view.z };
  const quiet=motionSignal();
  let course: PlannedCourse | null = null;
  const sensor=()=>scene.getObjectByName('tele-scan-sweep')?.userData.scope as LocalScope | undefined;
  const ring = followRing(mount);
  let glide: Glide | null = null,
    gliding = 0;
  /** The fix of the followed craft, from the whole fleet: a landed craft has no
   * marker and can still be tracked. */
  function followedFix() {
    const vessel = formation.ordered.find((v) => v.id === active);
    return vessel && (formation.leaders.get(vessel.id) ?? vessel);
  }
  /** Where the craft is drawn. Without a hull on the chart, where it stands. */
  function craftSpot() {
    for (const [ship, mark] of marks) if (ship.id === active) return mark;
    const fix = followedFix();
    if (!fix) return null;
    const p = interpolatedShip(fix, gameNow());
    return { ...rig.project(p.x, p.y), r: 0 };
  }
  function stopGlide() {
    glide = null;
    cancelAnimationFrame(gliding);
  }
  function animateGlide() {
    cancelAnimationFrame(gliding);
    gliding = requestAnimationFrame(() => {
      draw();
      if (glide) animateGlide();
    });
  }
  function draw() {
    const at = gameNow();
    const followed = active && tracking && !targeting && !course && followedFix();
    if (followed) {
      let xy = interpolatedShip(followed, at);
      if (glide) {
        const step = glideStep(glide, xy, performance.now());
        if (step.done) glide = null;
        xy = step;
      }
      rig.focus(xy.x, xy.y);
    }
    last = { x: rig.view.x, z: rig.view.z };
    const discs = chartFootprints(rig, contacts);
    radii.clear();
    for (const disc of discs) radii.set(disc.id, disc.r);
    const panels = chartPanels(mount);
    const labels = chartLabels(rig, contacts, course?.id ?? selected, discs, panels);
    const names = labels.map((l) => ({
      x: l.captionX - l.captionWidth / 2,
      y: l.y + l.lift,
      w: l.captionWidth,
      h: 22,
    }));
    const plates = new Map<string, Plate>(
      labels.map((l) => [l.id, { x: l.captionX - l.x, y: l.lift + 11, w: l.captionWidth, h: 22 }]),
    );
    const traffic = new Map<string, number[]>();
    for (const s of ships) {
      const station = stations.get(s.id);
      if (station?.place === 'orbit') traffic.set(station.bodyId!, [...(traffic.get(station.bodyId!) ?? []), 10]);
    }
    const lens = sensor();
    const badges = placeMarks(discs, held, [...names, ...panels], rig);
    plots = recoveryPlots(rig, wrecks, scrap, [...discs, ...labels.flatMap(nameDiscs), ...markDiscs(badges)], selected, {
      bodies: contacts,
      discs: radii,
      rings: traffic,
      berth: 10,
      plates,
      panels,
      scope: lens && scopeClearance(rig, lens),
      kept: berths,
    });
    actions.update(labels, { ...rig.view }, plots, badges);
    if (!c) return;
    const project = (b: { x: number; y: number }) => rig.project(b.x, b.y);
    const byId = new Map(contacts.map((b) => [b.id, b]));
    const circle = (x: number, y: number, r: number, color: string) => {
      c.strokeStyle = color;
      c.beginPath();
      c.arc(x, y, r, 0, Math.PI * 2);
      c.stroke();
    };
    const link = (a: { x: number; y: number }, b: { x: number; y: number }) => {
      c.beginPath();
      c.moveTo(a.x, a.y);
      c.lineTo(b.x, b.y);
      c.stroke();
    };
    const wash = c.createRadialGradient(
      rig.width * 0.52,
      rig.height * 0.45,
      0,
      rig.width * 0.52,
      rig.height * 0.45,
      rig.width * 0.7,
    );
    wash.addColorStop(0, '#0c313a');
    wash.addColorStop(1, '#02101b');
    c.fillStyle = wash;
    c.fillRect(0, 0, rig.width, rig.height);
    c.lineWidth = 0.8;
    c.strokeStyle = '#123440';
    const spacing = 10 * Math.pow(2, Math.round(Math.log2(80 / (10 * rig.scale))));
    const span = Math.ceil((Math.hypot(rig.width, rig.height) * 3) / (spacing * rig.scale));
    const x0 = spacing * Math.floor(rig.view.x / spacing);
    const z0 = spacing * Math.floor(rig.view.z / spacing);
    const far = span * spacing;
    for (let i = -span; i <= span; i++) {
      const x = x0 + i * spacing,
        z = z0 + i * spacing;
      link(rig.project(x, z0 - far), rig.project(x, z0 + far));
      link(rig.project(x0 - far, z), rig.project(x0 + far, z));
    }
    carryScope(scene.getObjectByName('tele-scan-sweep'),ships,formation.leaders,at);
    const scope=sensor();
    if(scope)plotScope(c,rig,scope,sweepAngle(quiet.matches?0:performance.now()*.001));
    for (const g of gates) {
      const a = byId.get(g.aBodyId),
        b = byId.get(g.bBodyId);
      if (!a || !b) continue;
      c.strokeStyle = g.status === 'active' ? '#65d6d6' : '#ab7547';
      c.setLineDash([6, 6]);
      link(project(a), project(b));
      c.setLineDash([]);
    }
    for (const p of plots) {
      const lost = p.kind === 'wreck';
      if (p.arc && p.fragments !== false) {
        // Fragments along the orbit, heavier in the middle.
        c.fillStyle = '#c59f75';
        for (let i = -9; i <= 9; i++) {
          const at = arcPoint(p.arc, (p.arc.half * i) / 9, p.arc.band * 0.7 * Math.sin(i * 2.4)),
            size = i ? 1.6 + (Math.abs(i * 7) % 4) * 0.5 : 5;
          c.fillRect(at.x - size / 2, at.y - size / 2, size, size);
        }
      }
      if (p.containers) drawClosedCargo(c, p.x, p.y, p.r, !p.arc && p.fragments);
      if (p.arc || p.containers) continue;
      circle(p.x, p.y, lost ? 9 : 5, lost ? '#ffc677' : '#c59f75');
      if (lost) {
        c.strokeStyle = '#ffae57';
        link({ x: p.x - 16, y: p.y }, { x: p.x + 16, y: p.y });
      }
    }
    const occupied: Footprint[] = plots.flatMap(plotDiscs);
    for (const b of contacts) {
      const p = project(b),
        r = Math.max(2, radii.get(b.id) ?? 0);
      occupied.push({ ...p, r });
      if (p.x < -r || p.x > rig.width + r || p.y < -r || p.y > rig.height + r) continue;
      const star = b.bodyType === 'star';
      const hue = star ? '#ffca73' : b.owned ? '#79fadd' : '#7ca2bf';
      const shader = c.createRadialGradient(p.x - r * 0.23, p.y - r * 0.35, 0, p.x, p.y, r);
      shader.addColorStop(0, hue + '70');
      shader.addColorStop(1, star ? '#673e16' : '#081728');
      c.beginPath();
      c.arc(p.x, p.y, r, 0, 2 * Math.PI);
      c.fillStyle = shader;
      c.fill();
      circle(p.x, p.y, r, hue);
      if (r > 18) {
        // Bright side of the azimuth and altitude grid, projected onto
        // a real hemisphere. No heat maps or hidden resources on standby.
        c.save();
        c.translate(p.x, p.y);
        c.rotate(-0.27);
        c.strokeStyle = hue + '9e';
        c.lineWidth = 0.85;
        for (let l = -4; l <= 4; l++) {
          c.beginPath();
          c.ellipse(
            0,
            0,
            r * Math.max(0.003, Math.abs(Math.sin(l * 0.3))),
            r,
            0,
            l > 0 ? -Math.PI / 2 : Math.PI / 2,
            l > 0 ? Math.PI / 2 : 1.5 * Math.PI,
          );
          c.stroke();
          const y = r * Math.sin(l * 0.29);
          const edge = Math.sqrt(Math.max(0, r * r - y * y));
          c.beginPath();
          c.moveTo(-edge, y);
          c.lineTo(edge, y);
          c.stroke();
        }
        c.restore();
        circle(p.x, p.y, r + 4, hue + '5e');
        c.strokeStyle = hue;
        c.lineWidth = 1.2;
        for (let i = 0; i < 36; i++) {
          const a = (Math.PI * 2 * i) / 36,
            dx = Math.cos(a),
            dy = Math.sin(a);
          const n = r + (i % 3 ? 7 : 11);
          link({ x: p.x + (r + 4) * dx, y: p.y + (r + 4) * dy }, { x: p.x + n * dx, y: p.y + n * dy });
        }
      }
    }
    if (course)
      plotCourse(c, rig, course.from(), course.to, radii.get(course.id ?? '') ?? 3, quiet.matches ? 0 : performance.now() * 0.001);
    marks.clear();
    const counts = new Map<string, number>();
    const rings = new Map<string, ShipView[]>();
    for (const s of ships) {
      const station = stations.get(s.id);
      if (station?.place === 'orbit')
        rings.set(station.bodyId!, [...(rings.get(station.bodyId!) ?? []), s]);
    }
    const seconds = quiet.matches ? 0 : performance.now() * 0.001;
    for (const s of ships) {
      const station = stations.get(s.id);
      const leader = formation.leaders.get(s.id);
      const flagship = leader && marks.get(leader);
      const displayed = project(interpolatedShip(leader ?? s, at)),
        anchor = station?.place === 'orbit' ? byId.get(station.bodyId!) : undefined;
      const key = s.x + '-' + s.y,
        slot = counts.get(key) ?? 0;
      counts.set(key, slot + 1);
      const ring = anchor && rings.get(anchor.id)!;
      const course = (leader ?? s).mission;
      let p = displayed,
        heading = 0;
      if (anchor && ring) {
        const disc = { ...project(anchor), r: radii.get(anchor.id) ?? 0 };
        const plate = labels.find((l) => l.id === anchor.id);
        const lane = (t: number) =>
          orbitLane(
            disc,
            ring.indexOf(s),
            ring.length,
            10,
            t,
            plate && {
              x: plate.captionX - plate.x,
              y: plate.lift + 11,
              w: plate.captionWidth,
              h: 22,
            },
          );
        const clock = ring.some((r) => r.noxWork) ? 0 : seconds;
        const ahead = lane(clock + ORBIT_PERIOD / 360);
        p = lane(clock);
        heading = Math.atan2(ahead.y - p.y, ahead.x - p.x);
      } else if (flagship) p = berth(flagship, flagship.r, 10, slot, occupied);
      else if (!course && (slot || occupied.some((o) => Math.hypot(o.x - p.x, o.y - p.y) < o.r + 12))) {
        const under = occupied.find((o) => Math.hypot(o.x - p.x, o.y - p.y) < o.r + 12);
        p = berth(displayed, under?.r ?? 3, 10, slot, occupied);
      }
      if (course) {
        const from = rig.project(course.originX, course.originY),
          to = rig.project(course.destX, course.destY);
        heading = Math.atan2(to.y - from.y, to.x - from.x);
      }
      const footprint = { ...p, r: 12 };
      occupied.push(footprint);
      marks.set(s, footprint);
      c.fillStyle = s.id === active ? '#ffcd85' : '#baf4ec';
      if (s.mission) {
        c.strokeStyle = '#e2b569';
        link(p, rig.project(s.mission.destX, s.mission.destY));
      }
      c.save();
      c.translate(p.x, p.y);
      c.rotate(heading);
      c.beginPath();
      c.moveTo(8, 0);
      c.lineTo(-6, -5);
      c.lineTo(-3, 0);
      c.lineTo(-6, 5);
      c.closePath();
      c.fill();
      if (course) {
        const wake = c.createLinearGradient(-6, 0, -34, 0);
        wake.addColorStop(0, '#8ff0ffb0');
        wake.addColorStop(1, '#8ff0ff00');
        c.fillStyle = wake;
        c.fillRect(-34, -1.5, 28, 3);
      }
      c.restore();
      if (!course && !anchor) {
        // The anchor light of a stopped hull.
        c.fillStyle = '#ffffff';
        c.beginPath();
        c.arc(p.x, p.y - 9, 2.2, 0, Math.PI * 2);
        c.fill();
      }
      if (s.id === active) circle(p.x, p.y, 14, '#ffc466');
    }
  }
  function pick(px: number, py: number) {
    const point = rig.ground(px, py);
    const hit: ChartPick = { x: point.x, y: point.z };
    let best = Infinity,
      share = 0;
    if (!targeting)
      for (const [ship, m] of marks) {
        const d = Math.hypot(m.x - px, m.y - py);
        if (d < best && d <= m.r) {
          hit.ship = ship;
          best = d;
        }
      }
    if (!hit.ship)
      for (const b of contacts) {
        const p = rig.project(b.x, b.y),
          d = Math.hypot(p.x - px, p.y - py),
          r = Math.max(10, radii.get(b.id) ?? 0);
        if (d < best && d <= r) {
          hit.body = b;
          best = d;
          share = d / r;
        }
      }
    if (!hit.ship) {
      hit.signal = hitSignal(plots, px, py, hit.body ? (targeting ? 0 : share) : 1);
      if (hit.signal) delete hit.body;
    }
    return hit;
  }
  function changed() {
    if (tracking && !targeting && (rig.view.x !== last.x || rig.view.z !== last.z)) {
      tracking = false;
      stopGlide();
      ring.play(false, craftSpot, quiet.matches);
      actions.release();
    }
    draw();
  }
  function resize() {
    const w = mount.clientWidth,
      h = mount.clientHeight;
    if (w < 1 || h < 1) return;
    const ratio = pictureDensity(1.75);
    screen.width = Math.round(w * ratio);
    screen.height = Math.round(h * ratio);
    screen.style.width = w + 'px';
    screen.style.height = h + 'px';
    c?.setTransform(ratio, 0, 0, ratio, 0, 0);
    const shift = panelShift(mount, targeting ? null : active ? 'ship' : selected ? 'body' : null);
    rig.resize(w, h, Math.min(w / 138, h / frameHeight), shift.x, shift.y);
    draw();
  }
  const input = (e: KeyboardEvent) => {
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === 'Escape') actions.cancel();
    else if (e.key === 'Enter' || e.key === ' ')
      actions.pick(targeting ? { x: rig.view.x, y: rig.view.z } : pick(rig.width / 2, rig.height / 2));
    else return;
    e.preventDefault();
    e.stopPropagation();
  };
  const detach = rig.attach(screen, changed, { select: (x, y) => actions.pick(pick(x, y)) });
  const watch = new ResizeObserver(resize);
  watch.observe(mount);
  resize();
  const interval = setInterval(() => {
    if (!document.hidden && (ships.some((s) => s.mission) ||
        (!quiet.matches && (course || sensor() || ships.some((s) => stations.get(s.id)?.place === 'orbit'))))) draw();
  }, 250);
  quiet.addEventListener('change',draw);
  screen.addEventListener('keydown', input);
  return {
    scene,
    rig,
    populate(b: GalaxyBody[], s: ShipView[], j: JunkFieldView[], d: DerelictView[], g: StargateView[]) {
      contacts = b;
      formation = stationLeaders(s);
      const reading = chartStations(s, new Set(b.map((body) => body.id)));
      ({ stations, held } = reading);
      ships = formation.ordered.filter((ship) => reading.drawn.includes(ship));
      scrap = j;
      wrecks = d;
      gates = g;
      draw();
    },
    invalidate: draw,
    transit: draw,
    nova: draw,
    scoop: draw,
    select(body: string | null, ship: string | undefined, aim: boolean, lock: boolean) {
      // Choosing a craft is not a press: only the same craft taken or left shows.
      const pressed = !!ship && ship === active && lock !== tracking;
      if (ship !== active) {
        ring.stop();
        stopGlide();
      }
      active = ship;
      selected = body;
      targeting = aim;
      tracking = lock;
      if (pressed) {
        stopGlide();
        if (lock && !quiet.matches) {
          glide = { x: rig.view.x, y: rig.view.z, since: performance.now() };
          animateGlide();
        }
        ring.play(lock, craftSpot, quiet.matches);
      }
      if (targeting && !document.querySelector('[aria-modal=true]')) screen.focus({ preventScroll: true });
      resize();
    },
    focus(point: { x: number; y: number }, contact?: string) {
      rig.focus(point.x, point.y);
      draw();
      const away = contact ? hiddenArc(plots, contact, rig) : undefined;
      if (!away) return;
      const at = rig.ground(away.x, away.y);
      rig.focus(at.x, at.z);
      draw();
    },
    key(name: string) {
      rig.key(name);
      changed();
    },
    zoom(value: number) {
      rig.set({ zoom: value });
      draw();
    },
    view(pose: PlanView) {
      rig.set(pose);
      draw();
    },
    plan(next: PlannedCourse | null) {
      course = next;
      draw();
    },
    /** This display draws no globes. The sheet shows its own symbol. */
    portrait: (_body: GalaxyBody, _canvas: HTMLCanvasElement) => false,
    /** @spec docs/BACKLOG.md#O1-75 | docs/DESIGN_SYSTEM_APP.md §14.96 */
    wreckPortrait: (_field: unknown, _canvas: HTMLCanvasElement) => false,
    dispose() {
      detach();
      stopGlide();
      ring.dispose();
      watch.disconnect();
      clearInterval(interval);
      quiet.removeEventListener('change',draw);
      screen.removeEventListener('keydown', input);
      screen.remove();
    },
  };
}
