import { createHmac, timingSafeEqual } from "node:crypto";

export const CV_TOKEN_MAX_TTL_SECONDS = 300;

export interface CvTokenClaims {
  readonly applicationId: string;
  readonly viewerUserId: string;
  /** Unix epoch detik. */
  readonly exp: number;
}

export type CvTokenResult =
  | { ok: true; claims: CvTokenClaims }
  | { ok: false; reason: "MALFORMED" | "BAD_SIGNATURE" | "EXPIRED" | "TTL_TOO_LONG" };

function secretBytes(secret: string | undefined): Buffer {
  if (!secret || secret.length < 32) throw new Error("CV_TOKEN_SECRET minimal 32 karakter.");
  return Buffer.from(secret, "utf8");
}

function sign(body: string, secret: Buffer): Buffer {
  return createHmac("sha256", secret).update(body).digest();
}

export function createCvToken(
  input: { applicationId: string; viewerUserId: string; ttlSeconds?: number; now?: number },
  secret: string | undefined = process.env.CV_TOKEN_SECRET,
): string {
  const ttl = input.ttlSeconds ?? CV_TOKEN_MAX_TTL_SECONDS;
  if (!Number.isInteger(ttl) || ttl <= 0 || ttl > CV_TOKEN_MAX_TTL_SECONDS) {
    throw new Error(`TTL harus 1–${CV_TOKEN_MAX_TTL_SECONDS} detik.`);
  }
  const now = input.now ?? Math.floor(Date.now() / 1000);
  const claims: CvTokenClaims = { applicationId: input.applicationId, viewerUserId: input.viewerUserId, exp: now + ttl };
  const body = Buffer.from(JSON.stringify(claims), "utf8").toString("base64url");
  return `${body}.${sign(body, secretBytes(secret)).toString("base64url")}`;
}

export function verifyCvToken(
  token: string,
  opts: { now?: number } = {},
  secret: string | undefined = process.env.CV_TOKEN_SECRET,
): CvTokenResult {
  const parts = token.split(".");
  if (parts.length !== 2) return { ok: false, reason: "MALFORMED" };
  const [body, sig] = parts as [string, string];
  const expected = sign(body, secretBytes(secret));
  const given = Buffer.from(sig, "base64url");
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) {
    return { ok: false, reason: "BAD_SIGNATURE" };
  }
  let claims: CvTokenClaims;
  try {
    claims = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as CvTokenClaims;
  } catch {
    return { ok: false, reason: "MALFORMED" };
  }
  if (typeof claims.applicationId !== "string" || typeof claims.viewerUserId !== "string" || !Number.isInteger(claims.exp)) {
    return { ok: false, reason: "MALFORMED" };
  }
  const now = opts.now ?? Math.floor(Date.now() / 1000);
  if (claims.exp <= now) return { ok: false, reason: "EXPIRED" };
  if (claims.exp - now > CV_TOKEN_MAX_TTL_SECONDS) return { ok: false, reason: "TTL_TOO_LONG" };
  return { ok: true, claims };
}
