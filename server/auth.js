// Async password hashing (crypto.scrypt) & HMAC-signed revocable session tokens
import crypto from "node:crypto";
import { promisify } from "node:util";

const scryptAsync = promisify(crypto.scrypt);

const DEV_FALLBACK_SECRET = "typerush_arena_dev_only_secret_not_for_production";
const IS_PROD =
  process.env.NODE_ENV === "production" || Boolean(process.env.RAILWAY_ENVIRONMENT);

if (IS_PROD && (!process.env.SESSION_SECRET || process.env.SESSION_SECRET.length < 24)) {
  console.error(
    "[FATAL] SESSION_SECRET environment variable must be set (min 24 chars) in production."
  );
  process.exit(1);
}

if (!process.env.SESSION_SECRET) {
  console.warn("[WARN] SESSION_SECRET not set — using local development fallback secret.");
}

const SECRET = process.env.SESSION_SECRET || DEV_FALLBACK_SECRET;
const TOKEN_TTL_MS = 1000 * 60 * 60 * 24 * 14; // 14 days

export async function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = await scryptAsync(password, salt, 64);
  return `${salt}:${derived.toString("hex")}`;
}

export async function verifyPassword(password, stored) {
  if (!stored || !stored.includes(":")) return false;
  const [salt, keyHex] = stored.split(":");
  if (!salt || !keyHex) return false;
  const keyBuf = Buffer.from(keyHex, "hex");
  const derived = await scryptAsync(password, salt, 64);
  if (keyBuf.length !== derived.length) return false;
  return crypto.timingSafeEqual(keyBuf, derived);
}

export function signToken(userId, tokenVersion = 0) {
  const payload = Buffer.from(
    JSON.stringify({ uid: userId, tv: Number(tokenVersion) || 0, exp: Date.now() + TOKEN_TTL_MS })
  ).toString("base64url");
  const sig = crypto.createHmac("sha256", SECRET).update(payload).digest("base64url");
  return `${payload}.${sig}`;
}

export function verifyToken(token) {
  if (!token || typeof token !== "string" || !token.includes(".")) return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  if (!payload || !sig) return null;
  const expected = crypto.createHmac("sha256", SECRET).update(payload).digest("base64url");
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const data = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    if (!data.uid || !data.exp || data.exp < Date.now()) return null;
    return { uid: data.uid, tv: Number(data.tv) || 0 };
  } catch {
    return null;
  }
}

export function extractBearer(req) {
  const header = req.headers.authorization || "";
  if (header.startsWith("Bearer ")) return header.slice(7).trim();
  return null;
}
