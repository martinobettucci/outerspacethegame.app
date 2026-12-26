/** @verifies docs/BACKLOG.md#O1-79 | docs/AUDIO_PLAN.md §12.8 | docs/DESIGN_SYSTEM_APP.md §14.131 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { thirdParty } from 'virtual:third-party';
import { describe, expect, it } from 'vitest';
import { shippedPackages } from '../../thirdParty';
import { creditsLabels } from '../i18n/creditsLabels';

const client = fileURLToPath(new URL('../..', import.meta.url));
const read = (path: string) => readFileSync(new URL('../../' + path, import.meta.url), 'utf8');

type Tree = Map<string, string[]>;
const bare = (text: string) => text.replace(/^'|'$/g, '');
const identity = (name: string, version: string) => `${name}@${bare(version).split('(')[0]}`;

/** The runtime closure of the client according to the lock file: a second source,
 * independent of the package files that the list is made from. */
function lockedPackages(lock: string): string[] {
  const [head = '', snapshots = ''] = lock.split(/^snapshots:$/m);
  const importers: Tree = new Map();
  const tree: Tree = new Map();
  let at = '';
  let taking = false;
  let name = '';
  for (const line of head.split(/^packages:$/m)[0]!.split('\n')) {
    let hit;
    if ((hit = /^  (\S.*?):/.exec(line))) importers.set((at = bare(hit[1]!)), []);
    else if ((hit = /^    (\S+):$/.exec(line))) taking = hit[1] === 'dependencies';
    else if (taking && (hit = /^      (\S+):$/.exec(line))) name = bare(hit[1]!);
    else if (taking && (hit = /^        version: (.+)$/.exec(line))) {
      const version = bare(hit[1]!);
      importers.get(at)!.push(version.startsWith('link:') ? version : identity(name, version));
    }
  }
  for (const line of snapshots.split('\n')) {
    let hit;
    if ((hit = /^  (\S.*?):(?: \{\})?$/.exec(line))) {
      at = bare(hit[1]!).split('(')[0]!;
      tree.set(at, tree.get(at) ?? []);
      taking = false;
    } else if ((hit = /^    (\S+):$/.exec(line))) taking = /^(dependencies|optionalDependencies)$/.test(hit[1]!);
    else if (taking && (hit = /^      (\S+): (.+)$/.exec(line))) tree.get(at)!.push(identity(bare(hit[1]!), hit[2]!));
  }
  const found = new Set<string>();
  const queue = [...importers.get('packages/client')!];
  for (let next = queue.pop(); next; next = queue.pop()) {
    if (next.startsWith('link:')) {
      queue.push(...(importers.get('packages/' + next.split('/').at(-1)) ?? []));
      continue;
    }
    if (found.has(next)) continue;
    found.add(next);
    const needs = tree.get(next);
    if (!needs) throw new Error(next + ' is not in the lock file');
    queue.push(...needs);
  }
  return [...found].sort();
}

const listed = thirdParty.map((p) => `${p.name}@${p.version}`).sort();

describe('the list of shipped packages', () => {
  it('holds every runtime dependency of the lock file, and nothing else', () => {
    expect(listed).toEqual(lockedPackages(read('../../pnpm-lock.yaml')));
  });

  it('holds every direct dependency of the client, except our own', () => {
    const { dependencies } = JSON.parse(read('package.json')) as { dependencies: Record<string, string> };
    for (const [name, range] of Object.entries(dependencies))
      expect(thirdParty.some((p) => p.name === name), name).toBe(!range.startsWith('workspace:'));
  });

  it('is what the script reads now', () => {
    expect(thirdParty).toEqual(shippedPackages(client));
  });

  it('gives a licence and its text for each package', () => {
    for (const p of thirdParty) {
      expect(p.licence, p.name).toBeTruthy();
      expect(p.text.length, p.name).toBeGreaterThan(200);
    }
  });

  it('names the owner as the licence of the repository does', () => {
    expect(creditsLabels.en.owner).toBe(read('../../../LICENSE').split('\n')[0]);
  });
});
