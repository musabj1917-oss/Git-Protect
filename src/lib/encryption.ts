import crypto from "crypto";

const IV_LENGTH = 16;

function getKey(): Buffer {
  const ENCRYPTION_KEY = process.env.ENCRYPTION_KEY;
  if (!ENCRYPTION_KEY || ENCRYPTION_KEY.length < 32) {
    throw new Error(
      "ENCRYPTION_KEY must be set and at least 32 characters long. Generate with: openssl rand -hex 32"
    );
  }
  return crypto.createHash("sha256").update(ENCRYPTION_KEY).digest();
}

export function encrypt(text: string): string {
  const key = getKey();
  const iv = crypto.randomBytes(IV_LENGTH);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  const encrypted = Buffer.concat([cipher.update(text, "utf8"), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return Buffer.concat([iv, authTag, encrypted]).toString("base64");
}

export function decrypt(encrypted: string): string {
  const key = getKey();
  const data = Buffer.from(encrypted, "base64");
  const iv = data.subarray(0, IV_LENGTH);
  const authTag = data.subarray(IV_LENGTH, IV_LENGTH + 16);
  const encryptedData = data.subarray(IV_LENGTH + 16);
  const decipher = crypto.createDecipheriv("aes-256-gcm", key, iv);
  decipher.setAuthTag(authTag);
  const decrypted = Buffer.concat([decipher.update(encryptedData), decipher.final()]);
  return decrypted.toString("utf8");
}

export function encryptToken(token: string): string;
export function encryptToken(token: null | undefined): null;
export function encryptToken(token: string | null | undefined): string | null;
export function encryptToken(token: string | null | undefined): string | null {
  if (token === null || token === undefined) return null;
  return encrypt(token);
}

export function decryptToken(token: string | null): string | null {
  if (!token) return null;
  try {
    return decrypt(token);
  } catch {
    return null;
  }
}
