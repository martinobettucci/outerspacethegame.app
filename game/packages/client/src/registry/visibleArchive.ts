/** @spec docs/BACKLOG.md#O5-5 | docs/OPTIONAL_SERVICES.md §1–2/4–5 | docs/GAME_BOOK.md §3/10/19 | docs/DESIGN_GUIDE.md §2/16/19 | docs/DAT.md §14.13/14.19 | docs/SCHEMA.md §081 | docs/OBSERVATORY.md §2 | docs/DESIGN_SYSTEM_APP.md §14.32/14.38 | docs/MANUAL_PLAN.md §10.17 */
/** Refresh up to the oldest slip in view. Dockets are permanent. Preserve
 * the server cursor if a concurrent confirmation grew the first page. */
export async function visibleArchive<T extends { history: { id: string }[]; more: string | null }>(
  fetchPage: (before?: string) => Promise<T>,
  through?: string,
  before?: string,
): Promise<T> {
  const seen = new Set<string>();
  const combined: T['history'] = [];
  let cursor = before;
  for (;;) {
    if (cursor && seen.has(cursor)) throw Error('Repeated archive cursor');
    if (cursor) seen.add(cursor);
    const page = await fetchPage(cursor);
    for (const entry of page.history) combined.push(entry);
    if (!through || page.history.some((d) => d.id === through) || !page.more)
      return { ...page, history: combined };
    cursor = page.more;
  }
}
