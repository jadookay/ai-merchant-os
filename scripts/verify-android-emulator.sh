#!/usr/bin/env bash
set -euo pipefail
APK=android/app/build/outputs/apk/debug/app-debug.apk
PACKAGE=rw.jadookay.aibos.preview.recoverytest.v6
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
if adb shell pm list packages | grep -q 'rw.jadookay.aibos.preview.recoverytest.v6'; then
  adb shell pm uninstall "$PACKAGE"
fi
adb install "$APK"
adb shell pm path "$PACKAGE" | grep -q 'base.apk'
adb shell dumpsys package "$PACKAGE" | grep -q 'versionCode=6'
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
grep -Eq 'DOM_ENTRY_SURFACE_VISIBLE_EARLY=true|DOM_ENTRY_SURFACE_VISIBLE=true' android-startup-log.txt
grep -Eq 'WEBVIEW_FIRST_PAINT_MS=[0-9]+' android-startup-log.txt
grep -q 'NATIVE_DOCUMENT_BRIDGE_READY=true' android-startup-log.txt
! grep -q 'STARTUP_TIMEOUT' android-startup-log.txt
