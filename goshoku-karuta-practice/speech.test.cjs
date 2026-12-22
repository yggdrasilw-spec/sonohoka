const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const at=__dirname;
const sources=['engine.js','data.js','../js/hyakunin-pronunciation.js','ui.js'].map(f=>fs.readFileSync(at+'/'+f,'utf8'));
function harness({onSpeech,voiceList}={}){
 let time=0,id=0,cancelCount=0;const pending=new Map(), spoken=[], delays=[], elements=new Map();
 const voice={lang:'ja-JP',localService:true};
 const voiceListeners=new Set();
 let voices=voiceList??[voice];
 const synth={getVoices:()=>voices,addEventListener(_,fn){voiceListeners.add(fn)},removeEventListener(_,fn){voiceListeners.delete(fn)},cancel:()=>cancelCount++,speak(u){
   spoken.push(u.text);
   u.onstart();u.onboundary({charIndex:3});
   if(onSpeech)onSpeech(u,spoken.length);else u.onend();
 }};
 const timer=(cb,ms)=>{
   const i=++id;pending.set(i,cb);
   if(ms!==22000&&ms!==1200)queueMicrotask(()=>{if(!pending.delete(i))return;delays.push(ms);time+=ms;cb();});
   return i;
 };
 const context=vm.createContext({window:{SpeechSynthesisUtterance:function(){}},SpeechSynthesisUtterance:function U(text){this.text=text},document:{getElementById(k){if(!elements.has(k))elements.set(k,{textContent:'',hidden:true});return elements.get(k)}},performance:{now:()=>time},setTimeout:timer,clearTimeout:i=>pending.delete(i)});
 context.window.speechSynthesis=synth;
 vm.runInContext(sources.slice(0,3).join('\n')+'\n'+sources[3].slice(0,sources[3].indexOf("  ['rhythmStyle'"))+`
   render=()=>{};
   globalThis.api={
     begin(options,blank=false){token++;voice=getVoice();sound=true;voiceInterrupted=false;rhythm=K.timing(options);g={phase:'reading',turn:{prefix:blank?'':'なに',blank}};return token},
     say(turn,epoch,onPrefix,opening=false){return deliver(turn,epoch,onPrefix,opening)},
     leaveTest(){token++;cancelAll()},
     chooseVoice(){const list=getVoices();return list.length?localJapanese(list):waitForVoiceList()},
     peekAt(phase,practice,canPeek=true){canTouch=phase==='reading';g={phase,practice,turn:{canPeek}};return mayPeek()},
     get cancelCount(){return 0},
     verse:POEMS.find(p=>p.id===44),
     poems:POEMS,
     readings:HYAKUNIN_PRONUNCIATION,
     opening:OPEN
   };
 })();`,context);
 return {api:context.api,spoken,delays,pending,voice,voiceListeners,setVoices(next){voices=next;[...voiceListeners].forEach(fn=>fn())},get cancels(){return cancelCount}};
}
test('utterance order and cadence: contest, practice repeat, off-color blank, and opening',async()=>{
 const h=harness(), {api}=h; let starts=0;
 const inc=()=>starts++;
 assert.equal(await api.say(api.verse,api.begin({}),inc),true);
 assert.deepEqual(h.spoken,['オーコトノ タエテシナクバ ナカナカニ','ヒトオモミオモ ウラミザラマシ']);
 assert.deepEqual(h.delays,[7000]);assert.equal(starts,1);
 h.spoken.length=0;h.delays.length=0;
 assert.equal(await api.say(api.verse,api.begin({practice:true,style:'five',repeatLower:true},true),inc),true);
 assert.deepEqual(h.spoken,['オーコトノ タエテシナクバ ナカナカニ','ヒトオモミオモ ウラミザラマシ','ヒトオモミオモ ウラミザラマシ']);
 assert.deepEqual(h.delays,[420,6580]);
 h.spoken.length=0;
 assert.equal(await api.say(api.opening,api.begin({practice:true,style:'five',repeatLower:true}),inc,true),true);
 assert.deepEqual(h.spoken,['ナニワズニ、サクヤコノハナ、フユゴモリ','イマワハルベト、サクヤコノハナ']);assert.equal(starts,2);
});
test('utterance error or watchdog stops the verse; leaving an old verse cannot restart it',async()=>{
 const failed=harness({onSpeech:u=>u.onerror()});
 assert.equal(await failed.api.say(failed.api.verse,failed.api.begin({}),()=>{}),false);
 assert.equal(failed.spoken.length,1);
 let old;
 const h=harness({onSpeech:u=>{old??=u;}});
 const run=h.api.say(h.api.verse,h.api.begin({}),()=>{});
 const watchdog=[...h.pending.values()][0];
 watchdog();assert.equal(await run,false);assert.equal(h.cancels,1);
 const run2=h.api.say(h.api.verse,h.api.begin({}),()=>{});
 h.api.leaveTest();old.onend();
 assert.equal(await run2,false);assert.equal(h.spoken.length,2);assert.equal(h.cancels,2);
});

