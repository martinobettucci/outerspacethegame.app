/** @verifies docs/BACKLOG.md#O4-26 | docs/GAME_BOOK.md §22 | docs/DESIGN_GUIDE.md §10.4 | docs/FLIGHT.md §21 | docs/BALANCE_LOG.md Round 86 */
/** @verifies docs/BACKLOG.md#O2-49 | docs/GAME_BOOK.md §22 */
/** @verifies docs/BACKLOG.md#O2-30 | docs/DESIGN_GUIDE.md §8.3 | docs/FLIGHT.md §8/21 */
/** @verifies docs/BACKLOG.md#O2-29 | docs/DESIGN_GUIDE.md §8.3 | docs/FLIGHT.md §21 */
/** @verifies docs/BACKLOG.md#O2-26 | docs/FLIGHT.md §21 | docs/GAME_BOOK.md §22 | docs/DESIGN_GUIDE.md §8.8/10.4 */
import { describe, expect, it } from 'vitest';
import {
  assessHazards, debrisLossDays, debrisPassage, driveAfter, shownRate, stoppedHull, stoppedRate, type HazardLeg,
} from './courseHazards.js';
import {
  evalJunkAmount, JUNK_DECAY_KEEP_PER_DAY as KEEP, JUNK_LAST_POINT_SHARE, junkHitHp, junkWearDrive, junkWearHpPerDay, junkWearMost,
} from './junk.js';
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
    expect(quote.hp).toBeCloseTo(100 - 2.5 * 0.25 - junkHitHp(30 * Math.sqrt(KEEP)), 9);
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
    const gone = { ...field, id: 'dust', x: 7.25, amountT: 0.1 };
    const quote = assessHazards(leg, fitted, [], [after, field, before, gone]);
    expect(quote.sources.map(s => s.id)).toEqual(['first', 'fragments']);
    expect(quote.hp).toBeCloseTo(100 - junkHitHp(30 * KEEP ** 0.25) / 2 - junkHitHp(30 * KEEP ** 0.5) / 2, 9);
    const t = leg.startMs + day / 2;
    expect(assessHazards(leg, fitted, [], [field], t, leg.endMs).hp).toBe(100);
  });

  it('settles radiative wear before an impact, never takes the last point, never heals', () => {
    const weak = { ...hull, hp: 5 };
    const quote = assessHazards(leg, weak, [sun], [{ ...field, amountT: 9000 }]);
    expect(quote.hp).toBe(1);
    const hit = quote.sources.find(s => s.kind === 'debris')!;
    expect(hit.damageHp).toBeGreaterThan(0);
    expect(quote.sources.reduce((sum, s) => sum + s.damageHp, 0)).toBeCloseTo(4, 9);
    expect(assessHazards(leg, { ...hull, hp: 0.4 }, [], [{ ...field, amountT: 9000 }]).hp).toBe(0.4);
  });
});

describe('landing, orbit and take-off in the review of a trip', () => {
  const over = { ...field, x: 10.1, y: 0.1 };
  const under = { ...field, x: -9.9, y: 0.1 };

  it('counts one take-off hit from the ground, and none from orbit', () => {
    const ground = assessHazards({ ...leg, fromGround: true }, hull, [], [under]);
    expect(ground.sources).toMatchObject([{ kind: 'takeoff', atMs: leg.startMs, damageHp: junkHitHp(30) }]);
    expect(ground.hp).toBeCloseTo(100 - junkHitHp(30), 12);
    expect(assessHazards(leg, hull, [], [under])).toEqual({ hp: 100, sources: [] });
  });

  it('gives the wear in orbit and the landing hit of the destination, outside the cost of the trip', () => {
    const quote = assessHazards(leg, hull, [], [over]);
    const tons = evalJunkAmount(30, 0, day);
    expect(quote.hp).toBe(100);
    expect(quote.sources).toHaveLength(1);
    expect(quote.sources[0]).toMatchObject({ kind: 'arrival', damageHp: 0 });
    expect(quote.sources[0]!.landingHp).toBeCloseTo(junkHitHp(tons), 12);
    expect(quote.sources[0]!.stoppedHpPerDay).toBeCloseTo(junkWearHpPerDay(tons), 12);
  });

  it('keeps both ends when the ship moves inside one cell, and spares a personal ship', () => {
    const hop = { ...leg, start: { x: 0.1, y: 0.1 }, end: { x: 0.3, y: 0.3 }, fromGround: true };
    expect(assessHazards(hop, hull, [], [field]).sources.map(s => s.kind)).toEqual(['takeoff', 'arrival']);
    const personal = assessHazards(hop, { ...hull, hp: 0, maxHp: 0 }, [], [field]);
    expect(personal.sources.every(s => !s.damageHp && !s.stoppedHpPerDay && !s.landingHp)).toBe(true);
  });
});

