/** @spec docs/BACKLOG.md#O1-61 | docs/DESIGN_SYSTEM.md §§6–8 | docs/DESIGN_SYSTEM_APP.md §§8, 14.95 */
/** @spec docs/BACKLOG.md#O1-60 | docs/GAME_BOOK.md §18 | docs/DESIGN_SYSTEM_APP.md §14.94 | docs/DAT.md §14.79 | docs/MANUAL_PLAN.md §10.76 */
/** @spec docs/BACKLOG.md#O1-49 | docs/DESIGN_SYSTEM_APP.md §14.85 | docs/DAT.md §14.65 */
/** @spec docs/BACKLOG.md#O1-40 | docs/DESIGN_SYSTEM_APP.md §§14.47/14.54 | docs/BROADCAST.md §7.4 | docs/OVERHAUL.md §O1.40 | docs/MANUAL_PLAN.md §10.32 */
import { titleTerm } from '../i18n/catalogue';
import { useLanguage as usePanelLanguage } from '../i18n/session';
import { colonyLabels } from '../i18n/colonyLabels';
/** @spec docs/BACKLOG.md#O1-39 | docs/DESIGN_GUIDE.md §17 | docs/DESIGN_SYSTEM_APP.md §8/§14.79 | docs/MANUAL_PLAN.md §5/§10.59 */
import { PlanReader } from '../plans/PlanReader';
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
import { useEffect, useLayoutEffect, useRef, useMemo, useState } from 'react';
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
  Shield,
  Sparkles,
  X,
} from 'lucide-react';
import {
  ALL_TECH_KEYS,
  CLIMATE_CRYSTAL,
  RESOURCES,
  type ResourceId,
  BUILDINGS,
  discountedUnlockCost,
  TECH_NODES,
  UNITS,
  type TechNodeKey,
  type UnitKey,
} from '@atg/shared';
import type { PlanetDetail } from '../api.js';
import { useDialogFocus } from './useDialogFocus.ts';
import '../styles/station-windows.css';
import '../styles/tech-tree.css';

type TechState =
  | 'unlocked'
  | 'unlockable'
  | 'resource-blocked'
  | 'prereq-blocked'
  | 'governance-blocked'
  | 'dna-absent';

interface NodePosition {
  key: TechNodeKey;
  x: number;
  y: number;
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

interface StateCopy {
  short: string;
  title: string;
  description: string;
}

const STATE_COPY: Record<PlanLanguage, Record<TechState, StateCopy>> = {
  en: {
    unlocked: {
      short: 'Unlocked',
      title: 'Permanent Knowledge',
      description: 'This protocol is permanently known on this world.',
    },
    unlockable: {
      short: 'Ready',
      title: 'Ready to Unlock',
      description: 'Every active requirement is satisfied.',
    },
    'resource-blocked': {
      short: 'Resources',
      title: 'Resources Required',
      description: 'The protocol is reachable, but this world cannot pay the unlock cost yet.',
    },
    'prereq-blocked': {
      short: 'Prerequisite',
      title: 'Prerequisite Required',
      description: 'Unlock the preceding protocols to energize this branch.',
    },
    'governance-blocked': {
      short: 'Governance',
      title: 'Governance Conflict',
      description: "This world's effective political mask denies the protocol.",
    },
    'dna-absent': {
      short: 'No DNA',
      title: 'Absent From World DNA',
      description: "This branch does not exist in this planet's deterministic technology DNA.",
    },
  },
  fr: {
    unlocked: {
      short: 'Débloqué',
      title: 'Savoir permanent',
      description: 'Ce monde connaît cette technologie pour toujours.',
    },
    unlockable: {
      short: 'Prêt',
      title: 'Prêt à débloquer',
      description: 'Toutes les conditions sont réunies.',
    },
    'resource-blocked': {
      short: 'Matériaux',
      title: 'Matériaux insuffisants',
      description: 'La technologie est accessible, mais ce monde ne peut pas encore payer son déblocage.',
    },
    'prereq-blocked': {
      short: 'Prérequis',
      title: 'Prérequis manquant',
      description: 'Débloquez d’abord les technologies qui y mènent.',
    },
    'governance-blocked': {
      short: 'Gouvernement',
      title: 'Refusé par le gouvernement',
      description: 'Le gouvernement de ce monde ne permet pas cette technologie.',
    },
    'dna-absent': {
      short: 'Hors ADN',
      title: 'Absent de l’ADN de ce monde',
      description: 'Ce monde ne pourra jamais apprendre cette technologie.',
    },
  },
};

const KIND_FR = { building: 'bâtiment', unit_card: 'unité', program: 'programme' } as const;

type ResearchNotice = { accepted: TechNodeKey } | { learned: TechNodeKey };

function describeResearch(lang: PlanLanguage, notice: ResearchNotice): string {
  const fr = lang === 'fr';
  const key = 'accepted' in notice ? notice.accepted : notice.learned;
  const name = fr ? titleTerm('fr', key.replace(/^unit_/, '')) : displayName(key);
  if ('accepted' in notice)
    return fr ? `Ordre de déblocage accepté · ${name}.` : `${name} unlock command accepted.`;
  return name + ' · ' + STATE_COPY[lang].unlocked.title;
}

const NUMBER = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 });

