/** @spec docs/BACKLOG.md#O1-115 | docs/DESIGN_SYSTEM_APP.md §14.204 | docs/MANUAL_PLAN.md §10.182 */
/** @spec docs/BACKLOG.md#O1-113 | docs/DESIGN_SYSTEM_APP.md §14.200 | docs/DESIGN_GUIDE.md §11.4 | docs/DAT.md §14.195 | docs/MANUAL_PLAN.md §10.178 */
/** @spec docs/BACKLOG.md#O1-112 | docs/DESIGN_SYSTEM_APP.md §14.199 */
/** @spec docs/BACKLOG.md#O1-39 | docs/DESIGN_GUIDE.md §17 | docs/DESIGN_SYSTEM_APP.md §8/§14.79 | docs/MANUAL_PLAN.md §5/§10.59 */
/**
 * The recruitment desk: what a pod costs, whether this world can pay, and what
 * may come out. The order of the board is taken when the screen opens, when the
 * world changes and after an opening, never at a refresh. The good chosen moves
 * only by the hand of the player, or when a new world cannot pay it.
 */
import { Sparkles } from 'lucide-react';
import { useCallback, useEffect, useId, useState } from 'react';
import { podBoard, podGood, type PodBoard as Board, type PodStore, type ResourceId } from '@atg/shared';
import { api } from '../api';
import { HelpMark } from '../codex/help';
import { FirstMineNotice } from '../components/FirstMineNotice';
import { SignalState } from '../components/SignalState';
import { useWorkplace } from '../hooks/useOreOutlook';
import { bridgeLabels } from '../i18n/bridgeLabels';
import { useText } from '../i18n/language';
import { problemText } from '../i18n/problems';
import { useLanguage } from '../i18n/session';
import { useAppState } from '../state.tsx';
import { PodBoard } from './PodBoard';
import { PodCount } from './PodCount';
import { PodKey } from './PodKey';
import { PodOdds, PodsLeft } from './PodOdds';
import { PodReveal, type Recruit } from './PodReveal';
import { RosterPanel, type Roster } from './RosterPanel';
import { usePodList } from './usePodList';
import './recruit.css';

