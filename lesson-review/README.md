# 授業の一場面を振り返る

ポートフォリオの「ブラウザで開く」が主導線です。[先生向け案内](guide.html)に、学校の Chrome・Chromebook で開く手順を掲載しています。ローカル HTML を開ける Windows 向けの検証用 ZIP は案内の下部から取得できます。

## 設計

- Web 版は「はんで ろくおん」から始まります。児童用の画面は、準備待ち → 録音できる → 録音中 → 停止後の順で、同じ位置の大きなボタンと状態の文字・形を使います。「きく」「とりなおす」「先生に みてもらう」は録音してから使えます。対象は Chrome のスマホ幅と Chromebook 相当で、タッチとキーボードから同じ操作ができます。
- 「先生の ふりかえり」で初回準備と録音前の確認、セッションごとの許可、ファイル・範囲の選択、状況入力、原音照合、改善メモ、終了を扱います。画面の名前はアクセス権を表しません。録音中に画面を切り替えると、その録音は中止・破棄されます。停止後は同じページ内で音声を受け渡します。ページを離れるか接続が戻ると、音声・字幕・入力と録音許可を消します。
- 3〜5分の PCM 16ビット WAV（16・22.05・24・32・44.1・48 kHz、1・2チャンネル、最大56 MiB）を読みます。対応するブラウザーでは MPEG-1 Layer III の MP3（32・44.1・48 kHz、1・2チャンネル、最大12 MiB）も読みます。MP3 はフレーム全体の境界・周波数・チャンネル・推定長を検査してから、WebCodecs で順次展開します。確定長にも上限があり、作業用モノラル PCM は最大28.8 MB、16 kHz 変換後は最大9.6 MBです。字幕と聞き直しには同一の変換後音声を使います。
- 日本語 Whisper tiny q8 は専用 Worker の WASM 1 スレッドで動きます。長く静かな箇所を区切りに使い、連続した音声には30秒窓と5秒の重なりを使います。時刻は原音の聞き直し範囲として示し、幅の広い範囲は開始か終了を手動で確かめます。役割は先生が原音で確認します。
- Web 版の Service Worker は `lesson-review/run/` 以下だけで有効です。初回のオンライン起動で、指定した静的資材を同一配布元から自動取得し、全件の SHA-256 を検査して完了マーカーを書きます。準備済みの版は再取得しません。更新時は準備済みの旧キャッシュを調べ、現在のマニフェストとハッシュが一致する資材を使い回します。資材の一部が消えたときも同じURLに準備画面を表示します。音声選択はオフラインとモデル初期化成功の両方が必要です。Worker は入力から通信 URL を生成せず、アプリが渡した Blob だけで動きます。
- 同梱版はモデル・辞書・WASM を含む HTML と、ライセンスを含むテキストから成ります。画面上ではすべての録音・字幕・入力を一時的に扱います。保存済みファイルと元録音の管理は学校の運用に従います。
- このアプリには共通フィードバックの通信モジュールを組み込みません。先生支援ツールのポートフォリオ入口と別のアプリパスで配布します。

## 資材

| 内容 | 版・配布元 | ライセンス |
| --- | --- | --- |
| Transformers.js | @huggingface/transformers 3.8.1 npm dist | Apache-2.0 |
| ONNX Runtime Web | 1.22.0-dev.20250409-89f8206ba4 Transformers.js 同梱版 | MIT、第三者通知あり |
| 多言語 Whisper tiny q8 | Xenova/whisper-tiny `5332fcc35e32a33b86612b9a57a89be7906102b1` | Apache-2.0（ONNX 配布）、MIT（原版） |

公開資材は `run/assets/`。SHA-256 と容量は `run/release.js`。GitHub Pages の公開サイト上限は 1 GB、Git の通常ファイル上限は 100 MiB です。[GitHub Pages の制限](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits)

## 再検証

Windows の PowerShell 7、Node 24、Python 3、Chrome、日本語音声 Haruka を使用。準備中の npm 取得と、合成 WAV 生成・認識テストを分離できます。

```powershell
# このディレクトリで実行
npm install --prefix .build/qa --save-exact playwright-core@1.66.1
$env:LESSON_PLAYWRIGHT = (Resolve-Path .build/qa/node_modules/playwright-core).Path
node tools/build.mjs --standalone
./tools/fixture.ps1
./tools/fixture.ps1 -Independent
python tools/assemble-fixtures.py
node --test tools/audio.test.mjs
./tools/qa-tls.ps1
node tools/qa.mjs --hosted-only --https --fail-first
node tools/qa.mjs --https --policy-only
node tools/qa.mjs --https --capacity-only
node tools/qa.mjs --full
node tools/qa.mjs --hosted-only --full --independent
$env:LESSON_NETLOG = (Join-Path (Resolve-Path .build) "online-netlog.json")
node tools/qa.mjs --hosted-only --observe-online
node tools/netlog-summary.mjs $env:LESSON_NETLOG
Remove-Item Env:LESSON_NETLOG
$env:LESSON_CPU_SLOWDOWN = "4"
node tools/qa.mjs --hosted-only --full --five-minutes
```

