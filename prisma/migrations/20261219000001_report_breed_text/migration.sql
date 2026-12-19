-- Allow residents and staff to record any dog or cat breed on reports.
ALTER TABLE "reports"
ALTER COLUMN "breed" TYPE VARCHAR(60)
USING "breed"::text;
