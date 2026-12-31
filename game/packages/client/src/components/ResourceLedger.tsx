/** @spec docs/BACKLOG.md#O5-51 | docs/DAT.md §14.229 | docs/DESIGN_SYSTEM_APP.md §14.240 | docs/MANUAL_PLAN.md §10.215 */
/** @spec docs/BACKLOG.md#O1-107 | docs/BACKLOG.md#O5-39 | docs/DAT.md §14.180 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.190 | docs/MANUAL_PLAN.md §10.168 */
/** @spec docs/BACKLOG.md#O5-44 | docs/DAT.md §14.191 | docs/DESIGN_SYSTEM_APP.md §14.193 | docs/MANUAL_PLAN.md §10.171 */
/** @spec docs/BACKLOG.md#O5-38 | docs/DAT.md §14.173 | docs/DESIGN_SYSTEM_APP.md §14.174 | docs/MANUAL_PLAN.md §10.152 */
/** @spec docs/BACKLOG.md#O6-90 | docs/DAT.md §14.171 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.172 | docs/MANUAL_PLAN.md §10.150 */
/** @spec docs/BACKLOG.md#O5-29 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.164 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.166 | docs/MANUAL_PLAN.md §10.144 */
/** @spec docs/BACKLOG.md#O2-54 | docs/DESIGN_GUIDE.md §§4.2, 4.4, 6.0 | docs/DAT.md §14.159 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.146, 14.163 | docs/MANUAL_PLAN.md §10.140 */
/** @spec docs/BACKLOG.md#O5-34 | docs/DAT.md §14.153 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.157 | docs/MANUAL_PLAN.md §10.134 */
/** @spec docs/BACKLOG.md#O5-30 | docs/BACKLOG.md#O5-31 | docs/DESIGN_GUIDE.md §§6.1–6.3 */
/** @spec docs/BACKLOG.md#O4-25 | docs/DAT.md §14.151 | docs/DESIGN_SYSTEM_APP.md §14.152 */
/** @spec docs/BACKLOG.md#O1-77 | docs/DAT.md §14.111 | docs/DAT.md §14.132 | docs/DESIGN_SYSTEM.md §§4–9 | docs/DESIGN_SYSTEM_APP.md §14.129 | docs/MANUAL_PLAN.md §10.111 */
/**
 * What makes and what uses each resource of a world or of a Crusader. One reading
 * for the ledger of the planet, the monitor of the supplies and the flying colony. Every figure comes from the
 * server; this screen only rounds them together.
 */
import { workTitle } from '../i18n/workTitle';
import type { WorkReading } from '../api';
import { useId, useMemo, useState } from 'react';
import { Sun, Wind, ChevronDown, Crosshair, Factory, Flame, Fuel, GraduationCap, Hammer, HelpCircle, Package, Recycle, Shield, Users, Wrench, type LucideIcon } from 'lucide-react';
import { GENERIC_MINE } from '@atg/shared';
import { siteLimit } from './serviceLevel';
import { teamAdvice } from '../i18n/noTeam';
import { siteName } from '../i18n/genericMine';
import type { DailyTake, MachiningOrder, ResourceId, UnitKey } from '@atg/shared';
import type { PlanetBuilding, PlanetDetail } from '../api';
import { combatText } from '../combat/copy';
import { levelMark, recipeName, titleTerm } from '../i18n/catalogue';
import { textFor } from '../i18n/language';
import { accountLabels } from '../i18n/accountLabels';
import { ledgerLabels } from '../i18n/ledgerLabels';
import { peopleLabels } from '../i18n/peopleLabels';
import { resourceName } from '../i18n/terms';
import { WorksTakes, awaitedGoods, worksName } from './WorksAccount';
import { weight } from '../i18n/displayUnits';
import { PEOPLE_ICONS } from './peopleIcons';
import { ResourceIcon } from './InventoryVisuals';
import { orderResources, printBalance, printGrains, printLine, type PrintedLine, type ResourceReading } from './resourceReading';
import './resourceLedger.css';

type Lang = 'en' | 'fr';
/** The part of a world that this reading needs. A flying colony has no building
 * and adds its orders, which also take from its stores. */
