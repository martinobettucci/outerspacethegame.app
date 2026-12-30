/** @spec docs/BACKLOG.md#O1-121 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.199, 14.217 | docs/MANUAL_PLAN.md §10.195 */
/** @spec docs/BACKLOG.md#O1-110 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.196 | docs/MANUAL_PLAN.md §10.174 */
/** The two orders of a market: the offer that it posts and the pool that it holds. */
import { useEffect, useState } from 'react';
import { AlertTriangle, Store, Waves } from 'lucide-react';
import { ALL_RESOURCE_IDS, AMM_FEE_HOUSE_BP, ammLpFeeBp } from '@atg/shared';
import type { AmmSlotRaw, PlanetBuilding, PlanetDetail } from '../../api';
import { term } from '../../i18n/catalogue';
import { savingText } from '../../i18n/construction';
import { routeValue } from '../../i18n/issuedNames';
import { textFor } from '../../i18n/language';
import { resourceName, type Language } from '../../i18n/terms';
import { FirstMineNotice } from '../FirstMineNotice';
import { freeMarketSlot } from '../orderRules';
import { PanelBlock } from './PanelBlock';
import type { PanelProps } from './panelProps';

/** The other good of a pair that starts from the one asked. */
const beside = (good: string) => (good === 'ore' ? 'water' : 'ore');

