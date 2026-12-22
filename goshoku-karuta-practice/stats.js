"use strict";
const GS = (() => {
 const KEY="goshoku-karuta-v1-practice";
 const empty=()=>({cards:{}});
 const counted=new WeakMap();
 function read(){
   try {
    const s=JSON.parse(localStorage.getItem(KEY)||"{}");
    const state=empty();
    for(const id of Object.keys(s.cards??{})){
     if(!/^\d{1,3}$/.test(id)||Number(id)<1||Number(id)>100)continue;
     const p=s.cards[id]; if(!p||typeof p!=="object")continue;
     const count=(k)=>Number.isInteger(p[k])&&p[k]>=0 ? Math.min(1e6,p[k]):0;
     state.cards[id]={read:count("read"),win:count("win"),hintWin:count("hintWin"),checked:p.checked===true,
       bestMs:Number.isFinite(p.bestMs)&&p.bestMs>0&&p.bestMs<=120000?p.bestMs:null};
    }
    return state;
   }catch{return empty();}
 }
 function save(s){try{localStorage.setItem(KEY,JSON.stringify(s));}catch{}}
 function card(s,id){return s.cards[id]??(s.cards[id]={read:0,win:0,bestMs:null,hintWin:0,checked:false});}
 function toggle(s,id){if(Number.isInteger(id)&&id>=1&&id<=100){const a=card(s,id);a.checked=!a.checked;save(s);}return s;}
 function record(s,g,elapsedMs){
   const t=g?.turn;
   if(!t?.resolved||t.blank||!Number.isInteger(t.id)||t.id<1||t.id>100||counted.get(g)===t) return false;
   counted.set(g,t);
   const a=card(s,t.id);
   if(g.practice){if(t.winner===1)a.hintWin++;}
   else{
    if(t.available?.[1]!==false)a.read++;
    if(t.winner===1){
     a.win++;
     if(Number.isFinite(elapsedMs)&&elapsedMs>0&&elapsedMs<=120000){
      a.bestMs=Math.min(a.bestMs??Infinity,Math.round(elapsedMs));
     }
    }
   }
   save(s);return true;
 }
 function rows(s,color){
   const group=POEMS.filter(p=>p.color===color);const pre=K.prefixes(group);
   return group.map(p=>({id:p.id,upper:p.upper,lower:p.lower,prefix:pre[p.id],color,
     read:s.cards[p.id]?.read??0,win:s.cards[p.id]?.win??0,bestMs:s.cards[p.id]?.bestMs??null,
     hintWin:s.cards[p.id]?.hintWin??0,learned:s.cards[p.id]?.checked===true,checked:s.cards[p.id]?.checked===true}));
 }
 function tip(s,color){
  const items=rows(s,color);
  const pick=items.filter(c=>!c.checked).sort((a,b)=>((b.read-b.win)-(a.read-a.win))||b.read-a.read||a.id-b.id)[0];
  if(!pick) return "ぜんぶの札を覚えたら、並べ方を変えて音だけで試そう。";
  if(!pick.read) return "まず「"+pick.prefix+"」で始まる札を一枚。上の句の最初と、取り札の最初をつないで覚えよう。";
  if(pick.read>pick.win) return "次は「"+pick.prefix+"」の札。音を聞いて取り札の場所を一度思い出してから、相手と対戦しよう。";
  return "今度は「"+pick.prefix+"」の札を、盤面のちがう場所に置いて取れるか試そう。";
 }
 function reset(){const s=empty();save(s);return s;}
 return {read,rows,toggle,record,tip,reset};
})();
