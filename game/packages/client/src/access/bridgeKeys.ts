/** @spec docs/BACKLOG.md#O1-55 | docs/BOURSE.md §9 | docs/BROADCAST.md §§7.2/7.4 | docs/DESIGN_SYSTEM_APP.md §14.21 | docs/MANUAL_PLAN.md §10.32 */
/** @spec docs/BACKLOG.md#O1-33 | docs/OVERHAUL.md §O1.33 | docs/DESIGN_SYSTEM_APP.md §8/14.47 | docs/MANUAL_PLAN.md §10.25 | CLAUDE.md §22/23 */
/**
 * Keyboard routes of the bridge: which key opens which screen, and which
 * screens the command palette may list.
 *
 * Pure module: no DOM access, no listeners, no state. The caller owns the
 * event listener, focus detection and navigation (see GameShell).
 */

export type Route =
  | 'galaxy'
  | 'directory'
  | 'planet'
  | 'fleet'
  | 'market'
  | 'bourse'
  | 'comms'
  | 'factions'
  | 'defense'
  | 'registry'
  | 'watch'
  | 'codex'
  | 'access';

export type Availability = {
  /** The player governs at least one world. */
  hasWorld: boolean;
  /** This installation exposes a local registry. */
  localRegistry: boolean;
  /** The player's preference for single-key shortcuts. */
  hotkeys: boolean;
};

export type BridgeKeyEvent = Pick<
  KeyboardEvent,
  'key' | 'shiftKey' | 'metaKey' | 'altKey' | 'ctrlKey' | 'repeat' | 'isComposing' | 'defaultPrevented'
>;

export type BridgeKeyContext = Availability & {
  /** Focus is in a control that consumes characters. */
  typing: boolean;
  /** A modal layer, including the palette itself, is open. */
  modal: boolean;
};

export type BridgeLang = 'fr' | 'en';

export type BridgeRoute = {
  id: Route;
  /** Key cap to display, or an empty string when shortcuts are off. */
  key: string;
  title: string;
  hint: string;
};

/** The palette never lists itself. */
type ListedRoute = Exclude<Route, 'access'>;

type RouteCopy = { readonly title: string; readonly hint: string };

const KEY_CAPS: Readonly<Record<Route, string>> = {
  galaxy: 'G',
  directory: 'W',
  planet: 'P',
  fleet: 'F',
  market: 'M',
  bourse: 'X',
  comms: 'C',
  factions: 'B',
  defense: 'D',
  registry: 'R',
  watch: 'H',
  codex: '?',
  access: 'I',
};

/** Palette order. */
const LISTED_ROUTES: readonly ListedRoute[] = [
  'galaxy',
  'directory',
  'planet',
  'fleet',
  'market',
  'bourse',
  'comms',
  'factions',
  'defense',
  'registry',
  'watch',
  'codex',
];

const COPY: Readonly<Record<BridgeLang, Readonly<Record<ListedRoute, RouteCopy>>>> = {
  en: {
    galaxy: { title: 'Galaxy', hint: 'Step back to the star map and pick a heading.' },
    directory: { title: 'World index', hint: 'Search for a world by name.' },
    planet: { title: 'Planets', hint: 'Set foot on the ground you govern.' },
    fleet: { title: 'Fleet', hint: 'Inspect your ships, crew and cargo.' },
    market: { title: 'Market', hint: 'Compare offers and trade goods.' },
    bourse: { title: 'Exchange', hint: 'Read the order books and sign a trade between worlds.' },
    comms: { title: 'Comms', hint: 'Open the channel and read what came in.' },
    factions: { title: 'Factions', hint: 'See which banners fly, and who stands under them.' },
    defense: { title: 'Defense', hint: 'Review your garrison, orders and combat reports.' },
    registry: { title: 'Registry', hint: 'Consult the records held by the local registry.' },
    watch: { title: 'First watch', hint: 'Learn the bridge, one order at a time.' },
    codex: { title: 'Codex', hint: 'Find the rule behind what you just saw.' },
  },
  fr: {
    galaxy: { title: 'Galaxie', hint: 'Prenez du recul sur la carte stellaire et choisissez un cap.' },
    directory: { title: 'Mondes', hint: 'Recherchez un monde par son nom.' },
    planet: { title: 'Planètes', hint: 'Posez le pied sur le sol que vous gouvernez.' },
    fleet: { title: 'Flotte', hint: 'Inspectez vos vaisseaux, leurs équipages et leurs soutes.' },
    market: { title: 'Marché', hint: 'Comparez les offres et échangez vos marchandises.' },
    bourse: { title: 'Bourse', hint: 'Lisez les carnets d’ordres et signez un échange entre mondes.' },
    comms: { title: 'Communications', hint: 'Ouvrez le canal et lisez ce qui vous est parvenu.' },
    factions: { title: 'Factions', hint: 'Voyez quelles bannières flottent et qui s’y rallie.' },
    defense: { title: 'Défense', hint: 'Consultez la garnison, les ordres et les rapports de combat.' },
    registry: { title: 'Registre', hint: 'Consultez les actes conservés par le registre local.' },
    watch: { title: 'Formation', hint: 'Apprenez la passerelle, un ordre à la fois.' },
    codex: { title: 'Codex', hint: 'Retrouvez la règle derrière ce que vous venez de voir.' },
  },
};

/**
 * Both cases of every key cap, spelled out. Upper-casing the incoming key
 * would let foreign characters through: 'ı' (dotless i) upper-cases to 'I'.
 */
const ROUTE_BY_KEY: ReadonlyMap<string, Route> = new Map(
  (Object.entries(KEY_CAPS) as [Route, string][]).flatMap(([route, cap]): [string, Route][] => [
    [cap, route],
    [cap.toLowerCase(), route],
  ]),
);

function isAvailable(route: Route, context: Availability): boolean {
  switch (route) {
    case 'planet':
      return context.hasWorld;
    case 'registry':
      return context.localRegistry;
    default:
      return true;
  }
}

/**
 * Resolves a keydown to the route it opens, or null when the bridge must leave
 * the event alone. Shift is tolerated because it produces 'G' and '?'.
 */
export function bridgeKey(e: BridgeKeyEvent, context: BridgeKeyContext): Route | null {
  if (!context.hotkeys || context.typing || context.modal) return null;
  if (e.defaultPrevented || e.repeat || e.isComposing) return null;
  if (e.metaKey || e.altKey || e.ctrlKey) return null;

  const route = ROUTE_BY_KEY.get(e.key);
  return route !== undefined && isAvailable(route, context) ? route : null;
}

/**
 * Lists the reachable routes in palette order. `firstWorld` replaces the
 * planet title; a missing or blank name keeps the generic label.
 */
export function routes(
  context: Availability,
  lang: BridgeLang,
  firstWorld?: string,
): readonly BridgeRoute[] {
  const worldName = firstWorld?.trim();

  return LISTED_ROUTES.filter((id) => isAvailable(id, context)).map((id) => {
    const { title, hint } = COPY[lang][id];
    return {
      id,
      key: context.hotkeys ? KEY_CAPS[id] : '',
      title: id === 'planet' && worldName ? worldName : title,
      hint,
    };
  });
}

/** The key cap assigned to a route, regardless of availability or preference. */
export function keyCap(route: Route): string {
  return KEY_CAPS[route];
}
