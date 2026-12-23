
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {resolve}=require('node:path');
const {pathToFileURL}=require('node:url');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');

async function enterFirstVerse(t,{tournament=false,motion=false,speed='easy'}={}){
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM,headless:true,args:['--no-sandbox']});
 t.after(()=>browser.close());
 const page=await browser.newPage({viewport:{width:360,height:780},hasTouch:true,isMobile:true,reducedMotion:motion?'no-preference':'reduce'});
 await page.addInitScript(()=>{
  window.randomValue=.36;Math.random=()=>window.randomValue;
  window.playerHands=0;window.cpuHands=0;window.cpuCues=0;window.playerCues=0;window.takeEvents=[];
  const start=AudioBufferSourceNode.prototype.start;
  AudioBufferSourceNode.prototype.start=function(...args){
   const side=this.buffer.duration<.231?'player':'cpu';
   window[side+'Cues']++;
   window.takeEvents.push([side,'cue',performance.now()]);
   return start.apply(this,args);
  };
  const nativeAnimate=Element.prototype.animate;
  Element.prototype.animate=function(...args){
   if(this.classList.contains('capture-palm')){
    window.takeEvents.push([this.dataset.side,'hand',performance.now()]);
    if(this.dataset.side==='player')window.playerHands++;
    if(this.dataset.side==='cpu')window.cpuHands++;
   }
   return nativeAnimate.apply(this,args);
  };
  const utterances=[], voice={lang:'ja-JP',localService:true};
  window.speechFixture={utterances,cancelled:0};
  Object.defineProperty(window,'SpeechSynthesisUtterance',{value:class{constructor(text){this.text=text;}}});
  Object.defineProperty(window,'speechSynthesis',{value:{
   getVoices:()=>[voice],cancel(){window.speechFixture.cancelled++;},speak(u){utterances.push(u);}
  }});
 });
 await page.clock.install();
 await page.clock.pauseAt(new Date(Date.now()+1000));
 await page.goto(process.env.KARUTA_URL||pathToFileURL(resolve(__dirname,'index.html')).href);
 const complete=async(index,event)=>{
  assert.ok(await page.evaluate(({index,event})=>{
   const u=window.speechFixture.utterances[index];
   if(!u)return false;
   if(event==='start'){u.onstart?.();u.onboundary?.({charIndex:99});}
   else if(event==='end')u.onend?.();
   else u.onerror?.();
   return true;
  },{index,event}), 'expected queued utterance '+index);
  await page.clock.runFor(1);
 };
 if(tournament)await page.locator('input[name=mode][value=contest]').check();
 else {
  await page.locator('#hints').check();
  await page.locator('#repeatLower').check();
  await page.locator('#rhythmStyle').selectOption('five');
 }
 await page.locator('input[name=speed][value='+speed+']').check();
 await page.locator('#gameForm [type=submit]').tap();
 await page.getByRole('button',{name:'グー',exact:true}).tap();
 await page.getByRole('button',{name:'この並びで覚える',exact:true}).tap();
 if(tournament){
  await page.clock.runFor(60100);
  await page.getByRole('button',{name:'礼・序歌へ',exact:true}).tap();
 }else await page.getByRole('button',{name:'覚えた・序歌へ',exact:true}).tap();
 await complete(0,'start');
 await complete(0,'end');
 await complete(1,'start');
 await complete(1,'end');
 await page.clock.runFor(4450);
 assert.match(await page.locator('#phase').textContent(),/読み上げ中/);
 const count=()=>page.locator('.grid .card.lifted').count();
 const score=()=>page.locator('#playerScore').textContent();
 const tapSlot=async el=>{
  const r=await el.boundingBox();
  assert.ok(r);
  await page.touchscreen.tap(r.x+r.width/2,r.y+r.height/2);
 };
 return {page,complete,count,score,tapSlot};
}

test('Chromium: a touch lifts during speech, but earns one point only after the final spoken phrase',async t=>{
 const {page,complete,count,score,tapSlot}=await enterFirstVerse(t,{motion:true});
 const cancelCount=await page.evaluate(()=>window.speechFixture.cancelled);
 const first=page.locator('.grid .card[data-slot="10"]');
 await tapSlot(first); // upper phrase is queued, but speech has not started
 assert.equal(await count(),0);
 assert.equal(await score(),'0');
 await complete(2,'start');
 const indicated=page.locator('.grid .card.glow');
 assert.equal(await indicated.getAttribute('data-slot'),'10');
 await tapSlot(indicated);
 assert.equal(await first.evaluate(el=>el.classList.contains('lifted')),true);
 assert.equal(await count(),1);
 assert.equal(await score(),'0');
 assert.equal(await page.evaluate(()=>window.speechFixture.utterances.length),3);
 await complete(2,'end');
 await complete(3,'start');
 await page.clock.runFor(7500);
 assert.equal(await score(),'0');
 assert.equal(await count(),1);
 await complete(3,'end');
 await page.clock.runFor(425);
 await complete(4,'start');
 assert.equal(await score(),'0');
 await complete(4,'end');
 assert.equal(await score(),'1');
 assert.equal(await count(),0);
 assert.equal(await first.getAttribute('aria-hidden'),'true');
 assert.equal(await page.evaluate(()=>window.playerHands),1,'player hand moves only once, at the initial tap');
 const events=await page.evaluate(()=>window.takeEvents);
 assert.deepEqual(events,[['player','hand',events[0][2]],['player','cue',events[0][2]]]);
 assert.equal(await page.evaluate(()=>window.speechFixture.cancelled),cancelCount);
});

