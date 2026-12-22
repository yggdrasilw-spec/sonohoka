(() => {
 "use strict";
 const el=(tag,text='',cls='')=>{const n=document.createElement(tag);if(text)n.textContent=text;if(cls)n.className=cls;return n};
 const form=document.getElementById('gameForm');
 const open=el('button','対戦せず、札をおぼえる','action');open.type='button';open.id='learnOpen';form.append(open);
 const panel=el('dialog');panel.id='learnPanel';panel.setAttribute('aria-labelledby','learnTitle');
 const style=el('style');style.textContent=`
  #learnPanel{width:min(34rem,calc(100% - 1.5rem));max-height:calc(100dvh - 1.5rem);overflow:auto;border:1px solid #c5cdbb; border-radius:1.2rem; padding:clamp(1rem,4vw,2rem);color:#173628;background:#fbfcf5;box-sizing:border-box;box-shadow:0 1rem 3rem #1b302244}
  #learnPanel::backdrop{background:#152b2399}
  #learnPanel h2{margin:0} #learnPanel .learn-row{display:flex;flex-wrap:wrap;align-items:center;gap:.65rem;margin:.8rem 0}
  #learnPanel .learn-quote{font-size:clamp(1.15rem,4.6vw,1.65rem);font-weight:750;line-height:1.85;background:#eaf1e3;padding:.8rem 1rem;border-radius:.8rem;overflow-wrap:anywhere}
  #learnPanel .learn-answers{display:grid;gap:.55rem;margin:.9rem 0} #learnPanel .learn-answer{text-align:left;white-space:normal;min-height:49px}
  #learnPanel button:focus-visible,#learnPanel select:focus-visible{outline:3px solid #284c7d;outline-offset:3px}
  #learnPanel .learn-status{min-height:2.6em} #learnPanel .learn-count{color:#365b47}
  #learnOpen{margin-top:.8rem}
  #learnPanel .learn-cue{margin:.7rem 0}
  #learnPanel .learn-kimari{background:#ffdfa2;color:#362500;border-radius:.3em;padding:.08em .18em}
  #learnPanel .learn-choice-label{display:block;margin-top:.8rem}
  #learnPanel .learn-choice-label select{min-height:44px;font:inherit}
  #learnPanel .learn-pair{font-weight:800;font-size:1.1rem;margin:.4rem 0}
  #learnPanel .learn-cue input{display:block;box-sizing:border-box;width:100%;min-height:44px;font:inherit;padding:.4rem;border:1px solid #aabbaa;border-radius:.45rem;color:inherit;background:#fff}
  #learnPanel .learn-art{display:flex;justify-content:center;margin:.6rem 0;pointer-events:none}
  #learnPanel .learn-art img{display:block;max-width:85%;height:clamp(86px,22dvh,148px);object-fit:contain;border-radius:.55rem}
  @keyframes learned-art-entry{from{opacity:0;transform:translateY(.4rem)}to{opacity:1;transform:translateY(0)}}
  @media(prefers-reduced-motion:no-preference){#learnPanel .learn-art img{animation:learned-art-entry .45s ease-out both}}
 `;document.head.append(style); document.body.append(panel);
 const intro=el('header','', 'learn-row'), title=el('h2','札をおぼえる');title.id='learnTitle';
 const button=(label,fn,primary=false)=>{const x=el('button',label,'action'+(primary?' primary':''));x.type='button';x.onclick=fn;return x};
 intro.append(title,button('とじる',()=>panel.close()));panel.append(intro);
 const body=el('div');panel.append(body);
 const colors={blue:'青',yellow:'黄',green:'緑',pink:'桃',orange:'橙'};
 const pickColor=()=>new FormData(form).get('color')||'blue';
 let cards=[], all=[], i=0, weak=new Set(), memorized=new Set(), color='blue', voiceEpoch=0;
 let kimari={}, drill='verse';
 const kimariDrill=()=>drill==='kimari';
 const savedGoro=GM.load();
 const line=(t,cls)=>el('p',t,cls);
 const group=(...p)=>{const div=el('div','','learn-row');div.append(...p);return div};
 const render=(...x)=>body.replaceChildren(...x);
 const randomize=a=>{const b=[...a];for(let j=b.length-1;j>0;j--){const k=Math.floor(Math.random()*(j+1));[b[j],b[k]]=[b[k],b[j]];}return b};
 const speaker=()=>window.speechSynthesis;
 function hush(){voiceEpoch++; if(window.speechSynthesis)window.speechSynthesis.cancel();}
 function speak(t,status){
   const synth=speaker(), voice=synth?.getVoices().find(v=>v.localService&&/^ja(?:[-_]|$)/i.test(v.lang));
   if(!voice||typeof window.SpeechSynthesisUtterance!=='function'){status.textContent='端末内の日本語音声がないので、文字で確かめてね。';return;}
   hush();const epoch=voiceEpoch;
   const u=new SpeechSynthesisUtterance(t);u.lang=voice.lang||'ja-JP';u.voice=voice;u.rate=.84;
   u.onerror=()=>{if(epoch===voiceEpoch && panel.open)status.textContent='読めませんでした。文字で確かめてね。';};synth.speak(u);
 }
 function startPicker(){
   hush(); color=pickColor();const legend=line(colors[color]+'札。まず少ない枚数から。点数も時間制限もありません。');
   const count=el('label','覚える枚数 ');const select=el('select');select.setAttribute('aria-label','覚える枚数');
   for(const n of [3,5,10,20]){const o=el('option',n+'枚');o.value=String(n);select.append(o);}
   count.append(select);
   const mode=el('label','練習すること ','learn-choice-label'); const modeSelect=el('select');
   for(const [value,label] of [['verse','上の句と下の句'],['kimari','決まり字（きまりじ）']]){
     const option=el('option',label);option.value=value;modeSelect.append(option);
   }
   modeSelect.value=drill;mode.append(modeSelect);
   render(legend,mode,group(count,button('始める',()=>{
     drill=modeSelect.value;let data=GS.read();all=POEMS.filter(x=>x.color===color);kimari=K.prefixes(all);
     const weakPrior=all.filter(p=>!data.cards[p.id]?.checked).sort((a,b)=>{const rank=p=>{const s=data.cards[p.id];return (s?.read??0)-(s?.win??0);};return rank(b)-rank(a)});
     cards=[...weakPrior,...all.filter(p=>data.cards[p.id]?.checked)].slice(0,Number(select.value));
     i=0;weak=new Set();memorized=new Set();study();
   },true)));
 }
 function markedReading(p){
   const prefix=kimari[p.id], node=line('','learn-quote');
   let end=0,kana=0;for(const ch of p.uVoice){end+=ch.length;if(/[ぁ-ゖー]/u.test(ch)&&++kana===prefix.length)break;}
   node.append(el('mark',p.uVoice.slice(0,end),'learn-kimari'),p.uVoice.slice(end));
   return node;
 }
 function memoryTip(p,editable){
   const n=el('details','','learn-cue');n.append(el('summary','おぼえるコツ'));
   const c=GM.cue(p);
   n.append(line('聞こえる音「'+c.start+'」 → 札のはじめ「'+c.finish+'」','learn-pair'));
   if(c.goro)n.append(line('語呂：'+c.goro),line('歌の意味ではなく、札を見つけるためのヒントです。','note'));
   const own=line(savedGoro[p.id]?'自分の語呂：'+savedGoro[p.id]:'','note');
   if(savedGoro[p.id]||editable)n.append(own);
   if(editable){
     const label=el('label','自分の語呂を作る（この端末だけ）');
     const field=el('input');field.type='text';field.maxLength=80;field.value=savedGoro[p.id]||'';
     label.append(field);n.append(label,button('語呂を保存',()=>{
       GM.write(savedGoro,p.id,field.value);
       own.textContent=savedGoro[p.id]?'自分の語呂：'+savedGoro[p.id]:'自分の語呂を消しました。';
     }));
   }
   return n;
 }
 function speechCue(p){
   return HYAKUNIN_PRONUNCIATION[p.id][0].replaceAll(' ','').slice(0,kimari[p.id].length);
 }
 function study(){
   hush();
   const p=cards[i]; if(!p)return startPicker();
   const hint=group(button('決まり字を聞く',()=>speak(speechCue(p),status)));
   const explanation=line('同じ色の20枚の中で、どの札か分かる最初の音です。','note');
   let show=false;const upper=line(p.upper,'learn-quote'),low=line('','learn-quote');low.hidden=true;
   const status=line('','learn-status');status.setAttribute('aria-live','polite');
   const flip=button('下の句を見る',()=>{
     show=!show; low.hidden=!show;low.textContent=show?p.lower:'';
     flip.textContent=show?'下の句をかくす':'下の句を見る';
   },true);
   const t=button('上の句を聞く',()=>speak(HYAKUNIN_PRONUNCIATION[p.id][0],status));
   const lowerAudio=button('下の句を聞く',()=>{if(!show)flip.click();speak(HYAKUNIN_PRONUNCIATION[p.id][1],status);});
   const back=button('前の札',()=>{i--;study();});back.disabled=i===0;
   const next=button(i+1===cards.length?'確かめる練習へ':'次の札',()=>{if(++i>=cards.length){i=0;quiz();}else study();});
   render(line('まず札を見ておぼえる　'+(i+1)+' / '+cards.length,'learn-count'),upper,
     ...(kimariDrill()?[explanation,markedReading(p),hint]:[]),
     low,group(t,flip,lowerAudio),memoryTip(p,true),status,group(back,next));
   flip.focus({preventScroll:true});
 }
 function illustrate(p,host){
   if(!document.getElementById('showPoemArt')?.checked||!navigator.onLine||p.id<1||p.id>100)return;
   const pic=document.createElement('img');pic.alt='';pic.referrerPolicy='no-referrer';pic.decoding='async';
   pic.onload=()=>{if(host.isConnected&&panel.open)host.append(pic);};
   pic.src='https://yggdrasilw-spec.github.io/sonohoka/hyakunin-flashcards/images/'+String(p.id).padStart(3,'0')+'.jpg';
 }
 function quiz(){
   hush();
   const p=cards[i];if(!p){finish();return;}
   const status=line('','learn-status');status.setAttribute('role','status');
   const short=kimariDrill(), cue=kimari[p.id];
   const upper=line(short?'決まり字だけで、札を見つけよう。':'音を聞くか、上の句を見て考えよう。','learn-quote');
   const view=button(short?'決まり字を見る':'上の句を見る',()=>{upper.textContent=short?cue:p.upper;});
   const voice=button(short?'決まり字を聞く':'上の句を聞く',()=>speak(short?speechCue(p):HYAKUNIN_PRONUNCIATION[p.id][0],status),true);
   const reveal=line('','note');reveal.hidden=true;
   const ans=el('div','','learn-answers');
   const art=el('div','','learn-art');art.setAttribute('aria-hidden','true');
   const others=randomize(cards.filter(x=>x.id!==p.id));
   const ids=new Set(others.map(x=>x.id));others.push(...randomize(all.filter(x=>x.id!==p.id&&!ids.has(x.id))));
   let found=false;
   const next=button(i+1===cards.length?'練習のまとめ':'次の札',()=>{i++;quiz();});next.disabled=true;
   const mark=button('この札を「覚えた」にする',()=>{
    const s=GS.read();if(!s.cards[p.id]?.checked)GS.toggle(s,p.id);mark.textContent='「覚えた」にしました';mark.disabled=true;
   });mark.hidden=true;
   for(const x of randomize([p,...others.slice(0,2)])){
     const b=button(x.lower,()=>{
       if(found)return;
       if(x.id!==p.id){
        weak.add(p.id);b.disabled=true;status.textContent='もう一度、ゆっくり選ぼう。';ans.querySelector('button:not([disabled])')?.focus();return;
       }
       found=true;memorized.add(p.id);for(const item of ans.children)item.disabled=true;
       upper.textContent=short?cue:p.upper;
       if(short){reveal.hidden=false;reveal.textContent=p.upper;}
       status.textContent='見つけたね。 '+p.lower;illustrate(p,art);next.disabled=false;mark.hidden=false;next.focus();
     });b.classList.add('learn-answer');ans.append(b);
   }
   render(line((short?'決まり字でとる':'下の句を見つける')+'　'+(i+1)+' / '+cards.length,'learn-count'),upper,group(voice,view),ans,memoryTip(p,false),status,reveal,group(mark,next),art);voice.focus({preventScroll:true});
 }
 function finish(){
   hush();const set=cards.filter(x=>weak.has(x.id));
   const choices=[button('枚数を選びなおす',startPicker)];
   if(set.length)choices.unshift(button('迷った札 '+set.length+'枚をもう一度',()=>{cards=set;i=0;weak=new Set();memorized=new Set();study();},true));
   render(line(memorized.size+'枚の下の句を見つけたよ。','learn-quote'),
     line(set.length?'迷った札だけで練習できます。':'できた札を、次は音だけで試してみよう。'),group(...choices));
   choices[0].focus();
 }
 panel.addEventListener('close',()=>{hush();form.dispatchEvent(new Event('change',{bubbles:true}));open.focus();});
 open.onclick=()=>{panel.showModal();startPicker();panel.querySelector('select')?.focus();};
})();
