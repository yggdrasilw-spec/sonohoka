const fs=require('fs'),vm=require('vm'),assert=require('assert/strict');const raw=fs.readFileSync(require('path').join(__dirname,'../index.html'),'utf8'),script=raw.match(/<script>([\s\S]*)<\/script>/)[1];const nodes=new Map(),listeners={};
class El{constructor(id=''){this.id=id;this.children=[];this.style={};this.dataset={};this.attrs={};this.disabled=false;this.textContent='';this.inert=false;let v=new Set();this.classList={add:x=>v.add(x),remove:x=>v.delete(x),contains:x=>v.has(x),toggle:(x,b)=>{if(b===undefined)b=!v.has(x);b?v.add(x):v.delete(x)}}} appendChild(x){this.children.push(x);return x} append(x){this.children.push(x)} replaceChildren(){this.children=[]} setAttribute(k,v){this.attrs[k]=v} getAttribute(k){return this.attrs[k]} removeAttribute(k){delete this.attrs[k]} querySelector(){return new El()} closest(){return null} focus(){focused=this.id}}
let focused='';const $=id=>{if(!nodes.has(id))nodes.set(id,new El(id));return nodes.get(id)};for(const id of ['scr-home','scr-card','scr-select','scr-settings','scr-finish'])$(id);$('scr-home').classList.add('on');
const doc={baseURI:'https://app.example.test/index.html',getElementById:$,createElement:()=>new El(),querySelectorAll(s){if(s==='.screen')return [...nodes.values()].filter(e=>/^scr-/.test(e.id));return []}};const spoken=[];const window={speechSynthesis:{cancel(){},getVoices(){return [{lang:'en-US',default:true},{lang:'ja-JP'}]},speak(u){spoken.push(u.text);u.onend()}}};const context=vm.createContext({document:doc,URL,window,innerWidth:1280,innerHeight:720,speechSynthesis:window.speechSynthesis,SpeechSynthesisUtterance:function(text){this.text=text},addEventListener:(k,v)=>listeners[k]=v,setTimeout,clearTimeout,console});vm.runInContext(script,context);const run=s=>vm.runInContext(s,context);
assert.equal($('statTotal').textContent,54);assert.equal($('statCommon').textContent,42);const rows=run('PORTRAIT_AUDIT');assert.equal(rows.length,54);assert.equal(rows.filter(a=>a.display).length,49);for(const a of rows){let d=a.display;if(d){const path=require('path').join(__dirname,'..',d.localPath);assert.equal(require('crypto').createHash('sha256').update(fs.readFileSync(path)).digest('hex'),d.sha256);assert(fs.readFileSync(path).subarray(8,12).equals(Buffer.from('WEBP')))}}
for(const mode of ['pic-hint','hint-pic','pic']){run(`settings.mode='${mode}';settings.speech=1;settings.auto=0;selected=new Set(['himiko','nobunaga','perry']);start()`);for(const [id,label] of [['himiko','AIで描いた想像図'],['nobunaga','伝承像（でんしょうぞう）'],['perry','本人の写真']]){assert.equal(run('deck[pos].id'),id);assert.equal($('detailBtn').disabled,true);if(mode==='hint-pic')run('advance()');run('advance()');assert.equal($('artCapKind').textContent,label);assert.equal($('answerName').style.display,'none');assert.equal($('drawer').inert,true);run('advance()');assert.equal($('detailBtn').disabled,false);$('detailBtn').onclick();assert.equal($('drawer').inert,false);assert.equal($('scr-card').inert,true);assert.equal(focused,'drawerClose');const details=$('dPortraitSources').children.map(e=>e.textContent).join(' ');if(id==='himiko')assert(details.includes('未確認'));else assert(details.includes('元の画像を確認する'));listeners.keydown({key:'Escape',preventDefault(){}});assert.equal($('drawer').inert,true);assert.equal(focused,'detailBtn');run('advance()')}assert($('scr-finish').classList.contains('on'));}
run("settings.mode='pic-hint';selected=new Set(['nobunaga']);start();advance()");$('portraitImg').onerror();assert.equal($('artCapKind').textContent,'AIで描いた想像図');assert.equal($('portraitImg').getAttribute('src'),'images/portraits/nobunaga.webp');$('portraitImg').onerror();assert.equal($('artCapKind').textContent,'画像を表示できません');assert.equal($('portraitImg').getAttribute('src'),undefined);
// With a slow next image, neither the last card nor delayed callbacks can be made visible.
run("settings.mode='pic';settings.auto=0;selected=new Set(['himiko','shotoku']);start()");
const scene=$('sceneImg');
const oldLoading=scene.onload;
assert.equal(scene.classList.contains('art-ready'),false);
assert.equal($('scenePlaceholder').classList.contains('off'),false);
scene.onload();
assert.equal(scene.classList.contains('art-ready'),true);
assert.equal($('scenePlaceholder').classList.contains('off'),true);
run("pos=1;render()");
assert.equal(scene.getAttribute('src'),'images/shotoku.webp');
assert.equal(scene.classList.contains('art-ready'),false);
assert.equal($('scenePlaceholder').classList.contains('off'),false);
oldLoading();
assert.equal(scene.classList.contains('art-ready'),false);
scene.onload();
assert.equal(scene.classList.contains('art-ready'),true);
run("advance()");
assert.equal($('portraitImg').classList.contains('art-ready'),false);
assert.equal($('scenePlaceholder').classList.contains('off'),false);
$('portraitImg').onload();
assert.equal($('scenePlaceholder').classList.contains('off'),true);
run("settings.auto=.05;settings.speech=0;selected=new Set(['perry']);start();advance();advance()");$('detailBtn').onclick();setTimeout(()=>{assert.equal(run('stage'),2);assert($('drawer').classList.contains('on'));$('drawerClose').onclick();setTimeout(()=>{assert($('scr-finish').classList.contains('on'));assert(spoken.includes('ぺりー'));assert(spoken.every(text=>/^[ぁ-ゖー 、。]+$/.test(text)));const readouts=run('DATA.map(spokenName)');assert.equal(readouts.length,54);assert(readouts.includes('ひらつか らいちょう'));assert(readouts.includes('すぎはらちうね'));console.log('PASS: full script in DOM mock — 54 records, 49 asset integrity checks, all 3 modes, answer gating, source info, drawer keyboard/focus, slow-image switching, fallback, readout call and auto pause/resume.');process.exit(0)},550)},250)