/** Independent small steps. Tolls stop at one HP. Debris does not, and slows down there. */
function simulate(hp: number, others: number, drive: number, most: number, days: number, work?: { days: number; wearPerDay: number }) {
  const step = days / 400_000;
  for (let n = 0; n < 400_000; n++) {
    const t = (n + 0.5) * step;
    const toll = others - (work && t < work.days ? work.wearPerDay : 0);
    const last = hp <= 1;
    hp -= Math.min(most, drive * KEEP ** t) * step * (last ? JUNK_LAST_POINT_SHARE : 1);
    if (!last) hp = Math.max(Math.min(hp, 1), hp + toll * step);
    if (hp <= 0) return { hp: 0, lost: t };
  }
  return { hp };
}

describe('station keeping', () => {
  const dense = junkWearDrive(6000), most = junkWearMost();

  it('stays at the ceiling until the field is thin enough, then follows its mass', () => {
    for (const [hp, others, tons, days] of
      [[70, 0, 6000, 40], [70, 0, 90, 200], [70, 0, 20, 100], [70, -3.5, 90, 15], [70, -3.5, 90, 40], [4, 0, 90, 60]] as const) {
      const drive = junkWearDrive(tons);
      expect(stoppedHull(hp, others - Math.min(drive, most), drive, most, days)).toBeCloseTo(simulate(hp, others, drive, most, days).hp, 3);
    }
  });

  it('takes no hull before sixty days, whatever its state and whatever else wears it', () => {
    for (const hp of [1, 2, 10, 60, 70]) for (const others of [0, -3.5, -10.5, -200]) for (const tons of [5, 60, 9000, 1e6])
      for (const fit of [[], ['ballast_shielding']]) {
        const drive = junkWearDrive(tons, fit), top = junkWearMost(fit);
        const days = debrisLossDays(hp, others - Math.min(drive, top), drive, top);
        if (days !== null) expect(days).toBeGreaterThanOrEqual(60 - 1e-9);
      }
    // It does end: a hull left alone for a very long time is lost.
    expect(debrisLossDays(70, -most, 1e9, most)).toBeCloseTo(69 / most + 60, 6);
  });

  it('meets its own forecast on both sides of the loss', () => {
    for (const [hp, others] of [[1, 0], [8, 0], [70, -3.5]] as const) {
      const net = others - most;
      const edge = debrisLossDays(hp, net, dense, most)!;
      expect(stoppedHull(hp, net, dense, most, edge)).toBe(0);
      expect(stoppedHull(hp, net, dense, most, edge - 0.01)).toBeGreaterThan(0);
    }
    // One battle does not leave enough to finish a sound hull.
    expect(debrisLossDays(70, -junkWearDrive(20), junkWearDrive(20), most)).toBeNull();
    expect(debrisLossDays(70, -5, 0, most)).toBeNull();
    expect(debrisLossDays(0, -most, dense, most)).toBe(0);
  });

  it('counts temporary work only until the pull ends', () => {
    const work = { days: 0.25, wearPerDay: 4 };
    for (const hp of [1.5, 8]) {
      const edge = debrisLossDays(hp, -most, dense, most, work)!;
      const seen = simulate(hp, 0, dense, most, 200, work).lost!;
      expect(Math.abs(edge - seen)).toBeLessThan(0.05);
      expect(edge).toBeLessThan(debrisLossDays(hp, -most, dense, most)!);
    }
    expect(debrisLossDays(2, -2, 0, most, work)).toBeNull();
  });

  it('leaves the tolls at one point, and a repair without debris alone', () => {
    expect(stoppedHull(11, -10, 0, most, 40)).toBe(1);
    expect(stoppedHull(0.2, -10, 0, most, 40)).toBe(0.2);
    expect(stoppedHull(1, 2, 0, most, 3)).toBe(7);
    expect(stoppedHull(5, -10, dense, most, 0)).toBe(5);
  });

  it('gives the same hull in one reading or in many', () => {
    for (const [hp, others, tons] of [[60, 0, 9000], [60, 0, 62], [60, -4, 62], [3, 0, 62], [1, 0, 30]] as const) {
      let part: number = hp, drive = junkWearDrive(tons), net = others - Math.min(drive, most);
      const [d0, n0] = [drive, net];
      for (let n = 0; n < 40; n++) {
        part = stoppedHull(part, net, drive, most, 1.5);
        const left = driveAfter(drive, 1.5);
        net += Math.min(drive, most) - Math.min(left, most);
        drive = left;
      }
      expect(part).toBeCloseTo(stoppedHull(hp, n0, d0, most, 60), 9);
    }
  });

  it('stores the rate of the debris at the floor and shows the slower one', () => {
    expect(stoppedRate(0.8, -5, dense, most)).toBe(-most);
    expect(shownRate(0.8, -5, dense, most)).toBeCloseTo(-1 / 60, 12);
    expect(shownRate(30, -5, dense, most)).toBe(-5);
    expect(stoppedRate(1, -5, 0, most)).toBe(0);
    expect(shownRate(1, -5, 0, most)).toBe(0);
    expect(stoppedRate(0.1, 2, 0, most)).toBe(2);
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

it('retains the visible contacts in a zero-loss personal flight', () => {
  const personal = assessHazards(leg,{...hull, hp:0, maxHp:0},[sun,hole],[field]);
  expect(personal.sources).toHaveLength(4);
  expect(personal.sources.every(s=>s.damageHp===0)).toBe(true);
});
