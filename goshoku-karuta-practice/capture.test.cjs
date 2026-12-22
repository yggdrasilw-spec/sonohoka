const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const source=['engine.js','data.js','ui.js'].map(name=>fs.readFileSync(__dirname+'/'+name,'utf8'));
const rect={left:40,top:140,bottom:228,width:64,height:88};
function fixture({reduce=false,motion=true}={}){
 const byId=new Map(), nodes=[], animated=[], audio={starts:0,stops:0,decodes:0,resumes:0,gains:[]}, contextRect={...rect,left:100,width:660};
 const elem=(name)=>({
   name,dataset:{},style:{},checked:motion,attributes:{},querySelector:()=>null,
   getBoundingClientRect:()=>name==='game'?contextRect:rect,
   setAttribute(k,v){this.attributes[k]=v},
   animate(frames,options){
     const a={name,el:this,frames,options,cancelled:false,cancel(){if(!this.cancelled){this.cancelled=true;this.oncancel?.();}}};
     animated.push(a);return a;
   },remove(){this.removed=true;}
 });
 const track=new class {
  state='suspended';destination={};currentTime=10;
  resume(){audio.resumes++;this.state='running';return Promise.resolve();}
  decodeAudioData(bytes){audio.decodes++;return Promise.resolve({code:new Uint8Array(bytes)[0],duration:.35});}
  createBufferSource(){return {connect(){},disconnect(){},start(){audio.starts++;audio.source=this;(audio.codes??=[]).push(this.buffer.code);},stop(){audio.stops++;this.onended?.();}};}
  createGain(){const gain={value:1,events:[],setValueAtTime(v,t){this.events.push(['start',v,t])},linearRampToValueAtTime(v,t){this.events.push(['ramp',v,t])}};audio.gains.push(gain);return {gain,connect(){},disconnect(){}};}
 };
 const document={getElementById(k){if(!byId.has(k))byId.set(k,elem(k));return byId.get(k);},createElement:elem,body:{append(n){nodes.push(n)}}};
 const TTS=function(){};
 const synth={cancel(){},speak(u){u.onstart();u.onboundary({charIndex:1});u.onend()}};
 const context=vm.createContext({document,window:{AudioContext:function(){return track;},speechSynthesis:synth},SpeechSynthesisUtterance:TTS,setTimeout,clearTimeout,atob,matchMedia:()=>({matches:reduce}),innerWidth:800,innerHeight:900});
 const ui=source[2].replace('/*APP_TAKE_AUDIO*/ {assignments:{},clips:{}}',JSON.stringify({
   assignments:{koharu:'b-warm',aoi:'c-clear',hayate:'d-quick'},clips:{'b-warm':'Yg==','c-clear':'Yw==','d-quick':'ZA=='}
 }));
 vm.runInContext(source[0]+'\n'+source[1]+'\n'+ui.slice(0,ui.indexOf("  ['rhythmStyle'"))+`
   render=()=>{};status=()=>{};recordTurn=()=>{};finishRound=()=>{};playTurn=()=>{played++;};
   let played=0;
   for(let i=0;i<20;i++)tiles.push(byId('tile'+i));
   globalThis.api={
    nextSound(){voice={lang:'ja-JP'};window.SpeechSynthesisUtterance=function(){};return readPart('いまは',token,()=>{});},
    boot(useAudio=true,speed='normal'){token++;cancelAll();sound=useAudio;voiceInterrupted=false;g={speed};prepareTakeAudio();return token;},
    award(t,epoch=token,phase='done'){g={turn:t,phase,speed:g?.speed||'normal'};return outcome(epoch);},
    get played(){return played;},
    animateDeal,cancelDeal,cancelAll,interruptVoice,
    mute(){sound=false;stopTakeAudio();},get engine(){return K;},get poems(){return POEMS;},
   };
 })();`,context);
 return {api:context.api,document,nodes,animated,audio};
}
const won=(winner,slot=4)=>({resolved:true,blank:false,winner,slot});
test('CPU confirmed take plays gain-limited MP3 and starts one inaccessible, non-interactive hand at the correct card; reversing side sweeps from below',async()=>{
 const {api,nodes,animated,audio}=fixture();
 api.boot();await Promise.resolve();
 await api.award(won(0,13));
 const cpu=nodes.find(n=>n.className==='capture-palm');
 assert.ok(cpu);assert.equal(cpu.dataset.side,'cpu');assert.equal(cpu.attributes['aria-hidden'],'true');
 assert.match(cpu.style.cssText,/left:72px;top:184px/);
 assert.equal(audio.starts,1);assert.ok(audio.gains[0].value>0&&audio.gains[0].value<1);
 await api.award(won(1,9));
 const palm=nodes.filter(n=>n.className==='capture-palm');assert.equal(palm.length,2);
 assert.equal(palm[1].dataset.side,'player');assert.equal(audio.starts,1);
 const hands=animated.filter(x=>x.el.className==='capture-palm');
 assert.match(hands[0].frames[0].transform,/translate\([\d.]+px,-[\d.]+px\)/);
 assert.match(hands[1].frames[0].transform,/translate\([\d.]+px,[\d.]+px\)/);
 api.cancelAll();assert.equal(audio.stops,1);
 assert.ok(nodes.every(n=>n.removed));
});
test('blank, miss, unresolved tie and old game epoch never play or show a capture; settled winner earns one',async()=>{
 const {api,nodes,audio}=fixture();const old=api.boot();const latest=api.boot();await Promise.resolve();
 for(const t of [{...won(0),blank:true},won(null),{...won(0),resolved:false},won(0,-1)])await api.award(t,latest);
 await api.award(won(0),old);assert.equal(nodes.length,0);assert.equal(audio.starts,0);
 const K=api.engine,g=K.game({poems:api.poems,color:'blue',rand:()=>.36});
 K.rps(g,'rock');K.memory(g);K.opening(g);K.next(g);
 assert.equal(K.touch(g,0,g.turn.slot,20),'correct');assert.equal(K.touch(g,1,g.turn.slot,20),'correct');
 assert.equal(K.finish(g),'dispute');await api.award(g.turn);assert.equal(nodes.length,0);assert.equal(audio.starts,0);
 assert.equal(K.resolve(g,'paper'),true);assert.equal(g.turn.winner,0);await api.award(g.turn);
 assert.equal(audio.starts,1);assert.equal(g.score[0],1);assert.equal(nodes.filter(n=>n.className==='capture-palm').length,1);
});
test('text-only never initializes audio, while visual motion can still run',async()=>{
 const {api,nodes,audio}=fixture();api.boot(false);await api.award(won(0));
 assert.equal(audio.resumes,0);assert.equal(audio.decodes,0);assert.equal(audio.starts,0);
 assert.equal(nodes.filter(n=>n.className==='capture-palm').length,1);
});
test('stopping speech silences in-flight effect and blocks a new one',async()=>{
 const {api,audio}=fixture();api.boot();await Promise.resolve();await api.award(won(0));
 api.interruptVoice();
 assert.equal(audio.stops,1);await api.award(won(0));assert.equal(audio.starts,1);
});
test('20 initial tiles deal alternately from the winner; early interaction cancels all visual effects, no extra delay',()=>{
 const {api,animated}=fixture();api.animateDeal(1);
 assert.equal(animated.length,20);
 assert.deepEqual(animated.map(a=>a.name),Array.from({length:20},(_,i)=>'tile'+(Math.floor(i/2)+(i%2===0?10:0))));
 assert.ok(animated.every((a,i)=>a.options.delay===i*24));
 api.cancelDeal();assert.ok(animated.every(a=>a.cancelled));
 api.animateDeal(0);assert.equal(animated[20].name,'tile0');api.cancelAll();assert.ok(animated.every(a=>a.cancelled));
});
test('reduced motion and explicit effects-off place all cards immediately but do not mute sound',async()=>{
 for(const options of [{reduce:true},{motion:false}]){
  const {api,nodes,animated,audio}=fixture(options);api.boot();await Promise.resolve();
  api.animateDeal(0);await api.award(won(0));
  assert.equal(animated.length,0);assert.equal(nodes.length,0);assert.equal(audio.starts,1);
 }
});

