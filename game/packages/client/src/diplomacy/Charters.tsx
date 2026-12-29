/** @spec docs/BACKLOG.md#O1-112 | docs/DESIGN_SYSTEM_APP.md §14.199 */
/** @spec docs/BACKLOG.md#O3-8 | docs/EXCHANGE.md §11.7 | docs/DESIGN_SYSTEM_APP.md §14.124 | docs/MANUAL_PLAN.md §10.106 */
/** @spec docs/BACKLOG.md#O1-52 | docs/BACKLOG.md#O1-62 | docs/DESIGN_SYSTEM_APP.md §14.109 | docs/DAT.md §14.93 | docs/MANUAL_PLAN.md §10.93 */
/** @spec docs/BACKLOG.md#O1-50 | docs/DESIGN_SYSTEM_APP.md §§5, 14.45, 14.55, 14.81 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O1-49 | docs/DESIGN_SYSTEM_APP.md §14.85 | docs/DAT.md §14.65 */
/** @spec docs/BACKLOG.md#O1-40 | docs/DESIGN_SYSTEM_APP.md §§14.47/14.54 | docs/BROADCAST.md §7.4 | docs/OVERHAUL.md §O1.40 | docs/MANUAL_PLAN.md §10.32 */
/** @spec docs/BACKLOG.md#O3 | docs/DIPLOMACY.md §2–4/§9 | docs/DESIGN_SYSTEM_APP.md §14.13 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O3 | docs/DIPLOMACY.md §1–§6 | docs/DESIGN_GUIDE.md §4/§6/§15 | docs/DESIGN_SYSTEM.md §6/§9 | docs/DESIGN_SYSTEM_APP.md §5/§6 | docs/MANUAL_PLAN.md §5. */
import { tellCouncil } from './councilNotice.js';
import { askCouncil } from './councilDecision.js';
import { useLanguage as usePanelLanguage } from '../i18n/session';
import { diplomacyLabels } from '../i18n/diplomacyLabels';
import { useState, type FormEvent } from 'react';
import { BadgeCheck, BookOpen, Check, Flag, Landmark, MessageCircle, PenLine, ScrollText, Users } from 'lucide-react';
import {
  BANNER_GRACE_HOURS, CHARTER_CELLS, CHARTER_FOUNDERS, CHARTER_NAME_MAX, CHARTER_NAME_MIN,
  CHARTER_TAG_MAX, CHARTER_TAG_MIN, FACTION_CRESTS, MESSAGE_MAX_CHARS,
  type Assembly, type FactionCrest, type FactionDossier,
} from '@atg/shared';
import { useAppState } from '../state.tsx';
import { ResourceIcon } from '../components/InventoryVisuals.js';
import { count, date, useCouncil, useFeed } from './orders.js';
import { Banner, Delayed, Empty, Heading, Picker, Seal, Waiting } from './Pieces.js';
import { Roster } from './Roster.js';
import { FuelTender } from '../payment/FuelTender';
import { paidWith, useFuelTender } from '../payment/tender';

type Seat = Assembly['seats'][number];

function CharterText({ value, update }: { value: string; update: (value: string) => void }) {
  const lang = usePanelLanguage();
  const legends = diplomacyLabels[lang];
  return (
    <label className="dip-field">
      <span>{legends.publicCharter}</span>
      <textarea value={value} onChange={(e) => update(e.target.value)}
        rows={4} maxLength={MESSAGE_MAX_CHARS} placeholder={legends.whatDoThoseWhoFly} />
      <small>{legends.anyoneWhoSeesAMember} {value.length}/{MESSAGE_MAX_CHARS}</small>
    </label>
  );
}

