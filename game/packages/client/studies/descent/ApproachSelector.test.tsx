/** @verifies docs/BACKLOG.md#O4-17 | docs/COMBAT.md §28 | docs/ANIMATION.md §14 | docs/DESIGN_SYSTEM_APP.md §14.77 | docs/MANUAL_PLAN.md §10.57 | docs/DAT.md §14.58 */
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import {
  APPROACH_PHASES,
  ApproachSelector,
  altitudeLabel,
  leverOffset,
  moveLever,
  phaseNearest,
  phaseValueText,
  pressLever,
  releaseLever,
  type ApproachLang,
  type ApproachPhase,
} from './ApproachSelector';

const LANGS: readonly ApproachLang[] = ['en', 'fr'];
const NBSP = '\u00a0';

function render(lang: ApproachLang, phase: ApproachPhase): string {
  return renderToStaticMarkup(
    <ApproachSelector lang={lang} phase={phase} onSelect={() => undefined} />,
  );
}

function controlTag(markup: string): string {
  const tags = markup.match(/<input\b[^>]*>/g) ?? [];
  expect(tags).toHaveLength(1);
  return tags[0] ?? '';
}

function attribute(tag: string, name: string): string | undefined {
  return new RegExp(`\\s${name}="([^"]*)"`).exec(tag)?.[1];
}

function visibleTexts(markup: string): string[] {
  return markup
    .split(/<[^>]*>/)
    .filter((text) => text !== '');
}

function detentStates(markup: string): string[] {
  return [...markup.matchAll(/data-state="([^"]*)"/g)].map((match) => match[1] ?? '');
}

describe('ApproachSelector markup', () => {
  it('exposes one named native slider covering the four detents', () => {
    const tag = controlTag(render('en', 'hover'));
    expect(attribute(tag, 'type')).toBe('range');
    expect(attribute(tag, 'min')).toBe('0');
    expect(attribute(tag, 'max')).toBe('3');
    expect(attribute(tag, 'step')).toBe('1');
    expect(attribute(tag, 'value')).toBe('1');
    expect(attribute(tag, 'aria-label')).toBe('Demonstration view');
  });

  it('names the slider in French', () => {
    const tag = controlTag(render('fr', 'orbit'));
    expect(attribute(tag, 'aria-label')).toBe('Vue de la démonstration');
  });

  it('keeps value, announcement, lever and lit witness in agreement', () => {
    for (const lang of LANGS) {
      APPROACH_PHASES.forEach((phase, index) => {
        const markup = render(lang, phase);
        const tag = controlTag(markup);
        expect(attribute(tag, 'value')).toBe(String(index));
        expect(attribute(tag, 'aria-valuetext')).toBe(phaseValueText(lang, phase));
        expect(markup).toContain(`--approach-lever:${leverOffset(index)}`);
        expect(detentStates(markup)).toEqual(
          APPROACH_PHASES.map((detent) => (detent === phase ? 'selected' : 'idle')),
        );
      });
    }
  });

  it('shows only the localised engraving, without heading or prose', () => {
    expect(visibleTexts(render('en', 'orbit'))).toEqual([
      `400${NBSP}km`,
      'Orbit',
      `1.5${NBSP}km`,
      'Flyover',
      `120${NBSP}m`,
      'Descent',
      `0${NBSP}m`,
      'Ground',
    ]);
    expect(visibleTexts(render('fr', 'orbit'))).toEqual([
      `400${NBSP}km`,
      'Orbite',
      `1,5${NBSP}km`,
      'Survol',
      `120${NBSP}m`,
      'Descente',
      `0${NBSP}m`,
      'Sol',
    ]);
  });

  it('declares its language and hides the engraving from assistive technology', () => {
    for (const lang of LANGS) {
      const markup = render(lang, 'surface');
      expect(markup).toContain(`<div class="approach-selector" lang="${lang}">`);
      const detents = markup.match(/<span class="approach-selector__detent"[^>]*>/g) ?? [];
      expect(detents).toHaveLength(4);
      for (const detent of detents) expect(attribute(detent, 'aria-hidden')).toBe('true');
    }
  });

  it('offers no command button and selects nothing by itself', () => {
    const onSelect = vi.fn();
    const markup = renderToStaticMarkup(
      <ApproachSelector lang="en" phase="descent" onSelect={onSelect} />,
    );
    expect(markup).not.toMatch(/<(button|form|a)\b/);
    expect(onSelect).not.toHaveBeenCalled();
  });
});

