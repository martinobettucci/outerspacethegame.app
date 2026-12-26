/** @verifies docs/BACKLOG.md#O2-49 | docs/GAME_BOOK.md §22 */
/** @verifies docs/BACKLOG.md#O2-30 | docs/DESIGN_GUIDE.md §8.3 | docs/FLIGHT.md §8/21 */
/** @verifies docs/BACKLOG.md#O2-29 | docs/DESIGN_GUIDE.md §8.3 | docs/FLIGHT.md §21 */
/** @verifies docs/BACKLOG.md#O2-26 | docs/FLIGHT.md §21 | docs/GAME_BOOK.md §22 | docs/DESIGN_GUIDE.md §8.8/10.4 */
import { describe, expect, it } from 'vitest';
import { assessHazards, debrisLossDays, debrisPassage, kineticAfter, repairedDays, stoppedHull, type HazardLeg } from './courseHazards.js';
import { hullWearPerDay } from './wear.js';

const day = 86_400_000;
const leg: HazardLeg = {
  start: { x: -10, y: 0 }, end: { x: 10, y: 0 }, startMs: 100, endMs: 100 + day, timeScale: 1,
};
const hull = { hp: 100, maxHp: 100, shields: {}, accessories: [] };
const sun = {
  id: 'sun', name: 'Rime', x: 0, y: 0, bodyType: 'star', starFieldPc: 10,
  starFuelType: 'cold', flaring: true,
} as const;
const hole = { ...sun, id: 'hole', name: 'Whorl', bodyType: 'black_hole' } as const;
const field = { id: 'fragments', x: 0.25, y: 0.25, amountT: 30 };

describe('the radio zone is independent of every climate field', () => {
  it('counts two overlapping zones and one climate with the real time in each', () => {
    const quote = assessHazards(leg, hull, [sun, hole], []);
    expect(quote.hp).toBeCloseTo(90, 9);
    expect(quote.sources.map(s => s.kind).sort()).toEqual(['black_hole', 'cold', 'flare']);
    expect(quote.sources.map(s => s.damageHp).sort()).toEqual([2.5, 2.5, 5]);
    expect(hullWearPerDay(100, { hazardZonesUnshielded: 2, starFieldsUnshielded: 1 })).toBe(15);
  });

  it('charges only the part after ignition, including a partial interval at either clock speed', () => {
    for (const timeScale of [1, 3600]) {
      const ms = day / timeScale;
      const journey = { ...leg, timeScale, endMs: leg.startMs + ms };
      const star = { ...sun, flareAtMs: leg.startMs + ms * 0.6 };
      const halfway = leg.startMs + ms * 0.5;
      const first = assessHazards(journey, hull, [star], [], leg.startMs, halfway);
      expect(first.hp).toBeCloseTo(97.5);
      const next = assessHazards(journey, { ...hull, hp: first.hp }, [star], [], halfway, journey.endMs);
      expect(next.hp).toBeCloseTo(94.25, 9);
      expect(next.hp).toBeCloseTo(assessHazards(journey, hull, [star], []).hp, 9);
    }
  });

  it('separates shielding, dampers and plating, even on a gas star', () => {
    const fitted = { ...hull, shields: { cold: true }, accessories: ['flare_dampers_enhanced'] };
    const quote = assessHazards(leg, fitted, [sun], [field]);
    expect(quote.hp).toBeCloseTo(100 - 2.5 * 0.25 - 15 * Math.sqrt(0.9), 9);
    expect(quote.sources.find(s => s.kind === 'cold')?.damageHp).toBe(0);
    const radio = { ...hull, shields: { radio: true } };
    expect(assessHazards(leg, radio, [sun, hole], []).hp).toBeCloseTo(95, 9);
    expect(assessHazards(leg, radio, [{ ...sun, starFuelType: 'gas' }, hole], []).hp).toBe(100);
    expect(assessHazards(leg, hull, [{ ...sun, starFuelType: 'gas' }], []).hp).toBeCloseTo(92.5);
  });

  it('weighs the climate field alone with the engine, and shares the floor in the same proportion', () => {
    const quote = assessHazards(leg, { ...hull, fieldWear: 0.8 }, [sun, hole], []);
    expect(quote.hp).toBeCloseTo(100 - 5 * 0.8 - 5, 9);
    const by = (id: string, kind: string) => quote.sources.find(s => s.id === id && s.kind === kind)!.damageHp;
    expect(by('sun', 'cold')).toBeCloseTo(4, 9);
    expect(by('sun', 'flare')).toBeCloseTo(2.5, 9);
    expect(by('hole', 'black_hole')).toBeCloseTo(2.5, 9);
    const worn = assessHazards(leg, { ...hull, hp: 4, fieldWear: 0.8 }, [sun, hole], []);
    expect(worn.hp).toBe(1);
    expect(worn.sources.reduce((sum, s) => sum + s.damageHp, 0)).toBeCloseTo(3, 9);
  });

  it('reads a trip that slows down: time in each field, debris passage and split settlement', () => {
    // Three quarters of the way in the first half of the time.
    const bends = [{ atMs: leg.startMs + day / 2, share: 0.75 }];
    const primed = { ...leg, bends };
    const well = { ...hole, x: 0 };
    // From share 0.25 to 0.75, at one and a half times the average speed.
    expect(assessHazards(primed, hull, [well], []).hp).toBeCloseTo(100 - 5 * (0.5 / 1.5), 9);
    const late = { ...hole, x: 10 };
    // From share 0.75 to arrival, half a day at half the average speed.
    expect(assessHazards(primed, hull, [late], []).hp).toBeCloseTo(97.5, 9);
    expect(debrisPassage(primed, field)).toBe(leg.startMs + day / 3);
    // The passage is rounded up to a whole millisecond.
    expect(debrisPassage(primed, { ...field, x: 6.25 })! - (leg.startMs + 0.6 * day)).toBeLessThanOrEqual(1);
    expect(debrisPassage(primed, { ...field, x: 6.25 })).toBeGreaterThanOrEqual(leg.startMs + 0.6 * day);
    for (const share of [0.2, 0.4, 0.7]) {
      const cut = leg.startMs + share * day;
      const first = assessHazards(primed, hull, [well, late], [], leg.startMs, cut);
      const next = assessHazards(primed, { ...hull, hp: first.hp }, [well, late], [], cut, leg.endMs);
      expect(next.hp).toBeCloseTo(assessHazards(primed, hull, [well, late], []).hp, 9);
    }
  });

  it('ignores a tangent, a zero length, a reversed interval and inactive sources', () => {
    const tangent = { ...hole, y: 5 };
    expect(assessHazards(leg, hull, [tangent, { ...sun, flaring: false, starFieldPc: 0 }], []).sources).toEqual([]);
    expect(assessHazards({ ...leg, end: leg.start }, hull, [sun], [field]).hp).toBe(100);
    expect(assessHazards(leg, hull, [sun], [field], leg.endMs, leg.startMs).hp).toBe(100);
    expect(assessHazards(leg, { ...hull, hp: 0.35 }, [sun], []).hp).toBe(0.35);
  });
});

