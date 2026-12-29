/** @spec docs/BACKLOG.md#O1-118 | docs/DESIGN_SYSTEM_APP.md §§14.190, 14.209 */
/** @spec docs/BACKLOG.md#O5-29 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.164 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.166 | docs/MANUAL_PLAN.md §10.144 */
/** @spec docs/BACKLOG.md#O1-85 | docs/DESIGN_SYSTEM_APP.md §14.139 | docs/MANUAL_PLAN.md §10.122 */
/** @spec docs/BACKLOG.md#O1-52 | docs/BACKLOG.md#O1-62 | docs/DESIGN_SYSTEM_APP.md §14.109 | docs/DAT.md §14.93 | docs/MANUAL_PLAN.md §10.93 */
/** @spec docs/BACKLOG.md#O1-41 | docs/OVERHAUL.md §O1.41 | docs/DAT.md §14.33 | docs/DESIGN_SYSTEM_APP.md §14.55 | docs/MANUAL_PLAN.md §10.33 */
/** @spec docs/BACKLOG.md#O1-40 | docs/DESIGN_SYSTEM_APP.md §§14.47/14.54 | docs/BROADCAST.md §7.4 | docs/OVERHAUL.md §O1.40 | docs/MANUAL_PLAN.md §10.32 */
/** @spec docs/BACKLOG.md#O2-28 | docs/GEAR_CATALOG.md §4.1 | docs/GAME_BOOK.md §14 | docs/DESIGN_GUIDE.md §8.2 | docs/FLIGHT.md §12 | docs/DESIGN_SYSTEM.md §6/9 | docs/DESIGN_SYSTEM_APP.md §5.1/14.6 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O4 | docs/COMBAT.md §1–§7 | docs/DESIGN_GUIDE.md §6/§9.2/§10 | docs/DESIGN_SYSTEM.md §6/§9 | docs/DESIGN_SYSTEM_APP.md §5/§6/§14 | docs/MANUAL_PLAN.md §6 */
import { OrderAccount } from '../components/OrderAccount';
import { ListAbout } from '../components/About';
import {useLanguage} from '../i18n/session';
import { Box, PackageOpen, Plus, Wrench, X } from 'lucide-react';
import {
  GEAR, HULLS, UNINSTALL_HOURS, canFitGear, type CombatShip, type InstalledUpgrades,
} from '@atg/shared';
import { ItemIcon, ResourceCost } from '../components/InventoryVisuals';
import { useCombatText } from './copy';

import { Deadline, Inactive, State, UnitArt, UnitName } from './Instruments';
import type { Controls } from './useDefense';
/** @spec docs/BACKLOG.md#O1-88 | docs/DESIGN_SYSTEM_APP.md §14.142 | docs/MANUAL_PLAN.md §10.121 */
import { useState } from 'react';
import { useWorkplace } from '../hooks/useOreOutlook';
import { InstallReview, RemovalReview } from '../unlock/FittingReview';

export function gearKeys(upgrades: InstalledUpgrades): string[] {
  return Object.entries(upgrades).map(([slot, level]) => slot + '_l' + String(level));
}

export function GearLabel({ itemKey, count, installed = false }: {
  itemKey: string; count?: number; installed?: boolean;
}) {
  const {format}=useCombatText();
  return <span className="def-token">
    <ItemIcon itemKey={itemKey} state={installed ? 'installed' : 'stored'} size={39} />
    <span>{format.titleCase(itemKey)}</span>
    {count !== undefined && count > 1 && <b>{format.multiplier(count)}</b>}
  </span>;
}

