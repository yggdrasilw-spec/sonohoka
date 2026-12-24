# 書く条件トレ

フォルダ形式。問題は `problems/` 配下のJSファイル（Stepごと）で拡張できます。

## 問題の追加方法
1. 追加したいStepの `problems/stepN.js` の配列に問題オブジェクトを足す。新しいStepを増やす場合は `problems/step7.js` を作り、`index.html` の `<script src="problems/...">` の並びに1行追加する。
2. 形式：`window.KAKU_QUESTIONS = (window.KAKU_QUESTIONS || []).concat([ {問題オブジェクト} ]);`
3. 問題オブジェクトの必須フィールドは既存問題（q01〜q30）を参照：id / step / 問題文 / 資料・メモ / 条件 / autoRules / 自己チェック / ヒント / 模範解答。

音声は端末内蔵の読み上げのみ。外部API・CDNなし。
