#!/bin/sh
set -eu
dir=$(mktemp -d)
trap 'rm -rf "$dir"' EXIT
module=apps/mobile/modules/plate-backup
javac -d "$dir" "$module/android/src/main/java/expo/modules/platebackup/BackupCipher.java" tools/backup-test/Interop.java
java -cp "$dir" Interop "$dir/java.plate"
if [ "$(uname)" = Darwin ]; then
  swiftc -module-cache-path "$dir/modules" "$module/ios/BackupCipher.swift" tools/backup-test/main.swift -o "$dir/check"
  "$dir/check" "$dir/java.plate" "$dir/swift.plate"
  java -cp "$dir" Interop "$dir/swift.plate" verify
fi
