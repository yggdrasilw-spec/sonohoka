import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {resolve,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {chromium} from '../edu-feedback/node_modules/playwright/index.mjs';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const url='https://music.test/music-flashcards/';
const mime={html:'text/html',css:'text/css',mjs:'text/javascript',js:'text/javascript',woff2:'font/woff2',wav:'audio/wav'};
const browser=await chromium.launch({headless:true,...(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{})});
async function session(bpm,w,h){
 const page=await browser.newPage({viewport:{width:w,height:h},isMobile:w<700,hasTouch:w<700});
 await page.addInitScript(b=>localStorage.setItem('music-fc-settings-v1',JSON.stringify({order:'ordered',bpm:b,sound:false,narration:false,auto:false})),bpm);
 await page.route('**/*',async r=>{
  const u=new URL(r.request().url());let path;
  if(u.hostname==='music.test')path=u.pathname.endsWith('/')?u.pathname+'index.html':u.pathname;
  else if(u.pathname.startsWith('/sonohoka/edu-feedback/v1/'))path=u.pathname.slice('/sonohoka'.length);
  else return r.abort();
  if(path.endsWith('transport.mjs'))return r.fulfill({contentType:'text/javascript',headers:{'access-control-allow-origin':'*'},body:'export async function submit(p){window.attempts??=[];window.attempts.push(p);if(window.attempts.length===1)throw Error("offline")}export async function history(){return {rows:[],cursor:null}}'});
  try{await r.fulfill({body:await readFile(resolve(root,'.'+path)),contentType:mime[path.split('.').at(-1)]||'application/octet-stream',headers:{'access-control-allow-origin':'*'}});}catch{await r.fulfill({status:404,body:'not found'});}
 });
 await page.goto(url);
 await page.evaluate(async()=>{
  const {AudioEngine}=await import('./notation.mjs'),original=AudioEngine.prototype.audioTime,click=AudioEngine.prototype.click;
  window.qaClock=null;window.qaHits=[];
  AudioEngine.prototype.audioTime=function(...a){return window.qaClock??original.apply(this,a)};
  AudioEngine.prototype.click=function(t,accent,side,guide){window.qaHits.push({t,accent,side,guide,clap:this.percussion?.clap.duration,drum:this.percussion?.drum.duration});return click.call(this,t,accent,side,guide)};
 });
 return page;
}
async function setup(p,course,level){
 await p.locator('#homeBtn').click();await p.locator('[data-course="'+course+'"]').click();await p.locator('[data-level="'+level+'"]').click();await p.locator('#start').click();
 if(course==='dual'){await p.keyboard.down('f');await p.keyboard.down('j');await p.locator('#handsStart').click();await p.keyboard.up('f');await p.keyboard.up('j');}
}
async function start(p,bpm){
 await p.evaluate(()=>{window.qaClock=null;window.qaHits=[]});
 await p.locator('#tapStart').click();
 await p.waitForFunction(()=>window.qaHits.filter(x=>x.guide).length===8);
 const hits=await p.evaluate(()=>window.qaHits.filter(x=>x.guide).map(x=>x.t).sort((a,b)=>a-b)),s=60/bpm;
 assert.ok(hits.every((t,i)=>!i||Math.abs(t-hits[i-1]-s)<1e-7));const start=hits[4];
 await p.evaluate(t=>window.qaClock=t,start-2.5*s);
 await p.waitForFunction(()=>document.querySelector('#tapInfo').textContent.includes('カウント 2'));
 return {start,s};
}
async function perform(p,bpm,beats,method='space',right=null,offsets=[]){
 const {start:time,s}=await start(p,bpm);
 const inputs=beats.map((beat,i)=>({at:beat*s+(offsets[i]||0)/1000,side:'L'}));if(right)right.forEach(beat=>inputs.push({at:beat*s,side:'R'}));inputs.sort((a,b)=>a.at-b.at);
 for(const hit of inputs){await p.evaluate(t=>window.qaClock=t,time+hit.at);if(method==='touch')await p.locator('[data-pad="'+hit.side+'"]').tap();else await p.keyboard.press(right?(hit.side==='R'?'j':'f'):'Space');}
 await p.evaluate(t=>window.qaClock=t,time+4*s+.25);await p.waitForFunction(()=>document.querySelector('#tapNext'));
 const hits=await p.evaluate(()=>window.qaHits.filter(x=>!x.guide));assert.equal(hits.length,inputs.length);assert.ok(hits.every(x=>x.clap>.17&&x.clap<.20&&x.drum>.27&&x.drum<.29));
 if(right)assert.ok(hits.some(x=>x.side===0)&&hits.some(x=>x.side===1));
}
try{
 for(const [bpm,w,h,method] of [[100,390,844,'touch'],[120,1366,768,'space'],[80,320,640,'touch']]){
  const p=await session(bpm,w,h);
  await setup(p,'tap',3);
  for(let i=0;i<3;i++){await perform(p,bpm,[],method);await p.locator('#tapNext').click();}
  assert.equal(await p.evaluate(()=>window.musicTeacherState.problem),'r13');
  await perform(p,bpm,[0,.5,1,2,3],method,null,[0,10,0,0,0]);
  assert.match(await p.locator('#tapInfo').textContent(),/もう少し/);
  assert.match(await p.locator('.rhythm-focus').textContent(),/1拍め.*長く・短く/);
  assert.match(await p.locator('.result-lanes').textContent(),/合った 4 \/ 5打/);
  const size=await p.evaluate(()=>[document.documentElement.scrollWidth,innerWidth]);assert.ok(size[0]<=size[1]+1);assert.ok(await p.evaluate(()=>{const a=document.querySelector('.rhythm-focus').getBoundingClientRect(),b=document.querySelector('#tapRetrySlow').getBoundingClientRect();return a.top>=-1&&b.bottom<=innerHeight+1}),'focused comparison and retry should be visible');
  await p.locator('#tapRetry').click();await perform(p,bpm,[0,.75,1,2,3],method,null,[35,13,42,25,39]);assert.match(await p.locator('#tapInfo').textContent(),/リズムが合ったね/);
  await p.locator('#tapRetry').click();await perform(p,bpm,[0,.5,1,2,3],method);assert.match(await p.locator('#tapInfo').textContent(),/もう少し/);await p.locator('#tapRetrySlow').click();assert.match(await p.locator('.tap-tempo').textContent(),/80 BPM/);
  await perform(p,80,[0,.75,1,2,3],method,null,[35,13,42,25,39]);
  assert.match(await p.locator('#tapInfo').textContent(),/リズムが合ったね/);
  assert.equal(await p.locator('.rhythm-focus').count(),0);
  await p.locator('#tapNext').click();assert.match(await p.locator('.answer').textContent(),/1\s*\/\s*4/);
  await setup(p,'tap',2);assert.equal(await p.evaluate(()=>window.musicTeacherState.problem),'r5');assert.match(await p.locator('.tap-tempo').textContent(),new RegExp(bpm+' BPM'));
  await perform(p,bpm,[0,.5,1,2,3],method);assert.match(await p.locator('#tapInfo').textContent(),/リズムが合ったね/);
  await p.locator('#settingsBtn').click();await p.locator('#bpm').selectOption('60');await p.locator('#settings button.primary').click();assert.match(await p.locator('.tap-tempo').textContent(),/60 BPM/);await p.locator('#tapRetry').click();await perform(p,60,[0,.5,1,2,3],method);assert.match(await p.locator('#tapInfo').textContent(),/リズムが合ったね/);
  await p.locator('#settingsBtn').click();await p.locator('#bpm').selectOption(String(bpm));await p.locator('#settings button.primary').click();
  await setup(p,'dual',2);await perform(p,bpm,[0,1,2,3],'keys',[0,.5,1,2,3]);assert.match(await p.locator('#tapInfo').textContent(),/リズムが合ったね/);
  console.log(bpm+' BPM '+w+'px: r13 equal rejected, slower retry accepted, normal eighth accepted, F/J dual, count-in and real percussion buffers OK');
  await p.close();
 }
}finally{await browser.close()}