test('voice lookup starts immediately on populated lists, and waits once for a delayed local Japanese voice',async()=>{
 const normal=harness();
 assert.equal(normal.api.chooseVoice(),normal.voice);assert.equal(normal.pending.size,0);
 const wrong=harness({voiceList:[{lang:'ja-JP',localService:false}]});
 assert.equal(wrong.api.chooseVoice(),null);assert.equal(wrong.pending.size,0);
 const h=harness({voiceList:[]});
 const loading=h.api.chooseVoice();assert.equal(h.pending.size,1);
 h.setVoices([]);assert.equal(h.pending.size,1);
 h.setVoices([h.voice]);assert.equal(await loading,h.voice);
 assert.equal(h.pending.size,0);assert.equal(h.voiceListeners.size,0);
});
test('missing voice is bounded and cancelled lookups ignore a late device event',async()=>{
 for(const cancel of [false,true]){
  const h=harness({voiceList:[]});const loading=h.api.chooseVoice();
  if(cancel)h.api.leaveTest();else [...h.pending.values()][0]();
  h.setVoices([h.voice]);
  assert.equal(await loading,null);assert.equal(h.pending.size,0);assert.equal(h.voiceListeners.size,0);
 }
});
test('tournament opening and unresolved read cannot reveal cards; practice and dispute still can',()=>{
 const {api}=harness();
 for(const phase of ['setup','opening','reading'])assert.equal(api.peekAt(phase,false),false);
 for(const phase of ['memory','dispute'])assert.equal(api.peekAt(phase,false),true);
 assert.equal(api.peekAt('reading',true),true);
 assert.equal(api.peekAt('reading',true,false),false);
});

test('all 100 matches send both canonical halves and the published bundle embeds the same source', async()=>{
 const h=harness(), {api}=h;
 const ids=api.poems.map(p=>p.id);
 assert.equal(ids.length,100);
 assert.equal(new Set(ids).size,100);
 assert.equal(Object.keys(api.readings).length,100);
 for(const poem of api.poems){
  const [upper,lower]=api.readings[poem.id];
  assert.match(upper,/^[ァ-ヴー]+ [ァ-ヴー]+ [ァ-ヴー]+$/u);
  assert.match(lower,/^[ァ-ヴー]+ [ァ-ヴー]+$/u);
  h.spoken.length=0;
  assert.equal(await api.say(poem,api.begin({}),()=>{}),true);
  assert.deepEqual(h.spoken,[upper,lower],String(poem.id));
 }
 assert.ok(fs.readFileSync(at+'/index.html','utf8').includes(sources[2]));
 assert.equal(api.readings[9][0],'ハナノイロワ ウツリニケリナ イタズラニ');
 assert.equal(api.readings[16][1],'マツトシキカバ イマカエリコン');
 assert.match(api.readings[17][1],/^カラクレナイニ /u);
 assert.match(api.readings[20][0],/ イマハタオナジ /u);
 assert.match(api.readings[41][0],/ ワガナワマダキ /u);
 assert.match(api.readings[45][0],/^アワレトモ /u);
 assert.match(api.readings[49][0],/ エジノタクヒノ ヨルワモエ$/u);
 assert.match(api.readings[53][0],/ ヒトリヌルヨノ /u);
 assert.match(api.readings[69][1],/^タツタノカワノ /u);
 assert.match(api.readings[83][0],/ オモイイル$/u);
});
