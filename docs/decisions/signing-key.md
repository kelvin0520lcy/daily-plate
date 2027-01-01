# Signing key

Up to Build 38, test builds were signed with the sample key that ships with the Expo project template. Anyone can download that key, so anyone could sign an APK that Android accepts as an update to Daily Plate. An update like that can read the diary.

From Build 39, builds are signed with a private key that stays on Kelvin's Mac.

## Changing the key without uninstalling

Android 9 and later let an app change its key if the old key signs a statement naming the new one ([APK Signature Scheme v3](https://source.android.com/docs/security/features/apksigning/v3)). `tools/sign-apk.sh` creates that statement and adds it to every build it signs. Build 39 can therefore install over Build 38, and the diary, unfinished meals, sign-in and saved barcodes stay where they are.

The statement leaves the old key two rights:

- An app signed with it can be updated to one signed with the new key.
- It counts as the same signer for permissions the app defines. There is one, `DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION`, which AndroidX adds. Without this right Android 15 refuses the update with `INSTALL_FAILED_DUPLICATE_PERMISSION`. The cost is that another app signed with the sample key could hold that permission. It only guards broadcasts inside the app on Android 12 and earlier. It gives no access to the diary.

Rollback is off, so once the new key is installed Android refuses an APK that has only the sample signature.

Limits:

- Android 7 and 8 can't read the statement and keep checking the sample signature. Updates work there, without the added protection.
- A phone still on Build 38 or older has the old weakness until it is updated.
- Signing protects updates. It can't stop someone installing a fake app on a phone that has no Daily Plate.

`tools/signing/sample.keystore` is the public template key. It is in the repository because older Android versions and the statement need it. It protects nothing. Drop it and the statement once every phone runs Build 39 or later and support for Android 7 and 8 ends.

## Signing a build

`npm run build:apk` still produces an APK with the sample signature, for testing. To sign it, on the Mac that has the key:

```sh
sh tools/sign-apk.sh built.apk signed.apk
```

The key is in `~/DailyPlate-signing`, and the script asks for its password without storing or printing it.

The script signs only with the release key, whose certificate it knows by its SHA-256. If the folder is missing or holds another key, it stops before asking for the password. It used to create a new key instead, and on 1 January 2027 that gave Build 41 a signature that phones with Build 40 would refuse. The file was caught before anyone installed it.

`dailyplate.p12` is the key. `dailyplate.lineage` is the statement. Keep a copy of the folder on a second device and the password in a password manager. If either is lost, the installed app can't be updated and the diary has to move by backup, uninstall and restore. If the key leaks, someone who also has the password can sign updates.

Never put the folder, the password or a screenshot of them in the repository, a chat or shared storage. For testing the script, set `DAILY_PLATE_KEYS` to a temporary folder and use a throwaway password. Only then does it create a key.
