const {chromium}=require('playwright');
const fs=require('node:fs/promises');
const {execFileSync}=require('node:child_process');
const {performance}=require('node:perf_hooks');
const assert=require('node:assert/strict');
const DIR='portfolio-capture', BASE='https://yggdrasilw-spec.github.io/sonohoka/';
const out=(id,ext)=>DIR+'/portfolio-'+id+'-intro.'+ext;
const fakeAudio='/tmp/portfolio-demo-input.wav';
const wait=(p,s)=>p.waitForTimeout(s*1000);
const main=async()=>{
 await fs.mkdir(DIR,{recursive:true});
 execFileSync('ffmpeg',['-y','-f','lavfi','-i','sine=frequency=315:sample_rate=44100:duration=20','-ac','1',fakeAudio],{stdio:'ignore'});
 const browser=await chromium.launch({headless:true,executablePath:process.env.PORTFOLIO_CHROME||undefined,args:['--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream','--use-file-for-fake-audio-capture='+fakeAudio]});
 const results=[];
 for(const [id,rel,scenario] of [
 [139,'https://yggdrasilw-spec.github.io/sansu-hitotsuzutsu/',async(p,poster)=>{
  await p.locator('[data-unit=half]').click();await wait(p,2);
  const hint=p.locator('#hint');await hint.click();await wait(p,2);
  await hint.click();await wait(p,2);await hint.click();await poster();await wait(p,4);
  return ['時計の針から、何時か考える','ヒントを一つずつ開く','針の見分け方をもう一度確かめる'];
 }],
 [140,'kuku_table_extension.html',async(p,poster)=>{
  await p.locator("[onclick='setDan(3)']").click();await wait(p,2);
  await p.locator("[onclick='stepAdd(1)']").press('Enter');await wait(p,2);
  await p.locator("[onclick='pickAdd(30)']").press('Enter');await wait(p,2);
  await p.locator("[onclick='stepAdd(1)']").press('Enter');await poster();await wait(p,4);
  return ['3の段の続きを見つける','同じ数をたして3×10を確かめる','同じきまりで3×11を考える'];
 }],
 [144,'https://yggdrasilw-spec.github.io/kamishibai/metric_history.html',async(p,poster)=>{
  const next = p.locator('[data-action=next]:visible').first();
  for(let i=0;i<4;i++){await next.click();await wait(p,.4);}
  await wait(p,2.6);await next.click();await wait(p,2.5);await next.click();await wait(p,2.2);
  const waves=p.locator('[data-action=wave]:visible:enabled');if(await waves.count())await waves.click();
  await poster();await wait(p,3.2);
  return ['地球の大きさを1 mの基準に','時代が進み、金属のものさしへ','光の波を使う長さの決め方を見る'];
 }],
 [174,'lesson-review/run/',async(p,poster)=>{
  // This isolated browser has only the locally generated sine wave, never microphone/child data.
  await p.context().route('**/*',r=>{const x=r.request();return x.method()!=='GET'||!new URL(x.url()).hostname.endsWith('github.io')?r.abort():r.continue();});
  await p.locator('#show-teacher').click();await p.locator('#cue-title').click();await p.getByLabel('気を付けること',{exact:true}).first().fill('説明は一つずつ、短く');await wait(p,2);
  await p.locator('#mic-consent').check({timeout:8000});
  await p.locator('#show-recorder').click();await p.locator('#mic-start').click();
  await p.locator('#show-teacher').click();await p.locator('#cue-live').waitFor({state:'visible',timeout:10000});await wait(p,1.2);
  await p.getByRole('button',{name:/ここを記録：説明は一つずつ/}).click();
  assert.match(await p.locator('#cue-mark-status').innerText(),/記録しました/);
  await poster();await wait(p,1.5);
  await p.locator('#cue-stop').click();await p.locator('#cue-review').waitFor({state:'visible',timeout:8000});
  await wait(p,3.5);
  return ['授業前に、自分で気をつけたいことを設定','デモ音で録音し、聞き直したい場所に印をつける','音と目印は端末内。実際の授業音声は不使用'];
 }]
 ]){
  const context=await browser.newContext({viewport:id===187?{width:1200,height:930}:{width:1280,height:720},deviceScaleFactor:1,serviceWorkers:id===174?'block':'allow',permissions:['microphone'],recordVideo:{dir:DIR,size:{width:1280,height:720}}});
  const p=await context.newPage(), started=performance.now();
  let lines=null,lastShot=false,err=null;
  try{
   const res=await p.goto(rel.startsWith('https://')?rel:BASE+rel,{waitUntil:'domcontentloaded',timeout:30000});
   if(!res?.ok())throw Error('URL response '+res?.status());
   await p.locator('body').waitFor({state:'attached',timeout:7000});
   lines=await scenario(p,async()=>{const shot=out(id,'png');const raw=shot+'.raw.png';await p.screenshot({path:raw,animations:'disabled'});execFileSync('ffmpeg',['-v','error','-y','-i',raw,'-vf','scale=1280:720:force_original_aspect_ratio=decrease,pad=1280:720:(ow-iw)/2:(oh-ih)/2:color=0x192d21',shot]);await fs.unlink(raw);lastShot=true;});
  }catch(e){err=String(e);console.error(id,e);}
  const end=(performance.now()-started)/1000;
  const v=p.video();await context.close();const video=await v.path();
  if(lines?.length===3&&!err&&lastShot&&end>=9.5){
   const secs=9.5, start=Math.max(.1,end-secs-.25);
   const wash='scale=1280:672:force_original_aspect_ratio=decrease,pad=1280:720:(ow-iw)/2:0:color=0x111b25';
   const draw=lines.map((text,i)=>"drawtext=fontfile=/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc:text='"+text+"':fontsize=30:fontcolor=white:x=(w-tw)/2:y=681:enable='between(t,"+(i*secs/3).toFixed(2)+","+((i+1)*secs/3).toFixed(2)+")'").join(',');
   execFileSync('ffmpeg',['-v','error','-y','-ss',start.toFixed(2),'-i',video,'-f','lavfi','-i','anullsrc=r=48000:cl=stereo','-t',String(secs),'-vf',wash+','+draw+',fps=30,tpad=stop_mode=clone:stop_duration=2','-c:v','libx264','-pix_fmt','yuv420p','-crf','21','-preset','fast','-c:a','aac','-b:a','32k','-movflags','+faststart',out(id,'mp4')],{stdio:'inherit'});
  }
  await fs.unlink(video).catch(()=>{});
  if(lastShot)await fs.unlink(out(id,'png')).catch(()=>{});
  results.push({id,poster:lastShot,movie:!!lines&&!err&&end>=9.5,durationSource:startTime(end),error:err});
 }
 await browser.close();
 await fs.writeFile(DIR+'/report.json',JSON.stringify(results,null,2));
 console.log(JSON.stringify(results));
 if(results.some(x=>x.error))process.exitCode=1;
};
function startTime(x){return Math.round(x*100)/100;}
main().catch(e=>{console.error(e);process.exit(1);});
