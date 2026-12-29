/** @spec docs/BACKLOG.md#O1-112 | docs/DESIGN_SYSTEM_APP.md §14.199 */
/** @spec docs/BACKLOG.md#O5-40 | docs/DESIGN_GUIDE.md §6.4 | docs/DAT.md §14.183 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.183 | docs/MANUAL_PLAN.md §10.160 */
/** @spec docs/BACKLOG.md#O6-91 | docs/DAT.md §14.174 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.175 */
/** @spec docs/BACKLOG.md#O1-85 | docs/DESIGN_SYSTEM_APP.md §14.139 | docs/MANUAL_PLAN.md §10.122 */
/** @spec docs/BACKLOG.md#O1-68 | docs/DAT.md §14.102 | docs/DESIGN_SYSTEM_APP.md §14.120 | docs/MANUAL_PLAN.md §10.101 */
/** @spec docs/BACKLOG.md#O2-40 | docs/DESIGN_GUIDE.md §11.4 | docs/DESIGN_SYSTEM_APP.md §14.116 | docs/MANUAL_PLAN.md §10.97 */
/** @spec docs/BACKLOG.md#O1-52 | docs/BACKLOG.md#O1-62 | docs/DESIGN_SYSTEM_APP.md §14.109 | docs/DAT.md §14.93 */
/** @spec docs/BACKLOG.md#O1-53 | docs/MANUAL_PLAN.md §3/§5/§10.75 | docs/DESIGN_SYSTEM_APP.md §14.93 | docs/DAT.md §14.78 */
/** @spec docs/BACKLOG.md#O6-34 | docs/DESIGN_GUIDE.md §1 | docs/OVERHAUL.md §O6.34 | docs/DESIGN_SYSTEM_APP.md §14.56 | docs/MANUAL_PLAN.md §10.34 | docs/DAT.md §2.7 */
/** @spec docs/BACKLOG.md#O1-40 | docs/DESIGN_SYSTEM_APP.md §§14.47/14.54 | docs/BROADCAST.md §7.4 | docs/OVERHAUL.md §O1.40 | docs/MANUAL_PLAN.md §10.32 */
/** @spec docs/BACKLOG.md#O5-6a | docs/GAME_BOOK.md §9/16/18 | docs/DESIGN_GUIDE.md §14 | docs/OPTIONAL_SERVICES.md §6 | docs/DAT.md §14.20 | docs/DESIGN_SYSTEM_APP.md §14.41 | docs/MANUAL_PLAN.md §10.20 */
/** @spec docs/BACKLOG.md#O3 | docs/EXCHANGE.md §1–§6 | docs/DESIGN_GUIDE.md §6, §11, §18 | docs/DESIGN_SYSTEM.md §6–§9 | docs/DESIGN_SYSTEM_APP.md §5, §5.1, §7–§9, §14 | docs/MANUAL_PLAN.md §5–§6 */
import { deadlineIso, humanTime } from '../hooks/devClock';
import type { PurposeKind } from '@atg/shared';
import { About, GearAbout, PurposeLine } from '../components/About';
import { characterTitle } from '@atg/shared';
import { levelMark } from '../i18n/catalogue';
import { useTimeBasis } from '../hooks/durations';
import { useContext, useId, type FormEvent, type ReactNode } from 'react';
import { ArrowRight, ChevronRight, CircleAlert, type LucideIcon } from 'lucide-react';
import { GEAR, ALL_RESOURCE_IDS, EXCHANGE_MAX_T, EXCHANGE_MIN_T, type ExchangeLot,
  type ExchangeParcel, type ResourceBundle, type ResourceId } from '@atg/shared';
import { ItemIcon, ResourceIcon } from '../components/InventoryVisuals';
import { CrewPortrait } from '../components/CrewPortrait';
import { VesselStage, hullPortrait } from '../scenes/three/VesselStage';
import { usePortText } from './portText';
import { SpecialityLines } from '../components/SpecialityLines';
import {DeskContext,useDesk,type ReviewRow} from './desk';
import { HelpMark, type HelpTopic } from '../codex/help';


export function Heading({ title, icon: Glyph, side, children }: {
  title: string; icon: LucideIcon; side?: ReactNode; children?: ReactNode;
}) {
  return <header className="ex-heading">
    <div><Glyph size={19} aria-hidden /><h2>{title}</h2></div>
    {side && <div className="ex-actions">{side}</div>}
    {children && <p>{children}</p>}
  </header>;
}

