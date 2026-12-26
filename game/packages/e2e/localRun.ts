/** @spec docs/BACKLOG.md#O6-23 | docs/OVERHAUL.md §O6.1/13/23 | docs/DAT.md §14.26 */
import { accessSync, constants, statSync } from 'node:fs';
import { resolve } from 'node:path';

type Options = Readonly<
  Partial<Record<'ATG_E2E_CLIENT_PORT' | 'ATG_E2E_API_PORT' | 'ATG_CHROMIUM', string>>
>;
type PortName = 'ATG_E2E_API_PORT' | 'ATG_E2E_CLIENT_PORT';

function port(name: PortName, env: Options, fallback: number): number {
  const raw = env[name];
  if (raw === undefined) return fallback;
  if (!/^[0-9]+$/.test(raw) || Number(raw) < 1024 || Number(raw) > 65535) {
    throw Error(name + ' must be a whole port number from 1024 to 65535.');
  }
  return Number(raw);
}

function canRun(path: string): boolean {
  try {
    if (!statSync(path).isFile()) return false;
    accessSync(path, constants.X_OK);
    return true;
  } catch {
    return false;
  }
}

/** Pure selection except for checking the browser file, before opening any sockets.
 * Only normalized numeric ports enter commands. The browser path is passed as data. */
export function localRun(suite: 'technical' | 'played', env: Options = process.env, executable = canRun) {
  const api = port('ATG_E2E_API_PORT', env, suite === 'played' ? 8082 : 8081);
  const client = port('ATG_E2E_CLIENT_PORT', env, suite === 'played' ? 5183 : 5173);
  if (api === client) throw Error('ATG_E2E_API_PORT and ATG_E2E_CLIENT_PORT must be different.');
  const specified = env.ATG_CHROMIUM;
  const path = specified === undefined ? undefined : resolve(specified);
  if (specified !== undefined && (!specified.trim() || !path || !executable(path))) {
    throw Error('ATG_CHROMIUM must point to an existing executable Chromium file.');
  }
  const executablePath = path ?? ['/opt/pw-browsers/chromium', '/usr/bin/chromium'].find(executable);
  const baseURL = 'http://localhost:' + client;
  return {
    api,
    client,
    baseURL,
    executablePath,
    health: 'http://localhost:' + api + '/health',
    vite: 'pnpm --filter @atg/client exec vite --host localhost --strictPort --port ' + client,
    env: {
      API_PORT: String(api),
      ATG_API_PORT: String(api),
      CLIENT_ORIGIN: baseURL,
      ATG_PROOF: '1',
      NODE_ENV: 'development',
      ...(path ? { ATG_CHROMIUM: path } : {}),
    },
  };
}
