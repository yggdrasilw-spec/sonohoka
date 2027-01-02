import test from 'node:test';import assert from 'node:assert/strict';import {note,staffStep,fixedName,degreeName,hertz,pitchCards,relativePitchCards,durationCards,theoryDeck,rhythmic,onsetBeats,signature,rhythmOptions,matchTaps,melodyPairs,quizChoices,theoryCards,SCORE_EXCERPTS} from './music-core.mjs';
test('pitch identity independent of staff position and scale degree',()=>{const c=note('C',4);assert.equal(c.midi,60);assert.equal(staffStep(c,'treble'),-2);assert.equal(staffStep(c,'bass'),10);const g=note('G',4);assert.equal(fixedName(g),'ソ');assert.equal(degreeName(g,{tonic:'C'}),'ソ');assert.equal(degreeName(g,{tonic:'G'}),'ド');assert.equal(hertz(note('A',4).midi),440);assert.throws(()=>degreeName(g));});
test('pitch ranges, options unique and correct, note spelling preserves octave',()=>{for(const clef of ['treble','bass','mixed'])for(let level=1;level<=4;level++){const cards=pitchCards(clef,level);assert(cards.length>=3);assert.equal(new Set(cards.map(q=>q.id)).size,cards.length);for(const q of cards){assert(q.options.includes(q.answer));assert.equal(new Set(q.options).size,q.options.length);assert.equal(q.n.midi,note(q.n.letter,q.n.octave,q.n.accidental).midi);}}});
test('durations and publisher grades are distinguished from recommendations',()=>{assert.equal(durationCards.find(q=>q.id==='dotted-quarter').beats,1.5);assert.equal(durationCards.find(q=>q.id==='eighth-rest').rest,1);assert(theoryDeck({grade:4,publisher:'kyogei',cumulative:false}).some(q=>q.id==='staccato'));assert(!theoryDeck({grade:4,publisher:'kyogei',cumulative:false}).some(q=>q.id==='bass'));assert(theoryDeck({grade:5,publisher:'kyogei',cumulative:false}).some(q=>q.id==='bass'));assert.equal(theoryDeck({grade:1,publisher:'kyogei'}).length,0);});
test('rhythm patterns total 4 beats and acoustic distractors have distinct onset signatures',()=>{for(const r of rhythmic){assert.equal(r.ds.reduce((s,d)=>s+Math.abs(d),0),4);const opts=rhythmOptions(r,rhythmic.filter(x=>x.level<=r.level));assert.equal(opts.length,3);assert.equal(new Set(opts.map(x=>signature(x.ds))).size,3);}assert.equal(signature([2,1,1]),signature([1,-1,1,1]));assert.notEqual(signature([2,1,1],'sustain'),signature([1,-1,1,1],'sustain'));assert.deepEqual(onsetBeats([1,-1,.5,.5,1]),[0,2,2.5,3]);});
test('optimal one-to-one matching, misses and extra hits, timing windows',()=>{let r=matchTaps([0,250],[130,370],140);assert.equal(r.n,2);assert.equal(r.error,250);assert.equal(r.missed,0);assert.equal(r.extra,0);r=matchTaps([0,500],[0,20,510,800],80);assert.equal(r.n,2);assert.equal(r.extra,2);assert.equal(matchTaps([0,500],[0],80).missed,1);assert.equal(matchTaps([0],[81],80).n,0);});
test('explicitly old public-domain score excerpts sum to bars; source attribution recorded',()=>{assert.equal(SCORE_EXCERPTS.length,2);for(const s of SCORE_EXCERPTS){assert(s.source.startsWith('https://'));assert(/1910|1894/.test(s.edition));assert.equal(s.notes.reduce((sum,n)=>sum+Math.abs(n[3]),0),s.meter*2);}});


test('relative G-major cards preserve F-sharp and same physical G',()=>{const g=relativePitchCards('treble',3,'G');assert.equal(g.find(x=>x.n.letter==='G').answer,'ド');assert.equal(g.find(x=>x.n.letter==='G').n.midi,67);assert.equal(g.find(x=>x.n.letter==='F').n.accidental,1);assert.equal(g.find(x=>x.n.letter==='F').answer,'シ');const a=relativePitchCards('bass',3,'Am');assert.equal(a.find(x=>x.n.letter==='A').answer,'ラ');assert(theoryDeck({grade:2,publisher:'kyoiku',mode:'duration',cumulative:false}).some(x=>x.id==='whole'));});

test('melodic pair choices have same onset and initial pitch, exactly one different later pitch',()=>{for(let l=1;l<=4;l++)for(const q of melodyPairs(l)){assert.equal(q.a.length,q.b.length);assert.equal(q.a.length,q.ds.length);assert.equal(q.a[0].midi,q.b[0].midi);const d=q.a.map((n,i)=>n.midi!==q.b[i].midi?i:-1).filter(i=>i>=0);assert.deepEqual(d,[q.difference]);assert(q.difference>0);assert.equal(q.ds.reduce((sum,n)=>sum+n,0),4);}});

