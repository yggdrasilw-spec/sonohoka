// Pitch, spelling and relative scale degree are deliberately independent.
export const LETTERS=['C','D','E','F','G','A','B'];
export const SOLFEGE=['ド','レ','ミ','ファ','ソ','ラ','シ'];
const SEMIS=[0,2,4,5,7,9,11];
export const note=(letter,octave,accidental=0)=>({letter,octave,accidental,midi:12*(octave+1)+SEMIS[LETTERS.indexOf(letter)]+accidental});
export const diatonic=n=>n.octave*7+LETTERS.indexOf(n.letter);
export const staffStep=(n,clef)=>diatonic(n)-diatonic(clef==='bass'?note('G',2):note('E',4));
export const fixedName=n=>SOLFEGE[LETTERS.indexOf(n.letter)]+(n.accidental===1?'♯':n.accidental===-1?'♭':'');
export function degreeName(n,key){if(!key||!LETTERS.includes(key.tonic))throw new Error('Key required');const i=(LETTERS.indexOf(n.letter)-LETTERS.indexOf(key.tonic)+7)%7;return SOLFEGE[(i+(key.minor?5:0))%7];}
export const hertz=midi=>440*2**((midi-69)/12);
const naturals=(lo,hi)=>Array.from({length:hi-lo+1},(_,i)=>{const d=lo+i;return note(LETTERS[d%7],Math.floor(d/7));});
export const RANGE={
 treble:[['ド・レ・ミ',note('C',4),note('E',4)],['ド〜ソ',note('C',4),note('G',4)],['ド〜上のド',note('C',4),note('C',5)],['五線と加線',note('A',3),note('C',6)]],
 bass:[['低いド・レ・ミ',note('C',3),note('E',3)],['低いド〜ソ',note('C',3),note('G',3)],['低いド〜真ん中のド',note('C',3),note('C',4)],['五線と加線',note('C',2),note('E',4)]]
};
export function pitchCards(clef='treble',level=1){return (clef==='mixed'?['treble','bass']:[clef]).flatMap(c=>{const [,lo,hi]=RANGE[c][level-1];const ns=naturals(diatonic(lo),diatonic(hi));let out=ns.map(n=>({id:'pitch-'+c+'-'+n.letter+n.octave,kind:'pitch',clef:c,n,answer:fixedName(n),options:SOLFEGE,level}));if(level===4)out=out.concat(ns.filter(n=>['C','D','F','G','A'].includes(n.letter)).map(n=>{const a=note(n.letter,n.octave,1);return {id:'pitch-'+c+'-'+n.letter+n.octave+'s',kind:'pitch',clef:c,n:a,answer:fixedName(a),options:[fixedName(n),fixedName(a),fixedName(note(n.letter,n.octave,-1))],level}}),ns.filter(n=>['D','E','G','A','B'].includes(n.letter)).map(n=>{const a=note(n.letter,n.octave,-1);return {id:'pitch-'+c+'-'+n.letter+n.octave+'b',kind:'pitch',clef:c,n:a,answer:fixedName(a),options:[fixedName(n),fixedName(a),fixedName(note(n.letter,n.octave,1))],level}}));return out;});}
export const KEYS={C:{tonic:'C',minor:false,label:'ハ長調'},Am:{tonic:'A',minor:true,label:'イ短調'},G:{tonic:'G',minor:false,label:'ト長調（発展）'}};
export function relativePitchCards(clef,level,keyId){const k=KEYS[keyId];if(!k)throw Error('Key required');return pitchCards(clef,level).filter(q=>q.n.accidental===0).map(q=>{const n=note(q.n.letter,q.n.octave,keyId==='G'&&q.n.letter==='F'?1:0);return {...q,n,id:q.id+'-'+keyId,keyId,answer:degreeName(n,k),options:SOLFEGE};});}
export const DURATIONS=[
 ['quarter','四分音符','4分音符',1,0,3],['quarter-rest','四分休符','4分休符',1,1,3],['eighth','八分音符','8分音符',.5,0,3],['eighth-rest','八分休符','8分休符',.5,1,4],
 ['half','二分音符','2分音符',2,0,3],['half-rest','二分休符','2分休符',2,1,3],['whole','全音符','全音符',4,0,4],['whole-rest','全休符','全休符',4,1,4],
 ['dotted-half','付点二分音符','付点2分音符',3,0,4],['dotted-quarter','付点四分音符','付点4分音符',1.5,0,4],['sixteenth','十六分音符','16分音符',.25,0,4],['sixteenth-rest','十六分休符','16分休符',.25,1,5],['dotted-eighth','付点八分音符','付点8分音符',.75,0,5],['dotted-quarter-rest','付点四分休符','付点4分休符',1.5,1,5]
];
export const durationCards=DURATIONS.map(([id,name,short,beats,rest,grade])=>({id,kind:'duration',name,short,beats,rest,grade,answer:name,detail:id==='whole-rest'?'ここでは4分の4拍子の例だよ。四分音符4つ分、1小節ぜんぶ休むよ。ほかの拍子でも1小節全体の休みを表すことがあるよ。':(rest?'音を出さずに':'音をのばして')+'、四分音符を1拍とすると '+beats+' 拍。'}));
const t=(id,symbol,name,meaning,grade,category,example)=>({kind:'theory',id,symbol,name,answer:name,detail:meaning,grade,category,example});
export const theoryCards=[
 t('treble','gClef','ト音記号','第2線のソ（G）を示すよ。',3,'clef'),
 t('bass','fClef','ヘ音記号','第4線のファ（F）を示すよ。',5,'clef'),
 t('p','p','ピアノ','弱く演奏する。',3,'dynamics','soft'),t('f','f','フォルテ','強く演奏する。',3,'dynamics','loud'),
 t('pp','pp','ピアニッシモ','とても弱く演奏する。',5,'dynamics','very-soft'),t('ff','ff','フォルティッシモ','とても強く演奏する。',5,'dynamics','very-loud'),
 t('mp','mp','メゾピアノ','やや弱く演奏する。',4,'dynamics','medium-soft'),t('mf','mf','メゾフォルテ','やや強く演奏する。',4,'dynamics','medium-loud'),
 t('crescendo','crescendo','クレッシェンド','だんだん強くする。',4,'dynamics','crescendo'),
 t('decrescendo','decrescendo','デクレッシェンド','だんだん弱くする。',4,'dynamics','decrescendo'),
 t('staccato','staccato','スタッカート','音を短く切って演奏する。',4,'articulation','staccato'),
 t('slur','slur','スラー','異なる音をなめらかにつなげて演奏する。',5,'articulation','slur'),
 t('tie','tie','タイ','同じ高さの音をつなぎ、打ち直さず長さを足す。',4,'articulation','tie'),
 t('accent','accent','アクセント','その音を特に強調する。',5,'articulation','accent'),
 t('fermata','fermata','フェルマータ','音符や休符をふつうより長く保つ。長さは演奏で決める。',6,'articulation','fermata'),
 t('sharp','sharp','シャープ','その音を半音高くする。',4,'accidental','sharp'),
 t('flat','flat','フラット','その音を半音低くする。',5,'accidental','flat'),
 t('natural','natural','ナチュラル','その音の変化記号の効果を取り消す。',5,'accidental','natural'),
 t('staff','staff','五線','5本の線とその間に音の高さを表す。',3,'notation'),
 t('barline','barline','縦線','小節を区切る線。',3,'notation'),
 t('endline','endline','終止線','曲の最後などを示す細い線と太い線。',3,'notation'),
 t('breath','breath','ブレス','息を吸う場所を示す。',3,'notation'),
 t('repeat','repeat','反復記号','指定された範囲を繰り返す。',3,'repeat','repeat'),
 t('endings','endings','1番かっこ・2番かっこ','1回目と2回目で異なる終わり方をする。',5,'repeat'),
 t('meter2','2/4','四分の二拍子','四分音符を1拍とし、1小節に2拍。',3,'meter','meter2'),
 t('meter3','3/4','四分の三拍子','四分音符を1拍とし、1小節に3拍。',3,'meter','meter3'),
 t('meter4','4/4','四分の四拍子','四分音符を1拍とし、1小節に4拍。',3,'meter','meter4'),
 t('meter6','6/8','八分の六拍子','八分音符6つ分。ふつうは3つずつの大きな2拍に感じる。',4,'meter','meter6'),
 t('allegro','Allegro','アレグロ','速く、快活に。',5,'tempo','fast'),
 t('andante','Andante','アンダンテ','歩くような速さで。',5,'tempo','walking'),
 t('rit','rit.','リタルダンド','だんだん遅くする。',6,'tempo','rit'),
 t('accelerando','accel.','アッチェレランド','だんだん速くする。',6,'tempo','accel'),
 t('atempo','a tempo','ア・テンポ','元の速さに戻す。',6,'tempo'),
 t('largo','Largo','ラルゴ','幅広く、非常にゆるやかに。',6,'tempo','slow'),
 t('ds','D.S.','ダル・セーニョ','セーニョ記号の場所に戻る。',6,'repeat'),
 t('dc','D.C.','ダ・カーポ','曲の初めに戻る。',6,'repeat'),
 t('fine','Fine','フィーネ','指定に従ってここで終わる。',6,'repeat')
];
// Grade recommendations are our learning sequence, NOT official individual-symbol assignments.
export const SOURCE={
 mext:'https://www.mext.go.jp/component/a_menu/education/micro_detail/__icsFiles/afieldfile/2019/03/18/1387017_007.pdf#page=143',
 kyogei:'https://www.kyogei.co.jp/textbook/es/document/',
 kyoiku:'https://www.kyoiku-shuppan.co.jp/textbook/shou/ongaku/document/ducu1/r6plan.html'
};
export const KYOGEI_R6={
 2:['quarter','quarter-rest','eighth','eighth-rest','half'],
 3:['treble','dotted-half','dotted-quarter','meter2','meter3','meter4','whole'],
 4:['staccato','crescendo','decrescendo','meter6','dotted-eighth','sixteenth','sharp','f','mf','p','mp','repeat'],
 5:['bass','natural','endings','flat','slur','accent']
};
export const KYOIKU_R6={
 2:['whole','half','quarter','eighth','quarter-rest','eighth-rest'],
 3:['dotted-half','dotted-quarter','treble','staff','barline','endline','breath'],
 4:['meter4','dotted-eighth','sixteenth','sharp','natural','tie','staccato','crescendo','decrescendo','repeat'],
 5:['meter6','slur','bass','repeat','endings','f','mf','mp','p','accent','flat','whole-rest'],
 6:['whole-rest']
};
export function theoryDeck({grade=6,cumulative=true,publisher='recommend',mode='theory'}={}){
 const source=mode==='duration'?durationCards:theoryCards;
 if(publisher==='kyogei'||publisher==='kyoiku'){const ids=Object.entries(publisher==='kyogei'?KYOGEI_R6:KYOIKU_R6).filter(([g])=>cumulative?+g<=grade:+g===grade).flatMap(([,ids])=>ids);return source.filter(q=>ids.includes(q.id));}
 return source.filter(q=>cumulative?q.grade<=grade:q.grade===grade);
}
export const rhythmic=[
 {id:'r1',level:1,meter:4,ds:[1,1,1,1]},{id:'r2',level:1,meter:4,ds:[1,-1,1,1]},{id:'r3',level:1,meter:4,ds:[1,1,-1,1]},{id:'r4',level:1,meter:4,ds:[1,1,1,-1]},
 {id:'r5',level:2,meter:4,ds:[.5,.5,1,1,1]},{id:'r6',level:2,meter:4,ds:[1,.5,.5,1,1]},{id:'r7',level:2,meter:4,ds:[1,1,.5,.5,1]},{id:'r8',level:2,meter:4,ds:[.5,.5,1,.5,.5,1]},{id:'r9',level:2,meter:4,ds:[1,-.5,.5,1,1]},
 {id:'r10',level:3,meter:4,ds:[1.5,.5,1,1]},{id:'r11',level:3,meter:4,ds:[1,.5,1.5,1]},{id:'r12',level:3,meter:4,ds:[1,.25,.25,.25,.25,1,1]},{id:'r13',level:3,meter:4,ds:[.75,.25,1,1,1]},{id:'r14',level:3,meter:4,ds:[.5,-.5,.5,.5,1,1]},
 {id:'r15',level:4,meter:4,ds:[.25,.25,.5,1,-.5,.5,1]},{id:'r16',level:4,meter:4,ds:[.5,1,.5,1.5,.5]},{id:'r17',level:4,meter:4,ds:[1.5,.25,.25,1,-.5,.5]},{id:'r18',level:4,meter:4,ds:[.75,.25,-.5,.5,.5,.5,1]}
];
export function onsetBeats(ds){let b=0;return ds.flatMap(d=>{const out=d>0?[b]:[];b+=Math.abs(d);return out;});}
export const signature=(ds,kind='tap')=>kind==='tap'?onsetBeats(ds).join(','):ds.join(',');
export function rhythmOptions(target,pool,kind='tap',count=3){const seen=new Set([signature(target.ds,kind)]),out=[target];for(const p of pool){if(p.meter!==target.meter||seen.has(signature(p.ds,kind)))continue;out.push(p);seen.add(signature(p.ds,kind));if(out.length===count)break;}return out;}
// Assignment maximizes matches, then minimizes timing error; order preserving, one-to-one.
export function matchTaps(expected,actual,tolerance){
 const E=[...expected].sort((a,b)=>a-b),A=[...actual].sort((a,b)=>a-b),memo=new Map();
 function solve(i,j){if(i===E.length||j===A.length)return {n:0,error:0,pairs:[]};const k=i+','+j;if(memo.has(k))return memo.get(k);let options=[solve(i+1,j),solve(i,j+1)];const err=A[j]-E[i];if(Math.abs(err)<=tolerance){const s=solve(i+1,j+1);options.push({n:s.n+1,error:s.error+Math.abs(err),pairs:[{expected:E[i],actual:A[j],error:err},...s.pairs]});}options.sort((a,b)=>b.n-a.n||a.error-b.error);memo.set(k,options[0]);return options[0];}
 const best=solve(0,0);return {...best,missed:E.length-best.n,extra:A.length-best.n,accuracy:E.length+A.length?Math.round(200*best.n/(E.length+A.length)):100};
}
// Keep the broad beginner timing window. Check near-neighbour rhythmic shapes separately.
// Compare the middle attack relative to its two neighbours, not absolute latency.
// Apply only to a complete ordered attempt whose two outside attacks are plausible.
export function assessRhythmTaps(expected,actual,tolerance,beatMs){
 const base=matchTaps(expected,actual,tolerance),E=[...expected].sort((a,b)=>a-b),A=[...actual].sort((a,b)=>a-b),issues=[];
 if(E.length===A.length&&beatMs>0){
  for(let i=1;i<E.length-1;i++){
   const span=E[i+1]-E[i-1],startBeat=E[i-1]/beatMs,spanBeats=span/beatMs;
   if(Math.abs(startBeat-Math.round(startBeat))>1e-6||![1,2].some(b=>Math.abs(spanBeats-b)<1e-6))continue;
   const target=(E[i]-E[i-1])/span;
   if(![.25,.5,.75].some(f=>Math.abs(target-f)<1e-6))continue;
   const playedSpan=A[i+1]-A[i-1];
   if(playedSpan<=0||Math.abs(A[i-1]-E[i-1])>tolerance||Math.abs(A[i+1]-E[i+1])>tolerance)continue;
   const played=(A[i]-A[i-1])/playedSpan;
   // A small dead zone avoids rejecting a borderline natural timing fluctuation.
   const other=[.25,.5,.75].filter(f=>Math.abs(f-target)>1e-6).sort((a,b)=>Math.abs(a-played)-Math.abs(b-played))[0];
   if(Math.abs(played-other)+.025<Math.abs(played-target)){
    issues.push({index:i,startBeat,spanBeats,target,played,other,expected:E[i]});
   }
  }
 }
 const matched=base.pairs.filter(p=>!issues.some(x=>x.expected===p.expected)).length;
 return {...base,matched,issues,ok:base.missed===0&&base.extra===0&&issues.length===0};
}
export const SCORE_EXCERPTS=[
 {id:'mushi1910',name:'虫のこえ',author:'文部省（編）',edition:'尋常小学読本唱歌 1910年 p.24 冒頭2小節',source:'https://commons.wikimedia.org/wiki/File:TokuhonShoka1910_24_Mushi_no_Kowe_sheet_music.jpg',rights:'1910年発行・原譜のPD資料。旋律のみを再記譜・自前合成。',clef:'treble',key:'D',meter:2,tempo:80,notes:[['A',4,0,.5],['F',4,1,.5],['B',4,0,.5],['B',4,0,.5],['A',4,0,.5],['A',4,0,.5],['F',4,1,.5],[null,0,0,-.5]]},
 {id:'petzold1894',name:'メヌエット ト長調',author:'クリスティアン・ペツォールト',edition:'P. Waldersee 校訂 1894年 p.26 冒頭2小節（右手旋律）',source:'https://commons.wikimedia.org/wiki/File:IMSLP532968-PMLP357193-Pezold-BWV114a.pdf',rights:'1894年刊行（作曲者1733年没・校訂者1906年没）のPD版。右手旋律のみ再記譜・自前合成。',clef:'treble',key:'G',meter:3,tempo:100,notes:[['D',5,0,1],['G',4,0,.5],['A',4,0,.5],['B',4,0,.5],['C',5,0,.5],['D',5,0,1],['G',4,0,1],['G',4,0,1]]}
];

