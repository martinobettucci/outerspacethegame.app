/** @spec docs/BACKLOG.md#O1-112 | docs/DESIGN_SYSTEM_APP.md §14.199 */
/** @spec docs/BACKLOG.md#O5-29 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.164 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.166 | docs/MANUAL_PLAN.md §10.144 */
/** @spec docs/BACKLOG.md#O1-85 | docs/DESIGN_SYSTEM_APP.md §14.139 | docs/MANUAL_PLAN.md §10.122 */
/** @spec docs/BACKLOG.md#O1-71 | docs/GAME_BOOK.md §10 | docs/DESIGN_SYSTEM_APP.md §14.98 | docs/MANUAL_PLAN.md §10.80 */
/** @spec docs/BACKLOG.md#O1-60 | docs/GAME_BOOK.md §18 | docs/DESIGN_SYSTEM_APP.md §14.94 | docs/DAT.md §14.79 | docs/MANUAL_PLAN.md §10.76 */
/** @spec docs/BACKLOG.md#O4-18 | docs/DIPLOMACY.md §5 | docs/COMBAT.md §4 | docs/MANUAL_PLAN.md §6 */
/** @spec docs/BACKLOG.md#O1-53 | docs/MANUAL_PLAN.md §3/§5/§10.75 | docs/DESIGN_SYSTEM_APP.md §14.93 | docs/DAT.md §14.78 */
/** @spec docs/BACKLOG.md#O3-3 | docs/EXCHANGE.md §2/3/7/8 | docs/DESIGN_GUIDE.md §3.5/6 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O1-40 | docs/DESIGN_SYSTEM_APP.md §§14.47/14.54 | docs/BROADCAST.md §7.4 | docs/OVERHAUL.md §O1.40 | docs/MANUAL_PLAN.md §10.32 */
/** @spec docs/BACKLOG.md#O1-39 | docs/DESIGN_GUIDE.md §17 | docs/DESIGN_SYSTEM_APP.md §8/§14.79 | docs/MANUAL_PLAN.md §5/§10.59 */
/** @spec docs/BACKLOG.md#O4 | docs/COMBAT.md §1–§7 | docs/DESIGN_GUIDE.md §6/§9.2/§10 | docs/DESIGN_SYSTEM.md §6/§9 | docs/DESIGN_SYSTEM_APP.md §5/§6/§14 | docs/MANUAL_PLAN.md §6 */
import { OrderAccount } from '../components/OrderAccount';
import { forecastOrder, stockOnly } from '../unlock/worksForecast';
import { orderWords } from '../i18n/orderWorks';
import {
  BadgeCheck, Boxes, ChevronRight, Clock3, Factory, Gauge, LockKeyhole,
  PackagePlus, Unlock, Users,
} from 'lucide-react';
import {
  UNITS, unitBuildCost, type CostBundle, type GroundCard,
  type GroundLine, type GroundWorld, type UnitKey,
} from '@atg/shared';
import { ResourceCost, ResourceInline } from '../components/InventoryVisuals';
import { useState } from 'react';
import { useWorkplace, useWorldReading } from '../hooks/useOreOutlook';
import { UnlockReview } from '../unlock/UnlockReview';
import { FirstMineNotice } from '../components/FirstMineNotice';
import { useCombatText, english } from './copy';
/** @spec docs/BACKLOG.md#O1-88 | docs/DESIGN_SYSTEM_APP.md §14.142 | docs/MANUAL_PLAN.md §10.121 */
import { AboutSection } from '../components/About';
import { ReviewBlock, SpendReview } from '../unlock/SpendReview';
import { spendCopy } from '../unlock/spendCopy';
import { useLanguage } from '../i18n/session';

import { Deadline, Inactive, Readout, UnitArt, UnitName } from './Instruments';
import { productionBlock } from './productionBlock';
import { UnitProfile } from './UnitProfile';
import { HelpMark } from '../codex/help';
import type { Controls } from './useDefense';

export interface Variant { key: UnitKey; level: number }

export function productionCost(card: GroundCard, level: number) {
  return card.unlocked ? unitBuildCost(card.key, level) : card.unlockCost;
}

function deficits(cost: CostBundle, stock: GroundWorld['supplies']) {
  return Object.entries(cost).flatMap(([resource, amount]) => {
    const need = (amount ?? 0) - (stock[resource] ?? 0);
    // Shown to a tenth of a ton. Round up, so that this delivery is enough.
    return need > 1e-8 ? [{ resource, need: Math.ceil(need * 10 - 1e-6) / 10 }] : [];
  });
}

