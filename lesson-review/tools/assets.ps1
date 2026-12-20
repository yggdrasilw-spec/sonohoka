param([string]$App = (Join-Path (Split-Path -Parent $PSScriptRoot) 'run'))
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
$assets = Join-Path $App 'assets'
$scratch = Join-Path $env:TEMP 'lesson-review-build-381'
New-Item -ItemType Directory -Force $scratch,$assets | Out-Null
$revision = '5332fcc35e32a33b86612b9a57a89be7906102b1'
$base = "https://huggingface.co/Xenova/whisper-tiny/resolve/$revision"
$models = @('config.json','generation_config.json','preprocessor_config.json','tokenizer.json','tokenizer_config.json','onnx/encoder_model_quantized.onnx','onnx/decoder_model_merged_quantized.onnx')
$downloads = @{}
foreach ($name in $models) { $downloads["model/$name"] = "$base/$name" }
$downloads['licenses/model-notice.txt'] = "$base/README.md"
$downloads['licenses/apache-2.0.txt'] = 'https://www.apache.org/licenses/LICENSE-2.0.txt'
$downloads['licenses/whisper.txt'] = 'https://raw.githubusercontent.com/openai/whisper/v20250625/LICENSE'
$downloads['licenses/transformers.txt'] = 'https://raw.githubusercontent.com/huggingface/transformers.js/3.8.1/LICENSE'
$downloads['licenses/onnxruntime.txt'] = 'https://raw.githubusercontent.com/microsoft/onnxruntime/89f8206ba4/LICENSE'
$downloads['licenses/onnxruntime-third-party.txt'] = 'https://raw.githubusercontent.com/microsoft/onnxruntime/89f8206ba4/ThirdPartyNotices.txt'
foreach ($entry in $downloads.GetEnumerator()) {
  $output = Join-Path $assets $entry.Key
  New-Item -ItemType Directory -Force (Split-Path -Parent $output) | Out-Null
  curl.exe --fail --silent --show-error --location --retry 2 --max-time 180 $entry.Value --output "$output.partial"
  if ($LASTEXITCODE) { throw "Could not download $($entry.Key)" }
  Move-Item -Force -LiteralPath "$output.partial" -Destination $output
}
$notice = Join-Path $assets 'licenses/model-notice.txt'
$copy = [IO.File]::ReadAllText($notice)
[IO.File]::WriteAllText($notice, "Model card for Xenova/whisper-tiny at $revision.`n`n" + $copy)
Push-Location $scratch
try {
  npm.cmd pack @huggingface/transformers@3.8.1 --silent
  if ($LASTEXITCODE) { throw 'Could not obtain Transformers.js' }
  tar.exe -xf huggingface-transformers-3.8.1.tgz
  if ($LASTEXITCODE) { throw 'Could not unpack Transformers.js' }
  $runtime = Join-Path $assets 'runtime'
  New-Item -ItemType Directory -Force $runtime | Out-Null
  Copy-Item -LiteralPath 'package/dist/transformers.min.js','package/dist/ort-wasm-simd-threaded.jsep.mjs','package/dist/ort-wasm-simd-threaded.jsep.wasm' -Destination $runtime
} finally { Pop-Location }
