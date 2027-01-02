/** @spec docs/BACKLOG.md#O4-24 | docs/COMBAT.md §29.5 | docs/DAT.md §14.222 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.190, 14.208, 14.233 | docs/MANUAL_PLAN.md §10.211 */
/** @spec docs/BACKLOG.md#O4-23 | docs/COMBAT.md §29 | docs/DAT.md §§14.166, 14.169 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.170 | docs/MANUAL_PLAN.md §10.149 */
import { useEffect, useRef, useState } from 'react';
import { type CombatBoard, type GroundDesk, type GroundReply } from '@atg/shared';
import { call } from '../../api';
import { sessionDenied } from '../useDefense';
import { useAppState } from '../../state';
import { actionOf, reviewCheck, sameDraft, type Action, type Pending, type Proposal } from './orders';
import type { Entry, Selection } from './model';

interface Notice { source:string; done?:Exclude<Action,'offer'|'answer'>; error?:unknown }
export function useGroundOrders({ viewer,board,desk,choose,reload,stale,key,source,loseSession }: {
  viewer:string; board:CombatBoard; desk:GroundDesk; choose:(s:Selection) => void; reload:() => void;
  stale:boolean; key:string; source:string; loseSession:() => void;
}) {
  const { groundEntries } = useAppState();
  const [,draw] = useState(0);
  const [notice,report] = useState<Notice>();
  const [pending,review] = useState<Pending>();
  const [busy,working] = useState(false);
  const sending = useRef(false);
  // A disabled key can lose focus before the asynchronous port review
  // opens. Restore only a lost focus, never pull it out of another field.
  const opener = useRef<HTMLElement | null>(null);
  useEffect(() => {
    if (busy || pending) return;
    if (opener.current?.isConnected && document.activeElement === document.body) opener.current.focus();
    opener.current = null;
  },[busy,pending]);
  const mounted = useRef(false);
  const current = useRef(key);
  current.current = key;
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  },[]);

  const update = (entry: Entry) => {
    if (sending.current || pending) return;
    groundEntries.set(key,entry);
    draw(n => n+1);
  };

  async function send(intent:Pending) {
    if (sending.current || stale) return;
    const { order,receipt,check } = intent;
    if (reviewCheck(order,board,desk) !== check) return;
    // A dock review has two requests. All other orders have exactly one,
    // sent only from their confirmation window.
    const request = receipt
      ? {action:'confirm',shipId:receipt.draft.shipId,reviewId:receipt.reviewId}
      : order;
    sending.current = true;
    working(true);
    report(undefined);
    review(undefined);
    let refresh = true;
    try {
      const result = await call<GroundReply>('POST','/combat/ground/orders',request,viewer);
      if (!mounted.current) return;
      if (order.action === 'review' && !receipt) {
        if (!('reviewId' in result) || !sameDraft(order.draft,result.draft)) throw new Error();
        if (current.current === key) review({order,receipt:result,check});
        refresh = false;
        return;
      }
      if (!('accepted' in result) || !result.accepted) throw new Error();
      const done = actionOf(order);
      if (done !== 'offer' && done !== 'answer') {
        report({source,done});
        if (done !== 'withdraw' && done !== 'relieve') groundEntries.delete(key);
      }
      if (order.action === 'land' && result.operationId && key === current.current)
        choose({kind:'operation',id:result.operationId});
    } catch (error) {
      if (!mounted.current) return;
      if (sessionDenied(error)) loseSession();
      else report({source,error});
    } finally {
      sending.current = false;
      if (mounted.current) {
        working(false);
        if (refresh) reload();
      }
    }
  }

  function ask(order:Proposal) {
    if (sending.current || pending || stale) return;
    const check = reviewCheck(order,board,desk);
    if (!check) return;
    opener.current = document.activeElement as HTMLElement | null;
    if (order.action === 'review') void send({order,check});
    else review({order,check});
  }
  return {
    entry:groundEntries.get(key), update, busy, pending, notice, ask,
    cancel:() => review(undefined), accept:() => { if (pending) void send(pending); }, clear:() => report(undefined),
  };
}
