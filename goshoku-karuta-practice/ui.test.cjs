const {test}=require('node:test');
const assert=require('node:assert/strict');
const {resolve}=require('node:path');
const {pathToFileURL}=require('node:url');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');

test('Chromium: fixed board, keyboard capture, motion preference, interrupted speech', async t=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM,headless:true,args:['--no-sandbox']});
 t.after(()=>browser.close());
 for(const width of [390,1280]){
  const page=await browser.newPage({viewport:{width,height:width===390?844:850},reducedMotion:width===390?'reduce':'no-preference'});
  t.after(()=>page.close()); const errors=[];
  page.on('pageerror',e=>errors.push(String(e)));
  await page.addInitScript(()=>{Math.random=()=>.36;});
  await page.clock.install();
  await page.goto(pathToFileURL(resolve(__dirname,'index.html')).href);
  await page.locator('#silent').check();await page.locator('#hints').check();
  await page.locator('#repeatLower').check();await page.locator('#rhythmStyle').selectOption('five');
  await page.locator('#gameForm [type=submit]').click();
  await page.getByRole('button',{name:'グー',exact:true}).click();
  const slots=()=>page.locator('.grid .card').evaluateAll(els=>els.map(el=>el.getAttribute('aria-label')));
  const original=await slots();
  const a=page.locator('#playerGrid button').nth(0),b=page.locator('#playerGrid button').nth(1);
  await a.press('Enter'); await b.press('Enter');
  const swapped=await slots();assert.equal(swapped[10],original[11]);assert.equal(swapped[11],original[10]);
  await page.getByRole('button',{name:'この並びで覚える',exact:true}).click();
  await page.getByRole('button',{name:'札の裏を見る',exact:true}).click();
  assert.equal(await page.locator('.grid .card.back').count(),20);
  await page.getByRole('button',{name:'覚えた・序歌へ',exact:true}).click();
  assert.equal(await page.locator('.grid .card.back').count(),0);
  await page.clock.runFor(5850);
  assert.match(await page.locator('#phase').textContent(),/読み上げ中/);
  const correct=page.locator('.grid .card.glow');
  assert.equal(await correct.count(),1);
  const slot=+await correct.getAttribute('data-slot');
  await correct.press('Enter');
  await page.getByRole('button',{name:'残った札の裏を見る',exact:true}).click();
  assert.equal(await page.locator('.grid .card.back').count(),19);
  await page.getByRole('button',{name:'札を表に戻す',exact:true}).click();
  await correct.focus();
  assert.equal(await page.locator('#readout').isVisible(),true);
  await page.clock.runFor(2900);
  assert.match(await page.locator('#caption').textContent(),/もう一度/);
  await page.clock.runFor(2850);
  assert.equal(await page.locator('#playerScore').textContent(),'1');
  assert.equal(await page.locator('.grid .card').nth(slot).getAttribute('aria-hidden'),'true');
  assert.equal((await slots()).every((v,i)=>i===slot?v==='空いた場所':v===swapped[i]),true);
  assert.equal(await page.locator('#phase').evaluate(el=>el===document.activeElement),true);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  assert.deepEqual(errors,[]);
 }
 const page=await browser.newPage();
 t.after(()=>page.close());
 await page.addInitScript(()=>{
  Math.random=()=>.36;window.karutaSpoken=[];
  const voice={lang:'ja-JP',localService:true};
  Object.defineProperty(window,'SpeechSynthesisUtterance',{value:class {constructor(text){this.text=text;}}});
  Object.defineProperty(window,'speechSynthesis',{value:{getVoices:()=>[voice],cancel(){},speak(u){window.karutaSpoken.push(u.text);setTimeout(()=>{u.onstart?.();u.onboundary?.({charIndex:3});if(window.karutaSpoken.length===3)u.onerror?.();else u.onend?.();},100)}}});
 });
 await page.clock.install();
 await page.goto(pathToFileURL(resolve(__dirname,'index.html')).href);
 await page.locator('#gameForm [type=submit]').click();
 await page.getByRole('button',{name:'グー',exact:true}).click();
 await page.getByRole('button',{name:'この並びで覚える',exact:true}).click();
 await page.getByRole('button',{name:'覚えた・序歌へ',exact:true}).click();
 await page.clock.runFor(15000);
 assert.equal(await page.evaluate(()=>window.karutaSpoken.length),3);
 assert.match(await page.locator('#compactStatus').textContent(),/止めました/);
 assert.equal(await page.locator('.grid .card[tabindex="0"]').count(),0);
});

