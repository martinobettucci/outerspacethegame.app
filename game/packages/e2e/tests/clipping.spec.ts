/** @verifies docs/BACKLOG.md#O1-40 | docs/DESIGN_SYSTEM_APP.md §§14.47/14.54 | docs/BROADCAST.md §7.4 | docs/OVERHAUL.md §O1.40 | docs/MANUAL_PLAN.md §10.32 */
/** @spec docs/BACKLOG.md#O1-40 | docs/DESIGN_SYSTEM_APP.md §§14.47/14.54 | docs/BROADCAST.md §7.4 | docs/OVERHAUL.md §O1.40 | docs/MANUAL_PLAN.md §10.32 */
import { expect, test, type Page } from '@playwright/test';

import { collectClipping, type ClipFinding } from './clipping';

/**
 * Fixtures use wide margins between "fits" and "does not fit", so that results do
 * not depend on which sans-serif font the machine provides.
 */
const BASE_CSS = `
  * { box-sizing: border-box; }
  body { margin: 0; padding: 40px; font: 16px/1.25 Arial, 'Liberation Sans', sans-serif; }
  button, [role], [data-action], a { font: inherit; }
  button { padding: 4px 8px; border: 1px solid; }
  .one-line { white-space: nowrap; }
  .cut { overflow: hidden; }
  .narrow { display: inline-block; width: 80px; }
  .ellipsis { overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
  .sr-only {
    position: absolute; width: 1px; height: 1px; margin: -1px; padding: 0;
    overflow: hidden; clip: rect(0, 0, 0, 0); white-space: nowrap; border: 0;
  }
`;

const LONG_FR = 'Réinitialiser les défenses planétaires';
const LONG_EN = 'Reset all planetary defences';

async function mount(page: Page, body: string, css = ''): Promise<void> {
  await page.setContent(
    `<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>Essai</title>` +
      `<style>${BASE_CSS}${css}</style></head><body>${body}</body></html>`,
  );
}

function scan(page: Page, selector = 'body'): Promise<ClipFinding[]> {
  return page.locator(selector).evaluate(collectClipping);
}

/** Returns the only finding, failing with the full list when there is not exactly one. */
async function scanOne(page: Page, selector = 'body'): Promise<ClipFinding> {
  const findings = await scan(page, selector);
  expect(findings, JSON.stringify(findings, null, 2)).toHaveLength(1);
  const [finding] = findings;
  if (!finding) throw new Error('unreachable: the length was just checked');
  return finding;
}

interface Fixture {
  name: string;
  body: string;
  css?: string;
}

test('does not read the bridge lighting state as a control around the whole cockpit', async ({ page }) => {
  await mount(
    page,
    '<div data-action="trade"><nav><button>OK</button></nav><main><p class="cut one-line">' +
      LONG_FR +
      '</p></main></div>',
  );
  expect(await scan(page)).toEqual([]);
});

