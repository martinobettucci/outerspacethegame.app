/** @spec docs/BACKLOG.md#O3 | docs/DIPLOMACY.md §2–4/§9 | docs/DESIGN_SYSTEM_APP.md §14.13 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O3 | docs/DIPLOMACY.md §1–§6 | docs/DESIGN_GUIDE.md §4/§6/§15 | docs/DESIGN_SYSTEM.md §6/§9 | docs/DESIGN_SYSTEM_APP.md §5/§6 | docs/MANUAL_PLAN.md §5. */
import { useState, type FormEvent } from 'react';
import { ArrowDownLeft, ArrowUpRight, FileSearch, Globe2, Map, Orbit, Telescope, Waypoints } from 'lucide-react';
import {
  ALL_RESOURCE_IDS, INTEL_TIER_STRATEGIC, RESOURCES, EXCHANGE_MIN_T, EXCHANGE_MAX_T, validReportPrice,
  type ChartGrant, type Charts as ChartDesk,
  type ResourceId, type ShareKind,
} from '@atg/shared';
import { ResourceIcon } from '../components/InventoryVisuals.js';
import { useAppState } from '../state.tsx';
import { quantity, date, labelOf, useCouncil, useFeed } from './orders.js';
import { Delayed, Empty, Heading, Picker, Switch, Waiting } from './Pieces.js';
import { Report } from './Report.js';

function Grant({ grant }: { grant: ChartGrant }) {
  const { setView } = useAppState();
  const { issue, busy } = useCouncil();
  const verb = grant.outgoing ? 'Revoke grant' : 'End grant';
  const planet = grant.kind === 'planet';
  return (
    <section className="dip-sheet">
      <header className="dip-art dip-art--science">
        <span className="dip-eyebrow">{grant.active ? 'Live grant' : 'Suspended'} · {labelOf(grant.kind)}</span>
        <h2>{grant.worldName}</h2><p>{grant.outgoing ? 'Shared with' : 'Shared by'} {grant.otherName}</p>
      </header>
      <div className="dip-form">
        <p>{planet ?
          `Read-only strategic intel at tier ${INTEL_TIER_STRATEGIC}. It includes buildings, defenses and known resource types. An ally in orbit can browse public warehouse stock here.` :
          'The receiver sees through the active telescope at this site, including its Scientific bonus. The view can change as the instrument or its governors change.'}</p>
        <p>{grant.active ? 'The grant gives no access to private stock or commands.' :
          'The view is paused. Check the source, bans and hostilities. It still occupies a grant slot.'}</p>
        <div className="dip-actions">
          {grant.active &&
            <button type="button" className="dip-button" data-tone="primary"
              onClick={() => setView({ kind: 'galaxy', bodyId: grant.worldId })}>
              <Orbit size={16} aria-hidden /> View on chart
            </button>}
          <button type="button" className="dip-button" disabled={busy}
            onClick={() => void issue({ kind: 'revoke', id: grant.id }, 'Grant ended.', {
              title: `${verb}?`, detail: `This live view at ${grant.worldName} will end. Direct discoveries and delivered reports remain available.`,
              accept: verb,
            })}>{verb}</button>
        </div>
      </div>
    </section>
  );
}

type ShareMode = ShareKind | 'report';
const methods = [
  { id: 'planet', label: 'Planet', icon: Globe2 },
  { id: 'telescope', label: 'Telescope', icon: Telescope },
  { id: 'report', label: 'Scan report', icon: FileSearch },
] as const;

