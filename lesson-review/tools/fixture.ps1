param([string]$Output = (Join-Path $PSScriptRoot '..\.build'), [switch]$Independent)
$ErrorActionPreference = 'Stop'
$Output = [IO.Path]::GetFullPath($Output)
New-Item -ItemType Directory -Force $Output | Out-Null
$speaker = New-Object -ComObject SAPI.SpVoice
$voice = $speaker.GetVoices() | Where-Object { $_.Id -like '*JA-JP*' } | Select-Object -First 1
if (!$voice) { throw 'Japanese SAPI voice unavailable' }
$speaker.Voice = $voice
$speaker.Rate = -1
$phrases = @(
  '丸を三つずつ分けました。全部でいくつありますか？',
  '十二個です。三つずつ四つのグループにしました。',
  '十二個ですね。その考えを図で説明できますか？',
  'どうして四つのグループになったのかな？',
  '丸を一つずつ箱に入れたら、四つの箱ができました。',
  'グループにしたところを、順番に見てみましょう。'
)
$prefix = 'utterance'
if ($Independent) {
  $prefix = 'independent'
  $phrases = (Get-Content (Join-Path $PSScriptRoot 'independent-fixture.json') -Raw -Encoding utf8 | ConvertFrom-Json) | ForEach-Object { $_[1] }
}
for ($index = 0; $index -lt $phrases.Count; $index++) {
  $stream = New-Object -ComObject SAPI.SpFileStream
  $format = New-Object -ComObject SAPI.SpAudioFormat
  $format.Type = 18
  $stream.Format = $format
  if ($Independent) { $speaker.Rate = ($index % 3) - 1 }
  $stream.Open((Join-Path $Output "$prefix-$index.wav"), 3, $false)
  try {
    $speaker.AudioOutputStream = $stream
    [void]$speaker.Speak($phrases[$index])
  } finally { $stream.Close() }
}
