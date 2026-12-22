#!/usr/bin/env bash
# Runs inside the cloud emulator: installs the test APK, opens it and saves screenshots to shots/.
set -x
mkdir -p shots
APP=com.teachingkishan.current
shot(){ adb exec-out screencap -p > "shots/$1.png"; }
online(){ adb shell 'for i in $(seq 1 30); do ping -c1 -W2 8.8.8.8 >/dev/null 2>&1 && break; sleep 2; done'; }
online
adb install -r android/app/build/outputs/apk/debug/app-debug.apk

# 1. first open with no internet, then the connection comes back
adb shell cmd connectivity airplane-mode enable; sleep 4
adb shell am start -W -n $APP/.MainActivity; sleep 7; shot 1-no-internet
adb shell cmd connectivity airplane-mode disable; online; sleep 30; shot 2-loads-by-itself-when-internet-returns
adb shell input keyevent 111; sleep 3; shot 3-home-after-closing-popup      # Escape closes the pop-up

# 2. opened from a notification, then Back
adb shell "am start -n $APP/.MainActivity --es link '#bharti'"; sleep 6; shot 4-notification-opens-bharti
adb shell input keyevent 4; sleep 4; shot 5-back-returns-home
adb shell "am start -n $APP/.MainActivity --es link '#mcq'"; sleep 5
adb shell input swipe 500 1500 500 900 300; sleep 3; shot 6-mcq-tab
adb shell dumpsys activity activities | grep -E "topResumedActivity" > shots/state.txt
adb shell dumpsys package com.google.android.webview | grep -m1 versionName >> shots/state.txt

# 3. closed, opened again with no internet: the saved copy should show
adb shell am force-stop $APP; adb shell cmd connectivity airplane-mode enable; sleep 4
adb shell am start -W -n $APP/.MainActivity; sleep 14; shot 7-opens-without-internet-from-saved-copy
adb shell cmd connectivity airplane-mode disable; online

# 3b. ads connection: Google's own test page inside the app's WebView (test builds only)
adb shell am force-stop $APP
adb shell "am start -W -n $APP/.MainActivity --es testUrl 'https://google.github.io/webview-ads/test/'"; sleep 20; shot 7b-ads-connection-test-page

# 4. dark mode
adb shell am force-stop $APP; adb shell cmd uimode night yes; sleep 2
adb shell am start -W -n $APP/.MainActivity; sleep 18; shot 8-dark-mode-with-bottom-banner
adb shell "am start -n $APP/.MainActivity --es link '#ca'"; sleep 5; adb shell input swipe 500 1600 500 600 400; sleep 3; shot 9-reading-with-bottom-banner
adb logcat -d -s AndroidRuntime:E | tail -n 60 > shots/crash-log.txt
ls -la shots
