/** @verifies docs/BACKLOG.md#O1-33 | docs/OVERHAUL.md §O1.33 | docs/DESIGN_SYSTEM_APP.md §8/14.47 | docs/MANUAL_PLAN.md §10.25 | CLAUDE.md §22/23 */
/** @verifies docs/BACKLOG.md#O1-80 | docs/DESIGN_SYSTEM_APP.md §14.137 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/** Minimal `MediaQueryList`: live `matches`, set-like listeners, manual events. */
class FakeMediaQueryList {
  matches: boolean;
  private readonly listeners = new Set<() => void>();

  constructor(matches: boolean) {
    this.matches = matches;
  }

  get listenerCount(): number {
    return this.listeners.size;
  }

  addEventListener(_type: 'change', fn: () => void): void {
    this.listeners.add(fn);
  }

  removeEventListener(_type: 'change', fn: () => void): void {
    this.listeners.delete(fn);
  }

  /** Changes the OS setting and delivers the event. */
  change(matches: boolean): void {
    this.matches = matches;
    this.fire();
  }

  fire(): void {
    for (const fn of [...this.listeners]) fn();
  }
}

/** Installs a fake `matchMedia` and returns the query and the spy. */
function installSystem(matches: boolean) {
  const query = new FakeMediaQueryList(matches);
  const matchMedia = vi.fn((_query: string) => query);
  vi.stubGlobal('matchMedia', matchMedia);
  return { query, matchMedia };
}

/** Loads a fresh copy of the module, so that no state leaks between tests. */
async function loadModule() {
  vi.resetModules();
  return import('./motionSignal');
}