test.describe('accepted layouts', () => {
  const accepted: Fixture[] = [
    {
      name: 'labels that fit, in both languages',
      body: '<button>Équipage</button> <button>Crew</button>',
    },
    {
      name: 'an inline icon and nested elements that fit',
      body: `<button class="cut"><svg width="16" height="16" aria-hidden="true"><title>Épée</title>
        <rect width="16" height="16"/></svg> <b>Déployer</b> <i>l’escadron</i></button>`,
    },
    {
      name: 'a label wrapping over several lines in a button that grows',
      body: `<button class="cut" style="width:140px">${LONG_FR}</button>`,
    },
    {
      name: 'empty links and icon-only links',
      body: `<a href="#vide"></a><a href="#blanc"> </a>
        <a href="#fermer" aria-label="Fermer"><svg width="16" height="16"></svg></a>`,
    },
    {
      name: 'screen reader text beside an icon',
      body: `<button class="cut" style="width:40px">✕<span class="sr-only">${LONG_FR}</span></button>`,
    },
    {
      name: 'a label replaced by an image through text-indent',
      body: `<button class="cut one-line" style="width:40px;height:40px;text-indent:-9999px">${LONG_FR}</button>
        <a href="#accueil" style="display:block;width:40px;height:40px;text-indent:-9999px">Accueil</a>`,
    },
    {
      name: 'panels that are not displayed',
      body: ['display:none', 'visibility:hidden', 'opacity:0', 'height:0;overflow:hidden']
        .map(
          (style) => `<div style="${style}"><button class="narrow cut one-line">${LONG_FR}</button></div>`,
        )
        .join(''),
    },
    {
      name: 'a closed <details>',
      body: `<details><summary>Aide</summary><button class="narrow cut one-line">${LONG_FR}</button></details>`,
    },
    {
      name: 'a drawer parked outside the viewport',
      body: `<div style="position:fixed;top:0;right:0;width:240px;transform:translateX(100%)">
        <button>Paramètres</button></div>`,
    },
    {
      name: 'an ellipsis whose title carries the full label',
      body: `<button class="narrow ellipsis" title="${LONG_FR}">${LONG_FR}</button>
        <button title="L'équipage a déserté"><span class="narrow ellipsis">L’équipage a déserté</span></button>`,
    },
    {
      name: 'a vertical list that can be scrolled',
      body: `<div style="height:60px;width:260px;overflow-y:auto">
        ${'<button style="display:block;height:32px">Réparer</button>'.repeat(8)}</div>`,
    },
    {
      name: 'a tab bar that can be scrolled sideways',
      body: `<div role="tablist" style="display:flex;width:200px;overflow-x:auto">
        ${'<button role="tab" class="one-line" style="flex:none">Économie</button>'.repeat(8)}</div>`,
    },
    {
      name: 'a scrollable list nested in a clipping panel',
      body: `<div class="cut" style="height:100px;width:260px"><div style="height:100px;overflow-y:auto">
        ${'<button style="display:block;height:32px">Améliorer</button>'.repeat(8)}</div></div>`,
    },
    {
      name: 'scaled, zoomed, mirrored and tilted parents around a label that fits',
      body: [
        'transform:scale(.5)',
        'transform:scale(1.5)',
        'scale:.7',
        'zoom:2',
        'transform:scaleX(-1)',
        'transform:rotate(8deg)',
        'rotate:-8deg',
        'transform:skewX(-12deg)',
        'transform:rotate(90deg)',
      ]
        .map(
          (style) => `<div style="width:160px;margin:40px 100px;${style}">
          <button class="cut one-line" style="width:140px">Évacuer</button></div>`,
        )
        .join(''),
    },
    {
      name: 'a tight line height that cuts the font box but no glyph',
      body: '<button class="cut" style="font-size:40px;line-height:1;height:40px;padding:0;border:0">Route</button>',
    },
    {
      name: 'blank letter spacing after the last letter',
      body: `<span class="cut" style="display:inline-block"><button class="one-line"
        style="padding:0;border:0;letter-spacing:12px;margin-right:-10px">CRÉER</button></span>`,
    },
    {
      name: 'a badge placed on the corner of a button',
      body: `<button style="position:relative">Flotte
        <span style="position:absolute;top:-10px;right:-14px">12</span></button>`,
    },
    {
      name: 'a fixed button that escapes the panel around it',
      body: `<div class="cut" style="width:20px;height:20px">
        <button class="one-line" style="position:fixed;top:80px;left:80px">Quitter la partie</button></div>`,
    },
    {
      name: 'cut text that is not a control',
      body: `<p class="narrow cut one-line">${LONG_FR}</p>`,
    },
  ];

  for (const { name, body, css } of accepted) {
    test(name, async ({ page }) => {
      await mount(page, body, css);
      expect(await scan(page)).toEqual([]);
    });
  }
});

