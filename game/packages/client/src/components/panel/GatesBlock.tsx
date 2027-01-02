/** @spec docs/BACKLOG.md#O1-110 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.196 | docs/MANUAL_PLAN.md §10.174 */
/** The gates of this yard: their state, their toll, and the two ways to a new one. */
import { useState } from 'react';
import { Orbit } from 'lucide-react';
import { ALL_RESOURCE_IDS, resolveCost, STARGATE_COST, STARGATE_SPLIT_COST } from '@atg/shared';
import type { PlanetBuilding, PlanetDetail } from '../../api';
import { term } from '../../i18n/catalogue';
import { colonyLabels } from '../../i18n/colonyLabels';
import { routeValue } from '../../i18n/issuedNames';
import { textFor } from '../../i18n/language';
import { resourceName, type Language } from '../../i18n/terms';
import { GateScope } from '../GateScope';
import { ResourceCost } from '../InventoryVisuals';
import { gateChoices } from '../orderRules';
import { PanelBlock } from './PanelBlock';
import type { PanelProps } from './panelProps';

export function GatesBlock({ building, climate, lang, context }: {
  building: PlanetBuilding; climate: PlanetDetail['climate']; lang: Language; context: NonNullable<PanelProps['stargateContext']>;
}) {
  const words = textFor(lang).planet, galaxy = textFor(lang).galaxy, legends = colonyLabels[lang];
  const [endpoint, setEndpoint] = useState('');
  const [partner, setPartner] = useState('');
  const { free: freeGateLines, own: gateTargets, guests: guestTargets } =
    gateChoices(building.level, context.bodyId, context.gates, context.myPlanets, context.foreignPlanets);
  return (
    <PanelBlock id="gates" icon={Orbit} figure={context.gates.length || null}>
      <p className="ls-section-subtitle">{words.stargateHint}</p>
      <GateScope at={context.bodyId} name={context.bodyName} routes={context.gates} quiet />
      {context.gates.map((gate) => (
        <div key={gate.id} className="panel-gate">
          <span>
            → {context.bodyName(
              gate.aBodyId === context.bodyId ? gate.bBodyId : gate.aBodyId,
            )}{' '}
            · {gate.lostBodyId ? words.stargateLost : gate.status === 'active' ? words.stargateActive : words.stargateBuilding}
            {gate.tollResource && gate.ownerId !== context.ownerId
              ? ` · ${galaxy.gateToll} ${routeValue(gate.tollAmount, lang)} ${term(lang, gate.tollResource)}`
              : ''}
          </span>
          {building.status==='active'&&gate.status==='active'&&gate.ownerId===context.ownerId && (
            <form
              className="panel-gate__toll"
              onSubmit={(event) => {
                event.preventDefault();
                const data = new FormData(event.currentTarget);
                const res = String(data.get('tollRes') ?? '');
                const amount = Number(data.get('tollAmount') ?? 0);
                context.onSetToll(gate.id, res && amount>0?res:null, res?amount:0);
              }}
            >
              <select aria-label={words.stargateTollLabel} name="tollRes" defaultValue={gate.tollResource??''} className="ls-select">
                <option value="">{legends.freePassage}</option>
                {ALL_RESOURCE_IDS.map(r=><option key={r} value={r}>{resourceName(lang,r)}</option>)}
              </select>
              <input
                aria-label={legends.tollAmount}
                name="tollAmount"
                type="number"
                min={0}
                step={0.1}
                defaultValue={gate.tollAmount}
                className="ls-input"
              />
              <button type="submit" className="ls-button">
                {legends.applyToll}
              </button>
            </form>
          )}
        </div>
      ))}
      {building.status!=='active'?
        <p className="ls-section-subtitle">{legends.routingControlsComeOnlineWhen}</p>:
        <>
        {freeGateLines<=0?<p className="ls-section-subtitle">{legends.allLaunchLinesAreOccupied}</p>:
        <>
          {gateTargets.length===0?
            <p className="ls-section-subtitle">{context.myPlanets.length<2?legends.settleAnotherWorldOrInvite:legends.allYourCurrentDestinationsHave}</p>:
            <form className="panel-fields" data-use-target="gate" onSubmit={(event)=>{
              event.preventDefault();
              if(gateTargets.some(p=>p.id===endpoint))context.onBuild(endpoint);
            }}>
              <label className="ls-field">
                <span>{words.stargateDest}</span>
                <select name="gateDest" className="ls-select" required value={gateTargets.some(p=>p.id===endpoint)?endpoint:''}
                  onChange={event=>setEndpoint(event.target.value)}>
                  <option value="" disabled>{legends.chooseDestination}</option>
                  {gateTargets.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}
                </select>
              </label>
              <ResourceCost cost={resolveCost(STARGATE_COST,climate)} size={19}/>
              <button type="submit" className="ls-button" data-use-key disabled={!gateTargets.some(p=>p.id===endpoint)}>
                {words.stargateBuild}
              </button>
            </form>}
          {guestTargets.length>0&&<form className="panel-fields" data-use-target="gate-guest" onSubmit={event=>{
            event.preventDefault();
            if(guestTargets.some(p=>p.id===partner))context.onPropose(partner);
          }}>
            <label className="ls-field">
              <span>{words.stargateProposeDest}</span>
              <select name="gatePropose" className="ls-select" required value={guestTargets.some(p=>p.id===partner)?partner:''} onChange={event=>setPartner(event.target.value)}>
                <option value="" disabled>{legends.choosePartner}</option>
                {guestTargets.map(p=><option key={p.id} value={p.id}>{p.name}{p.ownerName?' · '+p.ownerName:''}</option>)}
              </select>
            </label>
            <span>{legends.eachSidePaysItsLocal}</span>
            <ResourceCost cost={resolveCost(STARGATE_SPLIT_COST,climate)} size={19}/>
            <button type="submit" className="ls-button" data-use-key disabled={!guestTargets.some(p=>p.id===partner)}>{words.stargatePropose}</button>
          </form>}
        </>}
        </>}
    </PanelBlock>
  );
}
