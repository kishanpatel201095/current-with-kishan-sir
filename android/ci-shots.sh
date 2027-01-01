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
start; for i in 0 1 2 3 4 5 6 7 8 9; do sleep 1; shot 01-home-$i; done; sleep 6
go '#pdf' 9; tap '^વાંચો' 900 700; sleep 8; shot 04-open; act
adb shell input swipe 500 1700 500 500 200; sleep 3
adb shell '(input tap 500 1100 &); sleep 0.12; input tap 500 1100'; sleep 1; shot 05-zoom-at-once; sleep 2; shot 06-zoomed
adb shell input swipe 700 1100 300 900 300; sleep 3; shot 06b-moved
adb shell input keyevent 3; sleep 3; icon; sleep 6; shot 09-icon-again; act
adb shell input keyevent 3; sleep 2; adb shell input keyevent 187; sleep 3; adb shell input tap 540 1100; sleep 4; shot 09b-from-recents; act
adb shell input keyevent 4; sleep 3; shot 10-list-tick; act
adb shell svc wifi disable; adb shell svc data disable; sleep 6
tap 'વાંચો' 900 1054; sleep 5; shot 11-no-internet-same; act
adb shell input keyevent 4; sleep 3; adb shell input tap 927 1530; sleep 5; shot 13-no-internet-other; act
adb shell svc wifi enable; adb shell svc data enable; sleep 12; tap 'ફરી પ્રયત્ન' 540 1300; sleep 10; shot 14-again; act
adb shell input swipe 1060 320 1060 1500 1500; sleep 2; shot 14b-handle
adb shell input keyevent 4; sleep 2
go '#home' 100; shot 20-question; adb shell input tap 540 1500; sleep 40; shot 21-ad; tap 'close' || adb shell input tap 1010 62; sleep 3; shot 22-reward; act
adb shell am force-stop $APP
adb shell "am start -W -n $ACT --es tryTitle '🧩 આજનો GK કોયડો આવી ગયો' --es tryBody 'સંકેત વાંચો અને ઓળખો.' --es tryLink '#puzzle' --es tryImage 'https://current.teachingkishan.com/n/app-update-12.webp'"
sleep 20; adb shell cmd statusbar expand-notifications; sleep 3; shot 23-notification
adb logcat -d -s AndroidRuntime:E | tail -n 60 > shots/crash-log.txt
rm -f shots/u.xml; ls -la shots; cat shots/log.txt
