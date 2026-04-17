$ErrorActionPreference = 'Stop'

function Write-Step {
  param([string]$Message)
  Write-Host "`n==> $Message" -ForegroundColor Cyan
}

function Write-Info {
  param([string]$Message)
  Write-Host "[Info] $Message" -ForegroundColor Gray
}

function Write-Warn {
  param([string]$Message)
  Write-Host "[Warning] $Message" -ForegroundColor Yellow
}

function Write-Fail {
  param([string]$Message)
  Write-Host "[Error] $Message" -ForegroundColor Red
}

function Exit-WithGuidance {
  param(
    [string]$Message,
    [int]$Code = 1
  )

  Write-Fail $Message
  exit $Code
}

function Resolve-InstallRoot {
  param([string]$RawPath)

  $expanded = [Environment]::ExpandEnvironmentVariables($RawPath)
  if ([string]::IsNullOrWhiteSpace($expanded)) {
    return Join-Path $env:LOCALAPPDATA 'IndependentStoreFinder'
  }

  return $expanded
}

function Test-InternetConnection {
  try {
    $request = Invoke-WebRequest -Uri 'https://www.msftconnecttest.com/connecttest.txt' -UseBasicParsing -TimeoutSec 10
    return $request.StatusCode -eq 200
  } catch {
    return $false
  }
}

function Ensure-Node {
  param([string]$NodePackageId)

  $nodeCmd = Get-Command node -ErrorAction SilentlyContinue
  $npmCmd = Get-Command npm -ErrorAction SilentlyContinue

  if ($nodeCmd -and $npmCmd) {
    Write-Info "Node detected: $(& node -v)"
    Write-Info "npm detected: $(& npm -v)"
    return
  }

  Write-Warn 'Node.js / npm not found. Attempting install via winget.'

  $wingetCmd = Get-Command winget -ErrorAction SilentlyContinue
  if (-not $wingetCmd) {
    Write-Warn 'winget is not available on this system.'
    Write-Warn 'Opening Node.js download page. Install Node.js LTS, then re-run the launcher.'
    Start-Process 'https://nodejs.org/en/download'
    Exit-WithGuidance 'Node.js is required before the app can run.'
  }

  if (-not (Test-InternetConnection)) {
    Exit-WithGuidance 'Internet connection is required to install Node.js.'
  }

  try {
    winget install --id $NodePackageId --source winget --silent --accept-package-agreements --accept-source-agreements
  } catch {
    Exit-WithGuidance "Automatic Node.js installation failed: $($_.Exception.Message)"
  }

  $possibleNodePaths = @(
    "$env:ProgramFiles\nodejs",
    "$env:ProgramFiles(x86)\nodejs",
    "$env:LOCALAPPDATA\Programs\nodejs"
  )

  foreach ($path in $possibleNodePaths) {
    if (Test-Path $path) {
      $env:PATH = "$path;$env:PATH"
    }
  }

  $nodeCmd = Get-Command node -ErrorAction SilentlyContinue
  $npmCmd = Get-Command npm -ErrorAction SilentlyContinue
  if (-not $nodeCmd -or -not $npmCmd) {
    Write-Warn 'Node.js may have installed but PATH is not refreshed for this session.'
    Exit-WithGuidance 'Please close this window, launch the .bat again, and try once more.'
  }

  Write-Info "Node installed: $(& node -v)"
  Write-Info "npm installed: $(& npm -v)"
}

function Sync-AppFiles {
  param(
    [string]$ZipUrl,
    [string]$InstallRoot,
    [string]$UpdatePolicy
  )

  $appRoot = Join-Path $InstallRoot 'app'
  $downloadRoot = Join-Path $InstallRoot 'downloads'

  if (-not (Test-Path $appRoot)) {
    New-Item -ItemType Directory -Path $appRoot -Force | Out-Null
  }

  if ([string]::IsNullOrWhiteSpace($ZipUrl)) {
    Exit-WithGuidance "bootstrap-config.json is missing zipUrl. Add a GitHub/release ZIP URL, then run again."
  }

  if ($UpdatePolicy -eq 'reuse' -and (Test-Path (Join-Path $appRoot 'package.json'))) {
    Write-Info 'Reusing existing app files because updatePolicy is set to reuse.'
    return $appRoot
  }

  if (-not (Test-InternetConnection)) {
    Exit-WithGuidance 'Internet connection is required to download app files.'
  }

  if (-not (Test-Path $downloadRoot)) {
    New-Item -ItemType Directory -Path $downloadRoot -Force | Out-Null
  }

  $zipFile = Join-Path $downloadRoot 'source.zip'
  $extractDir = Join-Path $downloadRoot 'extract'

  if (Test-Path $extractDir) {
    Remove-Item -Path $extractDir -Recurse -Force
  }

  New-Item -ItemType Directory -Path $extractDir -Force | Out-Null

  Write-Info "Downloading source ZIP..."
  try {
    Invoke-WebRequest -Uri $ZipUrl -OutFile $zipFile -UseBasicParsing -TimeoutSec 120
  } catch {
    Exit-WithGuidance "Failed to download ZIP from '$ZipUrl'. Check URL and internet access."
  }

  try {
    Expand-Archive -Path $zipFile -DestinationPath $extractDir -Force
  } catch {
    Exit-WithGuidance "ZIP download succeeded but extraction failed."
  }

  $sourceFolder = Get-ChildItem -Path $extractDir -Directory | Select-Object -First 1
  if (-not $sourceFolder) {
    Exit-WithGuidance 'Extracted ZIP does not contain a project folder.'
  }

  Write-Info "Updating local app files in $appRoot"
  $robocopyArgs = @(
    $sourceFolder.FullName,
    $appRoot,
    '/MIR',
    '/XD', '.git', 'node_modules', '.next'
  )

  $null = & robocopy @robocopyArgs
  if ($LASTEXITCODE -ge 8) {
    Exit-WithGuidance "File sync failed with robocopy exit code $LASTEXITCODE"
  }

  if (-not (Test-Path (Join-Path $appRoot 'package.json'))) {
    Exit-WithGuidance 'Updated app folder is missing package.json. Check source ZIP URL.'
  }

  return $appRoot
}