function NewCharter({ seats, onCreate }: { seats: Seat[]; onCreate: (id: string) => void }) {
  const lang = usePanelLanguage();
  const legends = diplomacyLabels[lang];
  const { issue, bodyId, busy } = useCouncil();
  const [picked, setPicked] = useState(bodyId);
  const seat = seats.find((s) => s.id === picked) ?? seats[0];
  const [name, setName] = useState('');
  const [tag, setTag] = useState('');
  const [crest, setCrest] = useState<FactionCrest>(FACTION_CRESTS[0]);
  const [charter, setCharter] = useState('');
  const valid = name.trim().length >= CHARTER_NAME_MIN && tag.length >= CHARTER_TAG_MIN && /^[A-Z0-9]+$/.test(tag);
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!seat || !valid) return;
    const result = await issue({ kind: 'found', seatId: seat.id, charter: { name, tag, crest, charter } },
      tellCouncil('charterDrafted'));
    if (result?.id) onCreate(result.id);
  }
  return (
    <section className="dip-sheet">
      <header className="dip-art dip-art--banner">
        <Seal crest={crest} size={66} />
        <div>
          <span className="dip-eyebrow">{tag || legends.foundingCharter}</span>
          <h2>{name.trim() || legends.raiseABanner}</h2>
          <p>{legends.draftNowRatifyAfter} {CHARTER_FOUNDERS} signatures.</p>
        </div>
      </header>
      <form className="dip-form" onSubmit={(event) => void submit(event)}>
        <Picker label={legends.headquarters} value={seat?.id ?? ''} items={seats.map((s) =>
          ({ id: s.id, name: legends.cellsAvailable(s.name, count(s.cells, lang)) }))}
          onChange={setPicked} />
        <div className="dip-fields dip-fields--name">
          <label className="dip-field">
            <span>{legends.factionName}</span>
            <input autoComplete="off" placeholder={legends.factionName} value={name}
              onChange={(e) => setName(e.target.value)} minLength={CHARTER_NAME_MIN}
              maxLength={CHARTER_NAME_MAX} required />
            <small>{CHARTER_NAME_MIN}–{CHARTER_NAME_MAX} {legends.characters}</small>
          </label>
          <label className="dip-field">
            <span>{legends.insignia}</span>
            <input autoComplete="off" placeholder={legends.tag} value={tag} required
              onChange={(e) => setTag(e.target.value.toUpperCase())}
              minLength={CHARTER_TAG_MIN} maxLength={CHARTER_TAG_MAX} pattern="[A-Z0-9]+" />
            <small>{CHARTER_TAG_MIN}–{CHARTER_TAG_MAX} {legends.lettersAZOrDigits}</small>
          </label>
        </div>
        <fieldset className="dip-seals">
          <legend>{legends.chooseACrest}</legend>
          <div>
            {FACTION_CRESTS.map((choice) => (
              <label key={choice} data-active={choice === crest || undefined}>
                <input type="radio" name="crest" checked={choice === crest} value={choice}
                  onChange={() => setCrest(choice)} />
                <Seal crest={choice} size={33} />
                <span>{legends.crests[choice]}</span>
                {choice === crest && <Check size={14} aria-hidden />}
              </label>
            ))}
          </div>
        </fieldset>
        <CharterText value={charter} update={setCharter} />
        <p>{legends.aDraftCostsNothingRatification} <strong>{CHARTER_CELLS} {legends.tOfFuelCells}</strong> {legends.atThisHeadquartersChooseCarefully}</p>
        <div className="dip-actions">
          <button type="submit" className="dip-button" data-tone="primary"
            disabled={!valid || !seat || busy}>
            <PenLine size={16} aria-hidden /> {legends.createDraft}
          </button>
        </div>
      </form>
    </section>
  );
}

function Founding({ group, seat }: { group: FactionDossier; seat?: Seat }) {
  const lang = usePanelLanguage();
  const legends = diplomacyLabels[lang];
  const { issue, busy } = useCouncil();
  const signed = group.roster.filter((p) => p.role === 'owner' || p.role === 'founder').length;
  const owner = group.role === 'owner';
  const need = Math.max(0, CHARTER_FOUNDERS - signed);
  const tender = useFuelTender({ bodyId: seat?.id ?? '', resource: 'fuel_cells', dueT: owner ? CHARTER_CELLS : 0,
    purse: seat && { cargo: { fuel_cells: seat.cells, ...seat.fuel } } });
  const { signature } = tender;
  const reason = !seat ? legends.restoreSeat :
    need > 0 ? legends.waitingSignatures(need) :
    !tender.reason ? null : `${legends.deliverCells(count(CHARTER_CELLS - seat.cells, lang), seat.name)} ${tender.reason}`;
  return (
    <section className="dip-founding dip-stack" data-use-target="charter">
      <div className="dip-receipt">
        <span className="dip-line"><Users aria-hidden size={16} /> {signed}/{CHARTER_FOUNDERS} signatures</span>
        {owner && <span className="dip-line"><ResourceIcon resource="fuel_cells" size={23} />
          {seat ? count(seat.cells, lang) : '—'}/{CHARTER_CELLS} T</span>}
      </div>
      <div className="dip-progress" aria-hidden>
        {Array.from({ length: CHARTER_FOUNDERS }, (_item, i) =>
          <span key={i} data-done={i < signed || undefined} />)}
      </div>
      {owner ? <>
        <FuelTender tender={tender} />
        <p role="status">{reason ?? legends.readyToRatifyThePayment}</p>
        <div className="dip-actions">
          <button type="button" className="dip-button" data-tone="gold" data-use-key disabled={busy || !!reason}
            onClick={() => void issue({ kind: 'faction', id: group.id, action: 'ratify', ...(signature && { fuel: signature }) },
              tellCouncil('factionFounded', group.name), {
                ask: askCouncil('ratify', group.seatName, signed, paidWith({ resource: 'fuel_cells', tons: tender.goodT }, signature)), type: group.name,
              }).then((done) => { if (!done) tender.reload(); })}>
            <BadgeCheck size={16} aria-hidden /> {legends.ratifyCharter}
          </button>
          <button type="button" className="dip-button" data-tone="danger" disabled={busy}
            onClick={() => void issue({ kind: 'faction', id: group.id, action: 'cancel' },
              tellCouncil('draftCancelled'), {
                ask: askCouncil('cancelDraft'), type: group.name, danger: true,
              })}>{legends.cancelDraft}</button>
        </div>
      </> : <p>{legends.yourSignatureCountsTowardThe}</p>}
    </section>
  );
}

