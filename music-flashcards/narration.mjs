// Browser Japanese speech is deliberately separate from the musical audio engine.
export function speechText(text){
 const replacements=[['付点十六分','ふてんじゅうろくぶ'],['付点八分','ふてんはちぶ'],['付点四分','ふてんしぶ'],['付点二分','ふてんにぶ'],['十六分','じゅうろくぶ'],['八分音符','はちぶおんぷ'],['八分休符','はちぶきゅうふ'],['四分音符','しぶおんぷ'],['四分休符','しぶきゅうふ'],['二分音符','にぶおんぷ'],['二分休符','にぶきゅうふ'],['全音符','ぜんおんぷ'],['全休符','ぜんきゅうふ'],['ト音記号','トおんきごう'],['ヘ音記号','ヘおんきごう'],['階名','かいめい'],['音価','おんか'],['強弱','きょうじゃく'],['拍子','ひょうし'],['♯','シャープ'],['♭','フラット'],['1.5拍','いっぱく半'],['0.5拍','はんぱく'],['0.25拍','よんぶんのいちぱく'],['0.75拍','よんぶんのさんぱく']];
 for(const [from,to] of replacements)text=String(text).replaceAll(from,to);
 return text;
}
export class JapaneseNarration{
 constructor(env=globalThis){this.env=env;this.active=null;}
 cancel(){
  const item=this.active;if(!item)return;this.active=null;clearTimeout(item.timer);item.resolve('cancelled');
  try{this.env.speechSynthesis?.cancel();}catch{}
 }
 speak(text){
  this.cancel();const synth=this.env.speechSynthesis,U=this.env.SpeechSynthesisUtterance;
  if(!synth||!U||!String(text).trim())return Promise.resolve('unavailable');
  let voices=[];try{voices=synth.getVoices();}catch{}
  const ja=voices.filter(v=>/^ja(?:-|$)/i.test(v.lang));if(voices.length&&!ja.length)return Promise.resolve('unavailable');
  const voice=ja.find(v=>v.localService)||ja[0];
  return new Promise(resolve=>{
   const utter=new U(text);utter.lang='ja-JP';utter.rate=.94;utter.pitch=1;if(voice)utter.voice=voice;
   const item={resolve,timer:0};this.active=item;
   const finish=status=>{if(this.active!==item)return;this.active=null;clearTimeout(item.timer);resolve(status);};
   utter.onend=()=>finish('end');utter.onerror=()=>finish('error');
   item.timer=setTimeout(()=>{finish('error');try{synth.cancel();}catch{}},Math.max(12000,String(text).length*280));
   try{synth.speak(utter);}catch{finish('error');}
  });
 }
}