describe('one kinetic impact on entry into a half-open cell', () => {
  it('handles reverse flight, an exact grid line, a corner, and endpoint cells', () => {
    expect(debrisPassage(leg, field)).toBe(leg.startMs + day / 2);
    expect(debrisPassage({ ...leg, start: leg.end, end: leg.start }, field)).toBe(leg.startMs + 0.475 * day);
    expect(debrisPassage(leg, { ...field, y: -0.25 })).toBeNull();
    expect(debrisPassage({ ...leg, start: {x:-1,y:1}, end: {x:1,y:-1} }, field)).toBeNull();
    expect(debrisPassage({ ...leg, start: {x:0.1,y:0} }, field)).toBeNull();
    expect(debrisPassage({ ...leg, end: {x:0.1,y:0} }, field)).toBeNull();
    expect(debrisPassage({ ...leg, start: {x:0.5,y:0}, end: leg.start }, field)).toBe(leg.startMs + 1);
    expect(assessHazards({ ...leg, end: field }, hull, [], [field]).hp).toBe(100);
  });

  it('prices each entry at its passage mass and ignores later deposits or dissipated fields', () => {
    const fitted = { ...hull, accessories: ['ballast_shielding'] };
    const before = { ...field, id: 'first', x: -4.75 };
    const after = { ...field, id: 'late', x: 5.25, asOfMs: leg.endMs };
    const gone = { ...field, id: 'dust', x: 7.25, amountT: 0.05 };
    const quote = assessHazards(leg, fitted, [], [after, field, before, gone]);
    expect(quote.sources.map(s => s.id)).toEqual(['first', 'fragments']);
    expect(quote.hp).toBeCloseTo(100 - 7.5 * (0.9 ** 0.25 + 0.9 ** 0.5), 9);
    const t = leg.startMs + day / 2;
    expect(assessHazards(leg, fitted, [], [field], t, leg.endMs).hp).toBe(100);
  });

  it('settles radiative wear before an impact, allows a lethal hit, never heals a survivor', () => {
    const weak = { ...hull, hp: 2 };
    const lethal = assessHazards(leg, weak, [sun], [{ ...field, amountT: 3 }]);
    expect(lethal.hp).toBe(0);
    expect(lethal.destroyedAtMs).toBe(leg.startMs + day / 2);
    const survivor = assessHazards(leg, weak, [sun], [{ ...field, amountT: 1 }]);
    expect(survivor.hp).toBeCloseTo(1 - 0.5 * Math.sqrt(0.9), 9);
    expect(assessHazards(leg, weak, [sun], []).hp).toBe(1);
  });
});

