# 授業の一場面を振り返る

ポートフォリオの「ブラウザで開く」が主導線です。[先生向け案内](guide.html)に、学校の Chrome・Chromebook で開く手順を掲載しています。ローカル HTML を開ける Windows 向けの検証用 ZIP は案内の下部から取得できます。

## 設計

- Web 版は「はんで ろくおん」から始まります。児童用の画面は、準備待ち → 録音できる → 録音中 → 停止後の順で、同じ位置の大きなボタンと状態の文字・形を使います。「きく」「とりなおす」「先生に みてもらう」は録音してから使えます。対象は Chrome のスマホ幅と Chromebook 相当で、タッチとキーボードから同じ操作ができます。
- 「先生の ふりかえり」で初回準備と録音前の確認、セッションごとの許可、ファイル・範囲の選択、状況入力、原音照合、改善メモ、終了を扱います。画面の名前はアクセス権を表しません。録音中に録音画面やタブを離れるとマイクを停止します。短時間モードは中止・破棄し、授業モードは同じページが開いた状態なら、録れた区間を聞き直せます。アプリの画面を往復したり接続が変わったりしても、録音・字幕・メモを保持します。録り直しと入れ替えは確認のうえ現在の録音と紐づく結果を消し、全消去は先生画面で別に確認します。タブを閉じる、再読み込みする、別のページへ移動するとセッションを消去します。
- Web版では既定の短時間（5分）と授業（45分）を選べます。授業モードは Chrome の MediaStreamTrackProcessor でマイク入力の時刻付きフレームを読み、16 kHzモノラルの PCM 16ビットに変換して0.25秒のブロックで保持します。入力の待ち行列には上限があります。連続する入力フレームの時刻を比較し、時刻の大きな飛びは無音と告知で示します。ブラウザーが報告した破棄も区別して表示します。大きな中断では録音を止めます。45分の経過または最大43,200,000サンプル（通常86,400,000バイト）で停止します。45分モードでは、任意でサンプルごとの8ビット μ-law 圧縮を選べます。保持量は最大43,200,000バイトです。圧縮で音声や認識結果が変わることがあり、文字起こしのモデルのメモリは引き続き必要です。再生は最大2秒の AudioBuffer を順次用意し、文字起こしは選んだ最大5分を最長30秒窓で1つずつ処理します。授業モードでは初めに30秒を選び、必要な場面を「ここから30秒」で指定できます。先生が文字起こしを始めた時点でモデルを読み込み、終了・取消時に推論Workerを解放します。時刻は録音開始を基準にします。
- 3〜5分の PCM 16ビット WAV（16・22.05・24・32・44.1・48 kHz、1・2チャンネル、最大56 MiB）を読みます。対応するブラウザーでは MPEG-1 Layer III の MP3（32・44.1・48 kHz、1・2チャンネル、最大12 MiB）も読みます。MP3 はフレーム全体の境界・周波数・チャンネル・推定長を検査してから、WebCodecs で順次展開します。確定長にも上限があり、作業用モノラル PCM は最大28.8 MB、16 kHz 変換後は最大9.6 MBです。字幕と聞き直しには同一の変換後音声を使います。
- 日本語 Whisper tiny q8 は専用 Worker の WASM 1 スレッドで動きます。長く静かな箇所を区切りに使い、連続した音声には最長30秒の窓と5秒の重なりを使います。時刻は原音の聞き直し範囲として示し、幅の広い範囲は開始か終了を手動で確かめます。役割は先生が原音で確認します。
- Web 版の Service Worker は `lesson-review/run/` 以下だけで有効です。初回のオンライン起動で、指定した静的資材を同一配布元から自動取得し、全件の SHA-256 を検査して完了マーカーを書きます。準備済みの版は再取得しません。更新時は準備済みの旧キャッシュを調べ、現在のマニフェストとハッシュが一致する資材を使い回します。資材の一部が消えたときも同じURLに準備画面を表示します。録音と聞き直しは接続中もオフラインでも使えます。録音・字幕・メモを端末から送信しません。モデルを初期化するのは文字起こしを始めたときです。Worker は入力から通信 URL を生成せず、アプリが渡した Blob だけで動きます。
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

`--observe-online` は試験用 HTTP サーバーへの通信経路を開いたまま、合成音声による認識時の外部要求と CSP の通信拒否を観測します。外部宛ての試験通信は遮断プロキシを経由します。テストは使い捨ての Chrome プロファイルを使います。`LESSON_NETLOG` を指定すると、ページと Worker の試験ログに加えて、そのテスト専用 Chrome 全体の NetLog が得られます。後者の Chrome バックグラウンド通信は、ページからの通信と区別して確認します。

