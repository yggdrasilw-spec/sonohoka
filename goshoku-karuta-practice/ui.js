(() => {
  'use strict';
  const byId = id => document.getElementById(id);
  const map = new Map(POEMS.map(p => [Number(p.id), p]));
  const OPEN = {
    // 『古今和歌集』仮名序。小倉の百首には含まれない。
    previewUpper:'難波津に 咲くやこの花 冬ごもり',
    previewLower:'今は春べと 咲くやこの花',
  };
  const OPENING_SPEECH = ['ナニワズニ、サクヤコノハナ、フユゴモリ', 'イマワハルベト、サクヤコノハナ'];
  const names = {blue:'青', yellow:'黄', green:'緑', pink:'桃', orange:'橙'};
  const roster = {
    easy:{id:'koharu',name:'こはる',tag:'3・ゆっくり',motto:'じっくり聞いてから取るよ。',start:'一緒に、よく聞いてみよう。',won:'最後までよく聞けたよ。',lost:'もう一度、一緒にやってみよう。',bg:'#f5d8b5',hair:'#503329',shirt:'#af5e42',cut:'M14 37Q7 13 32 9q24 0 21 31l-7 7-4-24Q28 35 20 24l-1 23Z'},
    normal:{id:'aoi',name:'あおい',tag:'4・ふつう',motto:'札をよく覚える、堅実派。',start:'札の場所をよく覚えておこう。',won:'覚えた並びが役立ったね。',lost:'次は、もう少し早く見つけたいな。',bg:'#dae9ef',hair:'#293747',shirt:'#436781',cut:'M13 35Q14 9 28 9q22-6 27 27l-11-10-5-10-6 12-11 4-2 8Z'},
    hard:{id:'hayate',name:'はやて',tag:'5・はやい',motto:'決まり字を聞いたら、すばやく取るよ。',start:'耳をすませて。さあ、勝負だ。',won:'一瞬の差だったな。',lost:'いい反応だった。次も勝負しよう。',bg:'#dce8cb',hair:'#31372d',shirt:'#456441',cut:'M13 34 9 26l9-3-1-10 10 2 6-8 6 6 11-1-2 8 8 8-7 11-6-9-19-5-5 13Z'},
  };
  roster.intro={...roster.easy,id:'hina',name:'ひな',tag:'1・はじめて',motto:'下の句のあと、札をゆっくり探せるよ。',start:'聞き終わったら、ゆっくり探そう。',bg:'#fae2c8',shirt:'#976369'};
  roster.relaxed={...roster.normal,id:'nagi',name:'なぎ',tag:'2・じっくり',motto:'下の句を聞き終わってから探すよ。',start:'下の句も、よく聞いてみよう。',bg:'#e3e3f0',shirt:'#62578a'};
  roster.expert={...roster.hard,id:'akari',name:'あかり',tag:'6・とてもはやい',motto:'決まり字が聞こえたらすぐに取るよ。',start:'聞こえたら、すぐに取ろう。',bg:'#f4e2b3',shirt:'#845626'};
  const contestSpeeds=['easy','normal','hard'];
  const svg = (p, mood = '') =>
    '<svg viewBox="0 0 64 64" aria-hidden="true" focusable="false" xmlns="http://www.w3.org/2000/svg"><rect width="64" height="64" rx="15" fill="'+p.bg+'"/><path d="M7 64c1-13 12-17 25-17s24 4 25 17" fill="'+p.shirt+'"/><path d="M26 42v8q6 6 12 0v-8" fill="#d68160"/><ellipse cx="32" cy="30" rx="17" ry="20" fill="#f3bc94"/><path d="'+p.cut+'" fill="'+p.hair+'"/><g fill="#332e28"><ellipse cx="26" cy="34" rx="1.25" ry="1.8"/><ellipse cx="39" cy="34" rx="1.25" ry="1.8"/></g><path d="'+(mood==='won'?'M28 41q4 7 9 0Z':mood==='lost'?'M29 44q4-4 8-1':'M29 42q4 3 8 0')+'" fill="'+(mood==='won'?'#803d35':'none')+'" stroke="#853f35" stroke-width="1.4" stroke-linecap="round"/></svg>';
  const statsAvailable=typeof GS!=='undefined';
  let rhythm=K.timing();
  let stats=statsAvailable?GS.read():null, recordedTurn=null, turnStarted=0, playerTapAt=null, startRows=[], cleanCaptures=0;
  let g = null, token = 0, cpuAt = null, voice = null, sound = false, voiceInterrupted = false;
  let canTouch=false, canGlow = false, peek = false, selectedSlot = null, memoryStarted = 0, memoryTimer = 0;
  let cardTouch=null, handledTouch=null, lifted=null, releasePendingTap=null;
  const previewSettleMs=12;
  let speaking = null, controlsPhase = ''; const tiles = [], captureAnimations = new Set();
  const dealAnimations = new Set(), layoutAnimations = new Set();
  const reducedMotion = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)') || {matches:false};
  const takeAudio = /*APP_TAKE_AUDIO*/ {assignments:{},clips:{}};
  const takeBuffers=new Map(), takeLoading=new Set();
  let takeContext=null, activeTake=null, voiceLookupCancel=null;
  const synth = typeof window.speechSynthesis!=='undefined' ? window.speechSynthesis : null;
  const now = () => performance.now();
  const ready = () => typeof window.SpeechSynthesisUtterance === 'function' && synth;
  const getVoices = () => ready() ? synth.getVoices() : [];
  const localJapanese = list => list.find(v=>v.localService===true && /^ja(?:[-_]|$)/i.test(v.lang)) || null;
  const getVoice = () => localJapanese(getVoices());
  function waitForVoiceList(){
    if(!ready() || !synth.addEventListener || !synth.removeEventListener)return Promise.resolve(null);
    return new Promise(resolve=>{
      function finish(result){
        clearTimeout(timer);
        synth.removeEventListener('voiceschanged',changed);
        voiceLookupCancel=null;
        resolve(result);
      }
      function changed(){
        const list=getVoices();
        if(list.length)finish(localJapanese(list));
      }
      const timer=setTimeout(()=>finish(getVoice()),1200);
      voiceLookupCancel=()=>finish(null);
      synth.addEventListener('voiceschanged',changed);
      changed(); // The list may have loaded while start and listener registration were in flight.
    });
  }
  const normalizeLength = s => Array.from(s.normalize('NFKC').replace(/[\s、。・，．]/gu,'')).length;
  function wait(ms){return new Promise(r=>setTimeout(r,Math.max(0,ms)))}
  const motionEnabled = () => byId('gentleMotion').checked && !reducedMotion.matches;
  function takeCueId(){
    const character=(roster[g?.speed]||roster.normal).id;
    return takeAudio.assignments[character];
  }
  function prepareTakeAudio(){
    if(!sound)return;
    const Context = window.AudioContext || window.webkitAudioContext;
    if(!Context)return;
    try {
      takeContext ??= new Context();
      if(takeContext.state==='suspended')void takeContext.resume().catch(()=>{});
      for(const id of [takeCueId(),'swipe']){
        if(!takeAudio.clips[id]||takeBuffers.has(id)||takeLoading.has(id))continue;
        const bytes=Uint8Array.from(atob(takeAudio.clips[id]),c=>c.charCodeAt(0));
        takeLoading.add(id);
        void takeContext.decodeAudioData(bytes.buffer).then(buffer=>{takeBuffers.set(id,buffer);},()=>{}).finally(()=>{takeLoading.delete(id);});
      }
    } catch {} // Sound effects never hold up or interrupt the verse.
  }
  function stopTakeAudio(){
    const take=activeTake;
    if(take){try{take.source.stop();}catch{}finally{take.finish();}}
  }
  function playTakeAudio(epoch,side){
    const buffer=takeBuffers.get(side===0?takeCueId():'swipe');
    if(epoch!==token || !sound || voiceInterrupted || !buffer || takeContext?.state!=='running')return;
    stopTakeAudio();
    try {
      const source=takeContext.createBufferSource(), volume=takeContext.createGain();
      source.buffer=buffer;volume.gain.value=.44;
      let finish;
      const done=new Promise(resolve=>{finish=resolve;});
      const take={source,finish(){
        if(activeTake!==take)return;
        activeTake=null;clearTimeout(watchdog);source.disconnect();volume.disconnect();finish();
      }};
      // Current cues are shorter than half a second. Don't stall if the audio
      // system is suspended or never delivers its ended event.
      const watchdog=setTimeout(stopTakeAudio,Math.min(500,Math.ceil(buffer.duration*1000)+35));
      activeTake=take;
      source.onended=take.finish;
      source.connect(volume);volume.connect(takeContext.destination);source.start();
      return done;
    } catch { stopTakeAudio(); }
  }
  const rpsHands={rock:['✊','グー'], scissors:['✌️','チョキ'], paper:['✋','パー']};
  let rpsPopupTimer=0, rpsSound=null;
  function hideRpsPopup(){
    clearTimeout(rpsPopupTimer);rpsPopupTimer=0;
    byId('rpsPopup').hidden=true;
    assign('rpsAnnounce','');
  }
  function stopRpsSound(){rpsSound?.finish();}
  function rpsChime(winner){
    if(!sound||voiceInterrupted)return null;
    prepareTakeAudio(); // Called from the hand button, so a fresh gesture can unlock audio.
    const ctx=takeContext;
    if(!ctx||ctx.state==='closed'||typeof ctx.createOscillator!=='function')return null;
    stopRpsSound();
    const notes=winner===null?[520,520]:winner===1?[520,780]:[620,415];
    const osc=ctx.createOscillator(), gain=ctx.createGain();
    const time=ctx.currentTime;
    let release;
    const done=new Promise(resolve=>{release=resolve;});
    const cue={finish(){
      if(rpsSound!==cue)return;
      rpsSound=null;clearTimeout(cue.timeout);
      try{osc.stop();}catch{}
      osc.disconnect();gain.disconnect();release();
    }};
    rpsSound=cue;
    try{
      osc.type='sine';
      osc.frequency.setValueAtTime(notes[0],time);osc.frequency.setValueAtTime(notes[1],time+.08);
      gain.gain.setValueAtTime(0,time);
      for(const start of [time,time+.08]){
        gain.gain.linearRampToValueAtTime(.13,start+.009);
        gain.gain.linearRampToValueAtTime(0,start+.065);
      }
      osc.connect(gain);gain.connect(ctx.destination);
      osc.onended=cue.finish;
      cue.timeout=setTimeout(cue.finish,180);
      osc.start(time);osc.stop(time+.149);
      return done;
    }catch{cue.finish();return null;}
  }
  function showRpsPopup(result){
    if(!result)return null;
    const {player,cpu,winner}=result;
    const [playerHand,playerName]=rpsHands[player], [cpuHand,cpuName]=rpsHands[cpu];
    const label=winner===null?'あいこ。もういっかい！':winner===1?'あなたの かち！':'CPUの かち！';
    assign('rpsPlayerHand',playerHand);assign('rpsPlayerName',playerName);
    assign('rpsCpuHand',cpuHand);assign('rpsCpuName',cpuName);assign('rpsResult',label);
    const popup=byId('rpsPopup');
    popup.dataset.result=winner===null?'tie':winner===1?'player':'cpu';popup.hidden=false;
    assign('rpsAnnounce','じぶんは'+playerName+'。CPUは'+cpuName+'。'+label);
    clearTimeout(rpsPopupTimer);rpsPopupTimer=setTimeout(hideRpsPopup,2600);
    return rpsChime(winner);
  }
  function cancelDeal(){for(const animation of dealAnimations)animation.cancel();dealAnimations.clear();}
  function cancelAll(){
    voiceLookupCancel?.();
    clearLift();cardTouch=null;releasePendingTap?.();
    hideRpsPopup();stopRpsSound();
    cancelDeal();cancelLayout();stopTakeAudio();
    for(const animation of captureAnimations){animation.cancel();animation.oncancel?.();}
    if (speaking) speaking.finish(false);
    if(ready()) synth.cancel();
    if(cpuAt!==null) clearTimeout(cpuAt); cpuAt=null;
    if(memoryTimer) clearInterval(memoryTimer); memoryTimer=0;
  }
  function readPart(line, epoch, heard, onStart){
    if(!sound || !voice || !ready() || epoch!==token || voiceInterrupted) return Promise.resolve(false);
    return new Promise(resolve=>{
      const u = new SpeechSynthesisUtterance(line);
      u.voice=voice; u.lang=voice.lang || 'ja-JP'; u.rate=rhythm.rate;
      let done=false;
      const finish=ok=>{
        if(done)return;
        done=true; clearTimeout(watchdog);
        if(speaking?.utterance===u) speaking=null;
        resolve(ok);
      };
      const watchdog=setTimeout(()=>{
        finish(false);
        // Never march the board on silently if the device's speech service stalled.
        if(epoch===token) {voiceInterrupted=true; synth.cancel();}
      },22000);
      let didStart=false;
      const started=()=>{
        if(epoch!==token || done)return false;
        if(!didStart){didStart=true;onStart?.();}
        return true;
      };
      u.onstart=started;
      u.onboundary = e=>{
        if(!started() || !heard || !Number.isFinite(e.charIndex))return;
        heard(normalizeLength(line.slice(0,e.charIndex)));
      };
      u.onend=()=>finish(true);
      u.onerror=()=>finish(false);
      speaking={utterance:u,finish};
      try { synth.speak(u); } catch { finish(false); }
    });
  }
  function showError(msg){
    const e=byId('setupError'); e.textContent=msg; e.hidden=!msg;
  }
  function showRead(text){
    const el=byId('readout'); el.hidden=!text; el.textContent=text||'';
  }
  function opp(){
    return roster[g?.speed] || roster[new FormData(byId('gameForm')).get('speed')] || roster.normal;
  }
  const speedPick=()=>new FormData(byId('gameForm')).get('speed')||'normal';
  function assign(name,text){ const e=byId(name); if(e.textContent!==text)e.textContent=text; }
  function status(line){assign('compactStatus',line)}
  function controlItems() { return byId('controls'); }
  function act(label,callback, primary=false){
    const elem=document.createElement('button'); elem.type='button';
    elem.className='action'+(primary?' primary':''); elem.textContent=label;
    elem.addEventListener('click',callback); return elem;
  }
  function controls(...parts){
    const row=document.createElement('div');row.className='actions';
    row.append(...parts);controlItems().replaceChildren(row);
  }
  function help(txt){assign('caption',txt)}
  function renderStats(details,color){
    if(!statsAvailable||!details?.open)return;
    stats=GS.read();
    const host=details.querySelector('.stats-content');
    const rows=GS.rows(stats,color);
    const make=(t,v)=>{const x=document.createElement(t);x.textContent=v;return x;};
    const caption=make('p',(names[color]||'')+'札・20枚。光るヒントを使わず、大会ルールの音だけで取った記録です。');
    caption.className='stats-summary';
    const strategy=make('p','次の作戦：'+(GS.tip(stats,color)||'まずは同じ色で、音を聞きながら遊んでみよう。'));
    strategy.className='strategy-text';
    const table=make('table','');table.className='stats-table';
    const thead=table.createTHead(),top=thead.insertRow();
    for(const t of ['札と決まり字','覚えた','音だけで取れた','最速']){const th=make('th',t);th.scope='col';top.append(th);}
    const body=table.createTBody();
    for(const r of rows){
      const tr=body.insertRow();
      const name=make('th',r.upper||'');name.scope='row';
      const lower=make('span',(r.prefix?'決まり字：'+r.prefix+' ／ ':'')+(r.lower||''));lower.className='poem-name';name.append(lower);tr.append(name);
      const td=tr.insertCell(),label=make('label',''),check=make('input','');label.className='check-label';check.type='checkbox';check.checked=Boolean(r.checked);check.setAttribute('aria-label',r.upper+'を覚えた');
      check.addEventListener('change',()=>{stats=GS.toggle(stats,r.id)||stats;});label.append(check);td.append(label);
      tr.insertCell().textContent=r.win?String(r.win)+'回':'—';
      tr.insertCell().textContent=Number.isFinite(r.bestMs)&&r.bestMs>0?(r.bestMs/1000).toFixed(2)+'秒':'—';
    }
    host.replaceChildren(caption,strategy,table);
  }
  function recordTurn(){
    if(!g?.turn || !g.turn.resolved || recordedTurn===g.turn)return;
    recordedTurn=g.turn; if(g.turn.winner===1&&!g.turn.blank&&!g.tiebreak)cleanCaptures++;
    if(!statsAvailable)return;
    const elapsed=g.turn.winner===1&&playerTapAt!=null&&turnStarted>0 ? playerTapAt-turnStarted : null;
    GS.record(stats,g,Number.isFinite(elapsed)&&elapsed>0?elapsed:null);
  }
  function buildTiles(){
    for(let i=0;i<20;i++){
      const button=document.createElement('button');button.type='button';button.className='card empty';
      button.dataset.owner=i<10?'cpu':'player';button.dataset.slot=String(i);
      const face=document.createElement('span');face.className='card-face';face.setAttribute('aria-hidden','true');button.append(face);
      button.addEventListener('pointerdown',e=>{
        if(e.pointerType!=='touch'){handledTouch=null;return;}
        if(!e.isPrimary)return;
        cardTouch=null;
        if(g?.phase!=='reading')return;
        cardTouch={id:e.pointerId,slot:i,turn:g.turn,epoch:token,x:e.clientX,y:e.clientY,
          at:now(),eligible:canTouch&&!peek&&!voiceInterrupted};
        button.setPointerCapture(e.pointerId);
        if(lifted?.side===0&&!lifted.shown&&waitingForPlayerTap())syncTakePreview();
      });
      button.addEventListener('pointermove',e=>{
        if(cardTouch?.id===e.pointerId&&!cardTouch.moved&&Math.hypot(e.clientX-cardTouch.x,e.clientY-cardTouch.y)>12){
          cardTouch.moved=true;
          syncTakePreview();releasePendingTap?.();
        }
      });
      button.addEventListener('pointercancel',e=>{
        if(cardTouch?.id===e.pointerId){cardTouch=null;syncTakePreview();releasePendingTap?.();}
      });
      button.addEventListener('pointerup',e=>{
        const tap=cardTouch;
        if(tap?.id!==e.pointerId)return;
        cardTouch=null;
        // A layout change can send the synthesized click to a different slot.
        handledTouch={id:e.pointerId,x:e.clientX,y:e.clientY,at:now()};
        if(tap.eligible&&!tap.moved&&Math.hypot(e.clientX-tap.x,e.clientY-tap.y)<=12
          && tap.epoch===token && tap.turn===g?.turn)hit(tap.slot,tap.at);
        else if(tap.epoch===token&&tap.turn===g?.turn)syncTakePreview();
        releasePendingTap?.();
      });
      button.addEventListener('click',e=>{
        const recent=handledTouch;
        // Keyboard/AT activation keeps its native click path; only discard the touch echo.
        if(recent && (e.pointerType==='touch' || e.sourceCapabilities?.firesTouchEvents
          || (e.detail>0&&!e.pointerType)) && now()-recent.at<700
          && (e.pointerId===recent.id || Math.hypot(e.clientX-recent.x,e.clientY-recent.y)<=12)){
          handledTouch=null;return;
        }
        hit(i);
      });
      tiles[i]=button;
      byId(i<10?'cpuGrid':'playerGrid').append(button);
    }
  }
  function cancelLayout(){
    for(const animation of layoutAnimations)animation.cancel();
    layoutAnimations.clear();
  }
  // Read current on-screen positions by poem, not by slot. A second reorder can
  // start partway through the first without jumping to the old destination.
  function playerPositions(){
    if(!motionEnabled())return null;
    return new Map(g.board.slice(10).map((id,i)=>[id,tiles[i+10].getBoundingClientRect()]));
  }
  function animateLayout(before, exchange=null){
    if(!before||!motionEnabled())return;
    for(let i=10;i<20;i++){
      const tile=tiles[i], from=before.get(g.board[i]);
      if(!from||!tile.animate)continue;
      const to=tile.getBoundingClientRect(), dx=from.left-to.left,dy=from.top-to.top;
      if(Math.hypot(dx,dy)<1)continue;
      const move=(x,y)=>'translate('+x+'px,'+y+'px)';
      const frames=[{transform:move(dx,dy),zIndex:4}];
      // Separate the two paths so the swapped cards don't disappear into each other.
      if(exchange?.includes(i)){
        const direction=exchange[0]===i?1:-1, length=Math.hypot(dx,dy);
        const bend=Math.min(23,Math.min(to.width,to.height)*.40);
        frames.push({transform:move(dx*.48-dy/length*bend,dy*.48+dx/length*bend),zIndex:direction===1?5:4,offset:.52});
      }
      frames.push({transform:'none',zIndex:4});
      const animation=tile.animate(frames,{duration:290,easing:'cubic-bezier(.24,.65,.32,1)',fill:'backwards'});
      layoutAnimations.add(animation);
      animation.onfinish=animation.oncancel=()=>layoutAnimations.delete(animation);
    }
  }
  function mayPeek(){
    if(!g || voiceInterrupted)return false;
    // Tournament attempts can still change until finish(); only the dispute pauses that reading.
    return g.phase==='memory' || g.phase==='dispute' || (g.phase==='reading' && g.practice && canTouch && g.turn?.canPeek);
  }
  function tileView(){
    if(!g)return;
    const active = g.phase==='reading' && canTouch && !voiceInterrupted;
    const legalPeek=peek && mayPeek();
    tiles.forEach((b,i)=>{
      const id=g.board[i]; const p=id==null?null:map.get(Number(id));
      const showBack=Boolean(p&&legalPeek&&!(g.phase==='reading'&&g.turn?.slot===i));
      const pending=Boolean(p&&lifted?.turn===g.turn&&lifted.slot===i&&!showBack);
      const upperKana=showBack?(p.uCompare||p.uVoice):'', poetKana=showBack?p.poetKana:'';
      const text=p?(showBack?upperKana+(poetKana?'、'+poetKana:''):(p.toriKana||p.lVoice)):'';
      const cls=['card',g.color||'blue'];
      if(!p)cls.push('empty');
      if(showBack)cls.push('back');
      if(pending)cls.push('lifted');
      if(selectedSlot===i)cls.push('pick');
      // ISO event timing is not visualized in contest; no CSS hint there.
      if(p && g.practice && g.hints && canGlow && active && !g.turn?.blank && Number(id)===Number(g.turn?.id))cls.push('glow');
      if(b.className!==cls.join(' '))b.className=cls.join(' ');
      const face=b.firstChild, signature=(showBack?'back:':'face:')+text;
      if(face.dataset.content!==signature){
        face.dataset.content=signature;face.replaceChildren();
        if(p&&showBack){
          for(const phrase of upperKana.split(/\s+/)){
            const upper=document.createElement('span');upper.className='card-upper';upper.textContent=phrase;face.append(upper);
          }
          if(poetKana){
            const poet=document.createElement('span');poet.className='card-poet';
            for(const part of poetKana.replace(/\s+/g,'').match(/.{1,9}/gu)){
              const col=document.createElement('span');col.textContent=part;poet.append(col);
            }
            face.append(poet);
          }
        }else if(p){
          const c=Array.from((p.toriKana||p.lVoice).replace(/\s/g,''));
          const cuts=c.length>15?[6,11]:[5,10];
          for(const part of [c.slice(0,cuts[0]),c.slice(cuts[0],cuts[1]),c.slice(cuts[1])]){
            const col=document.createElement('span');col.className='tori-col';col.textContent=part.join('');face.append(col);
          }
        }
      }
      b.setAttribute('aria-label',pending?(lifted.side===0?'CPUが取った札・判定中':'取った札・判定中'):p?(showBack?'裏：':'')+text:'空いた場所');
      const avail= Boolean(p) && !pending && (
        (g.dealt&&g.phase==='setup'&&i>=10) ||
        (active && !legalPeek && g.turn?.available?.[1]!==false) ||
        (showBack)
      );
      b.setAttribute('aria-disabled',String(!avail)); b.tabIndex=avail?0:-1;
      b.setAttribute('aria-pressed',String(selectedSlot===i));
      if(!p)b.setAttribute('aria-hidden','true'); else b.removeAttribute('aria-hidden');
    });
    const count=(side)=>g.dealt?g.board.slice(side*10,side*10+10).filter(x=>x!=null).length+'枚'+
      (lifted?.turn===g.turn&&lifted?.side===side?'・判定中':''):'';
    assign('cpuCount',count(0));assign('playerCount',count(1));
  }
  function setControls(phase){
    const legalPeek=mayPeek();
    const key=phase+'|'+legalPeek+'|'+(peek?'back':'front')+'|'+voiceInterrupted;
    if(controlsPhase===key) return;
    controlsPhase=key;
    if(phase==='rps'){
      controls(act('グー',()=>doRps('rock')),act('チョキ',()=>doRps('scissors')),act('パー',()=>doRps('paper')));
    }else if(phase==='setup'){
      controls(act('おまかせで並べる',()=>{
        if(!g||g.phase!=='setup'||!g.dealt)return;
        const before=playerPositions();
        if(K.autoArrange(g)){
          cancelDeal();cancelLayout();selectedSlot=null;
          status('自分の札を下の句の五十音順に並べました。');tileView();animateLayout(before);
        }
      }),act('この並びで覚える',beginMemory,true));
    }else if(phase==='memory'){
      const peekControl=act(peek?'札を表に戻す':'札の裏を見る',togglePeek);
      if(g.practice)controls(peekControl,act('覚えた・序歌へ',beginOpening,true));
      else controls(peekControl);
    }else if(phase==='memory-ready'){
      controls(act('礼・序歌へ',beginOpening,true));
    }else if(phase==='reading' && legalPeek && !voiceInterrupted){
      controls(act(peek?'札を表に戻す':'残った札の裏を見る',togglePeek));
    }else if(phase==='dispute'){
      controls(act('グー',()=>settle('rock')),act('チョキ',()=>settle('scissors')),act('パー',()=>settle('paper')),act(peek?'札を表に戻す':'札の裏を見る',togglePeek));
    }else if(phase==='done'){
      controls(act('同じ設定でもう一回',startGame,true),act('色や相手を選ぶ',()=>leave(false)));
    }else {
      controlItems().replaceChildren();
    }
    if(voiceInterrupted) controls(act('練習の設定へ',()=>leave(false),true));
  }
  function render(){
    if(!g)return;
    const phase=g.phase==='setup'&&!g.dealt?'rps':g.phase;
    const modes={rps:'じゃんけん',setup:'自分の札を並べる',memory:'札を覚える',opening:'序歌',reading:'読み上げ中',dispute:'ほぼ同時・じゃんけん',between:'次の札へ',tie:'同点',done:'おわり'};
    assign('phase',phase==='done'&&g.practice?'対戦 おわり':phase==='reading'&&g.tiebreak?'決着の一首':modes[phase]||'対戦');
    assign('cpuScore',String(g.score?.[0]??0));assign('playerScore',String(g.score?.[1]??0));
    assign('bank',String(g.bank??0));
    const n=g.readCount??0;
    assign('status',(g.practice?'対戦':'大会')+'・'+(names[g.color]||'')+'札'+(n?' ／ '+Math.min(n,17)+'/17首':''));
    tileView();
    setControls(phase);
  }
  function showOpponent(){
    const p=opp(); const area=byId('opponentCard'); const mood = g.phase==='done' ? (g.result?.winner===0?'won':g.result?.winner===1?'lost':'') : '';
    area.innerHTML=svg(p,mood);
    const tag=document.createElement('div');
    const title=document.createElement('strong'); title.textContent=p.name;
    const line=document.createElement('small'); line.textContent=g.phase==='done'?(mood==='won'?p.won:mood==='lost'?p.lost:'いい勝負だったね。'):p.start;
    tag.append(title,document.createElement('br'),line); area.append(tag);
  }
  function togglePeek(){
    if(!mayPeek())return;
    const from=document.activeElement; const had=controlItems().contains(from);
    peek=!peek; render();
    if(had)controlItems().querySelector('button')?.focus();
  }
  async function startGame(event){
    event?.preventDefault();
    const epoch=++token;
    cancelAll();
    selectedSlot=null; peek=false; canTouch=false;canGlow=false; controlsPhase='';voiceInterrupted=false; recordedTurn=null;playerTapAt=null;turnStarted=0;cleanCaptures=0;
    const fd=new FormData(byId('gameForm')); const practice=fd.get('mode')==='practice';
    rhythm=K.timing({practice,style:byId('rhythmStyle').value,cycle:byId('rhythmCycle').value,gap:byId('rhythmGap').value,repeatLower:byId('repeatLower').checked});
    sound=!(practice && byId('silent').checked);
    if(sound){
      const list=getVoices();
      let chosen=localJapanese(list);
      if(!list.length){
        chosen=await waitForVoiceList();
        if(epoch!==token)return;
      }
      voice=chosen;
      if(!voice){
        if(g?.phase==='done')leave(false);
        showError('端末内の日本語音声が見つかりません。大会には日本語音声が必要です。文字で読む場合は、対戦モードで「音声の代わりに文字で読む」を選んでください。');
        return;
      }
    }else voice=null;
    try {
      g=makeGame({poems:POEMS,color:fd.get('color'),practice,hints:practice&&byId('hints').checked,extras:practice&&byId('extras').checked,speed:speedPick()});
    }catch{
      showError('札を準備できませんでした。別の色を選ぶか、ページを開き直してください。');
      return;
    }
    prepareTakeAudio();
    if(statsAvailable)stats=GS.read();
    startRows=statsAvailable?GS.rows(stats,g.color):[];
    byId('game').classList.toggle('upright',byId('uprightCpu').checked);
    // g fields are owned by the engine (may expose getters); no UI mutations.
    showError('');showRead('');assign('previousRead','');byId('gameStats').open=false;byId('gameStats').hidden=true;byId('setup').hidden=true;byId('game').hidden=false;
    status('CPUとじゃんけん。手を選ぼう。');help('勝った人が札を切り、交互に10枚ずつ配ります。');
    render();showOpponent();byId('phase').focus();
  }
  function leave(confirmFirst=true){
    if(confirmFirst&&g&&g.phase!=='done' && !window.confirm('この対戦を終えて設定に戻りますか？'))return;
    token++;cancelAll(); g=null; controlsPhase='';
    byId('setup').hidden=false;byId('game').hidden=true;renderStats(byId('homeStats'),new FormData(byId('gameForm')).get('color'));byId('gameForm').querySelector('input:checked')?.focus();
  }
  function doRps(choice){
    if(!g||g.dealt||g.phase!=='setup')return;
    K.rps(g,choice);render();showRpsPopup(g.lastRps);
    status(g.dealt?'10枚ずつ札を配りました。':'もう一度、手を選ぼう。');
    if(g.dealt){animateDeal(g.dealFirst);help('自分の札を2枚選ぶと、場所を入れ替えられます。');controlItems().querySelector('button')?.focus();}
  }
  function hit(slot,timestamp=now()){
    if(!g||g.board[slot]==null||voiceInterrupted)return;
    if(g.dealt&&g.phase==='setup'&&slot>=10){
      if(selectedSlot===null){selectedSlot=slot;status('入れ替える相手の札を選ぼう。')}
      else if(selectedSlot===slot){selectedSlot=null;status('札の選択を取り消しました。')}
      else{
        const from=selectedSlot,before=playerPositions();
        if(K.swap(g,from,slot)){
          cancelDeal();cancelLayout();selectedSlot=null;status('2枚を入れ替えました。');
          render();animateLayout(before,[from,slot]);return;
        }
        selectedSlot=null;
      }
      render();return;
    }
    if(g.phase!=='reading'||!canTouch||peek)return;
    if(g.turn.committed===0&&slot===g.turn.slot){status('相手が先でした。次の札をねらおう。');return;}
    const action=K.touch(g,1,slot,timestamp);
    if(action==='correct')playerTapAt=timestamp;
    if(action!=='ignored')feedback(action,1);
    else syncTakePreview();
  }
  function beginMemory(){
    if(!g||g.phase!=='setup'||!g.dealt)return;
    cancelDeal();K.memory(g); selectedSlot=null;peek=false;
    memoryStarted=now(); status('自分とCPUの札を覚えよう。残り60秒。');
    help('表と裏を見比べられます。並べ替えはできません。');
    const epoch=token; let shown=60;
    render(); byId('phase').focus();
    memoryTimer=setInterval(()=>{
      if(epoch!==token || g?.phase!=='memory') { clearInterval(memoryTimer);memoryTimer=0;return; }
      const left=Math.max(0,Math.ceil((60000-(now()-memoryStarted))/1000));
      if(left!==shown){
        shown=left;
        // Voice readers need not hear a live-announced countdown every second.
        help(left>0?'残り'+left+'秒。表と裏を見比べられます。':'覚える時間が終わりました。');
      }
      if(left===0){
        clearInterval(memoryTimer); memoryTimer=0; peek=false;
        status('覚える時間が終わりました。');render();
        setControls('memory-ready');
      }
    },150);
  }
  async function beginOpening(){
    if(!g || g.phase!=='memory' || (!g.practice && now()-memoryStarted<59900))return;
    prepareTakeAudio(); // A direct gesture can resume audio after asynchronous voice discovery.
    hideRpsPopup();stopRpsSound();
    K.opening(g); if(memoryTimer) clearInterval(memoryTimer);memoryTimer=0;
    peek=false;status('よろしくお願いします。序歌は取らずに聞きます。');
    help('この歌に対応する取り札はありません。');render();byId('phase').focus();
    const epoch=token;
    const ok=await deliver(OPEN,epoch,()=>{},true);
    if(epoch!==token)return;
    if(!ok){interruptVoice();return;}
    if(rhythm.style==='classical'){
      if(sound){if(!(await readPart(OPENING_SPEECH[1],epoch))&&epoch===token){interruptVoice();return;}}
      else {showRead(OPEN.previewLower);await wait(1600);}
      await wait(rhythm.readyMs);
    }else await wait(420);
    if(epoch!==token)return;
    showRead('');void playTurn(epoch);
  }
  function interruptVoice(){
    if(!g)return;
    const returned=clearLift();
    cardTouch=null;releasePendingTap?.();
    voiceInterrupted=true;stopTakeAudio();if(cpuAt!==null)clearTimeout(cpuAt);cpuAt=null;
    peek=false;canGlow=false;canTouch=false;showRead('');
    status('読み上げを続けられません。ここで対戦を止めました。');
    help('端末の日本語音声を確認するか、練習の文字読みを選んでください。');
    render();if(returned?.shown)animateReturn(returned);controlItems().querySelector('button')?.focus();
  }
  // Guard both speech and the listening window by game token.
  async function deliver(poem,epoch,onPrefix,isOpening=false,onLowerEnd){
    let seen=false, started=false, start=now();
    const openTouches=()=>{
      if(started || epoch!==token || (!isOpening&&g?.phase!=='reading'))return;
      started=true;start=now();
      if(!isOpening){canTouch=true;turnStarted=start;render();}
    };
    const once=()=>{if(!seen && epoch===token){seen=true;onPrefix();}};
    const [upper, lower] = isOpening ? OPENING_SPEECH : HYAKUNIN_PRONUNCIATION[poem.id];
    const prefix=normalizeLength(g.turn?.prefix||'');
    if(sound){
      const ok=await readPart(upper,epoch,n=>{if(!isOpening&&prefix>0&&n>=prefix){openTouches();once();}},openTouches);
      if(epoch!==token||!ok)return false;
      openTouches(); if(!isOpening)once();
    }else{
      showRead(poem.previewUpper||poem.upper);openTouches();
      await wait(isOpening?2200:1250);if(epoch!==token)return false;
      if(!isOpening)once();
    }
    // Speech output may vary by voice; scheduled silences never truncate a verse.
    const toLower=K.remaining(isOpening?0:rhythm.upperMs,now()-start)+(isOpening?0:rhythm.gapMs);
    if(toLower)await wait(toLower);
    if(epoch!==token)return false;
    let lowerStarted=now();
    const passes=K.lowerPasses(rhythm,isOpening);
    for(let index=0;index<passes;index++){
      if(index){
        help('下の句をもう一度読みます。');
        if(!sound)showRead('');
        await wait(420);
        if(epoch!==token)return false;
      }
      if(sound){
        if(!(await readPart(lower,epoch,null,()=>{if(index===0)lowerStarted=now();}))||epoch!==token)return false;
      }else{
        showRead(poem.previewLower||poem.lower);await wait(1500);if(epoch!==token)return false;
      }
    }
    const windowEnd=now()+(onLowerEnd?.()??0);
    if(!isOpening&&rhythm.style==='classical'){
      await wait(K.remaining(rhythm.lowerMs,now()-lowerStarted));
      if(epoch!==token)return false;
      if(!sound)showRead('余韻');
      await wait(rhythm.tailMs);
      if(epoch!==token)return false;
      if(!sound)showRead('間合い');
      await wait(rhythm.readyMs);
    }else{
      const remaining=K.remaining(isOpening?4000:rhythm.cycleMs,now()-start);
      if(remaining)await wait(remaining);
    }
    if(epoch===token && g?.turn?.committed==null && now()<windowEnd)await wait(windowEnd-now());
    return epoch===token;
  }
  function feedback(action,side){
    const claim=K.claim(g);
    if(action==='correct'){
      if(claim.tied)status('ほぼ同時。読み終わったら、じゃんけんで決めます。');
      else if(claim.winner===1){
        if(lifted?.side!==1)status('正しい札に先に触れたよ。歌は最後まで読むよ。');
      }else status(side===1?'相手が先でした。次の札をねらおう。':'CPUが正しい札に触れました。');
    }
    if(action==='foul'){
      const penalty=g.turn?.attempts[side]?.penalty;
      status((side===1?'お手付き。この札は取れません。':'CPUがお手付き。')+(penalty==='card'?'取っていた札を1枚、場に出しました。':'次の読みも1回休みです。'));
    }
    syncTakePreview(claim);
  }
  async function playTurn(epoch){
    if(!g||epoch!==token)return;
    peek=false;canTouch=false;canGlow=false;showRead('');playerTapAt=null;turnStarted=0;
    K.next(g);
    if(g.phase==='done'){finishRound();return}
    if(g.phase!=='reading')return;
    const turn=g.turn, p=turn&&map.get(Number(turn.id));
    if(!p){interruptVoice();return}
    status(g.tiebreak?'同点決着。次の札を聞こう。':turn.available[1]?'最初の言葉をよく聞こう。':'この読みは1回休み。札にはさわらず聞こう。');
    help(g.practice&&g.hints?(g.extras?'空札も区別できる決まり字で、ヒントが光ります。':'同じ色20枚での決まり字が聞こえたら、ヒントが光ります。'):'読みが始まってから札を取ります。');
    render();
    const level=K.cpuLevel(g.speed);
    const [base,spread]=level.delay;
    function scheduleCpu(delay){
      cpuAt=setTimeout(()=>{
        cpuAt=null;
        if(epoch!==token||g?.phase!=='reading'||g.turn!==turn||voiceInterrupted||!canTouch)return;
        const slot=K.cpuMove(g);
        if(Number.isInteger(slot)){
          const action=K.touch(g,0,slot,now());
          if(action!=='ignored')feedback(action,0);
        }
      },delay);
    }
    const ok=await deliver(p,epoch,()=>{
      if(epoch!==token||g?.phase!=='reading'||g.turn!==turn)return;
      canGlow=true;render();
      if(!level.afterLower)scheduleCpu((base+g.rand()*spread)*(g.practice?Math.min(1.7,rhythm.cycleMs/7000):1));
    },false,()=>{
      if(!level.afterLower||turn.committed!=null||turn.blank)return 0;
      const delay=base+g.rand()*spread;
      scheduleCpu(delay);
      // Let children who are matching the lower verse keep looking after a CPU miss.
      return base+spread+550;
    });
    if(epoch!==token)return;
    if(cpuAt!==null)clearTimeout(cpuAt);cpuAt=null;
    if(!ok){interruptVoice();return;}
    // A touch that began during this verse gets a short chance to finish.
    // Its down time, not its lift time, decides a close race.
    if(pendingCardTap()){
      await new Promise(resolve=>{
        const timer=setTimeout(()=>{
          if(cardTouch)cardTouch.eligible=false;
          releasePendingTap?.();
        },350);
        releasePendingTap=()=>{clearTimeout(timer);releasePendingTap=null;resolve();};
      });
      if(epoch!==token)return;
    }
    K.finish(g);
    canTouch=canGlow=peek=false;showRead('');
    if(g.phase==='dispute'){status(g.status);help('読みは一度止まります。手を選んでください。');render();controlItems().querySelector('button')?.focus();return;}
    await outcome(epoch);
  }
  function animateDeal(first){
    if(!motionEnabled())return;
    const field=byId('game').getBoundingClientRect();
    for(let i=0;i<10;i++){
      for(let step=0;step<2;step++){
        const side=step===0?first:1-first, tile=tiles[side*10+i];
        if(!tile?.animate)continue;
        const r=tile.getBoundingClientRect();
        const dx=Math.max(-105,Math.min(105,(field.left+field.width/2-r.left-r.width/2)*.72));
        const dy=(side===0?1:-1)*Math.min(68,r.height*.78);
        const motion=tile.animate([
          {transform:'translate('+dx+'px,'+dy+'px) scale(.84)',opacity:0},
          {transform:'translate('+dx*.48+'px,'+dy*.38+'px) scale(.93)',opacity:.96,offset:.58},
          {transform:'none',opacity:1},
        ],{duration:230,delay:(i*2+step)*24,easing:'cubic-bezier(.19,.81,.3,1)',fill:'backwards'});
        dealAnimations.add(motion);
        motion.onfinish=motion.oncancel=()=>dealAnimations.delete(motion);
      }
    }
  }
  const handDrawing='<svg viewBox="0 0 80 94" focusable="false" xmlns="http://www.w3.org/2000/svg"><path d="M29 85c0-9-8-15-13-23L5 46c-5-8 3-12 9-6l12 13L22 19c-1-8 10-10 12-2l5 24-1-33c0-8 11-8 12 0l2 31 5-25c2-7 11-5 11 2l-4 27 5-10c3-7 12-3 10 4l-6 20c-2 7-10 17-12 28Z" fill="#f4bf9d" stroke="#885741" stroke-width="2.5" stroke-linejoin="round"/><path d="M28 57c10-6 16-3 23 5m-12 10c3-5 9-6 15-4" fill="none" stroke="#bd8066" stroke-width="2.3" stroke-linecap="round"/><rect x="28" y="82" width="35" height="11" rx="3" fill="currentColor" stroke="#5b4941" stroke-width="1.6"/></svg>';
  function animatePalm(from,winner){
    const hand=document.createElement('span');hand.className='capture-palm';hand.setAttribute('aria-hidden','true');hand.dataset.side=winner===1?'player':'cpu';
    hand.innerHTML=handDrawing;
    const x=from.left+from.width/2, y=from.top+from.height/2;
    const size=Math.max(48,Math.min(76,from.width*.98));
    const wing=x<innerWidth/2?-1:1, dy=winner===1?-1:1;
    const fromX=-wing*size*.92, fromY=-dy*size*.87;
    const edgeSpace=wing===-1?x:innerWidth-x;
    const outX=wing*Math.min(size*.81,Math.max(0,edgeSpace-size*.66)), outY=dy*size*.44;
    const tilt=Math.atan2(-fromY,-fromX)*180/Math.PI+90;
    hand.style.cssText='left:'+x+'px;top:'+y+'px;width:'+size+'px;--cuff:'+(winner===1?'#3c7961':opp().shirt);
    document.body.append(hand);
    if(!hand.animate){hand.remove();return;}
    const pose=(tx,ty,turn,scale)=>'translate(-50%,-50%) translate('+tx+'px,'+ty+'px) rotate('+turn+'deg) scale('+scale+')';
    trackAnimation(hand.animate([
      {transform:pose(fromX,fromY,tilt-12,.82),opacity:0,easing:'ease-out'},
      {transform:pose(fromX*.42,fromY*.42,tilt-5,.94),opacity:1,offset:.21},
      {transform:pose(0,0,tilt,1),opacity:1,offset:.35,easing:'ease-out'},
      {transform:pose(outX,outY,tilt+18,.88),opacity:0},
    ],{duration:330}),()=>hand.remove());
  }
  const takeAnchor=(side)=>side===1?'playerCount':'cpuCount';
  function pendingCardTap(){
    const tap=cardTouch, turn=g?.turn;
    return tap?.eligible&&tap.epoch===token&&tap.turn===turn&&tap.slot===turn.slot
      &&turn.committed==null&&!tap.moved&&turn.available[1] ? tap : null;
  }
  function waitingForPlayerTap(){
    const tap=pendingCardTap(), cpuTime=g?.turn?.attempts[0]?.at;
    return !!tap&&Number.isFinite(cpuTime)&&tap.at<cpuTime+1;
  }
  function syncTakePreview(claim){
    if(g?.phase!=='reading'||voiceInterrupted)return;
    claim??=K.claim(g);
    const side=claim.winner===0&&waitingForPlayerTap()?null:claim.winner;
    const returned=lifted&&side!==lifted.side?clearLift():null;
    if(side!=null&&!lifted)previewTake(g.turn,side);
    render();
    if(returned?.shown&&side==null)animateReturn(returned);
  }
  function previewTake(turn,side){
    const tile=tiles[turn.slot], preview={turn,slot:turn.slot,side,shown:false,timer:0,cue:null};
    lifted=preview;
    // Both hand effects use the same settle window. Do not play the CPU hand
    // while an earlier touch still might become a tap rather than a scroll.
    preview.timer=setTimeout(()=>{
      if(lifted!==preview||g?.turn!==turn||K.claim(g).winner!==side)return;
      if(side===0&&waitingForPlayerTap()){syncTakePreview();return;}
      if(!K.commit(g,side))return;
      preview.shown=true;
      animateTaken(tile.getBoundingClientRect(),side,{anchor:takeAnchor(side),face:tile.firstChild.cloneNode(true)});
      preview.cue=playTakeAudio(token,side);
    },previewSettleMs);
  }
  function clearLift(){
    if(!lifted)return null;
    const {slot,side,shown,timer,cue}=lifted;
    clearTimeout(timer);lifted=null;
    return {slot,side,shown,cue,from:shown?byId(takeAnchor(side)).getBoundingClientRect():null};
  }
  function animateReturn({slot,from}){
    const tile=tiles[slot];
    if(!motionEnabled()||!tile?.animate)return;
    const r=tile.getBoundingClientRect();
    const dx=from.left+from.width/2-r.left-r.width/2,dy=from.top+from.height/2-r.top-r.height/2;
    trackAnimation(tile.animate([
      {transform:'translate('+dx+'px,'+dy+'px) scale(.22)',opacity:.55,zIndex:4},
      {transform:'none',opacity:1,zIndex:4},
    ],{duration:250,easing:'ease-out'}));
  }
  function animateTaken(from,winner,{anchor,face}={}){
    if(!from||!motionEnabled()||from.top>=innerHeight||from.bottom<=0)return;
    animatePalm(from,winner);
    const target=byId(anchor||(winner===1?'playerScore':'cpuScore')).getBoundingClientRect();
    if(target.top>=innerHeight||target.bottom<=0){
      const b=byId(winner===1?'playerCount':'cpuCount'); if(b?.animate)trackAnimation(b.animate([{opacity:.25},{opacity:1}],{duration:220}));return;
    }
    const card=document.createElement('span');card.className='capture-token';card.setAttribute('aria-hidden','true');
    if(face){card.classList.add('card','capture-preview',g.color);card.append(face);}
    card.style.cssText='left:'+from.left+'px;top:'+from.top+'px;width:'+from.width+'px;height:'+from.height+'px';
    document.body.append(card);
    if(!card.animate){card.remove();return;}
    const a=card.animate([{transform:'translate(0,0) scale(1)'},{transform:'translate(0,0) scale(1)',offset:.30,easing:'ease-out'},{transform:'translate('+(target.left+target.width/2-from.left-from.width/2)+'px,'+(target.top+target.height/2-from.top-from.height/2)+'px) scale(.22)',opacity:.4}],{duration:385});
    trackAnimation(a,()=>card.remove());
  }
  function trackAnimation(animation,cleanup){
    captureAnimations.add(animation);
    const finalize=()=>{if(captureAnimations.delete(animation))cleanup?.();};
    animation.onfinish=finalize;animation.oncancel=finalize;
  }
  async function outcome(epoch, rpsDone=null, disputed=false){
    if(epoch!==token||!g)return;
    peek=false;recordTurn();
    const turn=g.turn, preview=lifted?.turn===turn?clearLift():null;
    const capture=turn?.resolved && !turn.blank && turn.winner!=null && turn.slot>=0;
    const taken=capture?tiles[turn.slot]:null;
    if(taken && document.activeElement===taken)byId('phase').focus({preventScroll:true});
    assign('previousRead', g.status?'前の読み：'+g.status:'');
    if(g.phase==='done')finishRound();
    else {status(g.status||'次の札を読みます。');render();}
    if(preview?.shown&&!capture)animateReturn(preview);
    // A disputed take gets its own result time and never covers the next read.
    const showResult=disputed ? wait(1500) : null;
    if(rpsDone)await rpsDone;
    if(epoch!==token || voiceInterrupted)return;
    let cue=preview?.cue;
    if(taken && !(preview?.shown&&preview.side===turn.winner)){
      animateTaken(taken.getBoundingClientRect(),turn.winner);
      cue=playTakeAudio(epoch,turn.winner);
    }
    if(g.phase!=='done'){
      if(cue)await cue;
      if(showResult)await showResult;
      if(epoch!==token||voiceInterrupted)return;
      if(disputed)hideRpsPopup();
      void playTurn(epoch);
    }
  }
  function settle(choice){
    if(!g||g.phase!=='dispute')return;
    const settled=K.resolve(g,choice), rpsDone=showRpsPopup(g.lastRps);
    if(settled)void outcome(token,rpsDone,true);
    else {status('もう一度、手を選ぼう。');render();}
  }
  function finishRound(){
    const who=g.result?.winner;
    const after=statsAvailable&&!g.practice?GS.rows(stats,g.color):[];
    const prior=new Map(startRows.map(r=>[r.id,r]));
    const firsts=after.filter(r=>r.win>0&&prior.get(r.id)?.win===0).length;
    const bests=after.filter(r=>r.bestMs>0&&prior.get(r.id)?.bestMs>0&&r.bestMs<prior.get(r.id).bestMs).length;
    const achievement=[firsts?'初めて取れた札 '+firsts+'枚':'',bests?'自分の最速を更新 '+bests+'枚':''].filter(Boolean).join(' ／ ');
    status(g.practice&&!byId('showPracticeWinner').checked?(cleanCaptures?'この対戦で取れた札：'+cleanCaptures+'枚':'よく聞く練習ができました。'):(who===1?'あなたの勝ち！':who===0?'CPUの勝ち。':'引き分け。'));
    help(achievement || (g.tiebreak?'ありがとうございました。決着の一枚は取った枚数に含めません。':'ありがとうございました。'));
    showRead('');showOpponent();render();
    byId('gameStats').hidden=!statsAvailable;renderStats(byId('gameStats'),g.color);byId('phase').focus();
  }
  function setupRoster(){
    const group=byId('opponents');
    for(const value of ['intro','relaxed',...contestSpeeds,'expert']){
      const p=roster[value];
      const label=document.createElement('label');label.className='persona';
      const choice=document.createElement('input');choice.type='radio';choice.name='speed';choice.value=value;choice.checked=value==='normal';
      const icon=document.createElement('span');icon.innerHTML=svg(p);
      const caption=document.createElement('span');
      label.append(choice,icon,caption);group.append(label);
    }
    assign('opponentNote',roster[speedPick()]?.motto||'');
  }
  function renderTiming(){
    const style=byId('rhythmStyle').value;
    byId('rhythmSliders').hidden=style!=='easy';
    byId('repeatLower').disabled=style==='classical';
    const repeatNote=byId('repeatLowerNote');
    repeatNote.hidden=style!=='classical'&&!byId('repeatLower').checked;
    repeatNote.textContent=style==='classical'?'競技かるたの間合いを選んだときは、通常の札の下の句を1回だけ読みます。':'2回目が終わってから次の札へ進みます。設定した秒数を超えることがあります。';
    assign('rhythmCycleValue',byId('rhythmCycle').value+'秒');
    assign('rhythmGapValue',byId('rhythmGap').value+'秒');
    assign('rhythmNote',style==='classical'?'下の句 約5秒 → 余韻 3秒 → 間合い 1秒 → 次の上の句 約6秒。読みの間合いだけをまねる練習で、札のルールは五色のままです。':style==='five'?'上の句と下の句を続けて読み、次の上の句へ約7秒で進みます。':'次の上の句までの時間を選べます。音声のほうが長いときは、途中で切らずに読み終えます。');
  }
  ['rhythmStyle','rhythmCycle','rhythmGap','repeatLower'].forEach(id=>byId(id).addEventListener('input',renderTiming));
  renderTiming();
  function updateMode(){
    const practice=new FormData(byId('gameForm')).get('mode')==='practice';
    byId('practiceOptions').hidden=!practice;
    for(const choice of byId('opponents').querySelectorAll('input')){
      choice.disabled=!practice&&!contestSpeeds.includes(choice.value);
      choice.parentElement.hidden=choice.disabled;
      if(choice.checked&&choice.disabled)byId('opponents').querySelector('[value="easy"]').checked=true;
      const rival=roster[choice.value];
      choice.parentElement.lastElementChild.textContent=rival.name+'（'+(practice?rival.tag:rival.tag.split('・')[1])+'）';
    }
    assign('modeNote',practice?'CPUと好きな設定で対戦。よく聞く練習や、勝敗を出さない対戦ができます。':'約7秒・ヒントなし・各句1回の腕試し。音だけで取れた札と最速を記録します。');
  }
  byId('gameForm').addEventListener('submit',startGame);
  byId('gameForm').addEventListener('change',e=>{
    if(voiceLookupCancel){token++;voiceLookupCancel();}
    updateMode();
    assign('opponentNote',roster[speedPick()]?.motto||'');showError('');
    if(e.target.name==='color'||e.target===byId('gameForm'))renderStats(byId('homeStats'),new FormData(byId('gameForm')).get('color'));
  });
  byId('sampleVoice').addEventListener('click',async()=>{
    const epoch=++token;
    cancelAll();sound=true;voiceInterrupted=false;
    const list=getVoices();
    let chosen=localJapanese(list);
    if(!list.length){
      chosen=await waitForVoiceList();
      if(epoch!==token)return;
    }
    voice=chosen;
    if(!voice){showError('端末内の日本語音声が見つかりません。');return}
    showError('');
    if(!(await readPart('ひゃくにんいっしゅ。よくきいて、ふだをとろう。',epoch))&&epoch===token)showError('日本語音声の再生に失敗しました。');
  });
  byId('homeStats').addEventListener('toggle',()=>renderStats(byId('homeStats'),new FormData(byId('gameForm')).get('color')));
  byId('gameStats').addEventListener('toggle',()=>{if(g)renderStats(byId('gameStats'),g.color);});
  byId('homeStats').hidden=!statsAvailable;
  byId('returnSetup').addEventListener('click',()=>leave());
  reducedMotion.addEventListener?.('change',()=>{if(reducedMotion.matches){cancelDeal();cancelLayout();}});
  byId('gentleMotion').addEventListener('change',()=>{if(!motionEnabled()){cancelDeal();cancelLayout();}});
  setupRoster();updateMode();buildTiles();
})();
