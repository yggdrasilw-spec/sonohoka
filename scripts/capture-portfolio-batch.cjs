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
 for(const [id, rel, scenario] of [{"id":159,"url":"amari_warizan.html","start":null,"sequence":[".c-btn.primary:enabled",".c-btn.primary:enabled",".c-btn.primary:enabled"],"lines":["あまりのある場面を読む","分けてできたまとまりを図で見る","余った分を数え、式と答えを確かめる"]},{"id":163,"url":"hyakunin_recorder.html","start":"#btnPartShimo","sequence":["#btnPartKami","#btnNext","#btnPartShimo"],"lines":["録音用カンペの下の句を確認","上の句へ切り替える","次の歌へ。録音はしません"]},{"id":164,"url":"warizan_bunshodai.html","start":"button[data-mode=share]","sequence":["#hint","button[data-mode=group]","#hint"],"lines":["「1つ分」を求める場面を選ぶ","ヒントの図と文章を行き来する","「いくつ分」を求める問題にも切り替え"]},{"id":165,"url":"nishimuku_zuki.html","start":"[data-menu-mode=learn]","sequence":["#splitSamuraiBtn","[data-filter=short]","[data-filter=all]"],"lines":["語呂で小の月を思い出す","30日までの月だけを集める","一年の月を並べて見くらべる"]},{"id":166,"url":"junishi_master.html","start":"[data-menu-mode=learn]","sequence":["#rhythmStartBtn","#rhythmStopBtn",".nav-tab[data-mode=sort]"],"lines":["十二支の漢字と順番を見る","リズムに合わせて声に出す","次は順番を並べ替えて確かめる"]},{"id":167,"url":"iroha_master.html","start":"[data-menu-mode=emaki]","sequence":["#nextActBtn","#nextActBtn"],"lines":["えまきシアターでいろは歌を読む","場面をめくって、ことばと絵を結びつける","歌の次の場面へ進む"]},{"id":168,"url":"jidousha_kougyou.html","start":"#cards .card","sequence":["#tocBtn","#cards .card >> nth=1"],"lines":["自動車工業のテーマを選ぶ","まずテーマの説明を読む","目次へ戻り、違うテーマにも進む"]},{"id":169,"url":"menseki_guide.html","start":".pgrid .pbtn","sequence":["#nextStep","#nextStep","#nextStep"],"lines":["学びたい図形から問題を選ぶ","図と公式を一段ずつ確かめる","式と答えまでつなげて考える"]},{"id":170,"url":"bunsuu_master5.html","start":"#cards button[data-id]","sequence":["#next-btn:enabled","#next-btn:enabled"],"lines":["分数の問題を一つ選ぶ","じっくりモードで考え方を確認","図や式を使い、次の手順へ"]},{"id":171,"url":"kuraidori_master2.html","start":"[data-prob]","sequence":["#btnNext:enabled","#btnNext:enabled","#btnNext:enabled"],"lines":["大きな数の問題を選ぶ","数のまとまりを位取り表に入れる","各けたの数字と読み方を確かめる"]}].map(s=>[s.id,s.url,async(p,poster)=>{
  const swing = async sel => {const locator=p.locator(sel).first();await locator.click({timeout:6000});};
  await wait(p,1.4);if(s.start)await swing(s.start);await wait(p,1.8);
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
