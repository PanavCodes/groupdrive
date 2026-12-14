import crypto from "node:crypto";

const SCRYPT_N = 131_072; // 2^17 per OWASP guidance
const SCRYPT_R = 8;
const SCRYPT_P = 1;
const SCRYPT_KEYLEN = 64;
const SCRYPT_MAXMEM = 256 * 1024 * 1024; // 256 MiB ceiling for N=2^17, r=8

const COMMON_BREACHED_FALLBACK = new Set([
  "password123",
  "password1234",
  "1234567890",
  "12345678901",
  "qwerty12345",
  "qwertyuiop",
  "welcome123",
  "welcome1234",
  "admin12345",
  "letmein1234",
  "iloveyou12",
]);

function scryptAsync(password: string, saltHex: string, N = SCRYPT_N, r = SCRYPT_R, p = SCRYPT_P): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    crypto.scrypt(
      password,
      Buffer.from(saltHex, "hex"),
      SCRYPT_KEYLEN,
      { N, r, p, maxmem: SCRYPT_MAXMEM },
      (err, derivedKey) => {
        if (err) reject(err);
        else resolve(derivedKey);
      }
    );
  });
}

/**
 * Hashes a user password with a fresh 16-byte random per-user salt using OWASP scrypt (N=2^17, r=8, p=1).
 */
export async function hashPassword(plainPassword: string): Promise<string> {
  const saltHex = crypto.randomBytes(16).toString("hex");
  const derived = await scryptAsync(plainPassword, saltHex);
  return `scrypt$${SCRYPT_N}$${SCRYPT_R}$${SCRYPT_P}$${saltHex}$${derived.toString("hex")}`;
}

/**
 * Verifies a plaintext password against a stored scrypt hash in constant time.
 */
export async function verifyPassword(plainPassword: string, storedHash: string): Promise<boolean> {
  const parts = storedHash.split("$");
  if (parts.length !== 6 || parts[0] !== "scrypt") {
    return false;
  }
  const N = Number(parts[1]);
  const r = Number(parts[2]);
  const p = Number(parts[3]);
  const saltHex = parts[4];
  const expectedHex = parts[5];
  if (!Number.isInteger(N) || !Number.isInteger(r) || !Number.isInteger(p) || !saltHex || !expectedHex) {
    return false;
  }

  try {
    const derived = await scryptAsync(plainPassword, saltHex, N, r, p);
    const expectedBuf = Buffer.from(expectedHex, "hex");
    if (derived.length !== expectedBuf.length) {
      return false;
    }
    return crypto.timingSafeEqual(derived, expectedBuf);
  } catch {
    return false;
  }
}

const DUMMY_SALT_HEX = "0123456789abcdef0123456789abcdef";

/**
 * Burns identical scrypt CPU time on missing-user lookups so timing analysis cannot enumerate accounts.
 */
export async function runDummyPasswordCheck(): Promise<void> {
  await scryptAsync("constant-time-dummy-password-value", DUMMY_SALT_HEX).catch(() => {});
}

/**
 * Rejects leaked passwords via k-anonymity SHA-1 prefix lookup against Have I Been Pwned Pwned Passwords API
 * plus deterministic offline common-password fallback. Raw passwords NEVER leave the server.
 */
export async function checkBreachedPassword(
  plainPassword: string,
  fetchImpl: typeof fetch = fetch
): Promise<{ breached: boolean; count: number }> {
  if (COMMON_BREACHED_FALLBACK.has(plainPassword.trim().toLowerCase())) {
    return { breached: true, count: 1 };
  }

  const sha1Hex = crypto.createHash("sha1").update(plainPassword, "utf8").digest("hex").toUpperCase();
  const prefix = sha1Hex.slice(0, 5);
  const suffix = sha1Hex.slice(5);

  try {
    const resp = await fetchImpl(`https://api.pwnedpasswords.com/range/${prefix}`, {
      headers: { "Add-Padding": "true" },
      signal: AbortSignal.timeout(3000),
    });
    if (!resp.ok) {
      return { breached: false, count: 0 };
    }
    const text = await resp.text();
    for (const line of text.split(/\r?\n/)) {
      const [candidateSuffix, countRaw] = line.split(":");
      if (candidateSuffix?.trim().toUpperCase() === suffix) {
        const count = Number.parseInt((countRaw ?? "0").trim(), 10);
        if (Number.isFinite(count) && count > 0) {
          return { breached: true, count };
        }
      }
    }
    return { breached: false, count: 0 };
  } catch {
    console.warn("[auth:hibp] prefix check unavailable offline; applied local denylist check");
    return { breached: false, count: 0 };
  }
}
