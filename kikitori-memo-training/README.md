# メモして聞く！聞き取り＆質問・感想トレーニング

フォルダ形式。問題は `problems/` 配下のJSファイルで拡張できます。

## 問題の追加方法
1. `problems/` に新しいJSファイルを作る（例：`lv6_new.js`）。形式は既存ファイルと同じ：
   `window.KIKITORI_PROBLEMS = (window.KIKITORI_PROBLEMS || []).concat([ {問題オブジェクト} ]);`
2. `index.html` の `<script src="problems/...">` の並びに1行追加する（レベル順に並べる）。
3. 問題オブジェクトの必須フィールドは下表を参照。欠落・id重複・`script[].speakerId` が `speakers` に無い場合は、起動時にコンソールへ警告が出ます。

## 問題オブジェクトのスキーマ

| フィールド | 型 | 内容 |
|---|---|---|
| `id` | string | 一意な問題ID（例 `lv1_library_fest`）。記録のキーになるので変更しない |
| `level` | number | 1〜5。レベル選択・おすすめ判定に使う |
| `levelLabel` | string | 例「レベル1（入門）」 |
| `genre` | string | 例「1人のお知らせ」。同レベルではそろえる |
| `title` | string | 問題の題名 |
| `durationLabel` | string | 旧表示用（任意）。現在の聞く時間表示は `script[].speak` の実字数から自動算出する |
| `memoSkillTitle` / `memoSkillDesc` | string | メモの技の名前と説明。同レベルではそろえる（レベル選択に1回だけ表示） |
| `situation` | string(HTML) | 準備画面のシチュエーション。`<ruby>` 使用可 |
| `memoGuide` | object | `layoutName` / `layoutType`（`columns`等）/ `defaultOpenInListen` / `instruction` / `boxes[{label,hint,full}]` / `signalWords[]` |
| `speakers` | array | `{id, name, role, color, avatar, pitch, rate}`。`role` に「〜派」等の立場を含むと解説画面まで伏せられる |
| `script` | array | `{speakerId, html, speak}`。`html` は注釈付き台本（`hl hl-signal/evidence/hook`）、`speak` は読み上げ用テキスト。読み間違いやすい語（今日・人気・数字など）は `speak` 側でかな書きにする |
| `questions` | array | `{id, prompt, memoLink, choices[{key, text, isCorrect, errorLabel, advice}]}`。正解は必ず1つ。誤答は正解と長さ・具体性をそろえ、極端表現（すべて・必ず等）で見分けられないようにする |
| `modelMemo` | array | `{label, html}` お手本メモの行 |
| `reflection` | object | `guide` / `questionTemplates[]` / `impressionTemplates[]`（`〇〇` を含むと未入力では進めない）/ `goodQuestions[]` / `goodImpressions[]` / `almostExample{text,tip}` / `selfChecks[]` |

音声は端末内蔵の読み上げのみ。外部API・CDNなし。
