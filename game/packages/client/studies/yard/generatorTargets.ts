/** @spec docs/BACKLOG.md#O1-105 | docs/MOVEMENTS.md §§01–03, 30–31 | docs/ANIMATION.md §25 | docs/DAT.md §14.175 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.176 | docs/MANUAL_PLAN.md §10.153 */
/** @verifies docs/BACKLOG.md#O1-105 | docs/MOVEMENTS.md §§01–03, 30–31 | docs/ANIMATION.md §25 | docs/DAT.md §14.175 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.176 | docs/MANUAL_PLAN.md §10.153 */
import type { GeneratorKey } from '@atg/shared';
import type { GeneratorPart } from '../../src/i18n/generatorTools';

/** Offset in canvas heights from the opening view. Use a generous
 * patch on the cut surface while the adjacent shaft is turning. */
export function generatorVisit(key: GeneratorKey, level: number): {
  finger: [number, number, GeneratorPart]; list: GeneratorPart;
} {
  if (key === 'solar_field') return {
    finger: level === 3 ? [.204, -.217, 'bus'] : [.254, -.106, 'solarMeter'],
    list: level === 1 ? 'traverse' : level === 2 ? 'secondBank' : 'fuelRack',
  };
  return {
    finger: [-.058, -.033, 'alternator'],
    list: level === 1 ? 'gears' : level === 2 ? 'radiator' : 'rectifier',
  };
}
