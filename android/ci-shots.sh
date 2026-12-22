#!/usr/bin/env bash
# Runs inside the cloud emulator: installs the test APK, opens it and saves screenshots to shots/.
set -x
mkdir -p shots
APP=com.teachingkishan.current
shot(){ adb exec-out screencap -p > "shots/$1.png"; }
adb install -r android/app/build/outputs/apk/debug/app-debug.apk
adb shell am start -W -n $APP/.MainActivity
sleep 5;  shot 1-opening
sleep 25; shot 2-after-load
adb shell input keyevent 111; sleep 3; shot 3-home            # Escape closes the pop-up
adb shell am start -n $APP/.MainActivity --es link "#bharti"; sleep 6; shot 4-notification-link-bharti
adb shell input keyevent 4; sleep 4; shot 5-after-back          # Back should return to home
adb shell am start -n $APP/.MainActivity --es link "#mcq"; sleep 5
adb shell input swipe 500 1500 500 700 300; sleep 3; shot 6-mcq-scrolled
adb shell dumpsys activity activities | grep -E "topResumedActivity|mResumedActivity" > shots/state.txt
adb shell dumpsys package com.google.android.webview | grep -m1 versionName >> shots/state.txt
adb shell am force-stop $APP; adb shell cmd uimode night yes; sleep 2
adb shell am start -W -n $APP/.MainActivity; sleep 22; adb shell input keyevent 111; sleep 3; shot 7-dark-home
adb logcat -d -s AndroidRuntime:E | tail -n 60 > shots/crash-log.txt
ls -la shots
