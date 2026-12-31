/** @spec docs/BACKLOG.md#O1-92 | docs/MOVEMENTS.md §§H01–H13 | docs/ANIMATION.md §32 | docs/DAT.md §14.221 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.143, 14.144, 14.190, 14.232 | docs/MANUAL_PLAN.md §10.210 | docs/AUDIO_PLAN.md §21 */
/** @spec docs/BACKLOG.md#O1-99 | docs/DESIGN_SYSTEM.md §§7, 9 | docs/DESIGN_SYSTEM_APP.md §§14.145, 14.151 | docs/ANIMATION.md §20 | docs/DAT.md §14.146 */
/** @spec docs/BACKLOG.md#O4-22 | docs/COMBAT.md §25 | docs/DAT.md §14.91 | docs/DESIGN_SYSTEM_APP.md §14.107 */
/** @spec docs/BACKLOG.md#O4-15 | docs/COMBAT.md §26 | docs/ANIMATION.md §13 | docs/DESIGN_SYSTEM_APP.md §14.75 | docs/MANUAL_PLAN.md §10.54 | docs/DAT.md §14.55 */
/** @spec docs/BACKLOG.md#O4-13 | docs/COMBAT.md §24 | docs/ANIMATION.md §11 | docs/DAT.md §14.53 | docs/DESIGN_SYSTEM_APP.md §14.73 | docs/MANUAL_PLAN.md §10.52 */
/** @spec docs/BACKLOG.md#O4-11 | docs/COMBAT.md §22 | docs/ANIMATION.md §10 | docs/ASSET_PIPELINE.md §10.5 | docs/DESIGN_SYSTEM_APP.md §14.71 | docs/DAT.md §14.50 | docs/MANUAL_PLAN.md §10.50 */
/** @spec docs/BACKLOG.md#O4-3 | docs/BACKLOG.md#O4-4 | docs/COMBAT.md §§12–13 | docs/SCHEMA.md §089 | docs/DAT.md §§14.34–14.35 | docs/DESIGN_SYSTEM_APP.md §§14.58–14.59 | docs/MANUAL_PLAN.md §§10.35–10.36 */
import {
  unitStats,
  type CombatBoard,
  type CombatWatch,
  type CombatShip,
  type ShipContact,
  type CombatReport,
  type CombatSilhouette,
} from '@atg/shared';
import { contactModel, replayEncounter, surfaceFigure } from '../encounter';
import type { ScopeActor } from './FleetScope';
import type { StageShot } from './fleetStage';
import type { english } from '../copy';

export type Entry = ScopeActor & { hp?: number; max?: number; kind: string };
type Text = typeof english;

/** Build the opposing list from this recipient's contacts only. A receipt
 * cannot reconstitute a lost contact or supply an undisclosed manifest. */
export function rosters(battle: CombatWatch, board: CombatBoard, labels: Text, fr: boolean) {
  const own: Entry[] = [],
    opposing: Entry[] = [];
  function ship(h: CombatShip | ShipContact, wing: -1 | 1, tag: string): Entry {
    const info = 'stats' in h ? h : h.manifest;
    return {
      id: h.id,
      wing,
      title: h.name,
      tag,
      kind: labels.format.hull(h),
      hp: info?.hp,
      max: info?.maxHp,
      model: contactModel(h),
    };
  }
  for (const id of battle.ships) {
    const h = board.ships.find((s) => s.id === id);
    if (h) own.push(ship(h, -1, 'A' + (own.length + 1)));
  }
  const map = battle.world?.terrain?.plan;
  // Same sorted numbering as the markers on the surface, even when a
  // fighter, an inactive emplacement or an allied post precedes this one.
  const posts =
    map?.kind === 'local' ? map.perimeter.map((p) => p.id).sort() : battle.ground.map((g) => g.id);
  for (const [i, gun] of battle.ground.entries()) {
    const number = posts.indexOf(gun.id);
    own.push({
      id: gun.id,
      wing: -1,
      title: labels.unitNames[gun.key],
      tag: 'G' + ((number < 0 ? i : number) + 1),
      kind: labels.format.selectedUnit(gun.key, gun.level),
      hp: gun.hp,
      max: unitStats(gun.key, gun.level).hp,
      figure: { kind: 'unit', status: 'installed', level: gun.level, key: gun.key, powered: true },
    });
  }
  for (const id of battle.contacts) {
    const h = board.contacts.find((s) => s.id === id);
    if (h) opposing.push(ship(h, 1, 'B' + (opposing.length + 1)));
  }
  const firingAtSite =
    (battle.side === 'attack' && battle.mode === 'raid') ||
    (battle.side === 'defense' && battle.mode === 'screen');
  if (battle.world && firingAtSite) {
    const info = board.targets.find((t) => t.id === battle.world?.id);
    opposing.push({
      id: 'surface',
      wing: 1,
      title: battle.world.name,
      tag: 'G',
      kind: info?.buildings?.length
        ? fr
          ? 'Site observé'
          : 'Surveyed site'
        : fr
          ? 'Défense au sol'
          : 'Surface defense',
      figure: surfaceFigure(info, board.timeScale),
    });
  }
  return { own, opposing };
}