export function productionReason(world: GroundWorld, card: GroundCard, level: number, district?: GroundLine, {copy,format}:Pick<typeof english,"copy"|"format">=english) {
  switch (productionBlock(world, card, level, district)) {
    case 'tech': return copy.noTech;
    case 'politics': return copy.noPolitics;
    case 'prerequisite': return format.nextTech(card.missing.map(format.titleCase));
    case 'district': return copy.noDistrict;
    case 'level': return copy.levelBlocked;
    case 'rate': return copy.noRate;
    case 'space': return copy.needSpace;
    default: return !card.unlocked && deficits(productionCost(card,level), world.supplies).length ? copy.needStock : null;
  }
}

export function ProductionGrid({ world, variant, district, selectLine, choose, reload }: {
  world: GroundWorld; variant: Variant; district?: GroundLine;
  reload?: () => void;
  selectLine: (id: string) => void; choose: (v: Variant) => void;
}) {
  const {copy, format, unitNames}=useCombatText();
  const account = useWorkplace(world.own && district?.jobs.length ? world.id : null);
  const refresh = async () => { reload?.(); await account.refresh(); };
  return <div className="def-stack">
    <div className="def-head">
      <h3 className="def-kicker"><Factory size={17} aria-hidden />{copy.cards}</h3>
      <span className="def-mono">{format.count(world.cards.filter((card) => card.unlocked).length,world.cards.length)}</span>
    </div>
    <div className="def-machines" role="group" aria-label={copy.cards}>
      {world.cards.map((card) => {
        const active = card.key === variant.key;
        const level = active ? variant.level : 1;
        const lock = !card.available || !world.military || (!card.unlocked && !!card.missing.length);
        const Icon = card.unlocked ? BadgeCheck : lock ? LockKeyhole : Unlock;
        return <button type="button" className="def-machine" data-locked={lock || undefined}
          key={card.key} aria-pressed={active} onClick={() => choose({ key: card.key, level })}>
          <div className="def-badge"><Icon aria-hidden size={15} />{UNITS[card.key].size.toUpperCase()}</div>
          <UnitArt kind={card.key} level={level} size={105} />
          <strong>{unitNames[card.key]}</strong>
          <small>{card.unlocked ? copy.build : copy.unlock}</small>
        </button>;
      })}
    </div>
    <div className="def-head">
      <h3 className="def-kicker"><Boxes size={17} aria-hidden />{copy.queue}</h3><HelpMark topic="units" />
      {world.lines.length > 1 && <select className="def-select" aria-label={copy.needDistrict}
        value={district?.id ?? ''} onChange={(e) => selectLine(e.target.value)}>
        {world.lines.map((line,i) => <option key={line.id} value={line.id}>{format.ordinalLine(i+1,line.level)}</option>)}
      </select>}
    </div>
    {district ? <>
      <div className="def-stats def-triple">
        <Readout label={copy.line} icon={Factory}>{format.level(district.level)}</Readout>
        <Readout label={copy.staff} icon={Users}>{format.staffing(district.workforce,district.optimal)}</Readout>
        <Readout label={copy.rate} icon={Gauge}>{format.pct(district.runPct/100)}</Readout>
      </div>
      {!district.jobs.length && <p className="def-hint">{copy.emptyQueue}</p>}
      {district.jobs.map((job, i) => {
        const work = account.world?.orders?.find(w => w.kind === 'unit' && w.subject?.queue === job.id);
        if (work) return <OrderAccount compact key={work.id} work={work} owner={world} refresh={refresh} />;
        return <div key={job.id} className="def-queue">
        <span className="def-mono">{format.ordinal(i + 1)}</span>
        <UnitArt kind={job.key} level={job.level} size={51} />
        <UnitName kind={job.key} level={job.level} />
        <div className="def-timing">
          {job.blocked ? <small data-risk>{world.siege ? copy.timerPaused : copy.fullLine}</small>
            : job.readyAt ? <Deadline label={copy.ready} at={job.readyAt} />
            : <span>{copy.waiting} · {format.lineTime(job.durationMs,world.timeScale)}</span>}
        </div>
        </div>;
      })}
      {district.jobs.some(job => job.blocked) && !world.siege &&
        <p className="def-hint" role="status">{copy.privateFull}</p>}
      {district.jobs.length > 1 && <p className="def-hint">{copy.lineBusy}</p>}
    </> : <Inactive reason={copy.noDistrict} />}
  </div>;
}

