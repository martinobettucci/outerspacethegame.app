/** @verifies docs/BACKLOG.md#O1-33 | docs/OVERHAUL.md §O1.33 | docs/DESIGN_SYSTEM_APP.md §8/14.47 | docs/MANUAL_PLAN.md §10.25 | CLAUDE.md §22/23 */
/** @verifies docs/BACKLOG.md#O1-80 | docs/DESIGN_SYSTEM_APP.md §14.137 */
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import type { AccessProfile } from './accessProfile';
import { BRIDGE_ACCESS_DEFAULTS, BridgeAccess, createAccessActions } from './BridgeAccess';
import type { BridgeAccessLang } from './BridgeAccess';

const LANGS: readonly BridgeAccessLang[] = ['en', 'fr'];

const ALTERNATE: AccessProfile = {
  contrast: 'high',
  motion: 'reduce',
  hotkeys: false,
  focus: 'strong',
  text: 120,
};

const ignore = () => undefined;

function render(lang: BridgeAccessLang, value: AccessProfile = BRIDGE_ACCESS_DEFAULTS): string {
  return renderToStaticMarkup(
    <BridgeAccess lang={lang} value={value} onChange={ignore} onClose={ignore} />,
  );
}

type Attributes = ReadonlyMap<string, string>;

/** Reads opening tags without depending on the attribute order React chooses. */
function openingTags(html: string, tag = '[a-z][a-z0-9]*'): Attributes[] {
  return [...html.matchAll(new RegExp(`<${tag}\\b([^>]*)>`, 'g'))].map(
    (match) =>
      new Map(
        [...(match[1] ?? '').matchAll(/([\w:-]+)(?:="([^"]*)")?/g)].map((attribute): [string, string] => [
          attribute[1] ?? '',
          attribute[2] ?? '',
        ]),
      ),
  );
}

function inputsOfType(html: string, type: string): Attributes[] {
  return openingTags(html, 'input').filter((input) => input.get('type') === type);
}

function valuesOf(html: string, attribute: string): string[] {
  return openingTags(html).flatMap((tag) => {
    const value = tag.get(attribute);
    return value === undefined ? [] : [value];
  });
}

