# Downloads the latest official Rainmeter installer for Dotfield-Setup.
# Fails (non-zero exit) on any error, including an installer that is not validly signed.
param([Parameter(Mandatory = $true)][string]$Out)

$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12

$release = Invoke-RestMethod -UseBasicParsing -Headers @{ 'User-Agent' = 'Dotfield-Setup' } `
    -Uri 'https://api.github.com/repos/rainmeter/rainmeter/releases/latest'
$asset = $release.assets | Where-Object { $_.name -match '^Rainmeter-[0-9.]+\.exe$' } | Select-Object -First 1
if (-not $asset) { throw "No Rainmeter installer in release $($release.tag_name)." }

Write-Output "Downloading $($asset.name)"
Invoke-WebRequest -UseBasicParsing -Uri $asset.browser_download_url -OutFile $Out

$signature = Get-AuthenticodeSignature -FilePath $Out
if ($signature.Status -ne 'Valid') {
    Remove-Item -LiteralPath $Out
    throw "$($asset.name) is not validly signed ($($signature.Status))."
}
Write-Output "Signed by $($signature.SignerCertificate.Subject)"
