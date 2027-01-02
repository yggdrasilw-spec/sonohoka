import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {resolve,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {chromium} from '../edu-feedback/node_modules/playwright/index.mjs';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const url='https://karuta.test/hyakunin-flashcards/';
const browser=await chromium.launch({headless:true,...(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{})});
const types={html:'text/html',js:'text/javascript',mjs:'text/javascript',jpg:'image/jpeg',mp4:'video/mp4'};
const fixture=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aC1sAAAAASUVORK5CYII=','base64');
async function session(width,height){
 const page=await browser.newPage({viewport:{width,height},isMobile:width<700,hasTouch:width<700});
 const faults={video:false,poster:false};const requests=[];page.on('request',r=>requests.push(r.url()));
 await page.route('**/*',async route=>{
  const u=new URL(route.request().url());let path;
  if(u.hostname==='karuta.test') path=u.pathname.endsWith('/')?u.pathname+'index.html':u.pathname;
  else if(u.pathname.startsWith('/sonohoka/edu-feedback/v1/')) path=u.pathname.slice('/sonohoka'.length);
  else return route.abort();
  if(faults.video&&path.endsWith('/videos/no17.mp4'))return route.abort('failed');
  if(faults.poster&&path.endsWith('/videos/no17.jpg'))return route.fulfill({status:404,body:'Poster missing'});
  if(path.endsWith('/transport.mjs'))return route.fulfill({contentType:'text/javascript',headers:{'access-control-allow-origin':'*'},body:'export async function submit(p){window.attempts??=[];window.attempts.push(p);if(window.attempts.length===1)throw Error("offline")}export async function history(){return {rows:[],cursor:null}}'});
  try{
   const body=await readFile(resolve(root,'.'+path));
   await route.fulfill({body,contentType:types[path.split('.').at(-1)]||'application/octet-stream',headers:{'access-control-allow-origin':'*'}});
  }catch(e){
   if(path.endsWith('.jpg'))await route.fulfill({body:fixture,contentType:'image/png'});
   else await route.fulfill({status:404,body:'Not found'});
  }
 });
 await page.goto(url,{waitUntil:'load'});
 return {page,requests,faults};
}
const state=p=>p.evaluate(()=>({pos:window.__test.pos,phase:window.__test.phase,video:window.__test.videoOpen,detail:document.querySelector('#detailPanel').classList.contains('on'),focus:document.activeElement.id}));
async function tabTo(page,id){
 for(let i=0;i<20;i++){if(await page.evaluate(()=>document.activeElement.id)===id)return;await page.keyboard.press('Tab');}
 throw Error('Tab cannot reach '+id);
}
async function choose17(p,next=18){
 await p.locator('#selectBtn').click();await p.locator('#presetNone').click();await p.getByRole('checkbox',{name:'第17首'}).check();await p.getByRole('checkbox',{name:'第'+next+'首'}).check();await p.locator('#selectScr [data-back]').click();
 await p.locator('#settingsBtn').click();await p.locator('[data-flow="none"]').click();await p.locator('[data-sound="0"]').click();await p.locator('#settingsScr [data-back]').click();await p.locator('#startBtn').click();
}
try{
 for(const [width,height] of [[320,640],[390,844],[1366,768]]){
  const {page,requests}=await session(width,height);
  await choose17(page);
  assert.equal(await page.locator('#poemNo').textContent(),'第 17 首');
  assert.equal(await page.locator('#hintImg').getAttribute('src'),null);
  assert.equal(await page.locator('#videoBtn').isVisible(),false);
  assert.equal(requests.filter(x=>/\.mp4$/.test(x)).length,0);
  await tabTo(page,'detailBtn');await page.keyboard.press('Enter');
  assert.deepEqual(await state(page),{pos:0,phase:0,video:false,detail:true,focus:'detailClose'});
  await page.keyboard.press('Escape');assert.equal((await state(page)).focus,'detailBtn');
  await page.keyboard.press('Space');assert.equal((await state(page)).detail,true);
  await page.locator('#detailClose').click();assert.equal((await state(page)).focus,'detailBtn');
  await tabTo(page,'mainBtn');await page.keyboard.press('Enter');assert.equal((await state(page)).phase,2);
  await tabTo(page,'videoBtn');await page.keyboard.press('Space');
  assert.deepEqual(await state(page),{pos:0,phase:2,video:true,detail:false,focus:'videoClose'});
  await page.locator('#videoPlayBtn').click();await page.waitForFunction(()=>document.querySelector('#poemVideo').readyState>=2,{timeout:10000});
  assert.ok(requests.some(x=>x.endsWith('/videos/no17.mp4')));
  await page.waitForFunction(()=>!document.querySelector('#poemVideo').paused);await page.locator('#videoPlayBtn').click();await page.waitForFunction(()=>document.querySelector('#poemVideo').paused);assert.match(await page.locator('#videoPlayBtn').textContent(),/再生/);
  await page.keyboard.press('Escape');assert.deepEqual(await state(page),{pos:0,phase:2,video:false,detail:false,focus:'videoBtn'});
  await page.keyboard.press('Enter');await page.locator('#videoClose').click();assert.equal((await state(page)).focus,'videoBtn');
  await tabTo(page,'detailBtn');await page.keyboard.press('Space');await tabTo(page,'detailVideoBtn');await page.keyboard.press('Enter');await page.keyboard.press('Escape');
  assert.deepEqual(await state(page),{pos:0,phase:2,video:false,detail:true,focus:'detailVideoBtn'});
  await page.keyboard.press('Escape');assert.equal((await state(page)).focus,'detailBtn');
  const dimensions=await page.evaluate(()=>({width:document.documentElement.scrollWidth,viewport:innerWidth,font:parseFloat(getComputedStyle(document.querySelector('.kuLine')).fontSize),buttons:[...document.querySelectorAll('#cardScr button')].filter(b=>b.getClientRects().length).map(b=>[b.id,b.getBoundingClientRect().height,b.getBoundingClientRect().width])}));
  assert.ok(dimensions.width<=dimensions.viewport+1,JSON.stringify(dimensions));
  if(width<700){assert.ok(dimensions.font>=26);assert.ok(dimensions.buttons.every(([,h,w])=>h>=44&&w>=44),JSON.stringify(dimensions))}
  else assert.equal(dimensions.font,52);
  await page.locator('#homeBtn').click();const feedback=page.getByRole('button',{name:/ご意見/});await feedback.waitFor();
  await feedback.click();const dialog=page.getByRole('dialog');await dialog.waitFor();const input=dialog.getByRole('textbox',{name:/ご意見/});await input.fill('テスト');
  await dialog.getByRole('button',{name:'送信',exact:true}).click();await dialog.getByRole('button',{name:'再試行'}).waitFor();
  assert.equal(await input.inputValue(),'テスト');await dialog.getByRole('button',{name:'再試行'}).click();
  await page.getByText('ご意見を受け付けました。').waitFor();const a=await page.evaluate(()=>window.attempts);assert.equal(a.length,2);assert.equal(a[0].appId,'edu-app-177');assert.equal(a[0].comment,a[1].comment);
  await page.keyboard.press('Escape');
  console.log(width+'px: Tab/Enter/Space, No17 video and return, layout, feedback mock OK');await page.close();
 }
 for(const [width,height] of [[320,640],[390,844],[1366,768]]){
  const {page,requests,faults}=await session(width,height);
  await choose17(page,33);await page.locator('#mainBtn').click();
  assert.equal(await page.locator('#videoBtn').isVisible(),true);assert.deepEqual(await page.evaluate(()=>window.__test.VIDEOS),{4:'no04',17:'no17',33:'no33',87:'no87'});
  assert.equal(requests.filter(x=>/\/videos\/.*\.(mp4|jpg)$/.test(x)).length,0);
  faults.video=true;await page.locator('#videoBtn').click();
  if(width===1366){
   // Use keyboard on the real native video control, not the app's play handler.
   const player=page.locator('#poemVideo'),requested=()=>requests.some(x=>x.endsWith('/videos/no17.mp4'));
   await player.focus();await page.keyboard.press('Space');
   // Chrome's platform-specific native controls may require a pointer rather than
   // Space on the media element itself. Use the actual native play area, never
   // the app handler, and require an intercepted MP4 request in either case.
   await page.waitForTimeout(450);
   if(!requested()){
    await player.hover();const box=await player.boundingBox();
    await player.click({position:{x:24,y:Math.max(10,box.height-24)}});await page.waitForTimeout(450);
   }
   if(!requested()){
    const box=await player.boundingBox();
    await player.click({position:{x:box.width/2,y:box.height/2}});
   }
  }else await page.locator('#videoPlayBtn').click();
  await page.locator('#videoError').waitFor({state:'visible',timeout:12000});
  assert.ok(requests.some(x=>x.endsWith('/videos/no17.mp4')));
  assert.match(await page.locator('#videoError').textContent(),/映像.*ませんでした/);
  assert.match(await page.locator('#videoPlayBtn').textContent(),/もう一度試す/);
  assert.match(await page.locator('#videoTitle').textContent(),/第17首/);
  assert.match(await page.locator('#videoKu').textContent(),/神代も[き聞]かず/);
  assert.equal(await page.locator('#videoMeaning').textContent(),await page.evaluate(()=>window.__test.deck[0].meaning));
  await page.waitForFunction(()=>!document.querySelector('#videoStill').hidden&&document.querySelector('#videoStill').naturalWidth>0);
  assert.ok(await page.locator('#videoClose').isVisible());assert.ok(await page.locator('#videoSpeakBtn').isVisible());
  const bounds=await page.evaluate(()=>({scroll:document.documentElement.scrollWidth,view:innerWidth,meaning:document.querySelector('#videoMeaning').getBoundingClientRect().bottom,controls:document.querySelector('#videoCtrls').getBoundingClientRect().top,close:document.querySelector('#videoClose').getBoundingClientRect().height,controlsBottom:document.querySelector('#videoCtrls').getBoundingClientRect().bottom,stageBottom:document.querySelector('#stage').getBoundingClientRect().bottom}));
  assert.ok(bounds.scroll<=bounds.view+1&&bounds.meaning<=bounds.controls+1,JSON.stringify(bounds));
  if(width<700)assert.ok(bounds.close>=44);else{assert.ok(bounds.controlsBottom<=bounds.stageBottom+1,JSON.stringify(bounds));assert.equal((await state(page)).focus,'videoPlayBtn');}
  faults.video=false;
  await page.locator('#videoPlayBtn').click();await page.waitForFunction(()=>document.querySelector('#poemVideo').readyState>=2&&!document.querySelector('#poemVideo').paused);
  assert.equal(await page.locator('#videoError').isVisible(),false);assert.ok(requests.some(x=>x.includes('/videos/no17.mp4?retry=')));
  await page.locator('#videoClose').click();assert.deepEqual(await state(page),{pos:0,phase:2,video:false,detail:false,focus:'videoBtn'});
  // The play() promise can independently reject, even without a media error.
  await page.locator('#videoBtn').click();
  await page.evaluate(()=>{document.querySelector('#poemVideo').play=()=>Promise.reject(new DOMException('test rejected','NotAllowedError'));});
  await page.locator('#videoPlayBtn').click();await page.locator('#videoError').waitFor({state:'visible'});
  assert.match(await page.locator('#videoErrorTitle').textContent(),/再生できませんでした/);
  await page.keyboard.press('Escape');assert.equal((await state(page)).focus,'videoBtn');
  // Close before a pending play rejects, then open another song. An old event
  // and old promise must not overwrite the new session or the global play state.
  await page.locator('#videoBtn').click();
  await page.evaluate(()=>{window.oldVideo=document.querySelector('#poemVideo');window.oldVideo.play=()=>new Promise((resolve,reject)=>window.rejectOld=reject);});
  await page.locator('#videoPlayBtn').click();await page.locator('#videoClose').click();
  await page.locator('#nextBtn').click();await page.locator('#mainBtn').click();await page.locator('#videoBtn').click();
  await page.evaluate(()=>{window.oldVideo.dispatchEvent(new Event('error'));window.oldVideo.dispatchEvent(new Event('pause'));window.rejectOld(new DOMException('late failure','NotSupportedError'));});
  await page.waitForTimeout(150);assert.match(await page.locator('#videoTitle').textContent(),/第33首/);
  assert.equal(await page.locator('#videoError').isVisible(),false);assert.match(await page.locator('#videoPlayBtn').textContent(),/▶ 再生/);
  await page.keyboard.press('Escape');assert.deepEqual(await state(page),{pos:1,phase:2,video:false,detail:false,focus:'videoBtn'});
  console.log(width+'px: No17 media network failure, explicit retry, poster/meaning fallback, play rejection, stale session and native control protection OK');
  await page.close();
 }
 {
  const {page,faults}=await session(320,640);await choose17(page);
  await page.locator('#mainBtn').click();faults.poster=true;faults.video=true;await page.locator('#videoBtn').click();
  await page.locator('#videoPlayBtn').click();await page.locator('#videoError').waitFor({state:'visible'});
  await page.locator('#videoStillUnavailable').waitFor({state:'visible'});
  assert.equal(await page.locator('#videoStill').isVisible(),false);assert.ok(await page.locator('#videoMeaning').isVisible());
  await page.locator('#videoClose').click();await page.close();console.log('Missing poster: text fallback and card return OK');
 }
 for(const flow of ['none','step','hint','full']){
  const {page,requests}=await session(390,844);
  await page.locator('#selectBtn').click();await page.locator('#presetAll').click();await page.locator('#selectScr [data-back]').click();await page.locator('#settingsBtn').click();await page.locator('[data-flow="'+flow+'"]').click();await page.locator('[data-sound="0"]').click();await page.locator('#settingsScr [data-back]').click();
  const mark=requests.length;
  await page.locator('#startBtn').click();await page.waitForTimeout(300);
  const imgs=()=>requests.slice(mark).filter(x=>/\/images\/\d+\.jpg$/.test(x));
  const first=imgs().length;assert.equal(first,flow==='hint'||flow==='full'?2:0);
  if(flow==='step'){await page.locator('#mainBtn').click();await page.waitForTimeout(300);assert.equal(imgs().length,1)}
  if(flow==='none'){await page.locator('#mainBtn').click();await page.waitForTimeout(300);assert.equal(imgs().length,0);await page.locator('#hintBtn').click();await page.waitForTimeout(300);assert.equal(imgs().length,1)}
  console.log('100 cards '+flow+': initial card image requests '+first+' OK');await page.close();
 }
}finally{await browser.close()}
