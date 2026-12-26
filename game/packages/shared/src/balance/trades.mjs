/** @spec docs/BACKLOG.md#O2-48 | docs/BALANCE_LOG.md Round 50 */
import assert from 'node:assert/strict';
import { advanceTrades, tradeFactor, tradeTotal } from '../../dist/trades.js';
import { efficiency, EFFICIENCY_MU } from '../../dist/formulas.js';
const lines=['extract:ore','food_1','steel_l','cells_from_cold'];
const winners=new Set();
for(const [name,adults,base] of [['start',191,[10,65,20,5]],['medium',1200,[55,20,15,10]],['old',4000,[10,5,30,55]]]) {
  // 60 well supplied days, all posts held at the peak before training.
  function run(target) {
    let state={target}, kg=0, batches=0;
    for(let d=0;d<60;d++) {
      const day=advanceTrades(state,adults,adults-kg,true,1);
      state=day.state; kg+=day.kg;
      const crew=efficiency(EFFICIENCY_MU*(1-tradeTotal(state.training)/adults));
      batches+=base.reduce((n,b,i)=>n+b*crew*tradeFactor(lines[i],state.active,adults),0);
    }
    return {batches,kg,target};
  }
  const plain=run(), balanced=run({civilian:20,engineer:20,medic:20,official:20,soldier:20});
  assert.equal(plain.batches,base.reduce((a,b)=>a+b)*60);
  let best=plain;
  for(let engineer=0;engineer<=100;engineer+=10)
    for(let medic=0;medic<=100-engineer;medic+=10)
      for(let official=0;official<=100-engineer-medic;official+=10)
        for(let soldier=0;soldier<=100-engineer-medic-official;soldier+=10){
          const trial=run({civilian:100-engineer-medic-official-soldier,engineer,medic,official,soldier});
          if(trial.batches>best.batches) best=trial;
        }
  winners.add(JSON.stringify(best.target));
  assert(best.batches>plain.batches*1.02 && best.batches<=plain.batches*1.10);
  console.log(name,plain.batches,balanced.batches,balanced.kg,best.batches,best.kg,JSON.stringify(best.target));
}
assert(winners.size>1);
