/** @spec docs/BACKLOG.md#O1-32 | docs/GAME_BOOK.md §17 | docs/DESIGN_SYSTEM_APP.md §14.44 | docs/MANUAL_PLAN.md §10.23 | docs/OPTIONAL_SERVICES.md §7.4 | docs/ASSET_PIPELINE.md §10 */
/** @spec docs/BACKLOG.md#O5-6d | docs/OPTIONAL_SERVICES.md §3/4/7.4 | docs/GAME_BOOK.md §9/14/16 | docs/DESIGN_GUIDE.md §6/14 | docs/SCHEMA.md §082 | docs/DAT.md §14.23 | docs/EXCHANGE.md §3–5 | docs/DESIGN_SYSTEM_APP.md §14.43 | docs/MANUAL_PLAN.md §10.22 */
import { useEffect, useRef, useState, lazy, Suspense } from 'react';
import { exhibit } from './inspectionOrbit';
import './inspectionTable.css';
const InspectionTable = lazy(async () => ({
  default: (await import('./InspectionTable')).InspectionTable,
}));
import { Box3, Group, Vector3 } from 'three';
import { HULLS, type NpcRole } from '@atg/shared';
import { displayInstrument } from '../scenes/three/panelHardware';
import { disposeTree } from '../scenes/three/atelier';
import { filmLoop } from '../components/filmLoop';
import { CrewPortrait } from '../components/CrewPortrait';
import { makeServiceTrack } from './serviceTrack';
import { makeVesselBed } from './vesselBed';
import { makeDutyPin } from './dutyPin';
import { PersonnelPass } from './PersonnelPass';
import { VehicleReadout } from './VehicleReadout';
import { SealClocks } from './SealClocks';
import type { Lang } from './CustodyCounter';
import { cause, type MobileCard } from './useCustody';

const ranks = ['common', 'uncommon', 'rare', 'epic', 'legendary'];
const french: Record<string, string> = {
  common: 'Ordinaire',
  uncommon: 'Inhabituel',
  rare: 'Rare',
  epic: 'Épique',
  legendary: 'Légendaire',
  pilot: 'Pilote',
  scientist: 'Scientifique',
  engineer: 'Ingénieur',
  merchant: 'Marchand',
  diplomat: 'Diplomate',
  soldier: 'Soldat',
  forged: 'Forgés',
  vess: 'Vess',
  human: 'Humains',
  cargo: 'Cargo',
  combat: 'Combat',
  civil: 'Transport civil',
  tank_ground: 'Char terrestre',
  tank_antiair: 'Char antiaérien',
  tank_combined: 'Char polyvalent',
  turret_light: 'Tourelle légère',
  turret_heavy: 'Tourelle lourde',
  cannon: 'Canon',
};
const text = (k: string, lang: Lang) =>
  lang === 'fr' && Object.hasOwn(french, k)
    ? french[k]!
    : k.charAt(0).toUpperCase() + k.slice(1).replaceAll('_', ' ');

function DutyBadge({ unit, grade }: { unit: MobileCard; grade: number }) {
  const screen = useRef<HTMLCanvasElement>(null);
  const person = unit.person!,
    phase = unit.receipt?.phase ?? (unit.blocked ? 'blocked' : 'available');
  useEffect(() => {
    const el = screen.current;
    if (!el) return;
    const badge = makeDutyPin(person.role as NpcRole, grade, person.people);
    const display = displayInstrument(el);
    badge.root.scale.setScalar(0.91);
    const stop = filmLoop((seconds, reduced) => {
      badge.setPose(seconds, phase, reduced);
      el.hidden = !display.draw(badge.root);
    }, 1000 / 16);
    return () => {
      stop();
      badge.dispose();
      display.unmount();
    };
  }, [person.role, person.people, grade, phase]);
  return <canvas aria-hidden="true" className="cr-pin" ref={screen} />;
}

