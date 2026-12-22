param(
    [Parameter(Mandatory=$true)]
    [ValidateSet('Backup','Restore')]
    [string]$Mode,

    [string]$BackupFile = (Join-Path (Get-Location) 'AIBOSX-V14-IndexedDB-Backup.aibosx'),
    [string]$DebugApk,
    [string]$ReleaseApk,
    [switch]$CryptoSelfTest
)

$ErrorActionPreference = 'Stop'
# Only WebView IndexedDB is copied. SharedPreferences and Android Keystore material are intentionally excluded.
$Package = 'rw.jadookay.aibos.preview.offlinerestore.testv14'
$Activity = "$Package/rw.jadookay.aibos.MainActivity"
$DbRelative = 'app_webview/Default/IndexedDB'
$ArchiveName = 'aibosx-v14-indexeddb.tar'
$InternalArchive = "files/$ArchiveName"
$RemoteArchive = "/sdcard/Android/data/$Package/files/$ArchiveName"


$BackupMagic = 'AIBOSX-V14-INDEXEDDB-BACKUP-V1'

function Get-BackupPassphrase {
    $secure = Read-Host 'Enter a backup passphrase (12+ characters)' -AsSecureString
    $pointer = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure)
    try {
        $plain = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($pointer)
    } finally {
        [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($pointer)
    }
    if ($plain.Length -lt 12) { throw 'The backup passphrase must contain at least 12 characters.' }
    return $plain
}

function Get-BackupKeys {
    param([string]$Passphrase,[byte[]]$Salt)
    $passwordBytes = [Text.Encoding]::UTF8.GetBytes($Passphrase)
    $kdf = [Security.Cryptography.Rfc2898DeriveBytes]::new($passwordBytes,$Salt,310000,[Security.Cryptography.HashAlgorithmName]::SHA256)
    try {
        $material = $kdf.GetBytes(64)
        $encryptionKey = New-Object byte[] 32
        $macKey = New-Object byte[] 32
        [Array]::Copy($material,0,$encryptionKey,0,32)
        [Array]::Copy($material,32,$macKey,0,32)
        return @{ EncryptionKey=$encryptionKey; MacKey=$macKey }
    } finally {
        $kdf.Dispose()
        [Array]::Clear($passwordBytes,0,$passwordBytes.Length)
    }
}

function Protect-BackupFile {
    param([string]$InputPath,[string]$OutputPath,[string]$Passphrase)
    $salt = New-Object byte[] 16
    $iv = New-Object byte[] 16
    $rng = [Security.Cryptography.RandomNumberGenerator]::Create()
    $rng.GetBytes($salt); $rng.GetBytes($iv); $rng.Dispose()
    $keys = Get-BackupKeys -Passphrase $Passphrase -Salt $salt
    $aes = [Security.Cryptography.Aes]::Create()
    try {
        $aes.Mode = [Security.Cryptography.CipherMode]::CBC
        $aes.Padding = [Security.Cryptography.PaddingMode]::PKCS7
        $aes.Key = $keys.EncryptionKey
        $aes.IV = $iv
        $plain = [IO.File]::ReadAllBytes($InputPath)
        $encryptor = $aes.CreateEncryptor()
        try { $cipher = $encryptor.TransformFinalBlock($plain,0,$plain.Length) } finally { $encryptor.Dispose() }
        $header = [Text.Encoding]::ASCII.GetBytes($BackupMagic)
        $payload = New-Object byte[] ($header.Length+$salt.Length+$iv.Length+$cipher.Length)
        [Array]::Copy($header,0,$payload,0,$header.Length)
        [Array]::Copy($salt,0,$payload,$header.Length,$salt.Length)
        [Array]::Copy($iv,0,$payload,$header.Length+$salt.Length,$iv.Length)
        [Array]::Copy($cipher,0,$payload,$header.Length+$salt.Length+$iv.Length,$cipher.Length)
        $hmac = [Security.Cryptography.HMACSHA256]::new($keys.MacKey)
        try { $tag=$hmac.ComputeHash($payload) } finally { $hmac.Dispose() }
        $output = New-Object byte[] ($payload.Length+$tag.Length)
        [Array]::Copy($payload,0,$output,0,$payload.Length)
        [Array]::Copy($tag,0,$output,$payload.Length,$tag.Length)
        [IO.File]::WriteAllBytes($OutputPath,$output)
        [Array]::Clear($plain,0,$plain.Length)
    } finally {
        $aes.Dispose()
        [Array]::Clear($keys.EncryptionKey,0,$keys.EncryptionKey.Length)
        [Array]::Clear($keys.MacKey,0,$keys.MacKey.Length)
    }
}