describe('BridgeAccess markup', () => {
  it.each([
    {
      lang: 'en' as const,
      names: [
        'Display and keyboard',
        'Close',
        'High contrast',
        'Keyboard shortcuts',
        'Motion',
        'Follow the device',
        'Full',
        'Focus outline',
        'Text size',
        '110%',
        'Restore defaults',
        'Access manual',
      ],
    },
    {
      lang: 'fr' as const,
      names: [
        'Affichage et clavier',
        'Fermer',
        'Contraste élevé',
        'Raccourcis clavier',
        'Animations',
        'Selon l’appareil',
        'Complètes',
        'Contour de focus',
        'Taille du texte',
        '110\u00a0%',
        'Rétablir les réglages par défaut',
        'Manuel d’accessibilité',
      ],
    },
  ])('names every control in $lang', ({ lang, names }) => {
    const html = render(lang);
    expect(openingTags(html, 'section')[0]?.get('lang')).toBe(lang);
    for (const name of names) expect(html).toContain(name);
  });

  it('uses two native checkbox switches that follow the profile', () => {
    const states = (value: AccessProfile) =>
      inputsOfType(render('en', value), 'checkbox').map((input) => ({
        role: input.get('role'),
        checked: input.has('checked'),
      }));

    expect(states(BRIDGE_ACCESS_DEFAULTS)).toEqual([
      { role: 'switch', checked: false },
      { role: 'switch', checked: true },
    ]);
    expect(states(ALTERNATE)).toEqual([
      { role: 'switch', checked: true },
      { role: 'switch', checked: false },
    ]);
  });

  it.each([
    { value: BRIDGE_ACCESS_DEFAULTS, selected: ['system', 'normal', '100'] },
    { value: ALTERNATE, selected: ['reduce', 'strong', '120'] },
  ])('selects $selected in the three radio groups', ({ value, selected }) => {
    const html = render('en', value);
    const radios = inputsOfType(html, 'radio');

    expect(radios.map((radio) => radio.get('value'))).toEqual([
      'system',
      'full',
      'reduce',
      'normal',
      'strong',
      '100',
      '110',
      '120',
    ]);
    expect(new Set(radios.map((radio) => radio.get('name'))).size).toBe(3);
    expect(radios.filter((radio) => radio.has('checked')).map((radio) => radio.get('value'))).toEqual(
      selected,
    );
    expect(openingTags(html, 'fieldset')).toHaveLength(3);
    expect(openingTags(html, 'legend')).toHaveLength(3);
  });

  it.each(LANGS)('resolves every label and description in %s', (lang) => {
    const html = render(lang);
    const ids = valuesOf(html, 'id');
    const references = ['for', 'aria-labelledby', 'aria-describedby'].flatMap((attribute) =>
      valuesOf(html, attribute),
    );

    expect(new Set(ids).size).toBe(ids.length);
    expect(references).toHaveLength(6);
    for (const reference of references) expect(ids).toContain(reference);
  });

  it('keeps ids and radio groups separate between two panels', () => {
    const html = renderToStaticMarkup(
      <>
        <BridgeAccess lang="en" value={ALTERNATE} onChange={ignore} onClose={ignore} />
        <BridgeAccess lang="fr" value={ALTERNATE} onChange={ignore} onClose={ignore} />
      </>,
    );
    const ids = valuesOf(html, 'id');

    expect(new Set(ids).size).toBe(ids.length);
    expect(new Set(inputsOfType(html, 'radio').map((radio) => radio.get('name'))).size).toBe(6);
  });

  it('can sit inside a host form without nesting or submitting it', () => {
    const html = render('en');
    const buttons = openingTags(html, 'button');

    expect(openingTags(html, 'form')).toHaveLength(0);
    expect(buttons).toHaveLength(2);
    expect(buttons.every((button) => button.get('type') === 'button')).toBe(true);
  });

  it('exposes the profile to CSS and sets no inline style', () => {
    const html = render('en', ALTERNATE);
    const root = openingTags(html, 'section')[0];

    expect(root?.get('data-iris-contrast')).toBe('high');
    expect(root?.get('data-iris-motion')).toBe('reduce');
    expect(root?.get('data-iris-focus')).toBe('strong');
    expect(root?.get('data-iris-text')).toBe('120');
    expect(valuesOf(html, 'style')).toEqual([]);
  });

  it.each([
    { lang: 'en' as const, caption: 'Example only', warning: 'Warning', reading: '41.8' },
    { lang: 'fr' as const, caption: 'Exemple seulement', warning: 'Attention', reading: '41,8' },
  ])('labels the $lang preview as an example', ({ lang, caption, warning, reading }) => {
    const figure = /<figure\b[\s\S]*?<\/figure>/.exec(render(lang))?.[0] ?? '';

    expect(figure).toContain(caption);
    expect(figure).toContain(warning);
    expect(figure).toContain(reading);
    expect(valuesOf(figure, 'role')).toEqual([]);
    expect(valuesOf(figure, 'aria-live')).toEqual([]);
  });

  it('starts with one empty status and calls nothing while rendering', () => {
    const onChange = vi.fn();
    const onClose = vi.fn();
    const html = renderToStaticMarkup(
      <BridgeAccess lang="en" value={ALTERNATE} onChange={onChange} onClose={onClose} />,
    );

    expect(valuesOf(html, 'role').filter((role) => role === 'status')).toHaveLength(1);
    expect(html).not.toContain('Defaults restored.');
    expect(onChange).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
  });
});

describe('createAccessActions', () => {
  function setup(value: AccessProfile) {
    const emit = vi.fn<(next: AccessProfile) => void>();
    return { emit, actions: createAccessActions(Object.freeze({ ...value }), emit) };
  }

  it('changes one preference at a time and keeps the others', () => {
    const { emit, actions } = setup(BRIDGE_ACCESS_DEFAULTS);

    actions.setHighContrast(true);
    actions.setHotkeys(false);
    actions.setMotion('reduce');
    actions.setFocus('strong');
    actions.setText(110);

    expect(emit.mock.calls.map(([next]) => next)).toEqual([
      { ...BRIDGE_ACCESS_DEFAULTS, contrast: 'high' },
      { ...BRIDGE_ACCESS_DEFAULTS, hotkeys: false },
      { ...BRIDGE_ACCESS_DEFAULTS, motion: 'reduce' },
      { ...BRIDGE_ACCESS_DEFAULTS, focus: 'strong' },
      { ...BRIDGE_ACCESS_DEFAULTS, text: 110 },
    ]);
  });

  it('returns to standard contrast when the switch is turned off', () => {
    const { emit, actions } = setup(ALTERNATE);
    actions.setHighContrast(false);
    expect(emit).toHaveBeenCalledTimes(1);
    expect(emit).toHaveBeenCalledWith({ ...ALTERNATE, contrast: 'standard' });
  });

  it('restores a fresh copy of the defaults', () => {
    const { emit, actions } = setup(ALTERNATE);
    actions.reset();

    const next = emit.mock.calls[0]?.[0];
    expect(next).toEqual({
      contrast: 'standard',
      motion: 'system',
      hotkeys: true,
      focus: 'normal',
      text: 100,
    });
    expect(next).not.toBe(BRIDGE_ACCESS_DEFAULTS);
  });
});
