/** @spec docs/BACKLOG.md#O1-108 | docs/DAT.md §14.180 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.190 | docs/MANUAL_PLAN.md §10.168 */
/** @verifies docs/BACKLOG.md#O1-108 | docs/DAT.md §14.180 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.190 | docs/MANUAL_PLAN.md §10.168 */
/** @spec docs/BACKLOG.md#O1-107 | docs/BACKLOG.md#O5-39 | docs/DAT.md §14.180 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.190 | docs/MANUAL_PLAN.md §10.168 */
/** @verifies docs/BACKLOG.md#O1-107 | docs/BACKLOG.md#O5-39 | docs/DAT.md §14.180 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.190 | docs/MANUAL_PLAN.md §10.168 */
/** Every figure of a mounted screen with the words that name it. Two equal
 * entries are one fact said twice. */
import type { Found } from './liveScreen';

type Node = Found['childNodes'][number];
const DIGITS = /[−+-]?\d[\d.,\u202f\u00a0 ]*(?:k\b|kg\b|T\b|g\b|\s?%)?/g;
/** The words of a reading, in no order, so that « Adults 151k » equals « 151k Adults ». */
const wordsOf = (text: string) => (text.replace(DIGITS, ' ').toLowerCase().match(/\p{L}{2,}/gu) ?? []).sort().join(' ');
const figuresOf = (text: string) => (text.match(DIGITS) ?? []).map((figure) => figure.replace(/[\s\u202f\u00a0]/g, ''));
const text = (node: Node | Found) => node.textContent.replace(/[\u202f\u00a0]/g, ' ');
const isElement = (node: Node): node is Found => node.nodeType === 1;
/** Words that stand apart in the source stay apart in the reading. */
const spaced = (node: Node): string => isElement(node) ? node.childNodes.map(spaced).join(' ') : text(node);

/** Whose figure it is. The same building, people, trade or good
 * has the same name in every tab. */
const SUBJECTS = ['data-site', 'data-employer', 'data-people', 'data-folk', 'data-corner', 'data-resource'] as const;
const subjectOf = (element: Found) => {
  return SUBJECTS.flatMap((mark) => element.closest(`[${mark}]`)?.getAttribute(mark) ?? []).join(' ');
};

/** A cell is named by its row and its column. */
function cellEntry(cell: Found): string | null {
  const figures = figuresOf(text(cell));
  if (!figures.length) return null;
  const row = cell.closest('tr')!, head = cell.closest('table')!.querySelectorAll('thead th')[row.children.indexOf(cell)];
  return [subjectOf(cell), text(row.children[0]!), wordsOf(head?.textContent ?? ''), wordsOf(spaced(cell))].join(' | ') + ` = ${figures.join(' / ')}`;
}

/** Any other figure is named by the closest words around it. */
function labelOf(node: Node, root: Found): string {
  for (let at = node.parentElement; at && at !== root; at = at.parentElement) {
    const words = wordsOf(spaced(at));
    if (words) return `${subjectOf(at)} | ${words}`;
  }
  return '';
}

/** `skip` leaves out what repeats a figure for one reader only: the columns of
 * the forecast, told by their table, and the hidden description of a drawing. */
export function labelledFigures(root: Found, skip = '.ages-plot, span[hidden]'): string[] {
  const found: string[] = [];
  const walk = (node: Node) => {
    if (isElement(node)) {
      if (skip.split(', ').some((selector) => node.matches(selector))) return;
      const cell = node.localName === 'td' && cellEntry(node);
      if (cell) found.push(cell);
      if (node.localName !== 'td') node.childNodes.forEach(walk);
    } else if (node.nodeType === 3) {
      for (const figure of new Set(figuresOf(text(node)))) found.push(`${labelOf(node, root)} = ${figure}`);
    }
  };
  walk(root);
  return found;
}

export const twice = (entries: string[]) => [...new Set(entries.filter((entry, i) => entries.indexOf(entry) !== i))];
