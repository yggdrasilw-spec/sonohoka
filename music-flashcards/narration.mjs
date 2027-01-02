// Browser Japanese speech is deliberately separate from the musical audio engine.
export function speechText(text){
 const replacements=[['付点十六分','ふてんじゅうろくぶ'],['付点八分','ふてんはちぶ'],['付点四分','ふてんしぶ'],['付点二分','ふてんにぶ'],['十六分','じゅうろくぶ'],['八分音符','はちぶおんぷ'],['八分休符','はちぶきゅうふ'],['四分音符','しぶおんぷ'],['四分休符','しぶきゅうふ'],['二分音符','にぶおんぷ'],['二分休符','にぶきゅうふ'],['全音符','ぜんおんぷ'],['全休符','ぜんきゅうふ'],['ト音記号','トおんきごう'],['ヘ音記号','ヘおんきごう'],['階名','かいめい'],['音価','おんか'],['強弱','きょうじゃく'],['拍子','ひょうし'],['♯','シャープ'],['♭','フラット'],['1.5拍','いっぱく半'],['0.5拍','はんぱく'],['0.25拍','よんぶんのいちぱく'],['0.75拍','よんぶんのさんぱく']];
 for(const [from,to] of replacements)text=String(text).replaceAll(from,to);
 return text.replace(/([！？?!])。/g,'$1').replace(/。{2,}/g,'。');
}
export class JapaneseNarration{
 constructor(env=globalThis){this.env=env;this.active=null;this.lastError=null;this.lastCancelAt=0;}
 clear(item){clearTimeout(item.startTimer);clearTimeout(item.finishTimer);clearTimeout(item.retryTimer);}
 cancel(){
  const item=this.active;if(!item)return;
  this.active=null;this.clear(item);item.resolve('cancelled');
  this.lastCancelAt=Date.now();
  try{this.env.speechSynthesis?.cancel();}catch{}
 }
 speak(text){
  this.cancel();this.lastError=null;const synth=this.env.speechSynthesis,U=this.env.SpeechSynthesisUtterance;
  text=String(text).trim();if(!synth||!U||!text){this.lastError='api-unavailable';return Promise.resolve('unavailable');}
  // A voice list is asynchronous on mobile. Do not reject based on an empty
  // or partial result, nor force a stale voice object: let ja-JP select it.
  let voices=[];try{voices=synth.getVoices()||[];}catch{}
  const japanese=()=>{let list=voices;try{list=synth.getVoices()||list;}catch{}return list.filter(v=>/^ja(?:[-_]|$)/i.test(v.lang));};
  return new Promise(resolve=>{
   const item={resolve,attempt:0,startTimer:0,finishTimer:0,retryTimer:0,utter:null};this.active=item;
   const finish=(status,code=null)=>{if(this.active!==item)return;this.clear(item);this.active=null;this.lastError=code;resolve(status);};
   const begin=(useVoice=false)=>{
    if(this.active!==item)return;this.clear(item);item.attempt++;let started=false;
    const utter=new U(text);item.utter=utter;utter.lang='ja-JP';utter.rate=.94;utter.pitch=1;
    const ja=japanese(),voice=ja.find(v=>v.localService)||ja[0];if(useVoice&&voice)utter.voice=voice;
    const current=()=>this.active===item&&item.utter===utter;
    const fail=code=>{
     if(!current())return;this.clear(item);
     const recoverable=['start-timeout','canceled','interrupted','audio-busy','synthesis-failed','voice-unavailable','language-unavailable','unknown'].includes(code);
     if(item.attempt===1&&!started&&recoverable){
      // Detach old event handlers before cancel: Android may deliver the old
      // interrupted/canceled event after the next request is queued.
      item.utter=null;try{synth.cancel();}catch{}this.lastCancelAt=Date.now();
      item.retryTimer=setTimeout(()=>begin(code==='voice-unavailable'||code==='language-unavailable'),180);return;
     }
     finish('error',code);if(code==='start-timeout'){try{synth.cancel();}catch{}this.lastCancelAt=Date.now();}
    };
    const deadline=Math.max(12000,text.length*350);
    utter.onstart=()=>{if(!current())return;started=true;clearTimeout(item.startTimer);item.finishTimer=setTimeout(()=>{if(!current())return;finish('error','finish-timeout');try{synth.cancel();}catch{}this.lastCancelAt=Date.now();},deadline);};
    utter.onend=()=>{if(current())finish('end');};
    utter.onerror=e=>fail(e?.error||'unknown');
    item.startTimer=setTimeout(()=>fail('start-timeout'),6000);
    try{synth.speak(utter);}catch(e){fail(e?.name==='NotAllowedError'?'not-allowed':'unknown');}
   };
   const gap=Math.max(0,120-(Date.now()-this.lastCancelAt));if(gap)item.retryTimer=setTimeout(()=>begin(),gap);else begin();
  });
 }
}