export function ChoiceBar<T extends string>({ label, value, options, onChange, topic, children }: {
  label: string; value: T; topic?: HelpTopic; options: { id: T; title: string; icon: LucideIcon; count?: number }[];
  onChange: (id: T) => void; children: ReactNode;
}) {
  const name = useId();
  return <div className="ex-sections">
    <div className={topic && 'ex-switchboard'}><div className="ex-switch" role="tablist" aria-label={label} onKeyDown={(event) => {
      const tabs = Array.from(event.currentTarget.querySelectorAll<HTMLButtonElement>('[role="tab"]'));
      const index = tabs.indexOf(event.target as HTMLButtonElement);
      const target = event.key === 'Home' ? 0 : event.key === 'End' ? tabs.length - 1
        : event.key === 'ArrowLeft' ? (index + tabs.length - 1) % tabs.length
          : event.key === 'ArrowRight' ? (index + 1) % tabs.length : null;
      if (target === null || index < 0) return;
      event.preventDefault();
      event.stopPropagation();
      tabs[target]?.focus();
      onChange(options[target]!.id);
    }}>
      {options.map(({ id, title, icon: Glyph, count }) => <button key={id}
        id={`${name}-${id}`} role="tab" type="button" aria-selected={value === id}
        aria-controls={name} tabIndex={value === id ? 0 : -1} onClick={() => onChange(id)}>
        <Glyph size={16} aria-hidden /><span>{title}</span>
        {!!count && <span className="ex-count">{count}</span>}
      </button>)}
    </div>{topic && <HelpMark topic={topic} />}</div>
    <div role="tabpanel" className="ex-stack" tabIndex={0} id={name} aria-labelledby={`${name}-${value}`}>
      {children}
    </div>
  </div>;
}

export function Empty({ title, message, icon: Glyph, children, art }: {
  title: string; message: string; icon: LucideIcon; children?: ReactNode; art?: string;
}) {
  return <div className="ex-empty">
    <div aria-hidden className="ex-empty__art">{art
      ? <img src={`/generated/models/${art}.webp`} alt="" /> : <Glyph size={42} strokeWidth={1.2} />}</div>
    <div><h3>{title}</h3><p>{message}</p>
      {children && <div className="ex-actions">{children}</div>}</div>
  </div>;
}

export function Form({ children, onSubmit, reason, label, footnote, primary = true, useKey }: {
  children: ReactNode; onSubmit: () => void; reason?: string; label: string; footnote?: ReactNode; primary?: boolean;
  /** The order key that a use of a stock puts under the keyboard (O1.112). */
  useKey?: boolean;
}) {
  const message = useId();
  const submit = (event: FormEvent) => { event.preventDefault(); if (!reason) onSubmit(); };
  return <form className="ex-form" onSubmit={submit}>
    {children}
    {footnote && <div className="ex-hint">{footnote}</div>}
    <div className="ex-submit">
      <div className="ex-validation" role="status" id={message}>
        {reason && <><CircleAlert aria-hidden size={16} /><span>{reason}</span></>}
      </div>
      <button type="submit" className={primary ? 'ex-action ex-primary' : 'ex-action'}
        aria-describedby={reason ? message : undefined} disabled={!!reason} data-use-key={useKey || undefined}>
        {label}<ChevronRight aria-hidden size={17} />
      </button>
    </div>
  </form>;
}

export function Quantity({ label: customLabel, value, onChange, min = EXCHANGE_MIN_T,
  max = EXCHANGE_MAX_T, fill, hint, disabled }: {
  label?: string; value: string; onChange: (next: string) => void;
  min?: number; max?: number; fill?: number; hint?: ReactNode; disabled?: boolean;
}) {
  const {exchangeText: t}=usePortText();
  const label=customLabel??t.resourceAmount;
  const id = useId();
  return <div className="ex-field">
    <label htmlFor={id}>{label}</label>
    <div className="ex-input">
      <input id={id} type="number" step="any" min={min} max={max} inputMode="decimal" autoComplete="off"
        value={value} required disabled={disabled} onChange={(e) => onChange(e.target.value)}
        aria-describedby={hint ? id + '-hint' : undefined} />
      {fill !== undefined && <button type="button" disabled={fill <= 0 || disabled}
        onClick={() => onChange(String(Math.min(max, fill)))}>{t.max}</button>}
    </div>
    {hint && <small id={id + '-hint'}>{hint}</small>}
  </div>;
}