beforeEach(() => {
  // Same starting point in the node and DOM test environments.
  vi.stubGlobal('matchMedia', undefined);
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('loading and laziness', () => {
  it('does not query the system until a value is needed', async () => {
    const { matchMedia } = installSystem(false);
    const { motionSignal, setMotion } = await loadModule();

    const signal = motionSignal();
    setMotion('reduce');
    setMotion('system');
    expect(matchMedia).not.toHaveBeenCalled();

    expect(signal.matches).toBe(false);
    expect(matchMedia).toHaveBeenCalledTimes(1);
    expect(matchMedia).toHaveBeenCalledWith('(prefers-reduced-motion: reduce)');
  });

  it('uses a single query across reads and subscription cycles', async () => {
    const { matchMedia } = installSystem(false);
    const { motionSignal } = await loadModule();
    const signal = motionSignal();
    const listener = vi.fn();

    for (let i = 0; i < 3; i += 1) {
      signal.addEventListener('change', listener);
      expect(signal.matches).toBe(false);
      signal.removeEventListener('change', listener);
    }

    expect(matchMedia).toHaveBeenCalledTimes(1);
  });

  it('works without matchMedia, as on a server', async () => {
    const { motionSignal, setMotion } = await loadModule();
    const signal = motionSignal();
    const listener = vi.fn();

    expect(signal.matches).toBe(false);
    signal.addEventListener('change', listener);
    setMotion('reduce');

    expect(signal.matches).toBe(true);
    expect(listener).toHaveBeenCalledTimes(1);
    expect(() => signal.removeEventListener('change', listener)).not.toThrow();
  });

  it('uses matchMedia if it appears after the first read', async () => {
    const { motionSignal } = await loadModule();
    expect(motionSignal().matches).toBe(false);

    installSystem(true);
    expect(motionSignal().matches).toBe(true);
  });

  it('returns one shared signal whose methods can be detached', async () => {
    installSystem(false);
    const { motionSignal, setMotion } = await loadModule();
    expect(motionSignal()).toBe(motionSignal());

    const { addEventListener, removeEventListener } = motionSignal();
    const listener = vi.fn();
    addEventListener('change', listener);
    setMotion('reduce');
    removeEventListener('change', listener);
    setMotion('system');

    expect(listener).toHaveBeenCalledTimes(1);
  });
});

describe('effective value', () => {
  it.each([
    { system: false, local: 'system', expected: false },
    { system: false, local: 'reduce', expected: true },
    { system: true, local: 'system', expected: true },
    { system: true, local: 'reduce', expected: true },
    { system: false, local: 'full', expected: false },
    { system: true, local: 'full', expected: false },
  ] as const)(
    'is $expected when the OS reduction is $system and the preference is $local',
    async ({ system, local, expected }) => {
      installSystem(system);
      const { motionSignal, setMotion } = await loadModule();
      setMotion(local);
      expect(motionSignal().matches).toBe(expected);
    },
  );

  it('stays live after the last listener has been removed', async () => {
    const { query } = installSystem(false);
    const { motionSignal } = await loadModule();
    const signal = motionSignal();
    const listener = vi.fn();
    signal.addEventListener('change', listener);
    signal.removeEventListener('change', listener);

    query.matches = true;
    expect(signal.matches).toBe(true);
    query.matches = false;
    expect(signal.matches).toBe(false);
    expect(listener).not.toHaveBeenCalled();
  });
});

describe('why a picture is held', () => {
  it.each([
    { system: false, local: 'system', held: null },
    { system: true, local: 'system', held: 'device' },
    { system: false, local: 'reduce', held: 'choice' },
    { system: true, local: 'reduce', held: 'choice' },
    { system: false, local: 'full', held: null },
    { system: true, local: 'full', held: null },
  ] as const)('is $held with device $system and choice $local', async ({ system, local, held }) => {
    installSystem(system);
    const { motionHold, motionPreference, deviceAsksLessMotion, setMotion } = await loadModule();
    setMotion(local);
    expect(motionHold()).toBe(held);
    expect(motionPreference()).toBe(local);
    expect(deviceAsksLessMotion()).toBe(system);
  });

  it('tells a watcher every change of device or choice, even when the picture stays held', async () => {
    const { query } = installSystem(true);
    const { motionSignal, motionHold, setMotion, subscribeMotion } = await loadModule();
    const edges = vi.fn();
    const seen: (string | null)[] = [];
    motionSignal().addEventListener('change', edges);
    const stop = subscribeMotion(() => seen.push(motionHold()));

    setMotion('reduce');
    setMotion('reduce');
    setMotion('system');
    expect(seen).toEqual(['choice', 'device']);
    expect(edges).not.toHaveBeenCalled();

    query.change(false);
    expect(seen).toEqual(['choice', 'device', null]);
    stop();
    query.change(true);
    expect(seen).toHaveLength(3);
    expect(edges).toHaveBeenCalledTimes(2);
  });

  it('holds one system listener for watchers and listeners together', async () => {
    const { query } = installSystem(false);
    const { motionSignal, subscribeMotion } = await loadModule();
    const listener = vi.fn();
    const stop = subscribeMotion(vi.fn());
    motionSignal().addEventListener('change', listener);
    expect(query.listenerCount).toBe(1);
    stop();
    expect(query.listenerCount).toBe(1);
    motionSignal().removeEventListener('change', listener);
    expect(query.listenerCount).toBe(0);
  });
});

describe('subscriptions', () => {
  it('registers a function once and removes it once', async () => {
    const { query } = installSystem(false);
    const { motionSignal } = await loadModule();
    const signal = motionSignal();
    const listener = vi.fn();
    signal.addEventListener('change', listener);
    signal.addEventListener('change', listener);

    query.change(true);
    expect(listener).toHaveBeenCalledTimes(1);

    signal.removeEventListener('change', listener);
    query.change(false);
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it('holds one system listener, released with the last subscription', async () => {
    const { query } = installSystem(false);
    const { motionSignal } = await loadModule();
    const signal = motionSignal();
    const first = vi.fn();
    const second = vi.fn();
    expect(query.listenerCount).toBe(0);

    signal.addEventListener('change', first);
    signal.addEventListener('change', second);
    expect(query.listenerCount).toBe(1);

    signal.removeEventListener('change', vi.fn());
    signal.removeEventListener('change', first);
    signal.removeEventListener('change', first);
    expect(query.listenerCount).toBe(1);

    signal.removeEventListener('change', second);
    expect(query.listenerCount).toBe(0);

    signal.addEventListener('change', first);
    expect(query.listenerCount).toBe(1);
  });

  it('does not replay changes that happened while nobody was listening', async () => {
    const { query } = installSystem(false);
    const { motionSignal, setMotion } = await loadModule();
    const signal = motionSignal();
    const listener = vi.fn();
    signal.addEventListener('change', listener);
    signal.removeEventListener('change', listener);

    query.matches = true;
    signal.addEventListener('change', listener);
    query.fire();
    setMotion('reduce');
    expect(listener).not.toHaveBeenCalled();

    setMotion('system');
    query.change(false);
    expect(listener).toHaveBeenCalledTimes(1);
  });
});

describe('edges', () => {
  it('notifies synchronously, once per change of the effective value', async () => {
    const { query } = installSystem(false);
    const { motionSignal, setMotion } = await loadModule();
    const signal = motionSignal();
    const seen: boolean[] = [];
    signal.addEventListener('change', () => seen.push(signal.matches));

    setMotion('reduce');
    expect(seen).toEqual([true]);
    setMotion('reduce');
    expect(seen).toEqual([true]);
    setMotion('system');
    expect(seen).toEqual([true, false]);
    query.change(true);
    expect(seen).toEqual([true, false, true]);
    query.fire();
    expect(seen).toEqual([true, false, true]);
  });

  it('is silent when one source changes while the other still reduces', async () => {
    const { query } = installSystem(false);
    const { motionSignal, setMotion } = await loadModule();
    setMotion('reduce');
    const listener = vi.fn();
    motionSignal().addEventListener('change', listener);

    query.change(true);
    setMotion('system');
    setMotion('reduce');
    query.change(false);
    expect(listener).not.toHaveBeenCalled();

    setMotion('system');
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it('does not repeat an edge when the system event arrives late', async () => {
    const { query } = installSystem(false);
    const { motionSignal, setMotion } = await loadModule();
    const listener = vi.fn();
    motionSignal().addEventListener('change', listener);

    query.matches = true; // The value is live before its event is delivered.
    setMotion('system');
    expect(listener).toHaveBeenCalledTimes(1);

    query.fire();
    expect(listener).toHaveBeenCalledTimes(1);
  });
});

describe('mutation during notification', () => {
  it('skips a listener removed earlier in the same cycle', async () => {
    installSystem(false);
    const { motionSignal, setMotion } = await loadModule();
    const signal = motionSignal();
    const removed = vi.fn();
    signal.addEventListener('change', () => signal.removeEventListener('change', removed));
    signal.addEventListener('change', removed);

    setMotion('reduce');
    expect(removed).not.toHaveBeenCalled();
  });

  it('delivers only later edges to a listener added during a cycle', async () => {
    installSystem(false);
    const { motionSignal, setMotion } = await loadModule();
    const signal = motionSignal();
    const added = vi.fn();
    signal.addEventListener('change', () => signal.addEventListener('change', added));

    setMotion('reduce');
    expect(added).not.toHaveBeenCalled();
    setMotion('system');
    expect(added).toHaveBeenCalledTimes(1);
  });

  it('treats a listener removed and re-added during a cycle as new', async () => {
    installSystem(false);
    const { motionSignal, setMotion } = await loadModule();
    const signal = motionSignal();
    const renewed = vi.fn();
    signal.addEventListener('change', () => {
      signal.removeEventListener('change', renewed);
      signal.addEventListener('change', renewed);
    });
    signal.addEventListener('change', renewed);

    setMotion('reduce');
    expect(renewed).not.toHaveBeenCalled();
  });

  it('survives the replacement of its only listener', async () => {
    const { query } = installSystem(false);
    const { motionSignal, setMotion } = await loadModule();
    const signal = motionSignal();
    const replacement = vi.fn();
    const original = vi.fn(() => {
      signal.removeEventListener('change', original);
      signal.addEventListener('change', replacement);
    });
    signal.addEventListener('change', original);

    setMotion('reduce');
    expect(replacement).not.toHaveBeenCalled();
    expect(query.listenerCount).toBe(1);

    setMotion('system');
    expect(original).toHaveBeenCalledTimes(1);
    expect(replacement).toHaveBeenCalledTimes(1);
  });
});

describe('reentrant preference changes', () => {
  it('finishes the current cycle before starting the next', async () => {
    installSystem(false);
    const { motionSignal, setMotion } = await loadModule();
    const signal = motionSignal();
    const log: string[] = [];
    let reentered = false;
    signal.addEventListener('change', () => {
      log.push('first:start');
      if (!reentered) {
        reentered = true;
        setMotion('system');
      }
      log.push('first:end');
    });
    signal.addEventListener('change', () => log.push(`second:${String(signal.matches)}`));

    setMotion('reduce');

    // `matches` is live, so the first cycle already shows the newer value.
    expect(log).toEqual([
      'first:start',
      'first:end',
      'second:false',
      'first:start',
      'first:end',
      'second:false',
    ]);
  });

  it('leaves no listener with a stale value when the preference flips back', async () => {
    installSystem(false);
    const { motionSignal, setMotion } = await loadModule();
    const signal = motionSignal();
    const seen: boolean[] = [];
    let releaseOnce = true;
    let reduceOnce = true;
    signal.addEventListener('change', () => {
      if (!releaseOnce) return;
      releaseOnce = false;
      setMotion('system');
    });
    signal.addEventListener('change', () => seen.push(signal.matches));
    signal.addEventListener('change', () => {
      if (!reduceOnce) return;
      reduceOnce = false;
      setMotion('reduce');
    });

    setMotion('reduce');

    // Three edges: reduce, system, reduce. The last read is the final value.
    expect(seen).toEqual([false, true, true]);
    expect(signal.matches).toBe(true);
  });

  it('includes a listener added before the reentrant edge', async () => {
    installSystem(false);
    const { motionSignal, setMotion } = await loadModule();
    const signal = motionSignal();
    const added = vi.fn();
    let reentered = false;
    signal.addEventListener('change', () => {
      if (reentered) return;
      reentered = true;
      signal.addEventListener('change', added);
      setMotion('system');
    });

    setMotion('reduce');
    expect(added).toHaveBeenCalledTimes(1);
  });

  it('starts no cycle for a reentrant call that changes nothing', async () => {
    installSystem(false);
    const { motionSignal, setMotion } = await loadModule();
    const listener = vi.fn(() => setMotion('reduce'));
    motionSignal().addEventListener('change', listener);

    setMotion('reduce');
    expect(listener).toHaveBeenCalledTimes(1);
  });
});

describe('failures', () => {
  it('reports a throwing listener and still notifies the others', async () => {
    installSystem(false);
    const reportError = vi.fn();
    vi.stubGlobal('reportError', reportError);
    const { motionSignal, setMotion } = await loadModule();
    const signal = motionSignal();
    const failure = new Error('listener failure');
    const healthy = vi.fn();
    signal.addEventListener('change', () => {
      throw failure;
    });
    signal.addEventListener('change', healthy);

    expect(() => setMotion('reduce')).not.toThrow();
    expect(reportError).toHaveBeenCalledWith(failure);
    expect(healthy).toHaveBeenCalledTimes(1);

    setMotion('system');
    expect(healthy).toHaveBeenCalledTimes(2);
  });

  it('falls back to console.error when reportError is missing', async () => {
    installSystem(false);
    vi.stubGlobal('reportError', undefined);
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const { motionSignal, setMotion } = await loadModule();
    const failure = new Error('listener failure');
    motionSignal().addEventListener('change', () => {
      throw failure;
    });

    setMotion('reduce');
    expect(consoleError).toHaveBeenCalledWith(failure);
  });

  it('survives a throwing matchMedia and calls it only once', async () => {
    const matchMedia = vi.fn((_query: string) => {
      throw new Error('blocked');
    });
    vi.stubGlobal('matchMedia', matchMedia);
    const { motionSignal, setMotion } = await loadModule();
    const signal = motionSignal();
    const listener = vi.fn();

    expect(signal.matches).toBe(false);
    signal.addEventListener('change', listener);
    setMotion('reduce');

    expect(signal.matches).toBe(true);
    expect(listener).toHaveBeenCalledTimes(1);
    setMotion('system');
    expect(signal.matches).toBe(false);
    expect(matchMedia).toHaveBeenCalledTimes(1);
  });

  it('keeps working when the query refuses event listeners', async () => {
    const { query } = installSystem(false);
    vi.spyOn(query, 'addEventListener').mockImplementation(() => {
      throw new Error('unsupported');
    });
    vi.spyOn(query, 'removeEventListener').mockImplementation(() => {
      throw new Error('unsupported');
    });
    const { motionSignal, setMotion } = await loadModule();
    const signal = motionSignal();
    const listener = vi.fn();

    expect(() => signal.addEventListener('change', listener)).not.toThrow();
    setMotion('reduce');
    expect(listener).toHaveBeenCalledTimes(1);

    setMotion('system');
    query.matches = true;
    expect(signal.matches).toBe(true);
    expect(() => signal.removeEventListener('change', listener)).not.toThrow();
  });
});