function Ensure-Dependencies {
  param([string]$AppRoot)

  $lockFile = Join-Path $AppRoot 'package-lock.json'
  $nodeModules = Join-Path $AppRoot 'node_modules'
  $stateDir = Join-Path $AppRoot '.launcher-state'
  $hashFile = Join-Path $stateDir 'package-lock.sha256'

  $mustInstall = $false

  if (-not (Test-Path $nodeModules)) {
    $mustInstall = $true
  }

  if (Test-Path $lockFile) {
    $currentHash = (Get-FileHash -Path $lockFile -Algorithm SHA256).Hash
    $previousHash = if (Test-Path $hashFile) { Get-Content -Path $hashFile -ErrorAction SilentlyContinue } else { $null }

    if ($currentHash -ne $previousHash) {
      $mustInstall = $true
    }
  } else {
    $mustInstall = $true
  }

  if (-not $mustInstall) {
    Write-Info 'Dependencies already installed and unchanged.'
    return
  }

  if (-not (Test-InternetConnection)) {
    Exit-WithGuidance 'Internet connection is required for npm install on first run/update.'
  }

  Push-Location $AppRoot
  try {
    Write-Info 'Installing dependencies (npm install)...'
    & npm install
    if ($LASTEXITCODE -ne 0) {
      Exit-WithGuidance 'npm install failed. Check network/proxy settings and rerun.'
    }
  } finally {
    Pop-Location
  }

  if (-not (Test-Path $stateDir)) {
    New-Item -ItemType Directory -Path $stateDir -Force | Out-Null
  }

  if (Test-Path $lockFile) {
    $currentHash = (Get-FileHash -Path $lockFile -Algorithm SHA256).Hash
    Set-Content -Path $hashFile -Value $currentHash -Encoding UTF8
  }
}

function Get-FreePort {
  param([int]$StartPort = 3000)

  for ($port = $StartPort; $port -le ($StartPort + 20); $port++) {
    $inUse = Get-NetTCPConnection -State Listen -LocalPort $port -ErrorAction SilentlyContinue
    if (-not $inUse) {
      return $port
    }
  }

  return $null
}

function Start-App {
  param([string]$AppRoot)

  $port = Get-FreePort -StartPort 3000
  if (-not $port) {
    Exit-WithGuidance 'No free port found from 3000 to 3020. Close a process and try again.'
  }

  $url = "http://localhost:$port"
  Write-Info "Starting app on $url"

  try {
    Start-Job -ScriptBlock {
      param($TargetUrl)
      Start-Sleep -Seconds 5
      Start-Process $TargetUrl
    } -ArgumentList $url | Out-Null
  } catch {
    Write-Warn 'Could not auto-open browser. Open this URL manually:'
    Write-Host $url -ForegroundColor Yellow
  }

  Push-Location $AppRoot
  try {
    & npm run dev -- -p $port
  } finally {
    Pop-Location
  }
}

try {
  Write-Step 'Loading bootstrap configuration'

  $scriptRoot = Split-Path -Parent $MyInvocation.MyCommand.Path
  $configPath = Join-Path $scriptRoot 'bootstrap-config.json'

  if (-not (Test-Path $configPath)) {
    Exit-WithGuidance "Missing config file: $configPath"
  }

  $config = Get-Content -Path $configPath -Raw | ConvertFrom-Json

  $installRoot = Resolve-InstallRoot -RawPath $config.installRoot
  $zipUrl = [string]$config.zipUrl
  $updatePolicy = [string]$config.updatePolicy
  $nodePackageId = if ([string]::IsNullOrWhiteSpace($config.nodePackageId)) { 'OpenJS.NodeJS.LTS' } else { [string]$config.nodePackageId }

  if ($updatePolicy -ne 'refresh' -and $updatePolicy -ne 'reuse') {
    Exit-WithGuidance "Invalid updatePolicy '$updatePolicy'. Use 'refresh' or 'reuse'."
  }

  Write-Info "Install root: $installRoot"

  if (-not (Test-Path $installRoot)) {
    New-Item -ItemType Directory -Path $installRoot -Force | Out-Null
  }

  Write-Step 'Checking Node.js prerequisites'
  Ensure-Node -NodePackageId $nodePackageId

  Write-Step 'Fetching or reusing app files'
  $appRoot = Sync-AppFiles -ZipUrl $zipUrl -InstallRoot $installRoot -UpdatePolicy $updatePolicy

  Write-Step 'Installing npm dependencies if needed'
  Ensure-Dependencies -AppRoot $appRoot

  Write-Step 'Launching Independent Store Finder'
  Start-App -AppRoot $appRoot
} catch {
  Exit-WithGuidance $_.Exception.Message
}
