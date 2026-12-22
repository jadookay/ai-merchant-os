# AIBOSX V14 to V15 signing-key migration

## Why this migration is required

The installed V14 APK uses application ID `rw.jadookay.aibos` and was signed with a GitHub-runner-generated Android Debug key. Its private key was not retained in the original build artifact, repository, or available Library files. The recovered `aibosx-upload.jks` is a different key; its certificate fingerprint does not match V14, and its password has not been recovered. The V14 public certificate is:

`8C:DD:83:F8:23:6B:BA:2A:FF:67:64:33:E0:1D:C3:58:4A:D9:5A:FE:CD:13:02:B6:86:DC:63:7E:6B:DD:79:58`

A public certificate cannot be used to recreate its private key. Android will reject an APK signed with a different key as an in-place update, even when the package ID is unchanged.

A new persistent upload key has been generated for V15. It is not committed to this repository. Its certificate SHA-256 is:

`1E:72:BF:60:36:38:29:6B:1D:52:7D:C1:E7:04:5C:AD:FA:31:4F:B0:40:75:D2:EC:6F:05:23:88:C4:A8:93:2B`

Future V15+ releases must use this same key.

## Configure GitHub Actions signing secrets

Download the generated `aibosx-upload.jks` keystore from the secure handoff provided to the repository owner. Do not commit it or upload it into the source tree.

In GitHub, open **Settings → Secrets and variables → Actions → New repository secret** and add:

| Secret | Value |
|---|---|
| `AIBOS_UPLOAD_KEYSTORE_BASE64` | Base64 of the downloaded JKS file |
| `AIBOS_UPLOAD_STORE_PASSWORD` | Store password supplied with the keystore |
| `AIBOS_UPLOAD_KEY_ALIAS` | `aibosx-upload` |
| `AIBOS_UPLOAD_KEY_PASSWORD` | Same password supplied with the keystore |

On Windows PowerShell, generate the Base64 value without changing the keystore:

```powershell
[Convert]::ToBase64String([IO.File]::ReadAllBytes("$HOME\Downloads\aibosx-upload.jks"))
```

Paste the resulting single-line value into `AIBOS_UPLOAD_KEYSTORE_BASE64`. Keep the password out of repository files and commit history.

After the four secrets are saved, run **Actions → Build AIBOSX V15 offline migration APK → Run workflow**. The workflow will create:
- a V15 debug migration APK signed with the persistent key (needed only for the local-data restore bridge);
- a V15 release APK signed with the same key (the final non-debuggable app).

The workflow verifies the signing certificate fingerprint on both APKs.

## Preserve V14 local data before uninstalling

**Do not uninstall V14 until a backup file and its SHA-256 sidecar have been created and checked.**

The original V14 app does not contain the new in-app migration exporter. The PowerShell helper therefore uses Android Debug Bridge to copy only the app's WebView IndexedDB directory. V14 was built as a debug APK; the script checks that `run-as` is available and stops without uninstalling if it is not.

1. Install Android Platform Tools and enable USB debugging on the phone.
2. Connect the phone and accept its USB debugging prompt.
3. From the repository folder, run:

```powershell
Set-ExecutionPolicy -Scope Process Bypass
.\scripts\migrate-v14-v15.ps1 -Mode Backup -BackupFile "$HOME\Desktop\AIBOSX-V14-IndexedDB-Backup.aibosx"
```

4. Confirm that both the encrypted `.aibosx` backup and `.aibosx.sha256` file exist. Keep them on the PC and preferably copy them to a second safe location. The archive is encrypted with a passphrase you choose when the script runs; enter the same passphrase during restore. The restore script decrypts and validates the archive before it asks to uninstall V14.
5. Download and extract both V15 workflow artifacts. The APK files must be from the same workflow run and both must have the new persistent certificate.
6. Run the restore step, supplying the actual extracted APK paths:

```powershell
.\scripts\migrate-v14-v15.ps1 -Mode Restore `
  -BackupFile "$HOME\Desktop\AIBOSX-V14-IndexedDB-Backup.aibosx" `
  -DebugApk "$HOME\Downloads\app-debug.apk" `
  -ReleaseApk "$HOME\Downloads\app-release.apk"
```

The script verifies the backup checksum, asks for the literal confirmation `UNINSTALL`, then removes V14, installs the persistent-signed V15 debug bridge, restores IndexedDB, and upgrades to the persistent-signed V15 release APK. If the two V15 APK signatures do not match, Android rejects the upgrade and the script stops; the PC backup remains available.

## After migration

- Sign in online with the same AIBOSX business account.
- Set up a new four-digit device-bound offline PIN. Authentication tokens and Android Keystore keys are intentionally not copied.
- Verify sales, stock, customers, journals, accounting records and the pending sync queue before deleting the backup.
- Keep the V15 release keystore safe. Loss of this new key would require another migration.

The in-app encrypted device backup/restore added to V15 is intended for later device migrations. The ADB procedure above is specifically for the first V14-to-V15 signing transition.
