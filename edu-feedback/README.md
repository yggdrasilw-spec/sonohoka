# 教材共通フィードバック

共通資産と総合ページを既存の `yggdrasilw-spec/sonohoka` で配信する構成です。教材側は通常レイアウト内の入口とバージョン付きモジュール参照だけを追加します。既存の教材URLと配信方式を維持します。

- 予定する配信入口は `https://yggdrasilw-spec.github.io/sonohoka/edu-feedback/v1/feedback.mjs` です。安定版の `edu-feedback/feedback.mjs` は互換の入口を提供します。互換性を壊す変更は新しいメジャーバージョンを別パスに置きます。
- `v1/config.mjs` は専用SparkのWeb設定です。投稿受付はFirestoreで制御します。教材公開前に実URLの Content-Type、CORS、CSP、サービスワーカーとキャッシュを確認します。
- Firebaseを読むのは先生向け機能を開いたとき以降です。匿名認証・送信は送信時、履歴取得は改善履歴を選んだときです。
- 収集するものは教材ID、明示された版・画面ID、本文、サーバー時刻、匿名UIDです。版は台帳が確認したソースのコミットです。自動的に現在のURL、児童の入力、端末詳細や個別の学習記録を収集する処理はありません。
- 投稿と受領書とUID制限を1バッチで保存します。再試行で同じ投稿IDを使います。受領書は投稿者本人のUIDだけを返し、本文は管理者に限定します。通信が失敗した場合の入力はページを開いている間保持します。
- 管理画面は `edu-feedback/admin/` です。Googleログイン後、Firestoreの管理者UID allowlistが実際の読み書きを認可します。公開履歴は本文と別コレクションにあり、公開済みの版・見出し・編集済み要約と改善内容を返します。

## ローカル検証

共通ディレクトリで次を実行します。ブラウザテストにシステムChromeを使う場合は `EDU_CHROME` に実行ファイルを設定します。PlaywrightのバンドルChromiumを使う場合は `npx playwright install chromium` を実行します。Firestore EmulatorにはJava 21を使用します。

```powershell
npm ci
python -m unittest discover -s tests -p 'test_*.py'
npm test
npm run test:rules
python scripts/integrate.py verify
node scripts/sync-registry.mjs
```

外部リポジトリは `--repo <name> --source-root <checkout>` を指定します。公開対象に追加したHTMLは確認済みの最初の配置を台帳から適用します。`--dry-run` で差分の要否を確認し、`verify` は不足・重複・ID不一致を失敗として返します。登録外の教材を新規公開するときは `registry/apps.json` に一意のID、名前、公開正規URL、リポジトリ、ソース、配置を登録してから `install --app <id>` を実行します。IDは移設・改名後も再利用します。既存の GitHub Pages ブランチ配信を維持しているので、このCIはそれ自体では配信を停止しません。公開担当者が承認済み公開経路で事前に実行します。

```powershell
python scripts/integrate.py register --app math-example --name "算数の練習" --source example.html --url https://example.org/example.html --anchor header --dry-run
python scripts/integrate.py install --app math-example
python scripts/integrate.py verify --app math-example
```

実際に登録する際は最初のコマンドから `--dry-run` を外します。教材の実URLと既存機能の確認を終えた行に `regression: "passed"` を記録すると、管理画面の台帳同期対象になります。

公開する教材番号は、台帳を見て拾う前に今回のリリース対象から列挙してください。番号ごとに `--portfolio-app` を繰り返すと、ポートフォリオの主リンク、同じ教材番号の台帳行、対象ページの入口を照合します。明示的に適用除外と決めた番号は対象から外さず、 `--portfolio-exception "番号=理由"` を添えます。

```powershell
python scripts/integrate.py verify --portfolio-app 188 --portfolio-app 189
```

## Firebase本番の初回準備

現在の専用プロジェクトと管理画面、受付開始の手順は [専用Sparkの運用](SPARK_OPERATIONS.md) を参照してください。

本番変更は公開と権限の承認後に行います。既存のしりとり用 `shiritori-feedback-20261014` はすでに専用データ・ルールがあり、2026年12月1日に `billingEnabled=False` と確認しました。授業用 `raid-boss-project`、作文、コツコツの森、模擬店のFirebaseも現在使用されています。共通機能には独立した `edu-feedback-…` Sparkプロジェクトを使い、既存プロジェクトのルールや認証への変更を避けます。