const ground = (rate: number, days: number) => rate * (1 - 0.9 ** days) / -Math.log(0.9);
const grind = (rate: number, loss: number) => Math.log(1 - loss * -Math.log(0.9) / rate) / Math.log(0.9);
/** Independent small steps. Tolls stop at one HP, debris does not. */
function simulate(hp: number, others: number, kinetic: number, days: number, work?: { days: number; wearPerDay: number }) {
  const step = 1e-5;
  for (let t = 0; t < days; t += step) {
    const toll = others - (work && t < work.days ? work.wearPerDay : 0);
    hp -= kinetic * 0.9 ** t * step;
    if (toll > 0 || hp > 1) hp = Math.max(toll < 0 ? Math.min(hp, 1) : -1, hp + toll * step);
    if (hp <= 0) return { hp: 0, lost: t };
  }
  return { hp };
}

describe('station keeping', () => {
  it('counts temporary work only until the pull ends when predicting a lethal edge', () => {
    const work = { days: 0.25, wearPerDay: 4 };
    for (const hp of [2, 8]) {
      const edge = debrisLossDays(hp, -10, 10, work)!;
      expect(edge).toBeCloseTo(simulate(hp, 0, 10, 10, work).lost!, 3);
      // Without the pull the same hull lasts longer.
      expect(edge).toBeLessThan(debrisLossDays(hp, -10, 10)!);
    }
    expect(debrisLossDays(2, -2, 0, work)).toBeNull();
    expect(debrisLossDays(0.3, -2, 2, work)).toBeCloseTo(grind(2, 0.3), 9);
    expect(debrisLossDays(2, 2, 2, work)).toBeNull();
  });

  it('leaves only the kinetic rate below the wear floor and keeps damage monotone', () => {
    for (const days of [0.5, 1, 1.1, 1.25, 1.5])
      expect(stoppedHull(11, -10, 2, days)).toBeCloseTo(simulate(11, -8, 2, days).hp, 3);
    expect(stoppedHull(11, -10, 2, 1.7)).toBe(0);
    expect(stoppedHull(11, -10, 0, 40)).toBe(1);
    expect(stoppedHull(0.2, -10, 0, 40)).toBe(0.2);
    expect(stoppedHull(0.2, -10, 2, 0.05)).toBeCloseTo(0.2 - ground(2, 0.05), 9);
    expect(stoppedHull(1, -0.5, 2, 1)).toBeCloseTo(1 + 1.5 - ground(2, 1), 9);
    expect(stoppedHull(1, 0.5, 2, 1)).toBeCloseTo(1 + 2.5 - ground(2, 1), 9);
  });

  it('cannot take more from a hull than the mass that is left in a thinning field', () => {
    // 30 T start at 15 HP per day and are worth 142 HP in all.
    const all = 15 / -Math.log(0.9);
    expect(debrisLossDays(all + 0.01, -15, 15)).toBeNull();
    expect(stoppedHull(all + 0.01, -15, 15, 5000)).toBeCloseTo(0.01, 6);
    const edge = debrisLossDays(all - 1, -15, 15)!;
    expect(edge).toBeGreaterThan(20);
    expect(stoppedHull(all - 1, -15, 15, edge)).toBe(0);
    expect(stoppedHull(all - 1, -15, 15, edge - 0.01)).toBeGreaterThan(0);
    // A toll brings the hull to one point. The remaining dust cannot take it.
    expect(debrisLossDays(100, -21, 1)).not.toBeNull();
    expect(debrisLossDays(100, -2.1, 0.1)).toBeNull();
    expect(stoppedHull(100, -2.1, 0.1, 5000)).toBeGreaterThan(0.9);
  });

  it('gives the same hull in one reading or in many, with or without a repair', () => {
    for (const [hp, net, kinetic] of [[60, -15, 15], [60, -19, 15], [20, -5, 15], [60, 3, 4]] as const) {
      let part = hp as number, rate = net as number, k = kinetic as number;
      for (let n = 0; n < 40; n++) {
        part = stoppedHull(part, rate, k, 0.05);
        const left = kineticAfter(k, 0.05);
        rate += k - left;
        k = left;
      }
      expect(part).toBeCloseTo(stoppedHull(hp, net, kinetic, 2), 9);
    }
  });

  it('dates a repair that overtakes the debris, and none that comes too late', () => {
    // The hull first loses, then the 10 HP per day of repair win.
    const full = repairedDays(60, 80, -5, 15)!;
    expect(stoppedHull(60, -5, 15, full)).toBeCloseTo(80, 6);
    expect(stoppedHull(60, -5, 15, full / 2)).toBeLessThan(80);
    expect(repairedDays(60, 80, 10, 0)).toBe(2);
    expect(repairedDays(1, 80, -5, 15)).toBeNull();
    expect(debrisLossDays(1, -5, 15)).toBeGreaterThan(0);
    expect(repairedDays(60, 80, -15, 15)).toBeNull();
  });
});

