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
 [149,'https://yggdrasilw-spec.github.io/kuku-dungeon-rpg/',async(p,poster)=>{
  const key=async sel=>{const button=p.locator(sel).first();await button.waitFor({state:'visible',timeout:6000});await button.press('Enter');};
  await key('#btn-start');await wait(p,2.0);await key('.dungeon-card:visible');await wait(p,1.4);await key('.course-btn:visible');await wait(p,2.2);
  assert.ok(await p.locator('#choices-grid .choice-btn:visible').count()>0);await key('#choices-grid .choice-btn:visible');await poster();await wait(p,4.5);
  return ['九九の段をえらぶ','コースをえらんでバトルへ','九九の答えを選んで戦う'];
 }],
 [152,'pixel_irokazu.html',async(p,poster)=>{
  const b=s=>p.locator(s).first();await b('button[data-sample=apple]').click();await wait(p,1.8);
  await b("button[data-depth='1']").click();await wait(p,2.2);
  const pix=()=>p.locator('canvas:visible').evaluateAll(cs=>cs.map(c=>c.toDataURL()));
  const white=await pix();assert(white.length);
  await b("button[data-depth='8']").click();await wait(p,2.2);assert.notDeepEqual(await pix(),white);
  await b("button[data-depth='24']").click();await poster();await wait(p,4.0);
  return ['りんごの画像を白黒に変換','8ビットで色の見え方を比べる','24ビットの色とデータ量を確認'];
 }],
 [158,'https://yggdrasilw-spec.github.io/kanji-machigai/',async(p,poster)=>{
  await p.locator("button[data-grade='3']").click();await wait(p,2);
  await p.locator('button.modeCard.c1:visible').first().click();
  const frame=p.frameLocator('#modeFrame');
  await frame.locator('#questionLine').waitFor({state:'visible',timeout:7000});await wait(p,2);
  await frame.locator('#giveupBtn:visible').click();await wait(p,2.3);
  assert.equal(await frame.locator('#nextBtn').isEnabled(),true);
  await poster();await frame.locator('#nextBtn').click();await wait(p,4);
  return ['学年と練習のしかたを選ぶ','まちがっている画を探す','答えを確かめて次の漢字へ進む'];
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
