const {test}=require('node:test');
const assert=require('node:assert/strict');
const {resolve}=require('node:path');
const {pathToFileURL}=require('node:url');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const url=pathToFileURL(resolve(__dirname,'index.html')).href;
const setupBrowser=()=>chromium.launch({executablePath:process.env.CHROMIUM,headless:true,args:['--no-sandbox']});

test('Chromium: initial RPS exposes both hands, announces result, varies sound and never blocks controls',async t=>{
 const browser=await setupBrowser();t.after(()=>browser.close());
 const page=await browser.newPage({viewport:{width:360,height:780},isMobile:true,hasTouch:true});
 await page.addInitScript(()=>{
  Math.random=()=>.36;window.chimes=[];
  const start=OscillatorNode.prototype.start;
  OscillatorNode.prototype.start=function(...args){chimes.push(this.frequency.value);return start.apply(this,args);};
  Object.defineProperty(window,'SpeechSynthesisUtterance',{value:class {}});
  Object.defineProperty(window,'speechSynthesis',{value:{getVoices:()=>[{lang:'ja-JP',localService:true}],cancel(){}}});
 });
 await page.goto(url);
 const hand=(name)=>page.getByRole('button',{name,exact:true});
 await page.locator('#gameForm [type=submit]').tap();
 await hand('チョキ').tap();
 assert.equal(await page.locator('#rpsPlayerName').textContent(),'チョキ');
 assert.equal(await page.locator('#rpsCpuName').textContent(),'チョキ');
 assert.equal(await page.locator('#rpsPopup').getAttribute('data-result'),'tie');
 assert.match(await page.locator('#rpsAnnounce').textContent(),/あいこ/);
 await hand('グー').tap();
 assert.equal(await page.locator('#rpsPlayerName').textContent(),'グー');
 assert.equal(await page.locator('#rpsPopup').getAttribute('data-result'),'player');
 assert.equal(await page.locator('#rpsPopup').evaluate(e=>getComputedStyle(e).pointerEvents),'none');
 assert.equal((await page.evaluate(()=>chimes)).length,2);
 await hand('この並びで覚える').tap();
 await page.waitForFunction(()=>document.querySelector('#rpsPopup').hidden);
 page.on('dialog',d=>d.accept());
 await page.locator('#returnSetup').tap();
 await page.locator('#silent').check();
 await page.locator('#gameForm [type=submit]').tap();
 await hand('パー').press('Enter');
 assert.equal(await page.locator('#rpsPopup').getAttribute('data-result'),'cpu');
 assert.match(await page.locator('#rpsResult').textContent(),/CPUの かち/);
 assert.equal((await page.evaluate(()=>chimes)).length,2,'text-only should not play a chime');
 await page.locator('#returnSetup').tap();
 assert.equal(await page.locator('#rpsPopup').isVisible(),false);
});

test('Chromium: dispute RPS shows tie then winner and awards the original card once',async t=>{
 const browser=await setupBrowser();t.after(()=>browser.close());
 const page=await browser.newPage({viewport:{width:390,height:844},reducedMotion:'reduce'});
 await page.addInitScript(()=>{Math.random=()=>.36;});
 await page.clock.install();
 await page.clock.pauseAt(new Date(Date.now()+1000));
 await page.goto(url);
 await page.locator('#silent').check();await page.locator('#hints').check();
 await page.locator('#rhythmStyle').selectOption('five');await page.locator('input[name=speed][value=easy]').check();
 const button=(name)=>page.getByRole('button',{name,exact:true});
 await page.locator('#gameForm [type=submit]').click();
 await button('グー').press('Enter');
 await button('この並びで覚える').click();
 await button('覚えた・序歌へ').click();
 await page.clock.runFor(8146);
 assert.match(await page.locator('#compactStatus').textContent(),/CPUが正しい/);
 await page.locator('.card.glow').press('Enter');
 await page.clock.runFor(3274);
 assert.match(await page.locator('#phase').textContent(),/じゃんけん/);
 assert.equal(await page.locator('#playerScore').textContent(),'0');
 await button('チョキ').press('Enter');
 assert.equal(await page.locator('#rpsPopup').getAttribute('data-result'),'tie');
 await button('グー').press('Enter');
 assert.equal(await page.locator('#rpsPopup').getAttribute('data-result'),'player');
 assert.equal(await page.locator('#playerScore').textContent(),'1');
 assert.doesNotMatch(await page.locator('#phase').textContent(),/じゃんけん/);
});

test('Chromium: centered, legible and interactive at 320px, 360px and Chromebook width',async t=>{
 const browser=await setupBrowser();t.after(()=>browser.close());
 for(const [width,height] of [[320,640],[360,780],[1366,768]]){
  const page=await browser.newPage({viewport:{width,height},isMobile:width<600,hasTouch:width<600,reducedMotion:'reduce'});
  await page.addInitScript(()=>{Math.random=()=>.36;});
  await page.goto(process.env.KARUTA_URL||url);
  assert.deepEqual(await page.locator('#opponents input:visible').evaluateAll(list=>list.map(e=>e.value)),
   ['intro','relaxed','easy','normal','hard','expert']);
  await page.locator('[name=speed][value=intro]').check();
  await page.locator('[name=mode][value=contest]').check();
  assert.deepEqual(await page.locator('#opponents input:visible').evaluateAll(list=>list.map(e=>e.value)),['easy','normal','hard']);
  assert.equal(await page.locator('[name=speed]:checked').inputValue(),'easy');
  await page.locator('[name=mode][value=practice]').check();
  await page.locator('#silent').check();
  await page.locator('#gameForm [type=submit]').press('Enter');
  const rock=page.getByRole('button',{name:'グー',exact:true});
  if(width<600)await rock.tap();else await rock.press('Enter');
  const popup=page.locator('#rpsPopup');
  const bounds=await popup.boundingBox();
  assert.ok(bounds.width>=width-36||bounds.width>=360);
  assert.ok(Math.abs(bounds.x+bounds.width/2-width/2)<2);
  assert.ok(Math.abs(bounds.y+bounds.height/2-height/2)<2);
  assert.ok(await page.locator('#rpsResult').evaluate(e=>parseFloat(getComputedStyle(e).fontSize)>=18));
  assert.equal(await page.locator('#rpsPlayerName').textContent(),'グー');
  assert.equal(await page.locator('#rpsCpuName').textContent(),'チョキ');
  const next=page.getByRole('button',{name:'この並びで覚える',exact:true});
  if(width<600)await next.tap();else await next.press('Enter');
  assert.match(await page.locator('#phase').textContent(),/札を覚える/);
  await page.close();
 }
});
