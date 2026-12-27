/** @verifies docs/BACKLOG.md#O1-80 | docs/DESIGN_SYSTEM_APP.md §14.137 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ACCESS_STORAGE_KEY, decodeProfile } from './accessProfile';

function device(reduced: boolean) {
  const listeners = new Set<() => void>();
  const query = {
    matches: reduced,
    addEventListener: (_: 'change', fn: () => void) => listeners.add(fn),
    removeEventListener: (_: 'change', fn: () => void) => listeners.delete(fn),
  };
  vi.stubGlobal('matchMedia', () => query);
  return {
    change(next: boolean) {
      query.matches = next;
      for (const fn of [...listeners]) fn();
    },
  };
}

function memory(profile?: object) {
  const entries = new Map<string, string>();
  if (profile) entries.set(ACCESS_STORAGE_KEY, JSON.stringify({ v: 1, profile }));
  return {
    getItem: (key: string) => entries.get(key) ?? null,
    setItem: (key: string, value: string) => void entries.set(key, value),
    read: () => decodeProfile(entries.get(ACCESS_STORAGE_KEY) ?? null),
  };
}

function page() {
  const attributes = new Map<string, string>();
  const handlers: ((event: unknown) => void)[] = [];
  return {
    root: { setAttribute: (name: string, value: string) => void attributes.set(name, value) },
    view: { addEventListener: (_: string, fn: (event: unknown) => void) => void handlers.push(fn) },
    motion: () => attributes.get('data-motion'),
    storage(key: string | null) {
      for (const fn of handlers) fn({ key });
    },
  };
}

async function load() {
  vi.resetModules();
  return { ...(await import('./motionChoice')), ...(await import('./motionSignal')) };
}

afterEach(() => vi.unstubAllGlobals());

describe('the root of the page', () => {
  it.each([
    { reduced: false, motion: undefined, expected: 'full' },
    { reduced: true, motion: undefined, expected: 'reduce' },
    { reduced: true, motion: 'system', expected: 'reduce' },
    { reduced: true, motion: 'full', expected: 'full' },
    { reduced: false, motion: 'reduce', expected: 'reduce' },
  ])('reads $expected at once with device $reduced and choice $motion', async ({ reduced, motion, expected }) => {
    device(reduced);
    const host = page();
    const { startMotion } = await load();
    startMotion(host.root, host.view, memory(motion ? { motion } : undefined));
    expect(host.motion()).toBe(expected);
  });

  it('follows the device and the choice at once, before anyone else is told', async () => {
    const system = device(false);
    const host = page();
    const { startMotion, motionSignal, setMotion } = await load();
    startMotion(host.root, host.view, memory());
    const seen: (string | undefined)[] = [];
    motionSignal().addEventListener('change', () => seen.push(host.motion()));
    system.change(true);
    setMotion('full');
    setMotion('reduce');
    system.change(false);
    setMotion('system');
    expect(seen).toEqual(['reduce', 'full', 'reduce', 'full']);
  });

  it('follows the choice made in another tab', async () => {
    device(true);
    const host = page();
    const store = memory();
    const { startMotion } = await load();
    startMotion(host.root, host.view, store);
    store.setItem(ACCESS_STORAGE_KEY, JSON.stringify({ v: 1, profile: { motion: 'full' } }));
    host.storage('another.key');
    expect(host.motion()).toBe('reduce');
    host.storage(ACCESS_STORAGE_KEY);
    expect(host.motion()).toBe('full');
  });
});

describe('the key of a held picture', () => {
  it('keeps the choice on the device and leaves the other settings', async () => {
    device(true);
    const store = memory({ contrast: 'high', text: 120, hotkeys: false });
    const { chooseMotion, motionHold } = await load();
    chooseMotion('full', store);
    expect(motionHold()).toBe(null);
    expect(store.read()).toMatchObject({ motion: 'full', contrast: 'high', text: 120, hotkeys: false });
  });

  it('still plays when the device refuses to keep anything', async () => {
    device(true);
    const { chooseMotion, motionHold } = await load();
    chooseMotion('full', null);
    expect(motionHold()).toBe(null);
  });
});
