/** @spec docs/BACKLOG.md#O1-121 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.199, 14.217 | docs/MANUAL_PLAN.md §10.195 */
/** @spec docs/BACKLOG.md#O1-112 | docs/DESIGN_SYSTEM_APP.md §14.199 */
/** @spec docs/BACKLOG.md#O1-106 | docs/DESIGN_SYSTEM_APP.md §14.139 | docs/MANUAL_PLAN.md §10.122 */
/** @spec docs/BACKLOG.md#O5-40 | docs/DESIGN_GUIDE.md §6.4 | docs/DAT.md §14.183 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.183 | docs/MANUAL_PLAN.md §10.160 */
/** @spec docs/BACKLOG.md#O5-35 | docs/BACKLOG.md#O5-37 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.154 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.158 | docs/MANUAL_PLAN.md §10.135 */
/** @spec docs/BACKLOG.md#O5-30 | docs/BACKLOG.md#O5-31 | docs/DESIGN_GUIDE.md §§6.1–6.3 */
/** @spec docs/BACKLOG.md#O1-85 | docs/DESIGN_SYSTEM_APP.md §14.139 | docs/MANUAL_PLAN.md §10.122 */
/** @spec docs/BACKLOG.md#O2-41 | docs/GEAR_CATALOG.md §4.2 | docs/GAME_BOOK.md §18 | docs/DESIGN_SYSTEM.md §§6–8 | docs/DESIGN_SYSTEM_APP.md §14.123 | docs/MANUAL_PLAN.md §10.105 */
/** @spec docs/BACKLOG.md#O1-52 | docs/BACKLOG.md#O1-62 | docs/DESIGN_SYSTEM_APP.md §14.109 | docs/DAT.md §14.93 */
/** @spec docs/BACKLOG.md#O1-61 | docs/DESIGN_SYSTEM.md §§6–8 | docs/DESIGN_SYSTEM_APP.md §§8, 14.95 */
/** @spec docs/BACKLOG.md#O1-60 | docs/GAME_BOOK.md §18 | docs/DESIGN_SYSTEM_APP.md §14.94 | docs/DAT.md §14.79 | docs/MANUAL_PLAN.md §10.76 */
/** @spec docs/BACKLOG.md#O1-49 | docs/DESIGN_SYSTEM_APP.md §14.85 | docs/DAT.md §14.65 */
/** @spec docs/BACKLOG.md#O1-40 | docs/DESIGN_SYSTEM_APP.md §§14.47/14.54 | docs/BROADCAST.md §7.4 | docs/OVERHAUL.md §O1.40 | docs/MANUAL_PLAN.md §10.32 */
/** @spec docs/BACKLOG.md#O1-109 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.192 | docs/MANUAL_PLAN.md §10.170 */
import { FILTER_KINDS, filterTechnologies, isFiltering, kindOf, technologyWords, type TechFilter } from './techFilter';
import { About } from './About';
import { levelMark, titleTerm } from '../i18n/catalogue';
import { technologyLabels, technologyName, technologyNote, type TechState } from '../i18n/technologyLabels';
import { resourceName } from '../i18n/terms';
import { useLanguage as usePanelLanguage } from '../i18n/session';
import { colonyLabels } from '../i18n/colonyLabels';
/** @spec docs/BACKLOG.md#O1-39 | docs/DESIGN_GUIDE.md §17 | docs/DESIGN_SYSTEM_APP.md §8/§14.79 | docs/MANUAL_PLAN.md §5/§10.59 */
import { PlanReader } from '../plans/PlanReader';
import { foreignCap, foreignCount, heldSchemas, heldText, placeLines, readerLines, schemaHere } from '../plans/schemaHere';
import { landLabels } from '../i18n/landLabels';
import { UnlockReview } from '../unlock/UnlockReview';
import { FirstMineNotice } from './FirstMineNotice';
import { currentPlan, pressCopy, acceptsSurface, type PlanLanguage } from '../plans/designs';
/** @spec docs/BACKLOG.md#O5-6a | docs/GAME_BOOK.md §9/16/18 | docs/DESIGN_GUIDE.md §14 | docs/OPTIONAL_SERVICES.md §6 | docs/DAT.md §14.20 | docs/DESIGN_SYSTEM_APP.md §14.41 | docs/MANUAL_PLAN.md §10.20 */
/** @spec docs/BACKLOG.md#O5 | docs/CIVIL_ENGINEERING.md §1–3 | docs/GAME_BOOK.md §10/§18/§19.3 | docs/DESIGN_GUIDE.md §3.2/§5.1/§13 | docs/SCHEMA.md §076 | docs/DAT.md §14.8 | docs/DESIGN_SYSTEM_APP.md §14.23 | docs/MANUAL_PLAN.md §10.2 */
import { isProgramme } from '@atg/shared';
import { Ledger } from '../engineering/ResearchDelivery';
import { projectData } from '../engineering/projects';
/** @spec docs/BACKLOG.md#O1 | docs/DESIGN_SYSTEM_APP.md §14.6–§14.7 | docs/OVERHAUL.md §O6.7 | docs/MANUAL_PLAN.md §6 */
/** @spec docs/BACKLOG.md#O6 | docs/OVERHAUL.md §O6.7 | docs/MASTER_PLAN.md §W7 | docs/COMBAT.md §6 | docs/DESIGN_GUIDE.md §5 */
/** @spec docs/BACKLOG.md#O2 | docs/FLIGHT.md §1–8 | docs/GAME_BOOK.md §12/§19 | docs/DAT.md §12 */
import { ColonyGrant } from './ColonyGrant';
/** @spec docs/BACKLOG.md#O3 | docs/DIPLOMACY.md §5 | docs/DESIGN_GUIDE.md §5.1 | docs/DESIGN_SYSTEM.md §6 | docs/DESIGN_SYSTEM_APP.md §5 | docs/MANUAL_PLAN.md §5. */
/** @spec All declarations and algorithms in this file implement: docs/BACKLOG.md §P2 “Tech tree runtime”; docs/GAME_BOOK.md §18; docs/DESIGN_GUIDE.md §5. */
import { useEffect, useLayoutEffect, useRef, useMemo, useState, type KeyboardEvent } from 'react';
import { createPortal } from 'react-dom';
import {
  Ban,
  Check,
  CircleDot,
  Coins,
  Factory,
  FlaskConical,
  GitBranch,
  LockKeyhole,
  Puzzle,
  ScrollText,
  Search,
  Shield,
  Sparkles,
  X,
} from 'lucide-react';
import {
  ALL_TECH_KEYS,
  CLIMATE_CRYSTAL,
  ARTIFICIAL_LAND,
  BUILDINGS,
  PLAN_DESIGNS,
  type BuildingKey,
  type SchemaLevel,
  discountedUnlockCost,
  GEAR,
  TECH_NODES,
  technologySubject,
  type TechNodeKey,
  beyondWorld,
} from '@atg/shared';
import type { PlanetDetail } from '../api.js';
import { useDialogFocus } from './useDialogFocus.ts';
import '../styles/station-windows.css';
import '../styles/tech-tree.css';