合成マイクの短い操作確認は `node tools/qa-session.mjs`。`--lesson` で軽量授業モード、`--offline` で準備後の切断、`--missing-model` で資材不足、`--public` で公開版を確認します。`LESSON_QA_VOICE` に合成WAVを指定します。

同梱版を作る場合は `node tools/build.mjs --standalone` の後に次を実行します。

```powershell
Compress-Archive -LiteralPath .build/lesson-review.html,.build/LICENSES.txt,.build/TEACHER-START.txt -DestinationPath lesson-review-offline.zip -Force
Get-FileHash -Algorithm SHA256 lesson-review-offline.zip
```

### 授業（45分）の検証

`tools/lesson-qa-fixture.py` は合成音声だけを使用し、発話区間を隣の JSON に書き出します。以下は Linux での例です。既存の TLS 検証スクリプトで作った証明書と鍵を `.build/` に置き、`LESSON_PLAYWRIGHT` を既存の Playwright に設定してください。システム Chromium を使う場合は `LESSON_CHROMIUM` に実行ファイルを指定します。

```sh
python -m pip install --target .build/qa-tts pyopenjtalk-plus==0.4.1.post11 numpy
PYTHONPATH=.build/qa-tts python tools/lesson-qa-fixture.py 2700 48000 .build/lesson-45.wav
node tools/build.mjs --reuse-assets
node --test tools/audio.test.mjs tools/lesson-capture.test.mjs
# PulseAudio の分離したテストサーバーを用意してから実行
LESSON_PACAT="$(command -v pacat)" node tools/qa-lesson-capture.mjs --real-limit
```

実時間試験はポートフォリオから試験用 HTTPS で開き、モデルを準備してから接続を遮断し、同じ URL を開き直します。ページの時計は進めません。Linux では隔離した UNIX ソケット（`PULSE_SERVER`）の PulseAudio に、別々の再生用出力と仮想マイク用の `test_input` 出力を用意し、`test_input.monitor` のリマップを既定の入力にします。合成 WAV の発話は開始からの指定時刻に `pacat` で仮想マイク専用の出力へ流し、同じ仮想出力に無音を流し続けるので、Chrome は発話の前後も通常のマイク入力として取得します。Chrome のファイル式合成マイクは短い回帰試験に使えます。実時間試験では、負荷による合成マイク側の音声欠落とアプリ側の欠落を区別するため、仮想マイクの経路を使います。45分での自動停止後に、冒頭・中盤・43分付近・終盤の再生、ブロック境界をまたぐ音声信号、短区間の日本語文字起こしと絶対時刻を確認します。PCM の保持量、Chromium のヒープと Linux 上のレンダラー PSS、ストレージ容量、アプリからの HTTP 要求も記録します。

短い回帰試験では `LESSON_PACAT` と `--real-limit` を省略すると、Chrome のファイル式合成マイクを使用します。8秒で手動停止した後、録り直し確認からの復帰、画面の幅、マイクの中断や解放、再接続時の消去を確認します。試験用の音声・鍵・ログは配布対象に含めません。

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


## 文字起こしの目安

直前にこのページで完了した文字起こしの、モデル準備時間と、処理した音声1秒あたりの時間を使って見積もります。時間だけをページのメモリに保持します。初回や再読み込み後は処理実績がないと表示します。処理中は完了区間の実績で更新し、進展がしばらくなければ残り目安を消します。処理時間は音質や端末の負荷で変わります。

`node tools/qa-lesson-capture.mjs --eta` は合成音声で通常のオフライン画面を開き、モデルの応答を試験用に制御して表示と取消を確認します。オプションなしの試験では同梱モデルを実行します。

## 授業モードの試験用計測

通常のアプリは入力フレームのテレメトリーを保存しません。試験用の合成音声と新規ブラウザープロファイルで、`LESSON_PACKET_TRACE="$PWD/.build/packets.json"` を指定して `tools/qa-lesson-capture.mjs` を実行すると、PCMを含まないフレーム時刻の記録ができます。`--simulate-gap` は短い試験で入力フレームの破棄を1件再現し、録音画面の通知と聞き返し側の時刻表示を確認します。

```sh
python tools/qa-clock-report.py .build/packets.json --csv .build/packet-corrections.csv
node tools/qa-lesson-memory.mjs
LESSON_MEMORY_APP=/path/to/isolated-previous/lesson-review node tools/qa-lesson-memory.mjs --baseline
```

前回方式との比較は、新たに記録した同じ試験パケットの時刻に両方の補正ルールを当てたものです。計測時刻の飛びだけから、録音機器、ブラウザー、音声入力のどこで欠落が起きたかを特定することはできません。
