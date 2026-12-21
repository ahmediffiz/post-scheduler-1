import crypto from "crypto";

/**
 * Envelope encryption for secrets at rest — OAuth access/refresh tokens and
 * Meta Page tokens.
 *
 * These were stored as plaintext columns, which meant a database dump handed
 * over live posting access to every connected account. The privacy policy
 * already told users "OAuth tokens are stored encrypted in our database", so
 * this closes the gap between the claim and the code.
 *
 * Format: `v1:<iv_b64>:<tag_b64>:<ciphertext_b64>` (AES-256-GCM, random 12-byte
 * IV per value, authentication tag kept alongside).
 *
 * ENCRYPTION_KEY is 32 bytes, given as base64 or hex. Generate one with:
 *   node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
 *
 * Rolling this out is deliberately non-breaking: decrypt() passes through any
 * value that isn't in the v1 format, so rows written before the key existed
 * keep working and get encrypted the next time they're written. Losing the key
 * means losing every stored token — back it up with the rest of your secrets.
 */

const PREFIX = "v1";
const ALGORITHM = "aes-256-gcm";
const IV_BYTES = 12;

let cachedKey: Buffer | null | undefined;

/** Parses ENCRYPTION_KEY once. Returns null when unset — callers fall back to plaintext. */
function getKey(): Buffer | null {
  if (cachedKey !== undefined) return cachedKey;

  const raw = process.env.ENCRYPTION_KEY?.trim();
  if (!raw) {
    cachedKey = null;
    return null;
  }

  // Accept base64 or hex; both are common ways to paste 32 bytes into an env var.
  let key: Buffer;
  if (/^[0-9a-fA-F]{64}$/.test(raw)) {
    key = Buffer.from(raw, "hex");
  } else {
    key = Buffer.from(raw, "base64");
  }

  if (key.length !== 32) {
    // Throwing here would take the whole app down on a typo; a loud log plus
    // plaintext fallback keeps publishing alive while the key is corrected.
    console.error(
      `ENCRYPTION_KEY must decode to 32 bytes (got ${key.length}). Secrets will be stored UNENCRYPTED until this is fixed.`
    );
    cachedKey = null;
    return null;
  }

  cachedKey = key;
  return key;
}

/** True when a usable ENCRYPTION_KEY is configured. */
export function isEncryptionConfigured(): boolean {
  return getKey() !== null;
}

/** True if the value is already in our envelope format. */
export function isEncrypted(value: string): boolean {
  return value.startsWith(`${PREFIX}:`);
}

/**
 * Encrypts a secret for storage. Returns the value unchanged when no key is
 * configured, and never double-encrypts an already-wrapped value.
 */
export function encryptSecret(plaintext: string): string;
export function encryptSecret(plaintext: string | null | undefined): string | null;
export function encryptSecret(plaintext: string | null | undefined): string | null {
  if (plaintext == null || plaintext === "") return plaintext ?? null;

  const key = getKey();
  if (!key) return plaintext;
  if (isEncrypted(plaintext)) return plaintext;

  const iv = crypto.randomBytes(IV_BYTES);
  const cipher = crypto.createCipheriv(ALGORITHM, key, iv);
  const ciphertext = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();

  return [
    PREFIX,
    iv.toString("base64"),
    tag.toString("base64"),
    ciphertext.toString("base64"),
  ].join(":");
}

/**
 * Decrypts a stored secret.
 *
 * Values that predate encryption are returned as-is, which is what makes a
 * gradual rollout possible. A value that *is* in v1 format but fails to
 * decrypt throws — that means the wrong key, and silently handing back
 * ciphertext would surface as a baffling auth error from the platform instead.
 */
export function decryptSecret(stored: string): string;
export function decryptSecret(stored: string | null | undefined): string | null;
export function decryptSecret(stored: string | null | undefined): string | null {
  if (stored == null || stored === "") return stored ?? null;
  if (!isEncrypted(stored)) return stored; // legacy plaintext

  const key = getKey();
  if (!key) {
    throw new Error(
      "Stored secret is encrypted but ENCRYPTION_KEY is not set — set it to the key used to write this value."
    );
  }

  const parts = stored.split(":");
  if (parts.length !== 4) throw new Error("Malformed encrypted secret");
  const [, ivB64, tagB64, dataB64] = parts;

  try {
    const decipher = crypto.createDecipheriv(ALGORITHM, key, Buffer.from(ivB64, "base64"));
    decipher.setAuthTag(Buffer.from(tagB64, "base64"));
    return Buffer.concat([
      decipher.update(Buffer.from(dataB64, "base64")),
      decipher.final(),
    ]).toString("utf8");
  } catch {
    throw new Error(
      "Could not decrypt a stored secret — ENCRYPTION_KEY does not match the key it was written with."
    );
  }
}

/** Decrypts without throwing; returns null when the value can't be read. */
export function tryDecryptSecret(stored: string | null | undefined): string | null {
  try {
    return decryptSecret(stored);
  } catch {
    return null;
  }
}
