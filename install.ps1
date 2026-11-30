# Installe l'extension Élan pour Premiere Pro (Windows).
# Lancer : clic droit > "Exécuter avec PowerShell", ou :  powershell -ExecutionPolicy Bypass -File install.ps1
$ErrorActionPreference = "Stop"

$src  = $PSScriptRoot
$dest = Join-Path $env:APPDATA "Adobe\CEP\extensions\elan-motion"

Write-Host "1/3 Autorisation des extensions non signees (PlayerDebugMode)..."
foreach ($v in 9..14) {
    $key = "HKCU:\Software\Adobe\CSXS.$v"
    if (-not (Test-Path $key)) { New-Item -Path $key -Force | Out-Null }
    New-ItemProperty -Path $key -Name "PlayerDebugMode" -Value "1" -PropertyType String -Force | Out-Null
}

Write-Host "2/3 Copie des fichiers vers $dest ..."
if (Test-Path $dest) { Remove-Item $dest -Recurse -Force }
New-Item -ItemType Directory -Force -Path $dest | Out-Null
foreach ($item in @("CSXS", "css", "js", "jsx", "presets", "index.html")) {
    Copy-Item -Path (Join-Path $src $item) -Destination $dest -Recurse -Force
}

Write-Host "3/3 Termine !"
Write-Host "Redemarre Premiere Pro, puis ouvre : Fenetre > Extensions > Elan - Animations"
