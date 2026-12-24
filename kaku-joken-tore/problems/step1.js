// Step 1
// 問題データを追加するときは、この形式のオブジェクトを配列に足してください。
window.KAKU_QUESTIONS = (window.KAKU_QUESTIONS || []).concat([
{
  "id": "q01",
  "step": 1,
  "stepLabel": "Step 1：書き出し穴埋め",
  "gradeHint": "小1〜2目安",
  "num": 1,
  "title": "すきな きゅうしょく",
  "prompt": "あなたの すきな きゅうしょく（または たべもの）について かきましょう。\nつぎの 書き出しに つづけて、2文で 書くこと。",
  "material": null,
  "inputMode": "slots",
  "slotTemplate": "わたしの すきな きゅうしょくは、{{0}}です。わけは、{{1}}からです。",
  "slotLabels": [
   "すきな きゅうしょく",
   "すきな わけ"
  ],
  "slotPlaceholders": [
   "ハンバーグ",
   "お肉が やわらかくて、ごはんが すすむ"
  ],
  "paragraphLabels": null,
  "targetRange": {
   "sentences": [
    2,
    2
   ],
   "chars": null,
   "lines": null,
   "paragraphs": [
    1,
    1
   ]
  },
  "autoRules": [
   {
    "id": "r1",
    "label": "空らんを すべて うめた",
    "type": "slots_filled"
   },
   {
    "id": "r2",
    "label": "2つの 文で かけた",
    "type": "sentence_eq",
    "value": 2
   }
  ],
  "selfChecklist": [
   "書き出しに つづけて かけた",
   "2つの 文（「。」が 2つ）で かけた",
   "すきな ものと わけが わかる"
  ],
  "hints": {
   "starter": "れい：カレーライス ／ あまくても スパイスの かおりが して、ごはんが たくさん 食べられる",
   "order": "1つ目のわくに「たべものの なまえ」、2つ目のわくに「すきな わけ」を 入れましょう。",
   "peek": "わたしの すきな きゅうしょくは、カレーライスです。わけは、…"
  },
  "modelAnswer": "わたしの すきな きゅうしょくは、カレーライスです。わけは、あまくても スパイスの かおりが して、ごはんが たくさん 食べられるからです。",
  "modelNote": "「すきなもの」と「わけ」が2文でわかりやすくつながっています。"
 },
{
  "id": "q02",
  "step": 1,
  "stepLabel": "Step 1：書き出し穴埋め",
  "gradeHint": "小1〜2目安",
  "num": 2,
  "title": "すきな どうぶつ",
  "prompt": "あなたの すきな どうぶつを しょうかいしましょう。\nつぎの 書き出しに つづけて、2文で 書くこと。",
  "material": null,
  "inputMode": "slots",
  "slotTemplate": "わたしが すきな どうぶつは、{{0}}です。{{1}}だからです。",
  "slotLabels": [
   "すきな どうぶつ",
   "すきな わけ"
  ],
  "slotPlaceholders": [
   "うさぎ",
   "耳が 長くて、ぴょんぴょん はねる ようすが かわいい"
  ],
  "paragraphLabels": null,
  "targetRange": {
   "sentences": [
    2,
    2
   ],
   "chars": null,
   "lines": null,
   "paragraphs": [
    1,
    1
   ]
  },
  "autoRules": [
   {
    "id": "r1",
    "label": "空らんを すべて うめた",
    "type": "slots_filled"
   },
   {
    "id": "r2",
    "label": "2つの 文で かけた",
    "type": "sentence_eq",
    "value": 2
   }
  ],
  "selfChecklist": [
   "書き出しに つづけて かけた",
   "2つの 文で かけた",
   "おわりを「〜だからです。」に できた"
  ],
  "hints": {
   "starter": "れい：パンダ ／ のんびり ささを 食べる ようすが すき",
   "order": "1つ目に「どうぶつの なまえ」、2つ目に「すきな ところ」を 書きましょう。",
   "peek": "わたしが すきな どうぶつは、パンダです。のんびり…"
  },
  "modelAnswer": "わたしが すきな どうぶつは、パンダです。のんびり ささを 食べる ようすが すきだからです。",
  "modelNote": "「〜だからです。」のおわり方と、どうぶつのようすが合っています。"
 },
{
  "id": "q03",
  "step": 1,
  "stepLabel": "Step 1：書き出し穴埋め",
  "gradeHint": "小1〜2目安",
  "num": 3,
  "title": "がっこうで すきな ばしょ",
  "prompt": "がっこうの なかで すきな ばしょを おしえてください。\nつぎの 書き出しに つづけて、2文で 書くこと。",
  "material": null,
  "inputMode": "slots",
  "slotTemplate": "がっこうで すきな ばしょは、{{0}}です。そこで {{1}}できるからです。",
  "slotLabels": [
   "すきな ばしょ",
   "そこで できること"
  ],
  "slotPlaceholders": [
   "たいいくかん",
   "ひろい ばしょで、思いきり からだを うごかすことが "
  ],
  "paragraphLabels": null,
  "targetRange": {
   "sentences": [
    2,
    2
   ],
   "chars": null,
   "lines": null,
   "paragraphs": [
    1,
    1
   ]
  },
  "autoRules": [
   {
    "id": "r1",
    "label": "空らんを すべて うめた",
    "type": "slots_filled"
   },
   {
    "id": "r2",
    "label": "2つの 文で かけた",
    "type": "sentence_eq",
    "value": 2
   }
  ],
  "selfChecklist": [
   "書き出しに つづけて かけた",
   "2つの 文で かけた",
   "そこで できることが わかる"
  ],
  "hints": {
   "starter": "れい：としょしつ ／ すきな 本を たくさん よむことが ",
   "order": "うしろの「できるからです。」につながる ように 書いてみましょう。",
   "peek": "がっこうで すきな ばしょは、としょしつです。そこで…"
  },
  "modelAnswer": "がっこうで すきな ばしょは、としょしつです。そこで すきな 本を たくさん よむことが できるからです。",
  "modelNote": "「できるからです。」と自然につながるように書けています。"
 },
{
  "id": "q04",
  "step": 1,
  "stepLabel": "Step 1：書き出し穴埋め",
  "gradeHint": "小1〜2目安",
  "num": 4,
  "title": "できるようになったこと",
  "prompt": "このごろ できるようになったことを かきましょう。\nつぎの 書き出しに つづけて、2文で 書くこと。",
  "material": null,
  "inputMode": "slots",
  "slotTemplate": "{{0}}が できるようになりました。{{1}}と おもいました。",
  "slotLabels": [
   "できるようになったこと",
   "おもったこと"
  ],
  "slotPlaceholders": [
   "さかあがりが できること",
   "あきらめないで れんしゅうして よかった"
  ],
  "paragraphLabels": null,
  "targetRange": {
   "sentences": [
    2,
    2
   ],
   "chars": null,
   "lines": null,
   "paragraphs": [
    1,
    1
   ]
  },
  "autoRules": [
   {
    "id": "r1",
    "label": "空らんを すべて うめた",
    "type": "slots_filled"
   },
   {
    "id": "r2",
    "label": "2つの 文で かけた",
    "type": "sentence_eq",
    "value": 2
   }
  ],
  "selfChecklist": [
   "書き出しに つづけて かけた",
   "2つの 文で かけた",
   "おわりを「〜と おもいました。」に できた"
  ],
  "hints": {
   "starter": "れい：なわとびの まえとびが 10かい ／ 毎日 れんしゅうして よかった",
   "order": "1つ目に「できたこと」、2つ目に「そのときの 気もち」を入れましょう。",
   "peek": "なわとびの まえとびが 10かい できるようになりました。毎日…"
  },
  "modelAnswer": "なわとびの まえとびが 10かい できるようになりました。毎日 れんしゅうして よかったと おもいました。",
  "modelNote": "できたことと、そのときの気もちがきれいに2文にまとまっています。"
 },
{
  "id": "q05",
  "step": 1,
  "stepLabel": "Step 1：書き出し穴埋め",
  "gradeHint": "小1〜2目安",
  "num": 5,
  "title": "「ありがとう」の メッセージ",
  "prompt": "おうちの 人や ともだちに「ありがとう」を つたえましょう。\nつぎの 書き出しに つづけて、2文で 書くこと。",
  "material": null,
  "inputMode": "slots",
  "slotTemplate": "{{0}}さん、ありがとう。{{1}}してくれたからです。",
  "slotLabels": [
   "つたえる あいて",
   "うれしかったこと"
  ],
  "slotPlaceholders": [
   "ゆい",
   "わすれものを かしてくれて "
  ],
  "paragraphLabels": null,
  "targetRange": {
   "sentences": [
    2,
    2
   ],
   "chars": null,
   "lines": null,
   "paragraphs": [
    1,
    1
   ]
  },
  "autoRules": [
   {
    "id": "r1",
    "label": "空らんを すべて うめた",
    "type": "slots_filled"
   },
   {
    "id": "r2",
    "label": "2つの 文で かけた",
    "type": "sentence_eq",
    "value": 2
   }
  ],
  "selfChecklist": [
   "だれに つたえるかが わかる（〜さん、）",
   "2つの 文で かけた",
   "「〜してくれたからです。」で おわった"
  ],
  "hints": {
   "starter": "れい：けんた ／ おとした けしごむを ひろって ",
   "order": "「さん、」は自動で入るので、なまえだけ入れてOKです。",
   "peek": "けんたさん、ありがとう。おとした けしごむを…"
  },
  "modelAnswer": "けんたさん、ありがとう。おとした けしごむを ひろって くれたからです。",
  "modelNote": "あいての名前と、ありがとうの理由がはっきり伝わります。"
 },
{
 "id": "q31",
 "step": 1,
 "stepLabel": "Step 1：書き出し穴埋め",
 "gradeHint": "小1〜2目安",
 "num": 31,
 "title": "すきな いろ",
 "prompt": "あなたの すきな いろについて かきましょう。\nつぎの 書き出しに つづけて、2文で 書くこと。",
 "material": null,
 "inputMode": "slots",
 "slotTemplate": "わたしの すきな いろは、{{0}}です。わけは、{{1}}からです。",
 "slotLabels": [
  "すきな いろ",
  "すきな わけ"
 ],
 "slotPlaceholders": [
   "みどり",
   "木の はっぱを おもいだして、ほっとする"
  ],
 "paragraphLabels": null,
 "targetRange": {
  "sentences": [
   2,
   2
  ],
  "chars": null,
  "lines": null,
  "paragraphs": [
   1,
   1
  ]
 },
 "autoRules": [
  {
   "id": "r1",
   "label": "空らんを すべて うめた",
   "type": "slots_filled"
  },
  {
   "id": "r2",
   "label": "2つの 文で かけた",
   "type": "sentence_eq",
   "value": 2
  }
 ],
 "selfChecklist": [
  "書き出しに つづけて かけた",
  "2つの 文（「。」が 2つ）で かけた",
  "すきな いろと わけが わかる"
 ],
 "hints": {
  "starter": "れい：あお ／ そらや うみを おもいだして、すっきりする",
  "order": "1つ目のわくに「いろの なまえ」、2つ目のわくに「すきな わけ」を 入れましょう。",
  "peek": "わたしの すきな いろは、あおです。わけは、…"
 },
 "modelAnswer": "わたしの すきな いろは、あおです。わけは、そらや うみを おもいだして、すっきりするからです。",
 "modelNote": "すきな色と、その色から思い浮かぶものが2文で伝わります。"
},
{
 "id": "q32",
 "step": 1,
 "stepLabel": "Step 1：書き出し穴埋め",
 "gradeHint": "小1〜2目安",
 "num": 32,
 "title": "おうちで すきな じかん",
 "prompt": "おうちで すごす じかんの なかで、すきな じかんを おしえてください。\nつぎの 書き出しに つづけて、2文で 書くこと。",
 "material": null,
 "inputMode": "slots",
 "slotTemplate": "わたしは、{{0}} じかんが すきです。そこで {{1}}できるからです。",
 "slotLabels": [
  "すきな じかん",
  "そこで できること"
 ],
 "slotPlaceholders": [
   "あさごはんを たべる",
   "かぞくと ゆっくり おはなしすることが "
  ],
 "paragraphLabels": null,
 "targetRange": {
  "sentences": [
   2,
   2
  ],
  "chars": null,
  "lines": null,
  "paragraphs": [
   1,
   1
  ]
 },
 "autoRules": [
  {
   "id": "r1",
   "label": "空らんを すべて うめた",
   "type": "slots_filled"
  },
  {
   "id": "r2",
   "label": "2つの 文で かけた",
   "type": "sentence_eq",
   "value": 2
  }
 ],
 "selfChecklist": [
  "書き出しに つづけて かけた",
  "2つの 文で かけた",
  "おわりを「〜できるからです。」に できた"
 ],
 "hints": {
  "starter": "れい：ねるまえに えほんを よむ ／ おうちの 人と ゆっくり おはなしすることが ",
  "order": "1つ目に「どんな じかんか」、2つ目に「その じかんに できること」を 入れましょう。",
  "peek": "わたしは、ねるまえに えほんを よむ じかんが すきです。そこで…"
 },
 "modelAnswer": "わたしは、ねるまえに えほんを よむ じかんが すきです。そこで おうちの 人と ゆっくり おはなしすることが できるからです。",
 "modelNote": "すきな時間と、そこでできることが「できるからです。」でつながっています。"
},
{
 "id": "q33",
 "step": 1,
 "stepLabel": "Step 1：書き出し穴埋め",
 "gradeHint": "小1〜2目安",
 "num": 33,
 "title": "なつやすみに したいこと",
 "prompt": "なつやすみに したいことを かきましょう。\nつぎの 書き出しに つづけて、2文で 書くこと。",
 "material": null,
 "inputMode": "slots",
 "slotTemplate": "わたしは、なつやすみに {{0}}が したいです。わけは、{{1}}からです。",
 "slotLabels": [
  "したいこと",
  "したい わけ"
 ],
 "slotPlaceholders": [
   "山に のぼること",
   "たかい ところから、まちを ながめてみたい"
  ],
 "paragraphLabels": null,
 "targetRange": {
  "sentences": [
   2,
   2
  ],
  "chars": null,
  "lines": null,
  "paragraphs": [
   1,
   1
  ]
 },
 "autoRules": [
  {
   "id": "r1",
   "label": "空らんを すべて うめた",
   "type": "slots_filled"
  },
  {
   "id": "r2",
   "label": "2つの 文で かけた",
   "type": "sentence_eq",
   "value": 2
  }
 ],
 "selfChecklist": [
  "書き出しに つづけて かけた",
  "2つの 文で かけた",
  "したいことと わけが わかる"
 ],
 "hints": {
  "starter": "れい：うみで およぐこと ／ つめたい 水の なかで、たくさん あそびたい",
  "order": "1つ目のわくに「したいこと」、2つ目のわくに「したい わけ」を 入れましょう。",
  "peek": "わたしは、なつやすみに うみで およぐことが したいです。わけは、…"
 },
 "modelAnswer": "わたしは、なつやすみに うみで およぐことが したいです。わけは、つめたい 水の なかで、たくさん あそびたいからです。",
 "modelNote": "したいことと、そのわけが2文ではっきり伝わります。"
}
]);
