#!/bin/sh
# Checks when meal reminders are due. Needs a JDK, not Android.
set -eu
dir=$(mktemp -d)
trap 'rm -rf "$dir"' EXIT
module=apps/mobile/modules/plate-reminders
javac -d "$dir" "$module/android/src/main/java/expo/modules/platereminders/ReminderRules.java" tools/reminder-test/Rules.java
java -cp "$dir" expo.modules.platereminders.Rules tools/reminder-test/examples.txt
