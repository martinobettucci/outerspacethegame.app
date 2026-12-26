/** @spec docs/BACKLOG.md#O5 | docs/CIVIL_ENGINEERING.md §1–3 | docs/GAME_BOOK.md §10/§18/§19.3 | docs/DESIGN_GUIDE.md §3.2/§5.1/§13 | docs/SCHEMA.md §076 | docs/DAT.md §14.8 | docs/DESIGN_SYSTEM_APP.md §14.23 | docs/MANUAL_PLAN.md §10.2 */
import type { Climate, PlanetSize, Quality } from './types.js';
import { BUILDINGS } from './buildings.js';
import { discountedUnlockCost } from './diplomacy.js';
import { popCap } from './formulas.js';
import { CLIMATE_CRYSTAL, type ResourceBundle } from './resources.js';

export const PROJECTS = ['terraformer', 'artificial_planet_yard'] as const;
export type Programme = (typeof PROJECTS)[number];
export const CIVIL_LINES = ['steel', 'cells', 'crystal', 'cores'] as const;
export type Contributions = Record<(typeof CIVIL_LINES)[number], number>;
export const TERRAFORM_HOURS = 24;
export const TERRAFORM_CORES = 5;

export interface Project {
  revision: number;
  total: Contributions;
  paid: Contributions;
}
export interface Delivery {
  node: Programme;
  revision: number;
  total: Contributions;
  delivery: Contributions;
}
export interface Cycle {
  buildingId: string;
  startedAt: string;
  dueAt: string;
}
export interface Engineering {
  projects: Record<Programme, Project>;
  artificial: boolean;
  completedAt: string | null;
  cycle: Cycle | null;
}
export function isProgramme(value: string): value is Programme {
  return value === 'terraformer' || value === 'artificial_planet_yard';
}

export function blueprint(node: Programme, discount: number): Project {
  const { steel_h, fuel_cells, crystal_any } = discountedUnlockCost(BUILDINGS[node].unlockCost, discount);
  return {
    revision: 0,
    paid: { steel: 0, cells: 0, crystal: 0, cores: 0 },
    total: {
      steel: steel_h!,
      cells: fuel_cells!,
      crystal: crystal_any!,
      cores: node === 'terraformer' ? TERRAFORM_CORES : 0,
    },
  };
}
export function outstanding({ paid, total }: Project): Contributions {
  return {
    steel: total.steel - paid.steel,
    cells: total.cells - paid.cells,
    crystal: total.crystal - paid.crystal,
    cores: total.cores - paid.cores,
  };
}
export function siteStock(stock: ResourceBundle, climate: Climate, cores: number): Contributions {
  const whole = (n: number | undefined) => Math.max(0, Math.floor(n ?? 0));
  return {
    steel: whole(stock.steel_h),
    cells: whole(stock.fuel_cells),
    crystal: whole(stock[CLIMATE_CRYSTAL[climate]]),
    cores: whole(cores),
  };
}
export function availableDelivery(project: Project, stock: Contributions): Contributions {
  const due = outstanding(project);
  for (const line of CIVIL_LINES) due[line] = Math.min(stock[line], due[line]);
  return due;
}
export function reviewedPayment(project: Project, proposal: Delivery): Project | null {
  if (proposal.revision !== project.revision) return null;
  const paid = { ...project.paid };
  let advances = false;
  for (const line of CIVIL_LINES) {
    const quantity = proposal.delivery[line];
    if (
      !Number.isSafeInteger(quantity) ||
      quantity < 0 ||
      quantity > project.total[line] - paid[line] ||
      proposal.total[line] !== project.total[line]
    )
      return null;
    paid[line] += quantity;
    advances ||= quantity > 0;
  }
  return advances ? { revision: project.revision + 1, total: { ...project.total }, paid } : null;
}
export function fullyFunded(project: Project) {
  return CIVIL_LINES.every((line) => project.total[line] === project.paid[line]);
}
const PROGRESSION: Record<Quality, Quality | null> = { F: 'E', E: 'D', D: 'C', C: 'B', B: 'A', A: null };
export function improvedGrade(quality: Quality) {
  return PROGRESSION[quality] ?? null;
}
export function climatePlan(
  size: PlanetSize,
  quality: Quality,
  environment: Pick<Engineering, 'artificial' | 'completedAt'>,
) {
  const next = environment.completedAt || environment.artificial ? null : improvedGrade(quality);
  return { next, limit: next ? popCap(size, next) : null };
}
export function climateProgress(cycle: Cycle, now: number) {
  const begin = Date.parse(cycle.startedAt);
  const end = Date.parse(cycle.dueAt);
  if (!(end > begin) || !Number.isFinite(now)) return 0;
  return Math.max(0, Math.min(1, (now - begin) / (end - begin)));
}