export interface NodePosition {
  key: TechNodeKey;
  x: number;
  y: number;
  width: number;
  height: number;
  /** The building that makes this accessory: its key hangs under it. */
  host?: TechNodeKey;
}

const GRAPH_WIDTH = 1_250;
const GRAPH_HEIGHT = 780;
/** @spec docs/BACKLOG.md#O1-50 | docs/DESIGN_SYSTEM.md §8 | docs/DESIGN_SYSTEM_APP.md §14.81
 * Room for a name on two lines and its state on one, without shortening. */
const NODE_WIDTH = 170;
const NODE_HEIGHT = 54;
/** @spec docs/BACKLOG.md#O1-61 | docs/DESIGN_SYSTEM.md §7 | docs/DESIGN_SYSTEM_APP.md §14.95
 * The six tiers share the width of the glass: the chart only scrolls down. */
const NODE_WIDTH_MIN = 108;
const COMPACT_BELOW = 144;
const LINK_MIN = 18;
const GRAPH_PAD_X = 14;
const GRAPH_PAD_TOP = 44;
const GRAPH_PAD_BOTTOM = 14;
const TIER_COUNT = 6;
/** @spec docs/BACKLOG.md#O1-87 | docs/DESIGN_SYSTEM_APP.md §14.141
 * An accessory is a smaller key, set in from the building that makes it. Its
 * height holds the longest name on three lines, and its state. */
const ACCESSORY_INDENT = 10;
const ACCESSORY_GAP = 4;
const ACCESSORY_HEIGHT = 62;
const BLOCK_GAP_MIN = 12;

type ResearchNotice = { accepted: TechNodeKey } | { learned: TechNodeKey };

function describeResearch(lang: PlanLanguage, notice: ResearchNotice): string {
  const fr = lang === 'fr';
  const key = 'accepted' in notice ? notice.accepted : notice.learned;
  const name = technologyName(lang, key);
  if ('accepted' in notice)
    return fr ? `Ordre de déblocage accepté · ${name}.` : `${name} unlock command accepted.`;
  return name + ' · ' + technologyLabels[lang].states.unlocked.title;
}

const NUMBERS = {
  en: new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 }),
  fr: new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 2 }),
};

interface Chart {
  width: number;
  height: number;
  nodeWidth: number;
  /** The left edge of each tier, whether or not a key stands in it. */
  columns: number[];
  nodes: NodePosition[];
  at: Map<TechNodeKey, NodePosition>;
}

/** Places every technology for a glass of the given width: the tiers side by
 * side, each building followed by the accessories it makes. With a set of kept
 * keys, the others leave and each column closes up from the top (§14.192). */