function displayName(key: TechNodeKey): string {
  return key
    .replace(/^unit_/, '')
    .split('_')
    .map((part) => `${part.charAt(0).toUpperCase()}${part.slice(1)}`)
    .join(' ');
}

interface Chart {
  width: number;
  nodeWidth: number;
  nodes: NodePosition[];
  at: Map<TechNodeKey, NodePosition>;
}

/** Places every technology for a glass of the given width. */
export function layoutChart(glass: number): Chart {
  const links = TIER_COUNT - 1;
  const width = Math.max(glass, 2 * GRAPH_PAD_X + TIER_COUNT * NODE_WIDTH_MIN + links * LINK_MIN);
  const room = (width - 2 * GRAPH_PAD_X - links * LINK_MIN) / TIER_COUNT;
  const nodeWidth = Math.floor(Math.min(NODE_WIDTH, room));
  const tierWidth = (width - 2 * GRAPH_PAD_X - nodeWidth) / links;
  const availableHeight = GRAPH_HEIGHT - GRAPH_PAD_TOP - GRAPH_PAD_BOTTOM;
  const nodes: NodePosition[] = [];

  for (let tier = 0; tier < TIER_COUNT; tier++) {
    const keys = ALL_TECH_KEYS.filter((key) => TECH_NODES[key].tier === tier);
    const gap = Math.max(5, (availableHeight - keys.length * NODE_HEIGHT) / (keys.length + 1));
    keys.forEach((key, index) => {
      nodes.push({
        key,
        x: GRAPH_PAD_X + tier * tierWidth,
        y: GRAPH_PAD_TOP + gap * (index + 1) + NODE_HEIGHT * index,
      });
    });
  }
  return { width, nodeWidth, nodes, at: new Map(nodes.map((node) => [node.key, node])) };
}

const CHILDREN_BY_KEY = new Map<TechNodeKey, TechNodeKey[]>(
  ALL_TECH_KEYS.map((key) => [
    key,
    ALL_TECH_KEYS.filter((candidate) => TECH_NODES[candidate].prerequisites.includes(key)),
  ]),
);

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

function nodeState(planet: PlanetDetail, key: TechNodeKey): TechState {
  if (!planet.tech.available.includes(key)) return 'dna-absent';
  if (planet.tech.unlocked.includes(key)) return 'unlocked';
  if (!planet.tech.maskAllowed.includes(key)) return 'governance-blocked';
  if (TECH_NODES[key].prerequisites.some((prerequisite) => !planet.tech.unlocked.includes(prerequisite))) {
    return 'prereq-blocked';
  }
  if (isProgramme(key)) return projectData(planet, key).blocked ? 'resource-blocked' : 'unlockable';
  return canPay(planet, key) ? 'unlockable' : 'resource-blocked';
}

function NodeGlyph({ kind }: { kind: (typeof TECH_NODES)[TechNodeKey]['kind'] }) {
  if (kind === 'unit_card') return <Shield size={16} aria-hidden />;
  if (kind === 'program') return <FlaskConical size={16} aria-hidden />;
  return <Factory size={16} aria-hidden />;
}

function StateGlyph({ state }: { state: TechState }) {
  if (state === 'unlocked') return <Check size={12} aria-hidden />;
  if (state === 'unlockable') return <Sparkles size={12} aria-hidden />;
  if (state === 'resource-blocked') return <Coins size={12} aria-hidden />;
  if (state === 'prereq-blocked') return <GitBranch size={12} aria-hidden />;
  if (state === 'governance-blocked') return <LockKeyhole size={12} aria-hidden />;
  return <Ban size={12} aria-hidden />;
}

function nodeDescription(key: TechNodeKey): string {
  const node = TECH_NODES[key];
  if (node.kind === 'building') return BUILDINGS[key as keyof typeof BUILDINGS].effects;
  if (node.kind === 'unit_card') {
    return UNITS[key.replace(/^unit_/, '') as UnitKey].notes;
  }
  return 'An active spaceport issues a free colonizer once this world completes the program. Load it into a Civil M or L with settlers and provisions.';
}

