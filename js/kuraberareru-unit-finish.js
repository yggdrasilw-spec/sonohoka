const unitExtension = (() => {
 const origin = {kind:'origin',above:0,below:0};
 const mark = (kind,above,below,position) => ({kind,above,below,position});
 const operand = (value,role) => `<span class="${role}">${value}</span>`;

 function raceTrack(cars,limit,clock,{animate=false,previous=0,showClock=true,stopAt}={}) {
  const tick=animate&&clock>previous;
  const clockMarkup=clock?`スタートから <span class="clock-source">${clock}秒</span><span class="clock-value${tick?' reading':''}"
   aria-hidden="true" style="--clock-start:${previous};--clock-end:${clock};--clock-steps:${Math.max(1,clock-previous)};--clock-duration:${(clock-previous)*.62}s"></span>`:'スタート前';
  return `<div class="motion-panel" aria-label="2台の車が進むようす">
   ${showClock?`<p class="unit-clock">${clockMarkup}</p>`:''}
   ${cars.map((car,i)=>{
    const seconds=Math.min(clock,car.time);
    const before=Math.min(previous,car.time);
    const distance=Number((car.distance*seconds/car.time).toFixed(2));
    const percent=100*distance/limit;
    const from=100*car.distance*before/car.time/limit;
    const color=i===0?'#9a461c':'#235286';
    const moving=animate&&seconds>before;
    const duration=(seconds-before)*(showClock ? .62 : 2.4);
    return `<div class="race-lane">
     <p class="lane-name" style="color:${color}">${car.name}</p>
     <div class="race-road${moving?' playing':''}" aria-hidden="true" style="--end:${percent}%;--from:${from}%;--duration:${duration}s;--progress-from:${seconds?before/seconds:0};--car:${color}">
      <span class="race-start"></span>${stopAt?`<span class="race-goal" style="left:${100*stopAt/limit}%"></span>`:''}
      ${seconds?'<span class="race-trail"></span>':''}
      <span class="race-car at-end">${car.name.slice(-1)}</span>
     </div>
     <div class="race-meter" aria-hidden="true" style="--ticks:${limit}"></div>
     <div class="race-labels" aria-hidden="true"><span>0m</span>${stopAt&&stopAt<limit?`<span>${stopAt}m</span>`:''}<span>${limit}m</span></div>
     <p>${clock?`${seconds}秒で ${distance}m`:'スタートの位置'}</p>
    </div>`;
   }).join('')}</div>`;
 }

 function raceScene(title,lead,cars,limit,reason,hint) {
  return {
   title,lead,reveal:'車の動きを見る',stages:Math.max(...cars.map(car=>car.time)),stepLabel:()=> '1秒すすめる',
   prompt:'どちらの車が速い？',
   options:['赤い車A','青い車B'],answer:'赤い車A',reason,hint,
   readModel:cars.map(car=>`${car.name}は${car.distance}mを${car.time}秒で進みました。`).join(' '),
   view:(state,animate)=>raceTrack(cars,limit,state.stage,{
    animate,previous:state.previous,stopAt:cars.every(car=>car.distance===limit)?limit:null
   }),
   readStep:stage=>`スタートから${stage}秒。`+cars.map(car=>{
    const elapsed=Math.min(stage,car.time);
    return `${car.name}は${elapsed}秒で${Number((car.distance*elapsed/car.time).toFixed(2))}m。`;
   }).join(' ')
  };
 }

 function quantityModel(spec,values,shown,animate) {
  const max=Math.max(...values);
  return `<div class="pens visual-pens">${spec.items.map((item,i)=>`<article class="model-card">
   <h4>${item.name}</h4><p>${item.base}${spec.unitBase}で ${item.total}${spec.topUnit}</p>
   <ol class="equal-parts quantity-tiles" style="--groups:3" aria-hidden="true">
    ${Array.from({length:item.base},(_,cell)=>`<li${shown&&cell===0?' class="is-new"':''}>${shown?`${values[i]}${spec.topUnit}`: `1${spec.unitBase}`}</li>`).join('')}
   </ol>
   ${shown?`<p class="model-result">1${spec.unitBase}あたり ${values[i]}${spec.topUnit}</p>
    <div class="measure-bar" aria-hidden="true"><span class="quantity-fill${animate?' is-animated':''}" style="width:${100*values[i]/max}%"></span></div>`:''}
  </article>`).join('')}</div>`;
 }

 function rateRace(spec,values,shown,animate) {
  const distanceIsUnit=spec.model==='unit-distance';
  const cars=spec.items.map((item,i)=>({
   name:item.name,time:distanceIsUnit?values[i]:1,distance:distanceIsUnit?1:values[i]
  }));
  const end=Math.max(...cars.map(car=>car.time));
  const limit=distanceIsUnit?2:3;
  return `<p class="note">${distanceIsUnit?'2台を同じ1mの位置で止め、そこまでにかかった時間を比べます。':
   '2台を同じ1秒で止め、進んだ道のりを比べます。'} 動きは、途中も同じ速さで進むと考えた図です。</p>
   ${raceTrack(cars,limit,shown?end:0,{animate,showClock:false,stopAt:distanceIsUnit?1:null})}`;
 }

 function ratioScene(spec) {
  const values=spec.items.map(item=>item.total/item.base);
  const scale=Math.max(...spec.items.map(item=>item.base));
  return {
   ...spec,reveal:spec.reveal||'1あたりの図と式をたしかめる',
   view(state,animate) {
    const {shown}=state;
    const charts=spec.items.map((item,index)=>{
     const total=operand(item.total,'upper');
     const base=operand(item.base,'lower');
     const result=operand(shown?values[index]:'□','target');
     return drawNumberLines({
      title:item.name,topName:spec.topName,bottomName:spec.bottomName,scale,
      points:[origin,mark('target',shown?values[index]:'□',1),mark('original',item.total,item.base)],
      equation:`<p>${operand('□','target')} × ${base} ＝ ${total}</p>
       ${shown?`<p>${total} ÷ ${base} ＝ ${result}（${spec.topUnit}）</p>`:''}`
     });
    }).join('');
    const model=spec.unitBase?quantityModel(spec,values,shown,animate):rateRace(spec,values,shown,animate);
    return {primary:`${table(spec.items.map(item=>item.name),[spec.bottomName,spec.topName],[
     spec.items.map(item=>item.base),spec.items.map(item=>item.total)
    ])}
    ${model}`,details:`<div class="number-line-list">${charts}</div>${spec.teacherNotes||''}`};
   },
   readModel:spec.items.map((item,index)=>`${item.name}は、${item.total}を${item.base}で割ると、${values[index]}${spec.topUnit}です。`).join(' ')
  };
 }

 const applications = [
  ratioScene({
   title:'町のこみぐあいを比べる',lead:'町Aには6km²に900人、町Bには4km²に800人が住んでいます。1km²あたりの人数を人口密度といいます。',
   prompt:'1km²あたりの人数が多いのはどちら？',options:['町A','町B'],answer:'町B',
   reason:'町Aは150人、町Bは200人。1km²で比べると、町Bのほうがこんでいます。',
   hint:'町全体の人数は町Aのほうが多いですね。図の下の線で1を見つけ、その真上にある人数を比べましょう。',
   topName:'人口（人）',bottomName:'面積（km²）',topUnit:'人',unitBase:'km²',
   items:[{name:'町A',base:6,total:900},{name:'町B',base:4,total:800}]
  }),
  ratioScene({
   title:'ガソリン1Lで進む道のり',lead:'車Aは5Lで75km、車Bは4Lで72km進みました。',
   prompt:'同じ1Lで長い道のりを進むのはどちら？',options:['車A','車B'],answer:'車B',
   reason:'1Lで、車Aは15km、車Bは18km進みます。ガソリンの量を1Lにそろえると、車Bのほうが長く進みます。',
   hint:'進んだ道のりをガソリンの量で割り、1Lの真上に出る数を見ましょう。',
   topName:'道のり（km）',bottomName:'ガソリン（L）',topUnit:'km',unitBase:'L',
   items:[{name:'車A',base:5,total:75},{name:'車B',base:4,total:72}]
  })
 ];

 function speedUnits(state,animate) {
  const sixty=expanded=>`<div class="time-sixty${animate?(expanded?' is-expanding':' fi'):''}" aria-hidden="true">${'<i></i>'.repeat(60)}</div>`;
  const steps=[
   {name:'時速',time:'1時間',distance:'72km',formula:'1時間で72km'},
   {name:'分速',time:'1分',distance:'1200m',formula:'72000 ÷ 60 ＝ 1200'},
   {name:'秒速',time:'1秒',distance:'20m',formula:'1200 ÷ 60 ＝ 20'}
  ];
  return `<div class="motion-panel">
   <p><strong>1時間 ＝ 60分</strong>　<strong>1分 ＝ 60秒</strong></p>
   ${state.stage>=1?`<div class="time-share">${sixty(false)}
    <div><p>1時間を60分に分けると、色のついた1つが1分。</p><p class="formula">72000 ÷ 60 ＝ 1200（m）</p></div></div>`:
    '<p>時速は1時間、分速は1分、秒速は1秒に進む道のりです。72kmは72000mです。</p>'}
   ${state.stage===2?`<div class="time-share">${sixty(true)}
    <div><p>色のついた1分を拡大。60秒に分けると、色のついた1つが1秒。</p><p class="formula">1200 ÷ 60 ＝ 20（m）</p></div></div>
   <div class="unit-measures">${steps.map(step=>`<div class="unit-measure"><span>${step.name}（${step.time}）</span><strong>${step.distance}</strong><small>${step.formula}</small></div>`).join('')}</div>
   `:''}
  </div>`;
 }

 function travelScene(spec) {
  const {time,distance,timeUnit,distanceUnit,rate,seek}=spec;
  const byDistance=seek==='distance';
  return {
   ...spec,reveal:'まとめて図を見る',stages:time,
   stepLabel:()=>byDistance?`${rate}${distanceUnit}を 1区切り足す`:`${rate}${distanceUnit}を 1区切り数える`,
   readStep:stage=>`${stage}区切りで、${stage*rate}${distanceUnit}です。`,
   readModel:`${rate}${distanceUnit}ずつ${time}区切りで、${distance}${distanceUnit}です。`,
   view(state,animate) {
    const lengths=state.stage;
    const intervals=`<div class="motion-panel">
     <p>${lengths?`1区切りは${rate}${distanceUnit}。${lengths}区切りで${lengths*rate}${distanceUnit}。`:
      byDistance?`1${timeUnit}ごとに${rate}${distanceUnit}ずつ足していこう。`:`全部の${distance}${distanceUnit}に、1分分の${rate}${distanceUnit}がいくつ入るかな？`}</p>
     <ol class="equal-parts travel-groups" style="--groups:${time}" aria-label="${rate}${distanceUnit}ずつの${lengths}区切り">
      ${Array.from({length:time},(_,i)=>i<lengths?`<li${animate&&i===lengths-1?' class="is-new"':''}>${rate}${distanceUnit}<small>1${timeUnit}で</small></li>`:
       '<li class="is-empty" aria-hidden="true"></li>').join('')}</ol></div>`;
    const upper=operand(rate,'upper'), lower=operand(time,'lower');
    const unknownTop=byDistance&&!state.shown?'□':distance;
    const unknownBottom=!byDistance&&!state.shown?'□':time;
    const equation=byDistance
     ?`<p class="guide-rule">道のり ＝ 速さ × 時間</p><p>${upper} × ${lower} ＝ ${operand(unknownTop,'target')}（${distanceUnit}）</p>`
     :`<p class="guide-rule">時間 ＝ 道のり ÷ 速さ</p><p>${operand(distance,'upper')} ÷ ${upper} ＝ ${operand(unknownBottom,'target')}（${timeUnit}）</p>`;
    return {primary:intervals,details:drawNumberLines({
     title:'1区切りと全部の対応',topName:`道のり（${distanceUnit}）`,bottomName:`時間（${timeUnit}）`,scale:time,
     points:[origin,mark('original',rate,1),mark('target',unknownTop,unknownBottom,time)],equation
    })};
   }
  };
 }

 function reviewChunks(parts,label,aria) {
  return `<ol class="equal-parts" style="--groups:${parts}" aria-label="${aria}">${Array.from({length:parts},()=>`<li>${label}</li>`).join('')}</ol>`;
 }

 function reviewTravel(state,{rate,time,timeUnit,distanceUnit,seek='distance'}) {
  const distance=rate*time;
  const timeUnknown=seek==='time'&&!state.solved;
  return drawNumberLines({
   title:'1区切りと全部の対応',topName:`道のり（${distanceUnit}）`,bottomName:`時間（${timeUnit}）`,
   scale:time,
   points:[origin,mark('original',rate,1),mark('target',seek==='distance'&&!state.solved?'□':distance,timeUnknown?'□':time,time)],
   equation:seek==='distance'
    ?`<p>${operand(rate,'upper')} × ${operand(time,'lower')} ＝ ${operand(state.solved?distance:'□','target')}</p>`
    :`<p>${operand(distance,'upper')} ÷ ${operand(rate,'upper')} ＝ ${operand(state.solved?time:'□','target')}</p>`
  });
 }
 function comparedUnits() {
  return `<div class="unit-cards" aria-label="こみぐあいと速さを、1あたりで表した図">
   <div class="model-card shared-unit-card"><h4>うさぎ小屋</h4>
    <svg viewBox="0 0 170 94" aria-hidden="true">
     <rect x="44" y="6" width="80" height="80" rx="5" fill="#e3f3df" stroke="#176247" stroke-width="3"/>
     ${rabbitEmoji(66,46,28)}${rabbitEmoji(102,46,28)}
    </svg><p><strong>1㎡</strong> あたり 2ひき</p>
   </div>
   <div class="model-card shared-unit-card"><h4>車</h4>
    <svg viewBox="0 0 170 94" aria-hidden="true">
     <rect x="11" y="31" width="148" height="25" rx="5" fill="#e2eee4"/>
     <path d="M18 44H150M139 35L150 44L139 53" fill="none" stroke="#235286" stroke-width="4"/>
     <text x="18" y="72" font-size="14" fill="#182c25" text-anchor="middle">0m</text>
     <text x="150" y="72" font-size="14" fill="#182c25" text-anchor="middle">4m</text>
    </svg><p><strong>1秒</strong> あたり 4m</p>
   </div>
  </div>`;
 }

 const speed = [
  raceScene('同じ道のりなら、どちらが速い？','赤い車Aと青い車Bが、同じ6mのコースを走ります。',
   [{name:'赤い車A',time:3,distance:6},{name:'青い車B',time:4,distance:6}],6,
   '同じ6mを、赤い車Aは3秒、青い車Bは4秒で進みました。同じ道のりなら、時間が短いほうが速いです。',
   'どちらもゴールは6mです。先に着いたのはどちらか、もう一度見てみましょう。'),
  raceScene('同じ時間なら、どちらが速い？','同じ2台を、こんどは同じ4秒間だけ走らせます。',
   [{name:'赤い車A',time:4,distance:8},{name:'青い車B',time:4,distance:6}],8,
   '同じ4秒で、赤い車Aは8m、青い車Bは6m進みました。同じ時間なら、遠くまで進むほうが速いです。',
   '時間はどちらも4秒です。車が止まった位置を比べましょう。'),
  ratioScene({
   title:'1秒で進む道のりを比べる',lead:'別の2台を比べます。車Cは5mを2秒、車Dは8mを4秒で進みました。',
   prompt:'1秒で遠くまで進むのはどちら？',options:['車D','車C'],answer:'車C',
   reason:'1秒で車Cは2.5m、車Dは2m。車Cのほうが速いです。速さは、道のりを時間で割って求めます。',
   hint:'全部の道のりは車Dのほうが長いです。下の線の1秒に対応する、上の線の道のりを比べましょう。',
   topName:'道のり（m）',bottomName:'時間（秒）',topUnit:'m',model:'unit-time',reveal:'1秒だけ走らせる',
   items:[{name:'車C',base:2,total:5},{name:'車D',base:4,total:8}],
   teacherNotes:`<details class="unit-summary concept-source"><summary>先生向け｜計って比べる授業と参考動画</summary>
    <p>図を動かす前に、表の「2秒」「8m」を指して「時間だけ、道のりだけを見て決められる？」と聞きます。次に2台を同じ1秒で止め、どちらが遠くまで進んだかを指で示してもらいます。</p>
    <p>授業では、おもちゃの車を2台走らせ、別々の長さのコースを進む時間をストップウォッチで測ります。道のりと時間を黒板に並べたら、「どちらも1秒ぶんにしたら？」と問い、道のりを秒数で割ります。実測で求めるのは、コース全体をならした1秒あたりの道のりです。</p>
    <p><a href="https://www.youtube.com/watch?v=aPho-vUPRqI&amp;t=219s" target="_blank" rel="noopener noreferrer">タカタ先生の「速さ」を見る（走った記録の比較は3:39ごろ）</a></p>
   </details>`
  }),
  ratioScene({
   title:'1mを進む時間を比べる',lead:'同じ車Cと車Dを、今度は1m進むのにかかる時間で比べます。',
   prompt:'同じ1mを短い時間で進むのはどちら？',options:['車C','車D'],answer:'車C',
   reason:'1mを進むのに車Cは0.4秒、車Dは0.5秒。1mにかかる時間が短い車Cのほうが速いです。',
   hint:'同じ1mで、秒の数が小さいほうを選びましょう。',
   topName:'時間（秒）',bottomName:'道のり（m）',topUnit:'秒',model:'unit-distance',reveal:'1mで止める',
   items:[{name:'車C',base:5,total:2},{name:'車D',base:8,total:4}]
  }),
  {
   title:'時速・分速・秒速',lead:'ある電車は、同じ速さで1時間に72km進みます。',
   reveal:'まとめて図を見る',view:speedUnits,stages:2,
   stepLabel:stage=>stage===0?'1時間を60分に分ける':'1分を60秒に分ける',
   readStep:stage=>stage===1?'色の付いた1つが1分。72000メートルを60で割ると、分速1200メートルです。':'',
   readModel:'1時間は60分、1分は60秒です。72キロメートルは7万2千メートル。60で割ると分速1200メートル。さらに60で割ると秒速20メートルです。',
   prompt:'この電車が1秒に進む道のりは？',options:['1200m','20m','72km'],answer:'20m',
   reason:'1分で1200m進むので、1200を60で割ると1秒で20m。秒速20mと表します。',
   hint:'「秒」速は1秒分です。1分を60秒に分けたときを図で見ましょう。'
  },
  travelScene({
   title:'速さと時間から、道のりを求める',lead:'バスが時速50kmで3時間進みます。1時間に50kmずつ進むと考えましょう。',
   distance:150,time:3,timeUnit:'時間',distanceUnit:'km',rate:50,seek:'distance',
   prompt:'3時間に進む道のりは？',options:['150km','50km','100km'],answer:'150km',
   reason:'1時間で50km。3時間分は50 × 3 ＝ 150で、150kmです。',
   hint:'50kmの区切りが3つあります。50を3回足して確かめましょう。'
  }),
  travelScene({
   title:'速さと道のりから、時間を求める',lead:'分速80mで歩くとき、400m進むのに何分かかるかな？',
   distance:400,time:5,timeUnit:'分',distanceUnit:'m',rate:80,seek:'time',
   prompt:'400mを歩く時間は？',options:['4分','5分','8分'],answer:'5分',
   reason:'400mには、1分に歩く80mが5つ入ります。400 ÷ 80 ＝ 5なので、5分です。',
   hint:'80mを1分分として、400mの中にいくつ入るか数えましょう。'
  })
 ];

 const finish = [
  {
   title:'いかしてみよう・100gあたり',lead:'同じ種類のお茶です。ふくろAは200gで280円、ふくろBは300gで360円です。',
   prompt:'100gあたりのねだんが安いのは？',options:['ふくろA','ふくろB'],answer:'ふくろB',
   hint:'200gは100gが2つ、300gは100gが3つです。ねだんもそれぞれ同じ数に分けましょう。',
   reason:'100gにそろえると、Aは280 ÷ 2 ＝ 140円。Bは360 ÷ 3 ＝ 120円です。Bのほうが安いです。',
   view:state=>`<div class="unit-cards">
    ${[{name:'ふくろA',parts:2,price:280},{name:'ふくろB',parts:3,price:360}].map(({name,parts,price})=>`<article class="model-card">
     <h4>${name}</h4><p>全部で${price}円</p>
     ${reviewChunks(parts,state.solved?`100g・${price/parts}円`:'100g',`100gが${parts}つ`)}
     <p class="formula model-formula">${price} ÷ ${parts} ＝ ${state.solved?price/parts:'□'}（円）</p></article>`).join('')}
   </div>`
  },
  {
   title:'いかしてみよう・音が進む道のり',lead:'遠くの実験で光と音が同時に出ました。光が見えてから3秒後に音が聞こえました。音は1秒に約340m進むとします。光が届く時間は考えません。',
   prompt:'実験の場所までのおよその道のりは？',options:['約340m','約680m','約1020m'],answer:'約1020m',
   hint:'1秒分は約340mです。3秒分は、340mのまとまりが3つです。',
   reason:'340 × 3 ＝ 1020なので、実験の場所は約1020m先です。',
   view:state=>reviewTravel(state,{rate:340,time:3,timeUnit:'秒',distanceUnit:'m'})
  },
  {
   title:'たしかめよう・1人あたりから全体へ',lead:'60人が使う広場は、1人あたり12㎡の広さです。',
   prompt:'広場全体の面積は？',options:['720㎡','60㎡','72㎡'],answer:'720㎡',
   hint:'1人分の12㎡が60人分あります。',reason:'1人分の12㎡を60倍します。12 × 60 ＝ 720㎡です。'
  },
  {
   title:'たしかめよう・1本あたりのねだん',lead:'えんぴつAは6本で360円、えんぴつBは10本で550円です。',
   prompt:'1本あたりのねだんが安いのは？',options:['えんぴつA','えんぴつB'],answer:'えんぴつB',
   hint:'合計のねだんを本数で割り、1本分を比べます。',
   reason:'360 ÷ 6 ＝ 60円、550 ÷ 10 ＝ 55円。1本で比べると、えんぴつBが安いです。'
  },
  {
   title:'たしかめよう・秒速から分速へ',lead:'自転車が10秒で40m進みます。同じ速さで走り続けます。',
   prompt:'この自転車の分速は？',options:['分速40m','分速400m','分速240m'],answer:'分速240m',
   hint:'まず40を10で割って1秒分を求めます。1分は60秒です。',
   reason:'40 ÷ 10 ＝ 4で秒速4m。1分は60秒なので、4 × 60 ＝ 240で分速240mです。'
  },
  {
   title:'たしかめよう・時間の単位をそろえる',lead:'秒速3mで走る自転車が、10分間に進む道のりを考えます。',
   prompt:'自転車が進む道のりは？',options:['30m','1800m','300m'],answer:'1800m',
   hint:'速さは1秒分です。10分を600秒に直してから考えましょう。',
   reason:'10分は600秒です。3 × 600 ＝ 1800で、1800m進みます。',
   view:state=>`<div class="motion-panel">
    <div class="unit-measures">
     <div class="unit-measure"><span>1分</span><strong>60秒</strong></div>
     <div class="unit-measure"><span>10分</span><strong>${state.wrong||state.solved?'600秒':'□秒'}</strong><small>1分の10倍</small></div>
     <div class="unit-measure"><span>道のり</span><strong>${state.solved?'1800m':'□m'}</strong><small>1秒に3m</small></div>
    </div></div>`
  },
  {
   title:'たしかめよう・時間を求める',lead:'分速70mで歩いて、560m先の図書館に向かいます。',
   prompt:'図書館まで何分かかる？',options:['7分','9分','8分'],answer:'8分',
   hint:'全体の560mの中に、1分で進む70mがいくつ入りますか？',
   reason:'560 ÷ 70 ＝ 8なので、8分です。70 × 8 ＝ 560で確かめられます。',
   view:state=>reviewTravel(state,{rate:70,time:8,timeUnit:'分',distanceUnit:'m',seek:'time'})
  },
  {
   title:'つないで考えよう',lead:'うさぎ小屋のこみぐあいは「1㎡に何ひき」、車の速さは「1秒に何m」で表せます。',
   prompt:'2つの比べ方に共通する工夫は？',options:['1あたりにそろえる','全部の数だけを比べる'],answer:'1あたりにそろえる',
   hint:'1㎡と1秒には、どちらにも「1」があります。何を1にそろえたか考えましょう。',
   reason:'面積や時間を1にそろえると、同じ基準で比べられます。これが単位量あたりの大きさを使う考え方です。',
   view:comparedUnits
  },
  {
   title:'学習のふり返り',
   lead:'家やお店で、「1本あたり」「100gあたり」「1時間あたり」などの表示を探してみよう。何と何を組み合わせた数か、説明してみよう。',
   view:(_state,_animate,states)=>`<div class="unit-summary">
    <p>たしかめた問題 <strong>${states.filter(state=>state.solved).length} / ${states.length-1}問</strong></p>
    <dl><dt><strong>1あたりで比べる</strong></dt><dd>全体の量を、そろえたい量で割る。</dd>
    <dt><strong>速さ・道のり・時間</strong></dt><dd>速さ ＝ 道のり ÷ 時間<br>道のり ＝ 速さ × 時間<br>時間 ＝ 道のり ÷ 速さ</dd></dl>
    <div class="answers"><button class="step-action" data-action="extension-reset">しあげを もう一度とく</button>
     <button data-lesson="concept">補足で「1あたり」をたしかめる</button></div>
   </div>`
  }
 ];

 const chapters = {applications,speed,finish,concept:unitConceptScenes};
 const newAnswer = () => ({stage:0,previous:0,shown:false,solved:false,wrong:false,feedback:''});
 function makeProgress() {
  return Object.fromEntries(Object.entries(chapters).map(([name,scenes])=>[name,{
   step:0,questions:scenes.map(newAnswer)
  }]));
 }
 function render(name,progress,animate) {
  const scenes=chapters[name];
  const {step,questions}=progress;
  const scene=scenes[step], state=questions[step];
  const picker=`<label class="scene-picker"><span>場面をえらぶ</span>
   <select id="unit-scene-select">${scenes.map((item,i)=>`<option value="${i}"${i===step?' selected':''}>${item.title}</option>`).join('')}</select></label>`;
  const view=scene.view?.(state,animate,questions)||'';
  const primary=typeof view==='string'?view:view.primary;
  const details=typeof view==='string'?'':view.details;
  const stageButton=scene.stepLabel&&!state.shown?`<button class="step-action" data-action="extension-step">${scene.stepLabel(state.stage)}</button>`:'';
  const controls=scene.reveal?`<div class="unit-controls answers">
   ${stageButton}
   <button class="${stageButton?'':'step-action'}" data-action="extension-show">${state.shown?'もう一度見る':scene.reveal}</button>
   ${state.stage>0?'<button data-action="extension-model-reset">図をはじめに戻す</button>':''}</div>`:'';
  const canAnswer=scene.prompt&&(!scene.reveal||state.shown);
  const question=canAnswer?`<p class="question">${scene.prompt}</p>${answerButtons(scene.options,'extension-answer',state.solved?scene.answer:'')}`:'';
  const reading=state.shown?scene.readModel||'':state.stage?scene.readStep?.(state.stage)||'':'';
  return {
   html:picker+`<h2>${scene.title}</h2><p>${scene.lead}</p>${primary}${controls}${details}${question}<div data-feedback-slot></div>`,
   story:`${scene.lead} ${reading} ${canAnswer?scene.prompt:''}`,
   ready:!scene.prompt||state.solved
  };
 }
 function act(name,progress,action,value) {
  const scene=chapters[name][progress.step];
  const state=progress.questions[progress.step];
  if(action==='extension-reset'){
   progress.questions=chapters[name].map(newAnswer);
   progress.step=0;
   return '#unit-scene-select';
  }
  if(action==='extension-model-reset'){
   state.stage=0;
   state.previous=0;
   state.shown=false;
   state.feedback='';
   state.wrong=false;
   return scene.stepLabel?'[data-action="extension-step"]':'[data-action="extension-show"]';
  }
  if(action==='extension-show'||action==='extension-step'){
   const steps=scene.stages||1;
   state.previous=action==='extension-show'?0:state.stage;
   state.stage=action==='extension-show'?steps:Math.min(state.stage+1,steps);
   state.shown=state.stage===steps;
   return state.shown?'[data-action="extension-show"]':'[data-action="extension-step"]';
  }
  if(action!=='extension-answer') return '#unit-scene-select';
  state.solved=value===scene.answer;
  state.wrong=!state.solved;
  state.feedback=state.solved?scene.reason:scene.hint;
  return '#activity-feedback';
 }
 return {chapters,makeProgress,render,act};
})();