function Unprotect-BackupFile {
    param([string]$InputPath,[string]$OutputPath,[string]$Passphrase)
    $all = [IO.File]::ReadAllBytes($InputPath)
    $header = [Text.Encoding]::ASCII.GetBytes($BackupMagic)
    $prefixLength = $header.Length+16+16
    if ($all.Length -lt ($prefixLength+16+32)) { throw 'The encrypted backup is incomplete.' }
    for ($i=0; $i -lt $header.Length; $i++) { if ($all[$i] -ne $header[$i]) { throw 'This is not an AIBOSX V14 migration backup.' } }
    $salt = New-Object byte[] 16
    $iv = New-Object byte[] 16
    [Array]::Copy($all,$header.Length,$salt,0,16)
    [Array]::Copy($all,$header.Length+16,$iv,0,16)
    $cipherLength = $all.Length-$prefixLength-32
    if ($cipherLength -le 0 -or ($cipherLength % 16) -ne 0) { throw 'The encrypted backup payload is invalid.' }
    $cipher = New-Object byte[] $cipherLength
    [Array]::Copy($all,$prefixLength,$cipher,0,$cipherLength)
    $authenticated = New-Object byte[] ($all.Length-32)
    [Array]::Copy($all,0,$authenticated,0,$authenticated.Length)
    $storedTag = New-Object byte[] 32
    [Array]::Copy($all,$all.Length-32,$storedTag,0,32)
    $keys = Get-BackupKeys -Passphrase $Passphrase -Salt $salt
    $aes = [Security.Cryptography.Aes]::Create()
    try {
        $hmac = [Security.Cryptography.HMACSHA256]::new($keys.MacKey)
        try { $computedTag=$hmac.ComputeHash($authenticated) } finally { $hmac.Dispose() }
        $difference = 0
        for ($i=0; $i -lt 32; $i++) { $difference = $difference -bor ($computedTag[$i] -bxor $storedTag[$i]) }
        if ($difference -ne 0) { throw 'Backup passphrase is incorrect or the file has been changed.' }
        $aes.Mode = [Security.Cryptography.CipherMode]::CBC
        $aes.Padding = [Security.Cryptography.PaddingMode]::PKCS7
        $aes.Key = $keys.EncryptionKey
        $aes.IV = $iv
        $decryptor = $aes.CreateDecryptor()
        try { $plain=$decryptor.TransformFinalBlock($cipher,0,$cipher.Length) } finally { $decryptor.Dispose() }
        [IO.File]::WriteAllBytes($OutputPath,$plain)
        [Array]::Clear($plain,0,$plain.Length)
    } finally {
        $aes.Dispose()
        [Array]::Clear($keys.EncryptionKey,0,$keys.EncryptionKey.Length)
        [Array]::Clear($keys.MacKey,0,$keys.MacKey.Length)
    }
}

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