test('Chromium: the selected CPU MP3 starts with the hand, and the next reading stays on cadence',async t=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM,headless:true,args:['--no-sandbox']});
 t.after(()=>browser.close());
 const page=await browser.newPage({viewport:{width:1280,height:850}});
 await page.addInitScript(()=>{
  Math.random=()=>.36;
  window.effects={deals:[],hands:[],audio:[],spoken:[],spokenAt:[],cancels:0};
  const animate=Element.prototype.animate;
  Element.prototype.animate=function(frames,opts){
   if(this.matches?.('.card'))effects.deals.push([+this.dataset.slot,opts.delay]);
   if(this.matches?.('.capture-palm')){effects.hands.push(this.dataset.side);effects.handAt=performance.now();}
   return animate.call(this,frames,opts);
  };
  const start=AudioBufferSourceNode.prototype.start,stop=AudioBufferSourceNode.prototype.stop;
  AudioBufferSourceNode.prototype.start=function(...args){effects.audio.push(this.buffer.duration);effects.audioAt=performance.now();return start.apply(this,args);};
  AudioBufferSourceNode.prototype.stop=function(...args){effects.cancels++;return stop.apply(this,args);};
  const voice={lang:'ja-JP',localService:true};
  Object.defineProperty(window,'SpeechSynthesisUtterance',{value:class {constructor(text){this.text=text;}}});
  Object.defineProperty(window,'speechSynthesis',{value:{getVoices:()=>[voice],cancel(){},speak(u){
   effects.spoken.push(u.text);effects.spokenAt.push(performance.now());setTimeout(()=>{u.onstart?.();u.onboundary?.({charIndex:3});u.onend?.();},100);
  }}});
 });
 await page.clock.install();
 await page.goto(pathToFileURL(resolve(__dirname,'index.html')).href);
 const item=name=>page.getByRole('button',{name,exact:true});
 await page.locator('#rhythmStyle').selectOption('five');
 await page.locator('#gameForm [type=submit]').click();
 await item('グー').click();
 const dealt=await page.evaluate(()=>effects.deals);
 assert.deepEqual(dealt,Array.from({length:20},(_,i)=>[Math.floor(i/2)+(i%2===0?10:0),i*24]));
 await item('この並びで覚える').click();
 assert.equal(await page.locator('.grid .card').evaluateAll(els=>els.some(el=>el.getAnimations().length)),false);
 await item('覚えた・序歌へ').click();
 await page.clock.runFor(12300);
 const result=await page.evaluate(()=>effects);
 assert.equal(await page.locator('#cpuScore').textContent(),'1',JSON.stringify({result,status:await page.locator('#compactStatus').textContent(),previous:await page.locator('#previousRead').textContent()}));
 assert.deepEqual(result.hands,['cpu']);
 assert.equal(result.audio.length,1);
 assert.ok(result.audio[0]>.19&&result.audio[0]<.48);
 assert.ok(result.spoken.length>=5);
 assert.ok(result.spokenAt[4]-result.audioAt>=result.audio[0]*1000-25,'next upper verse starts after the MP3');
 assert.equal(result.audioAt,result.handAt);
 assert.ok(result.audioAt-result.spokenAt[2]<2000,'the take starts during the reading window');
 // The mocked voice starts 100 ms after it is queued. The 7 s cadence is from that start.
 assert.ok(Math.abs(result.spokenAt[4]-result.spokenAt[2]-7100)<25,JSON.stringify(result.spokenAt));
 page.on('dialog',dialog=>dialog.accept());
 await page.locator('#returnSetup').click();
 assert.equal(await page.locator('.capture-palm').count(),0);
 assert.equal(await page.locator('#setup').isVisible(),true);
 // The unit test uses a controllable in-flight buffer; here the actual one may already have ended.
 await page.clock.runFor(20000);
 assert.equal((await page.evaluate(()=>effects.audio)).length,1);
});

