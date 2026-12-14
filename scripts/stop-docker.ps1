$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot
Set-Location $root
docker compose down
if ($LASTEXITCODE -ne 0) { throw "تعذر إيقاف الحاويات." }
Write-Host "تم إيقاف الحاويات مع الاحتفاظ ببيانات PostgreSQL والملفات المرفوعة." -ForegroundColor Green