it('dates the first millisecond of a flare using the same threshold as the sky', async () => {
  const { starIsFlaring, starFlareAtMs } = await import('./stars.js');
  const first = starIsFlaring(5, 100, 0.05) ? 0 : 1;
  for (const scale of [1,3600]) {
    expect(starFlareAtMs(6,100,0.05,-2,100,scale)).toBe(100 + day/scale/2 + first);
    expect(starFlareAtMs(6,100,0.05,0,100,scale)).toBeNull();
    expect(starFlareAtMs(4,100,0.05,0,100,scale)).toBe(100);
    expect(starFlareAtMs(0,0,0.05,-1,100,scale)).toBeNull();
  }
});

it('finds the first visible flare after floating point cancellation, even at a large epoch', async () => {
  const { starIsFlaring, starFlareAtMs, harvestYieldPerDay } = await import('./stars.js');
  const epoch = 1_798_000_000_000;
  for (const scale of [1,3600]) {
    for (const initial of [1_000_000,16_000_000]) for (const share of [0.01,0.05,0.137291,0.2]) {
      for (const elapsed of [5,287,1000,2500,50001]) {
        const rate = -harvestYieldPerDay(194 / 28);
        const stock = initial * share - rate * (elapsed / day) * scale;
        const at = starFlareAtMs(stock, initial, share, rate, epoch, scale)!;
        const visible = (t: number) => starIsFlaring(stock + rate * ((t-epoch) / day * scale), initial, share);
        expect(visible(at)).toBe(true);
        expect(visible(at-1)).toBe(false);
      }
    }
  }
});

it('bills the active ram scoop only for matching fields and on the true chord', async () => {
  const { scoopAlong } = await import('./courseHazards.js');
  const hot = { ...sun, id:'hot', starFuelType:'hot' };
  const fit = { engineType:'cold', runPct:25, enhanced:false };
  const estimate = scoopAlong(leg.start,leg.end,[sun,hot],fit);
  expect(estimate).toMatchObject({ fuel:2.5, wear:4 });
  // One matching corona, so one paid arc that carries the whole gain.
  expect(estimate.arcs).toHaveLength(1);
  expect(estimate.arcs[0].units).toBe(2.5);
  expect(scoopAlong(leg.start,leg.end,[sun],{...fit,enhanced:true}).wear).toBe(3);
  expect(scoopAlong(leg.start,leg.end,[sun],{...fit,runPct:0})).toMatchObject({ fuel:0, wear:0 });
});

it('keeps the same answer across many cuts, overlapping exposure and different travel directions', () => {
  const stars = Array.from({length:6}, (_, i) => ({...sun,id:String(i),x:i-3,starFieldPc:i+1}));
  const fields = Array.from({length:8},(_, i)=>({...field,id:'d'+i,x:2*i-7.75,amountT:i+1}));
  for (const scale of [1,3600]) {
    const duration = day / scale;
    for (const reverse of [true,false]) {
      const current = {...leg,start:reverse?leg.end:leg.start,end:reverse?leg.start:leg.end,
        startMs:1_800_000_000_000,endMs:1_800_000_000_000+duration,timeScale:scale};
      const whole = assessHazards(current,hull,stars,fields);
      let hp = hull.hp;
      for (let i=0;i<37;i++) {
        const part = assessHazards(current,{...hull,hp},stars,fields,
          current.startMs+Math.floor(i*duration/37), current.startMs+Math.floor((i+1)*duration/37));
        hp = part.hp;
      }
      expect(hp).toBeCloseTo(whole.hp,9);
    }
  }
});

it('retains the visible contacts in a zero-loss personal flight and clips stopped rates at the floor', async () => {
  const { stoppedRate } = await import('./courseHazards.js');
  const personal = assessHazards(leg,{...hull, hp:0, maxHp:0},[sun,hole],[field]);
  expect(personal.sources).toHaveLength(4);
  expect(personal.sources.every(s=>s.damageHp===0)).toBe(true);
  expect(personal.destroyedAtMs).toBeUndefined();
  expect(stoppedRate(0.8,-5,1)).toBe(-1);
  expect(stoppedRate(1,-5,0)).toBe(0);
  expect(stoppedRate(0.1,2,1)).toBe(2);
});
