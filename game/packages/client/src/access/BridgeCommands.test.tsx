/** @verifies docs/BACKLOG.md#O1-33 | docs/OVERHAUL.md §O1.33 | docs/DESIGN_SYSTEM_APP.md §8/14.47 | docs/MANUAL_PLAN.md §10.25 | CLAUDE.md §22/23 */
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { BridgeCommands } from './BridgeCommands';
import type { BridgeCommandsProps } from './BridgeCommands';
import type { CommandItem } from './commandIndex';

const ITEMS: readonly CommandItem[] = [
  { id: 'map', key: 'M', title: 'Star map', hint: 'Open the map' },
  { id: 'fleet', key: 'Ctrl+F', title: 'Fleet', hint: 'Crews and ships' },
  { id: 'core', key: '↑', title: 'Reactor core', hint: 'Locked', disabled: true },
];

function render(props: Partial<BridgeCommandsProps> = {}): string {
  return renderToStaticMarkup(
    <BridgeCommands items={ITEMS} lang="en" activeId={null} onPick={() => {}} {...props} />,
  );
}

const optionTags = (html: string): readonly string[] => html.match(/<li\b[^>]*>/gu) ?? [];

function attribute(tag: string | undefined, name: string): string | undefined {
  return tag?.match(new RegExp(` ${name}="([^"]*)"`, 'u'))?.[1];
}

describe('BridgeCommands, server rendering', () => {
  it('ties the search field to its listbox', () => {
    const html = render();
    const input = html.match(/<input\b[^>]*>/u)?.[0];
    const list = html.match(/<ul\b[^>]*>/u)?.[0];
    expect(attribute(input, 'role')).toBe('combobox');
    expect(attribute(input, 'aria-expanded')).toBe('true');
    expect(attribute(list, 'role')).toBe('listbox');
    expect(attribute(list, 'id')).toBeTruthy();
    expect(attribute(input, 'aria-controls')).toBe(attribute(list, 'id'));
    expect(attribute(html.match(/<label\b[^>]*>/u)?.[0], 'for')).toBe(attribute(input, 'id'));
  });

  it('starts without a cursor and picks nothing', () => {
    const onPick = vi.fn();
    const html = render({ activeId: 'map', onPick });
    expect(html).not.toContain('aria-activedescendant');
    expect(html).not.toContain('data-cursor');
    expect(onPick).not.toHaveBeenCalled();
  });

  it('renders one option per command, with a spoken shortcut', () => {
    const options = optionTags(render());
    expect(options).toHaveLength(3);
    expect(options.every((tag) => attribute(tag, 'role') === 'option')).toBe(true);
    expect(attribute(options[1], 'aria-label')).toBe('Fleet, control F, Crews and ships');
    expect(attribute(options[2], 'aria-label')).toBe('Reactor core, up arrow, Locked');
  });

  it('marks the current command in the semantics and in the text', () => {
    const html = render({ activeId: 'fleet' });
    expect(optionTags(html).map((tag) => attribute(tag, 'aria-selected'))).toEqual([
      'false',
      'true',
      'false',
    ]);
    expect(html).toContain('>Current<');
    expect(render({ activeId: 'unknown' })).not.toContain('aria-selected="true"');
  });

  it('marks disabled commands in the semantics and in the text', () => {
    const html = render();
    expect(optionTags(html).map((tag) => attribute(tag, 'aria-disabled'))).toEqual([
      undefined,
      undefined,
      'true',
    ]);
    expect(html).toContain('>Unavailable<');
  });

  it('speaks French, language attribute included', () => {
    const html = render({ lang: 'fr', activeId: 'map' });
    expect(attribute(html.match(/<section\b[^>]*>/u)?.[0], 'lang')).toBe('fr');
    expect(html).toContain('Commandes de passerelle');
    expect(html).toContain('>Actuelle<');
    expect(html).toContain('>Indisponible<');
    expect(html).toContain('3 commandes');
    expect(html).toContain('flèche haut');
  });

  it('explains an empty catalogue without leaving an empty listbox', () => {
    const html = render({ items: [] });
    expect(html).toContain('No commands on this channel.');
    expect(html).toContain('aria-expanded="false"');
    expect(html).not.toContain('role="listbox"');
    expect(html).not.toContain('aria-controls');
    expect(render({ items: [], lang: 'fr' })).toContain('Aucune commande sur ce canal.');
  });

  it('keeps DOM ids unique with duplicate ids, and selects only one', () => {
    const twin: CommandItem = { id: 'same id', key: 'S', title: 'Scan', hint: '' };
    const options = optionTags(render({ items: [twin, twin], activeId: 'same id' }));
    const ids = options.map((tag) => attribute(tag, 'id'));
    expect(new Set(ids).size).toBe(2);
    expect(ids.every((id) => id !== undefined && !/\s/u.test(id))).toBe(true);
    expect(options.map((tag) => attribute(tag, 'aria-selected'))).toEqual(['true', 'false']);
  });

  it('escapes the text supplied by the host', () => {
    const html = render({
      items: [{ id: 'x', key: '<', title: '<img src=x>', hint: 'a & b' }],
    });
    expect(html).not.toContain('<img');
    expect(html).toContain('&lt;img src=x&gt;');
  });
});
