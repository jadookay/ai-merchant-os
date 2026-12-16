#!/usr/bin/env bash
set -euo pipefail
APK=android/app/build/outputs/apk/debug/app-debug.apk
PACKAGE=rw.jadookay.aibos.preview.offlinerestore.testv15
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
AIRPLANE=$(adb shell settings get global airplane_mode_on | tr -d '\\r')
test "$AIRPLANE" = "1"
adb logcat -c
adb shell am force-stop "$PACKAGE"
adb shell am start -W -n "$PACKAGE/rw.jadookay.aibos.MainActivity"
sleep 12
adb logcat -d -v threadtime > android-offline-logcat.txt
grep 'AIBOSX_STARTUP' android-offline-logcat.txt > android-offline-startup-log.txt || true
adb shell dumpsys activity activities > android-offline-activity-state.txt
adb exec-out screencap -p > aibosx-android-offline-startup.png
grep -q 'NATIVE_FIRST_PAINT_REVEALED=true' android-offline-startup-log.txt
 grep -Eq 'DOM_ENTRY_SURFACE_VISIBLE_EARLY=true|DOM_ENTRY_SURFACE_VISIBLE=true' android-offline-startup-log.txt
# Confirm the fresh app process explicitly reads airplane mode as offline.
grep -q 'NATIVE_VALIDATED_NETWORK=false' android-offline-startup-log.txt
! grep -q 'NATIVE_VALIDATED_NETWORK=true' android-offline-startup-log.txt
# Confirm Android's airplane-mode setting remains enabled during the cold launch.
test "$(adb shell settings get global airplane_mode_on | tr -d '\\r')" = "1"
! grep -q 'STARTUP_TIMEOUT' android-offline-startup-log.txt
! grep -q 'MAIN_FRAME_ERROR' android-offline-startup-log.txt
echo "AIRPLANE_MODE_COLD_RESTART_ENTRY_SURFACE_VISIBLE=true"
# Restore the emulator network state for subsequent jobs and diagnostics.
adb shell cmd connectivity airplane-mode disable\nadb shell svc wifi enable || true