describe('localised values', () => {
  it('uses the decimal separator of each language', () => {
    expect(altitudeLabel('en', 'hover')).toBe(`1.5${NBSP}km`);
    expect(altitudeLabel('fr', 'hover')).toBe(`1,5${NBSP}km`);
  });

  it('announces the full field name and its altitude', () => {
    expect(APPROACH_PHASES.map((phase) => phaseValueText('en', phase))).toEqual([
      `Orbital interception, altitude 400${NBSP}km`,
      `Low flyover, altitude 1.5${NBSP}km`,
      `Forced landing, altitude 120${NBSP}m`,
      `Ground operation, altitude 0${NBSP}m`,
    ]);
    expect(APPROACH_PHASES.map((phase) => phaseValueText('fr', phase))).toEqual([
      `Interception orbitale, altitude 400${NBSP}km`,
      `Survol à basse altitude, altitude 1,5${NBSP}km`,
      `Atterrissage forcé, altitude 120${NBSP}m`,
      `Opération au sol, altitude 0${NBSP}m`,
    ]);
  });
});

describe('lever geometry', () => {
  // Columns are 100px wide, with detents at x = 150, 250, 350 and 450.
  const rail = { left: 100, width: 400 };

  it('orders the detents from orbit to surface', () => {
    expect(APPROACH_PHASES).toEqual(['orbit', 'hover', 'descent', 'surface']);
  });

  it('centres the lever on each column', () => {
    expect([0, 1, 2, 3].map(leverOffset)).toEqual(['12.5%', '37.5%', '62.5%', '87.5%']);
  });

  it('snaps to the nearest detent and stays on the slot', () => {
    expect(phaseNearest(0.49)).toBe('orbit');
    expect(phaseNearest(0.51)).toBe('hover');
    expect(phaseNearest(2.4)).toBe('descent');
    expect(phaseNearest(-8)).toBe('orbit');
    expect(phaseNearest(12)).toBe('surface');
  });

  it('selects the column under a click, edges included', () => {
    const clicks: ReadonlyArray<readonly [number, ApproachPhase]> = [
      [100, 'orbit'],
      [199, 'orbit'],
      [201, 'hover'],
      [350, 'descent'],
      [401, 'surface'],
      [500, 'surface'],
    ];
    for (const [x, expected] of clicks) {
      const drag = pressLever(1, x, rail, null);
      expect(phaseNearest(drag.position)).toBe(expected);
      expect(releaseLever(drag, x, rail)).toBe(expected);
    }
  });

  it('calls the lever to the detent centre until the pointer really moves', () => {
    const drag = pressLever(1, 330, rail, null);
    expect(drag.position).toBe(2);
    expect(moveLever(drag, 333, rail)).toBe(drag);
    const moved = moveLever(drag, 334, rail);
    expect(moved.travelled).toBe(true);
    expect(moved.position).toBeCloseTo(1.84);
  });

  it('does not move when the handpiece is gripped off-centre', () => {
    const drag = pressLever(7, 270, rail, 1);
    expect(drag).toMatchObject({ pointerId: 7, position: 1, travelled: false });
    expect(releaseLever(drag, 270, rail)).toBe('hover');
  });

  it('keeps the grip offset throughout the drag', () => {
    const drag = pressLever(1, 270, rail, 1);
    expect(moveLever(drag, 310, rail).position).toBeCloseTo(1.4);
    expect(releaseLever(drag, 310, rail)).toBe('hover');
    expect(moveLever(drag, 330, rail).position).toBeCloseTo(1.6);
    expect(releaseLever(drag, 330, rail)).toBe('descent');
  });

  it('stops at both ends of the slot', () => {
    const drag = pressLever(1, 250, rail, 1);
    expect(moveLever(drag, -900, rail).position).toBe(0);
    expect(moveLever(drag, 9000, rail).position).toBe(3);
    expect(releaseLever(drag, -900, rail)).toBe('orbit');
    expect(releaseLever(drag, 9000, rail)).toBe('surface');
  });

  it('returns to its detent when a drag comes back to its start', () => {
    const away = moveLever(pressLever(1, 250, rail, 1), 420, rail);
    const back = moveLever(away, 251, rail);
    expect(back.travelled).toBe(true);
    expect(back.position).toBeCloseTo(1.01);
    expect(releaseLever(back, 251, rail)).toBe('hover');
  });

  it('works at the narrowest supported width', () => {
    const narrow = { left: 0, width: 272 };
    const drag = pressLever(1, 34, narrow, 0);
    expect(releaseLever(drag, 34 + 33, narrow)).toBe('orbit');
    expect(releaseLever(drag, 34 + 35, narrow)).toBe('hover');
    expect(releaseLever(drag, 34 + 204, narrow)).toBe('surface');
  });
});
