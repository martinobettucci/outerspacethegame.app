/** @spec docs/BACKLOG.md#O1-79 | docs/AUDIO_PLAN.md §12.8 | docs/DESIGN_SYSTEM_APP.md §14.131 */
/**
 * The list of the open source packages that the client ships, read from their
 * package files at build time. No name, version or licence text is typed by hand.
 */
import { existsSync, readdirSync, readFileSync, realpathSync } from 'node:fs';
import { dirname, join } from 'node:path';
import type { Plugin } from 'vite';

export interface ShippedPackage {
  readonly name: string;
  readonly version: string;
  readonly licence: string;
  /** The licence and notice files of the package, word for word. */
  readonly text: string;
}

interface Manifest {
  version?: string;
  license?: string;
  licenses?: { type: string }[];
  dependencies?: Record<string, string>;
  optionalDependencies?: Record<string, string>;
  peerDependencies?: Record<string, string>;
  peerDependenciesMeta?: Record<string, { optional?: boolean }>;
}

const NOTICE_FILE = /^(licen[cs]e|copying|notice|ofl)([-.][\w.-]*)?$/i;
const CODE_FILE = /\.([cm]?[jt]s|json)$/i;

const readManifest = (folder: string) =>
  JSON.parse(readFileSync(join(folder, 'package.json'), 'utf8')) as Manifest;

/** The folder of a package, found the way Node resolves it. */
function locate(name: string, from: string): string | null {
  for (let at = from; ; at = dirname(at)) {
    const folder = join(at, 'node_modules', name);
    if (existsSync(join(folder, 'package.json'))) return realpathSync(folder);
    if (dirname(at) === at) return null;
  }
}

function noticeOf(folder: string) {
  const files = readdirSync(folder).filter((file) => NOTICE_FILE.test(file) && !CODE_FILE.test(file));
  return files.sort().map((file) => readFileSync(join(folder, file), 'utf8').trim()).join('\n\n');
}

/** Every package reached from the runtime dependencies of `project`. Our own
 * workspace packages are followed and not listed. */
export function shippedPackages(project: string): ShippedPackage[] {
  const found = new Map<string, ShippedPackage>();
  const seen = new Set<string>();
  const follow = (manifest: Manifest, from: string) => {
    const peers = Object.entries(manifest.peerDependencies ?? {}).filter(
      ([name]) => !manifest.peerDependenciesMeta?.[name]?.optional,
    );
    for (const [name, range] of [...Object.entries(manifest.dependencies ?? {}), ...peers]) {
      const folder = locate(name, from);
      if (!folder) throw new Error(`Shipped dependency ${name} is not installed (asked by ${from}).`);
      visit(name, folder, range.startsWith('workspace:'));
    }
    for (const name of Object.keys(manifest.optionalDependencies ?? {})) {
      const folder = locate(name, from);
      if (folder) visit(name, folder, false);
    }
  };
  const visit = (name: string, folder: string, ours: boolean) => {
    if (seen.has(folder)) return;
    seen.add(folder);
    const manifest = readManifest(folder);
    if (!ours) {
      const licence = manifest.license ?? manifest.licenses?.map((l) => l.type).join(' OR ');
      if (!manifest.version || !licence) throw new Error(`No version or licence in the package file of ${name}.`);
      found.set(`${name}@${manifest.version}`, { name, version: manifest.version, licence, text: noticeOf(folder) });
    }
    follow(manifest, folder);
  };
  const root = realpathSync(project);
  follow(readManifest(root), root);
  return [...found.values()].sort((a, b) => a.name.localeCompare(b.name, 'en'));
}

const ID = 'virtual:third-party';

export function thirdPartyNotices(): Plugin {
  let project = process.cwd();
  return {
    name: 'atg-third-party-notices',
    configResolved(config) {
      project = config.root;
    },
    resolveId: (id) => (id === ID ? '\0' + ID : undefined),
    load: (id) =>
      id === '\0' + ID ? `export const thirdParty = ${JSON.stringify(shippedPackages(project))};` : undefined,
  };
}
