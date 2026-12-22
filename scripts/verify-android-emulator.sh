#!/usr/bin/env bash
set -euo pipefail
APK=android/app/build/outputs/apk/debug/app-debug.apk
PACKAGE=rw.jadookay.aibos.preview.offlinerestore.testv14
adb start-server
adb wait-for-device
READY=0
for attempt in $(seq 1 90); do
  BOOT=$(adb shell getprop sys.boot_completed 2>/dev/null | tr -d '\r' || true)
  if [[ "$BOOT" == "1" ]] && adb shell cmd package list packages >/dev/null 2>&1; then READY=1; break; fi
  echo "Android not ready (attempt $attempt/90; boot=$BOOT)"
  adb reconnect || true
  sleep 5
done
if [[ "$READY" -ne 1 ]]; then adb logcat -d -v threadtime > android-full-logcat.txt 2>&1 || true; exit 1; fi
adb logcat -c
# Confirm no earlier test package is being silently upgraded/replaced.
adb install "$APK"
adb shell pm path "$PACKAGE" | grep -q 'base.apk'
adb shell dumpsys package "$PACKAGE" | grep -q 'versionCode=15'
adb shell am force-stop "$PACKAGE"
adb shell am start -W -n "$PACKAGE/rw.jadookay.aibos.MainActivity"
sleep 25
adb logcat -d -v threadtime > android-full-logcat.txt
grep 'AIBOSX_STARTUP' android-full-logcat.txt > android-startup-log.txt || true
adb shell dumpsys activity activities > android-activity-state.txt
adb shell pidof "$PACKAGE" > android-app-pid.txt || true
adb exec-out screencap -p > aibosx-android-startup.png
cat android-startup-log.txt
test -s android-startup-log.txt || { grep -Ei 'FATAL EXCEPTION|AndroidRuntime|chromium|WebView|denied|crash|exception|AIBOSX' android-full-logcat.txt | tail -n 160 || true; exit 1; }
grep -q 'NATIVE_FIRST_PAINT_REVEALED=true' android-startup-log.txt
grep -q 'NATIVE_FIRST_PAINT_REVEALED=true' android-startup-log.txt
grep -Eq 'DOM_ENTRY_SURFACE_VISIBLE_EARLY=true|DOM_ENTRY_SURFACE_VISIBLE=true' android-startup-log.txt
grep -Eq 'WEBVIEW_FIRST_PAINT_MS=[0-9]+' android-startup-log.txt
grep -q 'NATIVE_DOCUMENT_BRIDGE_READY=true' android-startup-log.txt
grep -q 'NATIVE_OFFLINE_PIN_BRIDGE_READY=true' android-startup-log.txt
! grep -q 'STARTUP_TIMEOUT' android-startup-log.txt

# Verify the bundled sign-in shell survives a genuine Android airplane-mode
# cold restart. This does not claim an authenticated merchant workspace was
# restored; that requires a provisioned test account and cached business data.
adb shell svc wifi disable || true
adb shell cmd connectivity airplane-mode enable
sleep 3
AIRPLANE=$(adb shell settings get global airplane_mode_on | tr -d '\r')
test "$AIRPLANE" = "1"
adb logcat -c
adb shell am force-stop "$PACKAGE"
adb shell am start -W -n "$PACKAGE/rw.jadookay.aibos.MainActivity"
sleep 12
OFFLINE_LAUNCH_OK=0
for attempt in 1 2 3; do
  adb logcat -c
  adb shell am force-stop "$PACKAGE"
  adb shell am start -W -n "$PACKAGE/rw.jadookay.aibos.MainActivity"
  sleep 8
  adb logcat -d -v threadtime > android-offline-logcat.txt
  grep 'AIBOSX_STARTUP' android-offline-logcat.txt > android-offline-startup-log.txt || true
  adb shell dumpsys activity activities > android-offline-activity-state.txt
  adb shell pidof "$PACKAGE" > android-offline-app-pid.txt || true
  if [[ -s android-offline-app-pid.txt ]] \
      && grep -q 'NATIVE_FIRST_PAINT_REVEALED=true' android-offline-startup-log.txt \
      && grep -Eq 'DOM_ENTRY_SURFACE_VISIBLE_EARLY=true|DOM_ENTRY_SURFACE_VISIBLE=true' android-offline-startup-log.txt; then
    OFFLINE_LAUNCH_OK=1
    break
  fi
  if grep -q "Killing .*fonts.provider.FontsProvider" android-offline-logcat.txt; then
    echo "Hosted emulator terminated the app with its Google Play fonts provider; retrying offline launch ($attempt/3)."
    sleep 3
    continue
  fi
  echo "Offline app launch did not reach the visible sign-in surface; not retrying an application-side failure."
  break
