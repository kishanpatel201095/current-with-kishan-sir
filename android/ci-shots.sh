#!/usr/bin/env bash
# Runs inside the cloud emulator: installs the test APK, tries "watch one ad, then 3 hours without ads" with Google's test ads,
# and saves screenshots to shots/.
set -x
mkdir -p shots
APP=com.teachingkishan.current.test
ACT=$APP/com.teachingkishan.current.MainActivity
shot(){ adb exec-out screencap -p > "shots/$1.png"; }
online(){ adb shell 'for i in $(seq 1 30); do ping -c1 -W2 8.8.8.8 >/dev/null 2>&1 && break; sleep 2; done'; }
dump(){ adb shell uiautomator dump /sdcard/u.xml >/dev/null 2>&1; adb exec-out cat /sdcard/u.xml > shots/u.xml; }
# tap the first element whose text or description matches; prints what was found
tap(){ dump; python3 - "$1" > /tmp/xy <<'P'
import re,sys
t=open('shots/u.xml',encoding='utf-8',errors='replace').read()
for n in re.findall(r'<node[^>]*>',t):
    s=' '.join(re.findall(r'(?:text|content-desc|resource-id)="([^"]*)"',n))
    b=re.search(r'bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"',n)
    if b and re.search(sys.argv[1],s,re.I):
        a=list(map(int,b.groups()))
        if a[2]>a[0] and a[3]>a[1]: print((a[0]+a[2])//2,(a[1]+a[3])//2); break
P
  if [ -s /tmp/xy ]; then echo "TAP $1 $(cat /tmp/xy)" | tee -a shots/log.txt; adb shell input tap $(cat /tmp/xy); return 0; fi
  # the page's pop-ups are not always in the dump: then tap the place given as 2nd and 3rd argument
  if [ -n "${2:-}" ]; then echo "TAP $1 at $2 $3" | tee -a shots/log.txt; adb shell input tap "$2" "$3"; return 0; fi
  echo "NOT FOUND $1" | tee -a shots/log.txt; cp shots/u.xml "shots/miss-$(date +%s).xml"; return 1; }
prefs(){ echo "$1: $(adb shell run-as $APP cat shared_prefs/ads.xml 2>&1 | tr -d '\n')" >> shots/log.txt; }
act(){ adb shell dumpsys activity activities | grep -m1 topResumedActivity >> shots/log.txt; }
start(){ adb shell am start -W -n $ACT; }
bottom(){ for i in 1 2 3 4; do adb shell input swipe 540 1500 540 500 250; sleep 1; done; }

online
adb install -r android/app/build/outputs/apk/debug/app-debug.apk
adb shell pm grant $APP android.permission.POST_NOTIFICATIONS
go(){ adb shell "am start -n $ACT --es link '$1'"; sleep "$2"; }
icon(){ adb shell am start -a android.intent.action.MAIN -c android.intent.category.LAUNCHER -n $ACT; }
adb shell settings put global hide_error_dialogs 1
net(){ adb shell svc wifi $1; adb shell svc data $1; }
W(){ tap '^Wait' || true; sleep 2; }
net disable; sleep 3; adb shell am force-stop $APP; start; sleep 6; W; shot 1-no-ad; sleep 3; shot 1b-no-ad
tap 'બંધારણ' 540 2150; sleep 6; shot 2-tap-play-store; act; adb shell input keyevent 4; sleep 2
net enable; sleep 150; W; shot 3-ad-came; sleep 60; shot 3b
adb shell am force-stop $APP; adb shell run-as $APP rm -f shared_prefs/house.xml
go '#house' 30; W; net disable; adb shell am force-stop $APP; start; sleep 12; W; shot 4-changed-online; tap 'બંધારણ' 540 2150; sleep 5; act
net enable; sleep 5; adb shell am force-stop $APP; start; sleep 20; W; shot 5-normal-start
adb shell cmd uimode night yes; sleep 4; shot 6-dark
adb logcat -d -s AndroidRuntime:E | tail -n 60 > shots/crash-log.txt
rm -f shots/u.xml; ls -la shots; cat shots/log.txt
# 5
