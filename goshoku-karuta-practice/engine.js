"use strict";
const K = (() => {
 const actors=[0,1], rps=["rock","scissors","paper"], asJP={rock:"グー",scissors:"チョキ",paper:"パー"};
 const norm=s=>s.normalize("NFKC").replace(/[^ぁ-ゖー]/gu,"");
 function shuffle(items,rand){const a=[...items];for(let i=a.length-1;i>0;i--){const j=Math.min(i,Math.floor(rand()*(i+1))); [a[i],a[j]]=[a[j],a[i]];}return a;}
 function prefixes(poems){
  // Compare audible openings; preserve the event's reading kana in the cue.
  const phon=poems.map(p=>({id:p.id,v:norm(p.uCompare||p.uVoice),reading:norm(p.uVoice)}));
  return Object.fromEntries(phon.map(({id,v,reading})=>{let i=1; while(i<v.length && phon.some(p=>p.id!==id&&p.v.startsWith(v.slice(0,i))))i++;return [id,reading.slice(0,i)];}));
 }
 const cpuLevels={
  intro:{afterLower:true,delay:[4000,2200],chance:.23},
  relaxed:{afterLower:true,delay:[2100,1400],chance:.45},
  easy:{delay:[1900,1600],chance:.67,favorite:/^(あ|な|や|は)/,bonus:.06},
  normal:{delay:[890,850],chance:.85,favorite:/^(お|し|た|む)/,bonus:.06},
  hard:{delay:[310,570],chance:.97,favorite:/^(わ|き|み|こ)/,bonus:.02},
  expert:{delay:[120,180],chance:.997},
 };
 function cpuLevel(speed){return Object.hasOwn(cpuLevels,speed)?cpuLevels[speed]:cpuLevels.normal;}
 function game({poems,color,practice=false,hints=false,extras=false,speed="normal",rand=Math.random}){
  const deck=poems.filter(p=>p.color===color);
  if(deck.length!==20||new Set(deck.map(p=>p.id)).size!==20)throw new Error("同じ色に異なる20枚が必要です。");
  const g={poems,color,deck,rand,speed,practice,hints:practice&&hints,extras:practice&&extras,
    board:Array(20).fill(null), piles:[[],[]],penalties:[],skip:[false,false], prefix:prefixes(practice&&extras?poems:deck),
    phase:"setup",dealt:false,lastRps:null,rpsText:"",status:"じゃんけんで、札を配る人を決めます。",
    readCount:0, turnCount:0,regulation:[],extrasBefore:new Map(),tiebreak:false,turn:null,result:null};
  return Object.defineProperties(g,{score:{get:()=>g.piles.map(a=>a.length)},bank:{get:()=>g.penalties.length}});
 }
 function drawRps(g,choice) {
  if (!rps.includes(choice)) return null;
  const theirs=rps[Math.min(2,Math.floor(g.rand()*3))];
  const ours=rps.indexOf(choice), cpu=rps.indexOf(theirs);
  const winner=ours===cpu?null:(ours+1)%3===cpu?1:0;
  g.rpsText="じぶん："+asJP[choice]+" ／ CPU："+asJP[theirs]+"。"+(winner===null?"あいこ。もう一回。":winner?"あなたの勝ち。":"CPUの勝ち。");
  return g.lastRps={player:choice,cpu:theirs,winner};
 }
 function choose(g,choice) {
  if(g.phase!=="setup"||g.dealt)return false;
  const a=drawRps(g,choice);
  if(!a)return false;
  g.status=g.rpsText;
  if(a.winner===null)return false;
  const shuffled=shuffle(g.deck.map(p=>p.id),g.rand);
  shuffled.forEach((id,i)=>{const who=i%2===0?a.winner:1-a.winner;g.board[who*10+Math.floor(i/2)]=id;});
  g.dealt=true;g.dealFirst=a.winner;
  g.regulation=shuffle(g.deck.map(p=>p.id),g.rand);
  if(g.extras){
    const offColor=shuffle(g.poems.filter(p=>p.color!==g.color).map(p=>p.id),g.rand);
    // Teaching option: keep the regulation sequence and add two explicitly non-counted empty reads.
    [7,15].forEach((n,i)=>{if(offColor[i]!=null)g.extrasBefore.set(n,offColor[i]);});
  }
  g.status+=" 自分の10枚を並べかえられます。";
  return true;
 }
 function swap(g,i,j){
   if(g.phase!=="setup"||!g.dealt||![i,j].every(s=>Number.isInteger(s)&&s>=10&&s<20))return false;
   [g.board[i],g.board[j]]=[g.board[j],g.board[i]];return true;
 }
 function autoArrange(g){
   if(g.phase!=="setup"||!g.dealt)return false;
   const byID=new Map(g.deck.map(p=>[p.id,p]));
   const sorted=g.board.slice(10).sort((a,b)=>norm(byID.get(a).lVoice).localeCompare(norm(byID.get(b).lVoice),"ja"));
   g.board.splice(10,10,...sorted);return true;
 }
 function memory(g){if(g.phase!=="setup"||!g.dealt)return false;g.phase="memory";g.status="覚える時間です。自分と相手の札の裏も見られます。";return true;}
 function opening(g){if(g.phase!=="memory")return false;g.phase="opening";g.status="序歌。ここでは札にさわりません。";return true;}
 function next(g){
  if(!["opening","between","tie"].includes(g.phase))return null;
  if(g.phase==="tie")g.tiebreak=true;
  let id,extra=false;
  if(!g.tiebreak && g.extrasBefore.has(g.readCount)){
   extra=true;id=g.extrasBefore.get(g.readCount);g.extrasBefore.delete(g.readCount);
  }else{id=g.regulation[g.readCount];if(id!=null)g.readCount++;}
  if(id==null){g.phase="done";g.result={winner:null,reason:"読み札を使い切りました。"};g.status="引き分けです。";return null;}
  const slot=g.board.indexOf(id); const blank=extra || slot<0;
  g.phase="reading";g.turnCount++;
  g.turn={id,extra,blank,slot,preexistingBank:g.penalties.length,prefix:extra?"":(g.prefix[id]??""),canPeek:false,available:g.skip.map(v=>!v),attempts:[{first:null,at:null,foul:false},{first:null,at:null,foul:false}],resolved:false};
  g.skip=[false,false];g.status=g.tiebreak?"決着の一首を読みます。":"札を読みます。";
  return g.turn;
 }
 function touch(g,who,slot,at){
  const t=g.turn;
  if(g.phase!=="reading"||!t||t.committed!=null||!actors.includes(who)||!t.available[who]||!Number.isInteger(slot)||slot<0||slot>19||g.board[slot]==null)return "ignored";
  const a=t.attempts[who];if(a.foul||(a.first===slot))return "ignored";
  if(a.first===null&&slot===t.slot&&!t.blank){a.first=slot;a.at=Number.isFinite(at)?at:null;t.canPeek=true;return "correct";}
  a.foul=true;
  t.available[who]=false;
  if(g.piles[who].length){g.penalties.push(g.piles[who].pop());a.penalty="card";}
  else {g.skip[who]=true;a.penalty="rest";}
  t.canPeek=t.attempts.some(b=>b.first===t.slot&&!b.foul&&!t.blank);
  return "foul";
 }
 function tickWinner(g,winner){
  const t=g.turn; let outcome=winner===null?"この読みでは、札を取った人はいません。":winner?"あなたが札をとりました。":"CPUが札をとりました。";
  const fouls=actors.filter(i=>t.attempts[i].foul), carryLimit=t.preexistingBank;
  let earned=false;
  if(winner!==null){
    g.board[t.slot]=null;
    if(!g.tiebreak) {
      g.piles[winner].push(t.id);
      if(carryLimit){g.piles[winner].push(g.penalties.shift());earned=true;}
      // A foul's newly set-aside card is for the next successful read, not this one.
    }
  }
  t.resolved=true;t.canPeek=false;t.winner=winner;t.fouls=fouls;t.earnedBank=earned;
  if(g.tiebreak && winner!==null){
   g.phase="done";g.result={winner,reason:"決着の札で勝敗が決まりました。"};g.status="決着の札で"+(winner?"あなた":"CPU")+"の勝ち。決着の札は得点には足しません。";return g.phase;
  }
  if(g.tiebreak) {
   g.phase=g.readCount<20?"tie":"done";
   if(g.phase==="done")g.result={winner:null,reason:"残りの札でも決着がつきませんでした。"};
   g.status=g.phase==="tie"?"決着の札をだれも取らなかったため、もう一首読みます。":"引き分けです。";
   return g.phase;
  }
  if(g.readCount===17 && !t.extra){
   const [o,y]=g.score;
   if(o===y){g.phase="tie";g.status="17首で同点。もう一首で決着します。";}
   else {g.phase="done";g.result={winner:y>o?1:0,reason:"17首の時点の枚数で決まりました。"};g.status=y>o?"あなたの勝ち！":"CPUの勝ち。";}
   return g.phase;
  }
  if(t.blank)outcome=t.extra?"練習の空札。盤面にこの札はありません。":"この札は盤面にありません。";
  g.status=outcome+(fouls.length?" お手付きがありました。":"")+(earned?" 場から1枚もらいました。":"");
  g.phase="between";return g.phase;
 }
 // One source of truth for the in-reading lead and the final award.
 // A slower contact can only inherit the card if the lead is later fouled.
 function claim(g){
  const t=g.turn;
  if(!t||t.blank||t.slot<0)return {winner:null,tied:false};
  if(t.committed!=null)return {winner:t.committed,tied:false};
  const hits=actors.filter(i=>!t.attempts[i].foul&&t.attempts[i].first===t.slot);
  if(hits.length!==2)return {winner:hits[0]??null,tied:false};
  const a=t.attempts[0].at,b=t.attempts[1].at;
  if(a===null||b===null||Math.abs(a-b)<1)return {winner:null,tied:true};
  return {winner:a<b?0:1,tied:false};
 }
 // Lock a settled lead before presenting the capture. The point is still
 // awarded by finish(), after the reading, and an interrupted read scores nothing.
 function commit(g,side){
  if(g.phase!=="reading"||side==null||claim(g).winner!==side||g.turn.committed!=null)return false;
  g.turn.committed=side;
  return true;
 }
 function finish(g){
  const t=g.turn;
  if(g.phase!=="reading"||!t||t.resolved)return g.phase;
  const {winner,tied}=claim(g);
  if(tied){
   g.phase="dispute";g.status="ほぼ同時。じゃんけんで札を取る人を決めます。";t.canPeek=true;return "dispute";
  }
  return tickWinner(g,winner);
 }
 function resolve(g,choice){
   if(g.phase!=="dispute")return false;
   const a=drawRps(g,choice);if(!a)return false;
   g.status=g.rpsText;
   if(a.winner===null)return false;
   tickWinner(g,a.winner);return true;
 }
 function timing({practice=false,style="easy",cycle=12,gap=.5,repeatLower=false}={}){
  const bounded=(v,min,max,fall)=>String(v).trim()!==""&&Number.isFinite(Number(v)) ? Math.max(min,Math.min(max,Number(v))):fall;
  if(!practice||style==="five")return {style:"five",cycleMs:7000,gapMs:0,upperMs:0,lowerMs:0,tailMs:0,readyMs:0,rate:.88,lowerCount:practice&&repeatLower?2:1};
  if(style==="classical")return {style,cycleMs:15000,gapMs:0,upperMs:6000,lowerMs:5000,tailMs:3000,readyMs:1000,rate:.77,lowerCount:1};
  return {style:"easy",cycleMs:Math.round(bounded(cycle,7,30,12)*1000),gapMs:Math.round(bounded(gap,0,5,.5)*1000),upperMs:0,lowerMs:0,tailMs:0,readyMs:0,rate:.88,lowerCount:practice&&repeatLower?2:1};
 }
 function remaining(target,elapsed){return Math.max(0,target-elapsed);}
 function cpuMove(g){
  const t=g.turn;
  if(g.phase!=="reading"||!t||t.committed!=null||!t.available[0]||t.attempts[0].first!==null||t.attempts[0].foul||t.blank)return null;
  const {chance,favorite,bonus}=cpuLevel(g.speed);
  const boost=favorite?.test(t.prefix)?(g.practice?bonus:.13):0;
  if(g.rand()<Math.min(.997,chance+boost))return t.slot;
  if(g.rand()<.33){
   const other=g.board.flatMap((v,i)=>v!==null&&i!==t.slot?[i]:[]);
   return other[Math.floor(g.rand()*other.length)]??null;
  }
  return null;
 }
 function lowerPasses(timing,isOpening=false){return isOpening?1:timing.lowerCount;}
 return {game,prefixes,rps:choose,swap,autoArrange,memory,opening,next,touch,claim,commit,finish,resolve,cpuLevel,cpuMove,timing,remaining,lowerPasses};
})();
const makeGame=K.game;