done
test "$OFFLINE_LAUNCH_OK" = "1"
adb exec-out screencap -p > aibosx-android-offline-startup.png
# Confirm the fresh app process explicitly reads airplane mode as offline.
grep -q 'NATIVE_VALIDATED_NETWORK=false' android-offline-startup-log.txt
! grep -q 'NATIVE_VALIDATED_NETWORK=true' android-offline-startup-log.txt
# Confirm Android's airplane-mode setting remains enabled during the cold launch.
test "$(adb shell settings get global airplane_mode_on | tr -d '\r')" = "1"
! grep -q 'STARTUP_TIMEOUT' android-offline-startup-log.txt
! grep -q 'MAIN_FRAME_ERROR' android-offline-startup-log.txt
echo "AIRPLANE_MODE_COLD_RESTART_ENTRY_SURFACE_VISIBLE=true"

# Reboot the Android device while airplane mode is enabled. This verifies the
# locally bundled app shell remains launchable after an OS restart. It is still
# an unauthenticated shell check; the PIN-authenticated business-session test
# requires a provisioned owner fixture and is tracked separately.
adb reboot
adb wait-for-device
BOOT=0
for attempt in $(seq 1 90); do
  READY_BOOT=$(adb shell getprop sys.boot_completed 2>/dev/null | tr -d '\\r' || true)
  if [[ "$READY_BOOT" == "1" ]]; then BOOT=1; break; fi
  sleep 5
done
test "$BOOT" = "1"
test "$(adb shell settings get global airplane_mode_on | tr -d '\\r')" = "1"
adb logcat -c
adb shell am start -W -n "$PACKAGE/rw.jadookay.aibos.MainActivity"
sleep 12
adb logcat -d -v threadtime > android-offline-reboot-logcat.txt
grep 'AIBOSX_STARTUP' android-offline-reboot-logcat.txt > android-offline-reboot-log.txt || true
grep -q 'NATIVE_FIRST_PAINT_REVEALED=true' android-offline-reboot-log.txt
grep -Eq 'DOM_ENTRY_SURFACE_VISIBLE_EARLY=true|DOM_ENTRY_SURFACE_VISIBLE=true' android-offline-reboot-log.txt
grep -q 'NATIVE_VALIDATED_NETWORK=false' android-offline-reboot-log.txt
! grep -q 'NATIVE_VALIDATED_NETWORK=true' android-offline-reboot-log.txt
! grep -q 'MAIN_FRAME_ERROR' android-offline-reboot-log.txt
echo "AIRPLANE_MODE_OS_REBOOT_ENTRY_SURFACE_VISIBLE=true"

