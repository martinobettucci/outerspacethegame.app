/** @spec docs/BACKLOG.md#O5-38 | docs/BACKLOG.md#O1-109 | docs/DESIGN_SYSTEM_APP.md §§14.174, 14.192 */
/** The reading of a search field, without its screen: a chart can use it and
 * carry no style of the list of worlds. */

/** Folds case, accents, French ligatures, curly apostrophes and extra spaces. */
export function normalizeSearch(text: string): string {
  return text
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/œ/g, 'oe')
    .replace(/æ/g, 'ae')
    .replace(/[’ʼ]/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
}
