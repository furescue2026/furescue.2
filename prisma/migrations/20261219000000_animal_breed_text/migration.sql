-- Allow residents and staff to record any dog or cat breed as free text.
ALTER TABLE "animals"
ALTER COLUMN "breed_type" TYPE VARCHAR(60)
USING "breed_type"::text;
