# Disposable local HTTPS certificate. The Chrome test trusts it only in its own context.
$ErrorActionPreference = 'Stop'
$build = Join-Path (Split-Path -Parent $PSScriptRoot) '.build'
New-Item -ItemType Directory -Path $build -Force | Out-Null
$rsa = [Security.Cryptography.RSA]::Create(2048)
try {
  $request = [Security.Cryptography.X509Certificates.CertificateRequest]::new(
    'CN=127.0.0.1', $rsa, [Security.Cryptography.HashAlgorithmName]::SHA256,
    [Security.Cryptography.RSASignaturePadding]::Pkcs1)
  $names = [Security.Cryptography.X509Certificates.SubjectAlternativeNameBuilder]::new()
  $names.AddIpAddress([Net.IPAddress]::Loopback)
  $request.CertificateExtensions.Add($names.Build())
  $certificate = $request.CreateSelfSigned([DateTimeOffset]::UtcNow.AddMinutes(-1), [DateTimeOffset]::UtcNow.AddDays(1))
  try {
    [IO.File]::WriteAllText((Join-Path $build 'qa-tls-key.pem'), $rsa.ExportPkcs8PrivateKeyPem())
    [IO.File]::WriteAllText((Join-Path $build 'qa-tls-cert.pem'), $certificate.ExportCertificatePem())
  } finally { $certificate.Dispose() }
} finally { $rsa.Dispose() }