function Receive-AdbBinary {
    param([string]$RemoteCommand,[string]$OutputPath)
    $psi = New-Object System.Diagnostics.ProcessStartInfo
    $psi.FileName = 'adb'
    $psi.Arguments = $RemoteCommand
    $psi.UseShellExecute = $false
    $psi.RedirectStandardOutput = $true
    $psi.RedirectStandardError = $true
    $process = [System.Diagnostics.Process]::Start($psi)
    $stream = [IO.File]::Create($OutputPath)
    try { $process.StandardOutput.BaseStream.CopyTo($stream) } finally { $stream.Dispose() }
    $stderr = $process.StandardError.ReadToEnd()
    $process.WaitForExit()
    if ($process.ExitCode -ne 0) { throw "ADB binary export failed: $stderr" }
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

function Get-AndroidMigrationTools {
    $sdk = $env:ANDROID_HOME
    if ([string]::IsNullOrWhiteSpace($sdk)) { $sdk = $env:ANDROID_SDK_ROOT }
    if ([string]::IsNullOrWhiteSpace($sdk)) { $sdk = Join-Path $env:LOCALAPPDATA 'Android\Sdk' }
    $buildToolsRoot = Join-Path $sdk 'build-tools'
    if (!(Test-Path $buildToolsRoot)) { throw 'Android SDK build-tools were not found. Install Android SDK build-tools before migration; V14 has not been uninstalled.' }
    $buildTools = @(Get-ChildItem $buildToolsRoot -Directory | Sort-Object Name -Descending)
    foreach ($directory in $buildTools) {
        $signer = Join-Path $directory.FullName 'apksigner.bat'
        if (!(Test-Path $signer)) { $signer = Join-Path $directory.FullName 'apksigner' }
        $aapt = Join-Path $directory.FullName 'aapt.exe'
        if ((Test-Path $signer) -and (Test-Path $aapt)) { return @{ Signer=$signer; Aapt=$aapt } }
    }
    throw 'Android apksigner/aapt tools were not found. Install Android SDK build-tools; V14 has not been uninstalled.'
}

function Assert-MigrationApk {
    param([string]$Path,[string]$Signer,[string]$Aapt)
    if (!(Test-Path $Path)) { throw "Migration APK not found: $Path" }
    $badging = & $Aapt dump badging $Path
    if ($LASTEXITCODE -ne 0) { throw "Could not inspect APK manifest: $Path" }
    $packageLine = $badging | Where-Object { $_ -match "^package:" } | Select-Object -First 1
    if ($packageLine -notmatch "name='([^']+)' versionCode='([^']+)'") { throw "Could not read package identity from APK: $Path" }
    if ($Matches[1] -ne $Package -or $Matches[2] -ne '15') { throw "APK must use package $Package and versionCode 15: $Path" }
    $signature = & $Signer verify --verbose --print-certs $Path 2>&1
    if ($LASTEXITCODE -ne 0) { throw "APK signature verification failed: $Path" }
    $signatureText = $signature -join "`n"
    if ($signatureText -notmatch 'Signer #1 certificate SHA-256 digest: ([0-9a-fA-F]+)') { throw "Could not read APK signing certificate: $Path" }
    $fingerprint = $Matches[1].ToLowerInvariant()
    if ($fingerprint -ne '1e72bf603638296b1d527dc1e7045cadfa314fb04075d2ec6f052388c4a8932b') {
        throw "APK signing certificate does not match the persistent V15 migration key: $Path"
    }
    Write-Host "Verified V15 package, version and signing certificate: $Path"
}

if ($CryptoSelfTest) {
    $plainPath = [IO.Path]::GetTempFileName()
    $encryptedPath = [IO.Path]::GetTempFileName()
    $restoredPath = [IO.Path]::GetTempFileName()
    try {
        [IO.File]::WriteAllText($plainPath,'AIBOSX migration encryption self-test')
        Protect-BackupFile -InputPath $plainPath -OutputPath $encryptedPath -Passphrase 'AIBOSX-Test-Passphrase-2026'
        Unprotect-BackupFile -InputPath $encryptedPath -OutputPath $restoredPath -Passphrase 'AIBOSX-Test-Passphrase-2026'
        $expected = (Get-FileHash -Algorithm SHA256 -Path $plainPath).Hash
        $actual = (Get-FileHash -Algorithm SHA256 -Path $restoredPath).Hash
        if ($expected -ne $actual) { throw 'Migration backup encryption round-trip failed.' }
        $wrongPasswordRejected = $false
        try {
            Unprotect-BackupFile -InputPath $encryptedPath -OutputPath $restoredPath -Passphrase 'incorrect-test-passphrase'
        } catch {
            $wrongPasswordRejected = $true
        }
        if (-not $wrongPasswordRejected) { throw 'Migration backup accepted an incorrect passphrase.' }
        Write-Host 'MIGRATION_BACKUP_CRYPTO_SELF_TEST=PASS'
    } finally {
        foreach ($path in @($plainPath,$encryptedPath,$restoredPath)) {
            if (Test-Path $path) { Remove-Item $path -Force }
        }
    }
    exit 0
}

Assert-Device

if ($Mode -eq 'Backup') {
    $installed = Invoke-AdbText @('shell','pm','path',$Package)
    if ($installed -notmatch 'package:') {
        throw 'The V14 app is not installed. No backup was attempted.'
    }

    Invoke-Adb @('shell','am','force-stop',$Package)
    Assert-RunAs
    $dbCheck = & adb shell run-as $Package test -d $DbRelative
    if ($LASTEXITCODE -ne 0) {
        throw 'The V14 IndexedDB directory was not found. No app data was changed.'
    }

    Invoke-Adb @('shell','run-as',$Package,'mkdir','-p','files')
    Invoke-Adb @('shell','run-as',$Package,'tar','-cf',$InternalArchive,'-C',"/data/user/0/$Package",$DbRelative)
    $parent = Split-Path -Parent $BackupFile
    if ($parent -and !(Test-Path $parent)) { New-Item -ItemType Directory -Path $parent -Force | Out-Null }
    $rawTar = [IO.Path]::GetTempFileName()
    Remove-Item $rawTar -Force
    try {
        Receive-AdbBinary -RemoteCommand "exec-out run-as $Package cat $InternalArchive" -OutputPath $rawTar
        $passphrase = Get-BackupPassphrase
        Protect-BackupFile -InputPath $rawTar -OutputPath $BackupFile -Passphrase $passphrase
    } finally {
        if (Test-Path $rawTar) { Remove-Item $rawTar -Force }
        try { Invoke-Adb @('shell','run-as',$Package,'rm','-f',$InternalArchive) } catch {}
    }

    if (!(Test-Path $BackupFile) -or (Get-Item $BackupFile).Length -lt 256) {
        throw 'The backup file is missing or unexpectedly small. Keep V14 installed and retry.'
    }
    $hash = (Get-FileHash -Algorithm SHA256 -Path $BackupFile).Hash.ToLowerInvariant()
    Set-Content -Path ($BackupFile + '.sha256') -Value $hash -NoNewline
    Write-Host ''
    Write-Host 'V14 IndexedDB backup completed.' -ForegroundColor Green
    Write-Host "Backup: $BackupFile"
    Write-Host "SHA-256: $hash"
    Write-Host 'V14 is still installed and its app data has not been removed.'
    Write-Host 'Keep both the encrypted .aibosx file and its .sha256 file before proceeding.'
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

$rawTar = [IO.Path]::GetTempFileName()
try {
    $passphrase = Get-BackupPassphrase
    Unprotect-BackupFile -InputPath $BackupFile -OutputPath $rawTar -Passphrase $passphrase
    $tarEntries = & tar -tf $rawTar
    if ($LASTEXITCODE -ne 0 -or -not ($tarEntries -match 'app_webview/Default/IndexedDB')) {
        throw 'The decrypted backup does not contain the expected IndexedDB archive. V14 has not been uninstalled.'
    }

    # Verify both APKs before the destructive uninstall. A wrong package, version or
    # signing key must never be discovered only after the working V14 app is removed.
    $androidTools = Get-AndroidMigrationTools
    Assert-MigrationApk -Path $DebugApk -Signer $androidTools.Signer -Aapt $androidTools.Aapt
    Assert-MigrationApk -Path $ReleaseApk -Signer $androidTools.Signer -Aapt $androidTools.Aapt

    $installed = Invoke-AdbText @('shell','pm','path',$Package)
    if ($installed -match 'package:') {
        Write-Host 'The current V14 installation will be removed only after the encrypted backup has been decrypted and validated.'
        $confirmation = Read-Host 'Type UNINSTALL to continue'
        if ($confirmation -cne 'UNINSTALL') { throw 'Cancelled. V14 remains installed.' }
        Invoke-Adb @('shell','am','force-stop',$Package)
        Invoke-Adb @('uninstall',$Package)
    }

    Invoke-Adb @('install',$DebugApk)
    Assert-RunAs

    $remoteDir = "/sdcard/Android/data/$Package/files"
    Invoke-Adb @('shell','mkdir','-p',$remoteDir)
    Invoke-Adb @('push',$rawTar,$RemoteArchive)

    $existingDbCheck = & adb shell run-as $Package test -d $DbRelative
    if ($LASTEXITCODE -eq 0) {
        $existingData = Invoke-AdbText @('shell','run-as',$Package,'find',$DbRelative,'-type','f')
        if (-not [string]::IsNullOrWhiteSpace($existingData)) {
            throw 'The new V15 app already has IndexedDB files. Restore was stopped to avoid overwriting them; the backup remains on this computer.'
        }
    }

    # Android scoped storage does not grant the app UID direct read access to its external files directory.
    # Let the adb shell user read the pushed archive, then stream it into the app-private files directory.
    $copyCommand = "cat '$RemoteArchive' | run-as $Package sh -c 'cat > $InternalArchive'"
    Invoke-Adb @('shell','sh','-c',$copyCommand)
    Invoke-Adb @('shell','run-as',$Package,'tar','-xf',$InternalArchive,'-C',"/data/user/0/$Package")
    $restoredFiles = Invoke-AdbText @('shell','run-as',$Package,'find',$DbRelative,'-type','f')
    if ([string]::IsNullOrWhiteSpace($restoredFiles)) {
        throw 'IndexedDB restore produced no files. The encrypted backup remains on this computer.'
    }
    Invoke-Adb @('shell','rm','-f',$RemoteArchive)

    # The debug migration APK and release APK must use the same persistent
    # certificate. Android will reject the update if their signatures differ.
    Invoke-Adb @('install','-r',$ReleaseApk)
    $version = Invoke-AdbText @('shell','dumpsys','package',$Package)
    if ($version -notmatch 'versionCode=15') {
        throw 'The installed package is not version 15. The backup is still available on this computer.'
    }
    Invoke-Adb @('shell','am','start','-n',$Activity)
} finally {
    if (Test-Path $rawTar) { Remove-Item $rawTar -Force }
    try { Invoke-Adb @('shell','rm','-f',$RemoteArchive) } catch {}
    try { Invoke-Adb @('shell','run-as',$Package,'rm','-f',$InternalArchive) } catch {}
}

Write-Host ''
Write-Host 'V15 migration completed and the release APK is installed.' -ForegroundColor Green
Write-Host 'Sign in with the same business account, then set up a new device-bound offline PIN.'
Write-Host 'The authentication session and old Android Keystore keys were intentionally not transferred.'
Write-Host 'Keep the backup file and SHA-256 sidecar until you have verified your sales, stock, journals and pending sync queue.'
