package expo.modules.platebackup;

import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.SecureRandom;
import java.util.Arrays;
import javax.crypto.Cipher;
import javax.crypto.SecretKeyFactory;
import javax.crypto.spec.GCMParameterSpec;
import javax.crypto.spec.PBEKeySpec;
import javax.crypto.spec.SecretKeySpec;

/** Wire format and resource limits are pinned in docs/decisions/encrypted-backups.md. */
public final class BackupCipher {
  private BackupCipher() {}
  private static final byte[] FORMAT = "DPLATE02".getBytes(StandardCharsets.US_ASCII);
  private static final int HEADER = 36;
  private static final int LIMIT = 16_000_000;
  private static final SecureRandom RANDOM = new SecureRandom();

  private static Cipher cipher(String password, byte[] file, int mode) throws GeneralSecurityException {
    if (password.length() < 12 || password.length() > 128) throw new IllegalArgumentException();
    PBEKeySpec spec = new PBEKeySpec(password.toCharArray(), Arrays.copyOfRange(file, 8, 24), 600_000, 256);
    try {
      byte[] key = SecretKeyFactory.getInstance("PBKDF2WithHmacSHA256").generateSecret(spec).getEncoded();
      try {
        Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
        cipher.init(mode, new SecretKeySpec(key, "AES"), new GCMParameterSpec(128, file, 24, 12));
        cipher.updateAAD(file, 0, 24);
        return cipher;
      } finally {
        Arrays.fill(key, (byte) 0);
      }
    } finally {
      spec.clearPassword();
    }
  }

  public static byte[] seal(String text, String password) throws GeneralSecurityException {
    byte[] plain = text.getBytes(StandardCharsets.UTF_8);
    try {
      if (plain.length < 1 || plain.length > LIMIT) throw new IllegalArgumentException();
      byte[] header = new byte[HEADER];
      RANDOM.nextBytes(header);
      System.arraycopy(FORMAT, 0, header, 0, FORMAT.length);
      byte[] output = Arrays.copyOf(header, HEADER + plain.length + 16);
      int written = cipher(password, header, Cipher.ENCRYPT_MODE).doFinal(plain, 0, plain.length, output, HEADER);
      if (written != plain.length + 16) throw new GeneralSecurityException();
      return output;
    } finally {
      Arrays.fill(plain, (byte) 0);
    }
  }

  public static String open(byte[] file, String password) throws GeneralSecurityException {
    if (file.length <= HEADER + 16 || file.length > LIMIT + HEADER + 16 ||
        !Arrays.equals(FORMAT, Arrays.copyOf(file, FORMAT.length))) throw new IllegalArgumentException();
    byte[] plain = cipher(password, file, Cipher.DECRYPT_MODE).doFinal(file, HEADER, file.length - HEADER);
    try {
      return new String(plain, StandardCharsets.UTF_8);
    } finally {
      Arrays.fill(plain, (byte) 0);
    }
  }
}
