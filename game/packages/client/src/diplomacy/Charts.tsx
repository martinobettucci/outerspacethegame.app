/** @spec docs/BACKLOG.md#O1-52 | docs/BACKLOG.md#O1-62 | docs/DESIGN_SYSTEM_APP.md §14.109 | docs/DAT.md §14.93 | docs/MANUAL_PLAN.md §10.93 */
/** @spec docs/DESIGN_SYSTEM_APP.md §14.108 | docs/BACKLOG.md#O3-5 */
/** @spec docs/BACKLOG.md#O1-50 | docs/DESIGN_SYSTEM_APP.md §§5, 14.45, 14.55, 14.81 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O1-49 | docs/DESIGN_SYSTEM_APP.md §14.85 | docs/DAT.md §14.65 */
/** @spec docs/BACKLOG.md#O1-40 | docs/DESIGN_SYSTEM_APP.md §§14.47/14.54 | docs/BROADCAST.md §7.4 | docs/OVERHAUL.md §O1.40 | docs/MANUAL_PLAN.md §10.32 */
/** @spec docs/BACKLOG.md#O3 | docs/DIPLOMACY.md §2–4/§9 | docs/DESIGN_SYSTEM_APP.md §14.13 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O3 | docs/DIPLOMACY.md §1–§6 | docs/DESIGN_GUIDE.md §4/§6/§15 | docs/DESIGN_SYSTEM.md §6/§9 | docs/DESIGN_SYSTEM_APP.md §5/§6 | docs/MANUAL_PLAN.md §5. */
import { levelMark } from '../i18n/catalogue';
import { resourceName } from '../i18n/terms';
import { tellCouncil } from './councilNotice.js';
import { askCouncil } from './councilDecision.js';
import { useLanguage as usePanelLanguage } from '../i18n/session';
import { diplomacyLabels } from '../i18n/diplomacyLabels';
import { useState, type FormEvent } from 'react';
import { ArrowDownLeft, ArrowUpRight, FileSearch, Globe2, Map, Orbit, Telescope, Waypoints } from 'lucide-react';
import {
  ALL_RESOURCE_IDS, INTEL_TIER_STRATEGIC,  EXCHANGE_MIN_T, EXCHANGE_MAX_T, validReportPrice,
  type ChartGrant, type Charts as ChartDesk,
  type ResourceId, type ShareKind,
} from '@atg/shared';
import { ResourceIcon } from '../components/InventoryVisuals.js';
import { useAppState } from '../state.tsx';
import { quantity, date, whileOffered, useCouncil, useFeed } from './orders.js';
import { Delayed, Empty, Heading, Picker, Switch, Waiting } from './Pieces.js';
import { Report } from './Report.js';

function Grant({ grant }: { grant: ChartGrant }) {
  const lang = usePanelLanguage();
  const legends = diplomacyLabels[lang];
  const { setView } = useAppState();
  const { issue, busy } = useCouncil();
  const verb = grant.outgoing ? legends.revokeGrant : legends.endGrant;
  const planet = grant.kind === 'planet';
  return (
    <section className="dip-sheet">
      <header className="dip-art dip-art--science">
        <span className="dip-eyebrow">{grant.active ? legends.liveGrant : legends.suspended} · {legends.kinds[grant.kind]}</span>
        <h2>{grant.worldName}</h2><p>{grant.outgoing ? legends.sharedWith : legends.sharedBy} {grant.otherName}</p>
      </header>
      <div className="dip-form">
        <p>{planet ?
          `${legends.readOnlyStrategicIntelAt} ${INTEL_TIER_STRATEGIC}${legends.itIncludesBuildingsDefensesAnd}` :
          legends.theReceiverSeesThroughThe}</p>
        <p>{grant.active ? legends.theGrantGivesNoAccess :
          legends.theViewIsPausedCheck}</p>
        <div className="dip-actions">
          {grant.active &&
            <button type="button" className="dip-button" data-tone="primary"
              onClick={() => setView({ kind: 'galaxy', bodyId: grant.worldId })}>
              <Orbit size={16} aria-hidden /> {legends.viewOnChart}
            </button>}
          <button type="button" className="dip-button" disabled={busy}
            onClick={() => void issue({ kind: 'revoke', id: grant.id }, tellCouncil('grantEnded'), {
              ask: askCouncil(grant.outgoing ? 'revokeGrant' : 'endGrant', grant.worldName),
            })}>{verb}</button>
        </div>
      </div>
    </section>
  );
}

type ShareMode = ShareKind | 'report';
const methods = [
  { id: 'planet', icon: Globe2 },
  { id: 'telescope', icon: Telescope },
  { id: 'report', icon: FileSearch },
] as const;

