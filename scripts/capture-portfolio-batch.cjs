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
 for(const [id, rel, scenario] of [{"id":149,"url":"https://yggdrasilw-spec.github.io/kuku-dungeon-rpg/","start":"#btn-start","sequence":[".dungeon-card:visible",".course-btn:visible","#choices-grid .choice-btn:visible"],"lines":["九九の段をえらぶ","コースをえらんでバトルへ","九九の答えを選んで戦う"]},{"id":150,"url":"digital_himitsu.html","start":".step-tab[data-step='2']","sequence":["#modeTwoHandsBtn","button[onclick='setBinaryValue(100)']","button[onclick='setBinaryValue(1023)']"],"lines":["指に数の重みをわりあてる","100を指の組み合わせで表す","両手ぜんぶで1023になる"]},{"id":151,"url":"iro_jouhou.html","start":".nav-tab[data-target='sec-1']","sequence":[".preset-chip:visible >> nth=2",".depth-btn[data-depth='1']:visible",".depth-btn[data-depth='24']:visible"],"lines":["色のプリセットをえらぶ","1ビットでは白と黒だけ","24ビットでは色の情報が増える"]},{"id":152,"url":"pixel_irokazu.html","start":"button[data-sample=apple]","sequence":["button[data-depth='1']","button[data-depth='8']","button[data-depth='24']"],"lines":["りんごの画像を白黒に変換","8ビットで色の見え方を比べる","24ビットの色とデータ量を確認"]},{"id":153,"url":"kokugo_dokkai3.html","start":null,"sequence":["#hint-btn","#choices-card .choice-btn >> nth=3","#next-btn"],"lines":["赤せんで答えの根拠を探す","本文を見返して答えを選ぶ","次の問題へ進む"]},{"id":154,"url":"sansuu_fukushuu2.html","start":"#btn-next","sequence":["#btn-next","#btn-next"],"lines":["くり上がる筆算をふり返る","一の位から順に確かめる","二度のくり上がりを見て答えを確認"]},{"id":155,"url":"sansuu_fukushuu3.html","start":"#btn-next","sequence":["#btn-next","#btn-next","#btn-next"],"lines":["あまりのあるわり算をふり返る","あまりの大きさを確かめる","たしかめ算で答えを確認"]},{"id":156,"url":"sansuu_master3_challenge.html","start":"#unit-grid button:visible","sequence":["#btn-hint1","#btn-hint2"],"lines":["単元をえらんで問題に挑戦","ヒント1で考え方を見つける","ヒント2で解き方を確かめる"]},{"id":157,"url":"shinjou_ruigo_zukan.html","start":null,"sequence":[".vocab:visible","#vocab-close","#btn-next"],"lines":["本文のことばを選ぶ","例文と気持ちの強さを比べる","ページをめくって別のことばへ"]},{"id":158,"url":"https://yggdrasilw-spec.github.io/kanji-machigai/","start":"button[data-grade='3']","sequence":["#zukanBtn","button[data-close=zukanModal]"],"lines":["学年をえらんで練習内容をしぼる","漢字まちがい図鑑で記録を確認","ホームに戻って練習モードを選べる"]},{"id":160,"url":"konkyo_master3.html","start":null,"sequence":[".num-chip[onclick='clickNumberInSentence(0)']",".num-chip[onclick='clickNumberInSentence(1)']","button[onclick='goFlowStep(2)']:visible"],"lines":["文章の中から一つめの数を見つける","もう一つの数と意味を確かめる","どんな式になるか、根拠を考える"]},{"id":161,"url":"shiki_no_moto2.html","start":"button.btn.primary.huge[onclick='selectProblem(0)']:visible","sequence":[".num-chip[onclick='clickNumberInSentence(0)']",".num-chip[onclick='clickNumberInSentence(1)']","button[onclick='goFlowStep(2)']:visible"],"lines":["文章題をはじめる","文章をタップして必要な数を見つける","たし算・ひき算の根拠を考える"]},{"id":162,"url":"bunshodai1.html","start":"#map-map-base .stage-card","sequence":["button[onclick='__B1Base.advanceTheater()']","#base-th-choices .act-card"],"lines":["おはなしシアターをえらぶ","文を一つずつ読んで場面を思いうかべる","「やってくる・ふえる」を図で確かめる"]},{"id":172,"url":"https://yggdrasilw-spec.github.io/kanji-hint-drill/kanken10/","start":"#start-practice","sequence":["#reveal","#next","#reveal"],"lines":["10級のれんしゅうを始める","漢字の読み方を自分で考える","答えを見て次の問題へ進む"]}].map(s=>[s.id,s.url,async(p,poster)=>{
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
