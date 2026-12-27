package expo.modules.platebackup

import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class PlateBackupModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("PlateBackup")
    AsyncFunction("seal") { text: String, password: String ->
      BackupCipher.seal(text, password)
    }
    AsyncFunction("open") { bytes: ByteArray, password: String ->
      BackupCipher.open(bytes, password)
    }
  }
}
