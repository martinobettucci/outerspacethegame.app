/** @spec docs/BACKLOG.md#O6-46 | docs/DAT.md §14.69 */
/** @verifies docs/BACKLOG.md#O6-46 | docs/DAT.md §14.69 */
import { describe, expect, it } from 'vitest';
import { requestId } from './requestId';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const plain = { getRandomValues: <T extends ArrayBufferView | null>(array: T) => crypto.getRandomValues(array as never) as T };

describe('Order identifiers', () => {
  it('uses the browser identifier when it exists', () => {
    expect(requestId()).toMatch(UUID);
  });
  it('makes valid and distinct identifiers on a plain network address', () => {
    const made = Array.from({ length: 200 }, () => requestId(plain));
    for (const id of made) expect(id).toMatch(UUID);
    expect(new Set(made).size).toBe(200);
  });
});