export function layoutChart(glass: number, kept?: ReadonlySet<TechNodeKey>): Chart {
  const links = TIER_COUNT - 1;
  const width = Math.max(glass, 2 * GRAPH_PAD_X + TIER_COUNT * NODE_WIDTH_MIN + links * LINK_MIN);
  const room = (width - 2 * GRAPH_PAD_X - links * LINK_MIN) / TIER_COUNT;
  const nodeWidth = Math.floor(Math.min(NODE_WIDTH, room));
  const tierWidth = (width - 2 * GRAPH_PAD_X - nodeWidth) / links;
  const shown = (key: TechNodeKey) => !kept || kept.has(key);
  const columns = Array.from({ length: TIER_COUNT }, (_, tier) => GRAPH_PAD_X + tier * tierWidth);
  const tiers = columns.map((_, tier) =>
    BUILT_KEYS.filter((key) => TECH_NODES[key].tier === tier && shown(key)));
  const made = (host: TechNodeKey) => (MADE_BY.get(host) ?? []).filter(shown);
  const block = (key: TechNodeKey) =>
    NODE_HEIGHT + made(key).length * (ACCESSORY_GAP + ACCESSORY_HEIGHT);
  const filled = tiers.map((keys) => keys.reduce((sum, key) => sum + block(key), 0));
  const margins = GRAPH_PAD_TOP + GRAPH_PAD_BOTTOM;
  const tallest = Math.max(...tiers.map((keys, tier) => margins + filled[tier]! + (keys.length + 1) * BLOCK_GAP_MIN));
  const height = kept ? tallest : Math.max(GRAPH_HEIGHT, tallest);
  const nodes: NodePosition[] = [];

  tiers.forEach((keys, tier) => {
    const gap = kept ? BLOCK_GAP_MIN
      : Math.max(BLOCK_GAP_MIN, (height - margins - filled[tier]!) / (keys.length + 1));
    const x = columns[tier]!;
    let y = GRAPH_PAD_TOP + gap;
    for (const key of keys) {
      nodes.push({ key, x, y, width: nodeWidth, height: NODE_HEIGHT });
      y += NODE_HEIGHT;
      for (const piece of made(key)) {
        y += ACCESSORY_GAP;
        nodes.push({ key: piece, x: x + ACCESSORY_INDENT, y, width: nodeWidth - ACCESSORY_INDENT,
          height: ACCESSORY_HEIGHT, host: key });
        y += ACCESSORY_HEIGHT;
      }
      y += gap;
    }
  });
  return { width, height, nodeWidth, columns, nodes, at: new Map(nodes.map((node) => [node.key, node])) };
}

/** The requirement links whose two keys are on the chart. */
export function chartLinks({ nodes, at }: Chart): [TechNodeKey, TechNodeKey][] {
  return nodes.filter((node) => !node.host).flatMap(({ key }) => TECH_NODES[key].prerequisites
    .filter((need) => at.has(need))
    .map((need): [TechNodeKey, TechNodeKey] => [need, key]));
}

/** Buildings, units and programmes stand in their tier; the accessories hang
 * under the building that makes them (§14.141). */
const BUILT_KEYS = ALL_TECH_KEYS.filter((key) => TECH_NODES[key].kind !== 'accessory');
const MADE_BY = new Map<TechNodeKey, TechNodeKey[]>(
  BUILT_KEYS.map((host) => [host, ALL_TECH_KEYS.filter((key) =>
    TECH_NODES[key].kind === 'accessory' && TECH_NODES[key].prerequisites[0] === host)]),
);

const CHILDREN_BY_KEY = new Map<TechNodeKey, TechNodeKey[]>(
  ALL_TECH_KEYS.map((key) => [
    key,
    ALL_TECH_KEYS.filter((candidate) => TECH_NODES[candidate].prerequisites.includes(key)),
  ]),
);

/** All the keys of each kind, whatever is held. */
const KIND_COUNTS = Object.fromEntries(FILTER_KINDS.map((kind) =>
  [kind, ALL_TECH_KEYS.filter((key) => kindOf(key) === kind).length]));
const NO_FILTER: TechFilter = { query: '', kinds: new Set(), states: new Set() };

function toggled<T>(held: ReadonlySet<T>, value: T): Set<T> {
  const next = new Set(held);
  if (!next.delete(value)) next.add(value);
  return next;
}

function resolvedResource(resource: string, planet: PlanetDetail): string {
  return resource === 'crystal_any' ? CLIMATE_CRYSTAL[planet.climate] : resource;
}

function ownedResource(planet: PlanetDetail, resource: string): number {
  return planet.stock[resolvedResource(resource, planet)]?.amount ?? 0;
}

function canPay(planet: PlanetDetail, node: TechNodeKey): boolean {
  return Object.entries(
    discountedUnlockCost(TECH_NODES[node].unlockCost, planet.tech.researchCostFactor),
  ).every(([resource, amount]) => ownedResource(planet, resource) >= (amount ?? 0));
}

/** What the chart and its sheet say of a node on this world. */
export function nodeState(planet: PlanetDetail, key: TechNodeKey): TechState {
  if (key === 'wind_turbine' && !acceptsSurface(planet, key)) return 'no-wind';
  if (key === ARTIFICIAL_LAND && !acceptsSurface(planet, key)) return 'no-shore';
  const lacking = !planet.tech.available.includes(key);
  // A plan held here opens a design that the DNA lacks.
  if (lacking && !currentPlan(planet, key)) return 'dna-absent';
  if (planet.tech.unlocked.includes(key)) return 'unlocked';
  if (!planet.tech.maskAllowed.includes(key)) return 'governance-blocked';
  if (TECH_NODES[key].prerequisites.some((prerequisite) => !planet.tech.unlocked.includes(prerequisite))) {
    return 'prereq-blocked';
  }
  if (lacking) return 'readable';
  if (isProgramme(key)) return projectData(planet, key).blocked ? 'resource-blocked' : 'unlockable';
  return canPay(planet, key) ? 'unlockable' : 'resource-blocked';
}

function NodeGlyph({ kind }: { kind: (typeof TECH_NODES)[TechNodeKey]['kind'] }) {
  if (kind === 'unit_card') return <Shield size={16} aria-hidden />;
  if (kind === 'program' || kind === 'study') return <FlaskConical size={16} aria-hidden />;
  if (kind === 'accessory') return <Puzzle size={16} aria-hidden />;
  return <Factory size={16} aria-hidden />;
}

