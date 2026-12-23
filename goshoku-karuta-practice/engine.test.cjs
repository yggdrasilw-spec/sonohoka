"use strict";
const { test }=require("node:test"), assert=require("node:assert/strict"),fs=require("node:fs"),vm=require("node:vm");
let raw=null;
const globals={localStorage:{getItem(){return raw},setItem(k,s){raw=s}}};
const src=["engine.js","data.js","stats.js","mnemonics.js"].map(x=>fs.readFileSync(__dirname+"/"+x,"utf8")).join("\n");
const {K,POEMS,makeGame,GS,GM}=vm.runInNewContext(src+"\n;({K,POEMS,makeGame,GS,GM})",globals);
const plain=x=>JSON.parse(JSON.stringify(x));
function fresh(o={}){
 const g=makeGame({poems:POEMS,color:"blue",rand:()=>.1,...o});
 assert.equal(K.rps(g,"rock"),false);
 assert.equal(K.rps(g,"paper"),true);
 return g;
}
function start(o={}){let g=fresh(o);assert(K.memory(g));assert(K.opening(g));return g}
function readTake(g,who=1){const t=K.next(g);assert(!t.blank);assert.equal(K.touch(g,who,t.slot,100),"correct");return K.finish(g);}
test("100 classical poems, exactly 20 for each color, unique cues",()=>{
 assert.equal(new Set(POEMS.map(x=>x.id)).size,100);
 for(const c of ["blue","pink","yellow","green","orange"]){
  const p=POEMS.filter(p=>p.color===c), prefix=K.prefixes(p); assert.equal(p.length,20);
  for(const q of p) assert.equal(Object.values(prefix).filter(v=>v===prefix[q.id]).length,1);
 }
});
test("deal ten each, swap only player side before memory; fixed slots in play",()=>{
 const g=fresh(), before=plain(g.board);
 assert.equal(new Set(g.board).size,20);
 assert(!K.swap(g,1,2));assert(K.swap(g,10,13));
 assert.equal(g.board[10],before[13]); assert(K.memory(g));assert(!K.swap(g,10,13));
 assert(K.opening(g));const turn=K.next(g); const slots=plain(g.board);
 K.touch(g,1,turn.slot,600); K.finish(g);slots[turn.slot]=null;
 assert.deepEqual(plain(g.board),slots);
});
test("correct then wrong rolls back; opponent can secure it; no-card foul rests for one read",()=>{
 const g=start(); const t=K.next(g), bad=g.board.findIndex((v,i)=>i!==t.slot&&v!=null);
 assert.equal(K.touch(g,1,t.slot,500),"correct"); assert.equal(K.touch(g,1,bad,550),"foul");
 assert.equal(K.touch(g,1,bad,555),"ignored"); K.touch(g,0,t.slot,600); K.finish(g); assert.deepEqual(plain(g.score),[1,0]);
 let n=K.next(g); assert(!n.available[1]); assert.equal(K.touch(g,1,n.slot,400),"ignored");K.finish(g);
 n=K.next(g); assert(n.available[1]);
});
test("a stored foul card goes to a later winner, at most one",()=>{
 const g=start();readTake(g);readTake(g);
 let t=K.next(g), bad=g.board.findIndex((v,i)=>i!==t.slot&&v!=null);
 K.touch(g,1,bad,160); K.finish(g); assert.equal(g.bank,1);assert.equal(g.score[1],1);
 t=K.next(g);bad=g.board.findIndex((v,i)=>i!==t.slot&&v!=null); K.touch(g,1,bad,160); K.finish(g); assert.equal(g.bank,2);
 readTake(g,0); assert.equal(g.bank,1);assert.equal(g.score[0],2);
});
test("nearly simultaneous edges use declared RPS",()=>{
 const g=start(),t=K.next(g); K.touch(g,1,t.slot,500);K.touch(g,0,t.slot,500.4);
 assert.equal(K.finish(g),"dispute");assert(!K.resolve(g,"rock"));assert(K.resolve(g,"paper"));assert.equal(g.score[1],1);
});
test("17 reads and tiebreak without adding the final card",()=>{
 const g=start();
 for(let i=0;i<16;i++)readTake(g,i%2);
 K.next(g);assert.equal(K.finish(g),"tie");assert.deepEqual(plain(g.score),[8,8]);
 const t=K.next(g);assert(g.tiebreak);K.touch(g,1,t.slot,850);assert.equal(K.finish(g),"done");
 assert.equal(g.result.winner,1);assert.deepEqual(plain(g.score),[8,8]);
});
test("normal result is fixed at 17 irrespective of hints settings",()=>{
 const g=start({hints:true,extras:true});
 assert(!g.hints);assert(!g.extras);
 for(let i=0;i<17;i++)readTake(g,1);
 assert.equal(g.phase,"done");assert.equal(g.readCount,17);assert.equal(g.score[1],17);
});
test("practice empty card is not among 20 and does not increase regulation count",()=>{
 const g=start({hints:true,extras:true,practice:true});
 for(let i=0;i<7;i++)readTake(g,1);
 const t=K.next(g);assert(t.blank&&t.extra); assert.equal(g.readCount,7);assert.equal(g.board.indexOf(t.id),-1);
 const bad=g.board.findIndex(id=>id!==null);assert.equal(K.touch(g,1,bad,600),"foul");K.finish(g);assert.equal(g.bank,1);
 assert.equal(K.next(g).extra,false);assert.equal(g.readCount,8);
});
test("record once, separate practice and best time, self-mark",()=>{
 const s=GS.reset(), g=start(), t=K.next(g);K.touch(g,1,t.slot,250);K.finish(g);
 assert(GS.record(s,g,890));assert(!GS.record(s,g,250));
 assert.equal(GS.read().cards[t.id].bestMs,890);assert.equal(GS.read().cards[t.id].read,1);
 GS.toggle(s,t.id); assert.equal(GS.read().cards[t.id].checked,true);
 const p=start({practice:true});const round=K.next(p);K.touch(p,1,round.slot,210);K.finish(p);GS.record(s,p,210);
 assert.equal(s.cards[round.id].hintWin,1);assert.equal(GS.read().cards[t.id].bestMs,890);
});

