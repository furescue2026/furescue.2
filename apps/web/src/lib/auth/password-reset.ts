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

export const PASSWORD_RESET_COOKIE = "furescue_password_reset";
export const PASSWORD_RESET_TTL_SECONDS = 60 * 10; // 10 minutes

export interface PendingPasswordReset {
  type: "password_reset";
  userId: string;
  email: string;
  firstName: string;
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

function encryptionKey(): Buffer {
  return createHash("sha256").update(`password-reset:${secret()}`).digest();
}

export function generateResetCode(): string {
  return randomInt(0, 1_000_000).toString().padStart(6, "0");
}

export function hashResetCode(email: string, code: string): string {
  return createHmac("sha256", secret())
    .update(`reset:${email.toLowerCase()}:${code}`)
    .digest("hex");
}

export function createPasswordResetToken(
  data: Omit<PendingPasswordReset, "type" | "expiresAt">,
): string {
  const payload: PendingPasswordReset = {
    type: "password_reset",
    ...data,
    expiresAt: Date.now() + PASSWORD_RESET_TTL_SECONDS * 1000,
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

export function readPasswordResetToken(token: string): PendingPasswordReset | null {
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

    const payload = JSON.parse(decrypted) as PendingPasswordReset;
    if (
      payload.type !== "password_reset" ||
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

export async function readPasswordReset(): Promise<PendingPasswordReset | null> {
  const store = await cookies();
  const token = store.get(PASSWORD_RESET_COOKIE)?.value;
  if (!token) return null;
  return readPasswordResetToken(token);
}

export function resetCodeMatches(
  expectedHash: string,
  email: string,
  code: string,
): boolean {
  const actual = Buffer.from(hashResetCode(email, code), "hex");
  const expected = Buffer.from(expectedHash, "hex");
  if (actual.length !== expected.length) return false;
  return timingSafeEqual(actual, expected);
}

export function setPasswordResetCookie(
  response: NextResponse,
  token: string,
): void {
  response.cookies.set({
    name: PASSWORD_RESET_COOKIE,
    value: token,
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: PASSWORD_RESET_TTL_SECONDS,
  });
}

export function clearPasswordResetCookie(response: NextResponse): void {
  response.cookies.set({
    name: PASSWORD_RESET_COOKIE,
    value: "",
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
}
