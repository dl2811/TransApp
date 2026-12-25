#!/usr/bin/env bash
# Chạy trong thư mục android, khi máy giả lập đã bật.
set -uo pipefail
mkdir -p out
adb logcat -c
./gradlew :app:connectedDebugAndroidTest
result=$?
cp -r app/build/outputs/androidTest-results out/ 2>/dev/null
adb logcat -d > out/logcat.txt
grep -E 'Bộ dịch|Mô hình nghe|Câu đầu|FATAL' out/logcat.txt | sed 's/.*System.out: //'
./gradlew :app:installDebug
adb shell am start -W -n vn.thuyetminh.browser/.MainActivity
sleep 25
adb exec-out screencap -p > out/home.png
adb shell am start -W -a android.intent.action.VIEW -d "https://m.youtube.com/watch?v=aircAruvnKk" -n vn.thuyetminh.browser/.MainActivity
sleep 25
adb exec-out screencap -p > out/video.png
adb logcat -d > out/logcat-app.txt
exit $result
