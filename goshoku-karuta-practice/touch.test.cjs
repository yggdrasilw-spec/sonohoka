
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {resolve}=require('node:path');
const {pathToFileURL}=require('node:url');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');

test('Chromium touch: one correct tap survives repeat-read reflow; swipe and click echo do not foul',async t=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM,headless:true,args:['--no-sandbox']});
 t.after(()=>browser.close());
 const page=await browser.newPage({viewport:{width:360,height:780},isMobile:true,hasTouch:true,reducedMotion:'reduce'});
 await page.addInitScript(()=>{Math.random=()=>.36;});
 await page.clock.install();
 await page.clock.pauseAt(new Date(Date.now()+1000));
 await page.goto(pathToFileURL(resolve(__dirname,'index.html')).href);
 await page.locator('#silent').check();
 await page.locator('#hints').check();
 await page.locator('#repeatLower').check();
 await page.locator('#rhythmStyle').selectOption('five');
 await page.locator('input[name=speed][value=easy]').check();
 await page.locator('#gameForm [type=submit]').tap();
 await page.getByRole('button',{name:'グー',exact:true}).tap();
 await page.getByRole('button',{name:'この並びで覚える',exact:true}).tap();
 await page.getByRole('button',{name:'覚えた・序歌へ',exact:true}).tap();
 await page.clock.runFor(7110);
 const correct=page.locator('.grid .card.glow');
 const slot=await correct.getAttribute('data-slot');
 const rect=await correct.boundingBox();
 const cdp=await page.context().newCDPSession(page);
 const dispatch=(type,touchPoints=[])=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints});
 const wrong=page.locator('.grid .card:not(.glow):not(.empty)').first();
 const wrongRect=await wrong.boundingBox();
 const start={x:Math.round(wrongRect.x+wrongRect.width/2),y:Math.round(wrongRect.y+wrongRect.height/2)};
 await dispatch('touchStart',[start]);
 await dispatch('touchMove',[{x:start.x+25,y:start.y+6}]);
 await dispatch('touchCancel');
 assert.doesNotMatch(await page.locator('#compactStatus').textContent(),/お手付き/);
 const xy={x:Math.round(rect.x+rect.width/2),y:Math.round(rect.y+rect.height-10)};
 await dispatch('touchStart',[xy]);
 await page.clock.runFor(160); // first lower phrase hides while the finger is still down
 const moved=await correct.boundingBox();
 assert.ok(moved.y+20<rect.y,'the board shifted while the tap was in flight');
 await dispatch('touchEnd');
 assert.match(await page.locator('#compactStatus').textContent(),/正しい札/);
 await correct.tap({force:true}); // another tap on the same card cannot award another point
 await page.clock.runFor(4100);
 const otherRect=await wrong.boundingBox();
 const late={x:Math.round(otherRect.x+otherRect.width/2),y:Math.round(otherRect.y+otherRect.height/2)};
 await dispatch('touchStart',[late]);
 await page.clock.runFor(350); // holding an old card into the next reading is not a new tap
 await dispatch('touchEnd');
 assert.doesNotMatch(await page.locator('#compactStatus').textContent(),/お手付き/);
 assert.equal(await page.locator('#playerScore').textContent(),'1');
 assert.equal(await page.locator('.grid .card[data-slot="'+slot+'"]').getAttribute('aria-hidden'),'true');
});