function Invitation({ group, blocked }: { group: FactionDossier; blocked: boolean }) {
  const lang = usePanelLanguage();
  const legends = diplomacyLabels[lang];
  const { issue, busy } = useCouncil();
  return (
    <section className="dip-stack">
      <p>{blocked ? legends.youAlreadyHoldACharter :
        group.mintedAt ? legends.joiningMakesYouAMember :
          legends.signingGivesYourConsentTo}</p>
      <div className="dip-actions">
        <button type="button" className="dip-button" data-tone="gold" disabled={busy || blocked}
          onClick={() => void issue({ kind: 'faction', id: group.id, action: 'accept', phase: group.mintedAt ? 'active':'draft' },
            tellCouncil(group.mintedAt ? 'factionJoined' : 'charterSigned'), {
              ask: askCouncil(group.mintedAt ? 'joinFaction' : 'signCharter', group.tag),
            })}>
          <BadgeCheck size={16} aria-hidden /> {group.mintedAt ? legends.joinFaction : legends.signCharter}
        </button>
        <button type="button" className="dip-button" disabled={busy}
          onClick={() => void issue({ kind: 'faction', id: group.id, action: 'decline' },
            tellCouncil('invitationDeclined'))}>{legends.decline}</button>
      </div>
    </section>
  );
}

function Dossier({ group, data }: { group: FactionDossier; data: Assembly }) {
  const lang = usePanelLanguage();
  const legends = diplomacyLabels[lang];
  const { issue, navigate, busy } = useCouncil();
  const [editing, setEditing] = useState(false);
  const [copy, setCopy] = useState(group.charter);
  const invitation = group.role === 'invited';
  const owner = group.role === 'owner';
  const blocked = data.factions.some((f) => f.role === 'owner' || f.role === 'member' || f.role === 'moderator');
  async function apply(e: FormEvent) {
    e.preventDefault();
    if (await issue({ kind: 'charter', id: group.id, text: copy }, tellCouncil('charterUpdated'))) setEditing(false);
  }

  return (
    <section className="dip-sheet">
      <header className="dip-art dip-art--banner">
        <Seal crest={group.crest} size={66} />
        <div>
          <span className="dip-eyebrow">{group.tag} · {invitation ? legends.invitation : legends.roles[group.role]}</span>
          <h2>{group.name}</h2>
          <p>{group.mintedAt ? `${legends.founded} ${date(group.mintedAt, lang)}` : legends.proposed} {legends.by} {group.ownerName}
            {group.seatName ? ` · ${group.seatName}` : ''}</p>
        </div>
      </header>
      <div className="dip-form">
        {editing ? (
          <form className="dip-stack" onSubmit={(e) => void apply(e)}>
            <CharterText value={copy} update={setCopy} />
            <div className="dip-actions">
              <button type="submit" className="dip-button" data-tone="primary"
                disabled={busy || copy === group.charter}>{legends.publishChanges}</button>
              <button type="button" className="dip-button" onClick={() => setEditing(false)}>{legends.cancel}</button>
            </div>
          </form>
        ) : (
          <section className="dip-stack">
            <h3 className="dip-eyebrow"><ScrollText size={15} aria-hidden /> {legends.publicCharter}</h3>
            <p className="dip-charter-copy" dir="auto">{group.charter || legends.noWrittenTerms}</p>
            <div className="dip-actions">
              {group.roomId && <button className="dip-button" data-tone="primary" type="button"
                onClick={() => navigate('tables', { tableId: group.roomId! })}>
                <MessageCircle size={16} aria-hidden /> {legends.factionChannel}
              </button>}
              {owner && group.mintedAt && <button className="dip-button" type="button"
                onClick={() => { setCopy(group.charter); setEditing(true); }}>
                <PenLine size={15} aria-hidden /> {legends.editCharter}
              </button>}
            </div>
          </section>
        )}
        {invitation ? <Invitation group={group} blocked={blocked} /> : <>
          {!group.mintedAt && <Founding group={group} seat={data.seats.find((s) => s.id === group.seatId)} />}
          <Roster group={group} />
          {!owner && (
            <div className="dip-actions">
              <button type="button" className="dip-button" data-tone="danger" disabled={busy}
                onClick={() => void issue({ kind: 'faction', id: group.id, action: 'leave', phase: group.mintedAt ? 'active':'draft' },
                  tellCouncil(group.mintedAt ? 'factionLeft' : 'signatureWithdrawn'), {
                    ask: askCouncil(group.mintedAt ? 'leaveFaction' : 'withdrawSignature'), type: group.name, danger: true,
                  })}>{group.mintedAt ? legends.leaveFaction : legends.withdrawSignature}</button>
            </div>
          )}
        </>}
      </div>
    </section>
  );
}

