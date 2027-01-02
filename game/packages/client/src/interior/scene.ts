/** @spec docs/BACKLOG.md#O1-76 | docs/DAT.md §14.96 */

/** A browser remembers that a module did not arrive, and refuses it again without
 * asking the server. The same file at an address never seen is asked for again. */
export function freshAddress(error: unknown, stamp: number): string | null {
  const address = /https?:\/\/\S+/.exec(error instanceof Error ? error.message : '')?.[0];
  return address ? `${address}${address.includes('?') ? '&' : '?'}again=${stamp}` : null;
}
export async function loadScene<M>(first: () => Promise<M>, again: (address: string) => Promise<M>): Promise<M> {
  try {
    return await first();
  } catch (e) {
    const address = freshAddress(e, Date.now());
    if (!address) throw e;
    return again(address);
  }
}
