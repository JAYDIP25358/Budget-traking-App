import crypto from "crypto";
import { promisify } from "util";

const scryptAsync = promisify(crypto.scrypt) as (
  password: string | Buffer,
  salt: string | Buffer,
  keylen: number,
  options?: crypto.ScryptOptions
) => Promise<Buffer>;

const SCRYPT_N = 16384;
const SCRYPT_R = 8;
const SCRYPT_P = 1;
const SCRYPT_KEYLEN = 64;

export async function hashPassword(password: string): Promise<string> {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = await scryptAsync(password, salt, SCRYPT_KEYLEN, {
    N: SCRYPT_N,
    r: SCRYPT_R,
    p: SCRYPT_P,
  });
  return `scrypt$${SCRYPT_N}$${SCRYPT_R}$${SCRYPT_P}$${salt}$${derived.toString("hex")}`;
}

export async function verifyPassword(
  password: string,
  storedHash: string
): Promise<boolean> {
  if (!storedHash || typeof storedHash !== "string") return false;

  // Explicit parameter format: scrypt$N$r$p$salt$hex
  if (storedHash.startsWith("scrypt$")) {
    const parts = storedHash.split("$");
    if (parts.length !== 6) return false;
    const N = Number(parts[1]);
    const r = Number(parts[2]);
    const p = Number(parts[3]);
    const salt = parts[4];
    const originalHex = parts[5];
    if (!Number.isInteger(N) || !Number.isInteger(r) || !Number.isInteger(p)) {
      return false;
    }
    if (!salt || !originalHex) return false;
    const original = Buffer.from(originalHex, "hex");
    const derived = await scryptAsync(password, salt, original.length, {
      N,
      r,
      p,
      maxmem: 64 * 1024 * 1024,
    });
    if (derived.length !== original.length) return false;
    return crypto.timingSafeEqual(derived, original);
  }

  // Legacy format fallback for migrated accounts: salt:hex
  const parts = storedHash.split(":");
  if (parts.length !== 2) return false;
  const [salt, originalHex] = parts;
  if (!salt || !originalHex) return false;
  const original = Buffer.from(originalHex, "hex");
  const derived = await scryptAsync(password, salt, original.length);
  if (derived.length !== original.length) return false;
  return crypto.timingSafeEqual(derived, original);
}