function Share({ data, onSent }: { data: ChartDesk; onSent: (id: string) => void }) {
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
      }, paid ? 'Report offered. Awaiting local payment.' : 'Report delivered.', {
        title: paid ? 'Offer a copy?' : 'Deliver a permanent copy?',
        detail: paid
          ? `${contact.withName} can buy a dated scan of ${subject.name} for ${quantity(Number(tons))} T ${RESOURCES[resource].name} at ${port?.name}. Payment ends starter protection for both parties.`
          : `${contact.withName} will retain the complete deep scan of ${subject.name}. Sending the copy cannot be undone.`,
        accept: paid ? 'Offer report' : 'Deliver copy',
      });
      if (result?.id) onSent(result.id);
      return;
    }
    const result = await issue({ kind: 'share', bodyId: subject.id, source: kind, guestId: contact.withId },
      'Live grant issued.', {
        title: `Share the ${kind}?`,
        detail: `${contact.withName} will receive ${kind === 'planet' ? 'strategic intel on' : 'sight through the telescope at'} ${subject.name}. This uses one standing grant slot until ended.`,
        accept: 'Issue grant',
      });
    if (result?.id) onSent(result.id);
  }

  return (
    <section className="dip-sheet">
      <header className="dip-art dip-art--science">
        <span className="dip-eyebrow">Shared intelligence</span>
        <h2>{report ? 'Send a scan' : 'Share your sight'}</h2>
        <p>{report ? 'Choose a dated copy, free or for sale.' : 'Grant a contact a live view that you can revoke.'}</p>
      </header>
      {!channels.length ? (
        <Empty title="Establish a direct channel" icon={Waypoints}
          action="Open Signals" onAction={() => navigate('signals')}>
          Exchange a hail and a reply before sharing observations. Membership in a faction or table alone
          keeps your intelligence private.
        </Empty>
      ) : (
        <form className="dip-form" onSubmit={(event) => void send(event)}>
          <div className="dip-choice" role="group" aria-label="What to share">
            {methods.map(({ id, label, icon: Icon }) => (
              <button type="button" className="dip-button" key={id} aria-pressed={kind === id}
                onClick={() => setKind(id)}><Icon size={15} aria-hidden /> {label}</button>
            ))}
          </div>
          <div className="dip-fields">
            <Picker label="Recipient" value={contact?.withId ?? ''} onChange={setPicked}
              placeholder="Choose a contact" items={channels.map((c) => ({ id: c.withId, name: c.withName }))} />
            <Picker label={report ? 'Deep scan target' : 'Source world'} value={subject?.id ?? ''}
              placeholder={subject ? 'Choose a world' : 'None available'} onChange={setWorld}
              items={subjects.map((s) => ({
                id: s.id, name: kind === 'telescope' && 'telescope' in s
                  ? `${s.name} · L${s.telescope}` : s.name,
              }))} />
          </div>
          {kind === 'planet' && <p>Reveal this world and its strategic intel, including buildings and defenses.
            An ally hovering here can browse public warehouses. Private stock stays hidden.</p>}
          {kind === 'telescope' && <p>The active telescope lends its field of view, including the Scientific
            bonus. It pauses when disabled. This grant alone gives no access to warehouse stock.</p>}
          {full && <p className="dip-warning">
            Your standing grant slots are full. Revoke a grant or expand a diplomatic district.
          </p>}
          {!subject && <p className="dip-warning">
            {report ? 'You need your own deep sight to send a copy.' : kind === 'telescope'
              ? 'Build or activate a telescope on one of your worlds first.' : 'You need a colony to share a planet.'}
          </p>}
          {report && <>
            <p>Delivered copies are permanent. Include deposits, technology, defense and settlement data as
              observed now. Borrowed instruments cannot supply a copy.</p>
            <Switch label="Ask for payment" detail="Collect from a docked cargo or civil ship at one of your ports."
              checked={paid} onChange={setPaid} />
            {paid && <>
              <Picker label="Payment world" value={port?.id ?? ''} items={data.sources}
                onChange={setPort} placeholder="No available port" />
              <div className="dip-fields">
                <label className="dip-field">
                  <span>Payment resource</span>
                  <select value={resource} onChange={(e) => setResource(e.target.value as ResourceId)}>
                    {ALL_RESOURCE_IDS.map((id) => <option key={id} value={id}>{RESOURCES[id].name}</option>)}
                  </select>
                </label>
                <label className="dip-field">
                  <span>Amount in tons</span>
                  <input type="number" step={EXCHANGE_MIN_T} min={EXCHANGE_MIN_T} max={EXCHANGE_MAX_T} required value={tons}
                    onChange={(e) => setTons(e.target.value)} />
                </label>
              </div>
              <p className="dip-line"><ResourceIcon resource={resource} size={25} />
                {quantity(Number(tons))} T {RESOURCES[resource].name} · {port?.name}</p>
              {!validReportPrice(Number(tons)) && <p className="dip-warning">
                Use {quantity(EXCHANGE_MIN_T)} to {quantity(EXCHANGE_MAX_T)} T with up to six decimals.
              </p>}
              <p className="dip-warning">Payment ends starter protection for both players. Make sure your
                contact can dock at the chosen world.</p>
            </>}
          </>}
          <div className="dip-actions">
            <button type="submit" className="dip-button" data-tone="primary" disabled={!valid || busy}>
              <ArrowUpRight size={16} aria-hidden /> {report ? paid ? 'Offer report' : 'Send free copy' : 'Share view'}
            </button>
          </div>
        </form>
      )}
    </section>
  );
}

