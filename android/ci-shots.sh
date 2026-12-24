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
start; sleep 25; dump; adb shell input keyevent 111; sleep 3; dump

# read today's current affairs to the end: the question comes by itself; "no" changes nothing
adb shell "am start -n $ACT --es link '#ca'"; sleep 6; adb shell input keyevent 111; sleep 1
for i in 1 2 3; do adb shell input keyevent 123; sleep 1; done; adb shell input swipe 540 900 540 700 400; sleep 4; shot 01-question-after-reading
dump; tap 'અત્યારે નહીં'; sleep 2; shot 02-after-no; act; prefs "after no"

# app closed while the ad is still playing: nothing is given
adb shell "am start -n $ACT --es link '#home'"; sleep 8; bottom; dump; sleep 1; dump
tap '4 કલાક ads વગર'; sleep 2; tap '^ad જુઓ'; sleep 2; shot 03-test-ad
adb shell am force-stop $APP; prefs "app closed during ad"

# ad watched to the end
start; sleep 25; adb shell input keyevent 111; sleep 2; dump; bottom; dump; shot 04-home-button
tap '4 કલાક ads વગર'; sleep 2; tap '^ad જુઓ'; sleep 40; tap 'close' || adb shell input tap 1010 62
sleep 2; shot 05-reward; act; prefs "after full ad"; adb shell date +%s >> shots/log.txt
adb shell am force-stop $APP; start; sleep 20; adb shell input keyevent 111; sleep 2; bottom; sleep 3; shot 06-opened-again-no-banner

# later: 3 h 30 min = still without ads, 4 h 10 min = the banner is back
adb root; sleep 5; adb wait-for-device; adb shell settings put global auto_time 0
later(){ adb shell "date @$(( $(adb shell date +%s | tr -d '\r') + $1 ))"; adb shell am force-stop $APP; start; sleep 25; adb shell input keyevent 111; sleep 2; bottom; sleep 6; shot "$2"; }
later 12600 07-after-3h30
later 2400 08-after-4h10
adb logcat -d -s AndroidRuntime:E | tail -n 60 > shots/crash-log.txt
rm -f shots/u.xml; ls -la shots; cat shots/log.txt
