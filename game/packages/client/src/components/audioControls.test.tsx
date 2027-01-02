/** @verifies docs/BACKLOG.md#O1-90 | docs/AUDIO_PLAN.md §5/14 | docs/DESIGN_SYSTEM_APP.md §13/14.143 */
import { renderToStaticMarkup as render } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { defaultAudioPrefs } from '@atg/shared';
import { AudioControls } from './AudioControls';

const heard = vi.hoisted(() => ({ silent: null as string | null }));
vi.mock('../audio/useAudio.js', () => ({
  useAudio: () => ({ manager: {}, snapshot: { prefs: defaultAudioPrefs(), silent: heard.silent } }),
}));

const status = (silent: string | null) => {
  heard.silent = silent;
  return render(<AudioControls />).match(/data-testid="audio-silent">([^<]*)</)?.[1];
};

describe('The sound key says what cannot be heard', () => {
  it('stays quiet when everything is heard', () => expect(status(null)).toBe(''));
  it('names the silence beside the key', () => {
    expect(status('all')).toBe('Sound off');
    expect(status('machines')).toBe('Machines off');
    expect(status('ambience')).toBe('Ambience off');
    expect(status('both')).toBe('Machines and ambience off');
  });
});
