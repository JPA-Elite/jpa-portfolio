import { describe, expect, it } from "vitest";
import { check_password_hash, generate_password_hash } from "@/utils/password";

describe("password hashing", () => {
  it("verifies a generated hash", () => {
    const hash = generate_password_hash("correct horse", 1000);
    expect(hash.startsWith("pbkdf2:sha256:")).toBe(true);
    expect(check_password_hash(hash, "correct horse")).toBe(true);
    expect(check_password_hash(hash, "wrong horse")).toBe(false);
  });

  it("rejects malformed or unsupported hashes", () => {
    expect(check_password_hash("", "secret")).toBe(false);
    expect(check_password_hash("md5$salt$hash", "secret")).toBe(false);
    expect(check_password_hash("pbkdf2:sha256:not-a-number$salt$abcd", "secret")).toBe(false);
  });
});