test('Chromium: in tournament mode touch opens at actual speech start; an interrupted reading restores the card',async t=>{
 const {page,complete,count,score,tapSlot}=await enterFirstVerse(t,{tournament:true});
 const first=page.locator('.grid .card[data-slot="10"]');
 await tapSlot(first);
 assert.equal(await count(),0);
 await complete(2,'start');
 assert.equal(await page.locator('.grid .card.glow').count(),0);
 await tapSlot(first);
 assert.equal(await count(),1);
 assert.equal(await score(),'0');
 await complete(2,'error');
 assert.match(await page.locator('#compactStatus').textContent(),/止めました/);
 assert.equal(await count(),0);
 assert.equal(await first.getAttribute('aria-hidden'),null);
 assert.equal(await score(),'0');
});



test('Chromium: provisional pickup also works during the lower verse and a later wrong tap restores it',async t=>{
 const {page,complete,count,score,tapSlot}=await enterFirstVerse(t);
 await complete(2,'start');
 await complete(2,'end');
 await complete(3,'start');
 const first=page.locator('.grid .card.glow');
 await tapSlot(first);
 assert.equal(await count(),1);
 assert.equal(await score(),'0');
 await tapSlot(page.locator('.grid .card:not(.glow):not(.empty)').first());
 assert.equal(await count(),0);
 assert.match(await page.locator('#compactStatus').textContent(),/お手付き/);
 assert.equal(await first.getAttribute('aria-hidden'),null);
 assert.equal(await score(),'0');
});
test('Chromium: CPU first moves the card during the upper verse, together with one mixed cue and no duplicate',async t=>{
 const {page,complete,count,score,tapSlot}=await enterFirstVerse(t,{motion:true});
 await complete(2,'start');
 await page.clock.runFor(2570); // deterministic easy CPU at 1900 + .36 * 1600ms
 assert.match(await page.locator('#compactStatus').textContent(),/CPUが正しい/);
 const slot=page.locator('.grid .card.glow');
 assert.equal(await count(),1);
 assert.equal(await slot.getAttribute('aria-label'),'CPUが取った札・判定中');
 assert.deepEqual(await page.evaluate(()=>[window.cpuHands,window.playerHands,window.cpuCues]),[1,0,1]);
 const events=await page.evaluate(()=>window.takeEvents);
 assert.deepEqual(events,[['cpu','hand',events[0][2]],['cpu','cue',events[0][2]]]);
 assert.equal(await page.locator('#cpuScore').textContent(),'0');
 assert.equal(await page.evaluate(()=>window.speechFixture.utterances.length),3,'upper verse is still in progress');
 await tapSlot(slot);
 await page.clock.runFor(20);
 assert.match(await page.locator('#compactStatus').textContent(),/相手が先/);
 assert.equal(await count(),1);
 assert.deepEqual(await page.evaluate(()=>[window.cpuHands,window.playerHands,window.cpuCues]),[1,0,1]);
 await finishPracticeVerse(page,complete);
 assert.equal(await score(),'0');
 assert.equal(await page.locator('#cpuScore').textContent(),'1');
 assert.deepEqual(await page.evaluate(()=>[window.cpuHands,window.playerHands,window.cpuCues]),[1,0,1]);
});

test('Chromium: the real pointerdown time wins even when the CPU callback fires before touchend',async t=>{
 const {page,complete,count,score}=await enterFirstVerse(t,{motion:true});
 await complete(2,'start');
 await page.clock.runFor(2430);
 const slot=page.locator('.grid .card.glow');
 const bounds=await slot.boundingBox();
 const cdp=await page.context().newCDPSession(page);
 const pinpoint={x:Math.round(bounds.x+bounds.width/2),y:Math.round(bounds.y+bounds.height/2)};
 await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[pinpoint]});
 await page.clock.runFor(120);
 assert.match(await page.locator('#compactStatus').textContent(),/CPUが正しい/);
 assert.equal(await page.evaluate(()=>window.cpuHands),0,'no wrong hand while an earlier finger can still tap');
 assert.equal(await count(),0);
 await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
 await page.clock.runFor(20);
 assert.equal(await count(),1);
 assert.equal(await page.evaluate(()=>window.playerHands),1);
 await finishPracticeVerse(page,complete);
 assert.equal(await score(),'1');
 assert.equal(await page.locator('#cpuScore').textContent(),'0');
 assert.deepEqual(await page.evaluate(()=>[window.cpuHands,window.playerHands,window.cpuCues,window.playerCues]),[0,1,0,1]);
});
async function finishPracticeVerse(page,complete){
 await complete(2,'end');await complete(3,'start');await complete(3,'end');
 await page.clock.runFor(426);
 await complete(4,'start');await complete(4,'end');
 await page.clock.runFor(4300);
}

