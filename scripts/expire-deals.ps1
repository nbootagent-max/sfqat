$ErrorActionPreference = "Stop"
$envFile = Join-Path $PSScriptRoot "..\.env"
if (-not (Test-Path $envFile)) { throw ".env file not found" }
$vars = @{}
Get-Content $envFile | ForEach-Object {
  if ($_ -match '^\s*([A-Z0-9_]+)\s*=\s*"?([^"]*)"?\s*$') { $vars[$matches[1]] = $matches[2] }
}
$secret = $vars["CRON_SECRET"]
if ([string]::IsNullOrWhiteSpace($secret)) { throw "CRON_SECRET is missing in .env" }
$uri = if ($vars["NEXT_PUBLIC_APP_URL"]) { $vars["NEXT_PUBLIC_APP_URL"].TrimEnd("/") + "/api/cron/expire-deals" } else { "http://localhost:3000/api/cron/expire-deals" }
Invoke-RestMethod -Method Get -Uri $uri -Headers @{ Authorization = "Bearer $secret" } | ConvertTo-Json -Compress