test('the three rivals select their own voice and re-use the corresponding cached decoded cue',async()=>{
 const {api,audio}=fixture();
 for(const speed of ['easy','normal','hard','easy']){
   api.boot(true,speed);await Promise.resolve();await api.award(won(0));
 }
 assert.equal(audio.decodes,3);assert.deepEqual(audio.codes,[98,99,100,98]);
});

test('CPU cue plays at full cue level before the next verse; other results never wait',async()=>{
 const {api,audio}=fixture();api.boot();await Promise.resolve();
 const untilCue=api.award(won(0),void 0,'between');
 assert.equal(audio.starts,1);assert.deepEqual(audio.gains[0].events,[]);
 assert.equal(api.played,0);
 audio.source.onended();await untilCue;
 assert.equal(audio.stops,0);assert.equal(api.played,1);
 await api.award(won(1),void 0,'between');
 await api.award(won(null),void 0,'between');
 assert.equal(api.played,3);assert.equal(audio.starts,1);
});

test('leaving during CPU cue releases the wait without starting a verse in the new game',async()=>{
 const {api,audio}=fixture();api.boot();await Promise.resolve();
 const untilCue=api.award(won(0),void 0,'between');
 api.boot();await untilCue;
 assert.equal(audio.stops,1);assert.equal(api.played,0);
});

test('missing audio ended event cannot hold the next verse indefinitely',async()=>{
 const {api,audio}=fixture();api.boot();await Promise.resolve();
 const started=Date.now();
 await api.award(won(0),void 0,'between');
 assert.ok(Date.now()-started<850);
 assert.equal(audio.stops,1);assert.equal(api.played,1);
});
