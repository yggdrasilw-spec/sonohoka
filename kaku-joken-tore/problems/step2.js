// Step 2
// 問題データを追加するときは、この形式のオブジェクトを配列に足してください。
window.KAKU_QUESTIONS = (window.KAKU_QUESTIONS || []).concat([
{
  "id": "q06",
  "step": 2,
  "stepLabel": "Step 2：文の数と順番",
  "gradeHint": "小2〜3目安",
  "num": 6,
  "title": "あさの したく",
  "prompt": "学校へ 行く前の「あさの したく」を せつめいしましょう。\n条件1：「まず」「つぎに」「さいごに」の 3つの 言葉を つかうこと。\n条件2：3つの 文に 分けて 書くこと。",
  "material": null,
  "inputMode": "single",
  "slotTemplate": null,
  "paragraphLabels": null,
  "targetRange": {
   "sentences": [
    3,
    3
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
    "label": "「まず」「つぎに」「さいごに」を つかう",
    "type": "include_all",
    "words": [
     "まず",
     "つぎに",
     "さいごに"
    ]
   },
   {
    "id": "r2",
    "label": "3つの 文で 書く",
    "type": "sentence_eq",
    "value": 3
   }
  ],
  "selfChecklist": [
   "「まず」「つぎに」「さいごに」を 全部 つかった",
   "3つの 文に 分けて かいた",
   "したくの じゅんばんに なっている"
  ],
  "hints": {
   "starter": "まず、起きて かおを あらいます。",
   "order": "1文目：まず〜。 / 2文目：つぎに〜。 / 3文目：さいごに〜。",
   "peek": "まず、起きて かおを あらいます。つぎに、…"
  },
  "modelAnswer": "まず、起きて かおを あらいます。つぎに、あさごはんを 食べて はを みがきます。さいごに、らんどせるを せおって 元気に 学校へ 出かけます。",
  "modelNote": "順序を表す3つの言葉で、朝の動きがすっと分かります。"
 },
{
  "id": "q07",
  "step": 2,
  "stepLabel": "Step 2：文の数と順番",
  "gradeHint": "小2〜3目安",
  "num": 7,
  "title": "休みの日の できごと",
  "prompt": "休みの日に あったことを、先生に しらせる 文を 書きましょう。\n条件1：「いつ」「だれと」「なにを したか」の 3つを 入れること。\n条件2：2文か 3文で 書くこと。",
  "material": null,
  "inputMode": "single",
  "slotTemplate": null,
  "paragraphLabels": null,
  "targetRange": {
   "sentences": [
    2,
    3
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
    "label": "2文か 3文で 書く",
    "type": "sentence_range",
    "min": 2,
    "max": 3
   }
  ],
  "selfChecklist": [
   "「いつ」「だれと」「なにを したか」が 入っている",
   "2文か 3文で かけた"
  ],
  "hints": {
   "starter": "きのう、かぞくと こうえんへ 行きました。",
   "order": "1文目で「いつ・だれと・どこで」、2文目で「なにを したか」、3文目で「気もち」と書くとまとまります。",
   "peek": "きのう、かぞくと こうえんへ 行きました。ひろばで…"
  },
  "modelAnswer": "きのう、かぞくと こうえんへ 行きました。ひろばで おにごっこや なわとびを して たくさん あそびました。とても 楽しかったです。",
  "modelNote": "「いつ・だれと・なにをしたか」が3文でバランスよく入っています。"
 },
{
  "id": "q08",
  "step": 2,
  "stepLabel": "Step 2：文の数と順番",
  "gradeHint": "小2〜3目安",
  "num": 8,
  "title": "おすすめの あそび",
  "prompt": "友だちに おすすめしたい あそびを しょうかいしましょう。\n条件1：①あそびの なまえ → ②いいところ → ③友だちへの さそい のじゅんばんで、3文で 書くこと。\n条件2：3文目の おわりを「いっしょに ＿＿＿＿しよう（しましょう）。」にすること。",
  "material": null,
  "inputMode": "single",
  "slotTemplate": null,
  "paragraphLabels": null,
  "targetRange": {
   "sentences": [
    3,
    3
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
    "label": "3つの 文で 書く",
    "type": "sentence_eq",
    "value": 3
   },
   {
    "id": "r2",
    "label": "さいごを「いっしょに 〜しよう（しましょう）。」にする",
    "type": "last_sentence_match",
    "pattern": "いっしょに.*(しよう|しましょう)。$"
   }
  ],
  "selfChecklist": [
   "「①なまえ → ②いいところ → ③さそい」の じゅんばん",
   "3つの 文で かけた",
   "3文目を「いっしょに 〜しよう（しましょう）。」で おえた"
  ],
  "hints": {
   "starter": "わたしが おすすめする あそびは、ドッジボールです。",
   "order": "1文目：あそびのなまえ / 2文目：〜だからです。 / 3文目：いっしょに 〜しましょう。",
   "peek": "わたしが おすすめする あそびは、ドッジボールです。みんなで…"
  },
  "modelAnswer": "わたしが おすすめする あそびは、ドッジボールです。みんなで ボールを なげたり よけたり するのが とても わくわくするからです。つぎの 休み時間に、いっしょに ドッジボールを しましょう。",
  "modelNote": "紹介のあとに相手へのさそいの言葉があり、読み手がうれしくなる文です。"
 },
{
  "id": "q09",
  "step": 2,
  "stepLabel": "Step 2：文の数と順番",
  "gradeHint": "小2〜3目安",
  "num": 9,
  "title": "わたしの 宝物",
  "prompt": "自分が 大せつにしている 宝物を しょうかいしましょう。\n条件1：1文目で「宝物は なにか」、2文目で「どこで 手に入れたか（だれに もらったか）」、3文目で「どんな気もちか」を 書くこと。\n条件2：ぜんぶで 3文で 書くこと。",
  "material": null,
  "inputMode": "single",
  "slotTemplate": null,
  "paragraphLabels": null,
  "targetRange": {
   "sentences": [
    3,
    3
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
    "label": "3つの 文で 書く",
    "type": "sentence_eq",
    "value": 3
   }
  ],
  "selfChecklist": [
   "1文目＝何か／2文目＝手に入れた場所や人／3文目＝気もち",
   "ぜんぶで 3文に なっている"
  ],
  "hints": {
   "starter": "わたしの 宝物は、青い ガラスの キーホルダーです。",
   "order": "①なにか → ②だれにもらったか・どこで手に入れたか → ③気もち のじゅんばん。",
   "peek": "わたしの 宝物は、青い ガラスの キーホルダーです。去年の…"
  },
  "modelAnswer": "わたしの 宝物は、青い ガラスの キーホルダーです。去年の たんじょうびに、おばあちゃんから もらいました。見ると いつも 元気に なれて、とても うれしい 気もちに なります。",
  "modelNote": "3つの文それぞれに決まった役割がきれいに収まっています。"
 },
{
  "id": "q10",
  "step": 2,
  "stepLabel": "Step 2：文の数と順番",
  "gradeHint": "小2〜3目安",
  "num": 10,
  "title": "学校の きまり",
  "prompt": "学校の なかで 大せつだと思う「きまり」を 1つ えらんで 書きましょう。\n条件1：2文で 書くこと。\n条件2：1文目で「きまりの ないよう」、2文目で「そのきまりが 大せつな りゆう」を 書き、2文目の おわりを「〜からです。」にすること。",
  "material": null,
  "inputMode": "single",
  "slotTemplate": null,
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
    "label": "2つの 文で 書く",
    "type": "sentence_eq",
    "value": 2
   },
   {
    "id": "r2",
    "label": "2文目の おわりを「〜からです。」にする",
    "type": "last_sentence_match",
    "pattern": "からです。$"
   }
  ],
  "selfChecklist": [
   "2つの 文で かけた",
   "1文目に きまり、2文目に りゆうを かいた",
   "2文目の おわりが「〜からです。」に なっている"
  ],
  "hints": {
   "starter": "学校の 大せつな きまりは、ろうかを 走らずに 歩くことです。",
   "order": "1文目：大せつなきまりは〜です。 / 2文目：〜からです。",
   "peek": "学校の 大せつな きまりは、ろうかを 走らずに 歩くことです。まがりかどで…"
  },
  "modelAnswer": "学校の 大せつな きまりは、ろうかを 走らずに 歩くことです。まがりかどで 友だちと ぶつかって、けがを するのを ふせげるからです。",
  "modelNote": "きまりと理由がはっきり対応し、文末も「からです。」で結べています。"
 },
{
 "id": "q34",
 "step": 2,
 "stepLabel": "Step 2：文の数と順番",
 "gradeHint": "小2〜3目安",
 "num": 34,
 "title": "おにぎりの つくりかた",
 "prompt": "おにぎりの つくりかたを、じゅんばんに せつめいしましょう。\n条件1：「はじめに」「それから」「さいごに」の 3つの 言葉を つかうこと。\n条件2：3つの 文に 分けて 書くこと。",
 "material": null,
 "inputMode": "single",
 "slotTemplate": null,
 "paragraphLabels": null,
 "targetRange": {
  "sentences": [
   3,
   3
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
   "label": "「はじめに」「それから」「さいごに」を つかう",
   "type": "include_all",
   "words": [
    "はじめに",
    "それから",
    "さいごに"
   ]
  },
  {
   "id": "r2",
   "label": "3つの 文で 書く",
   "type": "sentence_eq",
   "value": 3
  }
 ],
 "selfChecklist": [
  "「はじめに」「それから」「さいごに」を 全部 つかった",
  "3つの 文に 分けて かいた",
  "つくる じゅんばんに なっている"
 ],
 "hints": {
  "starter": "はじめに、あたたかい ごはんを 手に のせます。",
  "order": "1文目：はじめに〜。 / 2文目：それから〜。 / 3文目：さいごに〜。",
  "peek": "はじめに、あたたかい ごはんを 手に のせます。それから、…"
 },
 "modelAnswer": "はじめに、あたたかい ごはんを 手に のせます。それから、まん中に うめぼしを 入れて、さんかくに にぎります。さいごに、のりを まいて できあがりです。",
 "modelNote": "順序を表す3つの言葉で、作る手順が順番に分かります。"
},
{
 "id": "q35",
 "step": 2,
 "stepLabel": "Step 2：文の数と順番",
 "gradeHint": "小2〜3目安",
 "num": 35,
 "title": "かぞくの しょうかい",
 "prompt": "かぞくの 中の 1人を、友だちに しょうかいしましょう。\n条件1：1文目で「だれか」、2文目で「どんな人か」、3文目で「いっしょに すること」を 書くこと。\n条件2：ぜんぶで 3文で 書くこと。",
 "material": null,
 "inputMode": "single",
 "slotTemplate": null,
 "paragraphLabels": null,
 "targetRange": {
  "sentences": [
   3,
   3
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
   "label": "3つの 文で 書く",
   "type": "sentence_eq",
   "value": 3
  }
 ],
 "selfChecklist": [
  "1文目＝だれか／2文目＝どんな人か／3文目＝いっしょにすること",
  "ぜんぶで 3文に なっている"
 ],
 "hints": {
  "starter": "わたしの おねえちゃんを しょうかいします。",
  "order": "①だれか → ②どんな人か → ③いっしょにすること のじゅんばん。",
  "peek": "わたしの おねえちゃんを しょうかいします。おねえちゃんは、…"
 },
 "modelAnswer": "わたしの おねえちゃんを しょうかいします。おねえちゃんは、絵を かくのが 上手で、やさしい人です。休みの日には、いっしょに こうえんで あそびます。",
 "modelNote": "3つの文それぞれに、紹介の役割がきれいに収まっています。"
},
{
 "id": "q36",
 "step": 2,
 "stepLabel": "Step 2：文の数と順番",
 "gradeHint": "小2〜3目安",
 "num": 36,
 "title": "すきな きょうか",
 "prompt": "学校の べんきょうの 中で、すきな きょうか（かもく）を 1つ えらんで 書きましょう。\n条件1：2文で 書くこと。\n条件2：1文目で「すきな きょうか」、2文目で「すきな りゆう」を 書き、2文目の おわりを「〜からです。」にすること。",
 "material": null,
 "inputMode": "single",
 "slotTemplate": null,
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
   "label": "2つの 文で 書く",
   "type": "sentence_eq",
   "value": 2
  },
  {
   "id": "r2",
   "label": "2文目の おわりを「〜からです。」にする",
   "type": "last_sentence_match",
   "pattern": "からです。$"
  }
 ],
 "selfChecklist": [
  "2つの 文で かけた",
  "1文目に きょうか、2文目に りゆうを かいた",
  "2文目の おわりが「〜からです。」に なっている"
 ],
 "hints": {
  "starter": "わたしが すきな きょうかは、算数です。",
  "order": "1文目：すきなきょうかは〜です。 / 2文目：〜からです。",
  "peek": "わたしが すきな きょうかは、算数です。考え方を 見つけると、…"
 },
 "modelAnswer": "わたしが すきな きょうかは、算数です。考え方を 見つけると、すっきりするからです。",
 "modelNote": "すきな教科と理由が対応し、文末も「からです。」で結べています。"
}
]);
