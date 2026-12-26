import { randomBytes, scrypt as scryptCallback } from "node:crypto";
import { promisify } from "node:util";

const scrypt = promisify(scryptCallback);
const COST = { N: 16384, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };

// Same format as CryptoPasswordHasher, which verifies these hashes at login.
export async function hashPassword(password) {
  const salt = randomBytes(16);
  const derivedKey = await scrypt(password, salt, 64, COST);
  return ["scrypt", COST.N, COST.r, COST.p, salt.toString("base64url"), derivedKey.toString("base64url")].join("$");
}