export function RecruitDesk() {
  const t = useText();
  const lang = useLanguage();
  const { me, view, setView } = useAppState();
  const asked = view.kind === 'market' ? view : undefined;
  const { list, failure, moves, read, seen } = usePodList();
  const payLabel = useId();

  const worlds = (me?.planets ?? []).filter((planet) => !planet.awaitingFounders);
  const [picked, setPicked] = useState(asked?.bodyId ?? '');
  // A sealed world recruits nobody: it is listed with its reason and never chosen.
  const hiring = worlds.filter((planet) => !planet.sealed);
  const worldId = hiring.some((planet) => planet.id === picked) ? picked : hiring[0]?.id;
  const { world, refresh } = useWorkplace(worldId);
  const store: PodStore | null = !me ? null : !worldId ? {}
    : world ? Object.fromEntries(Object.entries(world.stock).map(([good, held]) => [good, held.amount])) : null;

  const [chosen, setChosen] = useState<ResourceId | undefined>(asked?.pay);
  const [openings, setOpenings] = useState(0);
  const [sorted, setSorted] = useState<{ world: string; openings: number; board: Board } | null>(null);
  if (list && store && (!sorted || sorted.world !== (worldId ?? '') || sorted.openings !== openings)) {
    const board = podBoard(list.prices, store);
    // A good asked for stays at the opening of the screen; a new world keeps it only if it can pay.
    if (!sorted) setChosen(chosen ?? podGood(board, list.prices, store));
    else if (sorted.world !== (worldId ?? '')) setChosen(podGood(board, list.prices, store, chosen));
    setSorted({ world: worldId ?? '', openings, board });
  }

  const [busy, setBusy] = useState(false);
  const [refusal, setRefusal] = useState<{ error: unknown } | null>(null);
  const [recruit, setRecruit] = useState<Recruit | null>(null);
  const [roster, setRoster] = useState<Roster>([]);
  const readRoster = useCallback(() => api.npcs()
    .then((reply) => setRoster(reply.npcs))
    .catch(() => setRoster([])), []);
  useEffect(() => { void readRoster(); }, [readRoster]);

  /** A new choice closes what answered the one before. */
  const turnPage = () => {
    seen();
    setRecruit(null);
    setRefusal(null);
  };

  const open = () => {
    if (!worldId || !list || !chosen || busy) return;
    setBusy(true);
    turnPage();
    api.openPod({ planetId: worldId, resource: chosen, expected: { maxT: list.prices[chosen] } })
      .then(async (reply) => {
        setRecruit({ ...reply.npc, paid: reply.paid });
        await Promise.all([refresh(), read(), readRoster()]);
        setOpenings((count) => count + 1);
      })
      .catch(async (error: unknown) => {
        setRefusal({ error });
        await Promise.all([refresh(), read()]);
      })
      // The key waits for the price and the store of the next pod.
      .finally(() => setBusy(false));
  };

  const ready = list && store && chosen && sorted?.world === (worldId ?? '');
  const price = ready ? list.prices[chosen] : 0;
  const held = ready ? store[chosen] ?? 0 : 0;
  // The warning about the first ore mine concerns a pod that can be paid.
  const oreT = ready && chosen === 'ore' && list.eligibility.eligible && held >= price ? price : 0;

  return (
    <section aria-label={t.market.recruitTab} className="recruit-workspace">
      <div className="recruit-desk ops-panel">
        <div className="pod-head">
          <label className="ops-field pod-world">
            <span>{t.market.recruitWorld}</span>
            <select value={worldId ?? ''} onChange={(event) => { setPicked(event.target.value); turnPage(); }}>
              {worlds.map((planet) => <option key={planet.id} value={planet.id} disabled={planet.sealed}>
                {planet.sealed ? `${planet.name} · ${t.market.recruitSealed}` : planet.name}</option>)}
            </select>
          </label>
          {asked?.returnShipId && <button type="button" className="ops-button"
            onClick={() => setView({ kind: 'galaxy', fleet: true, shipId: asked.returnShipId })}>
            {bridgeLabels[lang].returnToShip}</button>}
        </div>

        {!ready && (failure && !list
          ? <SignalState kind="failed" actions={<button type="button" onClick={() => void read()}>{t.market.retry}</button>}>
              {problemText(failure.error, lang, true)}</SignalState>
          : <SignalState>{t.status.loading}</SignalState>)}

        {ready && (
          <div className="pod-deal" data-use-target="recruit">
            <div className="pod-head">
              <div className="pod-title">
                <h2 id={payLabel}>{t.market.recruitPayWith}</h2>
                <HelpMark topic="recruit" />
              </div>
              <PodCount list={list} lang={lang} />
            </div>

            <PodBoard lang={lang} labelledBy={payLabel} board={sorted.board} prices={list.prices} store={store}
              chosen={chosen} moves={moves} onChoose={(good) => { setChosen(good); turnPage(); }} />

            <div className="pod-order">
              <div className="pod-order__deal">
                <p role="status" className={refusal ? 'ops-notice' : 'pod-spoken'}>
                  {refusal ? <><Sparkles size={15} aria-hidden />
                    <span>{`${t.market.recruitRefused} — ${problemText(refusal.error, lang, true)}`}</span></>
                    : recruit ? t.market.recruitOpened : null}
                </p>
                <FirstMineNotice key={openings} id="pod-first-mine" world={world} oreT={oreT} />
                <PodKey lang={lang} list={list} good={chosen} heldT={held} hasWorld={!!worldId} sealed={!worldId && worlds.length > 0}
                  busy={busy} describedBy={oreT > 0 ? 'pod-first-mine' : undefined} onOpen={open} />
                <PodsLeft left={list.day.left} cap={list.day.cap} />
              </div>
              {recruit ? <PodReveal lang={lang} recruit={recruit} /> : <PodOdds lang={lang} />}
            </div>
          </div>
        )}
      </div>

      {/* The card above already reads the effects of the character it shows. */}
      <RosterPanel lang={lang} roster={roster} revealed={ready ? recruit?.id : undefined} />
    </section>
  );
}
