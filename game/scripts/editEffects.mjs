/** @spec docs/BACKLOG.md#O1 | docs/AUDIO_PLAN.md §4–8 | docs/DESIGN_SYSTEM_APP.md §13/14.4 | docs/ASSET_PIPELINE.md §10.4 | docs/DAT.md §14.2 */
/** Offline editing of the original Sound masters. Keep raw material private.
 * From game/, pass the directory containing the four named source WAVs.
 * Existing shipped files are never overwritten by accident. */
import { mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
const root = fileURLToPath(new URL('../packages/client/public/audio/effects/', import.meta.url));
if (process.argv.length!==3) throw new Error('Supply one source directory.');
const dir = resolve(process.argv[2]);
mkdirSync(root,{recursive:true});
const cues = [
  ["key","consolefx",0,0.155,-6],
  ["latch","consolefx",2.032,2.185,-5],
  ["on","consolefx",4.008,4.21,-6],
  ["off","consolefx",6.034,6.225,-6],
  ["detent","consolefx",8.13,8.243,-7],
  ["fader","consolefx",9.975,10.22,-7],
  ["accept","signals",0.059,0.597,-8],
  ["reject","signals",2,2.69,-8],
  ["hail","signals",4.645,5.975,-8],
  ["power","signals",6,6.405,-8],
  ["survey","signals",7.953,8.37,-7],
  ["sovereign","signals",9.95,11.67,-6],
  ["dock","actionfx",0.06,1.336,-5],
  ["thrust","actionfx",3.273,5.82,-4],
  ["assembly","actionfx",6.01,7.165,-6],
  ["salvo","actionfx",8.976,9.52,-6],
  ["strike","actionfx",11.99,13.89,-6],
  ["rupture","fracture",0,2.38,-5]
];

for (const [cue, bank, start, end, peak] of cues) {
  const duration = end - start;
  const source = ['-nostdin', '-v', 'error', '-i', join(dir,bank+'.wav')];
  const fade = Math.min(.09,duration*.18);
  const edit = [
    `atrim=start=${start}:end=${end}`, 'asetpts=PTS-STARTPTS',
    'highpass=f=25', 'afade=t=in:d=0.0015',
    `afade=t=out:st=${duration-fade}:d=${fade}`,
  ].join(',');
  const pcm = execFileSync('ffmpeg',[...source,'-af',edit,'-f','f32le','-'],{maxBuffer:8000000});
  let measured=0;
  for(let i=0;i<pcm.length;i+=4) measured=Math.max(measured,Math.abs(pcm.readFloatLE(i)));
  if (!(measured>.001)) throw new Error('Silent cue '+cue);
  const adjust = peak - 20 * Math.log10(measured);
  const final = [ ...source, '-af', edit+',volume='+adjust.toFixed(3)+'dB', '-ar','48000','-map_metadata','-1' ];
  for (const [codec,ext,quality] of [['libvorbis','ogg','6'],['libmp3lame','mp3','2']]) {
    execFileSync('ffmpeg',['-n',...final,'-c:a',codec,'-q:a',quality,join(root,cue+'.'+ext)]);
  }
  console.log(cue,duration.toFixed(3)+'s',adjust.toFixed(2)+' dB');
}
