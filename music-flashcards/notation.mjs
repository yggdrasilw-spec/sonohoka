import {note,staffStep,hertz,signature,onsetBeats} from './music-core.mjs';
const S=15,BASE=125;
const xesc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;');
const glyph=(code,x,y,size=60,color='')=>'<text class="music" x="'+x+'" y="'+y+'" font-size="'+size+'"'+(color?' style="fill:'+color+'"':'')+'>'+String.fromCodePoint(code)+'</text>';
const line=(x1,y1,x2,y2,stroke='#172c37',w=1.5)=>'<line x1="'+x1+'" y1="'+y1+'" x2="'+x2+'" y2="'+y2+'" stroke="'+stroke+'" stroke-width="'+w+'"/>';
const svg=(body,W=440,H=190,label='五線譜')=>'<svg class="notation" viewBox="0 0 '+W+' '+H+'" role="img" aria-label="'+xesc(label)+'" xmlns="http://www.w3.org/2000/svg">'+body+'</svg>';
function staff(W=440,clef='treble',meter=null,key='C'){
 let b='';for(let i=0;i<5;i++)b+=line(26,BASE-i*S,W-24,BASE-i*S,'#485961',1);
 b+=glyph(clef==='bass'?0xe062:0xe050,34,BASE-(clef==='bass'?6:2)*S/2);
 let x=80;
 if(key==='G'||key==='D'){b+=glyph(0xe262,x,BASE-(clef==='bass'?6:8)*S/2,60);x+=17;if(key==='D'){b+=glyph(0xe262,x,BASE-(clef==='bass'?3:5)*S/2,60);x+=17;}}
 if(meter){b+='<text x="'+(x+7)+'" y="'+(BASE-2*S-2)+'" font-size="25" text-anchor="middle" font-weight="800">'+meter+'</text><text x="'+(x+7)+'" y="'+(BASE-S+9)+'" font-size="25" text-anchor="middle" font-weight="800">4</text>';}
 return {b,start:x+(meter?40:12)};
}
const restGlyph=d=>({4:0xe4e3,2:0xe4e4,1:0xe4e5,.5:0xe4e6,.25:0xe4e7}[Math.abs(d)]||0xe4e5);
function noteGlyph(n,clef,x,d=1,{accidental=true,highlight=false}={}){
 let dotted=[.75,1.5,3].includes(Math.abs(d)),len=dotted?Math.abs(d)/1.5:Math.abs(d);
 if(d<0||!n){let b=glyph(restGlyph(len),x,BASE-(len===4?3:2)*S);if(dotted)b+='<circle cx="'+(x+22)+'" cy="'+(BASE-2*S-4)+'" r="2.5"/>';return b;}
 const step=staffStep(n,clef),y=BASE-step*S/2;let b='';
 if(highlight)b+='<rect x="'+(x-19)+'" y="'+(y-17)+'" width="46" height="34" rx="9" fill="#d6eef8"/>';
 for(let k=-2;k>=step;k-=2)b+=line(x-5,BASE-k*S/2,x+23,BASE-k*S/2);
 for(let k=10;k<=step;k+=2)b+=line(x-5,BASE-k*S/2,x+23,BASE-k*S/2);
 if(accidental&&n.accidental)b+=glyph(n.accidental===1?0xe262:0xe260,x-21,y);
 b+=glyph(len>=4?0xe0a2:len>=2?0xe0a3:0xe0a4,x,y,60,highlight?'#096b9a':'');
 if(len<4){const up=step<=4,stemX=up?x+17:x+1,tip=y+(up?-49:49);b+=line(stemX,y,stemX,tip,'#172c37',2);if(len<=.5)b+=glyph(len<=.25?(up?0xe242:0xe243):(up?0xe240:0xe241),stemX,tip);}
 if(dotted)b+='<circle cx="'+(x+24)+'" cy="'+(y-(step%2===0?7:0))+'" r="2.6" fill="#172c37"/>';
 return b;
}
export function pitchSVG(n,clef='treble',highlight=false,key='C'){return svg(staff(440,clef,null,key).b+noteGlyph(n,clef,205,1,{highlight,accidental:!(key==='G'&&n.letter==='F'&&n.accidental===1)}),440,190,'五線譜の音符');}
export function durationSVG(q){let n=note('B',4);return svg(staff(440,'treble').b+noteGlyph(q.rest?null:n,'treble',204,q.rest?-q.beats:q.beats),440,190,'音符または休符の形');}
export function rhythmSVG(ds,{clef='treble',meter=4,key='C',notes=null,active=-1}={}){
 let span=ds.reduce((s,d)=>s+Math.abs(d),0),W=Math.max(440,Math.ceil(span*76+150)),{b,start}=staff(W,clef,meter,key);
 const size=Math.min(78,(W-start-46)/span),left=start+10;let pos=0;
 ds.forEach((d,i)=>{if(pos>0&&Math.abs(pos%meter)<1e-8)b+=line(left+size*pos-9,BASE-4*S,left+size*pos-9,BASE,'#172c37',1.8);let x=left+size*pos;let n=notes?notes[i]:note(clef==='bass'?'D':'B',clef==='bass'?3:4);b+=noteGlyph(n,clef,x,d,{accidental:!notes,highlight:active===i});pos+=Math.abs(d);});
 b+=line(W-25,BASE-4*S,W-25,BASE,'#172c37',1.8);return svg(b,W,190,'音符と休符の並び');
}
export function symbolVisual(q){
 const code={gClef:0xe050,fClef:0xe062,sharp:0xe262,flat:0xe260,natural:0xe261,fermata:0xe4c0}[q.symbol];
 if(code)return '<div class="theory-symbol music">'+String.fromCodePoint(code)+'</div>';
 if(q.symbol==='crescendo'||q.symbol==='decrescendo'){const a=q.symbol==='crescendo';return svg(line(90,a?88:62,350,a?62:88,'#172c37',4)+line(90,a?88:114,350,a?114:88,'#172c37',4),440,176,'強弱を示す記号');}
 if(['staccato','slur','tie','accent'].includes(q.symbol)){let b=staff(440,'treble').b;const n=note('G',4),n2=q.symbol==='tie'?n:note('A',4);b+=noteGlyph(n,'treble',145,1)+noteGlyph(n2,'treble',265,1);if(q.symbol==='staccato')b+='<circle cx="154" cy="142" r="3.8"/><circle cx="274" cy="135" r="3.8"/>';else if(q.symbol==='accent')b+='<path d="M141 140 L168 147 L141 154" fill="none" stroke="#172c37" stroke-width="3"/>';else b+='<path d="M155 139 Q217 168 275 '+(q.symbol==='tie'?139:132)+'" fill="none" stroke="#172c37" stroke-width="3"/>';return svg(b,440,190,'音符に付いた記号');}
 if(['staff','barline','endline','breath'].includes(q.symbol)){let b=staff(440).b;if(q.symbol==='barline')b+=line(225,65,225,125,'#172c37',2);if(q.symbol==='endline')b+=line(337,65,337,125,'#172c37',2)+line(345,65,345,125,'#172c37',5);if(q.symbol==='breath')b+=noteGlyph(note('G',4),'treble',160,1)+'<path d="M218 35L228 53L238 35" fill="none" stroke="#172c37" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/>'+noteGlyph(note('A',4),'treble',290,1);return svg(b,440,190,'楽譜の記号');}
 if(q.symbol==='repeat'){let b=staff(440).b; b+=line(102,65,102,125,'#172c37',4)+line(108,65,108,125,'#172c37',2)+line(350,65,350,125,'#172c37',2)+line(357,65,357,125,'#172c37',4);for(const x of [117,341])b+='<circle cx="'+x+'" cy="87.5" r="3"/><circle cx="'+x+'" cy="102.5" r="3"/>';return svg(b,440,190,'繰り返しを表す記号');}
 if(q.symbol==='endings'){let b=staff(440).b; b+='<path d="M90 59 V42 H240 V59 M250 59 V42 H395" stroke="#172c37" fill="none" stroke-width="2"/><text x="102" y="58" font-size="18">1.</text><text x="263" y="58" font-size="18">2.</text>';return svg(b,440,190,'かっこの記号');}
 if(q.category==='meter'){let b=staff(440).b;const [num,den]=q.symbol.split('/');b+='<text font-weight="bold" font-size="37" x="215" y="94" text-anchor="middle">'+num+'</text><text font-weight="bold" font-size="37" x="215" y="124" text-anchor="middle">'+den+'</text>';return svg(b,440,190,'拍子の記号');}
 return '<div class="theory-symbol" style="font-family:Georgia,serif;font-style:italic">'+xesc(q.symbol)+'</div>';
}
export class AudioEngine{
 constructor(){this.ctx=null;this.nodes=new Set();this.master=null;this.percussion=null;this.percussionLoading=null;this.hitSound='clap';this.epoch=0;}
 async ready(){if(!this.ctx){const C=window.AudioContext||window.webkitAudioContext;if(!C)throw new Error('音が使えません');this.ctx=new C();this.master=this.ctx.createGain();this.master.gain.value=.55;this.master.connect(this.ctx.destination);}if(this.ctx.state!=='running')await this.ctx.resume();return this.ctx;}
 async readyPercussion(){
  await this.ready();
  if(this.percussion)return;
  if(!this.percussionLoading)this.percussionLoading=Promise.all(['handclap.wav','djembe-hit.wav'].map(async file=>{
   const response=await fetch(new URL('./audio/'+file,import.meta.url));if(!response.ok)throw Error('Percussion audio unavailable');
   return this.ctx.decodeAudioData(await response.arrayBuffer());
  })).then(([clap,drum])=>{this.percussion={clap,drum};}).finally(()=>{this.percussionLoading=null;});
  await this.percussionLoading;
 }
 stop(){this.epoch++;for(const n of this.nodes){try{n.stop();}catch{}}this.nodes.clear();}
 tone(midi,t,d=.55,volume=.27,kind='piano'){
  const c=this.ctx;if(!c)return;const freq=hertz(midi),dur=Math.max(.06,d);
  // Local synthesis, no external audio: piano-like attack and natural decaying overtones;
  // sustained examples use a stable tone so note lengths are distinguishable.
  const partials=kind==='sustain'?[[1,1],[2,.12]]:[[1,1],[2,.30],[3,.13],[4,.065]];
  partials.forEach(([harmonic,amplitude])=>{const o=c.createOscillator(),g=c.createGain(),v=volume*amplitude/1.5;o.type='sine';o.frequency.value=freq*harmonic;g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(Math.max(.0002,v),t+.009);if(kind!=='sustain')g.gain.exponentialRampToValueAtTime(Math.max(.0002,v*.24),t+dur*.8);else g.gain.setValueAtTime(Math.max(.0002,v*.8),t+Math.min(.03,dur*.35));g.gain.exponentialRampToValueAtTime(.0001,t+dur+.035);o.connect(g);g.connect(this.master);this.nodes.add(o);o.onended=()=>{this.nodes.delete(o);o.disconnect();g.disconnect();};o.start(t);o.stop(t+dur+.045);});
 }
 click(t,accent=false,side=null,guide=false){
  if(!this.percussion)throw Error('Percussion audio not ready');
  const kind=guide?'drum':side===0?'clap':side===1?'drum':this.hitSound;
  const source=this.ctx.createBufferSource(),gain=this.ctx.createGain();source.buffer=this.percussion[kind];
  // A quiet, higher drum guide remains distinguishable from the student's actual hit.
  source.playbackRate.value=guide?1.65:1;
  gain.gain.value=guide?(accent?.30:.16):kind==='clap'?(accent?.95:.82):(accent?.65:.53);
  source.connect(gain);gain.connect(this.master);this.nodes.add(source);
  source.onended=()=>{this.nodes.delete(source);source.disconnect();gain.disconnect();};source.start(Math.max(t,this.ctx.currentTime));
 }
 async playPitch(n){const epoch=this.epoch;await this.ready();if(epoch!==this.epoch)return;this.stop();this.tone(n.midi,this.ctx.currentTime+.035,.65);}
 async playPattern(ds,bpm=80,kind='tap',ns=null,volume=.27,shouldPlay=()=>true){const epoch=this.epoch;await this.ready();if(epoch!==this.epoch||!shouldPlay())return null;if(kind==='tap')await this.readyPercussion();if(epoch!==this.epoch||!shouldPlay())return null;this.stop();let t=this.ctx.currentTime+.04,s=60/bpm;const start=t;ds.forEach((d,i)=>{if(d>0){if(kind==='tap')this.click(t,false);else this.tone(ns?.[i]?.midi??60,t,s*d*.94,volume,kind==='sustain'?'sustain':'piano');}t+=Math.abs(d)*s;});return {start,end:t};}
 async duration(q,bpm=80,compare=false){
  const epoch=this.epoch;
  if(q.rest)await this.ready();else await this.readyPercussion();
  if(epoch!==this.epoch)return null;
  this.stop();let t=this.ctx.currentTime+.08,s=60/bpm;
  if(q.rest){
   // One audible note BEFORE the rest, then absolute silence, then the next note.
   // The tone helper adds 45ms to its nominal duration; fit that release inside the preceding note.
   const before=compare?s:s/4,nextLength=s/4;
   const start=t+before,next=start+q.beats*s,end=next+nextLength;
   this.tone(60,t,before-.045,.28,'sustain');
   this.tone(64,next,nextLength-.045,.28,'sustain');
   return {before:t,start,next,end,beatSeconds:s,compare,epoch:this.epoch};
  }
  if(compare){this.click(t,true,null,true);this.tone(60,t,s*.95,.24,'sustain');t+=2*s;}
  for(let i=0;i<Math.max(1,Math.ceil(q.beats));i++)this.click(t+i*s,i===0,null,true);
  this.tone(60,t,q.beats*s*.97,.28,'sustain');
 }
 async example(q,bpm=80,compare=false){
  const epoch=this.epoch;await this.ready();if(q.example?.startsWith('meter'))await this.readyPercussion();if(epoch!==this.epoch)return;this.stop();let t=this.ctx.currentTime+.05,s=60/bpm,e=q.example;
  if(!e)return;const pitches=[60,62,64,67],plain=(time,beat=s,vol=.29,frac=.85)=>{pitches.forEach((m,i)=>this.tone(m,time+i*beat,beat*frac,vol,'sustain'));};
  const volumes={'very-soft':.065,'soft':.11,'medium-soft':.17,'medium-loud':.30,'loud':.43,'very-loud':.59};
  if(e in volumes){if(compare){plain(t);t+=5*s;}plain(t,s,volumes[e]);}
  else if(e==='crescendo'||e==='decrescendo'){if(compare){plain(t);t+=5*s;}pitches.forEach((m,i)=>this.tone(m,t+i*s,s*.85,e==='crescendo'?[.09,.18,.29,.47][i]:[.47,.29,.18,.09][i],'sustain'));}
  else if(e==='staccato'||e==='slur'||e==='accent'){if(compare){plain(t);t+=5*s;}pitches.forEach((m,i)=>this.tone(m,t+i*s,s*(e==='staccato'?.28:e==='slur'?.99:.85),e==='accent'&&i===1?.55:.28,'sustain'));}
  else if(e==='tie'){this.tone(60,t,2*s,.29,'sustain');if(compare){this.tone(60,t+3*s,s*.85,.29,'sustain');this.tone(60,t+4*s,s*.85,.29,'sustain');}}
  else if(e==='fermata'){this.tone(60,t,s,.29,'sustain');this.tone(60,t+2*s,s*2.6,.29,'sustain');}
  else if(['sharp','flat','natural'].includes(e)){this.tone(e==='natural'?61:60,t,s,.28);this.tone(e==='sharp'?61:e==='flat'?59:60,t+1.2*s,s,.28);}
  else if(e.startsWith('meter')){const n=Number(e.slice(5));for(let i=0;i<n*2;i++)this.click(t+i*(n===6?s/2:s),i%n===0||n===6&&i%3===0);}
  else if(e==='repeat'){plain(t);plain(t+s*4);}
  else if(['fast','walking','slow'].includes(e)){if(compare){plain(t,s);t+=5*s;}plain(t,60/(e==='fast'?132:e==='slow'?48:80));}
  else if(e==='rit'||e==='accel'){[0,1,2,3].forEach((i)=>{let beat=s*(e==='rit'?1+i*.26:1.65-i*.22);this.tone(pitches[i],t,beat*.85,.26,'sustain');t+=beat;});}
 }
 audioTime(offset=0){const c=this.ctx;if(!c)return 0;const ts=c.getOutputTimestamp?.();if(ts&&ts.performanceTime>0)return ts.contextTime+(performance.now()-ts.performanceTime)/1000-offset;return c.currentTime-offset;}
}
