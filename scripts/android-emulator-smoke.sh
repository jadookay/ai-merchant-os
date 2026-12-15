#!/bin/sh
# Run as one POSIX shell process. The emulator action treats its script input
# as individual commands, so the workflow invokes this file explicitly.
set -eu

LABEL="${1:?emulator label required}"
LOG="android-startup-${LABEL}.log"
SCREEN="aibosx-android-${LABEL}.png"

adb wait-for-device
adb logcat -c
adb install -r android/app/build/outputs/apk/debug/app-debug.apk
adb shell am force-stop rw.jadookay.aibos.preview
# Do not use "am start -W": WebView first-draw can exceed its wait timeout.
adb shell am start -n rw.jadookay.aibos.preview/rw.jadookay.aibos.MainActivity

for attempt in $(seq 1 30); do
  if adb shell pidof rw.jadookay.aibos.preview | tr -d '\r' | grep -q '[0-9]'; then
    break
  fi
  sleep 2
done

PID="$(adb shell pidof rw.jadookay.aibos.preview | tr -d '\r' || true)"
if [ -z "$PID" ]; then
  adb logcat -d -v threadtime > "$LOG"
  adb exec-out screencap -p > "$SCREEN" || true
  echo "::error::AIBOSX process did not remain alive after launch."
  cat "$LOG"
  exit 1
fi

if [ "$LABEL" = "low-memory" ]; then
  adb shell am send-trim-memory rw.jadookay.aibos.preview RUNNING_LOW || true
fi

for attempt in $(seq 1 45); do
  adb logcat -d -v threadtime > "$LOG"
  if grep -q 'DOM_ENTRY_SURFACE_VISIBLE=true' "$LOG"; then
    break
  fi
  if ! adb shell pidof rw.jadookay.aibos.preview | tr -d '\r' | grep -q '[0-9]'; then
    echo "::error::AIBOSX process exited while waiting for the WebView entry surface."
    break
  fi
  sleep 2
done

adb logcat -d -v threadtime > "$LOG"
adb exec-out screencap -p > "$SCREEN"
# Capture full system + WebView diagnostics for successful and failed startup checks.
adb shell dumpsys activity activities > "android-activity-${LABEL}.txt"
adb shell dumpsys webviewupdate > "android-webview-${LABEL}.txt" 2>&1 || true
adb shell dumpsys meminfo rw.jadookay.aibos.preview > "android-memory-${LABEL}.txt" 2>&1 || true
adb shell dumpsys package rw.jadookay.aibos.preview > "android-package-${LABEL}.txt" 2>&1 || true
adb shell getprop > "android-properties-${LABEL}.txt"
cat "$LOG"

if ! grep -q 'DOM_ENTRY_SURFACE_VISIBLE=true' "$LOG"; then
  echo "::error::WebView did not report a visible login, dashboard or onboarding surface."
  adb shell dumpsys webviewupdate || true
  adb shell dumpsys meminfo rw.jadookay.aibos.preview || true
  exit 1
fi

# Do not pass startup verification until the packaged Shericeri worker has
# actually registered and completed its update check in Android WebView.
for attempt in $(seq 1 15); do
  adb logcat -d -v threadtime > "$LOG"
  if grep -q '\[Shericeri SW\] registration and update succeeded' "$LOG" && grep -q '\[Shericeri auth\] bundled SDK loaded' "$LOG" && grep -q '\[Shericeri offline\] local workspace ready; durable=true' "$LOG"; then
    break
  fi
  sleep 1
done
adb logcat -d -v threadtime > "$LOG"
if ! grep -q '\[Shericeri SW\] registration and update succeeded' "$LOG"; then
  echo "::error::Shericeri service worker did not register and update successfully in Android WebView."
  grep -E 'Shericeri SW|LOCAL_ASSET_NOT_FOUND|WEB_CONSOLE' "$LOG" || true
  exit 1
fi

if ! grep -q '\[Shericeri auth\] bundled SDK loaded' "$LOG"; then
  echo "::error::Bundled Supabase SDK did not load locally in Android WebView."
  grep -E 'Shericeri auth|WEB_CONSOLE|LOCAL_ASSET_NOT_FOUND' "$LOG" || true
  exit 1
fi

if grep -q '\[Shericeri auth init\] Error' "$LOG"; then
  echo "::error::Shericeri authentication initialization failed during Android startup."
  grep '\[Shericeri auth init\]' "$LOG" || true
  exit 1
fi

if ! grep -q '\[Shericeri offline\] local workspace ready; durable=true' "$LOG"; then
  echo "::error::Durable on-device business workspace did not finish initializing."
  grep -E 'Shericeri offline|Local workspace initialization timed out|WEB_CONSOLE' "$LOG" || true
  exit 1
fi

if grep -q 'Local workspace initialization timed out' "$LOG"; then
  echo "::error::Durable local workspace initialization exceeded its startup limit."
  grep 'Local workspace initialization timed out' "$LOG" || true
  exit 1
fi

if grep -q 'LOCAL_ASSET_NOT_FOUND path=locales/' "$LOG"; then
  echo "::error::One or more bundled locale assets are missing from the APK."
  grep 'LOCAL_ASSET_NOT_FOUND path=locales/' "$LOG" || true
  exit 1
fi

if ! adb shell pidof rw.jadookay.aibos.preview | tr -d '\r' | grep -q '[0-9]'; then
  echo "::error::AIBOSX exited after rendering its entry surface."
  exit 1
fi
