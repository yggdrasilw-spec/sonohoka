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
 const requests=[];page.on('request',r=>requests.push(r.url()));
 await page.route('**/*',async route=>{
  const u=new URL(route.request().url());let path;
  if(u.hostname==='karuta.test') path=u.pathname.endsWith('/')?u.pathname+'index.html':u.pathname;
  else if(u.pathname.startsWith('/sonohoka/edu-feedback/v1/')) path=u.pathname.slice('/sonohoka'.length);
  else return route.abort();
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
 return {page,requests};
}
const state=p=>p.evaluate(()=>({pos:window.__test.pos,phase:window.__test.phase,video:window.__test.videoOpen,detail:document.querySelector('#detailPanel').classList.contains('on'),focus:document.activeElement.id}));
async function tabTo(page,id){
 for(let i=0;i<20;i++){if(await page.evaluate(()=>document.activeElement.id)===id)return;await page.keyboard.press('Tab');}
 throw Error('Tab cannot reach '+id);
}
async function choose17(p){
 await p.locator('#selectBtn').click();await p.locator('#presetNone').click();await p.getByRole('checkbox',{name:'第17首'}).check();await p.getByRole('checkbox',{name:'第18首'}).check();await p.locator('#selectScr [data-back]').click();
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