export function ResourceSelect({ label, value, onChange, choices = ALL_RESOURCE_IDS, stock }: {
  label: string; value: ResourceId; onChange: (key: ResourceId) => void;
  choices?: readonly ResourceId[]; stock?: ResourceBundle;
}) {
  const {resourceName, tonnes}=usePortText();
  return <label className="ex-field">
    <span>{label}</span>
    <span className="ex-select">
      <span aria-hidden><ResourceIcon resource={value} size={29} /></span>
      <select value={value} onChange={(e) => onChange(e.target.value as ResourceId)}>
        {choices.map((key) => <option value={key} key={key}>
          {resourceName(key)}{stock ? ` · ${tonnes(stock[key] ?? 0)}` : ''}
        </option>)}
      </select>
    </span>
  </label>;
}

export function Balance({ label, used, max }: { label: string; used: number; max: number }) {
  const {number}=usePortText();
  const ratio = max > 0 ? Math.max(0, Math.min(1, used / max)) : 0;
  return <div className="ex-balance" data-full={max > 0 && used >= max || undefined}>
    <span>{label}</span><strong>{number(used)} / {max ? number(max) : '—'}</strong>
    <div className="ex-scale" aria-hidden><i style={{ width: `${ratio * 100}%` }} /></div>
  </div>;
}

export function Details({ rows, className = '' }: { rows: ReviewRow[]; className?: string }) {
  return <dl className={`ex-details ${className}`}>{rows.map(([key, value], i) =>
    <div key={i}><dt>{key}</dt><dd>{value}</dd></div>)}</dl>;
}

export function Resource({ id, amount, size = 25 }: { id: string; amount?: number; size?: number }) {
  const {tonnes, resourceName}=usePortText();
  return <span className="ex-resource">
    <span aria-hidden><ResourceIcon resource={id} size={size} /></span>
    {amount !== undefined && <strong>{tonnes(amount)}</strong>}
    <span>{resourceName(id)}</span>
  </span>;
}

export function Parcel({ value }: { value: ExchangeParcel }) {
  const {parcelName}=usePortText();
  if (value.kind === 'resource') return <Resource id={value.key} amount={value.tons} />;
  return <span className="ex-resource">
    {value.kind === 'item' && <span aria-hidden><ItemIcon itemKey={value.key} size={30} /></span>}
    {value.kind === 'ship' && <img alt="" width={36} src={`/generated/models/hull-${value.key}.webp`} />}
    {parcelName(value)}
  </span>;
}

export function Flow({ from, to, origin, destination }: {
  from: ReactNode; to: ReactNode; origin?: string; destination?: string;
}) {
  const {exchangeText: t}=usePortText();
  return <div className="ex-flow">
    <div><small>{origin??t.pay}</small>{from}</div><ArrowRight size={20} aria-hidden />
    <div><small>{destination??t.receive}</small>{to}</div>
  </div>;
}

export function Countdown({ until, label, human = false }: { until: string; label?: string; human?: boolean }) {
  const basis = useTimeBasis();
  const {exchangeText: t, date, timeLeft}=usePortText();
  const { nowMs } = useDesk();
  const stamp = human ? until : deadlineIso(until);
  return <time className="ex-time" dateTime={stamp} title={stamp && date(stamp)}>
    {label??t.closes} · {timeLeft(until, human ? humanTime(nowMs) : nowMs, human ? null : basis)}
  </time>;
}

export function lotName({pretty, lang}: Pick<ReturnType<typeof usePortText>, 'pretty' | 'lang'>, lot: Pick<ExchangeLot, 'kind' | 'key' | 'name' | 'npc'>) {
  if (lot.npc) return characterTitle(lang, lot.npc.gender, lot.npc.role);
  return lot.kind === 'ship' || lot.kind === 'planet' ? lot.name : pretty(lot.key);
}

export function deliveryHelp({exchangeText: t}: ReturnType<typeof usePortText>, lot: ExchangeLot, seller = false) {
  switch (lot.kind) {
    case 'planet': return t.inherited;
    case 'ship': return seller ? t.releaseCrew : t.foreignCrew;
    case 'unit': return t.unitPickup;
    case 'item': return GEAR[lot.key]?.design ? t.planPickup : t.gearPickup;
    case 'npc': return t.npcDelivery;
  }
}

