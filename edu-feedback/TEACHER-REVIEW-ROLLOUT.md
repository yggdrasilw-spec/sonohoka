# 先生向けレビュー ポートフォリオ先行便

共通契約は [TEACHER-REVIEW.md](TEACHER-REVIEW.md) を参照。先行20教材と新規入口 #196 は [対象表](registry/teacher-review-wave1.json) に記録する。既存の受付IDを維持し、教材更新版 `portfolio-review1-<基点短縮SHA>` を受付データに保存する。#72 と #194 は既存 `edu-app-72` のまま `step` と `lecture` で区別する。#174 は既存の先生向け別窓口を使用する。

次便は棚卸しの110候補から先行20と重複しないものを選ぶ。優先度・候補は引き継ぎの `adapter-queue.tsv`。固定の教材IDか、表示中の許可リスト内のモード・工程のみを登録する。画像、録音、入力値、氏名、学習履歴を取得しない。回答値やランダム出題を管理画面のリンクで復元しない。安全な状態遷移を確認していない教材のリンクは公開入口を示す。#196 で検証済みの固定画面だけを再現リンクで開く。

対象追加後に `python edu-feedback/scripts/apply-teacher-review.py apply` と `check` を同じ配信元で実行する。他のリポジトリのHTMLは `--repo <repository> --root <worktree>` で独立適用する。登録・既存入口の確認、Firebaseの代替送信またはEmulatorでの動作、スマホとChromebook相当の操作を対象ごとに確認する。複数リポジトリにまたがるときは、共通の登録ルートが先に配信済みであることを確認してから各アダプタを公開する。
