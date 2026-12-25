/** @spec docs/BACKLOG.md#O1-52 | docs/BACKLOG.md#O1-62 | docs/DESIGN_SYSTEM_APP.md §14.109 | docs/DAT.md §14.93 | docs/MANUAL_PLAN.md §10.93 */
/** @spec docs/BACKLOG.md#O1-40 | docs/DESIGN_SYSTEM_APP.md §§14.47/14.54 | docs/BROADCAST.md §7.4 | docs/OVERHAUL.md §O1.40 | docs/MANUAL_PLAN.md §10.32 */
/** @spec docs/BACKLOG.md#O1-33 | docs/OVERHAUL.md §O1.33 | docs/DESIGN_SYSTEM_APP.md §8/14.47 | docs/MANUAL_PLAN.md §10.25 | CLAUDE.md §22/23 */
import { useLanguage as usePanelLanguage } from '../i18n/session';
import { bridgeLabels } from '../i18n/bridgeLabels';
import { motionSignal } from '../access/motionSignal';
/** @spec docs/BACKLOG.md#O1 | docs/AUDIO_PLAN.md §8–10 | docs/DESIGN_SYSTEM_APP.md §14.19–14.20 | docs/ASSET_PIPELINE.md §10.7–10.8 | docs/DAT.md §14.3–14.4 | docs/MANUAL_PLAN.md §10 | docs/OVERHAUL.md §O6.11–O6.12 */
import { useEffect, useRef } from 'react';
import { mixMeters } from './mixMeters';
import { useAudio } from './useAudio';
import { Switch } from '../components/Hardware';

export function Receiver() {
  const lang = usePanelLanguage();
  const legends = bridgeLabels[lang];
  const {
    manager,
    snapshot: { prefs, mood, ready },
  } = useAudio();
  const panel = useRef<HTMLCanvasElement>(null);
  const powered = ready && !prefs.muted && prefs.master > 0;
  useEffect(() => {
    const meter = panel.current?.getContext('2d');
    if (!meter) return;
    meter.setTransform(3, 0, 0, 3, 0, 0);
    const desk = mixMeters(meter, lang);
    const still = motionSignal();
    let frame = 0,
      last = -Infinity;
    function paint(now: number) {
      if (now - last >= (still.matches ? 400 : 1000 / 40)) {
        const [l, r] = manager.stereoPeak();
        desk.tick(now * 0.001, l, r, powered, still.matches);
        last = now;
      }
      frame = requestAnimationFrame(paint);
    }
    paint(performance.now());
    return () => cancelAnimationFrame(frame);
  }, [manager, powered, lang]);
  return (
    <div className="atg-receiver">
      <canvas ref={panel} width={804} height={252} aria-label={legends.stereoOutputLevel} role="img" />
      <div className="atg-station">
        <span>{legends.score}</span>
        <strong>{legends.moods[mood]}</strong>
      </div>
      <div className="atg-aux">
        <label>
          <Switch
            checked={prefs.responses}
            onChange={(e) => manager.setOption('responses', e.target.checked)}
          />
          {legends.orderReply}
        </label>
        <label>
          <Switch
            checked={prefs.lighting}
            onChange={(e) => manager.setOption('lighting', e.target.checked)}
          />
          {legends.actionLights}
        </label>
      </div>
    </div>
  );
}