test('quiz choices respect early pitch range, include correct answer exactly once, and work for all other decks',()=>{
 for(const clef of ['treble','bass','mixed'])for(let level=1;level<=4;level++){
  for(const deck of [pitchCards(clef,level),relativePitchCards(clef,level,'G')]){
   for(const q of deck){const opts=quizChoices(q,deck);assert(opts.includes(q.answer));assert.equal(opts.length,new Set(opts).size);if(level<=2)assert.equal(opts.length,level===1?3:5);}
  }
 }
 for(const deck of [durationCards,theoryCards])for(const source of deck)for(const askMeaning of [false,true]){
  const q={...source,askMeaning,answer:askMeaning?(source.kind==='duration'?String(source.beats)+'拍':source.detail):source.name};
  const opts=quizChoices(q,deck);assert.equal(opts.length,4);assert.equal(new Set(opts).size,4);assert(opts.includes(q.answer));
 }
});

import {symbolVisual} from './notation.mjs';
test('school singing breath mark is a V between two notes',()=>{const svg=symbolVisual(theoryCards.find(q=>q.id==='breath'));assert(svg.includes('M218 35L228 53L238 35'));assert(!svg.includes(String.fromCodePoint(0xe4ce)));});

import {AudioEngine} from './notation.mjs';
test('cancelled audio startup never stops another sound or schedules old question',async()=>{const engine=new AudioEngine();let resume;engine.ready=()=>new Promise(r=>resume=r);let stops=0,clicks=0;engine.stop=()=>stops++;engine.click=()=>clicks++;let active=true;const pending=engine.playPattern([1,1],80,'tap',null,.27,()=>active);active=false;resume();assert.equal(await pending,null);assert.equal(stops,0);assert.equal(clicks,0);});

import {JapaneseNarration,speechText} from './narration.mjs';
import {readFileSync} from 'node:fs';
test('Japanese pronunciation and speech cancellation are separate from music',async()=>{
 const spoken=[];let cancelled=0;class U{constructor(text){this.text=text;}}
 const env={SpeechSynthesisUtterance:U,speechSynthesis:{getVoices:()=>[{lang:'ja-JP',localService:true}],speak:u=>spoken.push(u),cancel:()=>cancelled++}};
 const n=new JapaneseNarration(env);const first=n.speak(speechText('四分音符、ト音記号、♯'));assert.match(spoken[0].text,/しぶおんぷ、トおんきごう、シャープ/);assert.equal(spoken[0].lang,'ja-JP');
 const second=n.speak('せいかい');assert.equal(await first,'cancelled');assert.equal(cancelled,1);spoken[0].onend();await new Promise(r=>setTimeout(r,150));spoken[1].onend();assert.equal(await second,'end');assert.equal(await new JapaneseNarration({}).speak('こんにちは'),'unavailable');
});
test('licensed percussion samples are small mono PCM with fast attacks',()=>{
 for(const f of ['handclap.wav','djembe-hit.wav']){const b=readFileSync(new URL('./audio/'+f,import.meta.url));assert.equal(b.toString('ascii',0,4),'RIFF');assert.equal(b.readUInt16LE(22),1);assert.equal(b.readUInt32LE(24),44100);assert.equal(b.readUInt16LE(34),16);assert(b.length<30000);let onset=-1;for(let i=44;i<Math.min(44+4410,b.length);i+=2)if(Math.abs(b.readInt16LE(i))>2621){onset=(i-44)/2/44100;break;}assert(onset>=0&&onset<.012);}
});

test('switching to narration cancels pending musical playback',async()=>{const engine=new AudioEngine();let resume;engine.ready=()=>new Promise(r=>resume=r);let tones=0;engine.tone=()=>tones++;const pending=engine.playPattern([1],80,'piano',[note('C',4)]);engine.stop();resume();assert.equal(await pending,null);assert.equal(tones,0);});

