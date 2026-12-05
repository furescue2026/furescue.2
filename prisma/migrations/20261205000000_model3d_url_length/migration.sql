-- Tripo v3 model URLs are signed and longer than 255 characters.
ALTER TABLE "animals" ALTER COLUMN "model_3d_url" TYPE VARCHAR(2048);
ALTER TABLE "animals" ALTER COLUMN "model_3d_thumbnail_url" TYPE VARCHAR(2048);
