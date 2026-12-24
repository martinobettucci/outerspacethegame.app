/** @verifies docs/BACKLOG.md#O4-17 | docs/COMBAT.md §28 | docs/ANIMATION.md §14 | docs/DESIGN_SYSTEM_APP.md §14.77 | docs/MANUAL_PLAN.md §10.57 | docs/DAT.md §14.58 */
import { Children, isValidElement, type ReactElement, type ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import {
  SQUAD_OBJECTIVES,
  SquadDirective,
  SquadDirectiveView,
  squadDirectiveCopy,
  type SquadDirectiveCopy,
  type SquadDirectiveLang,
  type SquadDirectiveProps,
} from './SquadDirective';

const LANGS: readonly SquadDirectiveLang[] = ['en', 'fr'];

const STATES = LANGS.flatMap((lang) =>
  SQUAD_OBJECTIVES.flatMap((objective) =>
    [false, true].map((veteran) => ({ lang, objective, veteran })),
  ),
);

function propsWith(overrides: Partial<SquadDirectiveProps> = {}): SquadDirectiveProps {
  return {
    lang: 'en',
    objective: 'secure',
    onChoose: () => undefined,
    veteran: false,
    onVeteran: () => undefined,
    ...overrides,
  };
}

function markup(overrides: Partial<SquadDirectiveProps> = {}): string {
  return renderToStaticMarkup(<SquadDirective {...propsWith(overrides)} />);
}

/* Markup helpers: enough for React's own regular, double-quoted output. */

function openingTags(html: string, name: string): string[] {
  return [...html.matchAll(new RegExp(`<${name}\\b[^>]*>`, 'g'))].map((match) => match[0]);
}

function attribute(tag: string, name: string): string | undefined {
  return new RegExp(`\\s${name}="([^"]*)"`).exec(tag)?.[1];
}

function inputs(html: string, type: 'radio' | 'checkbox'): string[] {
  return openingTags(html, 'input').filter((tag) => attribute(tag, 'type') === type);
}

function isChecked(tag: string): boolean {
  return attribute(tag, 'checked') !== undefined;
}

function textOfId(html: string, id: string | undefined): string | undefined {
  if (id === undefined) return undefined;
  const start = html.indexOf(` id="${id}"`);
  return start < 0 ? undefined : /^[^>]*>([^<]*)</.exec(html.slice(start))?.[1];
}

function copyStrings(copy: SquadDirectiveCopy): string[] {
  return [
    copy.panel,
    copy.bank,
    ...SQUAD_OBJECTIVES.map((objective) => copy.objectives[objective]),
    copy.veteran,
    copy.veteranNote,
  ];
}

/* Element-tree helper: resolves the hook-free components to reach the inputs' handlers. */

type UnknownProps = Readonly<Record<string, unknown>>;

function hostElements(root: ReactNode): ReactElement<UnknownProps>[] {
  const found: ReactElement<UnknownProps>[] = [];
  const visit = (node: ReactNode): void => {
    Children.forEach(node, (child) => {
      if (!isValidElement<UnknownProps>(child)) return;
      if (typeof child.type === 'function') {
        const render = child.type as (props: UnknownProps) => ReactNode;
        visit(render(child.props));
        return;
      }
      found.push(child);
      visit(child.props.children as ReactNode);
    });
  };
  visit(root);
  return found;
}

function changeInput(props: SquadDirectiveProps, match: (input: UnknownProps) => boolean): void {
  const input = hostElements(<SquadDirectiveView {...props} baseId="test" />).find(
    (element) => element.type === 'input' && match(element.props),
  );
  if (input === undefined) throw new Error('No matching input');
  (input.props.onChange as () => void)();
}

describe('squadDirectiveCopy', () => {
  it('keeps the bank order stable', () => {
    expect(SQUAD_OBJECTIVES).toEqual(['secure', 'jam', 'evacuate']);
  });

  it.each(LANGS)('has complete, distinct copy in %s', (lang) => {
    const strings = copyStrings(squadDirectiveCopy[lang]);
    expect(strings.every((text) => text.trim() === text && text.length > 0)).toBe(true);
    expect(new Set(strings).size).toBe(strings.length);
  });

  it('translates every string', () => {
    const french = copyStrings(squadDirectiveCopy.fr);
    copyStrings(squadDirectiveCopy.en).forEach((text, index) => {
      expect(french[index]).not.toBe(text);
    });
  });

  it('presents the veteran as optional', () => {
    expect(squadDirectiveCopy.en.veteranNote).toMatch(/optional/i);
    expect(squadDirectiveCopy.fr.veteranNote).toMatch(/facultatif/i);
  });

  it.each(LANGS)('mentions no figure, speed or multiplier in %s', (lang) => {
    const text = copyStrings(squadDirectiveCopy[lang]).join('\n');
    expect(text).not.toMatch(/\d|×|speed|multipl|accel|accél|vitesse/i);
  });
});

describe('SquadDirective markup', () => {
  it.each(STATES)('reflects $lang / $objective / veteran $veteran', (state) => {
    const html = markup(state);
    const radios = inputs(html, 'radio');
    const switches = inputs(html, 'checkbox');

    expect(radios.map((tag) => attribute(tag, 'value'))).toEqual([...SQUAD_OBJECTIVES]);
    expect(radios.filter(isChecked).map((tag) => attribute(tag, 'value'))).toEqual([
      state.objective,
    ]);
    expect(switches).toHaveLength(1);
    expect(switches.map(isChecked)).toEqual([state.veteran]);
  });

  it.each(LANGS)('names the instrument, group and switch in %s', (lang) => {
    const html = markup({ lang });
    const copy = squadDirectiveCopy[lang];
    const containers = openingTags(html, 'div');
    const panel = containers.find((tag) => attribute(tag, 'role') === 'group') ?? '';
    const bank = containers.find((tag) => attribute(tag, 'role') === 'radiogroup') ?? '';
    const veteran = inputs(html, 'checkbox')[0] ?? '';

    expect(attribute(panel, 'aria-label')).toBe(copy.panel);
    expect(attribute(panel, 'lang')).toBe(lang);
    expect(textOfId(html, attribute(bank, 'aria-labelledby'))).toBe(copy.bank);
    expect(attribute(veteran, 'role')).toBe('switch');
    expect(textOfId(html, attribute(veteran, 'aria-labelledby'))).toBe(copy.veteran);
    expect(textOfId(html, attribute(veteran, 'aria-describedby'))).toBe(copy.veteranNote);
  });

  it.each(LANGS)('puts each objective name inside the label of its radio in %s', (lang) => {
    const labels = [...markup({ lang }).matchAll(/<label\b.*?<\/label>/g)].map((match) => match[0]);
    SQUAD_OBJECTIVES.forEach((objective, index) => {
      const label = labels[index] ?? '';
      expect(inputs(label, 'radio').map((tag) => attribute(tag, 'value'))).toEqual([objective]);
      expect(label.replace(/<[^>]*>/g, '')).toBe(squadDirectiveCopy[lang].objectives[objective]);
    });
  });

  it('shares one radio name per instance and keeps instances apart', () => {
    const html = renderToStaticMarkup(
      <>
        <SquadDirective {...propsWith()} />
        <SquadDirective {...propsWith({ objective: 'jam' })} />
      </>,
    );
    const names = inputs(html, 'radio').map((tag) => attribute(tag, 'name'));
    expect(names).toHaveLength(6);
    expect(new Set(names.slice(0, 3)).size).toBe(1);
    expect(new Set(names.slice(3)).size).toBe(1);
    expect(names[0]).toBeTruthy();
    expect(names[0]).not.toBe(names[3]);

    const ids = [...html.matchAll(/\sid="([^"]*)"/g)].map((match) => match[1]);
    expect(ids).toHaveLength(6);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('leaves keyboard order and availability to the native inputs', () => {
    for (const tag of openingTags(markup(), 'input')) {
      expect(tag).not.toMatch(/\s(tabindex|disabled|autofocus|readonly)\b/i);
    }
  });

  it('hides every insignia from assistive technology', () => {
    const html = markup();
    expect(openingTags(html, 'svg')).toHaveLength(4);
    expect(html.match(/<span class="sd-glass" aria-hidden="true"><svg\b/g)).toHaveLength(4);
  });

  it('adds no heading, submission, link, script or external asset', () => {
    const html = markup();
    expect(html).not.toMatch(/<(h[1-6]|form|button|a|script|style|link|img|iframe)\b/);
    expect(html).not.toMatch(/\s(src|href|action)=|url\(/);
  });

  it('keeps the objective bank independent of the veteran switch', () => {
    expect(inputs(markup({ veteran: true }), 'radio')).toEqual(
      inputs(markup({ veteran: false }), 'radio'),
    );
  });
});

describe('SquadDirective wiring', () => {
  it('calls nothing while rendering', () => {
    const onChoose = vi.fn();
    const onVeteran = vi.fn();
    markup({ onChoose, onVeteran });
    expect(onChoose).not.toHaveBeenCalled();
    expect(onVeteran).not.toHaveBeenCalled();
  });

  it.each(SQUAD_OBJECTIVES)('reports only the objective when %s is chosen', (objective) => {
    const onChoose = vi.fn();
    const onVeteran = vi.fn();
    const current = objective === 'secure' ? 'jam' : 'secure';
    changeInput(
      propsWith({ objective: current, onChoose, onVeteran }),
      (input) => input.value === objective,
    );
    expect(onChoose.mock.calls).toEqual([[objective]]);
    expect(onVeteran).not.toHaveBeenCalled();
  });

  it.each([false, true])('requests the opposite state when veteran is %s', (veteran) => {
    const onChoose = vi.fn();
    const onVeteran = vi.fn();
    changeInput(
      propsWith({ veteran, onChoose, onVeteran }),
      (input) => input.type === 'checkbox',
    );
    expect(onVeteran.mock.calls).toEqual([[!veteran]]);
    expect(onChoose).not.toHaveBeenCalled();
  });
});
