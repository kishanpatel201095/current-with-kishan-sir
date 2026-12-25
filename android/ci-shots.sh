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
# a tester who has already closed the "new in the app" pop-up
start; sleep 14; adb shell input tap 944 456; sleep 12; shot 00-update-question; dump; tap 'અપડેટ કરો' 540 1408; sleep 1; shot 00b-update; dump
# at 1 min 40 s nothing yet; after 2 minutes the question comes by itself
sleep 45; shot 01-before-2-minutes; sleep 50; shot 02-after-2-minutes; dump
tap 'અત્યારે નહીં' 540 1580; sleep 100; shot 03-after-no-same-session; act; prefs "after no"

# closed and opened again: nothing at first, the question after 2 minutes
adb shell am force-stop $APP; start; sleep 75; shot 04-opened-again-1-minute; sleep 60; shot 05-opened-again-after-2-minutes; dump
tap '^Ad જુઓ' 540 1408; sleep 8; shot 05b-full-ad; sleep 32; dump; tap 'close' || adb shell input tap 1010 62
sleep 3; shot 06-reward; act; prefs "after full ad"; adb shell date +%s >> shots/log.txt

# while ads are off: no question even after 2 minutes; reading to the end asks for a review (test message in place of Google's card)
adb shell am force-stop $APP; start; sleep 130; shot 07-ads-off-after-2-minutes
adb shell "am start -n $ACT --es link '#ca'"; sleep 6
adb shell input keyevent 123; sleep 1; for i in 1 2 3 4 5; do shot 08-review-$i; adb shell input keyevent 123; done

# after 3 hours the banner is back
adb root; sleep 5; adb wait-for-device; adb shell settings put global auto_time 0
later(){ adb shell "date @$(( $(adb shell date +%s | tr -d '\r') + $1 ))"; adb shell am force-stop $APP; start; sleep 25; bottom; sleep 4; shot "$2"; }
later 9600 09-after-2h45
later 1500 10-after-3h10
# a notification with a picture; a tap opens the day's puzzle
adb shell am force-stop $APP
adb shell "am start -W -n $ACT --es tryTitle '🧩 આજનો GK કોયડો આવી ગયો' --es tryBody 'સંકેત વાંચો અને ઓળખો.' --es tryLink '#puzzle' --es tryImage 'https://current.teachingkishan.com/n/2026-12-25-a.jpg'"
sleep 20; adb shell cmd statusbar expand-notifications; sleep 3; shot 11-notification; tap 'GK કોયડો' 540 700; sleep 9; shot 12-after-tap; act
adb logcat -d -s AndroidRuntime:E | tail -n 60 > shots/crash-log.txt
rm -f shots/u.xml; ls -la shots; cat shots/log.txt