export function shownRows(all: Entry[], selected: string | null) {
  if (all.length <= 5) return all.slice();
  // Keep the planet and any ship the captain chose in the visible five.
  const priority = all.filter((u) => u.id === 'surface' || u.id === selected);
  const rest = all.filter((u) => !priority.includes(u)).slice(0, 5 - priority.length);
  return all.filter((u) => priority.includes(u) || rest.includes(u));
}

/** Give unnamed silhouettes a local, non-addressable token for this exact
 * exchange. Never associate two enemy hulls merely because names coincide. */
type LiveReplay = { battle: CombatWatch; own: Entry[]; opposing: Entry[] };

export function historicalShots(report: CombatReport, labels: Text, fr: boolean, live?: LiveReplay) {
  // A last-round display may reuse the site the viewer already sees.
  // Never look up a ship by name or join the archive to the current map.
  const same =
    live &&
    report.kind === 'round' &&
    report.incident === live.battle.id &&
    report.id === live.battle.last?.id &&
    report.round === live.battle.last.round;
  const approaches =
    live &&
    same &&
    ((live.battle.mode === 'raid' && live.battle.side === 'attack') ||
      (live.battle.mode === 'screen' && live.battle.side === 'defense'));
  const site =
    live && approaches && live.battle.world
      ? live.opposing.find(
          (e) =>
            e.id === 'surface' &&
            // Without a survey the site is a marked area, and still the same one.
            (e.figure?.kind !== 'planet' || e.figure.site.id === live.battle.world?.id),
        )
      : undefined;
  let seenSite = false;

  const units: Entry[] = [],
    lost: string[] = [],
    shots: StageShot[] = [];
  const place = (
    shape: CombatSilhouette,
    name: string,
    figure: Entry['figure'],
    key: string,
    destroyed: boolean,
  ) => {
    // Each observed shot remains distinct. Only the surface geometry is shared.
    if (site && (shape.kind === 'screen' || shape.kind === 'structure')) {
      seenSite = true;
      return site.id;
    }
    const mine = (shape.kind === 'ship' || shape.kind === 'unit') && shape.ownId;
    const id = mine || key;
    if (!units.some((a) => a.id === id)) {
      const wing = mine || key.startsWith('film/-') ? -1 : 1;
      const slot = 1 + units.filter((u) => u.wing === wing).length;
      const ownTag = mine && same ? live?.own.find((u) => u.id === mine)?.tag : undefined;
      const title =
        shape.kind === 'unit'
          ? labels.unitNames[shape.key]
          : shape.kind === 'screen'
            ? fr
              ? 'Écran de défense'
              : 'Defense screen'
            : shape.kind === 'structure'
              ? fr
                ? 'Structure'
                : 'Structure'
              : name;
      units.push({
        id,
        wing,
        title,
        tag: ownTag || (wing < 0 ? 'A' : 'B') + slot,
        figure,
        kind: fr ? 'Impact observé' : 'Recorded impact',
      });
    }
    if (destroyed && !lost.includes(id)) lost.push(id);
    return id;
  };
  report.hits.forEach((hit, i) => {
    const view = replayEncounter(report, i);
    if (!hit.replay || !view?.right) return;
    const { from, to, sourceLost, targetLost } = hit.replay;
    // Report-local numbers are never used for a command or linked across turns.
    const sourceKey = hit.marks ? 'film/' + hit.marks[0] : 'source/' + i;
    const targetKey = hit.marks ? 'film/' + hit.marks[1] : 'target/' + i;
    const start = place(from, hit.source, view.left.figure, sourceKey, sourceLost);
    const end = place(to, hit.target, view.right.figure, targetKey, targetLost);
    shots.push({ from: start, to: end, afterMs: 0, lethal: targetLost && end !== site?.id });
  });
  if (seenSite && site) units.push(site);
  return { units, lost, shots };
}
