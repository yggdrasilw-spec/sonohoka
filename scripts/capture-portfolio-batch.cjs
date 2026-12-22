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
 const browser=await chromium.launch({headless:true,args:['--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream','--use-file-for-fake-audio-capture='+fakeAudio]});
 const results=[];
 for(const [id, rel, scenario] of [{"id":175,"url":"nandoku-flashcards/","start":"#startBtn","sequence":["#mainBtn","#mainBtn","#mainBtn"],"lines":["まず漢字と輪郭から読みを考える","ひらがなの答えと由来を確かめる","次の難読漢字へ"]},{"id":176,"url":"haiku-flashcards/","start":"#startBtn","sequence":["#mainBtn","#mainBtn","#mainBtn"],"lines":["五・七を読んで最後の五を考える","情景の絵が手がかり","答えをめくって俳句を味わう"]},{"id":177,"url":"hyakunin-flashcards/","start":"#startBtn","sequence":["#mainBtn","#mainBtn","#mainBtn"],"lines":["上の句から下の句を思い出す","歌の情景がヒント","下の句と合わせて一首を読む"]},{"id":178,"url":"kotowaza-yojijukugo/","start":"#startBtn","sequence":["#mainBtn2","#mainBtn2","#mainBtn2"],"lines":["ことわざ・四字熟語の前半を見る","ヒントから続きを考える","答えをめくって意味を確かめる"]},{"id":179,"url":"rekishi-jinbutsu-flashcards/","start":"#btnStart","sequence":["#mainAction","#mainAction","#mainAction"],"lines":["最初の手がかりから人物を考える","人物の画像を見る","名前と説明を確かめる"]},{"id":180,"url":"hanakotoba-flashcards/","start":"#startBtn","sequence":["#mainBtn","#mainBtn","#mainBtn"],"lines":["花の絵から名前を思い出す","文字のヒントをめくる","花の名前と花言葉を確かめる"]},{"id":181,"url":"wafu-getsumei/","start":"#toFlashBtn","sequence":["#mainBtn","#mainBtn","#mainBtn"],"lines":["何月の名前か考える","ヒントから和風月名を思い出す","読み方と合わせて確かめる"]},{"id":182,"url":"world-flashcards/","start":"#startAllBtn","sequence":["#nextBtn","#nextBtn","#nextBtn"],"lines":["まず世界地図で場所を見る","国旗と名前を順にめくる","首都まで合わせて覚える"]},{"id":183,"url":"kigo-flashcards/","start":"#startBtn","sequence":["#nextBtn","#nextBtn","#nextBtn"],"lines":["情景の絵から季語を考える","ヒントからことばを思い出す","読み方と季節を確かめる"]},{"id":184,"url":"hiroshima-gappei/","start":"#playBtn","sequence":["#playBtn","#viewOnomichi","#nextBtn"],"lines":["合併前の市町村からスタート","合併で地図の色と境目が変わる","尾道・御調へ寄って一件ずつ見る"]},{"id":185,"url":"kakezan_bunshodai_zukai.html","start":".p-card:visible >> nth=0","sequence":[".btn-next",".btn-next"],"lines":["かけ算の文章題を読む","まず具体物の絵で数のまとまりを見る","テープ図に変えて量の関係を確かめる"]},{"id":186,"url":"10en100en_matomari.html","start":"#btnUnit100","sequence":["#btnNext","#btnNext","#btnMode2"],"lines":["100のもとを選ぶ","まとまりを一つずつ増やして見る","いくつのまとまりか数える"]}].map(s=>[s.id,s.url,async(p,poster)=>{
  const swing = async sel => {const locator=p.locator(sel).first();await locator.click({timeout:6000});};
  await wait(p,1.4);await swing(s.start);await wait(p,1.8);
  let before=await p.locator('body').innerText();
  for(const target of s.sequence){await swing(target);await wait(p,1.85);}
  let after=await p.locator('body').innerText();
  assert.notEqual(after,before,'Expected app state to change after the selection.');
  await poster();await wait(p,2.2);
  return s.lines;
 }])){
  const context=await browser.newContext({viewport:id===187?{width:1200,height:930}:{width:1280,height:720},deviceScaleFactor:1,permissions:['microphone'],recordVideo:{dir:DIR,size:{width:1280,height:720}}});
  const p=await context.newPage(), started=performance.now();
  let lines=null,lastShot=false,err=null;
  try{
   const res=await p.goto(BASE+rel,{waitUntil:'domcontentloaded',timeout:30000});
   if(!res?.ok())throw Error('URL response '+res?.status());
   await p.locator('body').waitFor();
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
