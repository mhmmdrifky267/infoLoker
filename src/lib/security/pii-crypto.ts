import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

const VERSION = "v1";
const KEY_BYTES = 32;
const IV_BYTES = 12;

export class CryptoError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "CryptoError";
  }
}

/** Muat kunci 32 byte (64 hex) dari env. Gagal keras bila tidak valid. */
export function loadPiiKey(hex: string | undefined = process.env.PII_ENCRYPTION_KEY): Buffer {
  if (!hex || !/^[0-9a-fA-F]{64}$/.test(hex)) {
    throw new CryptoError("PII_ENCRYPTION_KEY harus 64 karakter hex (32 byte).");
  }
  return Buffer.from(hex, "hex");
}

/** Enkripsi AES-256-GCM. Format: v1.<iv>.<tag>.<ciphertext> (base64url). AAD opsional mengikat ciphertext ke konteks (mis. userId). */
export function encryptPii(plaintext: string, key: Buffer = loadPiiKey(), aad?: string): string {
  if (key.length !== KEY_BYTES) throw new CryptoError("Panjang kunci harus 32 byte.");
  const iv = randomBytes(IV_BYTES);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  if (aad) cipher.setAAD(Buffer.from(aad, "utf8"));
  const ct = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return [VERSION, iv.toString("base64url"), tag.toString("base64url"), ct.toString("base64url")].join(".");
}

export function decryptPii(payload: string, key: Buffer = loadPiiKey(), aad?: string): string {
  if (key.length !== KEY_BYTES) throw new CryptoError("Panjang kunci harus 32 byte.");
  const parts = payload.split(".");
  if (parts.length !== 4 || parts[0] !== VERSION) throw new CryptoError("Format ciphertext tidak dikenali.");
  const [, ivB64, tagB64, ctB64] = parts as [string, string, string, string];
  try {
    const iv = Buffer.from(ivB64, "base64url");
    const tag = Buffer.from(tagB64, "base64url");
    if (iv.length !== IV_BYTES || tag.length !== 16) throw new CryptoError("Ciphertext rusak.");
    const decipher = createDecipheriv("aes-256-gcm", key, iv);
    if (aad) decipher.setAAD(Buffer.from(aad, "utf8"));
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(Buffer.from(ctB64, "base64url")), decipher.final()]).toString("utf8");
  } catch (err) {
    if (err instanceof CryptoError) throw err;
    throw new CryptoError("Dekripsi gagal: data diubah atau kunci/AAD salah.");
  }
}
