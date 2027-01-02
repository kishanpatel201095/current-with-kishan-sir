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
for size in "1600x2560 320" "1080x2340 420"; do set -- $size; n=${1%x*}
adb shell am force-stop $APP; adb shell wm size $1; adb shell wm density $2; sleep 6; tap '^Wait' 540 1320; start; sleep 16; adb shell am broadcast -a android.intent.action.CLOSE_SYSTEM_DIALOGS
go '#pdf' 24; shot $n-2-open; act
W=$((n/2)); for k in 1 2 3 4 5 6; do adb shell input swipe $W 1500 $W 1100 700; sleep 2.5
for q in a b c d e; do adb exec-out screencap -p > shots/f-$n-$k$q.png; done; done
adb shell input swipe $W 1600 $W 300 120; sleep 4; shot $n-3-fling
adb shell input keyevent 4; sleep 2; done
adb shell am force-stop $APP; start; sleep 12; go '#pdf' 24; shot 4-open; tap 'ડાઉનલોડ' 900 200; sleep 1; shot 4-download; adb shell ls -l /sdcard/Download >> shots/log.txt
adb logcat -d -s AndroidRuntime:E | tail -n 60 > shots/crash-log.txt
rm -f shots/u.xml; ls -la shots; cat shots/log.txt
# 5
