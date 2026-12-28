/** @spec docs/BACKLOG.md#O5-40 | docs/DESIGN_GUIDE.md §6.4 | docs/DAT.md §14.183 | docs/DESIGN_SYSTEM_APP.md §14.183 | docs/MANUAL_PLAN.md §10.160 */
import { BUILDINGS, foreignPlot, needsNaturalGround, planStockKey, schemaGain, type BuildingKey, type SchemaLevel } from '@atg/shared';
import type { PlanetDetail } from '../api';
import { levelMark } from '../i18n/catalogue';
import { landLabels } from '../i18n/landLabels';
import type { Language } from '../i18n/terms';
import { freeShorePlots } from '../scenes/lots';

export type SchemaWorld = Pick<PlanetDetail, 'tiles' | 'buildings' | 'tech' | 'land'>;

/** Learned from a plan that the DNA lacks. The level it can reach, or undefined. */
export const foreignCap = (world: Pick<PlanetDetail, 'tech'>, design: string): number | undefined =>
  world.tech.foreign?.[design as BuildingKey];
/** Designs learned from plans are known, but do not belong to the DNA. */
export const foreignCount = (world: Pick<PlanetDetail, 'tech'>) => Object.keys(world.tech.foreign ?? {}).length;
export const inDna = (world: Pick<PlanetDetail, 'tech'>, design: string) =>
  (world.tech.available as string[]).includes(design) && foreignCap(world, design) === undefined;

/** What reading a plan of this level would do on a world, before it is bought
 * or read. The server applies the same rule again. */
export function schemaHere(world: SchemaWorld, design: BuildingKey, level: number) {
  const cap = foreignCap(world, design) ?? null, dna = inDna(world, design);
  const place = dna ? 'dna' as const : !foreignPlot(design) ? 'never' as const : world.land ? 'shore' as const : 'refused' as const;
  return {
    place, cap,
    gain: schemaGain({ inDna: dna, known: (world.tech.unlocked as string[]).includes(design), cap }, level),
    free: freeShorePlots(world.buildings, world.tiles).length,
    plots: world.land?.plots ?? 0,
  };
}

/** Where this world could put it, with the artificial plots free now. */
export function placeLines(world: SchemaWorld, design: BuildingKey, lang: Language): string[] {
  const copy = landLabels[lang].schema, { place, free, plots } = schemaHere(world, design, 1);
  return place === 'shore' ? [copy.shore, copy.free(free, plots)] : [copy[place]];
}

/** The same in sentences, the place first unless the screen says it elsewhere. */
export function schemaLines(world: SchemaWorld, design: BuildingKey, level: number, lang: Language, where = true): string[] {
  const copy = landLabels[lang].schema, { place, cap, gain } = schemaHere(world, design, level);
  const mark = (n: number) => levelMark(lang, n), lines = where ? placeLines(world, design, lang) : [];
  if (gain === null) return [...lines, copy.nothing];
  if (gain === 'raise') return [...lines, copy.raise(mark(cap ?? 1), mark(level))];
  return place === 'dna' ? lines : [...lines, copy.learn(mark(level))];
}

/** What the level of a plan means wherever it is read. */
export function schemaRule(design: BuildingKey, level: number, lang: Language): string {
  const copy = landLabels[lang].schema;
  if (foreignPlot(design)) return copy.rule(levelMark(lang, level));
  return needsNaturalGround(design) || BUILDINGS[design].usesTile ? copy.natural : copy.noPlot;
}

export interface HeldSchemas { levels: [SchemaLevel, number][]; reads: SchemaLevel }
/** Plans in store and the one that the reader takes: the lowest for a design
 * of the DNA, which it keeps whole, and the highest for a foreign one. */
export function heldSchemas(world: Pick<PlanetDetail, 'tech'>, design: BuildingKey): HeldSchemas | undefined {
  const copies = world.tech.schemas?.[design];
  const levels = Object.entries(copies ?? {}).filter(([, n]) => n > 0)
    .map(([level, n]): [SchemaLevel, number] => [Number(level) as SchemaLevel, n]).sort(([a], [b]) => a - b);
  if (!levels.length) {
    const n = world.tech.plans?.[design] ?? 0;
    return n ? { levels: [[1, n]], reads: 1 } : undefined;
  }
  return { levels, reads: (inDna(world, design) ? levels[0]! : levels.at(-1)!)[0] };
}

/** For the reader of plans: the copy it takes among several, and what that one brings. */
export function readerLines(world: SchemaWorld, design: BuildingKey, lang: Language, where = true): string[] {
  const held = heldSchemas(world, design), copy = landLabels[lang].schema;
  if (!held) return [];
  const lines = schemaLines(world, design, held.reads, lang, where);
  return held.levels.length < 2 ? lines : [copy.reads(levelMark(lang, held.reads)), ...lines];
}

/** The plans in store with their levels, as the reader shows them once. */
export const heldText = (world: Pick<PlanetDetail, 'tech'>, design: BuildingKey, lang: Language) =>
  heldSchemas(world, design)?.levels.map(([level, n]) => landLabels[lang].schema.copies(levelMark(lang, level), n)).join(', ');

/** The press writes the limit of its own world on what it prints. */
export const printedKey = (world: Pick<PlanetDetail, 'tech'>, design: BuildingKey) =>
  planStockKey(design, Math.min(3, Math.max(1, world.tech.maxLevel[design] ?? 1)) as SchemaLevel);