export function Refit({ ship, controls, siege, scale=1 }: { ship:CombatShip; controls:Controls; siege:boolean; scale?:number }) {
  const {copy, format}=useCombatText();
  const lang=useLanguage();
  /** Fitting order under review. Only its review sends it. */
  const [fitting, setFitting] = useState<{ action: 'install' | 'remove'; key: string } | null>(null);
  const { world: store, refresh } = useWorkplace(ship.installing ? ship.refit?.bodyId ?? ship.bodyId :
    fitting?.action === 'install' ? ship.refit?.bodyId : null);
  const job = store?.orders?.find(w => w.subject?.targetId === ship.id);
  const large = ship.category === 'combat' && ship.size === 'l';
  const inventory = ship.refit?.items.filter(({key}) => !!GEAR[key] && !GEAR[key]!.freightOnly);
  const upgrades = gearKeys(ship.upgrades);
  const lock = ship.engagement || ship.occupied ? copy.orderLocked : ship.anchored ? copy.anchored
    : siege ? copy.siegeHint : null;
  const order = async (action: 'install' | 'remove', key: string) => {
    const refused = await controls.send({ action, shipId: ship.id, key });
    if (refused) throw refused.refusal;
  };
  const fitted = fitting && GEAR[fitting.key];
  const replaced = fitted && fitted.kind === 'upgrade' && fitted.slot !== 'accessory' && ship.upgrades[fitted.slot];
  return <section className="def-stack" aria-label={copy.setup}>
    {fitting?.action === 'remove' && <RemovalReview itemKey={fitting.key} shipName={ship.name} scale={scale}
      pay={() => order('remove', fitting.key)} close={() => setFitting(null)} />}
    {fitting?.action === 'install' && <InstallReview itemKey={fitting.key} shipName={ship.name} where={ship.refit?.name} store={store?.worksStore}
      held={store && ((resource) => store.stock[resource]?.amount ?? 0)} note={replaced ? copy.gearLoss : null}
      scale={scale} pay={() => order('install', fitting.key)} close={() => setFitting(null)} />}
    {job && store ? <OrderAccount work={job} owner={store} refresh={async () => {
      controls.reload?.();
      await refresh();
    }} /> : ship.installing && <div className="def-hold">
      <Wrench size={17} aria-hidden />
      <strong>{copy.refitting}</strong>
      <GearLabel itemKey={ship.installing.replace(/^uninstall:/,'')} />
      {ship.refitReadyAt && <Deadline at={ship.refitReadyAt} label={copy.ready} />}
    </div>}
    <h3 className="def-kicker"><Box size={17} aria-hidden />{copy.shipFit}</h3>
    {!upgrades.length && !ship.accessories.length && <p className="def-hint">{copy.noFit}</p>}
    {!!upgrades.length && <div className="def-pills">
      {upgrades.map((key) => <GearLabel key={key} itemKey={key} installed />)}
    </div>}
    {ship.accessories.map((key) => <div key={key} className="def-card">
      <div className="def-head">
        <GearLabel itemKey={key} installed />
        {ship.refit && <button className="def-btn" type="button" disabled={controls.busy || !!lock}
          aria-label={format.focusAction(copy.remove,format.titleCase(key))}
          onClick={() => setFitting({ action: 'remove', key })}>
          <X size={15} aria-hidden />{copy.remove}
        </button>}
      </div>
      <ListAbout kind="gear" itemKey={key} said={{ fitted: true }} />
    </div>)}
    {large && <>
      <h3 className="def-kicker"><Wrench size={17} aria-hidden />{copy.refit}{ship.refit && ' · ' + ship.refit.name}</h3>
      {!ship.refit ? <Inactive reason={copy.refitHint} /> : <>
        <Inactive reason={lock} />
        {!inventory?.length && <State icon={PackageOpen} title={copy.emptyGear} />}
        {inventory?.map(({ key, count }) => {
          const def = GEAR[key]!;
          const upgrade = def.kind === 'upgrade' && def.slot !== 'accessory' ? ship.upgrades[def.slot] : undefined;
          const equipped = ship.accessories.includes(key) || (upgrade && upgrade >= (def.level ?? 0));
          const reason = equipped ? copy.activeFit : canFitGear(def, ship.accessories, ship.upgrades,
            { ...HULLS.combat_l.slots }, lang, 'combat').reason;
          return <div className="def-card" key={key}>
            <div className="def-head">
              <GearLabel itemKey={key} count={count} />
              <button type="button" className="def-btn" disabled={controls.busy || !!lock || !!reason}
                aria-label={format.focusAction(copy.install,format.titleCase(key))}
                onClick={() => setFitting({ action: 'install', key })}>
                <Plus size={16} aria-hidden />{copy.install}
              </button>
            </div>
            <ListAbout kind="gear" itemKey={key} said={{ fitted: true }} />
            <div className="def-inline"><b>{format.orderTime(def.installHours,scale)}</b><ResourceCost cost={def.installCost} /></div>
            <Inactive reason={reason} />
          </div>;
        })}
      </>}
    </>}
    {ship.containers > 0 && <>
      <h3 className="def-kicker"><PackageOpen size={17} aria-hidden />{copy.containers} · {format.count(ship.used, ship.containers)}</h3>
      {ship.freight.map((vehicle) => <div className="def-token" key={vehicle.id}>
        <UnitArt kind={vehicle.key} level={vehicle.level} size={44} />
        <UnitName kind={vehicle.key} level={vehicle.level} />
      </div>)}
    </>}
  </section>;
}