// Original short, diagnostic exercises; equal rhythm, identical starting pitch.
// Do not require absolute pitch. Only compare the differing notes/intervals.
export function melodyPairs(level=1){
 const definitions={
  1:[[0,1,0],[0,2,0],[1,2,1],[1,0,1],[2,1,0],[2,0,1]],
  2:[[0,1,2,1],[0,2,1,0],[1,0,2,1],[2,1,0,1],[1,2,0,2],[2,0,1,2]],
  3:[[0,2,4,2],[1,3,1,0],[2,0,3,1],[3,2,0,1],[1,4,2,3],[2,4,1,3]],
  4:[[0,3,2,4,1],[1,4,0,2,3],[2,0,4,3,1],[3,1,4,0,2],[4,2,3,1,0],[1,0,3,4,2]]
 };
 const base=definitions[level]||definitions[1],ds=level===1?[1,1,2]:level===2?[1,1,1,1]:level===3?[.5,.5,1,2]:[1,.5,.5,1,1];
 return base.map((steps,i)=>{
  const clef=level===4&&i%2===1?'bass':'treble',octave=clef==='bass'?3:4;
  const changed=steps.slice(),at=level===1?1+(i%2):1+(i%(steps.length-1));
  changed[at]=(steps[at]+(level<=2?1:2))%(level<=2?3:5);
  if(changed[at]===steps[at])throw Error('Identical melody choices');
  const convert=seq=>seq.map(step=>note(LETTERS[step],octave));
  return {id:'melody-'+level+'-'+(i+1),kind:'melody',clef,ds:[...ds],a:convert(steps),b:convert(changed),difference:at};
 });
}