export function OfferBlock({ building, goodAsked, slotAsked = 0, lang, onSaveMarketSlot }: {
  building: PlanetBuilding; goodAsked?: string; slotAsked?: number; lang: Language; onSaveMarketSlot: NonNullable<PanelProps['onSaveMarketSlot']>;
}) {
  const words = textFor(lang).planet;
  const slot = building.marketSlots?.[slotAsked];
  const posted = slot && !('mode' in slot) ? slot : undefined;
  const [slotGive, setSlotGive] = useState(posted?.give ?? 'ore');
  const [slotGet, setSlotGet] = useState(posted?.get ?? 'water');
  const [slotRate, setSlotRate] = useState(String(posted?.rate ?? '0.5'));
  const [slotDaily, setSlotDaily] = useState(String(posted?.dailyLimitT ?? '0'));
  /* The form opens on the good that led here; a posted offer stays on screen. */
  useEffect(() => {
    if (!goodAsked || posted) return;
    setSlotGive(goodAsked);
    setSlotGet((get) => (get === goodAsked ? beside(goodAsked) : get));
  }, [goodAsked]);
  return (
    <PanelBlock id="market" icon={Store} help="pairs" target="market"
      figure={posted && resourceName(lang, posted.give) + ' → ' + resourceName(lang, posted.get)}>
      {!posted && (
        <span className="ls-muted-copy">{words.marketNoSlot}</span>
      )}

      <div className="ls-inline-fields" data-names="">
        <label className="ls-field">
          <span>{words.marketBuys}</span>
          <select
            aria-label={words.marketBuys}
            className="ls-select"
            value={slotGive}
            onChange={(event) => setSlotGive(event.target.value)}
          >
            {ALL_RESOURCE_IDS.map((resource) => (
              <option key={resource} value={resource}>
                {resourceName(lang, resource)}
              </option>
            ))}
          </select>
        </label>
        <label className="ls-field">
          <span>{words.marketPays}</span>
          <select
            aria-label={words.marketPays}
            className="ls-select"
            value={slotGet}
            onChange={(event) => setSlotGet(event.target.value)}
          >
            {ALL_RESOURCE_IDS.map((resource) => (
              <option key={resource} value={resource}>
                {resourceName(lang, resource)}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="ls-inline-fields">
        <label className="ls-field">
          <span>
            {words.marketRate} ({term(lang, slotGet)}/T {term(lang, slotGive)})
          </span>
          <input
            className="ls-input"
            type="number"
            min={0.01}
            step={0.01}
            value={slotRate}
            onChange={(event) => setSlotRate(event.target.value)}
          />
        </label>
        <label className="ls-field">
          <span>{words.marketDailyLimit}</span>
          <input
            className="ls-input"
            type="number"
            min={0}
            step={1}
            value={slotDaily}
            onChange={(event) => setSlotDaily(event.target.value)}
          />
        </label>
      </div>
      <button
        type="button"
        className="ls-button ls-button--block"
        data-use-key
        onClick={() =>
          onSaveMarketSlot({
            slotIndex: slotAsked,
            give: slotGive,
            get: slotGet,
            rate: Number(slotRate),
            dailyLimitT: Number(slotDaily),
            // These terms belong to the chosen post, even though this form
            // only edits its pair, rate and daily limit.
            ...(posted && { absoluteLimitT: posted.absoluteLimitT, whitelist: posted.whitelist }),
          })
        }
      >
        <Store size={13} aria-hidden /> {words.marketSaveSlot}
      </button>
    </PanelBlock>
  );
}

const isPool = (slot: unknown): slot is AmmSlotRaw => !!slot && typeof slot === 'object' && 'mode' in slot;

export function PoolBlock({ building, world, goodAsked, triadNudge, lang, onSeedAmm, onAmmLiquidity }: {
  building: PlanetBuilding; world?: PlanetDetail; goodAsked?: string; triadNudge?: boolean | null; lang: Language;
  onSeedAmm: NonNullable<PanelProps['onSeedAmm']>; onAmmLiquidity: NonNullable<PanelProps['onAmmLiquidity']>;
}) {
  const words = textFor(lang).planet;
  const [ammX, setAmmX] = useState('ore');
  const [ammY, setAmmY] = useState('water');
  const [ammDepX, setAmmDepX] = useState('50');
  const [ammDepY, setAmmDepY] = useState('25');
  const [ammAddT, setAmmAddT] = useState('10');
  const [ammPct, setAmmPct] = useState('100');
  useEffect(() => {
    if (!goodAsked) return;
    setAmmX(goodAsked);
    setAmmY((y) => (y === goodAsked ? beside(goodAsked) : y));
  }, [goodAsked]);
  const tons = (amount: number, good: string) => routeValue(Math.floor(amount * 10) / 10, lang) + ' T ' + term(lang, good);
  const price = (rate: number, x: string, y: string) =>
    routeValue(Math.round(rate * 10_000) / 10_000, lang) + ' ' + term(lang, y) + '/' + term(lang, x);
  const pools = (building.marketSlots ?? []).filter(isPool);
  return (
    <PanelBlock id="pool" icon={Waves} help="pairs" target="pool" warn={!!triadNudge}
      figure={pools.length === 1 ? resourceName(lang, pools[0]!.pool.x) + ' ⇄ ' + resourceName(lang, pools[0]!.pool.y) : pools.length || null}>
      <p className="ls-section-subtitle">{words.ammHint}</p>
      {triadNudge && (
        <p className="ls-limiting-line" data-tone="warning" data-testid="triad-nudge">
          <AlertTriangle size={13} aria-hidden />
          <span>{words.triadNudge}</span>
        </p>
      )}
      {(building.marketSlots ?? [])
        .map((s, i) => ({ s, i }))
        .filter((entry): entry is { s: AmmSlotRaw; i: number } => isPool(entry.s))
        .map(({ s, i }) => (
          <div key={i} className="panel-fields panel-pool">
            <dl className="panel-readings" data-testid="amm-pool-line">
              <div><dt>{words.ammHeld}</dt><dd>{tons(s.pool.rx, s.pool.x)} · {tons(s.pool.ry, s.pool.y)}</dd></div>
              <div><dt>{words.ammPriceNow}</dt><dd>{price(s.pool.ry / s.pool.rx, s.pool.x, s.pool.y)}</dd></div>
              <div><dt>{words.ammFee}</dt><dd>{savingText(lang, (ammLpFeeBp(building.level) + AMM_FEE_HOUSE_BP) / 10_000)}</dd></div>
            </dl>
            <div className="ls-inline-fields">
              <label className="ls-field">
                <span>
                  {words.ammAddLabel} ({term(lang, s.pool.x)})
                </span>
                <input
                  className="ls-input"
                  type="number"
                  min={0.1}
                  step={0.1}
                  value={ammAddT}
                  onChange={(e) => setAmmAddT(e.target.value)}
                />
              </label>
              <button
                type="button"
                className="ls-button"
                aria-describedby={'pool-first-mine-' + i}
                onClick={() =>
                  onAmmLiquidity({
                    action: 'add',
                    slotIndex: i,
                    tonsX: Number(ammAddT),
                  })
                }
              >
                {words.ammAdd}
              </button>
            </div>
            <FirstMineNotice
              id={'pool-first-mine-' + i}
              world={world}
              oreT={
                s.pool.x === 'ore'
                  ? Number(ammAddT)
                  : s.pool.y === 'ore'
                    ? (Number(ammAddT) * s.pool.ry) / s.pool.rx
                    : 0
              }
            />
            <div className="ls-inline-fields">
              <label className="ls-field">
                <span>{words.ammPctLabel}</span>
                <input
                  className="ls-input"
                  type="number"
                  min={1}
                  max={100}
                  step={1}
                  value={ammPct}
                  onChange={(e) => setAmmPct(e.target.value)}
                />
              </label>
              <button
                type="button"
                className="ls-button ls-button--danger"
                onClick={() =>
                  onAmmLiquidity({
                    action: 'remove',
                    slotIndex: i,
                    pct: Number(ammPct),
                  })
                }
              >
                {words.ammWithdraw}
              </button>
            </div>
          </div>
        ))}
      {(() => {
        const free = freeMarketSlot(building);
        if (free === null) return null;
        const implied = Number(ammDepX) > 0 ? Number(ammDepY) / Number(ammDepX) : 0;
        return (
          <>
            <div className="ls-inline-fields" data-names="">
              <label className="ls-field">
                <span>{words.ammLegX}</span>
                <select
                  aria-label={words.ammLegX}
                  className="ls-select"
                  value={ammX}
                  onChange={(e) => setAmmX(e.target.value)}
                >
                  {ALL_RESOURCE_IDS.map((r) => (
                    <option key={r} value={r}>
                      {resourceName(lang, r)}
                    </option>
                  ))}
                </select>
              </label>
              <label className="ls-field">
                <span>{words.ammLegY}</span>
                <select
                  aria-label={words.ammLegY}
                  className="ls-select"
                  value={ammY}
                  onChange={(e) => setAmmY(e.target.value)}
                >
                  {ALL_RESOURCE_IDS.map((r) => (
                    <option key={r} value={r}>
                      {resourceName(lang, r)}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <div className="ls-inline-fields">
              <label className="ls-field">
                <span>{words.ammDepositX}</span>
                <input
                  className="ls-input"
                  type="number"
                  min={1}
                  step={0.1}
                  value={ammDepX}
                  onChange={(e) => setAmmDepX(e.target.value)}
                />
              </label>
              <label className="ls-field">
                <span>{words.ammDepositY}</span>
                <input
                  className="ls-input"
                  type="number"
                  min={1}
                  step={0.1}
                  value={ammDepY}
                  onChange={(e) => setAmmDepY(e.target.value)}
                />
              </label>
            </div>
            <p className="panel-reading" data-testid="amm-implied-price">{words.ammImpliedPrice} <b>{price(implied, ammX, ammY)}</b></p>
            <FirstMineNotice
              id="seed-first-mine"
              world={world}
              oreT={(ammX === 'ore' ? Number(ammDepX) : 0) + (ammY === 'ore' ? Number(ammDepY) : 0)}
            />
            <button
              type="button"
              className="ls-button ls-button--block"
              data-use-key
              aria-describedby="seed-first-mine"
              onClick={() =>
                onSeedAmm({
                  slotIndex: free!,
                  x: ammX,
                  y: ammY,
                  depositX: Number(ammDepX),
                  depositY: Number(ammDepY),
                })
              }
            >
              <Store size={13} aria-hidden /> {words.ammSeed}
            </button>
          </>
        );
      })()}
    </PanelBlock>
  );
}
