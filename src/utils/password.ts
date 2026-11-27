import crypto from "node:crypto";

function timingSafeEqualHex(a: string, b: string): boolean {
  const bufferA = Buffer.from(a, "hex");
  const bufferB = Buffer.from(b, "hex");
  if (bufferA.length !== bufferB.length) {
    return false;
  }
  return crypto.timingSafeEqual(bufferA, bufferB);
}

function verifyPbkdf2(password: string, hash: string): boolean {
  const [method, salt, expected] = hash.split("$");
  const parsed = method.split(":");
  if (parsed.length < 3) {
    return false;
  }
  const [, digest, iterationsRaw] = parsed;
  const iterations = Number.parseInt(iterationsRaw, 10);
  if (Number.isNaN(iterations)) {
    return false;
  }
  const derived = crypto
    .pbkdf2Sync(password, salt, iterations, expected.length / 2, digest)
    .toString("hex");
  return timingSafeEqualHex(derived, expected);
}

function verifyScrypt(password: string, hash: string): boolean {
  const [method, salt, expected] = hash.split("$");
  const parsed = method.split(":");
  if (parsed.length !== 4) {
    return false;
  }
  const [, nRaw, rRaw, pRaw] = parsed;
  const N = Number.parseInt(nRaw, 10);
  const r = Number.parseInt(rRaw, 10);
  const p = Number.parseInt(pRaw, 10);
  if ([N, r, p].some((value) => Number.isNaN(value))) {
    return false;
  }
  const keylen = expected.length / 2;
  const derived = crypto
    .scryptSync(password, salt, keylen, { N, r, p, maxmem: 128 * N * r * 2 })
    .toString("hex");
  return timingSafeEqualHex(derived, expected);
}

export function check_password_hash(storedHash: string, password: string): boolean {
  if (!storedHash || typeof storedHash !== "string") {
    return false;
  }
  try {
    if (storedHash.startsWith("pbkdf2:")) {
      return verifyPbkdf2(password, storedHash);
    }
    if (storedHash.startsWith("scrypt:")) {
      return verifyScrypt(password, storedHash);
    }
    return false;
  } catch {
    return false;
  }
}

export function generate_password_hash(password: string, iterations = 600000): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto
    .pbkdf2Sync(password, salt, iterations, 32, "sha256")
    .toString("hex");
  return `pbkdf2:sha256:${iterations}$${salt}$${derived}`;
}