test.describe('width errors', () => {
  const controls: Fixture[] = [
    { name: 'button', body: `<button class="narrow cut one-line">${LONG_FR}</button>` },
    { name: 'link', body: `<a href="#raz" class="narrow cut one-line">${LONG_FR}</a>` },
    { name: 'role=button', body: `<div role="button" class="narrow cut one-line">${LONG_FR}</div>` },
    { name: 'role=tab', body: `<div role="tab" class="narrow cut one-line">${LONG_FR}</div>` },
    { name: 'role=switch', body: `<span role="switch" class="narrow cut one-line">${LONG_FR}</span>` },
    {
      name: 'data-action span',
      body: `<span data-action="raz" class="narrow cut one-line">${LONG_FR}</span>`,
    },
    { name: 'focusable span', body: `<span tabindex="0" class="narrow cut one-line">${LONG_FR}</span>` },
    {
      name: 'pressable span known only by its cursor',
      body: `<span class="narrow cut one-line" style="cursor:pointer">${LONG_FR}</span>`,
    },
  ];

  for (const { name, body } of controls) {
    test(`cut label on a ${name}`, async ({ page }) => {
      await mount(page, body);
      const finding = await scanOne(page);
      expect(finding.axis).toBe('x');
      expect(finding.text).toBe(LONG_FR);
      expect(finding.clippedBy).toBeGreaterThan(60);
      expect(finding.evidence).toContain('overflow-x: hidden');
    });
  }

  test('the French label overflows where the English one fits', async ({ page }) => {
    await mount(
      page,
      `<button id="en" class="cut one-line" style="width:100px">Settings</button>
       <button id="fr" class="cut one-line" style="width:100px">Paramètres de l’équipage</button>`,
    );
    const finding = await scanOne(page);
    expect(finding.selector).toBe('#fr');
    expect(finding.text).toBe('Paramètres de l’équipage');
  });

  test('an English label is held to the same rule', async ({ page }) => {
    await mount(page, `<button class="narrow cut one-line">${LONG_EN}</button>`);
    expect((await scanOne(page)).text).toBe(LONG_EN);
  });

  test('text painted outside a control that does not clip', async ({ page }) => {
    await mount(page, `<button class="narrow one-line">${LONG_FR}</button>`);
    const finding = await scanOne(page);
    expect(finding.axis).toBe('x');
    expect(finding.evidence).toContain('outside the box of its control');
  });

  test('a button cut by the panel around it', async ({ page }) => {
    await mount(
      page,
      `<div id="panneau" class="cut" style="width:120px"><button class="one-line">${LONG_FR}</button></div>`,
    );
    const finding = await scanOne(page);
    expect(finding.axis).toBe('x');
    expect(finding.evidence).toContain('#panneau');
  });

  test('an icon that pushes the label out of its button', async ({ page }) => {
    await mount(
      page,
      `<button class="cut one-line" style="width:110px"><svg width="40" height="16"></svg>
        <span>Démanteler</span> <b>immédiatement</b></button>`,
    );
    const finding = await scanOne(page);
    expect(finding.axis).toBe('x');
    expect(finding.text).toBe('Démanteler immédiatement');
  });

  test('an ellipsis with no title, or with a title that says something else', async ({ page }) => {
    await mount(
      page,
      `<button id="sans" class="narrow ellipsis">${LONG_FR}</button>
       <button id="autre" class="narrow ellipsis" title="Action irréversible">${LONG_FR}</button>`,
    );
    const findings = await scan(page);
    expect(findings.map(({ selector }) => selector).sort()).toEqual(['#autre', '#sans']);
    for (const { evidence } of findings) expect(evidence).toContain('ellipsis without a title');
  });

  test('a flex button never draws its ellipsis, even with a title', async ({ page }) => {
    await mount(
      page,
      `<div role="button" class="ellipsis" style="display:flex;width:80px" title="${LONG_FR}">${LONG_FR}</div>`,
    );
    expect((await scanOne(page)).axis).toBe('x');
  });

  test('a scrollable panel too narrow to ever show the label', async ({ page }) => {
    await mount(
      page,
      `<div style="width:90px;overflow-x:auto"><button class="one-line">${LONG_FR}</button></div>`,
    );
    expect((await scanOne(page)).evidence).toContain('cannot be fully revealed by scrolling');
  });

  test('a label placed before the start of a scrollable panel', async ({ page }) => {
    await mount(
      page,
      `<div style="width:400px;overflow-x:auto">
        <button class="one-line" style="margin-left:-60px">Négocier un traité</button></div>`,
    );
    expect((await scanOne(page)).axis).toBe('x');
  });

  test('a list that scrolls vertically but cuts horizontally', async ({ page }) => {
    await mount(
      page,
      `<div style="width:120px;height:80px;overflow-x:hidden;overflow-y:auto">
        <button class="one-line">${LONG_FR}</button></div>`,
    );
    expect((await scanOne(page)).axis).toBe('x');
  });

  test('a fixed button that leaves the viewport', async ({ page }) => {
    await mount(
      page,
      `<button class="one-line" style="position:fixed;top:0;left:calc(100vw - 60px)">${LONG_FR}</button>`,
    );
    expect((await scanOne(page)).evidence).toContain('edge of the viewport');
  });

  test('the value of an input button', async ({ page }) => {
    await mount(page, `<form><input type="submit" value="${LONG_FR}" style="width:80px"></form>`);
    const finding = await scanOne(page);
    expect(finding.axis).toBe('x');
    expect(finding.text).toBe(LONG_FR);
  });
});