function VehicleModel({
  unit,
  now,
  lang,
  serialCode,
}: {
  unit: MobileCard;
  now: number;
  lang: Lang;
  serialCode: string;
}) {
  const [watch, open] = useState(false);
  const name = unit.kind === 'ship' ? unit.label : text(unit.key, lang) + ' · L' + unit.vehicle!.level;
  const inspect = lang === 'fr' ? 'Inspecter' : 'Inspect';
  const still =
    '/generated/models/' +
    (unit.kind === 'unit' ? 'unit-' + unit.key + '-' + unit.vehicle!.level : 'hull-' + unit.key) +
    '.webp';
  const screen = useRef<HTMLCanvasElement>(null);
  const r = unit.receipt,
    v = unit.vehicle!;
  const phase = r?.phase ?? 'available';
  const elapsed = useRef(0);
  elapsed.current = r
    ? Math.max(0, Math.min(1, (now - r.orderedMs) / Math.max(1, r.dueMs - r.orderedMs)))
    : 0;
  const appearance = JSON.stringify([v.accessories, v.upgrades, v.level]);
  useEffect(() => {
    const el = screen.current;
    if (!el) return;
    const seed = parseInt(unit.id.slice(0, 6), 16) || 19;
    const { body, size } = exhibit(unit);
    const machine = unit.kind === 'unit';
    if (machine) body.position.y = size.y * 0.5;
    const table = machine
      ? makeServiceTrack(2, seed)
      : makeVesselBed(Math.max(1, size.x), Math.max(1, size.z, size.y * 2), seed);
    const room = new Group();
    room.add(body, table.root);
    const root = new Group();
    root.add(room);
    const view = new Vector3(3.2, 3.8, 5.6);
    root.lookAt(view);
    root.quaternion.invert();
    if ('pose' in table) table.pose('packing', 0, 0, true);
    else table.animate(0, 0, 'packing', true);
    const extent = new Box3().setFromObject(room, true).getSize(new Vector3());
    const scale = 2.29 / Math.max(1, extent.x, extent.z, extent.y);
    root.scale.setScalar(scale);
    // The full-size projector shows the free model. In miniature, keep
    // the gantry but bring it close enough to expose the plating.
    if (!machine) root.scale.multiplyScalar(1.12);
    if (machine) root.position.y = -Math.min(0.4, scale * size.y * 0.38);
    const display = displayInstrument(el);
    const stop = filmLoop((seconds, reduced) => {
      if (el.parentElement?.parentElement?.ariaExpanded === 'true') return;
      if ('animate' in table) table.animate(seconds, elapsed.current, phase, reduced);
      else
        table.pose(
          phase === 'available' ? 'ready' : phase,
          phase === 'packing' ? elapsed.current : 1,
          seconds,
          reduced,
        );
      room.rotation.y = reduced ? -0.26 : -0.26 + seconds * 0.14;
      el.hidden = !display.draw(root);
    }, 1000 / 18);
    return () => {
      stop();
      table.dispose();
      disposeTree(body);
      display.unmount();
    };
  }, [unit.id, appearance, unit.key, unit.kind, phase]);
  return (
    <div className="oi-thumb">
      <button
        type="button"
        className="oi-trigger"
        aria-label={inspect + ' ' + name}
        aria-haspopup="dialog"
        aria-expanded={watch}
        onClick={() => open(true)}
      >
        <span className="magazine-port cr-model" aria-hidden="true">
          <canvas ref={screen} />
          <img src={still} alt="" />
        </span>
        <span className="oi-open">{inspect}</span>
      </button>
      {watch && (
        <Suspense fallback={<span role="status">{lang === 'fr' ? 'Ouverture…' : 'Opening…'}</span>}>
          <InspectionTable
            unit={unit}
            name={name}
            selected={serialCode}
            now={now}
            lang={lang}
            still={still}
            close={() => open(false)}
          />
        </Suspense>
      )}
    </div>
  );
}

export function ReserveStage({
  serialCode,
  unit,
  lang,
  now,
  scale,
}: {
  serialCode: string;
  unit: MobileCard;
  lang: Lang;
  now: number;
  scale: number;
}) {
  const fr = lang === 'fr';
  const { person: p, vehicle: v, receipt: r } = unit;
  const blocked = unit.blocked ? cause[lang][unit.blocked] : undefined;
  const grade = p ? Math.max(1, 1 + ranks.indexOf(p.rarity)) : 1;
  const hull = HULLS[unit.key as keyof typeof HULLS];
  return (
    <section className="cr-subject" aria-label={fr ? 'Inspection' : 'Inspection'}>
      {p && (
        <div className="cr-person">
          <DutyBadge unit={unit} grade={grade} />
          <PersonnelPass
            subject={{
              id: unit.id,
              displayName: text(p.role, lang) + ' · ' + serialCode,
              owner: true,
              species: p.people,
              level: grade,
              grade: text(p.rarity, lang),
              role: text(p.role, lang),
              location: fr ? 'Réserve personnelle' : 'Personal reserve',
              condition: r?.phase ?? 'free',
              availabilityReason: blocked,
              bindingExpiresAt: p.until ?? undefined,
              portrait: <CrewPortrait {...p} size={83} />,
            }}
            lang={lang}
            nowMs={now}
            headingLevel={4}
          />
        </div>
      )}
      {v && (
        <div className="magazine-stage cr-stage">
          <VehicleModel serialCode={serialCode} key={unit.id} unit={unit} now={now} lang={lang} />
          <VehicleReadout
            lang={lang}
            {...v}
            name={unit.kind === 'ship' ? unit.label : text(unit.key, lang)}
            size={v.size.toUpperCase()}
            role={
              unit.kind === 'ship'
                ? text(hull.category, lang)
                : (fr ? 'Unité au sol' : 'Ground unit') + ' · L' + v.level
            }
            berth={
              v.berth ? { ...v.berth, name: (fr ? 'Entrepôt ' : 'Warehouse ') + unit.warehouseTile } : null
            }
            equipment={v.equipment.map((k) => text(k, lang))}
            restrictions={blocked ? [blocked] : []}
            compact
          />
        </div>
      )}
      {r && (
        <SealClocks
          lang={lang}
          nowMs={now}
          startMs={r.orderedMs}
          endMs={r.dueMs}
          unlockMs={r.unlockMs}
          scale={scale}
          phase={r.phase}
        />
      )}
    </section>
  );
}
