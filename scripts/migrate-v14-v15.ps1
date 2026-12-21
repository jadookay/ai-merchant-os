param(
    [Parameter(Mandatory=$true)]
    [ValidateSet('Backup','Restore')]
    [string]$Mode,

    [string]$BackupFile = (Join-Path (Get-Location) 'AIBOSX-V14-IndexedDB-Backup.tar'),
    [string]$DebugApk,
    [string]$ReleaseApk
)

$ErrorActionPreference = 'Stop'
# Only WebView IndexedDB is copied. SharedPreferences and Android Keystore material are intentionally excluded.
$Package = 'rw.jadookay.aibos.preview.offlinerestore.testv14'
$Activity = "$Package/rw.jadookay.aibos.MainActivity"
$DbRelative = 'app_webview/Default/IndexedDB'
$ArchiveName = 'aibosx-v14-indexeddb.tar'
$RemoteArchive = "/sdcard/Android/data/$Package/files/$ArchiveName"

function Invoke-Adb {
    param([string[]]$Arguments)
    & adb @Arguments
    if ($LASTEXITCODE -ne 0) {
        throw "ADB command failed: adb $($Arguments -join ' ')"
    }
}

function Invoke-AdbText {
    param([string[]]$Arguments)
    $output = & adb @Arguments
    if ($LASTEXITCODE -ne 0) {
        throw "ADB command failed: adb $($Arguments -join ' ')"
    }
    return ($output -join "`n")
}

function Assert-Device {
    $devices = Invoke-AdbText @('devices')
    $connected = @($devices -split "`r?`n" | Where-Object { $_ -match "^[^\s]+\s+device$" })
    if ($connected.Count -lt 1) {
        throw 'No Android device is connected. Enable USB debugging, connect the phone and accept its authorization prompt.'
    }
}

function Assert-RunAs {
    $identity = Invoke-AdbText @('shell','run-as',$Package,'id')
    if ($identity -notmatch 'uid=') {
        throw 'The installed V14/V15 debug migration package does not allow run-as. Stop here; do not uninstall the app.'
    }
}

Assert-Device

if ($Mode -eq 'Backup') {
    $installed = Invoke-AdbText @('shell','pm','path',$Package)
    if ($installed -notmatch 'package:') {
        throw 'The V14 app is not installed. No backup was attempted.'
    }

    Invoke-Adb @('shell','am','force-stop',$Package)
    Assert-RunAs
    $dbCheck = Invoke-AdbText @('shell','run-as',$Package,'sh','-c',"test -d '$DbRelative' && echo AIBOSX_INDEXEDDB_FOUND")
    if ($dbCheck -notmatch 'AIBOSX_INDEXEDDB_FOUND') {
        throw 'The V14 IndexedDB directory was not found. No app data was changed.'
    }

    $remoteCommand = "mkdir -p files /sdcard/Android/data/$Package/files && tar -cf 'files/$ArchiveName' -C /data/user/0/$Package '$DbRelative' && cp 'files/$ArchiveName' '$RemoteArchive'"
    Invoke-Adb @('shell','run-as',$Package,'sh','-c',$remoteCommand)
    $parent = Split-Path -Parent $BackupFile
    if ($parent -and !(Test-Path $parent)) { New-Item -ItemType Directory -Path $parent -Force | Out-Null }
    Invoke-Adb @('pull',$RemoteArchive,$BackupFile)

    if (!(Test-Path $BackupFile) -or (Get-Item $BackupFile).Length -lt 1024) {
        throw 'The backup file is missing or unexpectedly small. Keep V14 installed and retry.'
    }
    $hash = (Get-FileHash -Algorithm SHA256 -Path $BackupFile).Hash.ToLowerInvariant()
    Set-Content -Path ($BackupFile + '.sha256') -Value $hash -NoNewline
    Invoke-Adb @('shell','run-as',$Package,'sh','-c',"rm -f 'files/$ArchiveName'")
    Invoke-Adb @('shell','rm','-f',$RemoteArchive)

    Write-Host ''
    Write-Host 'V14 IndexedDB backup completed.' -ForegroundColor Green
    Write-Host "Backup: $BackupFile"
    Write-Host "SHA-256: $hash"
    Write-Host 'V14 is still installed and its app data has not been removed.'
    Write-Host 'Keep both the .tar.gz file and its .sha256 file before proceeding.'
    exit 0
}

if (!(Test-Path $BackupFile)) { throw "Backup file not found: $BackupFile" }
$hashFile = $BackupFile + '.sha256'
if (!(Test-Path $hashFile)) { throw 'The backup SHA-256 sidecar is missing. Run Backup mode first; do not uninstall V14.' }
$expectedHash = (Get-Content -Raw $hashFile).Trim().ToLowerInvariant()
$actualHash = (Get-FileHash -Algorithm SHA256 -Path $BackupFile).Hash.ToLowerInvariant()
if ($expectedHash -ne $actualHash) { throw 'Backup checksum mismatch. V14 will not be uninstalled.' }
if (!(Test-Path $DebugApk)) { throw 'Provide the persistent-signed V15 debug migration APK.' }
if (!(Test-Path $ReleaseApk)) { throw 'Provide the persistent-signed V15 release APK.' }

$installed = Invoke-AdbText @('shell','pm','path',$Package)
if ($installed -match 'package:') {
    Write-Host 'The current V14 installation will be removed only after the verified backup is available.'
    $confirmation = Read-Host 'Type UNINSTALL to continue'
    if ($confirmation -cne 'UNINSTALL') { throw 'Cancelled. V14 remains installed.' }
    Invoke-Adb @('shell','am','force-stop',$Package)
    Invoke-Adb @('uninstall',$Package)
}

Invoke-Adb @('install',$DebugApk)
Assert-RunAs

$remoteDir = "/sdcard/Android/data/$Package/files"
Invoke-Adb @('shell','mkdir','-p',$remoteDir)
Invoke-Adb @('push',$BackupFile,$RemoteArchive)

$existingData = Invoke-AdbText @('shell','run-as',$Package,'sh','-c',"if [ -d '$DbRelative' ] && find '$DbRelative' -type f | grep -q .; then echo NONEMPTY; fi")
if ($existingData -match 'NONEMPTY') {
    throw 'The new V15 app already has IndexedDB files. Restore was stopped to avoid overwriting them; the backup remains on this computer.'
}

$restoreCommand = "tar -xf '$RemoteArchive' -C /data/user/0/$Package && test -d '$DbRelative' && find '$DbRelative' -type f | grep -q ."
Invoke-Adb @('shell','run-as',$Package,'sh','-c',$restoreCommand)

# The debug migration APK and release APK must use the same persistent
# certificate. Android will reject the update if their signatures differ.
Invoke-Adb @('install','-r',$ReleaseApk)
$version = Invoke-AdbText @('shell','dumpsys','package',$Package)
if ($version -notmatch 'versionCode=15') {
    throw 'The installed package is not version 15. The backup is still available on this computer.'
}
Invoke-Adb @('shell','am','start','-n',$Activity)

Write-Host ''
Write-Host 'V15 migration completed and the release APK is installed.' -ForegroundColor Green
Write-Host 'Sign in with the same business account, then set up a new device-bound offline PIN.'
Write-Host 'The authentication session and old Android Keystore keys were intentionally not transferred.'
Write-Host 'Keep the backup file and SHA-256 sidecar until you have verified your sales, stock, journals and pending sync queue.'