検証 WAV は Windows 内蔵音声で合成する算数の架空の場面です。独立素材は異なる文面と発話間隔を使い、合成速度も変えています。実際の授業・児童の録音を検証に使いません。Web 版は試験専用のループバックで、教材一覧のリンクから使い捨てブラウザーの1タブで開きます。取得後に回線を遮断し、同じURLを再読み込みします。`--https` の証明書は試験専用です。学校の端末に証明書やフラグを設定する手順はありません。同梱版は空のブラウザー環境から `file://` で起動します。保存は Chrome が実際にダウンロードしたファイルを読み、確認済みの改善メモ本文だけであることを検査します。匿名化は保存前に先生が確認します。

`--observe-online` は試験用 HTTP サーバーへの通信経路を開いたまま、合成音声のテストページだけでオフラインの表示条件を再現する別試験です。接続中の通常画面で録音選択が無効であることを確認してから、認識時の外部要求と CSP の通信拒否を観測します。外部宛ての試験通信は遮断プロキシを経由します。テストは使い捨ての Chrome プロファイルを使います。`LESSON_NETLOG` を指定すると、ページと Worker の試験ログに加えて、そのテスト専用 Chrome 全体の NetLog が得られます。後者の Chrome バックグラウンド通信は、ページからの通信と区別して確認します。

同梱版を作る場合は `node tools/build.mjs --standalone` の後に次を実行します。

```powershell
Compress-Archive -LiteralPath .build/lesson-review.html,.build/LICENSES.txt,.build/TEACHER-START.txt -DestinationPath lesson-review-offline.zip -Force
Get-FileHash -Algorithm SHA256 lesson-review-offline.zip
```

## 発問の開始時刻の比較

発問を含む合成発話の開始を正解とし、認識語句が一致して開始時刻が±2秒以内だった件数を数えます。疑問文単独の時刻は、原音から手動で確認します。

| 合成素材 | 変更前 | 変更後 |
| --- | --- | --- |
| 従来の5分 | 6/10 | 10/10 |
| 別文面・発話間隔の3分 | 6/10 | 8/10 |

別素材で未達の2件は発話区間を表示できましたが、照合に必要な語句が認識されませんでした。この試験は Windows Chrome 159 で約182秒かかりました。試用版の候補には拾い漏れや誤認識があるため、原音を確認して修正します。児童の成績や教員の評価には使わないでください。学校管理 Chromebook の実機は未検証です。

## Web版の配布と確認

予定 URL は `https://yggdrasilw-spec.github.io/sonohoka/lesson-review/run/`。その直下の `release.js`、`sw.js`、`assets/model/`、`assets/runtime/` から同じ版を準備します。Web 版の準備に GitHub Releases やモデル配布元へのアクセスは発生しません。確認時は公開URLから取得したモデル・WASMのバイト数と SHA-256 を `run/release.js` と照合し、公開ページを一度準備してから接続を切り再読み込みします。

配信担当は公開後に `node tools/verify-deployment.mjs` を実行できます。予定 URL から Web 版と同一パス配下の資材を実取得し、リダイレクトを拒否して、確認済みの版・バイト数・SHA-256 を照合します。

同じ Chrome 試験環境で `node tools/qa.mjs --public --hosted-only` を実行すると、公開教材一覧から Web 版を開き、準備後の切断・再読み込みと合成 WAV の文字起こし、手動確認、保存、消去を検証します。`node tools/qa.mjs --public-zip` は同梱版を公開ページからダウンロードし、`.build/published-offline.zip` に置きます。

画面だけを更新して `run/assets/` に変更がない場合は、現在のマニフェストを残したまま `node tools/build.mjs --reuse-assets` を実行し、同じビルドの `run/release.js` と `run/sw.js` を一緒に配信します。キャッシュ対象は約63.5 MiB。正確なバイト数は `run/release.js` を参照してください。マニフェスト自身と Service Worker の取得、ブラウザーのキャッシュ管理には別途容量が必要です。配布ソースは `app_links_portfolio.html` と `lesson-review/` にあり、モデル2点、トークナイザーと設定5点、実行資材3点、ライセンス6点を `run/assets/` に直接含みます。対象ファイルは `git ls-files lesson-review/run/assets` で確認できます。

形式別の再試験では、公開に含めない合成 WAV を手元の FFmpeg で変換し、`.build/mock-input-stereo.wav`（PCM s16le・48 kHz・ステレオ）、`.build/mock-input.mp3`（libmp3lame・44.1 kHz）、`.build/reject-long.mp3`（301秒・libmp3lame・44.1 kHz）を作成します。各々 `node tools/qa.mjs --hosted-only --input-stereo` と `node tools/qa.mjs --hosted-only --input-mp3` で検証できます。検証音声の再配布許諾は確認できていないため、公開用のサンプルは含めていません。FFmpeg は検証素材を作るときだけ使い、アプリには含めません。
