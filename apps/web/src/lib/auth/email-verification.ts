import {
  createCipheriv,
  createDecipheriv,
  createHash,
  createHmac,
  randomBytes,
  randomInt,
  timingSafeEqual,
} from "node:crypto";
import { cookies } from "next/headers";
import type { NextResponse } from "next/server";

export const SIGNUP_VERIFICATION_COOKIE = "furescue_signup_verification";
export const VERIFICATION_CODE_TTL_SECONDS = 60 * 10; // 10 minutes

export interface PendingSignup {
  type: "signup_verification";
  email: string;
  firstName: string;
  middleName?: string;
  lastName: string;
  phoneNumber?: string;
  barangayId?: number;
  role: "community_user" | "rescuer";
  passwordHash: string;
  codeHash: string;
  expiresAt: number;
}

function secret(): string {
  const value = process.env.JWT_SECRET;
  if (!value || value.length < 32) {
    throw new Error("JWT_SECRET is missing or too short");
  }
  return value;
}

/**
 * The pending signup carries a password hash, so the token is encrypted
 * (AES-256-GCM) rather than merely signed. The same token is used for the
 * httpOnly web cookie and the opaque mobile verification token.
 */
function encryptionKey(): Buffer {
  return createHash("sha256").update(`signup:${secret()}`).digest();
}

export function generateVerificationCode(): string {
  return randomInt(0, 1_000_000).toString().padStart(6, "0");
}

/** Keyed hash so the code cannot be recovered from the token without the server secret. */
export function hashVerificationCode(email: string, code: string): string {
  return createHmac("sha256", secret())
    .update(`${email.toLowerCase()}:${code}`)
    .digest("hex");
}

export function createSignupVerificationToken(
  data: Omit<PendingSignup, "type" | "expiresAt">,
): string {
  const payload: PendingSignup = {
    type: "signup_verification",
    ...data,
    expiresAt: Date.now() + VERIFICATION_CODE_TTL_SECONDS * 1000,
  };

  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", encryptionKey(), iv);
  const encrypted = Buffer.concat([
    cipher.update(JSON.stringify(payload), "utf8"),
    cipher.final(),
  ]);
  const tag = cipher.getAuthTag();

  return [
    iv.toString("base64url"),
    tag.toString("base64url"),
    encrypted.toString("base64url"),
  ].join(".");
}

export function readSignupVerificationToken(token: string): PendingSignup | null {
  try {
    const [ivPart, tagPart, dataPart] = token.split(".");
    if (!ivPart || !tagPart || !dataPart) return null;

    const decipher = createDecipheriv(
      "aes-256-gcm",
      encryptionKey(),
      Buffer.from(ivPart, "base64url"),
    );
    decipher.setAuthTag(Buffer.from(tagPart, "base64url"));
    const decrypted = Buffer.concat([
      decipher.update(Buffer.from(dataPart, "base64url")),
      decipher.final(),
    ]).toString("utf8");

    const payload = JSON.parse(decrypted) as PendingSignup;
    if (
      payload.type !== "signup_verification" ||
      typeof payload.expiresAt !== "number" ||
      payload.expiresAt < Date.now()
    ) {
      return null;
    }
    return payload;
  } catch {
    return null;
  }
}

export async function readSignupVerification(): Promise<PendingSignup | null> {
  const store = await cookies();
  const token = store.get(SIGNUP_VERIFICATION_COOKIE)?.value;
  if (!token) return null;
  return readSignupVerificationToken(token);
}

export function codeMatches(expectedHash: string, email: string, code: string): boolean {
  const actual = Buffer.from(hashVerificationCode(email, code), "hex");
  const expected = Buffer.from(expectedHash, "hex");
  if (actual.length !== expected.length) return false;
  return timingSafeEqual(actual, expected);
}

export function setSignupVerificationCookie(
  response: NextResponse,
  token: string,
): void {
  response.cookies.set({
    name: SIGNUP_VERIFICATION_COOKIE,
    value: token,
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: VERIFICATION_CODE_TTL_SECONDS,
  });
}

export function clearSignupVerificationCookie(response: NextResponse): void {
  response.cookies.set({
    name: SIGNUP_VERIFICATION_COOKIE,
    value: "",
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
}
