/** @verifies docs/BACKLOG.md#O5 | docs/CIVIL_ENGINEERING.md §4 | docs/DAT.md §14.9 | docs/DESIGN_SYSTEM_APP.md §14.24 | docs/MANUAL_PLAN.md §10.2 */
import {afterEach,expect,it,vi} from 'vitest'
import {renderToStaticMarkup} from 'react-dom/server'
import {blueprint,reviewedPayment} from '@atg/shared'
import type {PlanetDetail} from '../api'
import {Ledger,ResearchDelivery} from './ResearchDelivery'
import {projectData} from './projects'
import type {ReactNode} from 'react'
vi.mock('react-dom',async base=>({...await base<typeof import('react-dom')>(),createPortal:(content:ReactNode)=>content}))
afterEach(()=>{vi.unstubAllGlobals()})

function estate(){
  const world={
    id:"colony",name:'Firth',size:'m',quality:'D',climate:'temperate',
    civil:{artificial:false,cycle:null,completedAt:null,projects:{
      artificial_planet_yard:blueprint('artificial_planet_yard',.8),
      terraformer:blueprint('terraformer',1)
    }},
    stock:{steel_h:{amount:6000.4},fuel_cells:{amount:2000.7}, crystal_temperate:{amount:799.99},
      crystal_cold:{amount:501}},
    tech:{maskAllowed:['terraformer','artificial_planet_yard'],unlocked:['stargate_yard','lab']},
    colony:{stored:3},
  } as unknown as PlanetDetail
  return world
}
it.each([false,true])('shows base and negotiated values in the proposal (frozen %s)',frozen=>{
  vi.stubGlobal('document',{body:{}})
  const world=estate()
  const node='artificial_planet_yard'
  if(frozen){
    const bill=world.civil.projects[node]
    world.civil.projects[node]=reviewedPayment(bill,{node,revision:0,total:bill.total,delivery:{steel:110,cells:0,crystal:0,cores:0}})!
  }
  const html=renderToStaticMarkup(<ResearchDelivery world={world} node={node} complete={async()=>{}} close={()=>{}}/>)
  for(const [a,b] of [['5,000','4,000'],['3,000','2,400'],['1,000','800']]){
    expect(html).toContain('Base '+a+' T')
    expect(html).toContain('Agreed '+b+' T')
  }
  expect(html).toContain('20% research saving')
  expect(html.includes('Price fixed')).toBe(frozen)
  expect(html).toContain('Part payment')
  expect(html).not.toContain('Colonizers')
  expect(projectData(world,node).payable).toEqual({steel:frozen?3890:4000,cells:2000,crystal:799,cores:0})
})
it('credits stored modules alone and does not offer a finished world a second cycle',()=>{
  const world=estate()
  const node='terraformer'
  expect(projectData(world,node).payable.cores).toBe(3)
  expect(renderToStaticMarkup(<Ledger world={world} node={node}/>)).toContain('3 / 5')
  world.civil.completedAt='2026-01-02T10:00:00.000Z'
  expect(projectData(world,node).blocked).toBe(true)
  expect(renderToStaticMarkup(<Ledger world={world} node={node}/>)).toContain('cannot gain a further grade')
})
