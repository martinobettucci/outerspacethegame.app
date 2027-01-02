/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.243 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.115, 14.237, 14.246 | docs/ANIMATION.md §43 | docs/MANUAL_PLAN.md §10.220 | docs/AUDIO_PLAN.md §13 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.244 | docs/DESIGN_SYSTEM_APP.md §14.247 | docs/ANIMATION.md §44 | docs/MANUAL_PLAN.md §10.221 */
/** @spec docs/BACKLOG.md#O1-122 | docs/DAT.md §14.238 | docs/DESIGN_SYSTEM_APP.md §§14.206, 14.237 | docs/ANIMATION.md §41 */
/** @spec docs/BACKLOG.md#O1-122 | docs/DAT.md §14.239 | docs/DESIGN_SYSTEM_APP.md §§14.210, 14.237 | docs/DESIGN_SYSTEM.md §§7, 9 | docs/MANUAL_PLAN.md §10.188 */
/** @spec docs/BACKLOG.md#O1-122 | docs/DAT.md §14.234 | docs/DESIGN_SYSTEM_APP.md §14.237 */
/** @spec docs/BACKLOG.md#O1-122 | docs/DAT.md §14.237 | docs/DESIGN_SYSTEM_APP.md §14.237 */
/** @spec docs/BACKLOG.md#O5-51 | docs/DAT.md §14.229 | docs/DESIGN_SYSTEM_APP.md §14.240 | docs/MANUAL_PLAN.md §10.215 */
/** @spec docs/BACKLOG.md#O1-123 | docs/DAT.md §14.227 | docs/DESIGN_SYSTEM_APP.md §14.238 | docs/MANUAL_PLAN.md §10.214 */
/** @spec docs/BACKLOG.md#O1-122 | docs/DAT.md §14.232 | docs/DESIGN_SYSTEM_APP.md §14.237 */
/** @spec docs/BACKLOG.md#O1-122 | docs/DAT.md §14.233 | docs/DESIGN_SYSTEM_APP.md §§14.181, 14.237 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.218 | docs/DESIGN_SYSTEM_APP.md §14.229 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.223 | docs/DESIGN_SYSTEM_APP.md §14.234 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.219 | docs/DESIGN_SYSTEM_APP.md §14.230 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.220 | docs/DESIGN_SYSTEM_APP.md §14.231 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.211 | docs/DESIGN_SYSTEM_APP.md §14.222 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.212 | docs/DESIGN_SYSTEM_APP.md §14.223 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.213 | docs/DESIGN_SYSTEM_APP.md §14.224 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.214 | docs/DESIGN_SYSTEM_APP.md §14.225 */
/** @spec docs/BACKLOG.md#O1-122 | docs/DAT.md §14.235 | docs/DESIGN_SYSTEM_APP.md §14.237 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.204 | docs/DESIGN_SYSTEM_APP.md §14.212 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.200 | docs/DESIGN_SYSTEM_APP.md §14.206 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.199 | docs/DESIGN_SYSTEM_APP.md §14.205 */
/** @spec docs/BACKLOG.md#O1-114 | docs/DESIGN_SYSTEM_APP.md §14.202 | docs/MANUAL_PLAN.md §10.180 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.201 | docs/DESIGN_SYSTEM_APP.md §14.207 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.197 | docs/DESIGN_SYSTEM_APP.md §14.203 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.196 | docs/DESIGN_SYSTEM_APP.md §14.201 | docs/MANUAL_PLAN.md §10.179 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.187 | docs/DESIGN_SYSTEM_APP.md §14.187 | docs/MANUAL_PLAN.md §10.166 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.181 | docs/DESIGN_SYSTEM_APP.md §14.181 | docs/MANUAL_PLAN.md §10.158 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.96 | docs/DESIGN_SYSTEM_APP.md §14.115 */
/** @spec docs/BACKLOG.md#O2-51 | docs/DESIGN_GUIDE.md §4.3 | docs/DAT.md §14.155 */
/** @spec docs/BACKLOG.md#O1-74 | docs/DAT.md §14.110 | docs/DESIGN_SYSTEM_APP.md §14.128 */
/** @spec docs/BACKLOG.md#O1-58 | docs/BACKLOG.md#O1-76 | docs/GAME_BOOK.md §§9, 14 | docs/BACKLOG.md#O1-78 | docs/AUDIO_PLAN.md §13 | docs/DAT.md §14.96 | docs/DESIGN_SYSTEM.md §§7, 9 | docs/DESIGN_SYSTEM_APP.md §14.115 | docs/MANUAL_PLAN.md §10.94 */
import { Fragment, Suspense, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import {
  Anchor, ArrowLeft, Boxes, ChevronDown, ChevronLeft, ChevronRight, ChevronUp, FileText, Focus, Minus, PackageOpen, PanelRightClose, PanelRightOpen, Plus, Rocket, Tractor,
  Armchair, Baby, BedDouble, ChevronsUp, Gauge, Scale, Cylinder, Waypoints, UsersRound, Warehouse, type LucideIcon,
  Wrench,
  Flame, Pickaxe, UtensilsCrossed,
  Gem, Recycle,
  Stethoscope,
  Gavel, Store,
  Orbit,
  Radar,
  BookOpen,
  Satellite,
  Hammer, Shield, HeartPulse, UserRound, ClipboardList, CircuitBoard,
} from 'lucide-react';
import type { ExchangeBoard, CombatBoard, FreightDeck, ResourceId } from '@atg/shared';
import type { PlanetBuilding, PlanetDetail, ShipView } from '../api';
import { useDefenseFeed } from '../combat/useDefense';
import { gameNow } from '../hooks/devClock';
import { watchGameClock } from '../hooks/useGameClock';
import { siteName } from '../i18n/genericMine';
import { StockMonitor } from '../components/InventoryVisuals';
import { CrewPortrait } from '../components/CrewPortrait';
import { characterName, postEffect, postWords } from '../i18n/buildingPosts';
import { BUILDING_POSTS } from '@atg/shared';
import { Analog } from '../components/Hardware';
import { levelMark } from '../i18n/catalogue';
import { resourceName } from '../i18n/terms';
import { interiorLabels } from '../i18n/interiorLabels';
import { useLanguage } from '../i18n/session';
import type { ColonyCraft } from '../scenes/colonyCraft';
import type { Pin, RoomStage, StagePose } from '../scenes/three/sideview/stage';
import { latestSky, watchSky } from '../scenes/three/sky/skyClock';
import { roomPlan, type CareRoom, type Desk, type HomePlace, type RoomKey, type RoomObject, type RoomState } from './roomPlan';
import { foundryStep } from './foundry';
import { worksNow } from '../scenes/three/works/progress';
import { skyOf, skyStep } from './homes';
import { partsOf, partsStep } from './obs';
import { loadScene } from './scene';
import { isSite, sitePlan, siteStep } from './site';
import { outsideOf, outsideStep } from './telescope';
import { useSkyTable } from './useSkyTable';
import { objectName, roomLine, settleSigns, signText } from './signs';
import type { SiteReading } from '../scenes/three/worksite/site';
import type { useInterior } from './useInterior';
import { mineWords } from '../i18n/genericMine';
import { roomAudible, useRoomSound } from './useRoomSound';
import '../styles/interior.css';
import { routeValue } from '../i18n/issuedNames';
import { FoldingConsole } from '../components/FoldingConsole';

const deskIcons: Record<Desk, LucideIcon> = { landing: Anchor, press: FileText, shift: UsersRound, store: Warehouse, scale: Scale, level: ChevronsUp, recipe: Waypoints, pace: Gauge,
  seam: Pickaxe, well: Waypoints, winder: Gauge, flow: Gauge,
  control: Gauge, line: UtensilsCrossed, add: Plus,
  column: Waypoints, bench: Wrench,
  banks: Waypoints,
  reactor: Waypoints,
  furnace: Waypoints, burner: Flame,
  spires: Gem, beams: Gauge,
  forged: BedDouble, recycle: Recycle,
  slot: Store, pool: Waypoints,
  probes: Radar,
  works: ClipboardList, post: UserRound, garrison: Shield, integrity: HeartPulse,
  power: Gauge, guard: Wrench, stand: Hammer,
  engine: Waypoints, slip: Hammer };
const placeIcons: Record<HomePlace, LucideIcon> = { homes: BedDouble, circle: UsersRound, children: Baby, seniors: Armchair };
const careIcons: Record<CareRoom, LucideIcon> = { seats: Armchair, consult: Stethoscope, ward: BedDouble };
function SignIcon({ o }: { o: RoomObject }) {
  const Icon = o.kind === 'desk' ? deskIcons[o.desk]
    : o.kind === 'pattern' ? (o.item === 'salvo_router' ? CircuitBoard : Wrench)
    : o.kind === 'line' ? deskIcons.line
    : o.kind === 'free' ? deskIcons.add
    : o.kind === 'bench' || o.kind === 'workbench' ? deskIcons.bench
    : o.kind === 'couch' ? (o.job === 'apart' ? deskIcons.recycle : deskIcons.forged)
    : o.kind === 'care' ? careIcons[o.place]
    : o.kind === 'counter' ? (o.of.kind === 'sale' ? Gavel : o.of.kind === 'pool' ? deskIcons.pool : deskIcons.slot)
    : o.kind === 'table' ? Orbit
    : o.kind === 'guidance' ? Radar
    : o.kind === 'study' ? BookOpen
    : o.kind === 'cradle' ? Orbit
    : o.kind === 'starts' ? deskIcons.probes
    : o.kind === 'probe' || o.kind === 'rack' ? Satellite
    : o.kind === 'slip' ? (o.hull ? Rocket : deskIcons.slip)
    : o.kind === 'place' ? placeIcons[o.place]
    : o.kind === 'berth' ? (o.hull ? Rocket : Anchor)
    : o.kind === 'bulk' ? Cylinder
    : o.kind === 'arrivals' ? PackageOpen
    : o.kind === 'bank' && o.size !== 'items' ? Tractor : Boxes;
  return <Icon size={13} aria-hidden />;
}
/** Camera keys of the room. The same commands as on its canvas. */
const moves = [['left', 'ArrowLeft', ChevronLeft], ['up', 'ArrowUp', ChevronUp], ['home', 'Home', Focus], ['down', 'ArrowDown', ChevronDown], ['right', 'ArrowRight', ChevronRight]] as const;
const SIGN = { height: 24, top: 74 };
const signWidth = (text: string) => (text ? 32 + text.length * 7.4 : 30);

export function InteriorView({ building, planet, craft, gear, room, site, command, people, sales, chart, viewer, defend, study }: {
  building: PlanetBuilding;
  planet: PlanetDetail;
  craft: ColonyCraft | null;
  gear: RoomState['gear'];
  room: ReturnType<typeof useInterior>;
  /** How the building works now, for its sound. */
  site: SiteReading;
  /** Opens the command post of one hull. */
  command: (ship: ShipView) => void;
  /** Opens the statistics of the world on its people. */
  people: () => void;
  /** Opens the sales and auctions of this world. */
  sales: () => void;
  /** Opens the galaxy chart on this world. */
  chart: () => void;
  /** The captain who looks: the chart is read for them. */
  viewer?: string;
  /** Opens the defence console on the garrisons of this world. */
  defend: () => void;
  /** Opens the technologies of this world. */
  study: () => void;
}) {
  const lang = useLanguage(), t = interiorLabels[lang];
  // The first works of a building: nothing that a finished room reads exists yet.
  const works = isSite(building), of = works ? null : building.key;
  // The same private reading as the reserve window. Only the owner receives it.
  const feed = useDefenseFeed<FreightDeck>(
    of === 'warehouse' ? '/planets/' + planet.id + '/vehicles' : null, 0, 4000,
  );
  // The board that the panel of a market leads to, read by the same owner.
  const board = useDefenseFeed<ExchangeBoard>(of === 'market' ? '/exchange?bodyId=' + planet.id : null, 0, 4000);
  const market = board.value?.selected ?? null;
  const vehicles = feed.value?.vehicles ?? null, unread = !!(feed.error ?? board.error);
  // What the defence console already reads, for the guidance table of a station.
  const watch = useDefenseFeed<CombatBoard>(of === 'obs_station' ? '/combat' : null, 0, 4500);
  // The homes live by the hour of their world, in steps that an eye would notice.
  // A place in the open shows the light of the hour and what falls.
  const open = works || of === 'telescope' || of === 'shipyard' || of === 'weapon_foundry' || of === 'lab' || building.key === 'waterworks' || of === 'farm' || of === 'clinic' || of === 'market' || building.key === 'crystal_extractor' || building.key === 'refinery' || building.key === 'fuelcell_plant';
  const watched = open || of === 'residential' || of === 'obs_station' || of === 'research_center' || of === 'probe_pad';
  const readSky = () => { const now = watched ? latestSky(planet.id) : undefined; return open ? outsideStep(now) : now ? skyStep(now.hour, now.sun.height) : ''; };
  // So does what falls outside the dome of a station and the windows of a research center.
  const readAir = () => partsStep(of === 'obs_station' || of === 'research_center' || of === 'probe_pad' ? latestSky(planet.id)?.parts ?? [] : []);
  const air = useSyncExternalStore(watchSky, readAir, readAir);
  const seen = useSyncExternalStore(watchSky, readSky, readSky);
  // A change of azimuth or wind can leave the light and the fall exactly the same.
  const readField = () => of === 'solar_field' ? latestSky(planet.id) : undefined;
  const solarSky = useSyncExternalStore(watchSky, readField, readField);
  const reading = useSkyTable(of === 'telescope' && building.status === 'active' && building.workforce > 0 ? viewer ?? null : null, lang);
  // The works move on between two readings of the server, in steps that an eye would notice.
  const readStep = () => works ? siteStep(building, planet, gameNow())
    : of === 'weapon_foundry' ? foundryStep(building.id, planet, gameNow()) : '';
  const step = useSyncExternalStore(watchGameClock, readStep, readStep);
  const plan = useMemo(
    () => works ? sitePlan({ building, planet, outside: outsideOf(seen) }, step) : roomPlan({ building,
      planet: of === 'weapon_foundry' ? { ...planet, serverNowMs: worksNow(planet, gameNow()) } : planet, solarSky, craft, gear, vehicles, market, unread, load: site.load, ...(open ? { outside: outsideOf(seen), chart: of === 'telescope' ? reading : undefined } : { sky: seen ? { ...skyOf(seen)!, parts: partsOf(air) } : undefined }), board: watch.value }),
    [building, planet, solarSky, craft, gear, vehicles, market, unread, site.load, seen, reading, air, watch.value, works, step],
  );
  const ear = useRoomSound(site, roomAudible(plan) && !plan.site?.stop);
  const mount = useRef<HTMLDivElement>(null), back = useRef<HTMLButtonElement>(null);
  const live = useRef<RoomStage | null>(null);
  const [view, setView] = useState<{ pins: Pin[]; pose: StagePose } | null>(null);
  const [aimed, aim] = useState<string | null>(null);
  const [error, setError] = useState(false), [cycle, restart] = useState(0), [walls, setWalls] = useState(false);
  const [good, inspect] = useState<ResourceId | null>(null);
  const act = (id: string) => {
    const action = plan.objects.find((o) => o.id === id)?.action;
    if (action?.open === 'ship') command(action.ship);
    else if (action?.open === 'stock') inspect(action.resource);
    else if (action?.open === 'people') people();
    else if (action?.open === 'sales') sales();
    else if (action?.open === 'chart') chart();
    else if (action?.open === 'defense') defend();
    else if (action?.open === 'tech') study();
    else if (action) room.order(action.desk, action.item, action.vehicle);
  };
  const keys = useRef<HTMLDivElement>(null), plate = useRef<HTMLElement>(null);
  const latest = useRef({ plan, act, leave: room.leave, folded: room.folded });
  latest.current = { plan, act, leave: room.leave, folded: room.folded };

  // The scene and its models come with the first visit only, never with the
  // colony. If they do not come, the list of the objects takes their place.
  useEffect(() => {
    const host = mount.current;
    if (!host) return;
    let left = false;
    setWalls(false);
    const fail = (e: unknown) => {
      if (left) return;
      console.warn('Unable to open the interior scene', e);
      live.current?.dispose();
      live.current = null;
      setView(null);
      setError(true);
    };
    void (async () => {
      const { openStage } = await loadScene(() => import('../scenes/three/sideview/stage'),
        (address) => import(/* @vite-ignore */ address) as Promise<typeof import('../scenes/three/sideview/stage')>);
      if (left) return;
      const stage = openStage(host, latest.current.plan, {
        select: (id) => latest.current.act(id),
        hover: aim,
        walls: () => setWalls(true),
        view: (pins, pose) => setView({ pins, pose }),
        corner: () => (latest.current.folded ? keys.current?.offsetWidth ?? 0 : 0),
        hear: (heard, shot, size, dt) => ear.current?.hear(heard, shot, size, dt),
        lost: (cause) => fail(cause ?? new Error('Graphics context lost')),
      });
      live.current = stage;
      await stage.ready;
    })().catch(fail);
    return () => {
      left = true;
      live.current?.dispose();
      live.current = null;
      ear.current?.rest();
    };
    // One stage for the whole visit: a change of level, crew or state is taken in by the stage,
    // which keeps its picture until the next room is ready.
  }, [cycle, building.id]);
  useEffect(() => live.current?.reconcile(plan), [plan]);
  // The camera keys appear with the first picture, and the panel comes and goes.
  useEffect(() => live.current?.fit(), [!!view, room.folded]);
  const separator = plan.mine?.look === 'generic';
  const name = separator ? mineWords[lang].name : works ? t.site(siteName(lang, building)) : t.inside[building.key as RoomKey];
  useEffect(() => {
    mount.current?.querySelector('canvas')?.setAttribute('aria-label', t.canvas(name, !works));
  }, [t, name, works, !!view]);
  useEffect(() => {
    back.current?.focus({ preventScroll: true });
    // On the document, before the panel, whose own Escape would close it.
    const escape = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.defaultPrevented || document.querySelector('[aria-modal=true]')) return;
      e.preventDefault();
      latest.current.leave();
    };
    document.addEventListener('keydown', escape);
    return () => document.removeEventListener('keydown', escape);
  }, []);

  const width = mount.current?.clientWidth ?? 0, height = mount.current?.clientHeight ?? 0;
  const pins = new Map((view?.pins ?? []).map((p) => [p.id, p]));
  const inFrame = (p: Pin) => p.x > 0 && p.x < width && p.y > 0 && p.y < height;
  // The keeper and the shared reading can make the depot plate wrap.
  // Leave the full reach of each key below it and outside the camera.
  const inPlate = works || plan.key === 'depot' || plan.key === 'waterworks' || plan.key === 'residential'
    || plan.key === 'mine' || plan.key === 'farm'
    || plan.key === 'refinery' || plan.key === 'smelter'
    || plan.key === 'crystal_extractor' || plan.key === 'fuelcell_plant'
    || plan.key === 'workshop'
    || plan.key === 'clinic'
    || plan.key === 'market'
    || plan.key === 'lab'
    || plan.key === 'solar_field'
    || plan.key === 'telescope'
    || plan.key === 'obs_station'
    || plan.key === 'research_center'
    || plan.key === 'probe_pad'
    || plan.key === 'shipyard' || plan.key === 'weapon_foundry';
  const top = inPlate ? (plate.current?.offsetHeight ?? 52) + 32 : SIGN.top;
  const corner = room.folded && inPlate && keys.current
    ? { x: width - keys.current.offsetWidth, y: height - keys.current.offsetHeight } : undefined;
  const settled = settleSigns(
    plan.objects.flatMap((o) => {
      const text = signText(o, lang), pin = pins.get(o.id);
      return text === null || !pin || !inFrame(pin) ? [] : [{ id: o.id, x: pin.x, y: pin.y - 20, width: signWidth(text) }];
    }),
    SIGN.height, top, width, corner, plan.solar ? { bottom: height } : undefined,
  );
  const target = plan.objects.find((o) => o.id === aimed), spot = target && (settled.get(target.id) ?? pins.get(target.id));
  const tagBottom = spot && (spot.y - 18 < top + 30 ? spot.y + 46 : spot.y - 18);
  const tagRight = corner && tagBottom && tagBottom > corner.y ? corner.x : width;
  const notes = ((!separator && building.holder) || plan.notes.length > 0) && <div className="room-notes">
    {!separator && building.holder && <div className="building-post__person">
      <CrewPortrait {...building.holder} size={40} />
      <span>
        <strong>{postWords[lang].held} · {characterName(building.holder.id)}</strong>
        {building.status !== 'active' ? postWords[lang].waiting : building.holder.supplied
          ? postEffect(lang, BUILDING_POSTS[building.key]!.effect, building.holder.bonus)
          : building.holder.people === 'forged' ? postWords[lang].asleep : postWords[lang].hungry}
      </span>
    </div>}
    {plan.notes.map((note) => <p key={note.say}>
      {note.say === 'overflow' ? <>
        {t.overflow(note.hulls.length + note.visitors)}{' '}
        {note.hulls.map((ship) => <button type="button" key={ship.id} onClick={() => command(ship)}>{ship.name}</button>)}
        {note.visitors > 0 && t.visitors(note.visitors)}
      </> : note.say === 'sale' ? t.sale(note.count) : note.say === 'beyond' ? t.beyond(note.vehicles, note.articles) : note.say === 'missing' ? t.missing(note.goods.map((r) => resourceName(lang, r)).join(', ')) : note.say === 'yardMissing' || note.say === 'foundryMissing' ? t[note.say](note.goods.map((r) => resourceName(lang, r)).join(', ')) : note.say === 'farmMissing' ? t.farmMissing(note.goods.map((r) => resourceName(lang, r)).join(', ')) : note.say === 'probeMissing' ? t.probeMissing(note.goods.map((r) => resourceName(lang, r)).join(', ')) : note.say === 'marketBare' ? t.marketBare(note.goods.map((r) => resourceName(lang, r)).join(', ')) : note.say === 'workshopMissing' ? t.workshopMissing(note.goods.map((r) => resourceName(lang, r)).join(', ')) : note.say === 'labMissing' ? t.labMissing(note.goods.map((r) => resourceName(lang, r)).join(', ')) : note.say === 'refineryMissing' || note.say === 'refinerySupply' || note.say === 'cellsMissing' ? t[note.say](note.goods.map((r) => resourceName(lang, r)).join(', ')) : note.say === 'smelterMissing' || note.say === 'smelterBurnMissing' ? t[note.say](note.goods.map((r) => resourceName(lang, r)).join(', ')) : note.say === 'siteMissing' ? t.siteMissing(note.goods.map((r) => resourceName(lang, r)).join(', ')) : note.say === 'short' ? t.short(note.goods.map((g) => t.vitals[g]).join(', ')) : t[note.say]}
    </p>)}
  </div>;
  const Fold = room.folded ? PanelRightOpen : PanelRightClose;
  const zoom = (value: number) => live.current?.zoom(value);
  return (
    <>
      <section className="room-view" data-room={of ?? 'site'} data-folded={room.folded}
        data-wait={!error && !view && !walls} aria-label={name}>
        <div className="room-canvas" ref={mount} data-testid="interior-canvas" hidden={error} />
        {!error && !view && <p className="room-loading" role="status"><span>{works ? (walls ? t.siteFilling : t.siteLoading) : walls ? t.filling : t.loading}</span></p>}
        <header ref={plate} className="room-plate">
          <button type="button" ref={back} className="room-key" aria-label={t.leave} onClick={room.leave}>
            <ArrowLeft size={16} aria-hidden /><span>{t.leave}</span>
          </button>
          <div>
            <h2>{name}</h2>
            {works ? <p role="status">{roomLine(plan, lang)}</p> : <p role={plan.foundry ? 'status' : undefined}>{levelMark(lang, plan.level)} · {roomLine(plan, lang)}</p>}
          </div>
          {inPlate && notes}
          <button type="button" className="room-key room-fold" aria-pressed={!room.folded}
            aria-label={room.folded ? t.unfold : t.fold} title={room.folded ? t.unfold : t.fold}
            onClick={() => room.fold(!room.folded)}>
            <Fold size={18} aria-hidden />
          </button>
        </header>
        {!inPlate && notes}
        {error ? <div className="room-list">
          <p role="alert">{works ? t.siteOffline : t.offline}</p>
          <button type="button" className="room-key" onClick={() => { setView(null); setError(false); restart((n) => n + 1); }}>{t.retry}</button>
          {!works && <ul aria-label={t.objects}>
            {plan.objects.map((o) => <li key={o.id}>
              <button type="button" className="room-key" onClick={() => act(o.id)}><SignIcon o={o} />{objectName(o, lang)}</button>
            </li>)}
          </ul>}
        </div> : !works && <div className="room-signs" role="group" aria-label={t.objects}>
          {plan.objects.map((o) => {
            const pin = pins.get(o.id), sign = settled.get(o.id), text = signText(o, lang);
            if (!pin) return <Fragment key={o.id} />;
            const label = objectName(o, lang), at = sign ?? pin;
            return <button type="button" key={o.id} className="room-sign" aria-label={label}
              data-shown={!!sign} data-taken={o.kind === 'berth' ? !!o.hull : undefined}
              style={{ left: at.x, top: at.y }}
              onFocus={(e) => { if (e.currentTarget.matches(':focus-visible')) live.current?.focus(o.id, top); }}
              onBlur={() => live.current?.aim(null)}
              onPointerEnter={() => live.current?.aim(o.id)}
              onPointerLeave={() => live.current?.aim(null)}
              onClick={() => act(o.id)}>
              <SignIcon o={o} />{text && <span aria-hidden>{text}</span>}
            </button>;
          })}
          {target && spot && <span className="room-tag" aria-hidden
            style={{ left: Math.min(tagRight - 130, Math.max(130, spot.x)), top: tagBottom }}>
            {objectName(target, lang)}
          </span>}
        </div>}
        {good && <Suspense fallback={<p role="status" className="room-loading"><span>{t.openingStock}</span></p>}>
          <StockMonitor world={planet} selected={good} select={inspect} close={() => inspect(null)} />
        </Suspense>}
      </section>
      {!error && view && <FoldingConsole ref={keys} className="surface-console room-console" role="group"
        aria-label={t.opticsControls} title={t.optics} heading magnification={routeValue(view.pose.zoom, lang, 2) + '×'}
        panel={room.folded ? null : building.id}>
        <div className="surface-zoom" role="group" aria-label={t.zoom}>
          <button type="button" aria-label={t.zoomOut} onClick={() => zoom(view.pose.zoom / 1.25)}><Minus size={16} aria-hidden /></button>
          <Analog name={t.zoom} kind="rotary" min={view.pose.min} max={view.pose.max} step={0.01}
            value={view.pose.zoom} onValue={zoom} formatted={routeValue(view.pose.zoom, lang, 2) + '×'} />
          <button type="button" aria-label={t.zoomIn} onClick={() => zoom(view.pose.zoom * 1.25)}><Plus size={16} aria-hidden /></button>
        </div>
        <div className="bearing-controls" role="group" aria-label={t.move.name}>
          {moves.map(([move, key, Icon]) => <button key={key} type="button" aria-label={t.move[move]} title={t.move[move]}
            disabled={(move === 'up' || move === 'down') && view.pose.zoom <= view.pose.min + 0.001}
            onClick={() => live.current?.key(key)}><Icon size={18} aria-hidden /></button>)}
        </div>
        <div className="surface-bearing" title={t.drag}>
          <span><strong>{routeValue(view.pose.zoom, lang, 2)}×</strong></span>
          <span>{t.place(Math.round(view.pose.share * 100))}</span>
        </div>
      </FoldingConsole>}
    </>
  );
}
