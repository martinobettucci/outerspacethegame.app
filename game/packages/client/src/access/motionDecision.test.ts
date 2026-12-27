/** @verifies docs/BACKLOG.md#O1-80 | docs/DESIGN_SYSTEM_APP.md §14.137 */
/**
 * One reading of the motion decision. A style sheet or a script that asks the
 * device on its own would hold a picture that the player has asked to move.
 * The study pages draw with the sheets of the game, so they follow the same rule.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const root = fileURLToPath(new URL('..', import.meta.url));
const OWNER = 'access/motionSignal.ts';

const studies = fileURLToPath(new URL('../../studies', import.meta.url));
const sources = [root, studies]
  .flatMap((folder) => (readdirSync(folder, { recursive: true }) as string[]).map((path) => join(folder, path)))
  .filter((path) => /\.(css|tsx?|svg)$/.test(path) && !/\.test\.tsx?$/.test(path))
  .map((path) => ({ name: relative(root, path), text: readFileSync(path, 'utf8') }));

const withoutComments = (text: string) => text.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');

/** Bodies of the blocks that open on the root reading, braces matched. */
function rootBlocks(css: string): string[] {
  return [...css.matchAll(/:where\(:root\[data-motion[^)]*\)\s*\{/g)].map((open) => {
    let depth = 1;
    let at = open.index + open[0].length;
    const from = at;
    for (; at < css.length && depth; at++) depth += css[at] === '{' ? 1 : css[at] === '}' ? -1 : 0;
    return css.slice(from, at - 1);
  });
}

describe('the motion decision has one reading', () => {
  it('reads the sources', () => {
    expect(sources.length).toBeGreaterThan(400);
    expect(sources.some((source) => source.name === OWNER)).toBe(true);
  });

  it('writes the answer on every page before its first picture', () => {
    const pages = sources.filter(
      (source) => !source.name.startsWith('testkit/') && /\bcreateRoot\(/.test(withoutComments(source.text)),
    );
    expect(pages.map((page) => page.name)).toContain('main.tsx');
    const late = pages
      .filter((page) => {
        const code = withoutComments(page.text);
        const start = code.indexOf('startMotion(document.documentElement');
        return start < 0 || start > code.indexOf('createRoot(');
      })
      .map((page) => page.name);
    expect(late, 'Call startMotion before createRoot').toEqual([]);
  });

  it('lets no style sheet or script ask the device by itself', () => {
    const alone = sources
      .filter((source) => source.name !== OWNER && /prefers-reduced-motion/.test(withoutComments(source.text)))
      .map((source) => source.name);
    expect(alone, 'Read the root attribute or access/motionSignal instead').toEqual([]);
  });

  it('puts inside a root block only selectors that can still match', () => {
    const broken = sources
      .filter((source) => source.name.endsWith('.css'))
      .flatMap((source) =>
        rootBlocks(withoutComments(source.text))
          .filter((body) => /(^|[{},])\s*(html|:root)\b|@keyframes|@font-face/.test(body))
          .map(() => source.name),
      );
    expect(broken).toEqual([]);
  });

  it('writes no other value than the two of the root', () => {
    const odd = sources
      .filter((source) => source.name.endsWith('.css'))
      .flatMap((source) =>
        [...withoutComments(source.text).matchAll(/:root\[data-motion=([^\]]*)\]/g)]
          .filter((hit) => !/^'(reduce|full)'$/.test(hit[1]!))
          .map((hit) => `${source.name}: ${hit[0]}`),
      );
    expect(odd).toEqual([]);
  });
});
