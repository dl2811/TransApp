./gradlew -q :app:installDebug
which convert || sudo apt-get install -y -qq imagemagick >/dev/null
adb shell am start -W -n vn.thuyetminh.browser/.MainActivity; sleep 10
adb exec-out screencap -p > /tmp/h.png; convert /tmp/h.png -resize 540x -quality 75 /tmp/h.jpg; echo "IMG:home:$(base64 -w0 /tmp/h.jpg)"
