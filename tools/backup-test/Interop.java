import expo.modules.platebackup.BackupCipher;
import java.nio.file.*;
import java.util.Arrays;
import java.security.GeneralSecurityException;

public class Interop {
  private static final String SECRET = "Synthetic–备份–test";
  private static final String BODY = "{\"caption\":\"咖啡 ☕\"}";

  static void reject(byte[] bytes, String password) throws Exception {
    try {
      BackupCipher.open(bytes, password);
      throw new AssertionError("Invalid file accepted");
    } catch (GeneralSecurityException | IllegalArgumentException expected) {
      // Authenticated decryption or format validation rejected the input.
    }
  }

  public static void main(String[] args) throws Exception {
    Path path = Path.of(args[0]);
    byte[] sealed = args.length == 1 ? BackupCipher.seal(BODY, SECRET) : Files.readAllBytes(path);
    if (!BODY.equals(BackupCipher.open(sealed, SECRET))) throw new AssertionError();
    if (args.length == 1) {
      Files.write(path, sealed);
      if (Arrays.equals(sealed, BackupCipher.seal(BODY, SECRET))) throw new AssertionError();
      reject(sealed, "other synthetic passphrase");
      reject(Arrays.copyOf(sealed, sealed.length - 1), SECRET);
      reject(Arrays.copyOf(sealed, sealed.length + 1), SECRET);
      for (int i : new int[]{0, 10, 25, 37, sealed.length - 1}) {
        byte[] altered = sealed.clone();
        altered[i] ^= 1;
        reject(altered, SECRET);
      }
      String large = "test".repeat(1_500_000);
      if (!large.equals(BackupCipher.open(BackupCipher.seal(large, SECRET), SECRET))) throw new AssertionError();
    }
    System.out.println("JCA backup verification passed");
  }
}