import {pitchHint} from './music-core.mjs';
import {durationSVG,rhythmSVG} from './notation.mjs';
test('whole rest hangs from the fourth line and half rest rests on the third',()=>{
 for(const [id,glyph,y] of [['whole-rest',0xe4e3,80],['half-rest',0xe4e4,95]]){const q=durationCards.find(x=>x.id===id);const a=durationSVG(q);assert(a.includes('y="'+y+'" font-size="60">'+String.fromCodePoint(glyph)));const b=rhythmSVG([-q.beats]);assert(b.includes('y="'+y+'" font-size="60">'+String.fromCodePoint(glyph)));}
});
test('pitch hints follow the selected relative or fixed naming and key',()=>{
 assert.match(pitchHint({clef:'treble'}),/ソだよ/);assert.match(pitchHint({clef:'bass'}),/ファだよ/);
 assert.match(pitchHint({clef:'treble',keyId:'G'}),/階名はドだよ/);assert.match(pitchHint({clef:'bass',keyId:'G'}),/階名はシだよ/);
 assert.match(pitchHint({clef:'bass',keyId:'C'}),/階名はファだよ/);
});
test('a partial voice list must not reject Japanese speech; retry a transient immediate error once',async()=>{
 const spoken=[];class U{constructor(text){this.text=text;}}
 let list=[{lang:'en-US'}],cancels=0;const env={SpeechSynthesisUtterance:U,speechSynthesis:{getVoices:()=>list,speak:u=>spoken.push(u),cancel:()=>cancels++}};
 const n=new JapaneseNarration(env);const p=n.speak('この音は？');assert.equal(spoken.length,1);assert.equal(spoken[0].lang,'ja-JP');assert.equal(spoken[0].voice,undefined);
 list=[{lang:'ja_JP',localService:true}];spoken[0].onerror({error:'voice-unavailable'});await new Promise(r=>setTimeout(r,220));assert.equal(spoken.length,2);assert.equal(spoken[1].voice.lang,'ja_JP');assert.equal(cancels,1);spoken[0].onend();spoken[1].onend();assert.equal(await p,'end');
 const p2=n.speak('この音は？');spoken.at(-1).onerror({error:'not-allowed'});assert.equal(await p2,'error');assert.equal(n.lastError,'not-allowed');assert.equal(spoken.length,3);
});

test('rest duration endpoints and silent interval match all six note values at 80 BPM',async()=>{
 const expected={'sixteenth-rest':.1875,'eighth-rest':.375,'quarter-rest':.75,'dotted-quarter-rest':1.125,'half-rest':1.5,'whole-rest':3};
 for(const compare of [false,true])for(const [id,seconds] of Object.entries(expected)){
  const q=durationCards.find(q=>q.id===id),audio=new AudioEngine(),calls=[];
  audio.ctx={currentTime:10};audio.ready=async()=>audio.ctx;
  audio.tone=(m,t,d)=>calls.push({m,t,d});audio.click=()=>assert.fail('No clicks during a rest demo');
  const plan=await audio.duration(q,80,compare);
  assert.equal(calls.length,2,id);
  assert.ok(Math.abs(plan.next-plan.start-seconds)<1e-9,id);
  assert.ok(Math.abs(calls[0].t+calls[0].d+.045-plan.start)<1e-9,id);
  assert.ok(Math.abs(calls[1].t-plan.next)<1e-9,id);
  assert.ok(Math.abs(plan.start-plan.before-(compare?.75:.1875))<1e-9,id);
 }
});
test('stopped rest cannot schedule either tone after delayed audio startup',async()=>{
 const audio=new AudioEngine();audio.ctx={currentTime:10};let resume,calls=0;
 audio.ready=()=>new Promise(r=>resume=r);audio.tone=()=>calls++;
 const pending=audio.duration(durationCards.find(q=>q.id==='whole-rest'));
 audio.stop();resume();assert.equal(await pending,null);assert.equal(calls,0);
});

import {assessRhythmTaps} from './music-core.mjs';
test('dotted/even rhythm shape is discriminated at 80, 100 and 120 BPM without shrinking beginner tolerance',()=>{
 for(const bpm of [80,100,120]){
  const b=60000/bpm,tol=Math.min(165,b*.25),E=onsetBeats(rhythmic.find(r=>r.id==='r13').ds).map(t=>t*b),equal=[0,.5,1,2,3].map(t=>t*b);
  const wrong=assessRhythmTaps(E,equal,tol,b);assert.equal(wrong.ok,false);assert.equal(wrong.issues[0].startBeat,0);assert.equal(wrong.issues[0].target,.75);assert.equal(wrong.matched,4);
  assert.equal(assessRhythmTaps(E,equal.map((t,i)=>t+(i===1?10:0)),tol,b).ok,false);
  assert.equal(assessRhythmTaps(E,E,tol,b).ok,true);
  assert.equal(assessRhythmTaps(E,E.map((t,i)=>t+35+[12,-22,17,-10,9][i]),tol,b).ok,true);
  assert.equal(assessRhythmTaps(equal,equal,tol,b).ok,true);
  assert.equal(assessRhythmTaps(equal,equal.map((t,i)=>t+20+[8,24,-12,10,-8][i]),tol,b).ok,true);
  assert.equal(assessRhythmTaps(E,E.slice(0,-1),tol,b).ok,false);
  assert.equal(assessRhythmTaps(E,[...E,b*3.5],tol,b).ok,false);
  // A broad absolute offset that is still inside the original tolerance remains accepted.
  assert.equal(assessRhythmTaps(E,E.map(t=>t+tol*.85),tol,b).ok,true);
 }
});
