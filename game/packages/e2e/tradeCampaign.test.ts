/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§08, 13–15, 22 | docs/ANIMATION.md §29 | docs/DAT.md §14.209 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.220 | docs/MANUAL_PLAN.md §10.198 */
/** @verifies docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§08, 13–15, 22 | docs/ANIMATION.md §29 | docs/DAT.md §14.209 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.220 | docs/MANUAL_PLAN.md §10.198 */
import { it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { planetTechAvailability, type BuildingKey } from '@atg/shared';
import { raisedLab, tradeVisits } from '../client/studies/yard/tradeTargets.ts';

it('gives each visit to the five stations a fresh world and the same working day', () => {
  const book = JSON.parse(readFileSync(new URL('./campaign.json', import.meta.url), 'utf8'));
  const entry = book.played['tradeMoves.play.ts'];
  assert.deepEqual(entry?.prepare, { database: 'migrated', seed: true });
  assert.equal(entry.timeScale, 120);
  assert.equal(entry.env, undefined);
  assert.deepEqual(entry.sql, ['proof/tradeMoves.sql']);
  assert.deepEqual(entry.views.map((v: { grep: string }) => v.grep).sort(),
    ['phone en', 'phone fr', 'small en', 'small fr', 'wide en', 'wide fr']);
});

it('fits the five sites and the raised lab to the actual starter draw and keyboard order', () => {
  const sql = readFileSync(new URL('./proof/tradeMoves.sql', import.meta.url), 'utf8');
  assert.ok(sql.includes(String.raw`current_database() NOT LIKE 'atg\_dev\_proof\_%'`));
  const seed = /SET seed = '([^']+)'/.exec(sql)?.[1];
  assert.ok(seed);
  const draw = planetTechAvailability(seed);
  const plots = Array.from(sql.matchAll(/\('([a-z_]+)', (\d), (\d), (\d+), ('\w+'|NULL)\)/g),
    ([, key, level, tile, workforce, recipe]) => ({
      key: key as BuildingKey, level: Number(level), tile: Number(tile), workforce: Number(workforce),
      recipe: recipe === 'NULL' ? null : recipe!.slice(1, -1),
    }));
  assert.equal(plots.length, tradeVisits.length + 1);
  assert.equal(plots.at(-1)?.key, 'depot');
  for (const [i, { key, level, recipe }] of tradeVisits.entries()) {
    const plot = plots[i]!;
    assert.deepEqual([plot.key, plot.level, plot.recipe, plot.tile], [key, level, recipe, i]);
    assert.ok(plot.workforce > 0);
    assert.ok(draw.available.has(key), key);
    assert.ok(draw.maxLevel.get(key)! >= level, key);
  }
  assert.ok(draw.maxLevel.get(raisedLab.key)! >= raisedLab.level);
});