test.describe('height errors', () => {
  test('a wrapped label in a button of fixed height', async ({ page }) => {
    await mount(page, `<button class="cut" style="width:140px;height:30px">${LONG_FR}</button>`);
    expect((await scanOne(page)).axis).toBe('y');
  });

  test('accented capitals and descenders cut by a very tight line', async ({ page }) => {
    await mount(
      page,
      `<button class="cut" style="font-size:40px;line-height:.8;height:32px;padding:0;border:0">Éclipse</button>`,
    );
    const finding = await scanOne(page);
    expect(finding.axis).toBe('y');
    expect(finding.clippedBy).toBeGreaterThan(4);
  });

  test('width errors are listed before larger height errors', async ({ page }) => {
    await mount(
      page,
      `<button id="hauteur" class="cut" style="width:140px;height:20px">${LONG_FR} et orbitales</button>
       <button id="largeur" class="cut one-line" style="width:90px">Bouclier levé</button>`,
    );
    const findings = await scan(page);
    expect(findings.map(({ selector, axis }) => `${selector} ${axis}`)).toEqual([
      '#largeur x',
      '#hauteur y',
    ]);
  });
});

test.describe('transforms and zoom', () => {
  test('the loss is given in painted pixels under a scaled parent', async ({ page }) => {
    const button = `<button class="narrow cut one-line">${LONG_FR}</button>`;
    await mount(
      page,
      `<div id="normal">${button}</div>
       <div id="reduit" style="transform:scale(.5);transform-origin:0 0">${button}</div>`,
    );
    const normal = await scanOne(page, '#normal');
    const reduced = await scanOne(page, '#reduit');
    expect(Math.abs(reduced.clippedBy - normal.clippedBy / 2)).toBeLessThan(1.5);
  });

  for (const style of ['zoom:2', 'transform:rotate(8deg)', 'rotate:-8deg', 'transform:skewX(-12deg)']) {
    test(`a cut label is found under ${style}`, async ({ page }) => {
      await mount(
        page,
        `<div style="width:160px;margin:60px;${style}"><button class="narrow cut one-line">${LONG_FR}</button></div>`,
      );
      expect((await scanOne(page)).axis).toBe('x');
    });
  }
});

