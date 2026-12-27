#!/usr/bin/env bash
# Does a notification that arrives while the app is closed show its picture? The message is given straight to Google's library inside the app (as root), nothing goes through Firebase.
set -x
mkdir -p shots
APP=com.teachingkishan.current.test
R=$APP/com.google.firebase.iid.FirebaseInstanceIdReceiver
shot(){ adb exec-out screencap -p > "shots/$1.png"; }
adb shell 'for i in $(seq 1 30); do ping -c1 -W2 8.8.8.8 >/dev/null 2>&1 && break; sleep 2; done'
adb install -r android/app/build/outputs/apk/debug/app-debug.apk
adb shell pm grant $APP android.permission.POST_NOTIFICATIONS
adb root; sleep 5; adb wait-for-device
adb shell am start -W -n $APP/com.teachingkishan.current.MainActivity; sleep 20
adb shell input keyevent 3; sleep 4
try(){ # name, speed, picture
  adb shell cmd statusbar collapse; adb shell service call notification 1 >/dev/null; adb emu network speed $2; adb emu network delay $4; adb logcat -c; T=$(date +%s)
  adb shell "am broadcast -f 0x10000000 -a com.google.android.c2dm.intent.RECEIVE -n $R --es from /topics/test --es google.message_id m$T --es gcm.n.e 1 --es gcm.n.title 'ચકાસણી $1' --es gcm.n.body '17 પ્રશ્નો, આશરે 13 મિનિટ.' --es gcm.n.image '$3' --es gcm.n.tag t$T --es link '#daytest'"
  sleep 16
  adb logcat -d | grep -i "firebasemessaging\|Failed to download\|image" | tail -n 12 > "shots/log-$1.txt"
  adb shell dumpsys notification --noredact | grep -i "pkg=$APP\|android.title=\|android.template\|android.picture\|android.largeIcon" | head -20 >> "shots/log-$1.txt"
  adb shell cmd statusbar expand-notifications; sleep 3; shot "$1"
}
U=https://current.teachingkishan.com/n/2026-12-27-e.jpg
try fast full $U none
try 3g umts $U umts
try edge edge $U edge
try gsm gsm $U gprs
adb emu network speed full; adb emu network delay none
ls -la shots; head -40 shots/*.txt