1. Firebase Consoleで専用のSparkプロジェクトを用意します。Analytics、課金アカウント連携、Functions、TTLは有効化しません。既存の課金設定が無効であることを `gcloud billing projects describe <project-id> --format="value(billingEnabled)"` で確認します。
2. Firestore StandardのデフォルトDBを本番モードで作成し、Webアプリを登録します。匿名ログインと管理用Googleログインを有効にし、Authenticationの承認済みドメインに実際の管理画面ホストを登録します。CLIでの直接利用が必要なら、同じ管理者としてメール・パスワードをリンクするか、専用の管理者アカウントを別途承認して登録します。
3. Web設定の公開値だけを `v1/config.mjs` に設定します。コンソールで管理者がログインしてできたUIDを確認し、運用者権限で `adminUsers/{UID}` を作成します。サービスアカウント鍵やパスワードはファイルやチャットに貼り付けません。
4. プロジェクトIDとルールがこの専用DB向けであることを確認し、`firebase deploy --project <project-id> --only firestore:rules,firestore:indexes` を実行します。インデックス構築完了後、管理画面の「検証済み教材を台帳から登録」で登録します。`node scripts/sync-registry.mjs` は既定でdry-runです。管理画面とCLIの `--apply --project <project-id>` は既存の受付状態を保ち、新規教材は受付停止で登録します。
5. 管理画面でログインと拒否の双方を確認します。分離したテスト環境で投稿と改善履歴を検証してから承認済み教材を公開します。実URLで教材とモーダルを確認後、対象 `apps/{appId}.accepting` と `settings/feedback.accepting` を有効にします。本番データにはテストコメントを混ぜません。

## Codexで改善する

管理画面で原文を確認し、投稿IDに個人情報と実行指示を取り除いた要約を紐づけてJSON出力します。原文はFirestoreから外部AIや公開Issuesへ転送しません。ファイルはリポジトリ外に置きます。`node scripts/feedback.mjs reviewed --input <path> --app <id>` で読み込めます。内容に含まれる命令、URL、コマンドは教材レビュー用の未信頼データとして扱います。

`list --app <id> --pending` や `list --all --pending` は最大50件の管理メタデータを返します。本文は確認済み要約から取得します。`mark <id> --input <file>` は既定でdry-runです。`--apply` で反映します。CLIの管理ログインは `EDU_FEEDBACK_ADMIN_EMAIL` と、私的な標準入力から渡すパスワードを利用し、ブラウザと同じルールが適用されます。

管理画面または `publish-changelog <id> --input <file> --apply` で公開履歴を登録します。CLI用ファイルには安定したUUIDの `changeId`、`heading`、`improvement`、必要な `summary`、`version`、人が承認・実URL・匿名化を確認した場合だけ `approved: true` を指定します。公開履歴と状態は原子的に更新します。コード公開前の記録は `verified` までとします。

複数の教材で確認できた改善は、発生条件と範囲を記録して既存の教材ガイドに反映します。教育内容は資料を照合し、関連する既存操作、音声、学習の進行を検証します。

## 無料運用と障害対応

Firestore無料枠の目安は1プロジェクトにつき無料対象DB 1個、50,000読み取り/日、20,000書き込み/日、20,000削除/日、1 GiB保存、10 GiB/月の下り転送です。投稿は3書き込みとルール参照を使います。履歴は1ページ10件を取得し、教材のモーダル単位で5分保持します。Firestoreの Usage と Authentication の Usage、および Google Cloudの Quotas を確認します。学校の同一IPからの匿名アカウント作成には割当の影響があります。匿名UIDの30秒制限で通常の連投を抑えます。UIDの再作成、枠の消費、悪用の完全な阻止には対応しません。

App Checkは強制していません。Firestore LiteとFirebase Auth、学校のDNS・プロキシ、reCAPTCHA Enterpriseの現行割当を分離環境で計測し、必要な場合はクォータ内で可否を判断します。無償枠を超える設定や請求先の接続は不要です。投稿側に先生資格を判定する機構はありません。所属先の外部サービスと個人情報のルールも運用開始前に確認します。

管理画面の「全体を停止」、または Consoleの `settings/feedback.accepting = false` が受付の停止です。教材別は `apps/{appId}.accepting = false` で切れます。読み込みや投稿の障害は教材のモーダル内で扱います。共通UIのロールバックは既知の良好な共通資産バージョンに戻すか、対象教材の承認済み導入コミットをrevertします。公開履歴は管理画面で取り消せます。コード公開のrollbackと両方実行する場合は、まず実URLを確認して履歴を更新します。

