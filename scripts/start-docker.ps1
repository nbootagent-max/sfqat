$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot
Set-Location $root

if (-not (Test-Path ".env")) {
  throw "ملف .env غير موجود. انسخ .env.example إلى .env واضبط كلمات المرور والأسرار وبيانات المدير أولاً."
}

docker info | Out-Null
docker compose version | Out-Null

Write-Host "Building and starting SAFQAT containers..." -ForegroundColor Cyan
docker compose up -d --build app
if ($LASTEXITCODE -ne 0) { throw "فشل تشغيل Docker Compose." }

Write-Host "Waiting for application health..." -ForegroundColor Cyan
$healthy = $false
for ($i = 0; $i -lt 30; $i++) {
  try {
    $result = Invoke-RestMethod -Uri "http://127.0.0.1:3000/api/health" -TimeoutSec 4
    if ($result.status -eq "ok" -and $result.database -eq "connected") {
      $healthy = $true
      break
    }
  } catch {}
  Start-Sleep -Seconds 2
}
docker compose ps
if (-not $healthy) {
  Write-Warning "لم يؤكد فحص الصحة الجاهزية بعد. راجع السجلات: docker compose logs --tail=150 app bootstrap db"
  exit 1
}
Write-Host "SAFQAT is running: http://localhost:3000" -ForegroundColor Green
Write-Host "Admin URL: http://localhost:3000/admin" -ForegroundColor Green