# Structural smoke test only: copy a harmless IndexedDB marker through the
# same-package migration path. This does NOT validate semantic business-data
# backup/restore, authentication, encrypted drafts, or real merchant records.
# Auth tokens, SharedPreferences and Android Keystore material are excluded.
MIGRATION_REL="app_webview/Default/IndexedDB/aibosx_migration_test"
MIGRATION_ARCHIVE="aibosx-v15-migration-test.tar"
MIGRATION_REMOTE="/sdcard/Android/data/$PACKAGE/files/$MIGRATION_ARCHIVE"
echo "MIGRATION_STAGE_CREATE_MARKER"
timeout 45 adb shell am force-stop "$PACKAGE"
timeout 45 adb shell run-as "$PACKAGE" mkdir -p "$MIGRATION_REL" files
timeout 45 adb shell run-as "$PACKAGE" touch "$MIGRATION_REL/marker.txt"
timeout 45 adb shell run-as "$PACKAGE" tar -cf "files/$MIGRATION_ARCHIVE" -C "/data/user/0/$PACKAGE" "$MIGRATION_REL"
echo "MIGRATION_STAGE_EXPORT"
timeout 45 adb exec-out run-as "$PACKAGE" cat "files/$MIGRATION_ARCHIVE" > "$MIGRATION_ARCHIVE"
test -s "$MIGRATION_ARCHIVE"
echo "MIGRATION_STAGE_REINSTALL"
timeout 45 adb uninstall "$PACKAGE"
timeout 45 adb install "$APK"
adb shell pm path "$PACKAGE" | grep -q 'base.apk'
echo "MIGRATION_STAGE_RESTORE"
timeout 45 adb shell mkdir -p "/sdcard/Android/data/$PACKAGE/files"
timeout 45 adb push "$MIGRATION_ARCHIVE" "$MIGRATION_REMOTE"
# Ensure the destination exists inside the app-private sandbox after reinstall.
timeout 45 adb shell run-as "$PACKAGE" mkdir -p files
timeout 45 adb shell "cat '$MIGRATION_REMOTE' | run-as $PACKAGE sh -c 'cat > files/$MIGRATION_ARCHIVE'"
timeout 45 adb shell run-as "$PACKAGE" tar -xf "files/$MIGRATION_ARCHIVE" -C "/data/user/0/$PACKAGE"
timeout 45 adb shell run-as "$PACKAGE" test -f "$MIGRATION_REL/marker.txt"
timeout 45 adb shell run-as "$PACKAGE" rm -f "files/$MIGRATION_ARCHIVE"
adb shell rm -f "$MIGRATION_REMOTE"
echo "ANDROID_INDEXEDDB_MARKER_ROUNDTRIP_ONLY=true"
rm -f "$MIGRATION_ARCHIVE"

# If a persistent-signed release APK is available, verify it upgrades the
# persistent-signed debug migration APK without replacing the package data.
RELEASE_APK=android/app/build/outputs/apk/release/app-release.apk
if [[ -s "$RELEASE_APK" ]]; then
  adb install -r "$RELEASE_APK"
  adb shell dumpsys package "$PACKAGE" | grep -q 'versionCode=15'
  adb logcat -c
  adb shell am force-stop "$PACKAGE"
  adb shell am start -W -n "$PACKAGE/rw.jadookay.aibos.MainActivity"
  sleep 18
  adb logcat -d -v threadtime > android-release-upgrade-logcat.txt
  grep 'AIBOSX_STARTUP' android-release-upgrade-logcat.txt > android-release-upgrade-log.txt || true
  grep -q 'NATIVE_FIRST_PAINT_REVEALED=true' android-release-upgrade-log.txt
grep -q 'NATIVE_FIRST_PAINT_REVEALED=true' android-release-upgrade-log.txt
grep -Eq 'DOM_ENTRY_SURFACE_VISIBLE_EARLY=true|DOM_ENTRY_SURFACE_VISIBLE=true' android-release-upgrade-log.txt
  grep -q 'NATIVE_OFFLINE_PIN_BRIDGE_READY=true' android-release-upgrade-log.txt
  echo "PERSISTENT_SIGNED_RELEASE_UPGRADED_DEBUG_MIGRATION_BUILD=true"
fi

# Restore the emulator network state for subsequent jobs and diagnostics.
adb shell cmd connectivity airplane-mode disable
adb shell svc wifi enable || true
