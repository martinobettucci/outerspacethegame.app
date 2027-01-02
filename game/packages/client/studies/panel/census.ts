/** @spec docs/BACKLOG.md#O1-110 | docs/DESIGN_SYSTEM_APP.md §14.196 */
/** @verifies docs/BACKLOG.md#O1-110 | docs/DESIGN_SYSTEM_APP.md §14.196 */
/** What an eye reads in a building panel: its blocks from top to bottom, the
 * facts written twice and the shapes of its keys. It reads any document tree. */
interface Node { nodeType: number; nodeValue: string | null; childNodes: ArrayLike<Node>; parentNode: Node | null }
interface Tag extends Node {
  localName: string; className: string; id: string; children: ArrayLike<Tag>; open?: boolean;
  getAttribute(name: string): string | null; hasAttribute(name: string): boolean;
}
const isTag = (node: Node): node is Tag => node.nodeType === 1;
const classes = (tag: Tag) => (tag.getAttribute('class') ?? '').split(/\s+/).filter(Boolean);
const opened = (tag: Tag) => !!tag.open || tag.hasAttribute('open');

/** Text the eye never sees, or a list that shows one line at a time. */
const unseen = (tag: Tag) => tag.hasAttribute('hidden') || ['option', 'style', 'title', 'canvas'].includes(tag.localName) ||
  classes(tag).some((name) => name === 'site-stage__spoken' || name === 'crew-slider__ends') || tag.localName === 'svg';

export interface Phrase { text: string; under: Tag }
/** Every run of text, one for each element that holds some. A folded part is not read. */
export function phrases(root: Tag, folded = false): Phrase[] {
  const found: Phrase[] = [];
  const visit = (tag: Tag) => {
    if (unseen(tag)) return;
    let run = '';
    for (const child of Array.from(tag.childNodes)) {
      if (!isTag(child)) { run += child.nodeValue ?? ''; continue; }
      if (tag.localName === 'details' && child.localName !== 'summary' && !opened(tag) && !folded) continue;
      // The key figure stands on the closed line only.
      if (classes(child).includes('panel-block__figure') && (folded || opened(child.parentNode!.parentNode as Tag))) continue;
      visit(child);
    }
    const text = run.replace(/\s+/g, ' ').trim();
    if (text) found.push({ text, under: tag });
  };
  visit(root);
  return found;
}

const within = (tag: Node | null, name: string): boolean => !!tag && ((isTag(tag) && classes(tag).includes(name)) || within(tag.parentNode, name));
/** A thousand of people, a mass, a share, a wait: numbers of two digits and more, with their unit.
 * The name of a key is not a fact: two sliders may bear the same one. */
const FIGURE = /[−+]?\d(?:[\d,.]| (?=\d{3}(?!\d)))*\s?(?:k|%|T|pc|hp|PV|HP|d|j|h)?(?![\w])/g;
export function doubles(root: Tag, folded = false): string[] {
  const seen = new Map<string, Set<Tag>>();
  const add = (key: string, under: Tag) => seen.set(key, (seen.get(key) ?? new Set()).add(under));
  for (const { text, under } of phrases(root, folded)) {
    // The cells of a table, the goods of one line and the bills repeat a figure by nature.
    if (['about-levels', 'sky-output', 'shift-forecast', 'farm-line__flows', 'cost', 'cmd-cost', 'ls-factor-list', 'cmd-fabrication-catalog', 'panel-rooms'].some((list) => within(under, list))) continue;
    const control = under.localName === 'button' || under.localName === 'label';
    if (!control && /[a-zà-ÿ]{3}/i.test(text) && text.length > 11) add(text.toLowerCase().replace(/[\s.:]+$/, ''), under);
    for (const figure of text.match(FIGURE) ?? []) if (figure.replace(/\D/g, '').length > 1) add(figure.trim(), under);
  }
  return [...seen].filter(([, places]) => places.size > 1).map(([key, places]) => `${key} ×${places.size}`);
}

/** The first words of each part of the panel, from top to bottom. */
export function parts(panel: Tag): string[] {
  return Array.from(panel.children).filter((tag) => !unseen(tag)).map((tag) => {
    const name = tag.getAttribute('data-block') ?? tag.getAttribute('data-testid') ?? classes(tag).at(-1) ?? tag.localName;
    return name.replace(/^(ls|cmd)-/, '');
  });
}

/** The different shapes of a key, a list and a field in the panel. */
export function shapes(panel: Tag): string[] {
  const found = new Set<string>();
  const visit = (tag: Tag) => {
    if (['button', 'select', 'input', 'summary'].includes(tag.localName) && !classes(tag).some((name) => /help|icon-button/.test(name))) {
      const look = classes(tag).filter((name) => !/--block$|^site-zoom$/.test(name)).join('.');
      found.add(tag.localName + (look ? '.' + look : '') + (tag.getAttribute('type') === 'range' ? '[range]' : ''));
    }
    for (const child of Array.from(tag.children)) visit(child);
  };
  visit(panel);
  return [...found].sort();
}
