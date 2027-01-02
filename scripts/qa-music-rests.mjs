import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {resolve,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {chromium} from '../edu-feedback/node_modules/playwright/index.mjs';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const url='https://music.test/music-flashcards/';
const mime={html:'text/html',css:'text/css',mjs:'text/javascript',js:'text/javascript',woff2:'font/woff2',wav:'audio/wav'};
const browser=await chromium.launch({headless:true,...(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{})});
const expected={'sixteenth-rest':.1875,'eighth-rest':.375,'quarter-rest':.75,'dotted-quarter-rest':1.125,'half-rest':1.5,'whole-rest':3};
try{
 for(const [w,h] of [[320,640],[390,844],[1366,768]]){
  const page=await browser.newPage({viewport:{width:w,height:h},isMobile:w<700,hasTouch:w<700});
  await page.addInitScript(()=>localStorage.setItem('music-fc-settings-v1',JSON.stringify({order:'ordered',bpm:80,sound:false,narration:false,auto:false})));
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
   const {AudioEngine}=await import('./notation.mjs');
   const dur=AudioEngine.prototype.duration,tone=AudioEngine.prototype.tone,stop=AudioEngine.prototype.stop;
   AudioEngine.prototype.duration=async function(...a){const result=await dur.apply(this,a);window.lastPlan=result;window.musicRestEngine=this;return result};
   AudioEngine.prototype.tone=function(m,t,d,...args){window.tones??=[];window.tones.push({m,t,d});return tone.call(this,m,t,d,...args)};
   AudioEngine.prototype.stop=function(){stop.call(this);window.nodeCount=this.nodes.size};
  });
  await page.locator('[data-course=duration]').click();await page.locator('#start').click();
  const seen=new Set();
  while(await page.locator('#reveal').isVisible()){
   const id=await page.evaluate(()=>window.musicTeacherState.problem);
   await page.locator('#reveal').click();
   if(id in expected){
    seen.add(id);assert.ok(await page.locator('#restDemo').isVisible());
    const sizes=await page.evaluate(()=>[document.documentElement.scrollWidth,innerWidth,document.querySelector('#restStop').getBoundingClientRect().height]);
    assert.ok(sizes[0]<=sizes[1]+1&&sizes[2]>=44,JSON.stringify(sizes));
    if(id==='whole-rest')assert.match(await page.locator('.answer-detail').textContent(),/4分の4拍子/);
    for(const compare of [false,true]){
     await page.evaluate(()=>{window.lastPlan=null;window.tones=[];window.phases=[];window.observer?.disconnect();const el=document.querySelector('#restDemo');window.observer=new MutationObserver(()=>window.phases.push(el.dataset.phase));window.observer.observe(el,{attributes:true,attributeFilter:['data-phase']});});
     await page.locator(compare?'#compare':'#play').click();
     const visible=await page.evaluate(()=>{const a=document.querySelector('.rest-phase').getBoundingClientRect(),b=document.querySelector('.rest-track').getBoundingClientRect();return a.top>=0&&b.bottom<=innerHeight+1;});assert.ok(visible,id+' timeline is offscreen');
     await page.waitForFunction(()=>document.querySelector('#restDemo')?.dataset.phase==='done',null,{timeout:10000});
     const data=await page.evaluate(()=>({plan:window.lastPlan,tones:window.tones,phases:window.phases,fill:document.querySelector('.rest-fill').style.width}));
     assert.ok(Math.abs(data.plan.next-data.plan.start-expected[id])<1e-8,id);assert.equal(data.tones.length,2,id);
     assert.ok(Math.abs(data.tones[1].t-data.plan.next)<1e-8);
     assert.ok(data.phases.includes('rest')&&data.phases.includes('next'),JSON.stringify(data.phases));
     assert.equal(data.fill,'100%');
    }
    if(expected[id]>=.75){
    await page.locator('#play').click();await page.waitForFunction(()=>document.querySelector('#restDemo')?.dataset.phase==='rest');
    await page.locator('#restStop').click();assert.equal(await page.locator('#restDemo').getAttribute('data-phase'),'idle');
    assert.equal(await page.evaluate(()=>window.musicRestEngine.nodes.size),0);
    await page.locator('#play').click();await page.waitForFunction(()=>document.querySelector('#restDemo')?.dataset.phase==='rest');
    await page.locator('#next').click();assert.equal(await page.locator('#restDemo').count(),0);assert.equal(await page.evaluate(()=>window.musicRestEngine.nodes.size),0);
    }else await page.locator('#next').click();
   }else{await page.locator('#next').click();}
  }
  assert.deepEqual([...seen].sort(),Object.keys(expected).sort());
  const feedback=page.getByRole('button',{name:/先生向け.*ご意見/});await feedback.click();const dialog=page.getByRole('dialog');await dialog.waitFor();await dialog.getByRole('textbox',{name:/ご意見/}).fill('テスト');await dialog.getByRole('button',{name:'送信',exact:true}).click();await dialog.getByRole('button',{name:'再試行'}).waitFor();await dialog.getByRole('button',{name:'再試行'}).click();await page.getByText('ご意見を受け付けました。').waitFor();
  assert.equal(await page.evaluate(()=>window.attempts[0].appId),'edu-app-198');await page.keyboard.press('Escape');
  console.log(w+'px: six rests, actual timing and visible markers, compare, stop/navigation, feedback retry OK');
  await page.close();
 }
}finally{await browser.close()}
