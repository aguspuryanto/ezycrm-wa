$ErrorActionPreference = 'SilentlyContinue'

docker info *> $null
if ($LASTEXITCODE -ne 0) {
  $dockerDesktop = "$Env:ProgramFiles\Docker\Docker\Docker Desktop.exe"
  if (Test-Path $dockerDesktop) {
    Write-Host "Menyalakan Docker Desktop..." -ForegroundColor Cyan
    Start-Process $dockerDesktop
  } else {
    Write-Error "Docker Desktop tidak ditemukan di $dockerDesktop. Silakan buka Docker Desktop secara manual."
    exit 1
  }

  $maxWait = 60
  $waited = 0
  while ($waited -lt $maxWait) {
    Start-Sleep -Seconds 2
    $waited += 2
    docker info *> $null
    if ($LASTEXITCODE -eq 0) {
      break
    }
  }

  if ($LASTEXITCODE -ne 0) {
    Write-Error "Docker Desktop belum siap setelah $maxWait detik."
    exit 1
  }
}

docker compose up -d
