/** @verifies docs/BACKLOG.md#O6-72 | docs/DAT.md §14.88 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { api } from './api';

afterEach(() => vi.unstubAllGlobals());

describe('reading the company of a Crusader', () => {
  it('tells the server the destination and the hulls kept behind, so that it names each load', async () => {
    const asked: string[] = [];
    vi.stubGlobal('fetch', async (url: string) => {
      asked.push(url);
      return new Response('{"hulls":[]}', { headers: { 'content-type': 'application/json' } });
    });
    await api.company('carrier', true, 'world', ['a', 'b']);
    await api.company('carrier', false);
    expect(asked[0]).toContain('/ships/carrier/company?planet=1&to=world&keep=a,b');
    expect(asked[1]!.endsWith('/ships/carrier/company?planet=0')).toBe(true);
  });
});