test("auto layout reorders player only and locks at memo",()=>{const g=fresh();const prior=plain(g.board);assert(K.autoArrange(g));assert.deepEqual(plain(g.board.slice(0,10)),prior.slice(0,10));assert.deepEqual(plain(g.board.slice(10).sort((a,b)=>a-b)),prior.slice(10).sort((a,b)=>a-b));assert(K.memory(g));assert(!K.autoArrange(g))});

test("foul deposits a won card immediately, locks only that side; unclaimed song advances",()=>{
 const g=start();readTake(g,1);
 const first=K.next(g),other=g.board.findIndex((x,i)=>x&&i!==first.slot);const before=g.readCount;
 assert.equal(K.touch(g,1,other,240),"foul");
 assert.equal(first.available[1],false);assert.equal(g.score[1],0);assert.equal(g.bank,1);
 assert.equal(K.touch(g,1,first.slot,270),"ignored");
 assert.equal(K.finish(g),"between");assert.notEqual(g.board[first.slot],null);
 assert.notEqual(K.next(g).id,first.id);assert.equal(g.readCount,before+1);
});

test("tournament stays at 7 seconds and zero inserted between-verse delay",()=>{
 const t=K.timing({practice:false,style:"classical",cycle:30,gap:5});
 assert.equal(t.cycleMs,7000);assert.equal(t.gapMs,0);assert.equal(t.tailMs,0);
});
test("practice cadence clamps sliders and keeps tanka audio when longer",()=>{
 const p=K.timing({practice:true,cycle:18,gap:2.5});
 assert.equal(p.cycleMs,18000);assert.equal(p.gapMs,2500);assert.equal(K.remaining(p.cycleMs,6500),11500);assert.equal(K.remaining(p.cycleMs,19000),0);
 assert.equal(K.timing({practice:true,cycle:-1,gap:11}).cycleMs,7000);
 assert.equal(K.timing({practice:true,cycle:-1,gap:11}).gapMs,5000);
});
test("classical cadence matches official nominal 5-3-1-6 without overriding the match rules",()=>{
 const c=K.timing({practice:true,style:"classical",cycle:29,gap:4});
 assert.deepEqual([c.lowerMs,c.tailMs,c.readyMs,c.upperMs],[5000,3000,1000,6000]);assert.equal(c.cycleMs,15000);
});

