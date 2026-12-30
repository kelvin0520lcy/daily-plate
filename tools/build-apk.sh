#!/bin/sh
# Builds a standalone ARM64 test APK in dist/. See docs/releases/README.md.
set -eu
cd "$(dirname "$0")/.."

: "${ANDROID_HOME:?Set ANDROID_HOME to your Android SDK}"
if [ -z "${EXPO_PUBLIC_PLATE_TEST_KEY:-}" ] && ! grep -qs EXPO_PUBLIC_PLATE_TEST_KEY= apps/mobile/.env.local; then
  echo "EXPO_PUBLIC_PLATE_TEST_KEY is not set. This build will have no sign-in, scans or sync." >&2
fi
export NODE_ENV=production

(cd apps/mobile && npx expo prebuild --clean --no-install --platform android)
(cd apps/mobile/android && ./gradlew :app:assembleRelease \
  -PreactNativeArchitectures=arm64-v8a \
  -Pandroid.enableMinifyInReleaseBuilds=false \
  -Pandroid.enableShrinkResourcesInReleaseBuilds=false \
  --max-workers=3 --console=plain)
node tools/check-release.mjs

version=$(node -p 'require("./apps/mobile/app.json").expo.version')
mkdir -p dist
cp apps/mobile/android/app/build/outputs/apk/release/app-release.apk "dist/DailyPlate-$version-arm64.apk"
echo "Built dist/DailyPlate-$version-arm64.apk"
