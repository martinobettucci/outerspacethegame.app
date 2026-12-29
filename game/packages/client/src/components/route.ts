/** @spec docs/BACKLOG.md#O1-110 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.196 | docs/MANUAL_PLAN.md §10.174 */
/** @spec docs/BACKLOG.md#O1-52 | docs/DESIGN_SYSTEM_APP.md §14.81 */
/** The goods that a building takes and gives, from its recipe. */
import { BASIC_RESOURCES, GENERIC_MINE, RECIPES } from '@atg/shared';
import { term } from '../i18n/catalogue';
import type { Language } from '../i18n/terms';

export function routeResources(recipe: string): string[] {
  if (recipe === GENERIC_MINE.recipe) return [...BASIC_RESOURCES];
  if (recipe.startsWith('extract:')) return [recipe.slice(8)];
  if (recipe.startsWith('engine_')) return ['fuel_' + recipe.slice(7)];
  const definition = RECIPES[recipe as keyof typeof RECIPES];
  if (!definition) return [];
  return [...new Set([...Object.keys(definition.inputs), ...Object.keys(definition.outputs)])];
}

/** The icons of a job have one spoken name, in the language of the bridge, everywhere. */
export const handledResources = (lang: Language, recipe: string) =>
  routeResources(recipe).map((resource) => term(lang, resource)).join(', ');