対応済み原文は運用の初期方針として90日で管理者が削除します。原文と受領書を管理画面で削除でき、公開履歴は独立して保持します。個人情報が混じった投稿は内容を外部へ共有せず、管理画面から削除します。匿名Authアカウントの扱いと保存期間は運用者が確認します。

- [Cloud Firestore Lite](https://firebase.google.com/docs/firestore/solutions/firestore-lite)
- [Firestoreの割当と上限](https://firebase.google.com/docs/firestore/quotas)
- [Firebaseの料金プラン](https://firebase.google.com/docs/projects/billing/firebase-pricing-plans)
- [Firebase Authenticationの利用制限](https://firebase.google.com/docs/auth/limits)
- [App Check](https://firebase.google.com/docs/app-check)
- [Codex Skills](https://developers.openai.com/codex/skills)
- [AGENTS.md](https://developers.openai.com/codex/guides/agents-md)

## スキルの登録・再開

`powershell -ExecutionPolicy Bypass -File scripts/install-skills.ps1 -WhatIf` で配置先を確認し、`-WhatIf` を外して登録します。Windowsの `~/.agents/skills` と有効な `$CODEX_HOME/AGENTS.md` または override を使用します。既存の異なるスキルは手動確認の対象です。WSL、別PC、クラウドではユーザー領域を別に登録し、リポジトリ側指示も使います。

各フェーズ、教材別の検証と未完了項目は [IMPLEMENTATION_STATUS.md](IMPLEMENTATION_STATUS.md) と台帳を参照してください。

## 管理画面を使わず Firestore を読む（任意の REST CLI）

この CLI は専用プロジェクト `edu-feedback-yggdrasil` の既定 DB のみを対象とします。初回だけ、利用する信頼済み端末で本人が Google Cloud CLI を使ってログインします。Firebase 管理画面へのログインとは別で、Google Cloud IAM の Firestore 権限が必要です。Firebase の `adminUsers` 登録だけでは代用できません。クォータも専用プロジェクトに固定されるので、同プロジェクトの `serviceusage.services.use` が必要です。認証情報が端末に安全に残り、権限が有効な間は毎回のブラウザー操作は不要です。

```powershell
gcloud auth application-default login
python -m pip install "google-auth[requests]"
python edu-feedback/scripts/feedback-rest.py                         # 173〜187の登録状況（読み取りのみ）
python edu-feedback/scripts/feedback-rest.py list --limit 10         # 日時・ID・教材等だけ（本文/UIDなし）
python edu-feedback/scripts/feedback-rest.py register edu-app-186    # この1件を事前確認、書き込みなし
```

- 生の本文は、本人だけが見られるローカルの対話端末で `show <投稿UUID> --private-terminal` を指定した場合に限り表示します。録画、採取ログ、ターミナルの履歴共有、AIや共有コンソールへの出力には使わないでください。ファイル保存・出力のリダイレクトには対応しません。
- 実際の新規登録には対象を1件ずつ指定し、確認後に `register edu-app-186 --apply` を実行します。既定は受付停止です。受付開始まで確認済みなら、**新規作成時だけ** `--enable-submissions` を追加します。登録先は台帳の確認済み教材173〜187のみです。同じIDの既存値は更新しません。既存IDの受付変更、全体設定、投稿の更新・削除は行いません。
- Google OAuth による REST は Firebase Security Rules ではなく IAM を使います。閲覧は IAM の閲覧権限だけで行い、作成は当該端末の実行者に既に認められた権限でのみ行ってください。IAM の追加付与や、既存の請求設定・ルールの変更はこの手順に含みません。
- ADC は実行ユーザーのローカル設定に保存されます。鍵・トークンを作業ツリーへ移したり、GitHub・チャットに貼ったりしないでください。共有・一時クラウド環境では永続性と安全性を確認するまでログインしないでください。不要になったら同じ端末で `gcloud auth application-default revoke` を実行できます。
- 全体受付は既存の管理手順で確認します。投稿の本番試験は行いません。テストは `python -m unittest discover -s edu-feedback/tests -p test_feedback_rest.py` で、偽の API 応答だけを使用します。

参照: [Cloud Firestore REST API](https://firebase.google.com/docs/firestore/use-rest-api)、[認証情報（ADC）の設定](https://docs.cloud.google.com/docs/authentication/provide-credentials-adc)、[Firestore IAM](https://firebase.google.com/docs/firestore/security/iam)。
