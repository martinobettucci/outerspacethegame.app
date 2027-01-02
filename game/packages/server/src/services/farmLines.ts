/** @spec docs/BACKLOG.md#O5-46 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.194 */
/** @spec docs/BACKLOG.md#O5-29 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.164 */
/** @spec docs/BACKLOG.md#O5-27 | docs/DESIGN_GUIDE.md §5.1 | docs/GAME_BOOK.md §9 | docs/DAT.md §14.98 | docs/SCHEMA.md §138 */
/**
 * The orders given to the lines of a farm: fit a food, change it, stop it, start
 * it again. Each line has its own refit, and the others keep working. Every rule
 * of `shared/src/farmLines.ts` is checked here, under the lock of the building.
 */
import { farmLineLimit, farmLines, RECIPES, type FarmLine, type FoodId, type RecipeId } from '@atg/shared';
import type pg from 'pg';
import { notices } from '../messages/catalogue.js';
import { createWorkOrder } from './workOrders.js';
import type { CrewQuote } from './works.js';
import { recomputePlanetRates } from '../sim/rebase.js';
import { CommandError } from './planets.js';

type Row = pg.QueryResultRow;
export const linesOf = (farm: Row): FarmLine[] => {
  const lines = farmLines(farm as Parameters<typeof farmLines>[0]);
  if (!lines) throw new CommandError('not_available', notices.farmLinesOnly);
  return lines;
};

/** The first line is always the recipe of the building, for every reader that
 * names the work of a building by its recipe. */
async function write(client: pg.PoolClient, farmId: string, lines: FarmLine[]): Promise<void> {
  await client.query('UPDATE buildings SET recipe = $2, lines = $3::jsonb WHERE id = $1',
    [farmId, lines[0]!.recipe, JSON.stringify(lines)]);
}

/** Put a food on a line. A free line works at once. A fitted line is refitted
 * alone, with the crew that `quote` signs, or at once when it quotes nothing.
 * A free line is fitted at once: `quote` is not asked. */
export async function fitFarmLine(
  client: pg.PoolClient, farm: Row, line: number, recipe: string, nowMs: number, quote: () => Promise<CrewQuote | null>,
): Promise<{ instant: boolean; completesAt: Date | null }> {
  const lines = linesOf(farm), limit = farmLineLimit(farm.level);
  if (line >= limit) throw new CommandError('recipe_invalid', notices.farmLinesFull(limit));
  if (line > lines.length) throw new CommandError('recipe_invalid', notices.farmLineMissing);
  if (!(RECIPES[recipe as RecipeId]?.buildings as readonly string[] | undefined)?.includes(farm.key))
    throw new CommandError('recipe_invalid', notices.facilityRecipe(farm.key));
  const fitted = lines[line];
  if (fitted?.readyAt) throw new CommandError('not_available', notices.farmLineRefitting);
  if (fitted?.recipe === recipe) throw new CommandError('recipe_invalid', notices.farmLineSame);
  if (lines.some((other) => other.recipe === recipe)) throw new CommandError('recipe_invalid', notices.farmLineTwice);
  // The old recipe must still be free if the captain abandons the change.
  if (lines.some(l => l.readyAt) && (await client.query(
    `SELECT 1 FROM works WHERE host_id=$1 AND kind='retool' AND closed_at IS NULL
      AND payload->>'previous'=$2`, [farm.id, recipe])).rowCount)
    throw new CommandError('recipe_invalid', notices.farmLineTwice);
  const food = recipe as FoodId;
  const crew = fitted ? await quote() : null;
  const span = crew?.totalMs ?? 0;
  const completesAt = crew ? new Date(nowMs + span) : null;
  lines[line] = { recipe: food, on: fitted?.on ?? true,
    ...(completesAt && { readyAt: completesAt.toISOString(), worksMs: span }) };
  await write(client, farm.id, lines);
  if (completesAt) await createWorkOrder(client, {
    bodyId: farm.body_id, hostId: farm.id, kind: 'retool', totalMs: span, cost: {}, nowMs,
    signed: crew!.signed, workers: crew!.workers,
    payload: { bodyId: farm.body_id, buildingId: farm.id, line: food, previous: fitted!.recipe, recipe: food, site: farm.key },
  });
  return { instant: !completesAt, completesAt };
}

/** Stop a line, or start it again. Its share goes to the others at once. */
export async function switchFarmLine(client: pg.PoolClient, farm: Row, line: number, on: boolean): Promise<void> {
  const lines = linesOf(farm);
  if (!lines[line]) throw new CommandError('recipe_invalid', notices.farmLineMissing);
  if (lines[line].on === on) return;
  lines[line] = { ...lines[line], on };
  await write(client, farm.id, lines);
}

/** The end of the refit of one line. Returns the world to compute again, or null
 * when the line left with a lost level or was changed since. */
export async function finishFarmLine(
  client: pg.PoolClient, buildingId: string, recipe: string, at: Date,
): Promise<string | null> {
  // The world first, as every order that touches one of its buildings.
  const { rows: [place] } = await client.query('SELECT body_id FROM buildings WHERE id = $1', [buildingId]);
  if (!place) return null;
  await client.query('SELECT 1 FROM bodies WHERE id = $1 FOR UPDATE', [place.body_id]);
  const { rows: [farm] } = await client.query(
    'SELECT id, key, level, recipe, lines, body_id FROM buildings WHERE id = $1 FOR UPDATE', [buildingId]);
  const lines = farm && farmLines(farm as Parameters<typeof farmLines>[0]);
  const line = lines?.find((entry: FarmLine) => entry.recipe === recipe);
  if (!lines || !line?.readyAt || new Date(line.readyAt).getTime() > at.getTime()) return null;
  await write(client, buildingId, lines.map((entry: FarmLine) =>
    (entry === line ? { recipe: entry.recipe, on: entry.on } : entry)));
  return farm.body_id;
}

/** A world that slept moves the end of its refits by the same time. */
export async function shiftFarmRefits(client: pg.PoolClient, bodyId: string, elapsedMs: number): Promise<void> {
  const { rows } = await client.query(
    'SELECT id, lines FROM buildings WHERE body_id = $1 AND lines IS NOT NULL ORDER BY id FOR UPDATE', [bodyId]);
  for (const { id, lines } of rows as { id: string; lines: FarmLine[] }[]) {
    if (!lines.some((line) => line.readyAt)) continue;
    await client.query('UPDATE buildings SET lines = $2::jsonb WHERE id = $1', [id, JSON.stringify(lines.map((line) =>
      (line.readyAt ? { ...line, readyAt: new Date(new Date(line.readyAt).getTime() + elapsedMs).toISOString() } : line)))]);
  }
}