test('Chromium: scrolling out of an earlier touch releases only the CPU preview',async t=>{
 const {page,complete,count,score}=await enterFirstVerse(t,{motion:true});
 await complete(2,'start');
 await page.clock.runFor(2430);
 const bounds=await page.locator('.grid .card.glow').boundingBox();
 const cdp=await page.context().newCDPSession(page);
 const point={x:Math.round(bounds.x+bounds.width/2),y:Math.round(bounds.y+bounds.height/2)};
 await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[point]});
 await page.clock.runFor(120);
 assert.equal(await count(),0);
 await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{...point,y:point.y+24}]});
 await cdp.send('Input.dispatchTouchEvent',{type:'touchCancel',touchPoints:[]});
 await page.clock.runFor(30);
 assert.equal(await count(),1);
 assert.doesNotMatch(await page.locator('#compactStatus').textContent(),/お手付き/);
 assert.deepEqual(await page.evaluate(()=>[window.cpuHands,window.playerHands,window.cpuCues]),[1,0,1]);
 await finishPracticeVerse(page,complete);
 assert.equal(await score(),'0');
 assert.equal(await page.locator('#cpuScore').textContent(),'1');
 assert.deepEqual(await page.evaluate(()=>[window.cpuHands,window.playerHands]),[1,0]);
});

test('Chromium: the first two CPU levels wait until after the repeated lower verse',async t=>{
 for(const [speed,delay] of [['intro',4000],['relaxed',2100]]){
  const {page,complete,count,score}=await enterFirstVerse(t,{motion:true,speed});
  await page.evaluate(()=>{window.randomValue=.05;});
  await complete(2,'start');await page.clock.runFor(6000);await complete(2,'end');
  await complete(3,'start');await complete(3,'end');await page.clock.runFor(425);
  await complete(4,'start');await page.clock.runFor(5000);
  assert.equal(await count(),0);
  assert.deepEqual(await page.evaluate(()=>window.takeEvents),[]);
  await complete(4,'end');
  await page.clock.runFor(delay-20);
  assert.equal(await count(),0,'the grace period is measured from the last lower verse');
  await page.clock.runFor(190);
  assert.equal(await count(),1);
  assert.equal(await score(),'0');
  assert.deepEqual(await page.evaluate(()=>[window.cpuHands,window.cpuCues]),[1,1]);
 }
});

test('Chromium: an interrupted CPU take stops playback and never scores into a restarted match',async t=>{
 const {page,complete,count}=await enterFirstVerse(t,{motion:true});
 await complete(2,'start');
 await page.clock.runFor(2570);
 assert.equal(await count(),1);
 assert.deepEqual(await page.evaluate(()=>[window.cpuHands,window.cpuCues]),[1,1]);
 await complete(2,'error');
 assert.equal(await count(),0);
 assert.equal(await page.locator('#cpuScore').textContent(),'0');
 assert.match(await page.locator('#compactStatus').textContent(),/止めました/);
 page.on('dialog',d=>d.accept());
 await page.locator('#returnSetup').tap();
 await page.locator('#gameForm [type=submit]').tap();
 await page.clock.runFor(12000);
 assert.equal(await page.locator('#cpuScore').textContent(),'0');
 assert.deepEqual(await page.evaluate(()=>[window.cpuHands,window.cpuCues]),[1,1]);
});

test('Chromium: an exact tie stays silent until the winning RPS result, then presents one take',async t=>{
 const {page,complete,tapSlot}=await enterFirstVerse(t,{motion:true});
 await complete(2,'start');
 await page.clock.runFor(2475);
 await tapSlot(page.locator('.grid .card.glow'));
 await finishPracticeVerse(page,complete);
 assert.match(await page.locator('#phase').textContent(),/じゃんけん/);
 assert.equal(await page.locator('#cpuScore').textContent(),'0');
 assert.deepEqual(await page.evaluate(()=>window.takeEvents),[]);
 await page.getByRole('button',{name:'パー',exact:true}).tap();
 await page.clock.runFor(200);
 assert.equal(await page.locator('#rpsPopup').getAttribute('data-result'),'cpu');
 assert.equal(await page.locator('#cpuScore').textContent(),'1');
 const events=await page.evaluate(()=>window.takeEvents);
 assert.deepEqual(events,[['cpu','hand',events[0][2]],['cpu','cue',events[0][2]]]);
 await page.clock.runFor(1400);
 assert.equal(await page.locator('#rpsPopup').isVisible(),false);
 assert.match(await page.locator('#phase').textContent(),/読み上げ中/);
});
