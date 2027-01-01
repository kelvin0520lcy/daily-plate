#!/bin/sh
# Signs an APK with the private Daily Plate key.
# Usage: sh tools/sign-apk.sh built.apk signed.apk
# See docs/decisions/signing-key.md.
set -eu
umask 077

fail() {
  echo "$1" >&2
  exit 1
}

[ $# -eq 2 ] || fail "Usage: sh $0 built.apk signed.apk"
in=$1
out=$2
[ -f "$in" ] || fail "Cannot find $in"
[ ! -e "$out" ] || fail "$out already exists. Move it away first."

sample="$(cd "$(dirname "$0")" && pwd)/signing/sample.keystore"
[ -f "$sample" ] || fail "Cannot find $sample"

# SHA-256 of the release certificate, which every build since 39 carries. Phones
# refuse an update signed with any other key.
release=fe979dd0fbbbef7c4a2addc2695b091e3f4ca2bb29bde6b9e128a40ea4bc5e41

# Only a test folder set with DAILY_PLATE_KEYS may get a new key.
keys=${DAILY_PLATE_KEYS:-$HOME/DailyPlate-signing}
key="$keys/dailyplate.p12"
lineage="$keys/dailyplate.lineage"

sdk=${ANDROID_HOME:-$HOME/Library/Android/sdk}
apksigner=
for tool in "$sdk"/build-tools/*/apksigner; do
  [ -x "$tool" ] && apksigner=$tool
done
[ -n "$apksigner" ] || fail "Cannot find apksigner in $sdk. Set ANDROID_HOME."

# macOS ships a java stub that fails, so fall back to Android Studio's copy.
if [ -z "${JAVA_HOME:-}" ] && ! java -version >/dev/null 2>&1; then
  JAVA_HOME="/Applications/Android Studio.app/Contents/jbr/Contents/Home"
fi
if [ -n "${JAVA_HOME:-}" ]; then
  export JAVA_HOME
  PATH="$JAVA_HOME/bin:$PATH"
fi
keytool -help >/dev/null 2>&1 || fail "Cannot find Java. Set JAVA_HOME."

ask() {
  printf '%s: ' "$1" >&2
  terminal=$(stty -g 2>/dev/null || true)
  if [ -n "$terminal" ]; then
    trap 'stty "$terminal"; exit 1' INT TERM
    stty -echo
  fi
  IFS= read -r answer
  if [ -n "$terminal" ]; then
    stty "$terminal"
    trap - INT TERM
    echo >&2
  fi
}

work=
cleanup() {
  [ -z "$work" ] || rm -rf "$work"
}
trap cleanup EXIT

if [ -z "${DAILY_PLATE_KEYS:-}" ]; then
  for file in "$key" "$lineage"; do
    [ -f "$file" ] || fail "Cannot find $file. Put your copy of the folder back. Nothing was signed."
  done
  "$apksigner" lineage --in "$lineage" --print-certs | grep -q "SHA-256 digest: $release" ||
    fail "$keys holds a different key from the one on your phone. Nothing was signed."
fi

if [ ! -f "$key" ]; then
  mkdir -p "$keys"
  if git -C "$keys" rev-parse --git-dir >/dev/null 2>&1; then
    fail "$keys is inside a Git repository. Choose another folder."
  fi
  echo "Creating a test signing key. Choose a password of at least 12 characters."
  ask "New password"
  DAILY_PLATE_PASSWORD=$answer
  [ ${#DAILY_PLATE_PASSWORD} -ge 12 ] || fail "That password is too short. Nothing was created."
  ask "Same password again"
  [ "$answer" = "$DAILY_PLATE_PASSWORD" ] || fail "The passwords differ. Nothing was created."
  export DAILY_PLATE_PASSWORD
  work=$(mktemp -d "$keys/new.XXXXXX")
  keytool -genkeypair -keystore "$work/key" -storetype PKCS12 -alias dailyplate \
    -keyalg RSA -keysize 4096 -sigalg SHA256withRSA -validity 18250 \
    -dname "CN=Daily Plate" -storepass:env DAILY_PLATE_PASSWORD
  # Lets phones that have a build with the sample key accept this one. Android
  # refuses the update without the permission flag, because the app owns one.
  "$apksigner" rotate --out "$work/lineage" \
    --old-signer --ks "$sample" --ks-pass pass:android \
    --set-installed-data true --set-shared-uid false --set-permission true \
    --set-rollback false --set-auth false \
    --new-signer --ks "$work/key" --ks-pass env:DAILY_PLATE_PASSWORD
  mv "$work/lineage" "$lineage"
  mv "$work/key" "$key"
else
  [ -f "$lineage" ] || fail "$lineage is missing. Restore it from your copy."
  ask "Signing key password"
  DAILY_PLATE_PASSWORD=$answer
  export DAILY_PLATE_PASSWORD
fi

keytool -list -keystore "$key" -storepass:env DAILY_PLATE_PASSWORD >/dev/null 2>&1 ||
  fail "That password does not open $key"

[ -n "$work" ] || work=$(mktemp -d "$keys/new.XXXXXX")
"$apksigner" sign --lineage "$lineage" --rotation-min-sdk-version 28 \
  --alignment-preserved --v4-signing-enabled false --out "$work/signed.apk" \
  --ks "$sample" --ks-pass pass:android \
  --next-signer --ks "$key" --ks-pass env:DAILY_PLATE_PASSWORD "$in"
"$apksigner" verify --min-sdk-version 28 --print-certs "$work/signed.apk" |
  grep 'certificate SHA-256'
cp "$work/signed.apk" "$out"
chmod 644 "$out"

echo "Signed $out"
