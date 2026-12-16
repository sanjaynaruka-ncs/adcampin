import {
  createCipheriv,
  createDecipheriv,
  randomBytes,
} from "crypto";

const ALGORITHM = "aes-256-gcm";
const IV_LENGTH = 12;
const KEY_LENGTH = 32;

function getEncryptionKey(): Buffer {
  const secret = process.env.GOOGLE_MERCHANT_CENTER_ENCRYPTION_KEY;

  if (!secret) {
    throw new Error(
      "Google Merchant Center encryption key is not configured."
    );
  }

  if (!/^[0-9a-fA-F]{64}$/.test(secret)) {
    throw new Error(
      "Google Merchant Center encryption key must be 64 hexadecimal characters."
    );
  }

  const key = Buffer.from(secret, "hex");

  if (key.length !== KEY_LENGTH) {
    throw new Error(
      "Google Merchant Center encryption key must be 32 bytes."
    );
  }

  return key;
}

export function encryptMerchantCenterToken(token: string): string {
  if (!token) {
    throw new Error("Cannot encrypt an empty Merchant Center token.");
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
    iv.toString("hex"),
    authTag.toString("hex"),
    encrypted.toString("hex"),
  ].join(":");
}

export function decryptMerchantCenterToken(
  encryptedToken: string
): string {
  const parts = encryptedToken.split(":");

  if (parts.length !== 3) {
    throw new Error(
      "Invalid encrypted Merchant Center token format."
    );
  }

  const [ivHex, authTagHex, encryptedHex] = parts;

  if (
    !/^[0-9a-fA-F]{24}$/.test(ivHex) ||
    !/^[0-9a-fA-F]{32}$/.test(authTagHex) ||
    !/^(?:[0-9a-fA-F]{2})+$/.test(encryptedHex)
  ) {
    throw new Error(
      "Invalid encrypted Merchant Center token format."
    );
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
