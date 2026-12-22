const {test}=require('node:test');
const assert=require('node:assert/strict');
const {resolve}=require('node:path');
const {pathToFileURL}=require('node:url');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const url=process.env.KARUTA_URL||pathToFileURL(resolve(__dirname,'index.html')).href;
const launch=()=>chromium.launch({executablePath:process.env.CHROMIUM,headless:true,args:['--no-sandbox']});
const cards=(page)=>page.locator('#playerGrid .card');
const names=(page)=>cards(page).evaluateAll(els=>els.map(el=>el.getAttribute('aria-label')));
const auto=(page)=>page.getByRole('button',{name:'おまかせで並べる',exact:true});
const confirm=(page)=>page.getByRole('button',{name:'この並びで覚える',exact:true});
async function deal(page,{color='blue',motion=true}={}){
 await page.locator('#gameForm label.'+color).click();
 await page.locator('#silent').check();
 if(!motion){await page.getByText('札の向きと動き',{exact:true}).click();await page.locator('#gentleMotion').uncheck();}
 await page.locator('#gameForm [type=submit]').click();
 await page.getByRole('button',{name:'グー',exact:true}).click();
}
const close=(a,b)=>Math.abs(a-b)<2;
const positions=(page)=>cards(page).evaluateAll(els=>els.map(e=>({x:e.getBoundingClientRect().x,y:e.getBoundingClientRect().y})));
test('Chromium: own-card swap slides from the source, re-targets, then auto-arranges; confirmation/return/next deal stay usable',async t=>{
 const browser=await launch();t.after(()=>browser.close());
 const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true});
 await page.addInitScript(()=>{Math.random=()=>.36;});
 await page.goto(url);await deal(page);
 await page.waitForFunction(()=>!document.querySelector('#playerGrid').getAnimations({subtree:true}).length);
 const starts=await positions(page), original=await names(page);
 // Real touch on first and native keyboard on second; pause the real WAAPI timeline at 0.
 await cards(page).nth(0).tap();
 await page.evaluate(()=>{
   const animations=[];
   const animate=Element.prototype.animate;
   Element.prototype.animate=function(frames,options){
     const animation=animate.call(this,frames,options);
     if(this.dataset.owner==='player'&&options.duration===290){
       animation.pause();animation.currentTime=0;animations.push(animation);
     }
     return animation;
   };
   window.layoutProbe=animations;
 });
 await cards(page).nth(1).press('Enter');
 const zero=await positions(page), swapped=await names(page);
 assert.equal(swapped[0],original[1]);assert.equal(swapped[1],original[0]);
 assert.ok(close(zero[0].x,starts[1].x)&&close(zero[1].x,starts[0].x));
 await page.evaluate(()=>window.layoutProbe.slice(-2).forEach(a=>a.currentTime=115));
 const midway=await positions(page);
 assert.ok(Math.min(starts[0].x,starts[1].x)<midway[0].x&&midway[0].x<Math.max(starts[0].x,starts[1].x));
 assert.ok(Math.abs(midway[0].y-midway[1].y)>5,'opposite paths keep the cards distinguishable');
 await cards(page).nth(3).press('Enter');await cards(page).nth(4).press('Enter');
 const after=await positions(page);
 assert.ok(close(after[0].x,midway[0].x)&&close(after[0].y,midway[0].y),'interrupted motion resumes from its on-screen position');
 await auto(page).click();
 assert.notDeepEqual(await names(page),swapped);
 await page.setViewportSize({width:360,height:720});
 await confirm(page).click();
 await page.getByRole('button',{name:'札の裏を見る',exact:true}).click();
 assert.equal(await page.locator('.card.back').count(),20);
 page.on('dialog',d=>d.accept());
 await page.locator('#returnSetup').click();
 assert.deepEqual(await page.evaluate(()=>window.layoutProbe.map(a=>a.playState)),await page.evaluate(()=>window.layoutProbe.map(()=> 'idle')));
 await deal(page);
 assert.equal((await names(page)).length,10);
 assert.equal(await page.locator('.card.back').count(),0);
});
test('Chromium: all 100 card backs use kana; front stays unchanged; motion is instant with app/OS preferences',async t=>{
 const browser=await launch();t.after(()=>browser.close());
 for(const [i,color] of ['blue','yellow','green','pink','orange'].entries()){
   const page=await browser.newPage({viewport:{width:320,height:700},reducedMotion:i===0?'no-preference':'reduce'});
   try{
     await page.addInitScript(()=>{Math.random=()=>.36;});
     await page.goto(url);await deal(page,{color,motion:i!==0});
     assert.equal(await page.locator('#game').evaluate(el=>el.getAnimations({subtree:true}).filter(a=>a.effect.getTiming().duration>=200).length),0);
     const front=await names(page);
     await cards(page).nth(0).press('Enter'); await cards(page).nth(9).press('Enter');
     assert.equal(await page.locator('#playerGrid').evaluate(el=>el.getAnimations({subtree:true}).filter(a=>a.effect.getTiming().duration>=200).length),0);
     assert.equal((await names(page))[0],front[9]);
     assert.equal(await page.locator('.card.back').count(),0);
     await confirm(page).click();
     await page.getByRole('button',{name:'札の裏を見る',exact:true}).click();
     const backs=await page.locator('.card.back').evaluateAll(els=>els.map(el=>{
       const face=el.firstElementChild, r=el.getBoundingClientRect();
       const range=document.createRange();range.selectNodeContents(face);
       return {name:el.getAttribute('aria-label'),parts:face.children.length,fit:[...range.getClientRects()].every(x=>x.left>=r.left-1&&x.right<=r.right+1&&x.top>=r.top-1&&x.bottom<=r.bottom+1)};
     }));
     assert.equal(backs.length,20);
     for(const b of backs){assert.match(b.name,/^裏：[ぁ-ゖ ]+、[ぁ-ゖ ]+$/u);assert.equal(b.parts,4);assert.ok(b.fit,b.name);}
     if(color==='orange'){
       assert.ok(backs.some(b=>b.name.startsWith('裏：おおことの')));
       assert.ok(backs.some(b=>b.name.startsWith('裏：おおけなく')));
     }
     await page.getByRole('button',{name:'札を表に戻す',exact:true}).click();
     assert.equal((await names(page))[0],front[9]);
   }finally{await page.close();}
 }
});
