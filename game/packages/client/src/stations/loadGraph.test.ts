/** @verifies docs/BACKLOG.md#O3-2 | O3.2d | docs/BOURSE.md §§1–6, 9 | docs/BROADCAST.md §7 | docs/DESIGN_SYSTEM_APP.md §§8, 14.21 | docs/MANUAL_PLAN.md §§2, 5 */
/** @verifies docs/BACKLOG.md#O6-31 | docs/DAT.md §2/§14 | docs/DESIGN_SYSTEM_APP.md §5/§8 | CLAUDE.md §21/22 */
import { existsSync, readFileSync } from 'node:fs';
import { dirname, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const src = resolve(dirname(fileURLToPath(import.meta.url)), '..');

function locate(from: string, specifier: string) {
  const path = resolve(dirname(from), specifier.replace(/\?.*$/, ''));
  const found = [path, path.replace(/\.jsx?$/, '.ts'), path.replace(/\.jsx?$/, '.tsx'), path + '.ts', path + '.tsx', path + '/index.ts']
    .find((candidate) => /\.\w+$/.test(candidate) && existsSync(candidate));
  if (!found) throw new Error(specifier + ' not found from ' + from);
  return found;
}

/** Static imports and re-exports. Type-only and dynamic imports cost nothing at load. */
function staticImports(code: string) {
  const plain = code.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
  return [...plain.matchAll(/^\s*(?:import|export)\s+(?!type\b)(?:[\w*{][^;'"()]*?\sfrom\s*)?['"]([^'"]+)['"]/gm)].map(
    (match) => match[1]!,
  );
}

function closure(...entries: string[]) {
  const files = new Set<string>();
  const packages = new Set<string>();
  const queue = entries.map((entry) => resolve(src, entry));
  for (let file = queue.pop(); file; file = queue.pop()) {
    const name = relative(src, file);
    if (files.has(name)) continue;
    files.add(name);
    if (!/\.tsx?$/.test(file)) continue;
    for (const specifier of staticImports(readFileSync(file, 'utf8'))) {
      if (specifier.startsWith('.')) queue.push(locate(file, specifier));
      else packages.add(specifier);
    }
  }
  return { files, packages };
}

const stations = [
  'scenes/GalaxyMap.tsx',
  'scenes/PlanetView.tsx',
  'screens/FleetScreen.tsx',
  'screens/MarketScreen.tsx',
  'bourse/Channel.tsx',
  'screens/CommsScreen.tsx',
  'combat/CombatScreen.tsx',
  'codex/Codex.tsx',
  'registry/RegistryRoom.tsx',
  'custody/CustodyRoom.tsx',
  'directory/WorldIndex.tsx',
  'access/OpticalDesk.tsx',
];
const isSheet = (file: string) => file.endsWith('.css');

describe('first load', () => {
  it('reads multi-line, side-effect and re-exported imports, but not types', () => {
    expect(
      staticImports("import {\n a,\n b,\n} from './a';\nimport './b.css';\nexport * from './c';\nimport type { D } from './d';\nconst e = import('./e');"),
    ).toEqual(['./a', './b.css', './c']);
  });

  it.each([
    ['the entry', 'main.tsx'],
    ['the login form', 'screens/LoginScreen.tsx'],
    ['the frame of the bridge', 'screens/GameShell.tsx'],
  ])('%s reaches neither three.js nor a station', (_, entry) => {
    const { files, packages } = closure(entry);
    expect([...packages].filter((name) => name.startsWith('three'))).toEqual([]);
    expect(stations.filter((station) => files.has(station))).toEqual([]);
  });

  it('leaves the login form and the bridge out of the entry', () => {
    const { files } = closure('main.tsx');
    expect(files).not.toContain('screens/LoginScreen.tsx');
    expect(files).not.toContain('screens/GameShell.tsx');
  });
});

describe('bridge cascade', () => {
  const cascade = [...readFileSync(resolve(src, 'styles/bridgeCascade.ts'), 'utf8').matchAll(/^import '(.+)';/gm)].map(
    (match) => relative(src, resolve(src, 'styles', match[1]!)),
  );

  it('is the first import of the bridge', () => {
    expect(staticImports(readFileSync(resolve(src, 'screens/GameShell.tsx'), 'utf8'))[0]).toBe('../styles/bridgeCascade');
  });

  it('already holds every sheet of the frame and of the stations it opens', () => {
    const { files } = closure(
      'screens/GameShell.tsx', 'scenes/GalaxyMap.tsx', 'scenes/PlanetView.tsx', 'screens/FleetScreen.tsx',
      'screens/MarketScreen.tsx', 'screens/CommsScreen.tsx', 'combat/CombatScreen.tsx', 'bourse/Channel.tsx',
    );
    const own = ['stations/stationGate.css'];
    expect([...files].filter(isSheet).filter((sheet) => !cascade.includes(sheet) && !own.includes(sheet))).toEqual([]);
  });

  it('repeats the login sheets, so that the copy of the entry never wins', () => {
    const gate = staticImports(readFileSync(resolve(src, 'App.tsx'), 'utf8')).filter((name) => name.endsWith('.css?gate'));
    expect(gate).toEqual(['./styles/shell.css?gate', './styles/transmission.css?gate', './styles/bridge.css?gate']);
    for (const name of gate) expect(cascade).toContain(relative(src, resolve(src, name.replace('?gate', ''))));
    expect(new Set(cascade).size).toBe(cascade.length);
  });
});
