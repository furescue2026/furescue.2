-- Signups use the form directly; email OTP verification was removed.
DROP TABLE IF EXISTS "email_verifications";

ALTER TABLE "users" DROP COLUMN IF EXISTS "email_verified_at";
