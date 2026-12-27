import Foundation
let password = "Synthetic–备份–test"
let body = "{\"caption\":\"咖啡 ☕\"}"
var data = try Data(contentsOf: URL(fileURLWithPath: CommandLine.arguments[1]))
let decoded = try BackupCipher.open(data, password)
precondition(decoded == body)
data[data.count-1] ^= 1
precondition((try? BackupCipher.open(data, password)) == nil)
try BackupCipher.seal(body, password).write(to: URL(fileURLWithPath: CommandLine.arguments[2]))
print("Swift backup verification passed")