test.describe('animations', () => {
  const css = '@keyframes ouvrir { from { width: 40px } to { width: 80px } }';

  test('a control is only judged once its transition has ended', async ({ page }) => {
    await mount(
      page,
      `<button class="cut one-line" style="animation:ouvrir 600s linear forwards">${LONG_FR}</button>`,
      css,
    );
    expect(await scan(page)).toEqual([]);

    await page.evaluate(() => {
      for (const animation of document.getAnimations()) animation.finish();
    });
    expect((await scanOne(page)).axis).toBe('x');
  });

  test('an endless animation does not exempt a control', async ({ page }) => {
    await mount(
      page,
      `<button class="cut one-line" style="animation:ouvrir 2s linear infinite alternate">${LONG_FR}</button>`,
      css,
    );
    expect((await scanOne(page)).axis).toBe('x');
  });

  test('a cooldown bar running inside a button does not exempt it', async ({ page }) => {
    await mount(
      page,
      `<button class="narrow cut one-line" style="position:relative">${LONG_FR}
        <i style="position:absolute;left:0;bottom:0;height:2px;animation:ouvrir 600s linear"></i></button>`,
      css,
    );
    expect((await scanOne(page)).axis).toBe('x');
  });
});

test.describe('contract', () => {
  test('runs in the page without captured values and returns plain data', async ({ page }) => {
    // The page knows nothing of this module: a captured value would raise a
    // ReferenceError in every test. This one names the usual culprits.
    expect(collectClipping.toString()).not.toMatch(/\b__name\(|\brequire\(|\bcov_\w+/);

    await mount(page, `<button class="narrow cut one-line">${LONG_FR}</button>`);
    const finding = await scanOne(page);
    expect(JSON.parse(JSON.stringify(finding))).toEqual(finding);
    expect(Object.keys(finding).sort()).toEqual(['axis', 'clippedBy', 'evidence', 'selector', 'text']);
  });

  test('accepts the control itself as root', async ({ page }) => {
    await mount(page, `<button id="seul" class="narrow cut one-line">${LONG_FR}</button>`);
    expect((await scanOne(page, '#seul')).selector).toBe('#seul');
  });

  test('stays within the given root', async ({ page }) => {
    await mount(
      page,
      `<div id="ici"><button>Oui</button></div>
       <div id="ailleurs"><button class="narrow cut one-line">${LONG_FR}</button></div>`,
    );
    expect(await scan(page, '#ici')).toEqual([]);
    expect(await scan(page, '#ailleurs')).toHaveLength(1);
  });

  test('attributes text to the innermost control', async ({ page }) => {
    await mount(
      page,
      `<div role="button" id="carte">Vaisseau
        <button id="vendre" class="narrow cut one-line">${LONG_FR}</button></div>`,
    );
    expect((await scanOne(page)).selector).toBe('#vendre');
  });

  test('gives selectors that designate a single element', async ({ page }) => {
    const button = `<button class="narrow cut one-line">${LONG_FR}</button>`;
    await mount(
      page,
      `<div>${button}${button}</div><div id="été:1">${button}</div>
       <button data-testid="raz" class="narrow cut one-line">${LONG_FR}</button>`,
    );
    const findings = await scan(page);
    expect(new Set(findings.map(({ selector }) => selector)).size).toBe(4);
    for (const { selector } of findings) await expect(page.locator(selector)).toHaveCount(1);
  });

  test('neither changes, clicks nor scrolls the page', async ({ page }) => {
    await mount(
      page,
      `<div id="liste" style="height:60px;width:120px;overflow-x:hidden;overflow-y:auto">
        ${`<button class="one-line" style="display:block">${LONG_FR}</button>`.repeat(8)}</div>`,
    );
    const list = page.locator('#liste');
    await list.evaluate((el) => {
      el.scrollTop = 20;
    });
    const events = await page.evaluateHandle(() => {
      const log: string[] = [];
      new MutationObserver((records) => {
        for (const record of records) log.push(record.type);
      }).observe(document, { attributes: true, characterData: true, childList: true, subtree: true });
      for (const type of ['click', 'pointerdown', 'focusin']) {
        document.addEventListener(type, () => log.push(type), true);
      }
      return log;
    });

    expect(await scan(page)).toHaveLength(8);
    expect(await events.evaluate((log) => log)).toEqual([]);
    expect(await list.evaluate((el) => el.scrollTop)).toBe(20);
  });
});
