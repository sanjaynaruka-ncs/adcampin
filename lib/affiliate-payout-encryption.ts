
import {
  createCipheriv,
  createDecipheriv,
  randomBytes,
} from "crypto";

const ALGORITHM = "aes-256-gcm";

function getEncryptionKey(): Buffer {
  const encodedKey = process.env.AFFILIATE_PAYOUT_ENCRYPTION_KEY;

  if (!encodedKey) {
    throw new Error("Affiliate payout encryption key is not configured");
  }

  const key = Buffer.from(encodedKey, "base64");

  if (key.length !== 32) {
    throw new Error(
      "AFFILIATE_PAYOUT_ENCRYPTION_KEY must decode to exactly 32 bytes",
    );
  }

  return key;
}

export function encryptPayoutDetails(details: unknown): string {
  const key = getEncryptionKey();
  const iv = randomBytes(12);

  const cipher = createCipheriv(ALGORITHM, key, iv);

  const plaintext = JSON.stringify(details);
  const encrypted = Buffer.concat([
    cipher.update(plaintext, "utf8"),
    cipher.final(),
  ]);

  const authTag = cipher.getAuthTag();

  return [
    "v1",
    iv.toString("base64"),
    authTag.toString("base64"),
    encrypted.toString("base64"),
  ].join(".");
}

export function decryptPayoutDetails<T = unknown>(
  encryptedValue: string,
): T {
  const [version, ivValue, authTagValue, encryptedValueBase64] =
    encryptedValue.split(".");

  if (
    version !== "v1" ||
    !ivValue ||
    !authTagValue ||
    !encryptedValueBase64
  ) {
    throw new Error("Invalid encrypted payout details format");
  }

  const key = getEncryptionKey();
  const iv = Buffer.from(ivValue, "base64");
  const authTag = Buffer.from(authTagValue, "base64");
  const encrypted = Buffer.from(encryptedValueBase64, "base64");

  const decipher = createDecipheriv(ALGORITHM, key, iv);
  decipher.setAuthTag(authTag);

  const decrypted = Buffer.concat([
    decipher.update(encrypted),
    decipher.final(),
  ]);

  return JSON.parse(decrypted.toString("utf8")) as T;
}
