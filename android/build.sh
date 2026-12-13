#!/bin/bash
# Packages the game as an Android app (a WebView around the same files the browser runs). No Gradle.
# Needs: a JDK, and an Android SDK with build-tools 34.0.0 and platforms;android-34 (ANDROID_HOME).
# Usage: ANDROID_HOME=/path/to/sdk KEYSTORE=/path/to/release.jks KS_PASS=... android/build.sh  ->  android/out/Evergreen.apk
# Keep the keystore: an update signed with a different key will not install over the old app.
set -e
cd "$(dirname "$0")"; ROOT=..; BT=$ANDROID_HOME/build-tools/34.0.0; PJ=$ANDROID_HOME/platforms/android-34/android.jar
rm -rf out && mkdir -p out/www/fonts out/classes out/gen
cp -r $ROOT/index.html $ROOT/js $ROOT/audio $ROOT/vendor out/www/
python3 - <<'PY'
# bundle the web font so the app needs no network
import re, subprocess
ua = 'Mozilla/5.0 (Linux; Android 13) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Mobile Safari/537.36'
css = subprocess.run(['curl', '-s', '-A', ua, 'https://fonts.googleapis.com/css2?family=Pixelify+Sans:wght@400;600&display=swap'], capture_output=True, text=True, check=True).stdout
for n, u in enumerate(sorted(set(re.findall(r'https://fonts.gstatic.com[^)]*', css)))):
    subprocess.run(['curl', '-s', '-o', 'out/www/fonts/f%d.woff2' % n, u], check=True); css = css.replace(u, 'fonts/f%d.woff2' % n)
h = '\n'.join(l for l in open('out/www/index.html').read().split('\n') if 'fonts.googleapis.com' not in l and 'fonts.gstatic.com' not in l)
open('out/www/index.html', 'w').write(h.replace('</head>', '<style>\n' + css + '\n</style>\n</head>', 1))
PY
mkdir -p out/assets && mv out/www out/assets/www
$BT/aapt2 compile --dir res -o out/res.zip
$BT/aapt2 link -o out/base.apk -I $PJ --manifest AndroidManifest.xml -A out/assets --java out/gen out/res.zip
javac -source 11 -target 11 -nowarn -cp $PJ -d out/classes src/app/evergreen/*.java out/gen/app/evergreen/R.java
$BT/d8 --min-api 26 --lib $PJ --output out $(find out/classes -name "*.class")
(cd out && zip -q -j base.apk classes.dex) && $BT/zipalign -f -p 4 out/base.apk out/aligned.apk
$BT/apksigner sign --ks "$KEYSTORE" --ks-pass "pass:$KS_PASS" --key-pass "pass:$KS_PASS" --out out/Evergreen.apk out/aligned.apk
$BT/apksigner verify out/Evergreen.apk && ls -la out/Evergreen.apk
