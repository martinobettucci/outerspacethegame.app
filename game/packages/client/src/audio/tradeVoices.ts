/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§08, 13–15, 22 | docs/ANIMATION.md §29 | docs/DAT.md §14.209 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.220 | docs/MANUAL_PLAN.md §10.198 */
import type { PlanetBuilding } from '../api';
import { care, dosing, limits, quote, study } from '../scenes/three/architecture/stationCycles';
import type { Microphone } from './factoryVoices';

/** The same eased travel as the visible tool. Take the smaller interval
 * at a junction so that a seated tool falls silent at the exact stop. */
function pace(at: (s: number) => number, t: number, duration: number) {
  const d = .001, p = at(t);
  return Math.min(1, Math.abs(at(t + d) - p) * duration / (1.5 * d),
    Math.abs(at(t - d) - p) * duration / (1.5 * d));
}

/** The map hears the exposed equipment at its own bearings. Inside, the
 * listener hears the section instead. The general site loop stays common. */
export function tradeVoices({ key, level, recipe }: PlanetBuilding, time: number, inspect: boolean, { run, loop }: Microphone) {
  const t = time % 16;
  if (key === 'lab') {
    const head = dosing.head(t), down = pace(dosing.head, t, 1);
    const dose = t > 2 && t < 4 ? Math.sin(Math.PI * (t - 2) / 2) : 0;
    if (inspect) {
      run('channel', [-.255, .26, -.055], 1, .34, 'waterMixer/paddles');
      const drop = dosing.drop(recipe);
      loop('slide', [.098, .29 - drop * head, .051], down, .36, 'dosingHead/jets');
      loop('dose', [.098, .251 - drop * head, .051], dose, .47, 'dose');
      loop('tray', [.098, .154, .051 + .283 * dosing.tray(t)], pace(dosing.tray, t, 3), .5, 'doseTray/runner');
      if (level >= 2) loop('cable', [.341, .15 + .296 * dosing.lift(t), -.175], pace(dosing.lift, t, 3), .29, 'assayLift/cradle');
      if (level >= 3) {
        run('fan', [.098, .577, .247], 1, .28, 'cleanHood/fan');
        loop('shutter', [.098, .188 + .14 * dosing.gate(t), .204], pace(dosing.gate, t, 1), .38, 'cleanGate/leaf');
      }
    } else for (let i = 0; i < 3; i++) {
      const angle = Math.PI / 4 + 2 * Math.PI * i / 3;
      const x = .285 * Math.cos(angle), z = .285 * Math.sin(angle), y = .17 + i * .1;
      const u = Math.PI / 4 + (i === 0 ? 0 : i === 1 ? .4 : -.4);
      loop('dose', [x + .071 * Math.cos(u), y + .126 - head * dosing.shoe(recipe), z + .071 * Math.sin(u)],
        Math.max(down, dose), .27, 'plunger-' + i);
      if (level >= 2) run('fan', [x, y + .211, z], 1, .18, 'extractor-' + i);
    }
    return;
  }
  if (key === 'research_center') {
    if (inspect) {
      loop('wheel', [-.088, .2, .028], pace(study.turn, t, 6), .4, 'specimenWheel/table');
      loop('slide', [-.088, .423 - .076 * study.lens(t), .189], pace(study.lens, t, .65), .36, 'studyLens/reader');
      if (level >= 2) loop('tray', [.315, .379, -.063 + .128 * study.file(t)], pace(study.file, t, 3), .35, 'studyFiles/drawer');
      if (level >= 3) run('wheel', [-.088, .685, .028], 1, .21, 'studyCrown/array');
    } else if (level >= 2) {
      const d = (-.328 + .051 * study.file(t)) * Math.SQRT1_2;
      loop('tray', [d, .447, d], pace(study.file, t, 3), .29, 'file');
    }
    return;
  }
  if (key === 'clinic') {
    if (inspect) {
      run('fan', [-.297, .346, -.192], 1, .24, 'wardAir/rotor');
      loop('sampler', [-.166 + .188 * care.scan(t), .305, .167], pace(care.scan, t, 6), .27, 'examArch/bridge');
      if (level >= 2) loop('slide', [.259, .121 + .048 * care.lift(t), -.119], pace(care.lift, t, 4), .21, 'recoveryBed/lift');
      if (level >= 3) run('fan', [.029, .692, -.226], 1, .2, 'wardFilter/exhaust');
    } else {
      for (const s of [-1, 1]) {
        const a = 1.25 * Math.PI + s * 1.1, b = 1.25 * Math.PI + s * .4;
        run('fan', [-.02 + .285 * Math.cos(a), .367, -.02 + .285 * Math.sin(a)], 1, .18, 'ward-' + s);
        if (level >= 2) run('fan', [-.02 + .29 * Math.cos(b), .474, -.02 + .29 * Math.sin(b)], 1, .15, 'recovery-' + s);
      }
      if (level >= 3) {
        run('fan', [.35, .25, 0], 1, .13, 'bayVent');
        run('wheel', [-.31, .83, -.31], 1, .12, 'watch');
      }
    }
    return;
  }
  if (key === 'market') {
    if (inspect) {
      loop('wheel', [-.097, .405, .007], pace(quote.tilt, t, 1.75), .31, 'priceBeam/arm');
      if (level >= 2) loop('vent', [.315, .36, .009 - .048 * quote.flap(t)], pace(quote.flap, t, 1.5), .34, 'bidBox/cover');
    } else run('wheel', [.08, .265, .08], 1, .19, 'marketGlobe');
    return;
  }
  if (key === 'commerce_district') {
    if (inspect) {
      loop('sampler', [-.337 + .442 * limits.read(t), .251, .167], pace(limits.read, t, 6), .44, 'limitReader/head');
      for (let i = 0; i < 3; i++) run('wheel', [.311, .184 + i * .092, -.075], 1, .16, 'limitWheels/drum' + i);
      if (level >= 2) loop('sampler', [.105 - .442 * limits.check(t), .316, -.203], pace(limits.check, t, 6), .32, 'crossLedger/head');
      if (level >= 3) loop('wheel', [-.116, .59, .058], pace(limits.total, t, 1.5), .35, 'totalWheel/rotor');
    } else {
      run('wheel', [.2, .198, .17], 1, .15, 'squareGlobe');
      loop('sampler', [.168 - .33 * limits.read(t), .375, .01], pace(limits.read, t, 6), .49, 'train');
      if (level >= 2) loop('cable', [.295, .177 + .129 * limits.lift(t), .07], pace(limits.lift, t, 4), .32, 'officeLift');
    }
  }
}
