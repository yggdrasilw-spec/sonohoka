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
 [163,'hyakunin_recorder.html',async(p,poster)=>{
  await p.locator('#btnPartKami').click();await wait(p,2);
  let first=await p.locator('#poemHeading').innerText();
  await p.locator('#btnPartShimo').click();await wait(p,2.5);
  await p.locator('#btnNext').click();await wait(p,2.3);
  assert.notEqual(await p.locator('#poemHeading').innerText(),first);
  await poster();await wait(p,3);
  return ['録音する歌の上の句を確認する','下の句へ切り替えてカンペを読む','次の歌へ進む。ここでは録音しない'];
 }],
 [166,'junishi_master.html',async(p,poster)=>{
  await p.locator('[data-menu-mode=learn]').click();await wait(p,2);
  await p.locator('#rhythmStartBtn').click();await wait(p,3.0);
  await p.locator('#rhythmStopBtn:enabled').click();
  await p.locator('#menuBtn').click();await p.locator('[data-menu-mode=sort]').click();
  assert.equal(await p.locator('.nav-tab[data-mode=sort]').getAttribute('aria-selected'),'true');
  await poster();await wait(p,4);
  return ['十二支の絵と漢字を見る','リズムで順番を確かめる','並べ替えに切り替えて練習する'];
 }],
 [168,'jidousha_kougyou.html',async(p,poster)=>{
  await p.locator('#cards .card').first().click();await wait(p,3);
  await p.locator('#tocBtn').click();await wait(p,.6);await p.locator('#cards .card').nth(1).click();await wait(p,3);
  await poster();await wait(p,3.4);
  return ['組み立て工場のテーマをひらく','図や短い説明で作業を確かめる','目次で違う工程を選び、比べる'];
 }],
 [170,'bunsuu_master5.html',async(p,poster)=>{
  await p.locator('#cards button[data-id]').first().click();await wait(p,2.2);
  const choices=p.locator('.choice-btn:visible');const next=p.locator('#next-btn:enabled');
  if(await choices.count())await choices.first().click();await wait(p,1.8);
  if(await next.count())await next.click();else if(await choices.count()>1)await choices.nth(1).click();
  await wait(p,2);await poster();await wait(p,4);
  return ['じっくりモードの問題を始める','図を見ながら考えを選ぶ','一段ずつ、分数のしくみを確かめる'];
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
