/** @spec docs/BACKLOG.md#O2-39 | docs/BACKLOG.md#O5-27 | docs/DESIGN_SYSTEM_APP.md §14.117 */
import { CircuitBoard, Sprout, User, type LucideIcon } from 'lucide-react';
import type { People } from '@atg/shared';

export const PEOPLE_ICONS: Record<People, LucideIcon> = { human: User, forged: CircuitBoard, vess: Sprout };