export function Charters() {
  const lang = usePanelLanguage();
  const legends = diplomacyLabels[lang];
  const { bodyId, navigate, channels } = useCouncil();
  const { me, setView } = useAppState();
  const { data, error, retry } = useFeed<Assembly>('/diplomacy/assembly');
  const [picked, setPicked] = useState<string>();
  if (!data) return <Waiting error={error} retry={retry} label={legends.gatheringAssembly} />;
  const own = data.factions.find((f) => f.role === 'owner' || f.role === 'moderator' || f.role === 'member');
  const group = !own && picked === 'create' ? undefined :
    data.factions.find((f) => f.id === picked) ?? own ?? data.factions[0];
  const site = me?.planets.find((p) => p.id === bodyId) ?? me?.planets[0];
  return (
    <>
      <aside className="comms-rail dip-stack" aria-label={legends.yourCharters}>
        <Heading icon={Flag} note={legends.memberships}>Factions</Heading>
        <Delayed error={error} retry={retry} />
        {data.banner?.retiredUntil && <Banner banner={data.banner} />}
        {!own && (data.seats.length > 0 || data.factions.length > 0) && (
          <button className="dip-button" aria-pressed={!group} type="button" data-tone="primary"
            onClick={() => setPicked('create')}>
            <BookOpen size={16} aria-hidden /> {data.seats.length ? legends.draftACharter : legends.foundingRequirements}
          </button>
        )}
        {!own && !data.seats.length && !data.factions.length && (
          <section className="dip-stack">
            <h3 className="dip-eyebrow"><BookOpen size={16} aria-hidden /> {legends.foundingRequirements}</h3>
            <div className="dip-list">
              <div className="dip-receipt"><span>{legends.activeHeadquarters}</span><strong>0</strong></div>
              <div className="dip-receipt"><span>{legends.directContacts}</span>
                <strong>{channels.length} / {CHARTER_FOUNDERS - 1}</strong></div>
              <div className="dip-receipt"><span>{legends.fuelCellsRequired}</span><strong>{CHARTER_CELLS} T</strong></div>
            </div>
          </section>
        )}
        <div className="dip-list">
          {data.factions.map((f) => (
            <button type="button" key={f.id} className="dip-row" aria-pressed={group?.id === f.id}
              onClick={() => setPicked(f.id)}>
              <Seal crest={f.crest} size={31} />
              <span className="dip-contact">
                <strong>{f.name}</strong>
                <span data-state={f.role}>{f.tag} · {legends.roles[f.role]}</span>
              </span>
            </button>
          ))}
        </div>
        <p className="dip-note">
          {own ? legends.factionsShareAPrivateChannel :
            `${legends.atLeast} ${CHARTER_FOUNDERS} ${legends.foundersSignIncludingTheOwner}`}
        </p>
        <button className="dip-button" type="button" onClick={() => navigate('signals')}>
          <Users size={15} aria-hidden /> {legends.viewContacts}
        </button>
      </aside>

      {group ? <Dossier group={group} data={data} key={group.id} /> : data.seats.length ?
        <NewCharter seats={data.seats} onCreate={setPicked} /> :
        <section className="dip-sheet">
          <header className="dip-art dip-art--large">
            <span className="dip-eyebrow">{legends.theAssembly}</span>
            <h2>{legends.aFlagOfYourOwn}</h2>
            <p>{legends.gatherFoundersWriteYourCharter}</p>
          </header>
          <Empty icon={Landmark} title={legends.establishAHeadquarters} action={site ? legends.visitLocal : legends.findLocalWorld}
            onAction={() => setView(site ? { kind: 'planet', planetId: site.id } : { kind: 'galaxy' })}>
            {legends.findAWorldWhoseTech} {CHARTER_CELLS} {legends.tOfFuelCellsThere}
          </Empty>
        </section>}
    </>
  );
}
