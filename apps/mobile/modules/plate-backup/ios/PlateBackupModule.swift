import ExpoModulesCore
import Foundation

public class PlateBackupModule: Module {
  public func definition() -> ModuleDefinition {
    Name("PlateBackup")
    AsyncFunction("seal") { (text: String, password: String) throws -> Data in
      try BackupCipher.seal(text, password)
    }
    AsyncFunction("open") { (bytes: Data, password: String) throws -> String in
      try BackupCipher.open(bytes, password)
    }
  }
}