function StateGlyph({ state }: { state: TechState }) {
  if (state === 'unlocked') return <Check size={12} aria-hidden />;
  if (state === 'readable') return <ScrollText size={12} aria-hidden />;
  if (state === 'unlockable') return <Sparkles size={12} aria-hidden />;
  if (state === 'resource-blocked') return <Coins size={12} aria-hidden />;
  if (state === 'prereq-blocked') return <GitBranch size={12} aria-hidden />;
  if (state === 'governance-blocked') return <LockKeyhole size={12} aria-hidden />;
  return <Ban size={12} aria-hidden />;
}

export function TechTree({
  planet,
  lang = 'en',
  readPlan,
  onUnlock,
  onClose,
  focusNode,
}: {
  planet: PlanetDetail;
  /** The file the window opens on. */
  focusNode?: TechNodeKey;
  /** Sends the order once the review is confirmed. Throws when it is refused. */
  onUnlock: (node: TechNodeKey) => Promise<void> | void;
  lang?: PlanLanguage;
  /** The copy named in the review, never a better or worse one. */
  readPlan?: (node: TechNodeKey, level?: SchemaLevel) => Promise<void>;
  onClose: () => void;
}) {
  const noticeLang = usePanelLanguage(lang);
  const legends = colonyLabels[noticeLang];
  const { states: stateCopy, kinds, unlocking: unlockingCopy, filter: filterCopy, ...accessoryCopy } = technologyLabels[noticeLang];
  const displayName = (key: TechNodeKey) => technologyName(noticeLang, key);
  const NUMBER = NUMBERS[noticeLang];
  const dialogRef = useDialogFocus(onClose);
  const states = useMemo(
    () => new Map(ALL_TECH_KEYS.map((key) => [key, nodeState(planet, key)])),
    [planet],
  );
  const [selectedKey, setSelectedKey] = useState<TechNodeKey>(() => {
    if (focusNode) return focusNode;
    return (
      BUILT_KEYS.find(
        (key) =>
          !!currentPlan(planet, key) && ['unlockable', 'resource-blocked', 'readable'].includes(states.get(key) ?? ''),
      ) ??
      BUILT_KEYS.find((key) => states.get(key) === 'unlockable') ??
      planet.tech.unlocked.findLast((key) => BUILT_KEYS.includes(key)) ??
      planet.tech.available[0] ??
      BUILT_KEYS[0]!
    );
  });
  const [review, setReview] = useState<{ node: TechNodeKey; withPlan: boolean } | null>(null);
  const [message, setMessage] = useState<ResearchNotice | null>(null);

  const copy = pressCopy[lang];
  const selectedPlan = currentPlan(planet, selectedKey, lang);
  const mapView = useRef<HTMLDivElement>(null);
  const [glass, setGlass] = useState(GRAPH_WIDTH);

  // @spec docs/BACKLOG.md#O1-109 | docs/DESIGN_SYSTEM_APP.md §14.192. Kept while the window is open.
  const [filter, setFilter] = useState(NO_FILTER);
  const field = useRef<HTMLInputElement>(null);
  const sought = useMemo(
    () => new Map(ALL_TECH_KEYS.map((key) => [key, technologyWords(noticeLang, key)])),
    [noticeLang],
  );
  const legendStates = (Object.keys(stateCopy) as TechState[]).filter((state) =>
    state === 'no-wind' ? planet.civil?.artificial : state !== 'no-shore' || planet.land === null);
  const held = { ...filter, states: new Set(legendStates.filter((state) => filter.states.has(state))) };
  const result = isFiltering(held)
    ? filterTechnologies(ALL_TECH_KEYS, held, { state: (key) => states.get(key)!, words: (key) => sought.get(key)! })
    : null;
  // The same keys keep the same chart, so a reading of the world does not move the view.
  const keptNames = result && [...result.kept].join();
  const chart = useMemo(() => layoutChart(glass, result?.kept), [glass, keptNames]);
  const clearAll = () => {
    setFilter(NO_FILTER);
    field.current?.focus();
  };
  const clearSearch = () => {
    setFilter((now) => ({ ...now, query: '' }));
    field.current?.focus();
  };
  const reachField = (event: KeyboardEvent<HTMLDivElement>) => {
    const target = event.target as Element;
    if (event.key === 'Escape' && target === field.current && (filter.query || event.repeat)) {
      // A held key that just cleared the field does not go on to close the window.
      event.preventDefault();
      event.stopPropagation();
      if (!event.repeat) clearSearch();
    } else if (event.key === '/' && !event.ctrlKey && !event.metaKey && !event.altKey
      && event.currentTarget.contains(target) && !target.closest('input, textarea, select')) {
      event.preventDefault();
      field.current?.focus();
    }
  };
  const nodeWidth = chart.nodeWidth;
  useLayoutEffect(() => {
    const view = mapView.current;
    if (!view || typeof ResizeObserver === 'undefined') return;
    const measure = () => view.clientWidth && setGlass(view.clientWidth);
    measure();
    const watch = new ResizeObserver(measure);
    watch.observe(view);
    return () => watch.disconnect();
  }, []);
  // What a new filter keeps reads from the top.
  useLayoutEffect(() => {
    if (mapView.current) mapView.current.scrollTop = 0;
  }, [filter]);
  useEffect(() => {
    // Scroll only the map. A jump to a paid design must not move
    // the operator's focus from the reader or shift the whole window.
    const view = mapView.current;
    const pos = chart.at.get(selectedKey);
    if (!view || !pos) return;
    if (pos.y < view.scrollTop || pos.y + pos.height > view.scrollTop + view.clientHeight)
      view.scrollTop = pos.y - (view.clientHeight - pos.height) / 2;
    if (pos.x < view.scrollLeft || pos.x + pos.width > view.scrollLeft + view.clientWidth)
      view.scrollLeft = pos.x - (view.clientWidth - pos.width) / 2;
  }, [selectedKey, glass]);
  const selectedNode = TECH_NODES[selectedKey];
  const selectedState = states.get(selectedKey) ?? 'dna-absent';
  const onlyByPlan = Boolean(selectedPlan && readPlan) && selectedState === 'readable';
  const opened = CHILDREN_BY_KEY.get(selectedKey) ?? [];
  const selectedChildren = opened.filter((key) => TECH_NODES[key].kind !== 'accessory');
  // What this world will never learn closes the list.
  const absent = (key: TechNodeKey) => Number(states.get(key) === 'dna-absent');
  const accessories = opened
    .filter((key) => TECH_NODES[key].kind === 'accessory')
    .sort((a, b) => absent(a) - absent(b));
  const recipe = selectedNode.kind === 'accessory' ? GEAR[technologySubject(selectedKey)]! : null;
  const relatedKeys = new Set<TechNodeKey>([
    selectedKey,
    ...selectedNode.prerequisites,
    ...selectedChildren,
    ...accessories,
  ]);
  const unlockedCount = ALL_TECH_KEYS.filter((key) => states.get(key) === 'unlocked').length;
  const dnaCount = planet.tech.available.length - foreignCount(planet);
  const heldHere = selectedPlan && heldSchemas(planet, selectedPlan.design);
  const gain = selectedPlan && heldHere && schemaHere(planet, selectedPlan.design, heldHere.reads).gain;
  const learnedCap = foreignCap(planet, selectedKey);

  const submitUnlock = () => {
    if (selectedState !== 'unlockable') return;
    setMessage(null);
    // A programme has its own funding window, which also reviews before it pays.
    if (isProgramme(selectedKey)) void onUnlock(selectedKey);
    else setReview({ node: selectedKey, withPlan: false });
  };
  const payUnlock = async () => {
    if (!review) return;
    const { node, withPlan } = review;
    if (withPlan) await readPlan?.(node, heldSchemas(planet, node as BuildingKey)?.reads);
    else await onUnlock(node);
    setMessage(withPlan ? { learned: node } : { accepted: node });
  };

  return (
    <>
    {createPortal(
    <div
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-labelledby="tech-tree-title"
      tabIndex={-1}
      className="hw-window-layer tech-tree-layer"
      onKeyDownCapture={reachField}
    >
      <section className="hw-window tech-tree-shell">
        <header className="hw-window__header">
          <CircleDot size={22} aria-hidden />
          <div className="hw-window__name">
            <small>{legends.researchVault} {planet.name}</small>
            <h2 id="tech-tree-title">{legends.technologyConstellation}</h2>
          </div>
          <div className="tech-tree-counts">
            <span>
              <strong>{unlockedCount}</strong>
              {legends.unlocked}
            </span>
            <span>
              <strong>{dnaCount}</strong>
              {legends.inDna}
            </span>
          </div>
          <button
            type="button"
            className="hw-key"
            onClick={onClose}
            aria-label={legends.closeTechnologyConstellation}
          >
            <X size={18} aria-hidden />
          </button>
        </header>

        <div className="tech-tree-workspace">
          <section className="tech-tree-map" aria-label={legends.technologyPrerequisiteGraph}>
            <div className="tech-tree-map__toolbar tech-filter">
              <div className="tech-filter__search">
                <Search size={16} aria-hidden />
                <input
                  ref={field}
                  type="search"
                  aria-label={filterCopy.search}
                  placeholder={filterCopy.search}
                  value={filter.query}
                  autoComplete="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  enterKeyHint="search"
                  onChange={(event) => {
                    const query = event.target.value;
                    setFilter((now) => ({ ...now, query }));
                  }}
                />
                {filter.query && (
                  <button type="button" className="tech-filter__clear" aria-label={filterCopy.clearSearch} onClick={clearSearch}>
                    <X size={16} aria-hidden />
                  </button>
                )}
              </div>
              <div className="tech-filter__kinds" role="group" aria-label={filterCopy.kinds}>
                {FILTER_KINDS.map((kind) => (
                  <button
                    key={kind}
                    type="button"
                    className="tech-filter__kind"
                    aria-pressed={filter.kinds.has(kind)}
                    onClick={() => setFilter((now) => ({ ...now, kinds: toggled(now.kinds, kind) }))}
                  >
                    <NodeGlyph kind={kind} />
                    <span>{filterCopy.kindNames[kind]}</span>
                    <strong>{KIND_COUNTS[kind]}</strong>
                  </button>
                ))}
              </div>
              <ul className="tech-tree-legend" aria-label={legends.technologyStates}>
                {legendStates.map((state) => (
                  <li key={state}>
                    <button
                      type="button"
                      data-state={state}
                      aria-pressed={filter.states.has(state)}
                      onClick={() => setFilter((now) => ({ ...now, states: toggled(now.states, state) }))}
                    >
                      <StateGlyph state={state} />
                      {stateCopy[state].short}
                    </button>
                  </li>
                ))}
              </ul>
              <p className="tech-filter__count" role="status">
                {result ? filterCopy.results(result.kept.size - result.dimmed.size) : ''}
              </p>
            </div>

            <div ref={mapView} className="tech-tree-map__viewport">
              {result?.kept.size === 0 ? (
                <div className="tech-tree-empty">
                  <p>{filterCopy.none}</p>
                  <button type="button" className="hw-key" onClick={clearAll}>
                    <X size={16} aria-hidden />
                    {filterCopy.clear}
                  </button>
                </div>
              ) : <div className="tech-tree-canvas" data-compact={nodeWidth < COMPACT_BELOW || undefined}
                style={{ width: chart.width, height: chart.height }}
             >
                {chart.columns.map((x, tier) => (
                  <div
                    key={tier}
                    className="tech-tree-tier"
                    style={{ left: x + nodeWidth / 2 }}
                    aria-hidden="true"
                  >
                    <span>{legends.tierMark}{tier}</span>
                    <i />
                  </div>
                ))}

                <svg
                  className="tech-tree-edges"
                  width={chart.width}
                  height={chart.height}
                  viewBox={`0 0 ${chart.width} ${chart.height}`}
                  aria-hidden="true"
                >
                  <defs>
                    <linearGradient id="tech-edge-energy" x1="0" y1="0" x2="1" y2="0">
                      <stop offset="0" stopColor="var(--light-blue)" />
                      <stop offset="1" stopColor="var(--light-warm)" />
                    </linearGradient>
                    <marker
                      id="tech-edge-arrow"
                      viewBox="0 0 8 8"
                      refX="7"
                      refY="4"
                      markerWidth="5"
                      markerHeight="5"
                      orient="auto-start-reverse"
                    >
                      <path d="M 0 0 L 8 4 L 0 8 z" fill="currentColor" />
                    </marker>
                  </defs>
                  {chartLinks(chart).map(([parentKey, childKey]) => {
                    const parent = chart.at.get(parentKey)!;
                    const child = chart.at.get(childKey)!;
                    const startX = parent.x + nodeWidth;
                    const startY = parent.y + NODE_HEIGHT / 2;
                    const endX = child.x;
                    const endY = child.y + NODE_HEIGHT / 2;
                    const bend = Math.max(10, (endX - startX) * 0.46);
                    const isRelated = selectedKey === childKey || selectedKey === parentKey;
                    const isEnergized = planet.tech.unlocked.includes(parentKey);
                    return (
                      <path
                        key={`${parentKey}:${childKey}`}
                        d={`M ${startX} ${startY} C ${startX + bend} ${startY}, ${endX - bend} ${endY}, ${endX} ${endY}`}
                        className={`tech-tree-edge${isRelated ? ' is-related' : ''}${
                          isEnergized ? ' is-energized' : ''
                        }`}
                        markerEnd="url(#tech-edge-arrow)"
                      />
                    );
                  })}
                  {chart.nodes.map(({ key, host, x, y, height }) => {
                    if (!host) return null;
                    const from = chart.at.get(host)!;
                    return (
                      <path
                        key={key}
                        d={`M ${from.x + ACCESSORY_INDENT / 2} ${from.y + from.height} V ${y + height / 2} H ${x}`}
                        className={`tech-tree-branch${selectedKey === key || selectedKey === host ? ' is-related' : ''}${
                          planet.tech.unlocked.includes(host) ? ' is-energized' : ''
                        }`}
                      />
                    );
                  })}
                </svg>

                {chart.nodes.map(({ key, x, y, width, height, host }) => {
                  const node = TECH_NODES[key];
                  const state = states.get(key) ?? 'dna-absent';
                  return (
                    <button
                      key={key}
                      type="button"
                      className={host ? 'tech-tree-node tech-tree-node--accessory' : 'tech-tree-node'}
                      data-state={state}
                      data-selected={selectedKey === key || undefined}
                      data-related={relatedKeys.has(key) || undefined}
                      data-dimmed={result?.dimmed.has(key) || undefined}
                      style={{ left: x, top: y, width, height }}
                      onClick={() => {
                        setSelectedKey(key);
                        setMessage(null);
                      }}
                      aria-pressed={selectedKey === key}
                      aria-label={`${displayName(key)}${host ? `, ${kinds.accessory}, ${accessoryCopy.madeAt} ${displayName(host)}` : ''}${legends.tier} ${node.tier}, ${currentPlan(planet, key) ? copy.available : stateCopy[state].short}${result?.dimmed.has(key) ? `, ${filterCopy.host}` : ''}`}
                    >
                      <NodeGlyph kind={node.kind} />
                      <span className="tech-tree-node__copy">
                        <strong>{displayName(key)}</strong>
                        <span>
                          <StateGlyph state={state} />
                          {host && <Puzzle size={10} aria-hidden className="tech-tree-node__piece" />}
                          {currentPlan(planet, key) ? copy.available : stateCopy[state].short}
                        </span>
                      </span>
                    </button>
                  );
                })}
              </div>}
            </div>
          </section>

          <aside className="tech-dossier" data-use-target={'tech:' + selectedKey} aria-label={`${displayName(selectedKey)} ${legends.details}`}>
            <header className="tech-dossier__header">
              <NodeGlyph kind={selectedNode.kind} />
              <div>
                <span>
                  {legends.tierTitle} {selectedNode.tier} · {kinds[selectedNode.kind]}
                </span>
                <h3>{displayName(selectedKey)}</h3>
              </div>
            </header>

            <div className="tech-dossier__glass">
            {selectedPlan && readPlan && (
              <PlanReader
                stockKey={onlyByPlan || selectedState === 'resource-blocked'}
                language={lang}
                key={selectedKey}
                {...selectedPlan}
                title={displayName(selectedKey)}
                held={heldText(planet, selectedPlan.design, noticeLang)}
                facts={readerLines(planet, selectedPlan.design, noticeLang)}
                reason={
                  !acceptsSurface(planet, selectedPlan.design)
                    ? copy.invalid
                      : ['unlockable', 'resource-blocked', 'readable'].includes(selectedState) || (selectedState === 'unlocked' && gain)
                        ? undefined
                        : selectedState === 'unlocked' ? landLabels[noticeLang].schema.nothing : stateCopy[selectedState].description
                }
                onReview={() => {
                  setMessage(null);
                  setReview({ node: selectedKey, withPlan: true });
                }}
              />
            )}
            {/* A design that only its plan can teach: the reader above says it all. */}
            {!onlyByPlan && <section className="tech-dossier__status" data-state={selectedState}>
              <StateGlyph state={selectedState} />
              <div>
                {selectedPlan && selectedState === 'resource-blocked' ? (
                  <>
                    <strong>{copy.stockOnly}</strong>
                    <p>{copy.alternative}</p>
                  </>
                ) : isProgramme(selectedKey) && selectedState === 'unlockable' ? (
                  <>
                    <strong>{legends.researchContributions}</strong>
                    <p>{legends.chooseTheMaterialsToSpend}</p>
                  </>
                ) : isProgramme(selectedKey) && selectedState === 'resource-blocked' ? (
                  <p>{legends.noFurtherImprovementOnThis}</p>
                ) : (
                  <>
                    {/* §14.192: the key below writes the state, this line says why. */}
                    <p>{stateCopy[selectedState].description}</p>
                    {selectedState === 'dna-absent' && PLAN_DESIGNS.some((key) => key === selectedKey)
                      && <p>{landLabels[noticeLang].schema.elsewhere}</p>}
                    {learnedCap !== undefined && (
                      <p data-testid="foreign-design">
                        {landLabels[noticeLang].schema.foreignMark(levelMark(noticeLang, learnedCap))}.{' '}
                        {placeLines(planet, selectedKey as BuildingKey, noticeLang).join(' ')}
                      </p>
                    )}
                  </>
                )}
              </div>
            </section>}

            <section className="hw-block">
              <span className="hw-block__title">{legends.capability}</span>
              {selectedNode.kind === 'study'
                ? <p className="tech-dossier__description">{technologyNote(noticeLang, selectedKey)}</p>
                : <About kind={selectedNode.kind === 'building' ? 'building' : selectedNode.kind === 'unit_card' ? 'unit' : 'gear'}
                    itemKey={technologySubject(selectedKey)} world={planet}
                    said={selectedNode.kind === 'building' ? {
                      // The facts below name the plot, and the research ledger the colonizers.
                      plot: !BUILDINGS[selectedKey as BuildingKey].usesTile,
                      cores: isProgramme(selectedKey) && selectedState !== 'unlocked',
                    } : undefined} />}
              <dl className="tech-dossier__facts">
                <div>
                  <dt>{legends.protocolTitle}</dt>
                  <dd>{selectedNode.politics ? titleTerm(noticeLang, selectedNode.politics) : legends.common}</dd>
                </div>
                {selectedNode.kind === 'building' && !!planet.tech.maxLevel[selectedKey] && (
                  <div>
                    <dt>{legends.worldDepth}</dt>
                    <dd>{levelMark(noticeLang, planet.tech.maxLevel[selectedKey]!)}</dd>
                  </div>
                )}
              </dl>
            </section>

            <section className="hw-block">
              <span className="hw-block__title">{legends.prerequisiteSignal}</span>
              {selectedNode.prerequisites.length === 0 ? (
                <p className="tech-dossier__empty">{legends.rootProtocolNoPrerequisiteNodes}</p>
              ) : (
                <div className="tech-dossier__links">
                  {selectedNode.prerequisites.map((key) => {
                    const satisfied = planet.tech.unlocked.includes(key);
                    return (
                      <button
                        key={key}
                        type="button"
                        data-satisfied={satisfied || undefined}
                        onClick={() => {
                          setSelectedKey(key);
                          setMessage(null);
                        }}
                      >
                        {satisfied ? (
                          <Check size={12} aria-hidden />
                        ) : (
                          <LockKeyhole size={12} aria-hidden />
                        )}
                        <span>{displayName(key)}</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </section>

            {isProgramme(selectedKey) ? (
              selectedState !== 'unlocked' && <Ledger world={planet} node={selectedKey} />
            ) : (
              <section className="hw-block">
                <span className="hw-block__title">
                  {legends.unlockCost}
                  {(planet.tech.researchCostFactor ?? 1) < 1 &&
                    ` · ${NUMBER.format(100 * (1 - (planet.tech.researchCostFactor ?? 1)))}${legends.saved}`}
                </span>
                <div className="tech-dossier__costs">
                  {Object.entries(
                    discountedUnlockCost(selectedNode.unlockCost, planet.tech.researchCostFactor),
                  ).map(([resource, amount]) => {
                    const owned = ownedResource(planet, resource);
                    const required = amount ?? 0;
                    const enough = owned >= required;
                    return (
                      <div key={resource} data-enough={enough || undefined}>
                        <span>{resourceName(noticeLang, resolvedResource(resource, planet))}</span>
                        <strong>
                          {NUMBER.format(owned)} / {NUMBER.format(required)}
                        </strong>
                        {enough ? <Check size={12} aria-hidden /> : <Coins size={12} aria-hidden />}
                      </div>
                    );
                  })}
                </div>
              </section>
            )}

            {['spaceport', 'colony_program'].includes(selectedKey) && (
              <ColonyGrant quote={planet.colony} />
            )}
            {selectedNode.kind === 'building' && (
              <section className="hw-block">
                <span className="hw-block__title">{legends.afterUnlock}</span>
                <dl className="tech-dossier__facts">
                  <div>
                    <dt>{legends.placementCost}</dt>
                    <dd>
                      {Object.entries(BUILDINGS[selectedKey as keyof typeof BUILDINGS].placementCost)
                        .map(
                          ([resource, amount]) =>
                            `${NUMBER.format(amount ?? 0)} ${resourceName(noticeLang, resolvedResource(resource, planet))}`,
                        )
                        .join(' · ')}
                    </dd>
                  </div>
                  <div>
                    <dt>{legends.surfaceTile}</dt>
                    <dd>
                      {BUILDINGS[selectedKey as keyof typeof BUILDINGS].usesTile
                        ? legends.value1Required
                        : 'Infrastructure'}
                    </dd>
                  </div>
                </dl>
              </section>
            )}

            {recipe && (
              <section className="hw-block">
                <span className="hw-block__title">{legends.afterUnlock}</span>
                <dl className="tech-dossier__facts">
                  <div>
                    <dt>{accessoryCopy.oneCopy}</dt>
                    <dd>
                      {Object.entries(recipe.fabricationCost)
                        .map(
                          ([resource, amount]) =>
                            `${NUMBER.format(amount ?? 0)} ${resourceName(noticeLang, resolvedResource(resource, planet))}`,
                        )
                        .join(' · ')}
                    </dd>
                  </div>
                  <div>
                    <dt>{accessoryCopy.madeAt}</dt>
                    <dd>
                      {displayName(recipe.fabricator)} {levelMark(noticeLang, recipe.fabricatorMinLevel ?? 1)}
                      {(recipe.fabricatorMinLevel ?? 1) > (planet.tech.maxLevel[recipe.fabricator] ?? 1) && (
                        <small> {beyondWorld[noticeLang]}</small>
                      )}
                    </dd>
                  </div>
                </dl>
              </section>
            )}

            {accessories.length > 0 && (
              <section className="hw-block">
                <span className="hw-block__title">{accessoryCopy.accessories}</span>
                <div className="tech-dossier__accessories">
                  {accessories.map((key) => {
                    const state = states.get(key) ?? 'dna-absent';
                    return (
                      <button
                        key={key}
                        type="button"
                        data-state={state}
                        onClick={() => {
                          setSelectedKey(key);
                          setMessage(null);
                        }}
                      >
                        <StateGlyph state={state} />
                        <strong>{displayName(key)}</strong>
                        <span>{stateCopy[state].short}</span>
                      </button>
                    );
                  })}
                </div>
              </section>
            )}

            {selectedChildren.length > 0 && (
              <section className="hw-block">
                <span className="hw-block__title">{legends.downstreamProtocols}</span>
                <div className="tech-dossier__children">
                  {selectedChildren.map((key) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => {
                        setSelectedKey(key);
                        setMessage(null);
                      }}
                    >
                      {displayName(key)}
                      <span>{legends.tierMark}{TECH_NODES[key].tier}</span>
                    </button>
                  ))}
                </div>
              </section>
            )}

            </div>

            <div className="tech-dossier__commit">
              {message && (
                <p role="status" aria-live="polite">
                  {describeResearch(noticeLang, message)}
                </p>
              )}
              {selectedState === 'unlockable' && !isProgramme(selectedKey) && (
                <FirstMineNotice
                  id="tech-first-mine"
                  world={planet}
                  oreT={discountedUnlockCost(selectedNode.unlockCost, planet.tech.researchCostFactor).ore ?? 0}
                  node={selectedKey}
                />
              )}
              {!onlyByPlan && <button
                type="button"
                className="tech-dossier__unlock"
                data-use-key
                aria-describedby="tech-first-mine"
                data-ready={selectedState === 'unlockable' || undefined}
                disabled={selectedState !== 'unlockable'}
                onClick={submitUnlock}
              >
                <Sparkles size={15} aria-hidden />
                {selectedPlan && selectedState === 'resource-blocked'
                  ? copy.short
                  : selectedPlan && selectedState === 'unlockable'
                    ? copy.stockOnly
                    : isProgramme(selectedKey) && selectedState === 'unlockable'
                      ? legends.reviewFunding
                      : isProgramme(selectedKey) && selectedState === 'resource-blocked'
                        ? legends.climateLimit
                        : stateCopy[selectedState].action}
              </button>}
            </div>
          </aside>
        </div>
      </section>
    </div>,
    document.body,
    )}
    {review && (
      <UnlockReview
        world={planet}
        node={review.node}
        withPlan={review.withPlan}
        pay={payUnlock}
        close={() => setReview(null)}
      />
    )}
    </>
  );
}