function Share({ data, onSent }: { data: ChartDesk; onSent: (id: string) => void }) {
  const lang = usePanelLanguage();
  const legends = diplomacyLabels[lang];
  const { channels, bodyId, peerId, issue, busy, navigate, allowance } = useCouncil();
  const [picked, setPicked] = useState(peerId ?? '');
  const [world, setWorld] = useState(bodyId ?? '');
  const [kind, setKind] = useState<ShareMode>('planet');
  const [paid, setPaid] = useState(false);
  const [portId, setPort] = useState(bodyId ?? '');
  const [resource, setResource] = useState<ResourceId>('fuel_cells');
  const [tons, setTons] = useState('1');
  const contact = channels.find((c) => c.withId === picked);
  const report = kind === 'report';
  const offered = report && paid;
  const subjects = report ? data.candidates : kind === 'telescope'
    ? data.sources.filter((s) => s.telescope > 0) : data.sources;
  const subject = subjects.find((s) => s.id === world) ?? subjects[0];
  const port = data.sources.find((p) => p.id === portId) ?? data.sources[0];
  const full = !report && allowance.shares >= allowance.maxShares;
  const valid = !!contact && !!subject && !full &&
    (!offered || (port && validReportPrice(Number(tons))));
  async function send(e: FormEvent) {
    e.preventDefault();
    if (!subject || !contact || !valid) return;
    if (kind === 'report') {
      const result = await issue({
        kind: 'report', targetId: subject.id, guestId: contact.withId,
        terms: paid && port ? { portId: port.id, resource, tons: Number(tons) } : undefined,
      }, tellCouncil(paid ? 'reportOffered' : 'reportDelivered'), {
        ask: paid && port
          ? askCouncil('offerReport', contact.withName, subject.name, { tons: Number(tons), resource }, port.name)
          : askCouncil('deliverReport', contact.withName, subject.name),
      }, paid ? whileOffered<ChartDesk>('/diplomacy/charts', (desk, sent) =>
        desk.reports.some((r) => r.id === sent.id && r.offered)) : undefined);
      if (result?.id) onSent(result.id);
      return;
    }
    const result = await issue({ kind: 'share', bodyId: subject.id, source: kind, guestId: contact.withId },
      tellCouncil('grantIssued'), {
        ask: askCouncil('share', kind, contact.withName, subject.name),
      });
    if (result?.id) onSent(result.id);
  }

  return (
    <section className="dip-sheet">
      <header className="dip-art dip-art--science">
        <span className="dip-eyebrow">{legends.sharedIntelligence}</span>
        <h2>{report ? legends.sendAScan : legends.shareYourSight}</h2>
        <p>{report ? legends.chooseADatedCopyFree : legends.grantAContactALive}</p>
      </header>
      {!channels.length ? (
        <Empty title={legends.establishADirectChannel} icon={Waypoints}
          action={legends.openSignals} onAction={() => navigate('signals')}>
          {legends.exchangeAHailAndA}
        </Empty>
      ) : (
        <form className="dip-form" onSubmit={(event) => void send(event)}>
          <div className="dip-choice" role="group" aria-label={legends.whatToShare}>
            {methods.map(({ id, icon: Icon }) => (
              <button type="button" className="dip-button" key={id} aria-pressed={kind === id}
                onClick={() => setKind(id)}><Icon size={15} aria-hidden /> {legends.kinds[id]}</button>
            ))}
          </div>
          <div className="dip-fields">
            <Picker label={legends.recipient} value={contact?.withId ?? ''} onChange={setPicked}
              placeholder={legends.chooseAContact} items={channels.map((c) => ({ id: c.withId, name: c.withName }))} />
            <Picker label={report ? legends.scanTarget : legends.sourceWorld} value={subject?.id ?? ''}
              placeholder={subject ? legends.chooseAWorld : legends.noneAvailable} onChange={setWorld}
              items={subjects.map((s) => ({
                id: s.id, name: kind === 'telescope' && 'telescope' in s
                  ? `${s.name} · ${levelMark(lang, Number(s.telescope))}` : s.name,
              }))} />
          </div>
          {kind === 'planet' && <p>{legends.revealThisWorldAndIts}</p>}
          {kind === 'telescope' && <p>{legends.theActiveTelescopeLendsIts}</p>}
          {full && <p className="dip-warning">
            {legends.yourStandingGrantSlotsAre}
          </p>}
          {!subject && <p className="dip-warning">
            {report ? legends.youNeedYourOwnDeep : kind === 'telescope'
              ? legends.buildOrActivateATelescope : legends.youNeedAColonyTo}
          </p>}
          {report && <>
            <p>{legends.deliveredCopiesArePermanentInclude}</p>
            <Switch label={legends.askPayment} detail={legends.askPaymentDetail}
              checked={paid} onChange={setPaid} />
            {paid && <>
              <Picker label={legends.paymentWorld} value={port?.id ?? ''} items={data.sources}
                onChange={setPort} placeholder={legends.noAvailablePort} />
              <div className="dip-fields">
                <label className="dip-field">
                  <span>{legends.paymentResource}</span>
                  <select value={resource} onChange={(e) => setResource(e.target.value as ResourceId)}>
                    {ALL_RESOURCE_IDS.map((id) => <option key={id} value={id}>{resourceName(lang, id)}</option>)}
                  </select>
                </label>
                <label className="dip-field">
                  <span>{legends.amountInTons}</span>
                  <input type="number" step={EXCHANGE_MIN_T} min={EXCHANGE_MIN_T} max={EXCHANGE_MAX_T} required value={tons}
                    onChange={(e) => setTons(e.target.value)} />
                </label>
              </div>
              <p className="dip-line"><ResourceIcon resource={resource} size={25} />
                {quantity(Number(tons), lang)} T {resourceName(lang, resource)} · {port?.name}</p>
              {!validReportPrice(Number(tons)) && <p className="dip-warning">
                {legends.use} {quantity(EXCHANGE_MIN_T, lang)} {legends.to} {quantity(EXCHANGE_MAX_T, lang)} {legends.tWithUpToSix}
              </p>}
              <p className="dip-warning">{legends.paymentEndsStarterProtectionFor}</p>
            </>}
          </>}
          <div className="dip-actions">
            <button type="submit" className="dip-button" data-tone="primary" disabled={!valid || busy}>
              <ArrowUpRight size={16} aria-hidden /> {report ? paid ? legends.offerReport : legends.sendFreeCopy : legends.shareView}
            </button>
          </div>
        </form>
      )}
    </section>
  );
}

