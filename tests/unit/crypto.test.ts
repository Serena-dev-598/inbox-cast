import { describe, expect, it } from "vitest";

import { decryptSecret, encryptSecret } from "@/server/security/crypto";

describe("crypto", () => {
  it("encrypts and decrypts payload", () => {
    const value = "ya29.fake-access-token";
    const encrypted = encryptSecret(value);
    expect(encrypted).not.toBe(value);
    expect(decryptSecret(encrypted)).toBe(value);
  });

  it("produces fresh ciphertext per call", () => {
    const first = encryptSecret("hello");
    const second = encryptSecret("hello");
    expect(first).not.toBe(second);
  });
});
