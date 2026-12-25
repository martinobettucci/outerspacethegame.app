/** @verifies docs/BACKLOG.md#O1-63 | docs/DESIGN_SYSTEM_APP.md §14.5 | docs/DESIGN_SYSTEM.md §7 | docs/MANUAL_PLAN.md §5 */
import { describe, expect, it } from 'vitest';
import { holdsSomething, type Fragment } from './bankContents';

type Attributes = Record<string, string | true>;
type Node = Fragment & { tag?: string; attributes?: Attributes; parent?: Node };

/** Only the selectors the reading uses, on plain objects: the suite has no DOM. */
function one(node: Node, selector: string): boolean {
  if (selector === 'section>strong:first-child')
    return node.tag === 'strong' && node.parent?.tag === 'section' && node.parent.childNodes[0] === node;
  if (selector === ':disabled') {
    for (let at: Node | undefined = node; at; at = at.parent)
      if (at.attributes?.disabled && (at === node || at.tag === 'fieldset')) return true;
    return false;
  }
  const [, tag, name, value] = /^([a-z0-9]*)(?:\[([a-z-]+)(?:=([a-z]+))?\])?$/.exec(selector)!;
  const held = name === undefined ? undefined : node.attributes?.[name];
  return (!tag || node.tag === tag) && (name === undefined || (held !== undefined && (value === undefined || held === value)));
}
const text = (s: string): Node => ({ nodeType: 3, nodeName: '#text', textContent: s, childNodes: [] });
function el(tag: string, attributes: Attributes = {}, ...children: (Node | string)[]): Node {
  const childNodes = children.map((c) => (typeof c === 'string' ? text(c) : c));
  const node: Node = {
    nodeType: 1, nodeName: tag.toUpperCase(), tag, attributes, childNodes,
    textContent: childNodes.map((c) => c.textContent).join(''),
    matches: (list) => list.split(',').some((s) => one(node, s)),
  };
  for (const child of childNodes) child.parent = node;
  return node;
}
const off = { disabled: true } as const;

describe('What makes a tab of the ship panel worth listing', () => {
  it.each([
    ['an order that can be given', el('button', {}, 'Refuel')],
    ['a field to fill', el('div', {}, el('label', {}, 'Tonnes', el('input')))],
    ['a reading', el('section', {}, el('strong', {}, 'Settlers'), el('p', {}, '12 aboard'))],
    ['a gauge without words', el('section', {}, el('div', { role: 'progressbar' }))],
    ['a timer', el('span', { role: 'timer' })],
    ['a locked order with its reason', el('section', {}, el('button', off, 'Collect'), el('p', {}, 'The hold is full'))],
    ['one live order among locked ones', el('section', {}, el('button', off, 'Dock'), el('button', {}, 'Escort'))],
  ])('lists %s', (_, node) => expect(holdsSomething(node)).toBe(true));

  it.each([
    ['its own title', el('h3', {}, 'Cargo & equipment')],
    ['an empty group', el('section', {}, el('strong', {}, 'Market'))],
    ['blank text', el('div', {}, '  \n ')],
    ['locked orders alone', el('section', {}, el('strong', {}, 'Berth'), el('button', off, 'Dock'))],
    ['a locked field and its name', el('label', {}, 'Tonnes', el('input', off))],
    ['a locked list', el('select', off, el('option', {}, 'ore'))],
    ['a locked set of fields', el('fieldset', off, el('legend', {}, 'Anchor'), el('button', {}, 'Pump'))],
    ['a hidden reading', el('p', { hidden: true }, 'Hull')],
    ['a drawing', el('svg', {}, el('title', {}, 'Lock'))],
    ['a decoration', el('span', { 'aria-hidden': 'true' }, '·')],
  ])('does not list %s', (_, node) => expect(holdsSomething(node)).toBe(false));
});
