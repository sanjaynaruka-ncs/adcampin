
import {
  createCipheriv,
  createDecipheriv,
  randomBytes,
} from "node:crypto";

const ALGORITHM = "aes-256-gcm";
const IV_LENGTH = 12;
const KEY_LENGTH = 32;
const VERSION_PREFIX = "gads:v1:";

function getEncryptionKey(): Buffer {
  const secret = process.env.GOOGLE_ADS_ENCRYPTION_KEY;

  if (!secret) {
    throw new Error(
      "Google Ads encryption key is not configured."
    );
  }

  if (!/^[0-9a-fA-F]{64}$/.test(secret)) {
    throw new Error(
      "Google Ads encryption key must be 64 hexadecimal characters."
    );
  }

  const key = Buffer.from(secret, "hex");

  if (key.length !== KEY_LENGTH) {
    throw new Error(
      "Google Ads encryption key must be 32 bytes."
    );
  }

  return key;
}

export function encryptGoogleAdsToken(token: string): string {
  if (!token) {
    throw new Error("Cannot encrypt an empty Google Ads token.");
  }

  const iv = randomBytes(IV_LENGTH);

  const cipher = createCipheriv(
    ALGORITHM,
    getEncryptionKey(),
    iv
  );

  const encrypted = Buffer.concat([
    cipher.update(token, "utf8"),
    cipher.final(),
  ]);

  const authTag = cipher.getAuthTag();

  return [
    VERSION_PREFIX.slice(0, -1),
    iv.toString("hex"),
    authTag.toString("hex"),
    encrypted.toString("hex"),
  ].join(":");
}

/**
 * Temporary backward compatibility:
 * Existing database records contain plaintext refresh tokens.
 * New records use the versioned AES-256-GCM format.
 *
 * Remove plaintext fallback after all existing records
 * have been encrypted and verified.
 */
export function decryptGoogleAdsToken(
  storedToken: string
): string {
  if (!storedToken) {
    throw new Error("Google Ads token is empty.");
  }

  if (!storedToken.startsWith(VERSION_PREFIX)) {
    return storedToken;
  }

  const parts = storedToken.split(":");

  if (parts.length !== 5 || parts[0] !== "gads" || parts[1] !== "v1") {
    throw new Error("Invalid encrypted Google Ads token format.");
  }

  const [, , ivHex, authTagHex, encryptedHex] = parts;

  if (
    !/^[0-9a-fA-F]{24}$/.test(ivHex) ||
    !/^[0-9a-fA-F]{32}$/.test(authTagHex) ||
    !/^(?:[0-9a-fA-F]{2})+$/.test(encryptedHex)
  ) {
    throw new Error("Invalid encrypted Google Ads token format.");
  }

  const decipher = createDecipheriv(
    ALGORITHM,
    getEncryptionKey(),
    Buffer.from(ivHex, "hex")
  );

  decipher.setAuthTag(Buffer.from(authTagHex, "hex"));

  return Buffer.concat([
    decipher.update(Buffer.from(encryptedHex, "hex")),
    decipher.final(),
  ]).toString("utf8");
}
