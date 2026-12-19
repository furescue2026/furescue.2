-- Optional Philippine mobile number attached by the reporter (+639XXXXXXXXX).
ALTER TABLE "reports"
ADD COLUMN IF NOT EXISTS "reporter_phone" VARCHAR(20);