test('Chromium: all six offline Neural2 cues are present and decode as distinct audio', async t=>{
 const fs=require('node:fs'), crypto=require('node:crypto');
 const manifest=JSON.parse(fs.readFileSync(resolve(__dirname,'assets/cpu-take-voices.json'),'utf8'));
 const html=fs.readFileSync(resolve(__dirname,'index.html'),'utf8');
 const audio=JSON.parse(html.match(/const takeAudio = (\{"assignments":.*?\});/)[1]);
 assert.deepEqual(audio.assignments,{hina:'b-bright',nagi:'d-deep',koharu:'b-warm',aoi:'c-clear',hayate:'d-quick',akari:'c-upbeat'});
 assert.deepEqual(Object.keys(audio.clips),[...Object.keys(manifest.variants),'swipe']);
 assert.equal(new Set(Object.values(audio.clips)).size,7);
 assert.deepEqual(Buffer.from(audio.clips.swipe,'base64'),fs.readFileSync(resolve(__dirname,'assets/take-swipe.wav')));
 for(const [id,asset] of Object.entries(manifest.variants)){
  assert.equal(crypto.createHash('sha256').update(Buffer.from(audio.clips[id],'base64')).digest('hex'),asset.sha256);
 }
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM,headless:true,args:['--no-sandbox']});
 t.after(()=>browser.close());
 const page=await browser.newPage();
 await page.goto(pathToFileURL(resolve(__dirname,'index.html')).href);
 const metrics=await page.evaluate(async clips=>{
  const context=new OfflineAudioContext(1,24000,24000);
  return Promise.all(Object.entries(clips).map(async ([id,base64])=>{
   const bytes=Uint8Array.from(atob(base64),c=>c.charCodeAt(0));
   const audio=await context.decodeAudioData(bytes.buffer);
   const peak=audio.getChannelData(0).reduce((m,s)=>Math.max(m,Math.abs(s)),0);
   return {id,duration:audio.duration,channels:audio.numberOfChannels,peak};
  }));
 },audio.clips);
 assert.ok(metrics.every(x=>x.duration>(x.id==='swipe'?.22:.25)&&x.duration<.48&&x.channels===1&&x.peak>.18&&x.peak<.99),JSON.stringify(metrics));
});

test('Chromium: study and all flashcard display modes pass pronunciation kana to speech synthesis', async t=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM,headless:true,args:['--no-sandbox']});
 t.after(()=>browser.close());
 const page=await browser.newPage({viewport:{width:390,height:844}});
 await page.addInitScript(()=>{
  window.spoken=[];
  const voice={lang:'ja-JP',localService:true};
  Object.defineProperty(window,'SpeechSynthesisUtterance',{value:class {constructor(text){this.text=text;}}});
  Object.defineProperty(window,'speechSynthesis',{value:{getVoices:()=>[voice],cancel(){},speak(u){
   window.spoken.push(u.text);
   u.onend?.();
  }}});
 });
 const utterances=()=>page.evaluate(()=>window.spoken);
 await page.goto(pathToFileURL(resolve(__dirname,'index.html')).href);
 await page.locator('input[name=color][value=green]').check();
 await page.locator('#learnOpen').click();
 await page.locator('#learnPanel select').first().selectOption('kimari');
 await page.getByRole('button',{name:'始める',exact:true}).click();
 await page.getByRole('button',{name:'次の札',exact:true}).click();
 await page.getByRole('button',{name:'決まり字を聞く',exact:true}).click();
 await page.getByRole('button',{name:'上の句を聞く',exact:true}).click();
 await page.getByRole('button',{name:'下の句を聞く',exact:true}).click();
 assert.deepEqual(await utterances(),['ハ','ハナノイロワ ウツリニケリナ イタズラニ','ワガミヨニフル ナガメセシマニ']);
 assert.equal(await page.locator('.learn-kimari').textContent(),'は');
 assert.match(await page.locator('#learnPanel').innerText(),/花の色は/u);

 const flash=pathToFileURL(resolve(__dirname,'../hyakunin-flashcards/index.html')).href;
 for(const flow of ['step','hint','none','full']){
  await page.goto(flash);
  await page.evaluate(flow=>{
   localStorage.setItem('hyakunin-selected-v1','[9,45]');
   localStorage.setItem('hyakunin-settings-v1',JSON.stringify({flow,sound:true}));
  },flow);
  await page.reload();
  await page.locator('#startBtn').click();
  if(flow==='step')await page.locator('#mainBtn').click();
  if(flow!=='full'){
   assert.deepEqual(await utterances(),[]);
   await page.locator('#mainBtn').click();
  }
  assert.deepEqual(await utterances(),['ハナノイロワ、ウツリニケリナ、イタズラニ、ワガミヨニフル、ナガメセシマニ。']);
  assert.match(await page.locator('#kamiBox').innerText(),/花の色は/u);
  await page.locator('#soundBtn').click();
  await page.locator('#mainBtn').click();
  if(flow==='step')await page.locator('#mainBtn').click();
  if(flow!=='full')await page.locator('#mainBtn').click();
  assert.equal((await utterances()).length,1);
 }
 const results=await page.evaluate(()=>{
  window.spoken.length=0;
  soundOn=true;
  for(const poem of POEMS)speakAndAuto(poem);
  return {
   ids:POEMS.map(p=>p.no),
   spoken:window.spoken,
   expected:POEMS.map(p=>HYAKUNIN_PRONUNCIATION[p.no].join(' ').replaceAll(' ','、')+'。'),
  };
 });
 assert.deepEqual(results.ids,Array.from({length:100},(_,i)=>i+1));
 assert.deepEqual(results.spoken,results.expected);
});
