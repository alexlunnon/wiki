import "server-only";
import { createHash, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { cookies } from "next/headers";
import { jwtVerify, SignJWT } from "jose";

const scryptAsync = promisify(scrypt) as (
  password: string,
  salt: Buffer,
  keylen: number,
) => Promise<Buffer>;

const ADMIN_COOKIE = "wiki_admin";
const UNLOCK_PREFIX = "wiki_u_";

const isProd = process.env.NODE_ENV === "production";

/** The editor password. Falls back to "admin" only in local development. */
export function adminPassword(): string | null {
  const p = process.env.ADMIN_PASSWORD;
  if (p) return p;
  return isProd ? null : "admin";
}

function secretKey() {
  const raw =
    process.env.SESSION_SECRET ??
    `wiki-session:${adminPassword() ?? "unconfigured"}`;
  return new Uint8Array(createHash("sha256").update(raw).digest());
}

function safeEqual(a: string, b: string) {
  const ha = createHash("sha256").update(a).digest();
  const hb = createHash("sha256").update(b).digest();
  return timingSafeEqual(ha, hb);
}

export async function hashPassword(password: string) {
  const salt = randomBytes(16);
  const hash = await scryptAsync(password, salt, 32);
  return `scrypt$${salt.toString("base64")}$${hash.toString("base64")}`;
}

export async function verifyPassword(password: string, stored: string) {
  const [algo, saltB64, hashB64] = stored.split("$");
  if (algo !== "scrypt" || !saltB64 || !hashB64) return false;
  const expected = Buffer.from(hashB64, "base64");
  const actual = await scryptAsync(
    password,
    Buffer.from(saltB64, "base64"),
    expected.length,
  );
  return timingSafeEqual(actual, expected);
}

async function sign(payload: Record<string, unknown>, maxAgeSec: number) {
  return new SignJWT(payload)
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(Math.floor(Date.now() / 1000) + maxAgeSec)
    .sign(secretKey());
}

async function verify<T>(token: string | undefined): Promise<T | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secretKey());
    return payload as T;
  } catch {
    return null;
  }
}

const cookieBase = {
  httpOnly: true,
  sameSite: "lax" as const,
  secure: isProd,
  path: "/",
};

// ---------- Admin (editor) session ----------

export async function checkAdminPassword(password: string) {
  const expected = adminPassword();
  if (!expected) return false;
  return safeEqual(password, expected);
}

export async function startAdminSession() {
  const maxAge = 60 * 60 * 24 * 30;
  const token = await sign({ role: "admin" }, maxAge);
  (await cookies()).set(ADMIN_COOKIE, token, { ...cookieBase, maxAge });
}

export async function endAdminSession() {
  (await cookies()).delete(ADMIN_COOKIE);
}

export async function isAdmin(): Promise<boolean> {
  const jar = await cookies();
  const payload = await verify<{ role?: string }>(jar.get(ADMIN_COOKIE)?.value);
  return payload?.role === "admin";
}

// ---------- Per-page unlock ----------

export async function grantPageAccess(pageId: string, passwordVersion: number) {
  const maxAge = 60 * 60 * 24 * 7;
  const token = await sign({ pid: pageId, pv: passwordVersion }, maxAge);
  (await cookies()).set(UNLOCK_PREFIX + pageId, token, { ...cookieBase, maxAge });
}

export async function hasPageAccess(pageId: string, passwordVersion: number) {
  const jar = await cookies();
  const payload = await verify<{ pid?: string; pv?: number }>(
    jar.get(UNLOCK_PREFIX + pageId)?.value,
  );
  return payload?.pid === pageId && payload?.pv === passwordVersion;
}