export function Charts() {
  const { allowance } = useCouncil();
  const [history,setHistory]=useState<string[]>([]);
  const before=history.at(-1);
  const { data, error, retry } = useFeed<ChartDesk>('/diplomacy/charts'+(before?'/'+before:''), 8_000);
  const [picked, setPicked] = useState('');
  const turn=(anchors:string[])=>{
    setPicked('');
    setHistory(anchors);
  };
  if (!data) return <Waiting error={error} retry={retry} label="Checking chart permissions" />;
  const grant = data.grants.find((g) => g.id === picked);
  const copy = data.reports.find((r) => r.id === picked);
  return (
    <>
      <aside className="comms-rail dip-stack" aria-label="Charts and reports">
        <Heading icon={Map} note={`${allowance.shares}/${allowance.maxShares} grant slots in use`}>Charts</Heading>
        <Delayed error={error} retry={retry} />
        <button type="button" className="dip-button" data-tone="primary" aria-pressed={!grant && !copy}
          onClick={() => setPicked('')}><Waypoints size={16} aria-hidden /> New share</button>
        <h3 className="dip-eyebrow">Standing grants · {data.grants.length}</h3>
        <div className="dip-list">
          {data.grants.map((g) => (
            <button type="button" key={g.id} className="dip-row" aria-pressed={picked === g.id}
              onClick={() => setPicked(g.id)}>
              {g.kind === 'planet' ? <Globe2 size={16} aria-hidden /> : <Telescope size={16} aria-hidden />}
              <span className="dip-contact">
                <strong>{g.worldName}</strong>
                <span>{g.outgoing ? 'To' : 'From'} {g.otherName}</span>
                <span>{labelOf(g.kind)} · {g.active ? 'Live' : 'Paused'}</span>
              </span>
            </button>
          ))}
          {!data.grants.length && <p className="dip-note">No live agreements yet.</p>}
        </div>
        <h3 className="dip-eyebrow">Scan reports · {data.reports.length}</h3>
        {(data.before || before) && <div role="group" aria-label="Report archive" className="dip-actions">
          {history.length>1&&<button type="button" className="dip-button" onClick={()=>turn([])}>Latest</button>}
          <button type="button" className="dip-button" onClick={()=>turn(history.slice(0,-1))} disabled={!before}>Newer</button>
          <button type="button" className="dip-button" onClick={()=>data.before && turn([...history,data.before])} disabled={!data.before}>Older</button>
        </div>}
        <div className="dip-list">
          {data.reports.map((r) => (
            <button type="button" key={r.id} className="dip-row" aria-pressed={picked === r.id}
              onClick={() => setPicked(r.id)}>
              {r.outgoing ? <ArrowUpRight size={16} aria-hidden /> : <ArrowDownLeft size={16} aria-hidden />}
              <span className="dip-contact">
                <strong>{r.targetName}</strong>
                <span data-state={r.offered ? 'invited' : undefined}>
                  {r.offered ? 'Offer' : 'Copy'} {r.outgoing ? 'to' : 'from'} {r.otherName}
                </span>
                <time dateTime={r.createdAt}>{date(r.createdAt)}</time>
              </span>
            </button>
          ))}
          {!data.reports.length && <p className="dip-note">Incoming and sent reports appear here.</p>}
        </div>
      </aside>

      {grant ? <Grant grant={grant} /> : copy ? <Report key={copy.id} copy={copy} /> :
        <Share data={data} onSent={id=>{setHistory([]);setPicked(id);}} />}
    </>
  );
}