test("the second lower verse is only an optional aid in five-color practice",()=>{
 const off=K.timing({practice:true}); const on=K.timing({practice:true,repeatLower:true});
 assert.equal(K.lowerPasses(off),1);assert.equal(K.lowerPasses(on),2);assert.equal(K.lowerPasses(on,true),1);
 assert.equal(K.lowerPasses(K.timing({practice:false,repeatLower:true})),1);
 assert.equal(K.lowerPasses(K.timing({practice:true,style:"five",repeatLower:true})),2);
 assert.equal(K.lowerPasses(K.timing({practice:true,style:"classical",repeatLower:true})),1);
});

test("mnemonics cover every color with correct cues; per-card self notes are optional",()=>{
 assert.equal(Object.keys(GM.examples).length,100);
 for(const color of ['blue','pink','yellow','green','orange']){
  assert.equal(POEMS.filter(p=>p.color===color&&GM.examples[p.id]).length,20);
  for(const p of POEMS.filter(p=>p.color===color)){const h=GM.cue(p);assert(h.start&&h.finish&&h.goro); const exact=h.goro.match(/「([^」]+)」→「([^」]+)」。$/);if(exact){assert.equal(exact[1],h.start,'上の句 '+p.id);assert(h.finish.startsWith(exact[2]),'下の句 '+p.id);}}
 }
 const ref=GM.cue(POEMS.find(c=>c.id===74));assert(ref.goro.includes('うっかり'));assert(ref.finish.includes('はげし'));
 const n=GM.load();assert(GM.write(n,74,'もう一つのコツ'));assert.equal(GM.load()[74],'もう一つのコツ');
 assert(GM.write(n,74,''));assert.equal(GM.load()[74],undefined);
});
test("color lesson uses the shortest audible opening unique within all 20 cards of that color",()=>{
 for(const c of new Set(POEMS.map(p=>p.color))){
  const deck=POEMS.filter(p=>p.color===c), prefixes=K.prefixes(deck);
  const kana=s=>s.replaceAll(/[^ぁ-ゖー]/gu,"");
  const sound=p=>kana(p.uCompare||p.uVoice);
  for(const p of deck){
   const word=prefixes[p.id], heard=sound(p).slice(0,word.length);
   assert.ok(kana(p.uVoice).startsWith(word));
   assert.equal(deck.filter(q=>sound(q).startsWith(heard)).length,1);
   assert.ok(deck.filter(q=>sound(q).startsWith(heard.slice(0,-1))).length>1);
  }
 }
 // 青札では「うかりける」が「う」で一意。100枚では「うか」が必要。
 assert.equal(K.prefixes(POEMS.filter(p=>p.color==="blue"))[74],"う");
 assert.equal(K.prefixes(POEMS)[74],"うか");
});
test("orange #44 and #95 are distinguished at the third sound in learning and tournament",()=>{
 const a=POEMS.find(x=>x.id===44), b=POEMS.find(x=>x.id===95), y=POEMS.find(x=>x.id===60);
 assert.match(a.upper,/^逢ふことの/);
 assert.match(a.uVoice,/^おうことの/);
 assert.match(POEMS.find(x=>x.id===56).lVoice,/おうこともがな$/);
 const p=K.prefixes(POEMS.filter(x=>x.color==="orange"));
 assert.equal(p[44],"おうこ");assert.equal(p[95],"おおけ");
 assert.equal(GM.cue(a).start,p[44]); assert.equal(GM.cue(b).start,p[95]);
 assert.match(GM.cue(a).goro,/おうこ/); assert.match(GM.cue(b).goro,/おおけ/);
 const g=makeGame({poems:POEMS,color:"orange"});assert.equal(g.prefix[44],p[44]);assert.equal(g.prefix[95],p[95]);
 assert.equal(y.color,"yellow");assert.equal(g.prefix[60],undefined);
 assert.equal(K.prefixes(POEMS)[60],"おおえ");
});
test('the same timed lead drives the preview and single award: late correct, out-of-order delivery, ties and foul inheritance',()=>{
 const make=()=>{const g=start();return [g,K.next(g)];};
 {
  const [g,t]=make();
  assert.equal(K.touch(g,0,t.slot,700),'correct');
  assert.equal(K.touch(g,1,t.slot,715),'correct');
  assert.deepEqual(plain(K.claim(g)),{winner:0,tied:false});
  K.finish(g);K.finish(g);
  assert.deepEqual(plain(g.score),[1,0]);
 }
 {
  const [g,t]=make();
  K.touch(g,0,t.slot,700);K.touch(g,1,t.slot,699);
  assert.deepEqual(plain(K.claim(g)),{winner:1,tied:false});
  K.finish(g);assert.deepEqual(plain(g.score),[0,1]);
 }
 {
  const [g,t]=make();
  K.touch(g,1,t.slot,700);K.touch(g,0,t.slot,700.5);
  assert.deepEqual(plain(K.claim(g)),{winner:null,tied:true});
  assert.equal(K.finish(g),'dispute');
  assert.deepEqual(plain(g.score),[0,0]);
 }
 {
  const [g,t]=make();
  K.touch(g,1,t.slot,700);K.touch(g,0,t.slot,720);
  assert.deepEqual(plain(K.claim(g)),{winner:1,tied:false});
  assert.equal(K.touch(g,1,g.board.findIndex((id,i)=>id!=null&&i!==t.slot),750),'foul');
  assert.deepEqual(plain(K.claim(g)),{winner:0,tied:false});
  K.finish(g);assert.deepEqual(plain(g.score),[1,0]);
 }
});