export function ProductionOrder({ world, variant, district, choose, controls }: {
  world: GroundWorld; variant: Variant; district?: GroundLine;
  choose: (v: Variant) => void; controls: Controls;
}) {
  const {copy, format, unitNames}=useCombatText();
  const { key, level } = variant;
  const card = world.cards.find((c) => c.key === key);
  const [reviewing, setReviewing] = useState<UnitKey | null>(null);
  /** Unit order under review. Only its review sends it. */
  const [building, setBuilding] = useState<number | null>(null);
  const lang = useLanguage();
  // An open review keeps its reading, even once the unit is known.
  const surface = useWorldReading(reviewing || building || (card && !card.unlocked) ? world.id : null);
  if (!card) return <Inactive reason={copy.noTech} />;
  const price = productionCost(card, level);
  const missing = deficits(price,world.supplies);
  const reason = productionReason(world,card,level,district,{copy,format});
  const size = UNITS[key].size;
  const free = world.privateFree?.[size] ?? Math.max(0, world.capacity[size] - world.stored[size]);
  const action = card.unlocked ? copy.build : copy.unlock;
  function submit() {
    if (!card || reason) return;
    if (!card.unlocked) return setReviewing(key);
    if (district) setBuilding(level);
  }
  const payBuild = async (grade: number) => {
    const refused = await controls.send({ action: 'unit_build', bodyId: world.id, districtId: district!.id, key, level: grade });
    if (refused) throw refused.refusal;
  };
  const payUnlock = async (unit: UnitKey) => {
    const refused = await controls.send({ action: 'unit_unlock', bodyId: world.id, key: unit });
    if (refused) throw refused.refusal;
  };
  return <section className="def-lane def-right" aria-label={copy.assembly} data-use-target="production">
    {reviewing && <UnlockReview world={surface} node={`unit_${reviewing}`} title={unitNames[reviewing]}
      pay={() => payUnlock(reviewing)} close={() => setReviewing(null)} />}
    {building && district && <SpendReview where={world.name} title={spendCopy[lang].order.unit(format.variant(key, building))}
      action={spendCopy[lang].order.unitKey} works={forecastOrder(surface?.worksStore ?? stockOnly(world.supplies, world.timeScale),
        unitBuildCost(key, building), (district.durationMs ?? 0) * world.timeScale / 3_600_000, district.id)}
      pay={() => payBuild(building)} close={() => setBuilding(null)}
      before={<AboutSection kind="unit" itemKey={key} level={building} />}>
      {district.durationMs ? <ReviewBlock title={spendCopy[lang].duration} icon={<Clock3 size={15} aria-hidden />}>
        <p>{format.lineTime(district.durationMs, world.timeScale)}</p>
      </ReviewBlock> : null}
    </SpendReview>}
    <UnitProfile kind={key} level={level} />
    <div role="group" aria-label={copy.levelSelect} className="def-pills def-toggle">
      {Array.from({ length: UNITS[key].levels }, (_, i) => i+1).map((mark) =>
        <button key={mark} type="button" className="def-btn" aria-pressed={level === mark}
          aria-label={format.variant(key,mark)} onClick={() => choose({ key, level: mark })}>
          <UnitArt kind={key} level={mark} size={40} />{format.level(mark)}
        </button>)}
    </div>
    <div className="def-card">
      <div className="def-head">
        <h3 className="def-kicker"><PackagePlus size={17} aria-hidden />{action}</h3>
        {card.unlocked && district?.durationMs
          ? <span className="def-inline"><Clock3 size={15} aria-hidden />{format.lineTime(district.durationMs, world.timeScale)}</span>
          : null}
      </div>
      <ResourceCost cost={price} size={27} />
      {missing.length > 0 && <div className="def-stack">
        <small data-risk>{copy.missing}</small>
        {missing.map(({ resource, need }) => <ResourceInline key={resource} resource={resource} amount={need} suffix=" T" />)}
      </div>}
      <Inactive reason={reason} />
      {card.unlocked && !!world.capacity[size] && <p className="def-hint">
        {copy.privateFree} · {size.toUpperCase()} {free}
        {free === 0 && <span data-risk> · {copy.remaining}</span>}
      </p>}
      {!reason && (
        <FirstMineNotice
          id="unit-first-mine"
          worldId={world.id}
          instalments={card.unlocked}
          oreT={price.ore ?? 0}
          node={card.unlocked ? undefined : `unit_${key}`}
        />
      )}
      <button className="def-btn def-gold" type="button" data-use-key aria-describedby="unit-first-mine" disabled={!!reason || controls.busy} onClick={submit}>
        {card.unlocked ? <Factory size={17} aria-hidden /> : <Unlock size={17} aria-hidden />}
        {action}<ChevronRight size={17} aria-hidden />
      </button>
      <p className="def-hint">{card.unlocked ? orderWords[lang].rule : copy.paid}</p>
    </div>
    {!card.unlocked && <details className="def-fold">
      <summary>{copy.build} · {format.level(level)}</summary>
      <ResourceCost cost={unitBuildCost(key, level)} />
    </details>}
  </section>;
}
