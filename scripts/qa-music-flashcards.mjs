import {createServer} from 'node:http';
import {readFile,writeFile,mkdtemp,rm} from 'node:fs/promises';
import {spawn} from 'node:child_process';
import {tmpdir} from 'node:os';
import {resolve,join,extname,sep} from 'node:path';
import assert from 'node:assert/strict';
const root=resolve(import.meta.dirname,'..'),tmp=await mkdtemp(join(tmpdir(),'music-flashcards-qa-')),profile=join(tmp,'chrome');
const chrome=process.env.EDU_CHROME||'C:/Program Files/Google/Chrome/Application/chrome.exe';
const mime={'.html':'text/html; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.woff2':'font/woff2','.png':'image/png'};
const loader='https://yggdrasilw-spec.github.io/sonohoka/edu-feedback/v1/feedback.mjs';
const transport="export async function submit(payload){window.musicQAAttempts??=[];window.musicQAAttempts.push(payload);if(window.musicQAAttempts.length===1)throw Error('mock offline');} export async function history(){return {rows:[],cursor:null}}";
const server=createServer(async(req,res)=>{try{
 let path=decodeURIComponent(new URL(req.url,'http://localhost').pathname);if(path.endsWith('/'))path+='index.html';const local=resolve(root,'.'+path);assert(local.startsWith(root+sep));
 if(path==='/edu-feedback/v1/transport.mjs'){res.writeHead(200,{'content-type':'text/javascript; charset=utf-8'}).end(transport);return;}
 if(path==='/favicon.ico'){res.writeHead(204).end();return;}
 let bytes=await readFile(local);if(extname(local)==='.html')bytes=Buffer.from(bytes.toString('utf8').replaceAll(loader,'/edu-feedback/v1/feedback.mjs'));
 res.writeHead(200,{'content-type':mime[extname(local)]||'application/octet-stream'}).end(bytes);
 }catch{res.writeHead(404).end();}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const publicMode=process.argv.includes('--public');const url=publicMode?'https://yggdrasilw-spec.github.io/sonohoka/music-flashcards/':'http://127.0.0.1:'+server.address().port+'/music-flashcards/';
const child=spawn(chrome,['--headless=new','--disable-gpu','--disable-background-networking','--no-first-run','--no-default-browser-check','--remote-debugging-port=0','--user-data-dir='+profile,'about:blank'],{windowsHide:true,stdio:'ignore'});
let socket;const sleep=ms=>new Promise(r=>setTimeout(r,ms));let id=0;const pending=new Map(),errors=[];
try{
 let info;for(let i=0;i<80;i++){try{info=(await readFile(join(profile,'DevToolsActivePort'),'utf8')).split(/\r?\n/);break;}catch{await sleep(125);}}assert(info,'DevTools startup');
 const pages=await (await fetch('http://127.0.0.1:'+info[0]+'/json/list')).json();socket=new WebSocket(pages.find(x=>x.type==='page').webSocketDebuggerUrl);
 await new Promise((r,j)=>{socket.addEventListener('open',r,{once:true});socket.addEventListener('error',j,{once:true});});
 socket.addEventListener('message',e=>{const m=JSON.parse(e.data);if(m.id){const p=pending.get(m.id);if(p){pending.delete(m.id);m.error?p.reject(Error(m.error.message)):p.resolve(m.result);}}else if(m.method==='Runtime.exceptionThrown')errors.push(m.params.exceptionDetails.text+': '+m.params.exceptionDetails.exception?.description);});
 const c=(method,params={})=>new Promise((resolve,reject)=>{let i=++id;pending.set(i,{resolve,reject});socket.send(JSON.stringify({id:i,method,params}));});
 await c('Runtime.enable');await c('Page.enable');
 await c('Page.addScriptToEvaluateOnNewDocument',{source:`window.musicQASpeech=[];window.musicQACancels=0;window.musicQASpeechDelay=25;window.musicQASpeaking=false;window.musicQAVoices=[{lang:'ja-JP',localService:true,name:'QA Japanese'}];window.musicQAErrorOnce=null;class MockU{constructor(text){this.text=text;}}let active=null,timer=0;Object.defineProperty(window,'SpeechSynthesisUtterance',{value:MockU,configurable:true});Object.defineProperty(window,'speechSynthesis',{configurable:true,value:{getVoices:()=>window.musicQAVoices,speak(u){active=u;window.musicQASpeech.push({text:u.text,lang:u.lang,voice:u.voice?.lang});if(window.musicQAErrorOnce){const error=window.musicQAErrorOnce;window.musicQAErrorOnce=null;active=null;queueMicrotask(()=>u.onerror?.({error}));return;}window.musicQASpeaking=true;timer=setTimeout(()=>{if(active!==u)return;active=null;window.musicQASpeaking=false;u.onend?.();},window.musicQASpeechDelay);},cancel(){clearTimeout(timer);active=null;window.musicQASpeaking=false;window.musicQACancels++;}}});`});

 const ev=async expression=>{const r=await c('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true,userGesture:true});if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||r.exceptionDetails.text);return r.result.value;};
 const wait=async exp=>{for(let i=0;i<80;i++){if(await ev(exp))return;await sleep(125);}throw Error('Timeout: '+exp+'; '+errors.join(';'));};
 const click=async selector=>{const rect=await ev("(()=>{const e=document.querySelector("+JSON.stringify(selector)+");if(!e)return null;e.scrollIntoView({block:'center'});let r=e.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}})()");assert(rect,selector);for(const type of ['mousePressed','mouseReleased'])await c('Input.dispatchMouseEvent',{type,x:rect.x,y:rect.y,button:'left',clickCount:1});};
 const overflow=async()=>assert(await ev('document.documentElement.scrollWidth <= innerWidth+1'),'horizontal overflow');
 const set=async (w,h)=>{await c('Emulation.setDeviceMetricsOverride',{width:w,height:h,deviceScaleFactor:1,mobile:false});await c('Page.navigate',{url});await wait("document.querySelectorAll('[data-course]').length===10");await ev('document.fonts.ready.then(()=>true)');await overflow();};
 const snap=async name=>{const r=await c('Page.captureScreenshot',{format:'png'});await writeFile(join(tmp,name),Buffer.from(r.data,'base64'));};
 await set(1366,768);await snap('home.png');
 for(const [w,h] of [[1366,768],[390,844],[320,640]]){
  await set(w,h);await click('[data-course=treble]');await click('#start');await wait("document.querySelector('#reveal')");await overflow();await snap('pitch-'+w+'.png');await click('#reveal');await wait("document.querySelector('.keyboard')");await overflow();assert(await ev('document.querySelector(".key.active")!==null'));await click('#play');await click('#next');await wait("document.querySelector('#reveal')");await click('#homeBtn');
  for(const course of ['bass','duration','theory']){await click('[data-course='+course+']');await click('#start');await wait("document.querySelector('#reveal')");await click('#reveal');await overflow();await click('#homeBtn');}
  for(const course of ['treble','bass','mixed','duration','theory']){
   await click('[data-course='+course+']');await overflow();await click('#startQuiz');await wait("document.querySelector('[data-choice]')");await overflow();
   assert(await ev("window.eduTeacherContext().step==='q-1-question-quiz'"));
   if(['treble','bass','mixed'].includes(course))assert.equal(await ev("document.querySelectorAll('[data-choice]').length"),3);
   await click('[data-choice]');await wait("document.querySelector('.answer')");await overflow();assert(await ev("window.eduTeacherContext().step==='q-1-answer-quiz'"));
   await click('#next');await click('#homeBtn');
  }
  await click('[data-course=listen]');await click('#start');await wait("document.querySelector('[data-rplay]')");await click('[data-rplay]');await wait("!document.querySelector('.card[aria-busy=true]')");await click('[data-ranswer]');await wait("!document.querySelector('#listenNext').hidden");await overflow();await click('#homeBtn');
  await click('[data-course=melody]');await click('#start');await wait("document.querySelectorAll('[data-melody-choice]').length===2");await overflow();await snap('melody-'+w+'.png');await click('#melodyPlay');await wait("!document.querySelector('.card[aria-busy=true]')");await click('[data-melody-choice]');await wait("!document.querySelector('#melodyCompare').hidden");await click('#playB');await click('#melodyNext');await wait("document.querySelectorAll('[data-melody-choice]').length===2");await click('#homeBtn'); await click('[data-course=tap]');await click('#start');await wait("document.querySelector('#tapStart')");await overflow();await snap('tap-'+w+'.png');await click('#demo');await click('#homeBtn');
  await click('[data-course=scores]');await click('[data-score=mushi1910]');await wait("document.querySelector('#scorePlay')");await click('#scorePlay');await overflow();await snap('score-'+w+'.png');await click('#homeBtn');
 }
 await set(390,844);await click('[data-course=treble]');await click('#startQuiz');await wait("document.querySelector('[data-choice]')");
 const first=await ev("window.eduTeacherContext().problem");const firstName=first.includes('-C')?'ド':first.includes('-D')?'レ':'ミ';
 await ev("Array.from(document.querySelectorAll('[data-choice]')).find(x=>x.dataset.choice!=="+JSON.stringify(firstName)+").click()");
 await wait("document.querySelector('.chosen-answer')");assert(await ev("document.querySelector('.answer').textContent==="+JSON.stringify(firstName)));await click('#next');
 while(await ev("!!document.querySelector('[data-choice]')")){const id=await ev("window.eduTeacherContext().problem"), name=id.includes('-C')?'ド':id.includes('-D')?'レ':'ミ';await ev("Array.from(document.querySelectorAll('[data-choice]')).find(x=>x.dataset.choice==="+JSON.stringify(name)+").click()");await wait("document.querySelector('.feedback.good')");await click('#next');}
 await wait("document.querySelector('#weak')");assert.equal(await ev("document.querySelector('.answer').textContent"),'2 / 3');await click('#weak');await wait("document.querySelector('[data-choice]')");assert.equal(await ev("document.querySelectorAll('[data-choice]').length"),3);assert.equal(await ev("window.eduTeacherContext().problem"),first);await click('#homeBtn');
 await click('[data-course=treble]');await ev("document.querySelector('#pitchNaming').value='relative';document.querySelector('#pitchNaming').dispatchEvent(new Event('change'));document.querySelector('#scaleKey').value='G';document.querySelector('#scaleKey').dispatchEvent(new Event('change'))");await click('#start');await wait("document.querySelector('.prompt').textContent.includes('ト長調')");await click('#reveal');await overflow();await click('#homeBtn');await click('[data-course=treble]');await ev("document.querySelector('#pitchNaming').value='fixed';document.querySelector('#pitchNaming').dispatchEvent(new Event('change'))");await click('#homeBtn');
 await click('[data-course=tap]');await click('#start');await click('#tapStart');await sleep(7000);await wait('document.querySelector("#tapNext")');assert(await ev("document.querySelector('#tapInfo').textContent.includes('くらべよう')"));await click('#tapRetry');await click('#homeBtn');
 await click('[data-course=listen]');await ev("document.querySelector('#listenDirection').value='sound'");await click('#start');await click('#listenModel');await wait("!document.querySelector('.card[aria-busy=true]')");await click('[data-ranswer]');await wait("!document.querySelector('#listenNext').hidden");await click('#homeBtn');
 await click('[data-course=theory]');await ev("document.querySelector('#publisher').value='kyoiku';document.querySelector('#publisher').dispatchEvent(new Event('change'));document.querySelector('#grade').value='5';document.querySelector('#grade').dispatchEvent(new Event('change'));document.querySelector('#knowledgeMode').value='meaning';document.querySelector('#knowledgeMode').dispatchEvent(new Event('change'))");await click('#startQuiz');await wait("document.querySelector('[data-choice]')");assert(await ev("document.querySelector('.prompt').textContent.includes('意味')"));await click('[data-choice]');await wait("document.querySelector('.answer')");await overflow();await click('#homeBtn');
 await click('[data-course=dual]');await click('#start');await wait("document.querySelector('#handsStart')");assert(await ev('document.querySelector("#handsStart").disabled'));
 await c('Input.dispatchKeyEvent',{type:'keyDown',key:'f',code:'KeyF',windowsVirtualKeyCode:70});await c('Input.dispatchKeyEvent',{type:'keyDown',key:'j',code:'KeyJ',windowsVirtualKeyCode:74});await wait("!document.querySelector('#handsStart').disabled");await click('#handsStart');await wait("document.querySelector('#tapStart')");await c('Input.dispatchKeyEvent',{type:'keyUp',key:'f',code:'KeyF',windowsVirtualKeyCode:70});await c('Input.dispatchKeyEvent',{type:'keyUp',key:'j',code:'KeyJ',windowsVirtualKeyCode:74});await overflow();await click('#homeBtn');

 // Fail the real listening handler's audio startup, then verify an ungraded retry.
 await set(390,844);
 // Japanese text is actually passed to the speech channel, not to musical note playback.
 await ev("window.musicQAVoices=[{lang:'en-US'}]");await click('[data-course=treble]');await click('#startQuiz');await wait("window.musicQASpeech.length>=1");
 assert(await ev("window.musicQASpeech.at(-1).lang==='ja-JP'&&!window.musicQASpeech.at(-1).voice&&window.musicQASpeech.at(-1).text.includes('この音は？')"));await wait("!window.musicQASpeaking");await ev("window.musicQAVoices=[{lang:'ja_JP',localService:true}];window.musicQAErrorOnce='voice-unavailable'");await click('#readJapanese');await wait("window.musicQASpeech.length>=3&&window.musicQASpeech.at(-1).voice==='ja_JP'");await wait("!window.musicQASpeaking");assert(await ev("!document.querySelector('.narration-control [data-speech-error]')"));await click('[data-choice]');
 await wait("window.musicQASpeech.length>=4");assert(await ev("window.musicQASpeech.at(-1).text.includes('高さ')"));
 await ev("window.musicQASpeechDelay=3000");await click('#readJapanese');await wait("window.musicQASpeaking");await click('#play');await wait("!window.musicQASpeaking");await click('#homeBtn');await ev("window.musicQASpeechDelay=25");
 // Two decoded, genuinely different small recorded percussion buffers are used.
 await ev("import(new URL('./notation.mjs',location.href).href).then(m=>{window.musicQAOriginalPlay=m.AudioEngine.prototype.playPattern;window.musicQAAudio=m.AudioEngine.prototype;const original=m.AudioEngine.prototype.click;m.AudioEngine.prototype.click=function(t,a,side,guide){window.musicQAHits??=[];window.musicQAHits.push({side,guide,kind:this.hitSound,clap:this.percussion?.clap.duration,drum:this.percussion?.drum.duration});return original.call(this,t,a,side,guide);};})");
 await click('[data-course=tap]');await click('#start');await click('#demo');await wait("window.musicQAHits?.length>0");assert(await ev("window.musicQAHits[0].clap>.17&&window.musicQAHits[0].clap<.20&&window.musicQAHits[0].drum>.27&&window.musicQAHits[0].drum<.29"));await click('#homeBtn');
 await click('#settingsBtn');await ev("document.querySelector('#hitSound').value='drum';document.querySelector('#hitSound').dispatchEvent(new Event('change'))");await click('#settings button.primary');
 await click('[data-course=tap]');await click('#start');await click('#demo');await wait("window.musicQAHits.at(-1).kind==='drum'");await click('#homeBtn');
 await click('#settingsBtn');await ev("document.querySelector('#hitSound').value='clap';document.querySelector('#hitSound').dispatchEvent(new Event('change'))");await click('#settings button.primary');

 for(const mode of ['melody','score','sound']){
  await click('[data-course='+(mode==='melody'?'melody':'listen')+']');
  if(mode!=='melody')await ev("document.querySelector('#listenDirection').value="+JSON.stringify(mode));
  await click('#start');const play=mode==='melody'?'#melodyPlay':mode==='sound'?'#listenModel':'[data-rplay]',answer=mode==='melody'?'[data-melody-choice]':'[data-ranswer]',next=mode==='melody'?'#melodyCompare':'#listenNext';
  await ev("window.musicQAAudio.playPattern=async()=>{throw new Error('controlled audio failure')}");
  await click(play);await wait("document.querySelector('#feedback').textContent.includes('再生できませんでした')");
  await click(answer);assert(await ev("document.querySelector("+JSON.stringify(next)+").hidden"));assert(await ev("!document.querySelector("+JSON.stringify(answer)+").disabled"));
  await ev("window.musicQAAudio.playPattern=window.musicQAOriginalPlay");await click(play);await wait("!document.querySelector('.card[aria-busy=true]')");await click(answer);await wait("!document.querySelector("+JSON.stringify(next)+").hidden");await click('#homeBtn');
 }
 // Complete both listening directions, verify result remains until explicit navigation.
 for(const [w,h,mode] of [[1366,768,'score'],[320,640,'sound']]){
  await set(w,h);await click('[data-course=listen]');await ev("document.querySelector('#listenDirection').value="+JSON.stringify(mode));await click('#start');
  let n=0;while(await ev("!!document.querySelector('[data-ranswer]')")){
   const id=await ev('window.eduTeacherContext().problem');
   if(mode==='score')await click('[data-rplay="'+id+'"]');else await click('#listenModel');
   await wait("!document.querySelector('.card[aria-busy=true]')");await click('[data-ranswer="'+id+'"]');await wait("!document.querySelector('#listenNext').hidden");await click('#listenNext');n++;
  }
  await wait("document.querySelector('#restart')");assert.equal(await ev("document.querySelector('.answer').textContent"),n+' / '+n);await overflow();await click('#restart');await wait("document.querySelector('[data-ranswer]')");assert(await ev("window.eduTeacherContext().step==='q-1-listen'"));await click('#homeBtn');
 }
 // Complete both single and dual rhythm practice without hits: 0/total must remain visible.
 await click('#settingsBtn');await ev("document.querySelector('#bpm').value='120';document.querySelector('#bpm').dispatchEvent(new Event('change'))");await click('#settings button.primary');
 for(const [w,h,mode] of [[1366,768,'tap'],[390,844,'dual']]){
  await set(w,h);await click('[data-course='+mode+']');await click('#start');
  if(mode==='dual'){await c('Input.dispatchKeyEvent',{type:'keyDown',key:'f',code:'KeyF',windowsVirtualKeyCode:70});await c('Input.dispatchKeyEvent',{type:'keyDown',key:'j',code:'KeyJ',windowsVirtualKeyCode:74});await wait("!document.querySelector('#handsStart').disabled");await click('#handsStart');await c('Input.dispatchKeyEvent',{type:'keyUp',key:'f',code:'KeyF',windowsVirtualKeyCode:70});await c('Input.dispatchKeyEvent',{type:'keyUp',key:'j',code:'KeyJ',windowsVirtualKeyCode:74});}
  let n=0;while(await ev("!!document.querySelector('#tapStart')")){
   await click('#tapStart');await wait("document.querySelector('#tapNext')");await click('#tapNext');n++;
  }
  await wait("document.querySelector('#restart')");assert.equal(await ev("document.querySelector('.answer').textContent"),'0 / '+n);await overflow();await click('#restart');await wait("document.querySelector('#tapStart')");assert(await ev("window.eduTeacherContext().step==='q-1-tap'"));await click('#homeBtn');
 }

 for(const [w,h] of [[1366,768],[390,844]]){
  await set(w,h);await click('#settingsBtn');await ev("document.querySelector('#order').value='ordered';document.querySelector('#order').dispatchEvent(new Event('change'));document.querySelector('#narration').checked=false;document.querySelector('#narration').dispatchEvent(new Event('change'))");await click('#settings button.primary');
  await click('[data-course=duration]');await click('#start');let seen=new Set();
  while(await ev("!!document.querySelector('#reveal')")){
   const id=await ev("window.eduTeacherContext().problem");if(id==='whole-rest'||id==='half-rest'){const code=id==='whole-rest'?0xe4e3:0xe4e4,y=id==='whole-rest'?80:95;const glyph=await ev("Array.from(document.querySelectorAll('svg text.music')).find(t=>t.textContent.codePointAt(0)==="+code+")?.getAttribute('y')");assert.equal(glyph,String(y));assert(await ev("document.fonts.check('60px Bravura')"));await overflow();await snap(id+'-'+w+'.png');seen.add(id);}
   await click('#reveal');await click('#next');if(seen.size===2)break;
  }assert.equal(seen.size,2);await click('#homeBtn');await click('[data-course=treble]');await ev("document.querySelector('#pitchNaming').value='relative';document.querySelector('#pitchNaming').dispatchEvent(new Event('change'));document.querySelector('#scaleKey').value='G';document.querySelector('#scaleKey').dispatchEvent(new Event('change'))");await click('#start');await click('#hint');assert(await ev("document.querySelector('#hintText').textContent.includes('階名はド')"));await click('#homeBtn');
  await click('[data-course=bass]');await click('#start');await click('#hint');assert(await ev("document.querySelector('#hintText').textContent.includes('階名はシ')"));await click('#homeBtn');
 }
 await set(390,844);
 await click('[data-course=treble]');await click('#start');await wait("document.querySelector('[data-edu-feedback]').shadowRoot?.querySelector('.trigger')");
 const context=await ev('window.eduTeacherContext()');assert.equal(context.unit,'treble');assert.match(context.problem,/^pitch-treble-/);assert.equal(context.step,'q-1-question');
 if(!publicMode){
 await ev("document.querySelector('[data-edu-feedback]').shadowRoot.querySelector('.trigger').click()");
 await wait("Array.from(document.querySelectorAll('body > div')).some(n=>n.shadowRoot?.querySelector('dialog')?.open)");
 const shadow="Array.from(document.querySelectorAll('body > div')).find(n=>n.shadowRoot?.querySelector('dialog')?.open).shadowRoot";
 await ev("(()=>{const r="+shadow+";const f=r.querySelector('textarea');f.value='QA mock';f.dispatchEvent(new Event('input',{bubbles:true}));const b=[...r.querySelectorAll('button')].find(x=>x.textContent.trim()==='送信');b.click()})()");
 await wait('window.musicQAAttempts?.length===1');
 await ev("(()=>{const r="+shadow+";const b=[...r.querySelectorAll('button')].find(x=>x.textContent.trim()==='再試行');b.click()})()");
 await wait('window.musicQAAttempts?.length===2');
 const attempts=await ev('window.musicQAAttempts');assert.deepEqual(attempts[0],attempts[1]);assert.match(JSON.stringify(attempts),/pitch-treble-/);assert(!JSON.stringify(attempts).includes('midi'));
 }
 assert.deepEqual(errors,[]);
 if(process.argv.includes('--poster'))await writeFile(join(root,'media','portfolio-198-intro.png'),await readFile(join(tmp,'home.png')));
 console.log('PASS music flashcards: 3 viewports, 7 routes, dual key precheck, teacher send/retry mock',tmp);
}finally{try{socket?.close();}catch{};child.kill();server.close();await sleep(800);if(!process.argv.includes('--keep')){const r=resolve(tmp),t=resolve(tmpdir());assert(r.startsWith(t+sep)&&r.includes('music-flashcards-qa-'));await rm(r,{recursive:true,force:true,maxRetries:3}).catch(e=>console.warn('QA cleanup needs retry',r,e.message));}else console.log('QA screenshots:',tmp);}