export function PlanetDetails({ planet }: { planet: NonNullable<ExchangeLot['planet']> }) {
  const {pretty, exchangeText: t, resourceName}=usePortText();
  const names = (keys: string[]) => keys.length ? keys.map(pretty).join(', ') : t.none;
  return <section className="ex-planet" aria-label={t.governance}>
    <h3>{t.governance}</h3>
    <Details rows={[
      [t.tiles, planet.tiles], [t.deposits, planet.deposits.map(resourceName).join(', ') || t.none],
      [t.governor, names(planet.governors)], [t.temporary, planet.temporary ? pretty(planet.temporary) : t.none],
    ]} />
    <p><strong>{t.denied} · </strong>{names(planet.denied)}</p>
    <details><summary>{t.allowed} · {planet.allowed.length}</summary>
      <p>{names(planet.allowed)}</p>
      {planet.temporary && <p><strong>{t.permanent} · </strong>{names(planet.permanentAllowed)}</p>}
    </details>
  </section>;
}

export function LotArt({ lot, size = 66 }: { lot: ExchangeLot; size?: number }) {
  if (lot.npc) return <CrewPortrait {...lot.npc} size={size} />;
  if (lot.kind === 'item') return <ItemIcon itemKey={lot.key} size={size} />;
  const image = lot.kind === 'planet' ? `/generated/biome-${lot.key}.webp`
    : lot.kind === 'unit' ? `/generated/models/unit-${lot.key}-${lot.level}.webp`
      : lot.hull ? hullPortrait(lot.hull) : `/generated/models/hull-${lot.key}.webp`;
  return <img className="ex-model" data-kind={lot.kind} width={size} height={size} src={image} alt=""
    loading="lazy" decoding="async" />;
}

/** What a lot is, when the game has a sentence for it: a person or a world has none. */
function lotThing(lot: ExchangeLot): PurposeKind | null {
  if (lot.npc) return null;
  return lot.kind === 'item' ? 'gear' : lot.kind === 'unit' ? 'unit' : lot.kind === 'ship' ? 'hull' : null;
}

export function LotLabel({ lot, bare }: { lot: ExchangeLot; bare?: boolean }) {
  const thing = lotThing(lot);
  const messages=usePortText(); const {exchangeText: t, pretty, number, lang}=messages;
  const meta = [lot.kind === 'item' && GEAR[lot.key]?.design ? t.planDetails : t.assetTypes[lot.kind], lot.size?.toUpperCase(), lot.level && levelMark(lang, lot.level),
    lot.npc && characterTitle(lang, lot.npc.gender, lot.npc.rarity), lot.npc && characterTitle(lang, lot.npc.gender, lot.npc.people),
    lot.kind === 'ship' && pretty(lot.key.split('_')[0]!), lot.hp !== undefined && `${number(lot.hp)} ${t.hp}`];
  return <div className="ex-lot-title">
    <strong>{lotName(messages, lot)}</strong>
    <small>{meta.filter(Boolean).join(' · ')}</small>
    {!bare && thing && <PurposeLine kind={thing} itemKey={lot.key} />}
  </div>;
}

export function LotPreview({ lot }: { lot: ExchangeLot }) {
  const port = useContext(DeskContext)?.port;
  const {exchangeText: t, number, pretty}=usePortText();
  const thing = lotThing(lot);
  const rows: ReviewRow[] = [];
  if (lot.fuel !== undefined) rows.push([t.fuel, `${number(lot.fuel)} u`]);
  if (lot.equipment) rows.push([t.equipment, lot.equipment.map(pretty).join(', ') || t.none]);
  return <div className="ex-preview">
    {lot.hull && <div className="ex-turntable">
      <VesselStage compact ship={{ ...lot.hull, name: lot.name }} />
    </div>}
    <div className="ex-line">{!lot.hull && <LotArt lot={lot} size={80} />}<LotLabel lot={lot} bare /></div>
    {thing === 'gear' ? <GearAbout itemKey={lot.key} worldId={port?.own ? port.id : null} />
      : thing && <About kind={thing} itemKey={lot.key} level={lot.level} />}
    {lot.npc && <SpecialityLines person={{ ...lot.npc, statRolls: lot.npc.rolls }} />}
    {!!rows.length && <Details rows={rows} />}
    {lot.planet && <PlanetDetails planet={lot.planet} />}
  </div>;
}
