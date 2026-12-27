import CommonCrypto
import CryptoKit
import Foundation
import Security

enum BackupCipher {
  enum Failure: Error { case invalid }
  private static let format = Data("DPLATE02".utf8)
  private static func derive(_ password: String, _ salt: Data) throws -> SymmetricKey {
    guard (12...128).contains(password.utf16.count) else { throw Failure.invalid }
    var key = [UInt8](repeating: 0, count: 32)
    defer { key.withUnsafeMutableBytes { _ = $0.initializeMemory(as: UInt8.self, repeating: 0) } }
    let status = password.withCString { chars in
      CCKeyDerivationPBKDF(CCPBKDFAlgorithm(kCCPBKDF2), chars, password.utf8.count,
        Array(salt), salt.count, CCPseudoRandomAlgorithm(kCCPRFHmacAlgSHA256), 600_000, &key, 32)
    }
    guard status == kCCSuccess else { throw Failure.invalid }
    return SymmetricKey(data: key)
  }

  static func seal(_ text: String, _ password: String) throws -> Data {
    guard (1...16_000_000).contains(text.utf8.count) else { throw Failure.invalid }
    var salt = [UInt8](repeating: 0, count: 16)
    guard SecRandomCopyBytes(kSecRandomDefault, 16, &salt) == errSecSuccess else { throw Failure.invalid }
    let prefix = format + Data(salt)
    let key = try derive(password, Data(salt))
    let box = try AES.GCM.seal(Data(text.utf8), using: key, authenticating: prefix)
    guard let bytes = box.combined else { throw Failure.invalid }
    return prefix + bytes
  }

  static func open(_ file: Data, _ password: String) throws -> String {
    guard (53...16_000_052).contains(file.count), file.starts(with: format) else { throw Failure.invalid }
    let key = try derive(password, file.subdata(in: 8..<24))
    let box = try AES.GCM.SealedBox(combined: file.dropFirst(24))
    let data = try AES.GCM.open(box, using: key, authenticating: file.prefix(24))
    guard let text = String(data: data, encoding: .utf8) else { throw Failure.invalid }
    return text
  }
}
