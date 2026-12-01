param([Parameter(Mandatory)][string]$OutputDirectory)
$ErrorActionPreference='Stop'
$source = Split-Path $PSScriptRoot
$output = $ExecutionContext.SessionState.Path.GetUnresolvedProviderPathFromPSPath($OutputDirectory)
if(Test-Path -LiteralPath $output){throw 'Use a new output directory for the hosting files'}
$configText = Get-Content -Raw -Encoding UTF8 -LiteralPath (Join-Path $source 'v1/config.mjs')
$match = [regex]::Match($configText,'(?s)export const firebaseConfig\s*=\s*(\{.*\})\s*;\s*$')
if(!$match.Success){throw 'Expected an explicit Firebase Web configuration'}
$project = ($match.Groups[1].Value | ConvertFrom-Json).projectId
if($project -ne 'edu-feedback-yggdrasil'){throw 'Unexpected dedicated project'}
$files = @('admin/admin.mjs','admin/index.html','v1/config.mjs','v1/firebase.mjs','v1/review.mjs','v1/submission.mjs')
foreach($file in $files){
    $destination=Join-Path $output "site/$file"
    [IO.Directory]::CreateDirectory([IO.Path]::GetDirectoryName($destination)) | Out-Null
    Copy-Item -LiteralPath (Join-Path $source $file) -Destination $destination
}
$rows = @(Get-Content -Raw -Encoding UTF8 -LiteralPath (Join-Path $source 'registry/apps.json') |
    ConvertFrom-Json | Where-Object {$_.appId -ne 'edu-overview' -and $_.regression -eq 'passed'} |
    Select-Object appId,name,url,regression)
$registry = Join-Path $output 'site/registry'
[IO.Directory]::CreateDirectory($registry) | Out-Null
$encoding = [Text.UTF8Encoding]::new($false)
[IO.File]::WriteAllText((Join-Path $registry 'apps.json'),(ConvertTo-Json -InputObject $rows -Depth 4 -Compress),$encoding)
$config = @{hosting=@{site=$project;public='site';headers=@(@{
    source='/admin/**'
    headers=@(
        @{key='X-Robots-Tag';value='noindex, nofollow'}
        @{key='X-Frame-Options';value='DENY'}
        @{key='X-Content-Type-Options';value='nosniff'}
        @{key='Referrer-Policy';value='no-referrer'}
    )
})}}
[IO.File]::WriteAllText((Join-Path $output 'firebase-hosting.json'),(ConvertTo-Json -InputObject $config -Depth 10),$encoding)
Write-Output "Packaged Spark admin and $($rows.Count) verified apps"
