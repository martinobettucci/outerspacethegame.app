/** @spec docs/BACKLOG.md#O6-91 | docs/DAT.md §14.174 */
/** @spec docs/BACKLOG.md#O6 | docs/OVERHAUL.md §O6.1/§O6.2 | docs/DAT.md §14 | docs/GAME_BOOK.md §15 | docs/DESIGN_GUIDE.md §1/§19 */
/** @spec All declarations and algorithms in this file implement: docs/BACKLOG.md §P1 “Deterministic sim core” / “Unified game clock”; docs/GAME_BOOK.md §15; docs/DESIGN_GUIDE.md §1. */
/**
 * Évaluation paresseuse (value, rate, t0) — DESIGN_GUIDE §1.
 * Les quantités continues sont stockées avec leur taux ; la valeur à
 * l'instant t est une fonction PURE (déterminisme canon : re-calcul
 * bit-identique quel que soit le lecteur, API ou worker).
 *
 * Le calendrier de la sauvegarde compte des millisecondes. Chaque unité
 * en représente `config.TIME_SCALE` dans le jeu. Le cadran de développement
 * ne change que la lecture de t, jamais cette base, les taux ou les dates.
 * En déploiement le calendrier est le temps réel et la base vaut quatre.
 */
import { GAME_DAY_SECONDS } from '@atg/shared';

export interface LazyQuantity {
  amount: number;
  ratePerDay: number;
  /** Epoch millisecondes de la dernière matérialisation. */
  asOfMs: number;
}

const GAME_DAY_MS = GAME_DAY_SECONDS * 1000;

/**
 * Valeur à t (ms du calendrier), bornée [min, max].
 */
export function evalLazy(
  q: LazyQuantity,
  atMs: number,
  timeScale: number,
  bounds?: { min?: number; max?: number },
): number {
  const scale = Math.max(timeScale, 1e-9);
  const elapsedGameDays = (Math.max(0, atMs - q.asOfMs) / GAME_DAY_MS) * scale;
  let v = q.amount + q.ratePerDay * elapsedGameDays;
  if (bounds?.min !== undefined) v = Math.max(bounds.min, v);
  if (bounds?.max !== undefined) v = Math.min(bounds.max, v);
  return v;
}

/**
 * Instant du calendrier (ms) où la quantité atteint `target`, ou null si jamais
 * (taux nul ou dans la mauvaise direction). Sert à planifier les
 * événements de bord : deposit-dry, stock-cap, seuils de frein. Le résultat
 * est déjà sur ce calendrier (durée-jeu ÷ `timeScale`) : il se branche
 * directement sur `enqueue(due_at)` sans conversion supplémentaire.
 */
export function whenReaches(
  q: LazyQuantity,
  target: number,
  timeScale: number,
): number | null {
  if (q.ratePerDay === 0) return null;
  const gameDays = (target - q.amount) / q.ratePerDay;
  if (gameDays < 0) return null;
  const scale = Math.max(timeScale, 1e-9);
  return q.asOfMs + (gameDays / scale) * GAME_DAY_MS;
}

/**
 * Durée du calendrier (ms) d'un intervalle exprimé en jours de JEU, sous l'horloge
 * unifiée : `days` jours-jeu s'écoulent en `days × 86 400 000 ÷ timeScale`
 * ms du calendrier. Sert à planifier les cadences quotidiennes de la simulation
 * (pop_daily, crusader_daily, horloges de mort eau/vivres) au même rythme
 * que l'économie continue.
 */
export function gameDaysToRealMs(days: number, timeScale: number): number {
  return (days * GAME_DAY_MS) / Math.max(timeScale, 1e-9);
}

/** Matérialise la quantité à t (calendrier) et applique un nouveau taux. */
export function rebase(
  q: LazyQuantity,
  atMs: number,
  newRatePerDay: number,
  timeScale: number,
  bounds?: { min?: number; max?: number },
): LazyQuantity {
  return {
    amount: evalLazy(q, atMs, timeScale, bounds),
    ratePerDay: newRatePerDay,
    asOfMs: atMs,
  };
}

/** SQL deadlines are observed at integer milliseconds. An early read can
 * rediscover the same un-crossed edge forever, or miss a depletion entirely. */
export function crossingTime(instantMs: number, asOfMs: number): Date {
  return new Date(Math.max(Math.ceil(instantMs), Math.floor(asOfMs) + 1));
}