test('six practice levels give progressively stronger opposition for the same player',()=>{
 const levels=['intro','relaxed','easy','normal','hard','expert'];
 const stats=levels.map(speed=>{
  const g=start();
  g.speed=speed;
  g.practice=true;
  const t=K.next(g), profile=K.cpuLevel(speed);
  let hits=0, cpuWins=0, misses=0;
  for(let i=0;i<1000;i++){
   const draw=(i+.5)/1000;
   g.rand=()=>draw;
   const slot=K.cpuMove(g);
   if(slot==null)misses++;
   const [base,spread]=profile.delay;
   const cpuAt=(profile.afterLower?5200:0)+base+spread*draw;
   if(slot===t.slot){
    hits++;
    // Model learners who can take from the opening or after hearing the lower phrase.
    const learnerAt=200+11000*((137*i)%1000)/1000;
    if(cpuAt<learnerAt)cpuWins++;
   }
  }
  return {profile,hits,cpuWins,misses};
 });
 assert.deepEqual(stats.map(s=>!!s.profile.afterLower),[true,true,false,false,false,false]);
 assert.equal(stats[0].profile.delay[0],4000);
 assert.ok(stats[0].misses>stats[1].misses && stats[1].misses>0);
 assert.deepEqual(stats.map(s=>s.hits),[230,450,670,850,970,997]);
 assert.ok(stats.every((s,i)=>i===0||s.cpuWins>stats[i-1].cpuWins),JSON.stringify(stats));
 assert.equal(K.cpuLevel('unrecognized'),K.cpuLevel('normal'));
});

test('a presented lead receives only one award, and a simultaneous contact cannot be committed',()=>{
 const g=start(), t=K.next(g);
 assert.equal(K.touch(g,1,t.slot,300),'correct');
 assert.equal(K.commit(g,1),true);
 const wrong=g.board.findIndex((id,i)=>id!=null&&i!==t.slot);
 assert.equal(K.touch(g,1,wrong,350),'ignored');
 assert.equal(K.touch(g,0,t.slot,340),'ignored');
 assert.equal(K.commit(g,1),false);
 K.finish(g);K.finish(g);
 assert.deepEqual(plain(g.score),[0,1]);

 const next=K.next(g);
 K.touch(g,0,next.slot,350);
 K.touch(g,1,next.slot,350.5);
 assert.equal(K.commit(g,0),false);
 assert.equal(K.finish(g),'dispute');
});