export type LedgerWorld = Pick<PlanetDetail, 'stock' | 'ledger' | 'buildings' | 'orders'> & { aboard?: Aboard };
type Aboard = { orders: readonly MachiningOrder[] };

export function orderName(lang: Lang, order: MachiningOrder): string {
  return order.kind === 'item' ? titleTerm(lang, order.name)
    : order.kind === 'unit' ? combatText(lang).format.variant(order.name as UnitKey, order.level ?? 1) : order.name;
}

export function limitingText(lang: Lang, limiting: string | null): string {
  const t = textFor(lang);
  if (!limiting) return '—';
  if (limiting.startsWith('input:')) return `${t.planet.inputStarved} ${resourceName(lang, limiting.slice(6))}`;
  return t.planet.limiting[limiting] ?? limiting;
}
export const balanceTone = (reading: ResourceReading) =>
  reading.balance < 0 ? 'danger' : reading.balance > 0 ? 'success' : 'idle';

function describe(lang: Lang, resource: ResourceId, line: PrintedLine, buildings: readonly PlanetBuilding[], aboard?: Aboard, orders?: readonly WorkReading[]): { icon: LucideIcon; name: string; note?: string } {
  const words = ledgerLabels[lang], names = peopleLabels[lang].names, { source } = line;
  switch (source.kind) {
    case 'order': {
      const work = orders?.find(w => w.id === source.id);
      if (work) return { icon: Hammer, name: words.aboard.order(workTitle(work, lang)) };
      const order = aboard?.orders.find((o) => o.id === source.id);
      return { icon: Hammer, name: order ? words.aboard.order(orderName(lang, order)) : words.other,
        note: line.tPerDay === 0 ? words.aboard.waiting : undefined };
    }
    case 'building': {
      const site = buildings.find((b) => b.id === source.id);
      if (!site) return { icon: Factory, name: words.other };
      const limit = siteLimit(site);
      const recipe = site.recipe === GENERIC_MINE.recipe ? ` · ${resourceName(lang, resource)}` : site.recipe ? ` · ${recipeName(lang, site.recipe)}` : '';
      const twin = buildings.some((b) => b.id !== site.id && b.key === site.key && b.level === site.level && b.recipe === site.recipe);
      return { icon: site.key === 'solar_field' ? Sun : site.key === 'wind_turbine' ? Wind : Factory,
        name: `${siteName(lang, site)} ${levelMark(lang, site.level)}${recipe}${twin && site.tileIndex !== null ? ` · ${words.plot(site.tileIndex + 1)}` : ''}`,
        note: limit === 'no_team' ? teamAdvice(lang, site.workforce)
          : limit && limit !== 'ok' ? limitingText(lang, limit) : undefined };
    }
    // @spec docs/BACKLOG.md#O5-28 | docs/DESIGN_SYSTEM_APP.md §14.149
    case 'works': {
      const work = orders?.find(w => w.id === source.id);
      if (work?.kind === 'burn') return { icon: Flame, name: workTitle(work, lang) };
      if (work) return { icon: Hammer, name: accountLabels[lang].ledger(workTitle(work, lang)) };
      const site = buildings.find((b) => b.id === source.id);
      return { icon: Hammer, name: site ? accountLabels[lang].ledger(worksName(site, lang)) : words.other };
    }
    case 'training': return { icon: GraduationCap, name: words.training };
    case 'people': {
      const use = source.people === 'forged' ? { silicon: words.parts, water: words.coolant }[resource as 'silicon'] : undefined;
      return { icon: PEOPLE_ICONS[source.people], name: names[source.people] + (use ? ` · ${use}` : '') };
    }
    case 'hoverFuel': return { icon: Fuel, name: aboard ? words.aboard.hoverFuel : words.hoverFuel };
    case 'hoverCrew': return { icon: Users, name: (aboard ? words.aboard : words).hoverCrew(names[source.people]) };
    case 'repair': return { icon: Wrench, name: words.repair };
    case 'repairVisitor': return { icon: Wrench, name: words.repairVisitor };
    default: return { icon: HelpCircle, name: words.other };
  }
}

