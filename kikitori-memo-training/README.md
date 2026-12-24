# メモして聞く！聞き取り＆質問・感想トレーニング

フォルダ形式。問題は `problems/` 配下のJSファイルで拡張できます。

## 問題の追加方法
1. `problems/` に新しいJSファイルを作る（例：`lv6_new.js`）。形式は既存ファイルと同じ：
   `window.KIKITORI_PROBLEMS = (window.KIKITORI_PROBLEMS || []).concat([ {問題オブジェクト} ]);`
2. `index.html` の `<script src="problems/...">` の並びに1行追加する（レベル順に並べる）。
3. 問題オブジェクトの必須フィールドは既存問題（lv1〜lv5）を参照：id / level / levelLabel / genre / title / durationLabel / memoSkillTitle / memoSkillDesc / situation / memoGuide / speakers / script（html＋speak）/ questions / 質問・感想まわり。

音声は端末内蔵の読み上げのみ。外部API・CDNなし。
