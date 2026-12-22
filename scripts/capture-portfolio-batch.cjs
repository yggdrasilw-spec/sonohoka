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
 for(const [id, rel, scenario] of [{"id":137,"url":"kuku_bingo_lab.html","start":"[data-tab=tab2]","sequence":["[data-reveal-freq='4']","#lab-reveal-all-btn","#lab-fold-toggle-btn"],"lines":["九九表で同じ答えの出方を調べる","答えが出る回数を色で見くらべる","表を折って、かける順のきまりを見る"]},{"id":138,"url":"sansu3_fukushu.html","start":"[data-cat=bignum]","sequence":["#gen-hint-btn","[data-cat=unit]","#gen-hint-btn"],"lines":["大きな数の問題を読む","ヒントを手がかりに考える","時間・長さの問題も練習する"]},{"id":139,"url":"https://yggdrasilw-spec.github.io/sansu-hitotsuzutsu/","start":"[data-unit=half]","sequence":["#hint","#hint",".step-button[data-stage='1']"],"lines":["時計の針を見て、何時か考える","ヒントを一つずつ見て考える","次は何時半かを読む"]},{"id":140,"url":"kuku_table_extension.html","start":"[onclick='setDan(3)']","sequence":["[onclick='stepAdd(1)']","[onclick='pickAdd(30)']","[onclick='stepAdd(1)']"],"lines":["3の段の続きを見つける","同じ数をたして、3×10を確かめる","同じきまりで、3×11へ進む"]},{"id":141,"url":"kuraberareru.html","start":"[data-lesson=density]","sequence":["[data-action=visual-next]","[data-action=visual-next]","[data-action=visual-next]"],"lines":["うさぎ小屋のこみぐあいを比べる","同じ広さのマスに分けてならす","同じ広さの1マスずつを比べる"]},{"id":142,"url":"dot_katamari.html","start":"#ta","sequence":["#ml button:has-text('6この かたまり')","#next","#next"],"lines":["点をどう分けると数えやすいかな","6このまとまりに注目する","同じ大きさのまとまりを数える"]},{"id":143,"url":"omosa_lab.html","start":"[data-chapter='0']","sequence":["[data-action=predict-A]","[data-action=compare]","[data-action=swap]"],"lines":["箱のどちらが重いか予想する","てんびんに載せて確かめる","左右を入れかえても比べられる"]},{"id":144,"url":"https://yggdrasilw-spec.github.io/kamishibai/metric_history.html","start":"[data-slide='4']","sequence":["[data-action=next]","[data-action=next]","[data-action=wave]"],"lines":["地球の大きさを1 mの基準に","時代が進み、金属のものさしへ","光の波をふやして長さを見る"]},{"id":145,"url":"tanni_shikumi.html","start":"#tab-weight","sequence":["[data-set-weight='10']","[data-set-weight='100']","[data-set-weight='1000']"],"lines":["てんびんで重さのまとまりを見る","10 gから100 gへ重さを比べる","1000 gと1 kgのつながりを確かめる"],"frame":"#panel-weight iframe"},{"id":146,"url":"kirakira_kuku_master.html","start":".dan-btn:has-text('3のだん')","sequence":["#visual-hint-btn","[data-num='3']","#btn-enter"],"lines":["3の段の九九を練習する","点のまとまりをヒントに考える","答えを入れて、次の問題へ"]},{"id":147,"url":"https://yggdrasilw-spec.github.io/kanji-machigai/studio/","start":"#btnDemoBatchHead","sequence":["#btnBatchNext","#btnBatchNext"],"lines":["見本の漢字をまとめて解析する","正字とまちがい字の候補を比べる","次の候補を見て違いを確かめる"]},{"id":148,"url":"denki_lab.html","start":".lab-card[data-open-lab='0']","sequence":["[data-preset=series]","[data-preset=parallel]","[data-preset=bulb-series]"],"lines":["電池2個を直列につなぐ","並列に切り替え、電流と明るさを見る","豆電球のつなぎ方も比べる"],"frame":"#lab-frames iframe.active"}].map(s=>[s.id,s.url,async(p,poster)=>{
  const swing = async (sel,scope=p)=>{await scope.locator(sel).first().click({timeout:6000});};
  await wait(p,1.4);if(s.start)await swing(s.start);await wait(p,1.8);
  const scope=s.frame?p.frameLocator(s.frame):p;
  const before=await scope.locator('body').innerText({timeout:5000});
  for(const target of s.sequence){await swing(target,scope);await wait(p,1.85);}
  const after=await scope.locator('body').innerText({timeout:5000});
  assert.notEqual(after,before,'Expected app state to change after the selection.');
  await poster();await wait(p,3.0);
  return s.lines;
 }])){
  const context=await browser.newContext({viewport:id===187?{width:1200,height:930}:{width:1280,height:720},deviceScaleFactor:1,permissions:['microphone'],recordVideo:{dir:DIR,size:{width:1280,height:720}}});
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
