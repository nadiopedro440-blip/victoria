param(
  [string]$Ficheiro,
  [string]$Query
)

$ref = 'vgunktktibperxpaphfj'

if (-not $env:SUPABASE_ACCESS_TOKEN) {
  $s = Read-Host 'Cole o token (sbp_...). Nao aparece no ecra' -AsSecureString
  $tk = [Runtime.InteropServices.Marshal]::PtrToStringAuto([Runtime.InteropServices.Marshal]::SecureStringToBSTR($s)).Trim()
  if (-not $tk.StartsWith("sbp_")) { Write-Host "Token invalido: tem de comecar por sbp_ (nao e a chave anon)" -ForegroundColor Red; return }
  $env:SUPABASE_ACCESS_TOKEN = $tk
}

if ($Ficheiro) {
  $caminho = if (Test-Path $Ficheiro) { $Ficheiro } else { Join-Path 'supabase\migrations' $Ficheiro }
  if (-not (Test-Path $caminho)) { Write-Host "Ficheiro nao encontrado: $caminho" -ForegroundColor Red; return }
  $sql = [IO.File]::ReadAllText((Resolve-Path $caminho), [Text.Encoding]::UTF8)
} elseif ($Query) {
  $sql = $Query
} else {
  Write-Host 'Uso: .\db.ps1 -Ficheiro 002_x.sql   ou   .\db.ps1 -Query "select 1"' -ForegroundColor Yellow
  return
}

$json = @{ query = $sql } | ConvertTo-Json -Compress
$bytes = [Text.Encoding]::UTF8.GetBytes($json)

try {
  $r = Invoke-RestMethod -Method Post `
    -Uri "https://api.supabase.com/v1/projects/$ref/database/query" `
    -Headers @{ Authorization = "Bearer $($env:SUPABASE_ACCESS_TOKEN)" } `
    -ContentType 'application/json; charset=utf-8' `
    -Body $bytes
  if ($r) { ($r | Format-Table -AutoSize | Out-String).TrimEnd() | Write-Host }
  Write-Host 'OK' -ForegroundColor Green
} catch {
  Write-Host 'ERRO:' -ForegroundColor Red
  if ($_.ErrorDetails.Message) { Write-Host $_.ErrorDetails.Message } else { Write-Host $_.Exception.Message }
}