// Keep beginning note-name choices within the studied range; use related
// distractors from the active course before widening to the same category.
export function quizChoices(q,deck,shuffle=a=>a){
 if(q.kind==='pitch'){
   if(q.n.accidental!==0&&!q.keyId)return q.options;
   const names=new Set(deck.filter(x=>x.kind==='pitch'&&(x.n.accidental===0||x.keyId)).map(x=>x.answer));
   const options=q.options.filter(x=>names.has(x)||x===q.answer);
   return options.length>=2?options:q.options;
 }
 const bank=q.kind==='duration'?durationCards:theoryCards;
 const answer=x=>q.askMeaning?(q.kind==='duration'?String(x.beats)+'拍':x.detail):x.name;
 const inGroup=x=>q.kind==='duration'?x.rest===q.rest:x.category===q.category;
 const choices=[q.answer];
 const add=items=>{for(const x of shuffle([...items])){const a=answer(x);if(a!==undefined&&!choices.includes(a))choices.push(a);if(choices.length>=4)break;}};
 add(deck.filter(x=>x.kind===q.kind&&inGroup(x)));
 if(choices.length<4)add(deck.filter(x=>x.kind===q.kind));
 if(choices.length<4)add(bank.filter(inGroup));
 if(choices.length<4)add(bank);
 return shuffle(choices.slice(0,4));
}

export function pitchHint(q){
 const bass=q.clef==='bass',position=bass?'ヘ音記号の上から2本目の線':'ト音記号の下から2本目の線';
 const key=KEYS[q.keyId],anchor=note(bass?'F':'G',bass?3:4,bass&&q.keyId==='G'?1:0);
 if(!key)return position+'は'+fixedName(anchor)+'だよ。';
 return key.label.replace('（発展）','')+'では、'+position+'の階名は'+degreeName(anchor,key)+'だよ。そこから数えよう。';
}