function Lines({ title, empty, lines, total, reading, resource, buildings, aboard, orders, lang }: {
  title: string; empty: string; lines: readonly PrintedLine[]; total: number; reading: ResourceReading;
  resource: ResourceId; buildings: readonly PlanetBuilding[]; aboard?: Aboard; orders?: readonly WorkReading[]; lang: Lang;
}) {
  const heading = useId();
  return (
    <section className="ledger-side" aria-labelledby={heading}>
      <h5 id={heading}>{title} <strong>{printGrains(lang, total, reading.scale)}</strong></h5>
      {lines.length === 0 ? <p>{empty}</p> : (
        <ul>
          {lines.map((line, i) => {
            const { icon: Icon, name, note } = describe(lang, resource, line, buildings, aboard, orders);
            return (
              <li key={i} data-source={line.source.kind}>
                <Icon size={15} aria-hidden />
                <span><span className="ledger-source">{name}</span>{note && <small>{note}</small>}</span>
                <strong>{printLine(lang, line, reading.scale)}</strong>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

const DAILY_ICON: Record<DailyTake['by'], LucideIcon> = { workshop: Wrench, garrison: Shield };

/** Sources, uses, and what is taken in one payment a day. */
export function ResourceBreakdown({ resource, reading, buildings, aboard, orders, lang }: {
  resource: ResourceId; reading: ResourceReading; buildings: readonly PlanetBuilding[]; aboard?: Aboard; orders?: readonly WorkReading[]; lang: Lang;
}) {
  const words = ledgerLabels[lang], side = { reading, resource, buildings, aboard, orders, lang }, heading = useId();
  return (
    <div className="ledger-breakdown" data-testid="resource-breakdown">
      <Lines title={words.sources} empty={words.noSource} lines={reading.made} total={reading.madeGrains} {...side} />
      <Lines title={words.uses} empty={words.noUse} lines={reading.used} total={reading.usedGrains} {...side} />
      <WorksTakes orders={orders} good={resource} buildings={buildings} lang={lang} />
      {reading.fired && (
        <section className="ledger-side ledger-side--daily" aria-labelledby={heading + 'fired'}>
          <h5 id={heading + 'fired'}>{words.fired}</h5>
          <ul>
            <li data-source="fire">
              <Crosshair size={15} aria-hidden />
              <span className="ledger-source">{words.shots(reading.fired.shots)}</span>
              <strong>{weight(lang, reading.fired.tonnes)}</strong>
            </li>
          </ul>
        </section>
      )}
      {!!reading.returned && (
        <section className="ledger-side ledger-side--daily" aria-labelledby={heading + 'back'}>
          <h5 id={heading + 'back'}>{words.returnedDaily}</h5>
          <ul>
            <li data-source="recycled">
              <Recycle size={15} aria-hidden />
              <span className="ledger-source">{words.recycled}</span>
              <strong>{weight(lang, reading.returned)}</strong>
            </li>
          </ul>
        </section>
      )}
      {reading.daily.length > 0 && (
        <section className="ledger-side ledger-side--daily" aria-labelledby={heading}>
          <h5 id={heading}>{words.daily}</h5>
          <ul>
            {reading.daily.map((take) => {
              const Icon = DAILY_ICON[take.by];
              return (
                <li key={take.by} data-source={take.by}>
                  <Icon size={15} aria-hidden />
                  <span className="ledger-source">{take.by === 'garrison' ? words.garrison(take.units ?? 0) : words.workshop}</span>
                  <strong>{weight(lang, take.tonnes)}</strong>
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </div>
  );
}

export function ResourceLedger({ world, lang }: { world: LedgerWorld; lang: Lang }) {
  const words = ledgerLabels[lang], id = useId(), { perDay } = textFor(lang).planet;
  const [open, setOpen] = useState<ReadonlySet<ResourceId>>(new Set());
  const { moving, still } = useMemo(
    () => orderResources(world.ledger, world.stock, awaitedGoods(world.buildings, world.orders)), [world.ledger, world.stock, world.buildings, world.orders]);
  const toggle = (resource: ResourceId) => setOpen((now) => {
    const next = new Set(now);
    if (!next.delete(resource)) next.add(resource);
    return next;
  });
  return (
    <section className={`hw-block resource-ledger${world.aboard ? ' ledger-aboard' : ''}`} data-testid="net-production" aria-labelledby={id + 'title'}>
      <h4 className="hw-block__title" id={id + 'title'}><Package size={14} aria-hidden /> {words.title}</h4>
      <p className="ls-window-note">{world.ledger ? words.hint : words.missing}</p>
      <div className="ledger-head" aria-hidden="true">
        <span>{words.resource}</span><span>{words.stock}</span><span>{words.made} {perDay}</span>
        <span>{words.used} {perDay}</span><span>{words.balance} {perDay}</span>
      </div>
      <ul className="ledger-rows">
        {moving.map(({ resource, amount, reading }) => {
          const shown = open.has(resource), panel = `${id}-${resource}`;
          const once = reading.daily.reduce((sum, take) => sum + take.tonnes, 0);
          const figure = (label: string, text: string, tone?: string) => (
            <span className="ledger-figure" data-tone={tone}><small>{label} </small><b>{text} </b></span>
          );
          return (
            <li key={resource} data-resource={resource}>
              <button type="button" className="ledger-row" aria-expanded={shown} aria-controls={shown ? panel : undefined}
                onClick={() => toggle(resource)}>
                <span className="ledger-name">
                  <ResourceIcon resource={resource} size={24} decorative />
                  <span>{resourceName(lang, resource)}
                    {!shown && once > 0 && <>{' '}<small>{words.once(weight(lang, once))}</small></>}
                    {!shown && !!reading.returned && <>{' '}<small>{words.back(weight(lang, reading.returned))}</small></>}</span>
                </span>
                {figure(words.stock, weight(lang, amount))}
                {figure(words.made, world.ledger ? printGrains(lang, reading.madeGrains, reading.scale) : '—')}
                {figure(words.used, world.ledger ? printGrains(lang, reading.usedGrains, reading.scale) : '—')}
                {figure(words.balance, printBalance(lang, reading), balanceTone(reading))}
                <ChevronDown size={18} aria-hidden />
              </button>
              {shown && <div id={panel}>
                <ResourceBreakdown resource={resource} reading={reading} buildings={world.buildings} aboard={world.aboard} orders={world.orders} lang={lang} />
              </div>}
            </li>
          );
        })}
      </ul>
      {still.length > 0 && <>
        <h4 className="hw-block__title">{words.still}</h4>
        {(!world.aboard || world.ledger) && <p className="ls-window-note">{world.aboard ? words.aboard.stillHint : words.stillHint}</p>}
        <ul className="ledger-still">
          {still.map(({ resource, amount }) => (
            <li key={resource} data-resource={resource} data-empty={amount <= 0 || undefined}>
              <ResourceIcon resource={resource} size={20} decorative />
              <span>{resourceName(lang, resource)}</span> <strong>{weight(lang, amount)}</strong>
            </li>
          ))}
        </ul>
      </>}
    </section>
  );
}

/** The four figures of one resource, then its lines: the monitor of the supplies. */
export function ResourceFigures({ amount, reading, known, lang }: { amount: number; reading: ResourceReading; known: boolean; lang: Lang }) {
  const words = ledgerLabels[lang], { perDay } = textFor(lang).planet;
  const cell = (label: string, text: string, tone?: string) => <div><dt>{label}</dt><dd data-tone={tone}>{text}</dd></div>;
  return (
    <dl className="sample-readings">
      {cell(words.stock, weight(lang, amount), amount > 0 ? undefined : 'idle')}
      {cell(`${words.balance} ${perDay}`, printBalance(lang, reading), { danger: 'minus', success: 'plus', idle: 'idle' }[balanceTone(reading)])}
      {cell(`${words.made} ${perDay}`, known ? printGrains(lang, reading.madeGrains, reading.scale) : '—', 'idle')}
      {cell(`${words.used} ${perDay}`, known ? printGrains(lang, reading.usedGrains, reading.scale) : '—', 'idle')}
    </dl>
  );
}
