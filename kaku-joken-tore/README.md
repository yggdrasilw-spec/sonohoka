# 書く条件トレ

フォルダ形式。問題は `problems/` 配下のJSファイル（Stepごと）で拡張できます。

## 問題の追加方法
1. 追加したいStepの `problems/stepN.js` の配列に問題オブジェクトを足す。新しいStepを増やす場合は `problems/step7.js` を作り、`index.html` の `<script src="problems/...">` の並びに1行追加する。
2. 形式：`window.KAKU_QUESTIONS = (window.KAKU_QUESTIONS || []).concat([ {問題オブジェクト} ]);`
3. 新しいStep（例：Step 7）を足すと、目次・記録画面・「つぎのStepへ」はデータから自動生成されるので到達可能になります。Step名は `stepLabel` の「：」以降が使われます。
4. 問題オブジェクトの必須フィールドは下表を参照。

## 問題オブジェクトのフィールド表

| フィールド | 型 | 内容 |
|---|---|---|
| `id` | string | 一意な問題ID（例 `q01`）。記録のキーになるので変更しない |
| `step` | number | Step番号。表示番号はStep内連番（例 `1-6`）が自動生成される |
| `stepLabel` | string | 例「Step 1：書き出し穴埋め」 |
| `gradeHint` | string | 例「小1〜2目安」（「目安」まで含める。画面側で付け足さない） |
| `num` | number | 旧・通し番号（互換用。表示には使わない） |
| `title` / `prompt` / `material` | string / string / string\|null | 題名・問題文（条件を含む）・資料やメモ |
| `inputMode` | string | `slots`（穴埋め）/ `single`（1段落）/ `two`（2段落） |
| `slotTemplate` / `slotLabels` / `slotPlaceholders` | string / array / array | slots用。`{{0}}` `{{1}}` が空らん。プレースホルダは模範解答と違う例にする |
| `paragraphLabels` | array\|null | two用の段落ラベル |
| `targetRange` | object | `{sentences, chars, lines, paragraphs}` 各 `[min,max]` または null。量メーターの目安。条件文・autoRulesと数字をそろえる |
| `autoRules` | array | 条件チェック。下表参照 |
| `selfChecklist` | array | 自分でチェックする項目 |
| `hints` | object | `{starter, order, peek}` |
| `modelAnswer` / `modelNote` | string | おてほんと解説。模範解答は全autoRulesを満たすこと（○または△自分で確かめよう） |

## autoRules の type 一覧

| type | 追加フィールド | 判定 |
|---|---|---|
| `slots_filled` | ― | 空らんが全部埋まったか |
| `sentence_eq` / `sentence_range` | `value` / `min,max` | 文数（。！？を文末と数える） |
| `paragraph_eq` | `value` | 段落数 |
| `char_range` / `line_range` | `min,max` | 文字数（空白と同一字のくり返し3字目以降は数えない）/ 20字詰め換算行数 |
| `include_all` | `words[]` | 全部含むか。順序ことば（まず・つぎに・さいごに等）は順序も判定 |
| `include_any` | `words[]` | どれか1つ含むか |
| `include_group_count` | `groups[][]`, `minGroups` | グループ単位で何個含むか |
| `last_sentence_match` | `pattern` | さいごの文の形（正規表現） |
| `desu_masu_check` | ― | 文末の簡易チェック（合格でも△自分で確かめよう） |

共通の任意フィールド：`para`（0始まり。その段落に入っているかまで判定）、`groupParas`（グループごとの段落）、`selfCheck: true`（言葉の有無しか自動判定できない内容条件。入っていても○でなく「△自分で確かめよう」になる）。

判定時の表記ゆれは自動で吸収します：全角数字、空白の有無、例えば／たとえば、最初に・はじめに／まず、次に・それから／つぎに、最後に／さいごに、一緒に／いっしょに、と比べて／にくらべて、挨拶／あいさつ、漢数字（十六人→16人）、9時半→9時30分、9:30→9時30分など。数字は境界つきで一致させるため、15人の中の「5人」は数えません。

## 完了条件とヒントの役割

- 完了（済）は「入力あり＋自己評価」に加え、新規完了時に「自分でチェック」（`selfChecklist`＋共通3項目）全項目チェック済みを要求する。未チェックで自己評価を押すと完了にせず、見直し画面へ戻る導線付きで知らせる。既に完了済みの記録は遡って未完了にならない（`isDone` の判定は変えず、ゲートは新規完了時のみ）。
- 内容条件（`selfCheck: true`）は言葉の有無しか自動判定できないため、○に寄せず「△自分で確かめよう」のままにする。上記の全項目チェックが、その確認を完了条件に連動させる仕組み。
- ヒント `starter`（書き出しの例）は型として使わせるもので、表示に「型をまねして、中身は自分の言葉に変えよう」と添える。`peek`（おてほんのさいしょ）はおてほんそのものの始まりで、重なるときはどちらか一方で十分な旨を表示する。

音声は端末内蔵の読み上げのみ。外部API・CDNなし。
