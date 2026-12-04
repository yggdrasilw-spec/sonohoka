const unitConceptScenes = (() => {
 const examples = [
  {name:'えんぴつのねだん',basis:'1本',known:'5本',total:350,unit:'円',groups:5},
  {name:'リボンの重さ',basis:'1m',known:'4m',total:28,unit:'g',groups:4},
  {name:'コピーをとるペース',basis:'1分',known:'4分',total:24,unit:'枚',groups:4},
  {name:'町の人口密度',basis:'1km²',known:'4km²',total:600,unit:'人',groups:4},
  {name:'米のとれぐあい',basis:'1アール',known:'4アール',total:240,unit:'kg',groups:4},
  {name:'車の燃費',basis:'1L',known:'4L',total:72,unit:'km',groups:4},
  {name:'お茶のねだんを100gで見る',basis:'100g',known:'300g',total:450,unit:'円',groups:3,
   note:'100gを1まとまりとすると、300gは3まとまり。ねだんを3で割ると100g分になります。'}
 ];

 function equalize({counts,labels,objectUnit,basis,afterText,bands},state,animate) {
  const width=counts.length*61+8, baseline=127, pitch=17;
  const total=counts.reduce((sum,count)=>sum+count,0);
  const share=total/counts.length;
  const on=state.shown;
  const now=on?counts.map(()=>share):counts;
  const pile=values=>values.flatMap((count,col)=>Array.from({length:count},(_,level)=>({
   col,level,x:14+61*col,y:baseline-pitch*(level+1)
  })));
  const start=pile(counts), shown=pile(now);
  const slot=({col,level})=>col*100+level;
  const shownSlots=new Set(shown.map(slot)), startSlots=new Set(start.map(slot));
  const moving=start.filter(item=>!shownSlots.has(slot(item)));
  const bricks=shown.map(item=>{
   const from=startSlots.has(slot(item))?null:moving.shift();
   const shift=from&&animate?` class="item-shift" style="--shift-x:${from.x-item.x}px;--shift-y:${from.y-item.y}px"`:'';
   return `<g transform="translate(${item.x},${item.y})"><g${shift}>
    <rect data-token data-column="${item.col}" width="40" height="13" rx="3" fill="${from?'#f0a65d':'#72ac87'}" stroke="${from?'#985028':'#2b684b'}"/>
   </g></g>`;
  }).join('');
  const columns=counts.map((_,i)=>{
   const x=4+61*i;
   return `<rect x="${x}" y="15" width="60" height="113" rx="8" fill="#fff" stroke="#bfd3c5"/>
    <text class="count-text" x="${x+30}" y="149">${now[i]}${objectUnit}</text>
    <text class="count-text" x="${x+30}" y="173" style="font-size:14px">${labels[i]}</text>`;
  }).join('');
  const groups=bands?`<div class="concept-bands"><span>はじめの2分</span><span>次の4分</span></div>`:'';
  const note=on
   ?`<p>${afterText}</p><p class="concept-formula">${total} ÷ ${counts.length} ＝ <strong>${share}${objectUnit}</strong></p>`
   :`<p>全部で ${total}${objectUnit}。オレンジ色に変わる分を動かして、同じ数ずつにしよう。</p>`;
  return `<div class="motion-panel concept-diagram">${groups}
   <svg viewBox="0 0 ${width} 184" style="max-width:${width*1.4}px" role="img" aria-label="${labels.map((label,i)=>label+'は'+now[i]+objectUnit).join('、')}">
    ${columns}
    ${on?`<path d="M4 ${baseline-pitch*share-3}H${width-4}" fill="none" stroke="#9c5a25" stroke-dasharray="4 4"/>`:''}
    ${bricks}
   </svg>
   ${note}${on?`<p><strong>${basis}あたり ${share}${objectUnit}</strong></p>`:''}
  </div>`;
 }

 function bothDirections(state) {
  const cards=[
   {topName:'道のり（m）',bottomName:'時間（秒）',upper:8,lower:4,amount:2,heading:'1秒で何m？',unit:'m'},
   {topName:'時間（秒）',bottomName:'道のり（m）',upper:4,lower:8,amount:0.5,heading:'1mに何秒？',unit:'秒'}
  ];
  return `<div class="number-line-list">${cards.map(card=>drawNumberLines({
   title:card.heading,topName:card.topName,bottomName:card.bottomName,scale:card.lower,
   points:[
    {kind:'origin',above:0,below:0},
    {kind:'target',above:state.shown?card.amount:'□',below:1},
    {kind:'original',above:card.upper,below:card.lower}
   ],
   equation:`<p><span class="upper">${card.upper}</span> ÷ <span class="lower">${card.lower}</span> ＝
    <span class="target">${state.shown?card.amount:'□'}</span>（${card.unit}）</p>`
  })).join('')}</div>`;
 }

 function exampleCard({name,basis,known,total,unit,groups,note}) {
  const amount=total/groups;
  return `<details class="concept-example">
   <summary>${name}</summary>
   <div class="concept-example-body">
    <p>${known}で ${total}${unit}</p>
    <p>そろえる量は <span class="basis-tag">${basis}</span></p>
    <ol class="equal-parts" style="--groups:${groups}" aria-label="${basis}のまとまりが${groups}つ">
     ${Array.from({length:groups},()=>`<li><span>${basis}</span><span>${amount}${unit}</span></li>`).join('')}
    </ol>
    ${note?`<p class="note">${note}</p>`:''}
    <p class="concept-formula">${total} ÷ ${groups} ＝ ${amount}${unit}</p>
    <p><strong>${basis}あたり ${amount}${unit}</strong></p>
   </div>
  </details>`;
 }

 function balanceModel(state,animate) {
  const {stage,previous}=state;
  const aligned=stage>=1;
  const one=stage>=2;
  const rows=[0,1,2];
  const left=rows.map(i=>{
   const startX=46+26*i, startY=108;
   const x=aligned?72:startX, y=aligned?43+28*i:startY;
   const shift=aligned&&animate&&previous===0
    ? ` class="item-shift" style="--shift-x:${startX-x}px;--shift-y:${startY-y}px"`:'';
   return `<g opacity="${one&&i>0?.24:1}" transform="translate(${x},${y})"><g${shift}>
    <rect x="-10" y="-10" width="20" height="20" rx="5" fill="#d5e6f5" stroke="#37618b" stroke-width="2"/>
    <circle r="3" fill="#37618b"/>
   </g></g>`;
  }).join('');
  const right=rows.flatMap(i=>rows.map(j=>{
   const startX=265+22*j, startY=110-19*i;
   const x=startX, y=aligned?43+28*i:startY;
   const shift=aligned&&animate&&previous===0
    ? ` class="item-shift" style="--shift-x:0px;--shift-y:${startY-y}px"`:'';
   return `<g opacity="${one&&i>0?.24:1}" transform="translate(${x},${y})"><g${shift}>
    <rect x="-8" y="-8" width="16" height="16" rx="2" fill="#f5d6aa" stroke="#945b14" stroke-width="2"/>
   </g></g>`;
  })).join('');
  const guides=aligned?rows.map(i=>{
   const y=43+28*i;
   return `<g opacity="${one&&i>0?.24:1}">
    <rect x="36" y="${y-13}" width="288" height="26" rx="7" fill="${one&&i===0?'#e4f2dc':'#f1f5f2'}" stroke="${one&&i===0?'#286947':'#abbeb2'}"/>
    <text x="180" y="${y+5}" text-anchor="middle" fill="#284639" font-weight="800">${one&&i>0?'':'＝'}</text>
   </g>`;
  }).join(''):'';
  const say=one?'おもちゃ1こは、おもり3こ分。1こあたり30gです。':aligned?'おもちゃ1こずつに、おもりを同じ数ずつ組み合わせます。':'てんびんがつり合っています。左と右の重さは同じです。';
  return `<div class="motion-panel concept-diagram concept-balance">
   <svg viewBox="0 0 360 186" role="img" aria-label="${say}">
    <text x="73" y="18" class="count-text" style="font-size:14px">おもちゃ3こ</text>
    <text x="287" y="18" class="count-text" style="font-size:14px">10gのおもり9こ</text>
    <path d="M154 170 L180 143 L206 170Z" fill="#96aea1"/>
    <path d="M73 143H287M73 126V143M287 126V143" fill="none" stroke="#35594b" stroke-width="4"/>
    <path d="M26 119H119L105 129H40ZM240 119H333L319 129H254Z" fill="#749787"/>
    ${guides}${left}${right}
   </svg>
   <p>${say}</p>
   ${one?'<p class="concept-formula">90 ÷ 3 ＝ <strong>30g</strong></p>':''}
  </div>`;
 }

 return [
  {
   title:'平均は「1人あたり」の例',
   lead:'積み木を、3人が1こ、4こ、4こずつ持っています。全部の数をそのままにしながら、同じ数ずつにしてみよう。',
   reveal:'積み木を動かして ならす',
   view:(state,animate)=>equalize({counts:[1,4,4],labels:['1人目','2人目','3人目'],objectUnit:'こ',basis:'1人',
    afterText:'ならすと、3人とも同じ数になりました。この1人分の数が平均です。'},state,animate),
   readModel:'全部の9こを3人で同じ数ずつに分けると、1人あたり3こ。これが平均です。',
   prompt:'ならしたあとの、1人分は何こ？',
   options:['1こ','3こ','4こ'],answer:'3こ',
   hint:'ならした図で、1人分の枠の中に何こあるか数えてみよう。',
   reason:'9こを3人でならすと、1人あたり3こ。平均を求めるのも、「1人あたり」を求める例です。'
  },
  {
   title:'同じ2つの量でも、どちらを1にする？',
   lead:'ラジコンの車が、同じ速さで4秒間に8m進みます。1秒で何mか、1mに何秒かを考えよう。',
   reveal:'2つの「1あたり」を見る',view:bothDirections,
   readModel:'時間を1秒にそろえると2メートル。道のりを1メートルにそろえると、れいてんご秒です。',
   prompt:'答えを「秒」で表したいとき、何を1にそろえる？',
   options:['1秒','1m'],answer:'1m',
   hint:'下の線の1を見て、その上にある答えの単位が「秒」の図を探そう。',
   reason:'道のりを1mにそろえると、1mにかかる時間が分かります。どちらを1にするかで、答えが表すものも変わります。'
  },
  {
   title:'身の回りの「1あたり」を開いてみよう',
   lead:'例を開くと、そろえる量・全体をいくつに分けるか・答えの単位が図で分かります。',
   view:()=>`<div class="concept-examples">${examples.map(exampleCard).join('')}</div>`,
   prompt:'「リボン1mあたりの重さ」の答えには、どちらの単位をつける？',
   options:['m（長さ）','g（重さ）'],answer:'g（重さ）',
   hint:'「1mあたり、何グラム？」と言ってみましょう。',
   reason:'1mはそろえる長さです。知りたいのは重さなので、答えの単位はグラムです。'
  },
  {
   title:'長さのちがう時間を、まとめてならす',
   lead:'はじめの2分で12枚、次の4分でも12枚コピーしました。それぞれの区間では、同じペースだったと考えます。全部の6分をならすと、1分あたり何枚かな？',
   reveal:'6つの1分に ならす',
   view:(state,animate)=>equalize({counts:[6,6,3,3,3,3],labels:['1分目','2分目','3分目','4分目','5分目','6分目'],
    objectUnit:'枚',basis:'1分',bands:true,
    afterText:'最初の2分から次の4分へ分け直すと、どの1分の枠も同じ枚数になります。'},state,animate),
   readModel:'12枚と12枚で全部で24枚。2分と4分で全部で6分。6つの1分に同じ数ずつ分けると、1分あたり4枚です。',
   prompt:'6分を通してならすと、1分あたり何枚？',
   options:['4.5枚','4枚','6枚'],answer:'4枚',
   hint:'はじめと次で時間の長さがちがいます。図にある6つの1分の枠を使いましょう。',
   reason:'24枚を6分で割って4枚です。（6＋3）÷2では、2分の区間と4分の区間を同じ長さとして数えてしまいます。'
  },
  {
   title:'てんびんで「1こあたり」を見つけよう',
   lead:'同じおもちゃ3こと、1こ10gのおもり9こがつり合っています。おもちゃを1こずつに分けると、おもりはどう分けられるかな？',
   stages:2,reveal:'1こぶんの重さまで見る',view:balanceModel,
   stepLabel:stage=>stage===0?'同じ数ずつ組にする':'1組だけ見る',
   readStep:()=> 'おもちゃ1こずつに、おもりを同じ数ずつ組み合わせます。',
   readModel:'おもちゃ1こは、おもり3こ分です。90グラムを3で割って、1こあたり30グラムです。',
   prompt:'90gを何で割ると、おもちゃ1こぶんになる？',
   options:['3（おもちゃの数）','9（おもりの数）'],answer:'3（おもちゃの数）',
   hint:'色が残っている1組を見ましょう。全部で同じ組がいくつありますか？',
   reason:'おもちゃは3こ。90gを3つの同じ組に分けると、おもちゃ1こぶんは30gです。'
  },
  {
   title:'「何あたり、何を知りたい？」',
   lead:'身近な表示を見つけたら、「何あたり」と「何を表す数か」を言ってみよう。',
   view:()=>`<div class="unit-summary concept-source">
    <dl><dt><strong>① そろえる量を決める</strong></dt><dd>1人、1m、1秒。100gを1まとまりと考える例もあります。</dd>
    <dt><strong>② 全体を、同じ大きさのまとまりに分ける</strong></dt><dd>全部の量 ÷ まとまりの数 ＝ 1まとまり分の量</dd>
    <dt><strong>③ 答えの意味を言う</strong></dt><dd>「1mあたり7g」なら、7gは1m分の重さです。</dd></dl>
   </div>
   <aside class="unit-summary concept-source" aria-label="先生向け参考">
    <p><strong>先生向け参考</strong></p>
    <p>平均の場面で「全体の数を変えずに、1人ぶんを同じにする」ことを確かめます。てんびんの場面では、式を出す前に「おもちゃを1こずつに分けたら、おもりはどう並べる？」と聞きます。「1人ぶん」と「1こぶん」を並べて、どちらも全体を同じ大きさの組に分けたことを言葉にします。</p>
    <p>次は「同じおもちゃが2こなら何g？」と問い、図の「1こで30g」の組を2つ指してもらいます。1こぶんを見つける割り算と、同じ1こぶんを重ねるかけ算をつなげます。</p>
    <p><a href="https://www.youtube.com/watch?v=Im9xyz5U_94&amp;t=168s" target="_blank" rel="noopener noreferrer">タカタ先生の「単位量あたりの大きさ」を見る（てんびんは2:48ごろ）</a></p>
    <p><a href="https://radiko.jp/podcast/episodes/9a133c7b-8c34-43c8-b30f-e526f0de0d57" target="_blank" rel="noopener noreferrer">RKBラジオ「タカタ先生の算数わくわくラジオ」第68回を聴く</a></p>
    <p><a href="https://listen.style/p/takata/pnksleuq" target="_blank" rel="noopener noreferrer">放送の文字起こしを見る</a></p>
   </aside>`
  }
 ];
})();
