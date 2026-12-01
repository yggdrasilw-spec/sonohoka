[CmdletBinding(SupportsShouldProcess)]
param(
  [string]$UserRoot = [Environment]::GetFolderPath('UserProfile'),
  [string]$AgentRoot = $(if ($env:CODEX_HOME) { $env:CODEX_HOME } else { Join-Path $UserRoot '.codex' })
)
$ErrorActionPreference = 'Stop'
$project = Split-Path $PSScriptRoot
$skillRoot = Join-Path $UserRoot '.agents/skills'
$activeInstructions = Join-Path $AgentRoot 'AGENTS.override.md'
if (-not (Test-Path -LiteralPath $activeInstructions -PathType Leaf) -or
    -not (Get-Content -LiteralPath $activeInstructions -Raw -Encoding UTF8).Trim()) {
  $activeInstructions = Join-Path $AgentRoot 'AGENTS.md'
}
$utf8 = [Text.UTF8Encoding]::new($false)
$markdown = Join-Path $project 'skills/global-instructions.md'
$block = [IO.File]::ReadAllText($markdown, $utf8)
$existing = if (Test-Path -LiteralPath $activeInstructions) { [IO.File]::ReadAllText($activeInstructions, $utf8) } else { '' }
if ($existing.Contains('<!-- edu-feedback -->') -and -not $existing.Contains($block.Trim())) {
  throw "Existing edu-feedback block differs in $activeInstructions. Review before changing."
}
$skillNames = @('edu-app-publish','edu-feedback-improve')
foreach ($skill in $skillNames) {
  $from = Join-Path $project "skills/$skill/SKILL.md"
  $to = Join-Path $skillRoot "$skill/SKILL.md"
  if ((Test-Path -LiteralPath $to) -and ([IO.File]::ReadAllText($from,$utf8) -ne [IO.File]::ReadAllText($to,$utf8))) {
    throw "Existing skill differs at $to. Review before changing."
  }
}
foreach ($skill in $skillNames) {
  $from = Join-Path $project "skills/$skill/SKILL.md"
  $to = Join-Path $skillRoot "$skill/SKILL.md"
  if (-not (Test-Path -LiteralPath $to) -and $PSCmdlet.ShouldProcess($to,'Register skill')) {
    [IO.Directory]::CreateDirectory([IO.Path]::GetDirectoryName($to)) | Out-Null
    [IO.File]::Copy($from,$to)
  }
}
if (-not $existing.Contains('<!-- edu-feedback -->') -and $PSCmdlet.ShouldProcess($activeInstructions,'Append workflow instructions')) {
  [IO.Directory]::CreateDirectory($AgentRoot) | Out-Null
  $separator = if ($existing) { [Environment]::NewLine + [Environment]::NewLine } else { '' }
  [IO.File]::AppendAllText($activeInstructions,$separator + $block,$utf8)
}
Write-Output "Skills: $skillRoot"
Write-Output "Instructions: $activeInstructions"
