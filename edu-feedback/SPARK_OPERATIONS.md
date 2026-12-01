# 専用Sparkの運用

- プロジェクトIDは `edu-feedback-yggdrasil`、Firestore Standardの既定DBは東京 `asia-northeast1`。請求先未連携を `gcloud billing projects describe edu-feedback-yggdrasil --format='value(billingEnabled)'` で確認した。
- 匿名認証と管理者のGoogleログインを有効化。Google OpenID Connectで確認した専用プロジェクト所有者のアカウント1件をFirebaseにひも付け、UIDを `adminUsers` に登録した。
- [管理画面](https://edu-feedback-yggdrasil.web.app/admin/) は専用プロジェクトのFirebase Hostingで配信し、Google認証とサーバー側の管理者検査を使う。未認証時は受信箱を表示しない。
- 本番Firestoreのルールをソースと照合済み。匿名ログインは成功。原文と管理権限の拒否、受付停止中の投稿拒否を確認した。動作確認の匿名アカウントは削除済み。
- 受付は `settings/feedback.accepting = false` から開始する。公開された教材だけ `apps/{appId}.accepting` を有効にし、運用開始時に全体受付を開ける。停止時は管理画面の「全体を停止」を使う。
- 初回の104教材に続き、保留だった24教材をSVGのみの入口で検証。Chromeのスマホ縦・横とPC幅で開閉を確認した。既存の授業用Firebase Hostingの2教材はローカルプレビューし、潜水艦レースの既存接続はテストで模擬した。

## 管理画面を再配備する

準備ブランチの管理画面とFirebase Web設定から配信用ファイルを新規ディレクトリへ作る。ルールとHostingは別の操作として扱う。Web設定は公開値で、管理アクセスはFirebase AuthenticationとFirestoreルールで認可する。

```powershell
powershell -ExecutionPolicy Bypass -File scripts/prepare-spark-admin.ps1 -OutputDirectory ../admin-preview-build
firebase deploy --only hosting --config ../admin-preview-build/firebase-hosting.json --project edu-feedback-yggdrasil --non-interactive
```

管理画面のFirebase Hosting配信は既存教材の配信とは独立している。学校端末と本番教材の確認が済んだものを、教材側での公開と受付開始に進める。
