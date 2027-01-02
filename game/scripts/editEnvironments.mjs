/** @spec docs/BACKLOG.md#O1 | docs/AUDIO_PLAN.md §4–8 | docs/DESIGN_SYSTEM_APP.md §13/14.4 | docs/ASSET_PIPELINE.md §10.4 | docs/DAT.md §14.2 */
/** From game/, pass the directory with the six independent 16 s Sound beds.
 * Rotate by two seconds, putting the equal-power crossfade inside the file.
 * Both boundaries now meet at adjacent samples from the same recording. */
import { mkdirSync } from 'node:fs';
import { join,resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
const root = fileURLToPath(new URL('../packages/client/public/audio/environment/', import.meta.url));
if (process.argv.length!==3) throw new Error('Supply one source directory.');
const dir = resolve(process.argv[2]);
mkdirSync(root,{recursive:true});
for (const room of ['temperate','cold','hot','poison','bridge','hangar']) {
  const filter = [
    '[0:a]highpass=f=32,loudnorm=I=-21:TP=-4.5:LRA=8,aresample=48000,asplit=3[a][b][c]',
    '[a]atrim=0:2,asetpts=N/SR/TB[head]',
    '[b]atrim=2:14,asetpts=N/SR/TB[body]',
    '[c]atrim=14:16,asetpts=N/SR/TB[tail]',
    '[tail][head]acrossfade=d=2:c1=qsin:c2=qsin[join]',
    '[body][join]concat=n=2:v=0:a=1,asplit=2[ogg][mp3]',
  ].join(';');
  execFileSync('ffmpeg',['-n','-nostdin','-v','error','-i',join(dir,room+'.wav'),
    '-filter_complex',filter,'-map','[ogg]','-c:a','libvorbis','-q:a','5',join(root,room+'.ogg'),
    '-map','[mp3]','-c:a','libmp3lame','-q:a','2',join(root,room+'.mp3')]);
  console.log(room);
}