const ACTION_COPY: Record<PlanLanguage, Record<TechState, string>> = {
  en: {
    unlocked: 'Protocol Unlocked',
    unlockable: 'Unlock Protocol',
    'resource-blocked': 'Resources Required',
    'prereq-blocked': 'Complete Prerequisites',
    'governance-blocked': 'Denied by Governance',
    'dna-absent': 'Absent From World DNA',
  },
  fr: {
    unlocked: 'Technologie débloquée',
    unlockable: 'Débloquer',
    'resource-blocked': 'Matériaux insuffisants',
    'prereq-blocked': 'Prérequis manquant',
    'governance-blocked': 'Refusé par le gouvernement',
    'dna-absent': 'Absent de l’ADN',
  },
};

export function TechTree({
  planet,
  lang = 'en',
  readPlan,
  onUnlock,
  onClose,
}: {
  planet: PlanetDetail;
  /** Sends the order once the review is confirmed. Throws when it is refused. */
  onUnlock: (node: TechNodeKey) => Promise<void> | void;
  lang?: PlanLanguage;
  readPlan?: (node: TechNodeKey) => Promise<void>;
  onClose: () => void;
}) {
  const noticeLang = usePanelLanguage(lang);
  const legends = colonyLabels[noticeLang];
  const dialogRef = useDialogFocus(onClose);
  const states = useMemo(
    () => new Map(ALL_TECH_KEYS.map((key) => [key, nodeState(planet, key)])),
    [planet],
  );
  const [selectedKey, setSelectedKey] = useState<TechNodeKey>(() => {
    return (
      ALL_TECH_KEYS.find(
        (key) =>
          !!currentPlan(planet, key) && ['unlockable', 'resource-blocked'].includes(states.get(key) ?? ''),
      ) ??
      ALL_TECH_KEYS.find((key) => states.get(key) === 'unlockable') ??
      planet.tech.unlocked.at(-1) ??
      planet.tech.available[0] ??
      ALL_TECH_KEYS[0]!
    );
  });
  const [review, setReview] = useState<{ node: TechNodeKey; withPlan: boolean } | null>(null);
  const [message, setMessage] = useState<ResearchNotice | null>(null);

  const copy = pressCopy[lang];
  const words = STATE_COPY[lang];
  const selectedPlan = currentPlan(planet, selectedKey);
  const mapView = useRef<HTMLDivElement>(null);
  const [glass, setGlass] = useState(GRAPH_WIDTH);
  const chart = useMemo(() => layoutChart(glass), [glass]);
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
  useEffect(() => {
    // Scroll only the map. A jump to a paid design must not move
    // the operator's focus from the reader or shift the whole window.
    const view = mapView.current;
    const pos = chart.at.get(selectedKey);
    if (!view || !pos) return;
    if (pos.y < view.scrollTop || pos.y + NODE_HEIGHT > view.scrollTop + view.clientHeight)
      view.scrollTop = pos.y - (view.clientHeight - NODE_HEIGHT) / 2;
    if (pos.x < view.scrollLeft || pos.x + nodeWidth > view.scrollLeft + view.clientWidth)
      view.scrollLeft = pos.x - (view.clientWidth - nodeWidth) / 2;
  }, [selectedKey, chart, nodeWidth]);
  const selectedNode = TECH_NODES[selectedKey];
  const selectedState = states.get(selectedKey) ?? 'dna-absent';
  const selectedChildren = CHILDREN_BY_KEY.get(selectedKey) ?? [];
  const relatedKeys = new Set<TechNodeKey>([
    selectedKey,
    ...selectedNode.prerequisites,
    ...selectedChildren,
  ]);
  const unlockedCount = ALL_TECH_KEYS.filter((key) => states.get(key) === 'unlocked').length;
  const dnaCount = planet.tech.available.length;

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
    if (withPlan) await readPlan?.(node);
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
    >
      <section className="hw-window tech-tree-shell">
        <header className="hw-window__header">
          <CircleDot size={22} aria-hidden />
          <div className="hw-window__name">
            <small>{legends.researchVault} {planet.name}</small>
            <h2 id="tech-tree-title">{legends.technologyConstellation}</h2>
            <p>{legends.aDeterministicMapOfThis}</p>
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
            <span>
              <strong>{ALL_TECH_KEYS.length}</strong>
              Global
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
            <div className="tech-tree-map__toolbar">
              <div>
                <strong>{legends.worldSeedTopology}</strong>
                <span>{legends.t0RootsT5Singularities}</span>
              </div>
              <ul className="tech-tree-legend" aria-label={legends.technologyStates}>
                {(Object.keys(words) as TechState[]).map((state) => (
                  <li key={state} data-state={state}>
                    <StateGlyph state={state} />
                    {words[state].short}
                  </li>
                ))}
              </ul>
            </div>

            <div ref={mapView} className="tech-tree-map__viewport">
              <div className="tech-tree-canvas" data-compact={nodeWidth < COMPACT_BELOW || undefined}
                style={{ width: chart.width, height: GRAPH_HEIGHT }}
             >
                {Array.from({ length: TIER_COUNT }, (_, tier) => {
                  const x = chart.at.get(
                    ALL_TECH_KEYS.find((key) => TECH_NODES[key].tier === tier)!,
                  )?.x;
                  if (x === undefined) return null;
                  return (
                    <div
                      key={tier}
                      className="tech-tree-tier"
                      style={{ left: x + nodeWidth / 2 }}
                      aria-hidden="true"
                    >
                      <span>T{tier}</span>
                      <i />
                    </div>
                  );
                })}

                <svg
                  className="tech-tree-edges"
                  width={chart.width}
                  height={GRAPH_HEIGHT}
                  viewBox={`0 0 ${chart.width} ${GRAPH_HEIGHT}`}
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
                  {ALL_TECH_KEYS.flatMap((childKey) =>
                    TECH_NODES[childKey].prerequisites.map((parentKey) => {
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
                    }),
                  )}
                </svg>

                {chart.nodes.map(({ key, x, y }) => {
                  const node = TECH_NODES[key];
                  const state = states.get(key) ?? 'dna-absent';
                  return (
                    <button
                      key={key}
                      type="button"
                      className="tech-tree-node"
                      data-state={state}
                      data-selected={selectedKey === key || undefined}
                      data-related={relatedKeys.has(key) || undefined}
                      style={{ left: x, top: y, width: nodeWidth, height: NODE_HEIGHT }}
                      onClick={() => {
                        setSelectedKey(key);
                        setMessage(null);
                      }}
                      aria-pressed={selectedKey === key}
                      aria-label={`${displayName(key)}${legends.tier} ${node.tier}, ${currentPlan(planet, key) ? copy.available : words[state].short}`}
                    >
                      <NodeGlyph kind={node.kind} />
                      <span className="tech-tree-node__copy">
                        <strong>{displayName(key)}</strong>
                        <span>
                          <StateGlyph state={state} />
                          {currentPlan(planet, key) ? copy.available : words[state].short}
                        </span>
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </section>

          <aside className="tech-dossier" aria-label={`${displayName(selectedKey)} ${legends.details}`}>
            <header className="tech-dossier__header">
              <NodeGlyph kind={selectedNode.kind} />
              <div>
                <span>
                  {legends.tierTitle} {selectedNode.tier} · {lang === 'fr' ? KIND_FR[selectedNode.kind] : selectedNode.kind.replace('_', ' ')}
                </span>
                <h3>{displayName(selectedKey)}</h3>
              </div>
            </header>

            <div className="tech-dossier__glass">
            {selectedPlan && readPlan && (
              <PlanReader
                language={lang}
                key={selectedKey}
                {...selectedPlan}
                title={displayName(selectedKey)}
                reason={
                  !acceptsSurface(planet, selectedPlan.design)
                    ? copy.invalid
                      : selectedState === 'unlockable' || selectedState === 'resource-blocked'
                        ? undefined
                        : words[selectedState].description
                }
                onReview={() => {
                  setMessage(null);
                  setReview({ node: selectedKey, withPlan: true });
                }}
              />
            )}
            <section className="tech-dossier__status" data-state={selectedState}>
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
                  <>
                    <strong>{legends.climateLimit}</strong>
                    <p>{legends.noFurtherImprovementOnThis}</p>
                  </>
                ) : (
                  <>
                    <strong>{words[selectedState].title}</strong>
                    <p>{words[selectedState].description}</p>
                  </>
                )}
              </div>
            </section>

            <section className="hw-block">
              <span className="hw-block__title">{legends.capability}</span>
              <p className="tech-dossier__description">{nodeDescription(selectedKey)}</p>
              <dl className="tech-dossier__facts">
                <div>
                  <dt>{legends.protocolTitle}</dt>
                  <dd>{selectedNode.politics ?? legends.common}</dd>
                </div>
                <div>
                  <dt>{legends.worldDepth}</dt>
                  <dd>
                    {selectedNode.kind === 'building'
                      ? `L${planet.tech.maxLevel[selectedKey] ?? 0}`
                      : legends.permanent}
                  </dd>
                </div>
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
                        <span>{resolvedResource(resource, planet).replace(/_/g, ' ')}</span>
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
                            `${amount} ${resource === 'crystal_any' ? RESOURCES[resolvedResource(resource, planet) as ResourceId]?.name : resource.replace(/_/g, ' ')}`,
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
                      <span>T{TECH_NODES[key].tier}</span>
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
              <button
                type="button"
                className="tech-dossier__unlock"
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
                        : ACTION_COPY[lang][selectedState]}
              </button>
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
