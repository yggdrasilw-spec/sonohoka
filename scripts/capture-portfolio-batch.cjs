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
 for(const spec of [
  [187,'goshoku-karuta-practice/',async(p,poster)=>{
   const by=(name)=>p.getByRole('button',{name,exact:true});
   await p.locator('#silent').check();await p.locator('#hints').check();await p.getByText('札の向きと動き',{exact:true}).click();await p.locator('#uprightCpu').check();await p.locator('#rhythmStyle').selectOption('five');await p.getByRole('radio',{name:/こはる/}).check();
   await p.getByRole('radio',{name:'橙',exact:true}).check();
   await by('対戦へ').click();let hands=['グー','チョキ','パー'];
   for(let i=0;i<10&&await by('グー').isVisible();i++)await by(hands[i%3]).click();
   assert.equal(await p.locator('.grid .card:not(.empty)').count(),20);
   await by('この並びで覚える').click();
   if(!await p.locator('#uprightCpu').isChecked())throw Error('CPU札の向き');
   await by('覚えた・序歌へ').click();
   const glow=p.locator('.grid .card.glow');
   await glow.waitFor({state:'visible',timeout:10000});
   await poster();
   const id=await glow.getAttribute('data-slot');
   await glow.click();
   await p.locator('.card.empty[data-slot="'+id+'"]').waitFor({state:'attached',timeout:16000});
   assert.equal(await p.locator('#playerScore').innerText(),'1');
   await wait(p,1.8);
   return ['序歌のあと、最初のことばを見つける','決まり字を手がかりに、札を取る','取った札の場所は、空いたまま'];
  }],
  [179,'rekishi-jinbutsu-flashcards/',async(p,poster)=>{
   await p.locator('#btnStart').click();await p.locator('#mainAction').click();await p.locator('#mainAction').click();await p.locator('#mainAction').click();
   await wait(p,1.5);
   await p.locator('#mainAction').click();
   await p.locator('#card img:visible').first().waitFor();
   await wait(p,2.0);
   await p.locator('#mainAction').click();await wait(p,2);
   assert.doesNotMatch(await p.locator('#card').innerText(),/画像を表示できません/);
   await poster();await wait(p,3);
   return ['情景の手がかりから歴史人物を考える','残された人物の画像を、出典とともに見る','答えの名前と説明を確かめる'];
  }],
  [182,'world-flashcards/',async(p,poster)=>{
   await p.locator('#startAllBtn').click();await wait(p,2);
   const next=p.locator('#nextBtn');await next.click();await wait(p,2);await next.click();await wait(p,2);await next.click();await wait(p,2);await poster();await wait(p,1.5);
   return ['最初は世界地図で場所を考える','国旗と国名で確かめる','首都まで順番にめくる'];
  }],
  [184,'hiroshima-gappei/',async(p,poster)=>{
   await p.locator('#playBtn').click();await wait(p,3.0);
   await p.locator('#playBtn').click();await wait(p,1.3);
   await p.locator('#viewOnomichi').click();await wait(p,2.0);
   await p.locator('#nextBtn').click();await wait(p,2.0);await poster();await wait(p,1.8);
   return ['再生すると合併の流れが地図に出る','境目の変化を見ながら、尾道・御調へ','一件ずつ進めて、変わった場所を確かめる'];
  }],
  [173,'zukei_koushiki_master.html',async(p,poster)=>{
   await p.getByRole('button',{name:/面積/}).first().click();
   const frame=p.frameLocator('iframe:visible').first();
   const buttons=frame.getByRole('button');
   const cnt=await buttons.count();
   if(!cnt){await frame.locator('body').waitFor();await wait(p,.8);}
   const snap=(await frame.locator('body').innerText()).slice(0,3500);assert.match(snap,/面積|三角形|平行四辺形/);
   await frame.locator('[onclick="openShape(\'parallelogram\')"]').click();
   const next=frame.locator('#btnNext');
   await wait(p,2.0);
   await next.click();await wait(p,2.0);await poster();
   await next.click();await wait(p,2.5);
   if(await next.isEnabled())await next.click();
   await wait(p,3.2);
   return ['平行四辺形の面積を考える','切った部分を反対側へ動かす','長方形に変えて、底辺と高さを確かめる'];
  }],
  [174,'lesson-review/run/',async(p,poster)=>{
   await p.locator('#show-teacher').click();
   const teacher=p.locator('#teacher-view');
   await teacher.waitFor();await p.locator('#cue-title').click();
   const entry=p.locator('#cue-fields').getByLabel('気を付けること',{exact:true}).first();
   if(await entry.isVisible())await entry.fill('説明は一つずつ、短く');
   await p.locator('#cue-title').scrollIntoViewIfNeeded();await poster();
   const controls=(await teacher.innerText()).slice(0,2000);
   assert.match(controls,/ふりかえり|録音/);
   return null;
  }]
 ]){
  const [id,rel,scenario]=spec;
  const context=await browser.newContext({viewport:id===187?{width:1200,height:930}:{width:1280,height:720},deviceScaleFactor:1,permissions:['microphone'],recordVideo:{dir:DIR,size:{width:1280,height:720}}});
  const p=await context.newPage(), started=performance.now();
  let lines=null,lastShot=false,err=null;
  try{
   const res=await p.goto(BASE+rel,{waitUntil:'domcontentloaded',timeout:30000});
   if(!res?.ok())throw Error('URL response '+res?.status());
   await p.locator('body').waitFor({state:'attached',timeout:7000});
   lines=await scenario(p,async()=>{const shot=out(id,'png');const raw=shot+'.raw.png';await p.screenshot({path:raw,animations:'disabled'});execFileSync('ffmpeg',['-v','error','-y','-i',raw,'-vf','scale=1280:720:force_original_aspect_ratio=decrease,pad=1280:720:(ow-iw)/2:(oh-ih)/2:color=0x192d21',shot]);await fs.unlink(raw);lastShot=true;});
  }catch(e){err=String(e);console.error(id,e);}
  const end=(performance.now()-started)/1000;
  const v=p.video();await context.close();const video=await v.path();
  if(lines?.length===3&&!err&&lastShot){
   const secs=9.5, start=Math.max(.1,end-secs-.25);
   const wash='scale=1280:672:force_original_aspect_ratio=decrease,pad=1280:720:(ow-iw)/2:0:color=0x111b25';
   const draw=lines.map((text,i)=>"drawtext=fontfile=/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc:text='"+text+"':fontsize=30:fontcolor=white:x=(w-tw)/2:y=681:enable='between(t,"+(i*secs/3).toFixed(2)+","+((i+1)*secs/3).toFixed(2)+")'").join(',');
   execFileSync('ffmpeg',['-v','error','-y','-ss',start.toFixed(2),'-i',video,'-f','lavfi','-i','anullsrc=r=48000:cl=stereo','-t',String(secs),'-vf',wash+','+draw+',fps=30,tpad=stop_mode=clone:stop_duration=2','-c:v','libx264','-pix_fmt','yuv420p','-crf','21','-preset','fast','-c:a','aac','-b:a','32k','-movflags','+faststart',out(id,'mp4')],{stdio:'inherit'});
  }
  await fs.unlink(video).catch(()=>{});
  results.push({id,poster:lastShot,movie:!!lines&&!err,durationSource:startTime(end),error:err});
 }
 await browser.close();
 await fs.writeFile(DIR+'/report.json',JSON.stringify(results,null,2));
 console.log(JSON.stringify(results));
 if(results.some(x=>x.error))process.exitCode=1;
};
function startTime(x){return Math.round(x*100)/100;}
main().catch(e=>{console.error(e);process.exit(1);});
