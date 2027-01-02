/** @spec docs/BACKLOG.md#O4-21 | docs/BALANCE_LOG.md Round 51 | docs/COMBAT.md §29.2 */
import { COMBAT } from '../combat.js';
import { DESCENT, descentPlan, descentShot, type DescentGun } from '../descent.js';
import { armorHpMult } from '../items.js';
import { SeededStream } from '../rng.js';
import { HULLS } from '../ships.js';
import type { UnitKey } from '../units.js';

function runs(label: string, upper: UnitKey[], lower: UnitKey[], level: number, firstGuess: boolean) {
  const random = new SeededStream('51', label);
  const sample = 10000;
  const totals = { none:0, armour:0, cover:0, delta:0 };
  const heroes = ['pilot','scientist'].map(role => ({role, rarity:'legendary' as const}));
  for (let i = 0; i < sample; i++) {
    const condition = 0.5 + random.float() / 2;
    const guns: DescentGun[] = [upper,lower].filter(keys => keys.length).map((keys,n) => ({
      id: String(n), key: keys[random.int(0,keys.length - 1)]!, level,
    }));
    function survives(armor: number, cover: boolean, crew = false) {
      const plan = descentPlan(armor, cover, crew ? heroes : []);
      if (!plan.prepared) return 0;
      let hp = HULLS.combat_m.armorHp * armorHpMult(armor === 2 ? {armor:2} : {}) * condition;
      const roster = guns.map(g => ({...g}));
      const bands = DESCENT.bands;
      for (const [i,band] of bands.entries()) {
        const shot = descentShot(roster, band, firstGuess ? {...plan, shield:0} : plan, 0, COMBAT.armorMitigation * (armor - 1), !firstGuess && i === bands.length - 1);
        if (!shot) continue;
        roster.find(g => g.id === shot.id)!.fired = i + 1;
        hp -= shot.damage;
        if (hp < 1e-8) return 0;
      }
      return 1;
    }
    totals.none += survives(1,false);
    const armoured = survives(2,false);
    totals.armour += armoured;
    totals.cover += survives(1,true);
    totals.delta += survives(2,false,true) - armoured;
  }
  for (const key of Object.keys(totals) as (keyof typeof totals)[]) totals[key] *= 100 / sample;
  return totals;
}

export function campaign(firstGuess = false) {
  return {
    equal: runs('equal',['turret_light','turret_heavy','cannon'],['tank_ground','tank_antiair','tank_combined'],1,firstGuess),
    cheap: runs('cheap',['turret_light'],[],1,firstGuess),
    strong: runs('strong',['turret_heavy'],['tank_antiair'],2,firstGuess),
    high: runs('high',['turret_heavy'],['tank_ground'],1,firstGuess),
    low: runs('low',[],['tank_ground'],3,firstGuess),
  };
}
