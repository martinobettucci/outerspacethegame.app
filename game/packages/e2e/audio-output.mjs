/** @spec docs/BACKLOG.md#O6 | docs/OVERHAUL.md §O6.1–O6.3 | docs/DAT.md §14 */
/** @verifies docs/BACKLOG.md#O1 | docs/AUDIO_PLAN.md §4–8 | docs/DESIGN_SYSTEM_APP.md §13/14.4 | docs/ASSET_PIPELINE.md §10.4 | docs/DAT.md §14.2 */
/** Linux development-only proof. Record only this isolated Chromium
 * stream. No microphone, system monitor or access to in-game state. */
import { chromium, expect } from '@playwright/test';
import { execFileSync, spawn } from 'node:child_process';
import { setTimeout as wait } from 'node:timers/promises';
import { once } from 'node:events';
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const path=fileURLToPath(new URL('./captures/sound/',import.meta.url));
mkdirSync(path,{recursive:true});
const sink='atg_development_'+process.pid;
const ctl=(...args)=>execFileSync('pactl',args,{encoding:'utf8'}).trim();
const list=entity=>JSON.parse(ctl('-f','json','list',entity));
const moduleId=ctl('load-module','module-null-sink','sink_name='+sink,'rate=48000',
  'channels=2','sink_properties=device.description='+sink+' priority.session=0');
let browser, recorder;
const results=[];
const db=value=>Math.round(200*Math.log10(Math.max(.0000001,value)))/10;
const observed=[];
let offset=0;
function measure(label,from) {
  const data=Buffer.concat(observed).subarray(from);
  let peak=0,sum=0;
  for(let i=0;i<data.length;i+=4) {
    const v=data.readFloatLE(i);
    peak=Math.max(peak,Math.abs(v));
    sum+=v*v;
  }
  const metric={label,from:from/384000,s: (data.length/384000).toFixed(2),peak:db(peak),rms:db(Math.sqrt(sum/(data.length/4)))};
  results.push(metric);
  console.log(metric);
  return metric;
}
try {
  const target=list('sinks').find(s=>s.name===sink);
  if (!target || list('sink-inputs').some(s=>s.sink===target.index)) throw Error('Test sink unavailable');
  browser=await chromium.launch({
    env:{ ...process.env,PULSE_SINK:sink },
    ignoreDefaultArgs:['--mute-audio'],args:['--enable-unsafe-swiftshader']
  });
  const page=await browser.newPage({viewport:{width:1440,height:900}});
  page.setDefaultTimeout(18000);
  const errors=[];
  page.on('pageerror', e=>errors.push(e.message));
  page.on('response', r=>{if(r.url().includes('/audio/') && !r.ok() && r.status()!==304)errors.push('Audio '+r.status())});
  const press=k=>page.keyboard.press(k);
  const button=n=>page.getByRole('button',{name:n,exact:true});
  await page.goto('http://localhost:5173/');
  await button('Enter the Silence').waitFor();
  await button('No account? Awaken a new Sovereign').click();
  await page.getByLabel('E-mail',{exact:true}).click();
  await page.keyboard.type('acoustic-'+Date.now()+'@atg.test');
  let stream;
  for(let i=0;i<36;i++) {
    await wait(180);
    const candidates=list('sink-inputs').filter(s=>s.sink===target.index);
    if (candidates.length===1 && /chrom(e|ium)/i.test(JSON.stringify(candidates[0].properties))) {
      stream=candidates[0];break;
    }
  }
  if(!stream) throw Error('This game browser has no dedicated audio stream');
  recorder=spawn('parec',['--monitor-stream='+stream.index,'--device='+sink+'.monitor',
    '--latency-msec=35','--channels=2','--rate=48000','--format=float32le','--raw'],{stdio:['ignore','pipe','inherit']});
  recorder.stdout.on('data',data=>{observed.push(data);offset+=data.length;});
  const sample=async(label,ms,action)=>{
    const from=offset;
    if(action) await action();
    await wait(ms);
    return measure(label,from);
  };
  await wait(600);
  await sample('title music',2100);
  await press('Tab');await page.keyboard.type('Local-48-measure');
  await page.getByLabel('Sovereign name').click();await page.keyboard.type('Listener');
  await button('Awaken').click();
  await page.getByRole('navigation',{name:'Main'}).waitFor();
  await wait(1200);
  await sample('galaxy music',2100);
  await button('Mute audio').click();await wait(600);
  await sample('mute',1200);
  await button('Audio mixer').click();
  const control=async(bus,key)=>{
    const slider=page.getByTestId('audio-slider-'+bus);
    await slider.click();await press(key);
  };
  await control('music','Home');await control('ambience','Home');
  await press('Escape');await button('Unmute audio').click();await wait(720);
  await sample('effects idle',550);
  await sample('station latch',560,()=>press('f'));
  await page.getByLabel('Fleet telemetry').waitFor();
  await sample('personal craft',1850,()=>page.locator('.fleet-choice').filter({hasText:'Sovereign'}).first().click());
  await sample('cargo ship',1700,()=>page.locator('.fleet-choice').filter({hasText:'hauler'}).first().click());
  await sample('picture switch',780,()=>button('CRT picture').click());
  await button('Audio mixer').click();
  await sample('physical fader',540,()=>control('master','End'));
  await control('sfx','Home');
  await control('ambience','End');
  await press('Escape');await press('p');await wait(2100);
  await sample('colony ambience',2600);
  const card=page.getByRole('article').filter({hasText:/telescope/i}).first();
  await card.hover({position:{x:12,y:94}});
  await card.getByRole('button',{name:'Place'}).click();
  const plot=page.getByRole('button',{name:/Tile 1 — build telescope/i});
  const rect=await plot.boundingBox();
  if(!rect)throw Error('Missing telescope site');
  await page.mouse.click(rect.x+rect.width/2,rect.y+rect.height/2);
  await page.getByRole('button',{name:/Tile 1 — telescope L1/i}).waitFor();
  await wait(750);
  await sample('industrial ambience',2600);
  await page.screenshot({path:path+'industrial.jpg',type:'jpeg',quality:94});
  await button('Audio mixer').click();
  await control('ambience','Home');await press('Escape');await wait(550);
  await sample('zero faders',900);
  await button('Audio mixer').click();
  await control('ambience','End');await control('music','End');await control('sfx','End');await press('Escape');
  await wait(250);
  await sample('full scale',2700,async()=>{await button('CRT picture').click();await press('f');await page.locator('.fleet-choice').filter({hasText:'Sovereign'}).first().click()});
  await page.screenshot({path:path+'full.jpg',type:'jpeg',quality:94});
  if (errors.length) throw Error(errors.join(', '));
  for (const {label,peak,rms,s} of results) {
    if (!(Number(s)>.15)) throw Error('No recorded stream for '+label);
    if (['mute','zero faders','effects idle'].includes(label)) expect(peak,label).toBeLessThan(-80);
    else expect(rms,label).toBeGreaterThan(-70);
    expect(peak,label).toBeLessThan(0);
  }
} finally {
  if (recorder && recorder.exitCode===null && recorder.kill('SIGINT')) await once(recorder,'close');
  if (browser) await browser.close().catch(()=>{});
  if (/^\d+$/.test(moduleId)) ctl('unload-module',moduleId);
  writeFileSync(path+'observed.json',JSON.stringify(results,null,2));
  writeFileSync(path+'stream.f32le',Buffer.concat(observed));
}
