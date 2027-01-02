/** @verifies docs/BACKLOG.md#O3-16 | docs/DAT.md §14.186 */
/** @verifies docs/BACKLOG.md#O1 | docs/AUDIO_PLAN.md §4–8 | docs/DESIGN_SYSTEM_APP.md §13/14.4 | docs/ASSET_PIPELINE.md §10.4 | docs/DAT.md §14.2 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ALL_EFFECT_KEYS, effectSources } from '@atg/shared';
import { EffectRack, orderCue } from './effects';

afterEach(() => vi.unstubAllGlobals());

describe('bridge order acknowledgement', () => {
  it('distinguishes refusals, hidden reads and orders for a vessel', () => {
    expect(orderCue('/ships/id/move', false)).toBe('reject');
    expect(orderCue('/ships/id/move', true)).toBe('thrust');
    expect(orderCue('/ships/id/land', true)).toBe('dock');
    expect(orderCue('/planets/id/build', true)).toBe('assembly');
    expect(orderCue('/comms/id/read', true)).toBeNull();
    expect(orderCue('/auth/login', false)).toBeNull();
    for (const ok of [true, false]) expect(orderCue('/channels/id/table', ok)).toBeNull();
  });
  it('maps every recording to both shipped codecs', () => {
    expect(new Set(ALL_EFFECT_KEYS).size).toBe(18);
    for (const key of ALL_EFFECT_KEYS)
      expect(effectSources(key)).toEqual([
        '/audio/effects/' + key + '.ogg',
        '/audio/effects/' + key + '.mp3',
      ]);
  });
  it('uses the alternative codec, shares decode and suppresses duplicate detents', async () => {
    const now = { currentTime: 1 };
    const decoder = vi.fn().mockRejectedValueOnce(Error('unsupported')).mockResolvedValue({});
    const start = vi.fn(),
      stop = vi.fn();
    const source = { start, stop, connect: vi.fn() };
    const ctx = {
      ...now,
      state: 'running',
      createGain: () => ({ gain: {}, connect: vi.fn() }),
      createBufferSource: () => source,
      decodeAudioData: decoder,
    };
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({ ok: true, arrayBuffer: async () => new ArrayBuffer(16) }),
    );
    const rack = new EffectRack(ctx as unknown as AudioContext, {} as GainNode);
    await rack.play('detent');
    expect(decoder).toHaveBeenCalledTimes(2);
    expect(fetch).toHaveBeenNthCalledWith(2, '/audio/effects/detent.mp3', expect.anything());
    await rack.play('detent');
    expect(start).toHaveBeenCalledTimes(1);
    ctx.currentTime += 0.2;
    await rack.play('detent');
    expect(start).toHaveBeenCalledTimes(2);
    expect(decoder).toHaveBeenCalledTimes(2);
    rack.dispose();
    expect(stop).toHaveBeenCalled();
  });
});
