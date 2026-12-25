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
  echo "NOT FOUND $1" | tee -a shots/log.txt; cp shots/u.xml "shots/miss-$(date +%s).xml"; return 1; }
prefs(){ echo "$1: $(adb shell run-as $APP cat shared_prefs/ads.xml 2>&1 | tr -d '\n')" >> shots/log.txt; }
act(){ adb shell dumpsys activity activities | grep -m1 topResumedActivity >> shots/log.txt; }
start(){ adb shell am start -W -n $ACT; }
bottom(){ for i in 1 2 3 4; do adb shell input swipe 540 1500 540 500 250; sleep 1; done; }

online
adb install -r android/app/build/outputs/apk/debug/app-debug.apk
adb shell pm grant $APP android.permission.POST_NOTIFICATIONS
# a tester who has already closed the "new in the app" pop-up
start; sleep 20; adb shell input keyevent 111; sleep 14; adb shell input keyevent 111; sleep 2
push(){ adb shell am force-stop $APP; adb shell "am start -W -n $ACT --es tryTitle '$1' --es tryBody '$2' --es tryLink '$3' --es tryImage '$4'"; sleep 22; adb shell cmd statusbar expand-notifications; sleep 3; shot "$5"; dump; adb shell cmd statusbar collapse; sleep 1; }
RAW=https://raw.githubusercontent.com/kishanpatel201095/current-with-kishan-sir/notify2/n
push '🧩 આજનો GK કોયડો આવી ગયો' 'સંકેત વાંચો અને ઓળખો. ફક્ત 2 મિનિટ.' '#puzzle' "$RAW/2026-12-25-a.jpg" 01-puzzle
push '📊 આજની Test માં કેટલા ગુણ આવશે?' '11 પ્રશ્નો, આશરે 9 મિનિટ.' '#daytest' "$RAW/2026-12-25-e.jpg" 02-test
push '☀️ આજનું Current Affairs જોયું?' '16 નવા સમાચાર તૈયાર છે.' '#ca' "$RAW/2026-12-25-m.jpg" 03-morning
push 'ફોટો ન મળે ત્યારે' 'ફક્ત લખાણ આવે છે.' '#bharti' "$RAW/none.jpg" 04-no-picture
# a tap opens the right screen
adb shell cmd statusbar expand-notifications; sleep 2; dump; tap 'કોયડો'; sleep 9; shot 05-after-tap; act
adb logcat -d -s AndroidRuntime:E | tail -n 60 > shots/crash-log.txt
rm -f shots/u.xml; cat shots/log.txt
