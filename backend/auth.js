const crypto = require("crypto");

const SCRYPT_KEYLEN = 64;
const SESSION_DAYS = 7;

function hashPassword(plainPassword) {
  if (typeof plainPassword !== "string" || plainPassword.length < 6) {
    throw new Error("Password must be at least 6 characters.");
  }
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(plainPassword, salt, SCRYPT_KEYLEN).toString("hex");
  return `${salt}:${derived}`;
}

function verifyPassword(plainPassword, storedHash) {
  if (typeof plainPassword !== "string" || typeof storedHash !== "string") {
    return false;
  }
  const parts = storedHash.split(":");
  if (parts.length !== 2) return false;
  const [salt, expectedHex] = parts;
  if (!salt || !expectedHex) return false;
  try {
    const derived = crypto.scryptSync(plainPassword, salt, SCRYPT_KEYLEN);
    const expected = Buffer.from(expectedHex, "hex");
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

function generateSessionToken() {
  return crypto.randomBytes(32).toString("hex");
}

function hashToken(token) {
  return crypto.createHash("sha256").update(String(token)).digest("hex");
}

function getSessionExpiryDate(days = SESSION_DAYS) {
  const dt = new Date();
  dt.setUTCDate(dt.getUTCDate() + days);
  return dt;
}

function extractBearerToken(req) {
  const auth = req.headers && req.headers.authorization;
  if (!auth || typeof auth !== "string") return "";
  const match = /^Bearer\s+([A-Za-z0-9._-]+)$/.exec(auth.trim());
  return match ? match[1] : "";
}

module.exports = {
  SESSION_DAYS,
  hashPassword,
  verifyPassword,
  generateSessionToken,
  hashToken,
  getSessionExpiryDate,
  extractBearerToken
};
