import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import crypto from "crypto";

const KEY_A = crypto.randomBytes(32).toString("base64");
const KEY_B = crypto.randomBytes(32).toString("base64");

/**
 * The module caches the parsed key on first use, so each test needs a fresh
 * copy to exercise a different ENCRYPTION_KEY.
 */
async function loadCrypto(key?: string) {
  vi.resetModules();
  if (key === undefined) delete process.env.ENCRYPTION_KEY;
  else process.env.ENCRYPTION_KEY = key;
  return import("./crypto");
}

const originalKey = process.env.ENCRYPTION_KEY;
afterEach(() => {
  if (originalKey === undefined) delete process.env.ENCRYPTION_KEY;
  else process.env.ENCRYPTION_KEY = originalKey;
});

describe("encryptSecret / decryptSecret", () => {
  it("round-trips a value", async () => {
    const { encryptSecret, decryptSecret } = await loadCrypto(KEY_A);
    const token = "ya29.a0AfH6SMB-not-a-real-token";

    const stored = encryptSecret(token);
    expect(stored).not.toBe(token);
    expect(stored.startsWith("v1:")).toBe(true);
    expect(decryptSecret(stored)).toBe(token);
  });

  it("produces a different ciphertext each time (random IV)", async () => {
    const { encryptSecret, decryptSecret } = await loadCrypto(KEY_A);

    const a = encryptSecret("same-token");
    const b = encryptSecret("same-token");
    expect(a).not.toBe(b);
    expect(decryptSecret(a)).toBe(decryptSecret(b));
  });

  it("passes legacy plaintext through unchanged", async () => {
    // The rollout depends on this: rows written before the key existed must
    // keep working rather than being treated as corrupt.
    const { decryptSecret } = await loadCrypto(KEY_A);
    expect(decryptSecret("plain-old-token")).toBe("plain-old-token");
  });

  it("never double-wraps an already-encrypted value", async () => {
    const { encryptSecret, decryptSecret } = await loadCrypto(KEY_A);

    const once = encryptSecret("token");
    const twice = encryptSecret(once);
    expect(twice).toBe(once);
    expect(decryptSecret(twice)).toBe("token");
  });

  it("stores plaintext when no key is configured", async () => {
    // Deploying the code and setting the key are two separate steps; with no
    // key the behaviour must match what it was before encryption existed.
    const { encryptSecret, isEncryptionConfigured } = await loadCrypto(undefined);
    expect(isEncryptionConfigured()).toBe(false);
    expect(encryptSecret("token")).toBe("token");
  });

  it("rejects a key that is not 32 bytes, falling back to plaintext", async () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    const { encryptSecret, isEncryptionConfigured } = await loadCrypto("too-short");

    expect(isEncryptionConfigured()).toBe(false);
    expect(encryptSecret("token")).toBe("token");
    expect(spy).toHaveBeenCalled();
    spy.mockRestore();
  });

  it("throws on the wrong key rather than returning ciphertext", async () => {
    // Returning the raw envelope would surface as a confusing auth failure
    // from the platform instead of a clear key mismatch.
    const { encryptSecret } = await loadCrypto(KEY_A);
    const stored = encryptSecret("token");

    const { decryptSecret } = await loadCrypto(KEY_B);
    expect(() => decryptSecret(stored)).toThrow(/does not match/i);
  });

  it("throws when a value is encrypted but the key is gone", async () => {
    const { encryptSecret } = await loadCrypto(KEY_A);
    const stored = encryptSecret("token");

    const { decryptSecret } = await loadCrypto(undefined);
    expect(() => decryptSecret(stored)).toThrow(/ENCRYPTION_KEY is not set/i);
  });

  it("detects tampering via the GCM auth tag", async () => {
    const { encryptSecret, decryptSecret } = await loadCrypto(KEY_A);
    const stored = encryptSecret("token");

    const parts = stored.split(":");
    const data = Buffer.from(parts[3], "base64");
    data[0] ^= 0xff;
    parts[3] = data.toString("base64");

    expect(() => decryptSecret(parts.join(":"))).toThrow();
  });

  it("leaves null and empty values alone", async () => {
    const { encryptSecret, decryptSecret } = await loadCrypto(KEY_A);
    expect(encryptSecret(null)).toBeNull();
    expect(encryptSecret(undefined)).toBeNull();
    expect(decryptSecret(null)).toBeNull();
    expect(encryptSecret("")).toBe("");
  });

  it("tryDecryptSecret returns null instead of throwing", async () => {
    const { encryptSecret } = await loadCrypto(KEY_A);
    const stored = encryptSecret("token");

    const { tryDecryptSecret } = await loadCrypto(KEY_B);
    expect(tryDecryptSecret(stored)).toBeNull();
  });
});
