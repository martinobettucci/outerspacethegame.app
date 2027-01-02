/** @spec docs/BACKLOG.md#O6-31 | docs/DAT.md §2/§14 | docs/DESIGN_SYSTEM_APP.md §5/§8 | CLAUDE.md §21/22 */
import { type ComponentType, lazy } from 'react';

/** The code of a station could not be fetched. Rendering errors are not this. */
export class StationLoadError extends Error {
  readonly station: string;
  constructor(station: string, cause: unknown) {
    super('Station "' + station + '" could not be loaded.', { cause });
    this.name = 'StationLoadError';
    this.station = station;
  }
}

export interface Station<P> {
  readonly id: string;
  /** Fetches the station once. A failure is not kept here, but a browser may
   * remember it until the page is reloaded. */
  load(): Promise<void>;
  /** The screen itself once it has arrived, otherwise a component that waits for it. */
  view(): ComponentType<P>;
}

export function createStation<P>(id: string, fetch: () => Promise<ComponentType<P>>): Station<P> {
  let screen: ComponentType<P> | undefined;
  let pending: Promise<{ default: ComponentType<P> }> | undefined;
  let waiting: ComponentType<P> | undefined;
  function request() {
    pending ??= fetch().then(
      (loaded) => {
        screen = loaded;
        return { default: loaded };
      },
      (cause: unknown) => {
        // React.lazy keeps a rejection for good. A later visit needs another one.
        pending = undefined;
        waiting = undefined;
        throw new StationLoadError(id, cause);
      },
    );
    return pending;
  }
  return {
    id,
    load: () => request().then(() => undefined),
    view: () => screen ?? (waiting ??= lazy(request) as unknown as ComponentType<P>),
  };
}

type Idle = (run: () => void) => void;
const whenIdle: Idle = (run) => {
  if (typeof requestIdleCallback === 'function') requestIdleCallback(run, { timeout: 4000 });
  else setTimeout(run, 400);
};
function savesData() {
  const link = (globalThis.navigator as { connection?: { saveData?: boolean } } | undefined)
    ?.connection;
  return link?.saveData === true;
}

/**
 * Fetches the other stations one at a time while the bridge is idle, so that a
 * change of station stays immediate. Returns a function that stops the queue.
 * A failure is silent here: the station asks again when the player opens it.
 */
export function warmUp(
  stations: readonly Pick<Station<never>, 'load'>[],
  { idle = whenIdle, frugal = savesData }: { idle?: Idle; frugal?: () => boolean } = {},
) {
  let live = true;
  const queue = [...stations];
  function next() {
    if (!live) return;
    const station = queue.shift();
    if (station) void station.load().then(schedule, schedule);
  }
  function schedule() {
    if (live && queue.length) idle(next);
  }
  if (!frugal()) schedule();
  return () => {
    live = false;
  };
}
