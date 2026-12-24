#!/usr/bin/env bash
# Runs inside the cloud emulator: installs the test APK, tries "watch one ad, then 24 hours without ads" with Google's test ads,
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
start; sleep 30; shot 01-first-open
adb shell input keyevent 111; sleep 3; bottom; sleep 6; shot 02-home-row-and-banner

# "no" keeps everything as it was
tap '24 કલાક ads વગર'; sleep 3; shot 03-question
tap 'અત્યારે નહીં'; sleep 2; act; prefs "after no"

# closing the ad early gives nothing
tap '24 કલાક ads વગર'; sleep 2; tap '^ad જુઓ'; sleep 4; shot 04-test-ad; act
adb shell input tap 1010 150; sleep 3; shot 05-close-early; tap 'close video|close ad|^close'; sleep 3; shot 06-after-early-close; act; prefs "after early close"

# watched to the end
for try in 1 2; do
  adb shell dumpsys activity activities | grep -m1 topResumedActivity | grep -q AdActivity || { sleep 8; bottom; tap '24 કલાક ads વગર'; sleep 2; tap '^ad જુઓ'; sleep 5; }
  sleep 45; shot 07-ad-finished-$try; act
  tap 'close' || adb shell input tap 1010 150
  sleep 2; shot 08-after-ad-$try; sleep 5; act; prefs "after full ad $try"
  adb shell run-as $APP cat shared_prefs/ads.xml 2>/dev/null | grep -q freeUntil && break
done
shot 09-home-ad-free

# still ad-free after closing and opening the app
adb shell am force-stop $APP; start; sleep 20; adb shell input keyevent 111; sleep 2; bottom; sleep 3; shot 10-opened-again-no-banner

# 25 hours later the banner is back
adb root; sleep 5; adb wait-for-device
adb shell settings put global auto_time 0
adb shell "date @$(( $(adb shell date +%s | tr -d '\r') + 90000 ))"
adb shell am force-stop $APP; start; sleep 25; adb shell input keyevent 111; sleep 2; bottom; sleep 6; shot 11-25-hours-later
adb logcat -d -s AndroidRuntime:E Ads:I chromium:E | tail -n 120 > shots/crash-log.txt
rm -f shots/u.xml; ls -la shots; cat shots/log.txt
# run 2
