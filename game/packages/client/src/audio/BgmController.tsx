/** @spec docs/BACKLOG.md#O1-72 | docs/DAT.md §14.82 | docs/DESIGN_SYSTEM_APP.md §14.99 */
/** @spec docs/BACKLOG.md#O1-55 | docs/BOURSE.md §9 | docs/BROADCAST.md §§7.2/7.4 | docs/DESIGN_SYSTEM_APP.md §14.21 | docs/MANUAL_PLAN.md §10.32 */
/** @spec docs/BACKLOG.md#O5-5 | docs/OPTIONAL_SERVICES.md §1–2/4–5 | docs/GAME_BOOK.md §3/10/19 | docs/DESIGN_GUIDE.md §2/16/19 | docs/DAT.md §14.13/14.19 | docs/SCHEMA.md §081 | docs/OBSERVATORY.md §2 | docs/DESIGN_SYSTEM_APP.md §14.32/14.38 | docs/MANUAL_PLAN.md §10.17 */
/** @spec docs/BACKLOG.md#O1 | docs/AUDIO_PLAN.md §8–10 | docs/DESIGN_SYSTEM_APP.md §14.19–14.20 | docs/ASSET_PIPELINE.md §10.7–10.8 | docs/DAT.md §14.3–14.4 | docs/MANUAL_PLAN.md §10 | docs/OVERHAUL.md §O6.11–O6.12 */
/** @spec docs/BACKLOG.md#O1 | docs/AUDIO_PLAN.md §4–8 | docs/DESIGN_SYSTEM_APP.md §13/14.4 | docs/ASSET_PIPELINE.md §10.4 | docs/DAT.md §14.2 */
/** @spec docs/BACKLOG.md#O3 | docs/BACKLOG.md#O4 | docs/COMBAT.md §1–§7 | docs/EXCHANGE.md §1–§6 | docs/DIPLOMACY.md §1–§6 | docs/DAT.md §13 */
/**
 * @spec Implements docs/BACKLOG.md §P0.3-audio; docs/AUDIO_PLAN.md §0 (screen→BGM
 * mapping — login=menu, galaxy, planet; comms/market reuse galaxy). Renders
 * nothing; drives the BGM bed from the active view via the shared VIEW_BGM map
 * (anti-drift). Mounted once inside the providers (App.tsx).
 */
import { useEffect } from 'react';
import { VIEW_BGM } from '@atg/shared';
import { useAppState } from '../state.js';
import { useAudio } from './useAudio.js';

export function BgmController(): null {
  const { me, view } = useAppState();
  const { manager } = useAudio();
  const inBay = view.kind === 'galaxy' && !!view.fleet;
  useEffect(() => {
    // PlanetView owns the climate until the player leaves that scene.
    if (view.kind !== 'planet') manager.setSpace(me ? (inBay ? 'hangar' : 'bridge') : null);
  }, [manager, me, view.kind, inBay]);

  useEffect(() => {
    const context = !me ? VIEW_BGM.menu : VIEW_BGM[view.kind === 'combat' || view.kind === 'ruins' ? 'galaxy' : view.kind==='registry'||view.kind==='bourse'?'market':view.kind];
    manager.setBgm(context);
  }, [manager, me, view.kind]);

  useEffect(() => {
    const source = {};
    if (me && (view.kind === 'market'||view.kind==='registry'||view.kind==='bourse')) manager.action.visible(source, 'trade');
    return () => manager.action.visible(source, null);
  }, [manager, view.kind, !!me]);
  return null;
}