export function Charts() {
  const lang = usePanelLanguage();
  const legends = diplomacyLabels[lang];
  const { allowance } = useCouncil();
  const [history,setHistory]=useState<string[]>([]);
  const before=history.at(-1);
  const { data, error, retry } = useFeed<ChartDesk>('/diplomacy/charts'+(before?'/'+before:''), 8_000);
  const [picked, setPicked] = useState('');
  const turn=(anchors:string[])=>{
    setPicked('');
    setHistory(anchors);
  };
  if (!data) return <Waiting error={error} retry={retry} label={legends.checkingCharts} />;
  const grant = data.grants.find((g) => g.id === picked);
  const copy = data.reports.find((r) => r.id === picked);
  return (
    <>
      <aside className="comms-rail dip-stack" aria-label={legends.chartsAndReports}>
        <Heading icon={Map} note={legends.grantSlots(allowance.shares, allowance.maxShares)}>{legends.charts}</Heading>
        <Delayed error={error} retry={retry} />
        <button type="button" className="dip-button" data-tone="primary" aria-pressed={!grant && !copy}
          onClick={() => setPicked('')}><Waypoints size={16} aria-hidden /> {legends.newShare}</button>
        <h3 className="dip-eyebrow">{legends.standingGrants} {data.grants.length}</h3>
        <div className="dip-list">
          {data.grants.map((g) => (
            <button type="button" key={g.id} className="dip-row" aria-pressed={picked === g.id}
              onClick={() => setPicked(g.id)}>
              {g.kind === 'planet' ? <Globe2 size={16} aria-hidden /> : <Telescope size={16} aria-hidden />}
              <span className="dip-contact">
                <strong>{g.worldName}</strong>
                <span>{g.outgoing ? legends.toTitle : legends.from} {g.otherName}</span>
                <span>{legends.kinds[g.kind]} · {g.active ? legends.live : legends.paused}</span>
              </span>
            </button>
          ))}
          {!data.grants.length && <p className="dip-note">{legends.noLiveAgreementsYet}</p>}
        </div>
        <h3 className="dip-eyebrow">{legends.scanReports} {data.reports.length}</h3>
        {(data.before || before) && <div role="group" aria-label={legends.reportArchive} className="dip-actions">
          {history.length>1&&<button type="button" className="dip-button" onClick={()=>turn([])}>{legends.latest}</button>}
          <button type="button" className="dip-button" onClick={()=>turn(history.slice(0,-1))} disabled={!before}>{legends.newer}</button>
          <button type="button" className="dip-button" onClick={()=>data.before && turn([...history,data.before])} disabled={!data.before}>{legends.older}</button>
        </div>}
        <div className="dip-list">
          {data.reports.map((r) => (
            <button type="button" key={r.id} className="dip-row" aria-pressed={picked === r.id}
              onClick={() => setPicked(r.id)}>
              {r.outgoing ? <ArrowUpRight size={16} aria-hidden /> : <ArrowDownLeft size={16} aria-hidden />}
              <span className="dip-contact">
                <strong>{r.targetName}</strong>
                <span data-state={r.offered ? 'invited' : undefined}>
                  {r.offered ? legends.offer : legends.copy} {r.outgoing ? legends.to : legends.fromInline} {r.otherName}
                </span>
                <time dateTime={r.createdAt}>{date(r.createdAt, lang)}</time>
              </span>
            </button>
          ))}
          {!data.reports.length && <p className="dip-note">{legends.incomingAndSentReportsAppear}</p>}
        </div>
      </aside>

      {grant ? <Grant grant={grant} /> : copy ? <Report key={copy.id} copy={copy} /> :
        <Share data={data} onSent={id=>{setHistory([]);setPicked(id);}} />}
    </>
  );
}
